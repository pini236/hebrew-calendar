/**
 * Two-way sync with a calendar on the phone (in practice Google Calendar, through the phone's own
 * calendar store: CalendarContract on Android, EventKit on iOS). No server, no OAuth: the phone's
 * calendar account carries the events to Google by itself.
 *
 *  out: the user's own events ("שלי") are written into the calendar they chose, one calendar event per
 *       occurrence. A Hebrew-date yearly event has no RRULE, so every event is expanded over a rolling
 *       window (this year and the next ten), with the same rules the app shows (eventOccursOn).
 *  in:  the phone calendar's events are shown in the app, read-only; the app's own copies are left out.
 *
 * Pure functions (no Capacitor), so the plan can be unit-tested: scripts/test-calsync.ts (npm test).
 * The plugin calls live in src/lib/phonecal.ts.
 */
import { HDate, HebrewCalendar } from '@hebcal/core';
import { addDays, dateKey, daysBetween, eventHebDate, eventOccursOn, fromKey, hebDateStr, noon } from './cal';
import { plural, tr } from './i18n';
import { REMIND_DEFAULT_TIME, type MyEvent } from './store';

export type Platform = 'android' | 'ios';

/* ---------------- the window ---------------- */

/** Years after this one that get their occurrences written */
export const SYNC_YEARS = 10;

/** 1 January of this year to 31 December ten years on; it moves on by itself every new year */
export function syncWindow(now: Date) {
  return { from: new Date(now.getFullYear(), 0, 1, 12), to: new Date(now.getFullYear() + SYNC_YEARS, 11, 31, 12) };
}

/* ---------------- occurrences ---------------- */

/**
 * The days (local noon) on which an event falls between `from` and `to`, both included.
 * Candidates are worked out year by year, then each is checked with eventOccursOn, the rule
 * the app's own views use, so the calendar never shows a day the app doesn't.
 */
export function occurrenceDates(e: MyEvent, from: Date, to: Date): Date[] {
  const lo = dateKey(from);
  const hi = dateKey(to);
  const out = new Map<string, Date>();
  const push = (d: Date | undefined) => {
    if (!d) return;
    const k = dateKey(d);
    if (k < lo || k > hi || out.has(k)) return;
    if (eventOccursOn(e, d, new HDate(d)) !== null) out.set(k, d);
  };
  if (e.repeat === 'none') push(fromKey(e.date));
  else if (e.repeat === 'greg-yearly') {
    const o = fromKey(e.date);
    for (let y = from.getFullYear(); y <= to.getFullYear(); y++) {
      const feb29 = o.getMonth() === 1 && o.getDate() === 29 && new Date(y, 1, 29).getMonth() !== 1;
      push(new Date(y, o.getMonth(), feb29 ? 28 : o.getDate(), 12));
    }
  } else {
    const ohd = eventHebDate(e);
    const y0 = new HDate(from).getFullYear();
    const y1 = new HDate(to).getFullYear();
    for (let y = y0; y <= y1; y++) {
      let hd: HDate | undefined;
      try {
        if (e.repeat === 'yahrzeit') hd = y === ohd.getFullYear() ? ohd : HebrewCalendar.getYahrzeit(y, ohd);
        else hd = HebrewCalendar.getBirthdayOrAnniversary(y, ohd);
      } catch {
        hd = undefined;
      }
      if (hd) push(noon(hd.greg()));
    }
  }
  return [...out.values()].sort((a, b) => a.getTime() - b.getTime());
}

/** "3 שנים" / "שנתיים" / "20 שנה"; "3 years" */
function yearsText(n: number) {
  return tr(n === 1 ? 'שנה' : n === 2 ? 'שנתיים' : n <= 10 ? `${n} שנים` : `${n} שנה`, `${n} ${plural(n, 'year', 'years')}`);
}

/** The line that closes every event the app writes: how the app (and the user) recognise its copies */
export const ownLine = (appName: string) => `— ${appName}`;
const OWN_RE = /—\s*לוח (יהודי|עברי)\s*$/;
/** A calendar event's notes end with the app's line: it is one of the app's own copies */
export const hasOwnLine = (notes: string | null | undefined) => !!notes && OWN_RE.test(notes.trim());

export interface Occurrence {
  /** app event id + occurrence day: "abc123@2027-03-04" */
  key: string;
  eventId: string;
  /** yyyy-mm-dd */
  date: string;
  title: string;
  allDay: boolean;
  /** ms; all-day: local midnight of the day (the end is the same day: inclusive) */
  start: number;
  end: number;
  /** minutes before the start; negative = after it (an all-day event's "on the day at 08:00"); null = none */
  alarm: number | null;
  notes: string;
  /** what the calendar copy holds: a different hash means the copy needs an update */
  hash: string;
}

/** "HH:MM" as minutes after midnight; null when unset */
const hm = (s: string | undefined) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(s ?? '');
  return m ? Math.min(23, +m[1]) * 60 + Math.min(59, +m[2]) : null;
};

/**
 * The event's reminder as minutes before the occurrence starts, on the wall clock: the reminder
 * comes "on the day / the evening before / a week before at HH:MM", like the app's own notification.
 * An all-day event starts at midnight, so "on the day at 08:00" is 480 minutes after its start (-480).
 * A timed event's reminder never comes after the event: at the latest, at its start.
 */
export function alarmMinutes(e: Pick<MyEvent, 'remind' | 'remindTime' | 'time'>): number | null {
  if (!e.remind || e.remind === 'none') return null;
  const at = hm(e.remindTime) ?? hm(REMIND_DEFAULT_TIME[e.remind])!;
  const daysBefore = e.remind === 'day' ? 0 : e.remind === 'eve' ? 1 : 7;
  const start = hm(e.time);
  const m = daysBefore * 1440 + (start ?? 0) - at;
  return start === null ? m : Math.max(0, m);
}

/** One calendar event per occurrence of every event, inside the window */
export function expandOccurrences(events: MyEvent[], from: Date, to: Date, appName: string): Occurrence[] {
  const out: Occurrence[] = [];
  for (const e of events) {
    if (!e || typeof e.title !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) continue;
    const alarm = alarmMinutes(e);
    const t = hm(e.time);
    for (const d of occurrenceDates(e, from, to)) {
      const years = eventOccursOn(e, d, new HDate(d)) ?? 0;
      const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const allDay = t === null;
      const start = allDay ? day.getTime() : new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(t / 60), t % 60).getTime();
      const end = allDay ? start : start + 60 * 60000;
      const head = hebDateStr(new HDate(d), false) + (e.repeat !== 'none' && years > 0 ? ` · ${yearsText(years)}` : '');
      const notes = [head, e.note?.trim(), ownLine(appName)].filter(Boolean).join('\n');
      const title = e.title.trim() || tr('אירוע', 'Event');
      const date = dateKey(d);
      out.push({
        key: `${e.id}@${date}`,
        eventId: e.id,
        date,
        title,
        allDay,
        start,
        end,
        alarm,
        notes,
        hash: JSON.stringify([title, allDay, start, end, alarm, notes]),
      });
    }
  }
  return out;
}

/* ---------------- the plan: create, update, delete ---------------- */

/** One calendar event the app wrote, by occurrence key */
export interface SyncEntry {
  /** the calendar event's id on the phone */
  id: string;
  /** the calendar it is in */
  cal: string;
  hash: string;
  /** yyyy-mm-dd */
  date: string;
  /** the app event it copies */
  ev: string;
  /** an all-day event (a change to or from a timed one is a new calendar event, not an edit) */
  allDay: boolean;
}

export interface SyncState {
  entries: Record<string, SyncEntry>;
  /** the last run finished without errors */
  ok: boolean;
  /** when it finished (ms) */
  at: number;
}
export const EMPTY_SYNC: SyncState = { entries: {}, ok: false, at: 0 };

export interface SyncPlan {
  creates: Occurrence[];
  updates: { entry: SyncEntry; occ: Occurrence }[];
  deletes: { key: string; entry: SyncEntry }[];
}

/**
 * What to change so the calendar holds exactly `desired` (idempotent: a second run with nothing
 * changed plans nothing). `calendarId` null means sync is off: every copy the app wrote is removed.
 * Copies from earlier years (before the window) stay as a record while their event still exists.
 */
export function planSync(desired: Occurrence[], state: SyncState, calendarId: string | null, windowFrom: Date, liveEventIds: Set<string>): SyncPlan {
  const plan: SyncPlan = { creates: [], updates: [], deletes: [] };
  const entries = state.entries ?? {};
  if (!calendarId) {
    for (const [key, entry] of Object.entries(entries)) plan.deletes.push({ key, entry });
    return plan;
  }
  const want = new Set<string>();
  for (const occ of desired) {
    want.add(occ.key);
    const entry = entries[occ.key];
    if (!entry) plan.creates.push(occ);
    else if (entry.cal !== calendarId || entry.allDay !== occ.allDay) {
      plan.deletes.push({ key: occ.key, entry });
      plan.creates.push(occ);
    } else if (entry.hash !== occ.hash) plan.updates.push({ entry, occ });
  }
  const lo = dateKey(windowFrom);
  for (const [key, entry] of Object.entries(entries)) {
    if (want.has(key)) continue;
    if (entry.date < lo && liveEventIds.has(entry.ev)) continue;
    plan.deletes.push({ key, entry });
  }
  return plan;
}

/** Nothing to do */
export const emptyPlan = (p: SyncPlan) => !p.creates.length && !p.updates.length && !p.deletes.length;

/* ---------------- what the phone gives back ---------------- */

/** The fields of a calendar (the plugin's Calendar) that the app reads */
export interface RawCalendar {
  id: string;
  title: string | null;
  color: string | null;
  allowsContentModifications: boolean | null;
  /** Android */
  accountName?: string | null;
  ownerAccount?: string | null;
  visible?: boolean | null;
  /** iOS */
  source?: { type: number; title: string } | null;
  type?: number | null;
  isSubscribed?: boolean | null;
  isImmutable?: boolean | null;
}

export interface PhoneCalendar {
  id: string;
  /** the calendar's own title (a Google account's primary calendar is titled with the email) */
  title: string;
  /** how the app names it: "יומן Google" for an account's primary calendar, else its title */
  name: string;
  /** the account it belongs to (an email for Google), shown under the name */
  account: string;
  color: string;
  writable: boolean;
  google: boolean;
  /** a Google account's own (primary) calendar */
  primary: boolean;
  /** a holiday calendar: left out of the shown ones unless picked (the app has the holidays already) */
  holiday: boolean;
}

const GMAIL = /@(gmail|googlemail)\.com$/i;
const HOLIDAY = /holiday|חגים|חג/i;

export function normalizeCalendars(raw: RawCalendar[], platform: Platform): PhoneCalendar[] {
  // Android: a calendar switched off in the phone's calendar app is neither shown nor synced
  const out = raw.filter((c) => c.visible !== false).map((c): PhoneCalendar => {
    const title = (c.title ?? '').trim();
    if (platform === 'android') {
      const account = (c.accountName ?? '').trim();
      const owner = (c.ownerAccount ?? '').trim();
      const google = GMAIL.test(account) || /calendar\.google\.com$/i.test(owner);
      return {
        id: String(c.id),
        title: title || account,
        name: '',
        account,
        color: c.color || '#888888',
        writable: c.allowsContentModifications !== false,
        google,
        primary: google && !!account && owner.toLowerCase() === account.toLowerCase(),
        holiday: /#holiday@group\.v\.calendar\.google\.com$/i.test(owner) || HOLIDAY.test(title),
      };
    }
    // iOS: a Google account added in Settings › Calendar is a CalDAV source named after the account
    const src = c.source?.title?.trim() ?? '';
    const caldav = c.source?.type === 2;
    const google = caldav && (/gmail|google/i.test(src) || GMAIL.test(src) || GMAIL.test(title));
    const readOnly = c.allowsContentModifications === false || c.isImmutable === true || c.isSubscribed === true || c.type === 4;
    return {
      id: String(c.id),
      title: title || src,
      name: '',
      // the account's own calendar is titled with its email: a clearer account than "Gmail"
      account: google && GMAIL.test(title) ? title : src,
      color: c.color || '#888888',
      writable: !readOnly,
      google,
      primary: google && title.includes('@'),
      holiday: HOLIDAY.test(title) && (c.isSubscribed === true || readOnly),
    };
  });
  for (const c of out) c.name = c.primary ? tr('יומן Google', 'Google Calendar') : c.title;
  // Google first, the primary calendar at the top
  const rank = (c: PhoneCalendar) => (c.primary ? 0 : c.google ? 1 : 2);
  return out.sort((a, b) => rank(a) - rank(b));
}

/** Where my events go by default: the Google account's primary calendar, else the first Google one, else the first writable */
export function defaultCalendar(cals: PhoneCalendar[]): PhoneCalendar | null {
  const w = cals.filter((c) => c.writable);
  return w.find((c) => c.primary) ?? w.find((c) => c.google) ?? w[0] ?? null;
}

/** The calendars whose events are shown: the chosen ones, or (none chosen yet) all but holiday calendars */
export function shownCalendars(cals: PhoneCalendar[], chosen: string[] | null): PhoneCalendar[] {
  if (chosen) return cals.filter((c) => chosen.includes(c.id));
  return cals.filter((c) => !c.holiday);
}

/** The fields of a calendar event (the plugin's CalendarEvent) that the app reads */
export interface RawEvent {
  id: string;
  title: string;
  calendarId: string | null;
  startDate: number;
  endDate: number;
  isAllDay: boolean;
  description: string | null;
  location: string | null;
  color: string | null;
  status?: string | null;
}

/** A phone calendar event as the app shows it */
export interface PhoneEvent {
  id: string;
  title: string;
  allDay: boolean;
  start: number;
  end: number;
  calendarId: string;
  /** the calendar's name as shown under the event ("יומן Google" for the account's own calendar) */
  calendarName: string;
  color: string;
  location?: string;
  /** the days it covers, yyyy-mm-dd */
  days: string[];
}

const utcKey = (ms: number) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

/**
 * The days an event covers. An all-day event is stored at UTC midnights on Android (end exclusive),
 * at local midnight on iOS (end 23:59:59 of its last day); a timed one runs on the phone's clock.
 */
export function eventDays(ev: Pick<RawEvent, 'startDate' | 'endDate' | 'isAllDay'>, platform: Platform): string[] {
  let first: Date;
  let last: Date;
  if (ev.isAllDay && platform === 'android') {
    first = fromKey(utcKey(ev.startDate));
    last = fromKey(utcKey(Math.max(ev.startDate, ev.endDate - 1)));
  } else {
    const s = new Date(ev.startDate);
    const e = new Date(Math.max(ev.startDate, ev.endDate - 1));
    first = new Date(s.getFullYear(), s.getMonth(), s.getDate(), 12);
    last = new Date(e.getFullYear(), e.getMonth(), e.getDate(), 12);
  }
  const n = Math.min(Math.max(0, daysBetween(first, last)), 62);
  return Array.from({ length: n + 1 }, (_, i) => dateKey(addDays(first, i)));
}

/** The phone's events to show: not the app's own copies (by id, or by their closing line), not cancelled */
export function inboundEvents(raw: RawEvent[], ownIds: Set<string>, calendars: PhoneCalendar[], platform: Platform): PhoneEvent[] {
  const byId = new Map(calendars.map((c) => [c.id, c]));
  const out: PhoneEvent[] = [];
  for (const r of raw) {
    const cal = r.calendarId != null ? byId.get(String(r.calendarId)) : undefined;
    if (!cal) continue;
    if (ownIds.has(String(r.id)) || hasOwnLine(r.description)) continue;
    if (r.status === 'canceled') continue;
    out.push({
      id: String(r.id),
      title: (r.title || '').trim() || tr('(ללא כותרת)', '(No title)'),
      allDay: !!r.isAllDay,
      start: r.startDate,
      end: r.endDate,
      calendarId: cal.id,
      calendarName: cal.name,
      color: r.color || cal.color,
      location: r.location?.trim() || undefined,
      days: eventDays(r, platform),
    });
  }
  // all-day first, then by time
  return out.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start - b.start);
}

/** Phone events by day, for the days of a range */
export function byDay(list: PhoneEvent[], from: Date, to: Date): Map<string, PhoneEvent[]> {
  const lo = dateKey(from);
  const hi = dateKey(to);
  const map = new Map<string, PhoneEvent[]>();
  for (const ev of list) {
    for (const k of ev.days) {
      if (k < lo || k > hi) continue;
      const arr = map.get(k);
      if (arr) {
        if (!arr.some((x) => x.id === ev.id && x.start === ev.start)) arr.push(ev);
      } else map.set(k, [ev]);
    }
  }
  return map;
}

/** One of the app's own copies already in the calendar on that day, not yet claimed (after a lost id or a restored backup) */
export function findOwnCopy(list: RawEvent[], occ: Occurrence, claimed: Set<string>, platform: Platform): RawEvent | undefined {
  return list.find((r) => !claimed.has(String(r.id)) && hasOwnLine(r.description) && (r.title || '').trim() === occ.title && eventDays(r, platform)[0] === occ.date);
}

/** Events whose reminder the calendar now carries: the app doesn't send its own notification for them too */
export function remindedByCalendar(events: MyEvent[], state: SyncState): Set<string> {
  const synced = new Set(Object.values(state.entries).map((e) => e.ev));
  return new Set(events.filter((e) => e.remind && e.remind !== 'none' && synced.has(e.id)).map((e) => e.id));
}
