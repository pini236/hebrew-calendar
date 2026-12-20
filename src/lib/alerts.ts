/**
 * Which local notifications the native apps should have pending right now.
 *
 * Pure functions (no Capacitor), so the plan can be unit-tested: `npm test`.
 * The app calls planNotifications() on every open / resume and whenever the location,
 * the settings or the personal events change, and replaces the pending notifications with it.
 */
import { HDate, HebrewCalendar, flags } from '@hebcal/core';
import { WEEKDAYS_SHORT, addDays, dateKey, eventOccursOn, fastOf, hebDateStr, isYomKippur, itemTitle, rangeItems, roundTo, timeFmt, zmanim, type DayItem } from './cal';
import type { City } from './cities';
import { nativeAlerts, shabbatAlerts, shabbatName } from './ics';
import { REMIND_DEFAULT_TIME, type MyEvent, type Settings } from './store';
import { isHe, plural, tr } from './i18n';
import { SEASONS, SEASON_SLOTS, seasonContext } from './seasons';
import './seasons/all';

/** iOS keeps at most 64 pending local notifications per app (the rest are silently dropped) */
export const IOS_LIMIT = 64;

/** A zman alert whose label and hint read in the interface language wherever they are used */
const za = (id: string, he: string, en: string, hintHe?: string, hintEn?: string) => ({
  id,
  get label() {
    return tr(he, en);
  },
  get hint() {
    return hintHe && hintEn ? tr(hintHe, hintEn) : undefined;
  },
});

/** Zmanim a user can be notified about, in the order of the day. `label` is the notification wording. */
export const ZMAN_ALERTS: { readonly id: string; readonly label: string; readonly hint?: string }[] = [
  za('alot', 'עלות השחר', 'Alot HaShachar'),
  za('misheyakir', 'משיכיר', 'Misheyakir', 'טלית ותפילין', 'Tallit & tefillin'),
  za('sunrise', 'הנץ החמה', 'Sunrise'),
  za('shmaMGA', 'סוף זמן ק״ש (מג״א)', 'Latest Shema (MGA)'),
  za('shma', 'סוף זמן ק״ש (גר״א)', 'Latest Shema (GRA)'),
  za('tfillaMGA', 'סוף זמן תפילה (מג״א)', 'Latest Shacharit (MGA)'),
  za('tfilla', 'סוף זמן תפילה (גר״א)', 'Latest Shacharit (GRA)'),
  za('chatzot', 'חצות היום', 'Chatzot (midday)'),
  za('minchaG', 'מנחה גדולה', 'Mincha Gedola'),
  za('minchaK', 'מנחה קטנה', 'Mincha Ketana'),
  za('plag', 'פלג המנחה', 'Plag HaMincha'),
  za('sunset', 'שקיעה', 'Sunset'),
  za('tzeit', 'צאת הכוכבים', 'Nightfall (Tzeit)'),
  za('tzeitRT', 'צאת הכוכבים (ר״ת)', 'Tzeit (Rabbeinu Tam)'),
  za('chatzotNight', 'חצות הלילה', 'Chatzot (midnight)'),
];
export const ZMAN_OFFSETS = [0, 5, 10, 15, 30];
export const CANDLE_OFFSETS = [10, 15, 20, 30, 45, 60];

/**
 * Each kind of notification has its own id range, so one kind can be cancelled or replaced
 * without touching the others. The Friday alerts keep the ids the app has always used (yyyymmdd).
 */
export type Group = 'friday' | 'zmanim' | 'holiday' | 'events' | 'season' | 'tefillin';
export const GROUP_RANGES: Record<Group, readonly [number, number]> = {
  friday: [19_000_000, 30_000_000],
  zmanim: [100_000_000, 200_000_000],
  holiday: [200_000_000, 300_000_000],
  events: [300_000_000, 400_000_000],
  season: [400_000_000, 500_000_000],
  tefillin: [500_000_000, 600_000_000],
};
export const groupOf = (id: number): Group | null => {
  for (const g of Object.keys(GROUP_RANGES) as Group[]) if (id >= GROUP_RANGES[g][0] && id < GROUP_RANGES[g][1]) return g;
  return null;
};
/** base + days since 2000-01-01 × 100 + slot (0–99): stable for the same thing on the same day */
const EPOCH = new Date(2000, 0, 1, 12).getTime();
const dayNo = (d: Date) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime() - EPOCH) / 86400000);
const makeId = (g: Group, day: Date, slot: number) => GROUP_RANGES[g][0] + dayNo(day) * 100 + slot;

export type Channel = 'shabbat' | 'zmanim' | 'reminders' | 'seasons' | 'tefillin';
/** Android notification channels; the names read in the interface language when the channels are made */
export const CHANNELS: Record<Channel, { name: string; description: string }> = {
  get shabbat() {
    return {
      name: tr('שבת, חגים וצומות', 'Shabbat, holidays & fasts'),
      description: tr('התראה ביום שישי, הדלקת נרות, צאת שבת וחג, תחילת הצום וסיומו', 'Friday alert, candle lighting, end of Shabbat and Yom Tov, start and end of fasts'),
    };
  },
  get zmanim() {
    return { name: tr('זמני היום', 'Zmanim'), description: tr('התראות לפני הזמנים שבחרתם', 'Alerts before the zmanim you chose') };
  },
  get reminders() {
    return { name: tr('האירועים שלי', 'My events'), description: tr('תזכורות לימי הולדת, יארצייטים ואירועים', 'Reminders for birthdays, yahrzeits and events') };
  },
  get seasons() {
    return { name: tr('עונות ומועדים', 'Seasons'), description: tr('ספירת העומר, חנוכה ועוד', 'Sefirat HaOmer, Chanukah and more') };
  },
  get tefillin() {
    return { name: tr('תפילין', 'Tefillin'), description: tr('תזכורת להנחת תפילין בימי חול', 'A reminder to put on tefillin on weekdays') };
  },
};

/** The notification buttons the app registers (lib/native.ts); a notification names one with `actionType` */
export const ACTION_TYPES = {
  get tefillin() {
    return { id: 'tefillin', actions: [{ id: 'done', title: tr('הנחתי', 'Done') }] };
  },
};

export interface PlannedNotification {
  id: number;
  at: Date;
  title: string;
  body: string;
  /** handed back when the notification is tapped: { screen } opens that screen (App.tsx) */
  extra?: Record<string, string>;
  /** buttons on the notification (ACTION_TYPES) */
  actionType?: 'tefillin';
  group: Group;
  channel: Channel;
}

export interface Plan {
  list: PlannedNotification[];
  /** how far ahead each kind reaches, for the settings screen */
  zmanDays: number;
  fridayWeeks: number;
  events: number;
  holiday: number;
  tefillin: number;
}

/** How many days ahead each kind looks */
export const HORIZON = { zmanim: 10, holiday: 14, events: 60, fridayWeeks: 52, tefillin: 10 } as const;
/** Kept even when many zmanim are on; the zmanim get what is left, in whole days */
const RESERVE = { events: 20, fridayWeeks: 4 } as const;

const inMins = (m: number) => (m === 0 ? tr('עכשיו', 'now') : tr(`בעוד ${m} דק׳`, `in ${m} min`));

export function anyAlertsOn(s: Settings, events: MyEvent[] = []) {
  return (
    s.nativeAlerts ||
    s.candleAlert ||
    s.havdalahAlert ||
    s.fastAlerts ||
    Object.keys(s.zmanAlerts).length > 0 ||
    s.tefillinAlert ||
    events.some((e) => e.remind && e.remind !== 'none')
  );
}

/* ---------------- zmanim ---------------- */

export function zmanNotifications(from: Date, days: number, city: City, s: Settings, now: Date): PlannedNotification[][] {
  const on = ZMAN_ALERTS.map((z, slot) => ({ ...z, slot, mins: s.zmanAlerts[z.id] })).filter((z) => z.mins !== undefined && Number.isFinite(z.mins));
  if (!on.length) return [];
  const f = timeFmt(city.tz);
  const out: PlannedNotification[][] = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    const rows = zmanim(d, city, s).rows;
    const day: PlannedNotification[] = [];
    for (const z of on) {
      const row = rows.find((r) => r.id === z.id);
      if (!row) continue; // e.g. no alot in a northern summer
      const t = roundTo(row.time, row.round);
      const at = new Date(t.getTime() - z.mins * 60000);
      if (at.getTime() <= now.getTime() + 30000) continue;
      day.push({
        id: makeId('zmanim', d, z.slot),
        at,
        title: `${z.label} ${inMins(z.mins)}`,
        body: `${f.format(t)} · ${city.name}`,
        group: 'zmanim',
        channel: 'zmanim',
      });
    }
    day.sort((a, b) => a.at.getTime() - b.at.getTime());
    out.push(day);
  }
  return out;
}

/* ---------------- candle lighting, end of Shabbat / Yom Tov, fasts ---------------- */

/** The hour of `d` on the clock of time zone `tz` */
function hourIn(tz: string, d: Date) {
  return Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: tz }).format(d));
}

function occasion(items: DayItem[], next: DayItem[]) {
  const yt = next.find((i) => i.kind === 'yomtov') ?? next.find((i) => i.kind === 'cholhamoed');
  if (yt) return itemTitle(yt);
  const p = next.find((i) => i.kind === 'parasha');
  if (p) return shabbatName(p);
  const fast = items.find((i) => i.kind === 'fast');
  return fast ? itemTitle(fast) : tr('שבת', 'Shabbat');
}

export function holidayNotifications(from: Date, days: number, city: City, s: Settings, now: Date): PlannedNotification[] {
  if (!s.candleAlert && !s.havdalahAlert && !s.fastAlerts) return [];
  const start = addDays(from, -1); // a fast starting at dawn is announced the evening before
  const map = rangeItems(start, addDays(from, days + 1), city, s, false);
  const get = (d: Date) => map.get(dateKey(d)) ?? [];
  const f = timeFmt(city.tz);
  const out: PlannedNotification[] = [];
  const push = (d: Date, slot: number, at: Date, title: string, body: string) => {
    if (at.getTime() <= now.getTime() + 30000) return;
    out.push({ id: makeId('holiday', d, slot), at, title, body, group: 'holiday', channel: 'shabbat' });
  };
  for (let i = 0; i <= days; i++) {
    const d = addDays(start, i);
    const items = get(d);
    const next = get(addDays(d, 1));
    items.forEach((it, slot) => {
      if (!it.time) return;
      const t = it.time;
      if (it.kind === 'candles' && s.candleAlert) {
        const m = s.candleAlertMins;
        push(d, slot, new Date(t.getTime() - m * 60000), `🕯️ ${tr('הדלקת נרות', 'Candle lighting')} ${inMins(m)}`, `${f.format(t)} · ${city.name} · ${occasion(items, next)}`);
      } else if (it.kind === 'havdalah' && s.havdalahAlert) {
        const chag = items.some((x) => x.kind === 'yomtov');
        // Yom Kippur ends as a fast
        const what = items.some(isYomKippur)
          ? tr('סיום הצום', 'Fast ends')
          : d.getDay() === 6
            ? chag
              ? tr('צאת השבת והחג', 'Shabbat & Yom Tov end')
              : tr('צאת השבת', 'Shabbat ends')
            : tr('צאת החג', 'Yom Tov ends');
        push(d, slot, t, what, `${f.format(t)} · ${city.name}${items.some(isYomKippur) ? ' · ' + tr('יום הכיפורים', 'Yom Kippur') : ''}`);
      } else if (it.kind === 'fast-start' && s.fastAlerts) {
        // the hebcal item for a fast that starts at sunset sits on the day before the fast
        const hour = hourIn(city.tz, t);
        const fast = fastOf(get(hour < 12 ? d : addDays(d, 1))) ?? fastOf(items);
        const name = fast ? (isHe() ? fast.title : fast.en) : tr('צום', 'Fast');
        if (hour < 8) {
          // a dawn fast: no alarm at 4 a.m.; say it the evening before, while there is still time to eat
          const eve = addDays(d, -1);
          push(d, slot, new Date(eve.getFullYear(), eve.getMonth(), eve.getDate(), 21, 0), tr(`מחר ${name}`, `Tomorrow: ${name}`), `${tr('תחילת הצום', 'Fast begins')} ${f.format(t)} · ${city.name}`);
        } else {
          push(d, slot, new Date(t.getTime() - 30 * 60000), tr(`${name}: הצום מתחיל בעוד 30 דק׳`, `${name}: fast begins in 30 min`), `${f.format(t)} · ${city.name}`);
        }
      } else if (it.kind === 'fast-end' && s.fastAlerts) {
        // Yom Kippur's end is also its havdalah: one alert, not two
        if (s.havdalahAlert && items.some((x) => x.kind === 'havdalah' && x.time?.getTime() === t.getTime())) return;
        const fast = fastOf(items);
        const name = fast && (isHe() ? fast.title : fast.en);
        push(d, slot, t, tr('סיום הצום', 'Fast ends'), `${f.format(t)} · ${city.name}${name ? ' · ' + name : ''}`);
      }
    });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/* ---------------- Friday alerts ---------------- */

export function fridayNotifications(from: Date, weeks: number, city: City, s: Settings, now: Date): PlannedNotification[] {
  if (!s.nativeAlerts) return [];
  return nativeAlerts(shabbatAlerts(from, weeks, city, s), city, s.alertTime)
    .filter((a) => a.at.getTime() > now.getTime() + 30000)
    .map((a) => ({ ...a, group: 'friday' as const, channel: 'shabbat' as const }));
}

/* ---------------- personal events ---------------- */

export function eventNotifications(from: Date, days: number, events: MyEvent[], now: Date): PlannedNotification[] {
  const withRemind = events.filter((e) => e.remind && e.remind !== 'none');
  if (!withRemind.length) return [];
  const out: PlannedNotification[] = [];
  const slots = new Map<string, number>();
  // an occurrence up to a week after the window can still need its "a week before" reminder inside it
  for (let i = 0; i <= days + 7; i++) {
    const d = addDays(from, i);
    const hd = new HDate(d);
    for (const e of withRemind) {
      const years = eventOccursOn(e, d, hd);
      if (years === null) continue;
      const kind = e.remind as 'day' | 'eve' | 'week';
      const [hh, mm] = (e.remindTime || REMIND_DEFAULT_TIME[kind]).split(':').map(Number);
      const fire = kind === 'day' ? d : addDays(d, kind === 'eve' ? -1 : -7);
      const at = new Date(fire.getFullYear(), fire.getMonth(), fire.getDate(), hh || 0, mm || 0);
      if (at.getTime() <= now.getTime() + 30000 || at.getTime() > addDays(from, days).getTime() + 86400000) continue;
      const k = dateKey(fire);
      const slot = slots.get(k) ?? 0;
      if (slot > 99) continue;
      slots.set(k, slot + 1);
      const when = kind === 'day' ? tr('היום', 'Today') : kind === 'eve' ? tr('מחר', 'Tomorrow') : tr('בעוד שבוע', 'In a week');
      const age = e.repeat !== 'none' && years > 0 ? ` · ${tr(`${years} שנה`, `${years} ${plural(years, 'year', 'years')}`)}` : '';
      // a yahrzeit begins the evening before: the memorial candle is lit then
      const candle = e.repeat === 'yahrzeit' && kind !== 'week' ? tr(' · נר נשמה בערב', ' · light a memorial candle in the evening') : '';
      out.push({
        id: makeId('events', fire, slot),
        at,
        title: e.title,
        body: `${when}, ${tr('יום ', '')}${WEEKDAYS_SHORT[d.getDay()]} ${hebDateStr(hd, false)}${e.time ? ` · ${e.time}` : ''}${age}${kind === 'eve' && e.repeat === 'yahrzeit' ? tr(' · נר נשמה הערב', ' · memorial candle tonight') : candle}`,
        group: 'events',
        channel: 'reminders',
      });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/* ---------------- tefillin ---------------- */

/** How a day stands for tefillin: none on Shabbat and Yom Tov; on Tish'a B'Av they are put on at Mincha */
export type TefillinDay = 'none' | 'morning' | 'cholhamoed' | 'mincha';

export function tefillinDay(d: Date, il: boolean): TefillinDay {
  if (d.getDay() === 6) return 'none';
  const evs = HebrewCalendar.getHolidaysOnDate(new HDate(d), il) ?? [];
  if (evs.some((e) => e.getFlags() & flags.CHAG)) return 'none';
  if (evs.some((e) => e.getFlags() & flags.CHOL_HAMOED)) return 'cholhamoed';
  if (evs.some((e) => e.getDesc().startsWith("Tish'a B'Av") && !(e.getFlags() & flags.EREV))) return 'mincha';
  return 'morning';
}

/** Put on during Chol HaMoed? The user's custom, or by the place: not in Israel, yes abroad */
export const tefillinOnCholHamoed = (s: Settings, city: City) => s.tefillinCholHamoed ?? !city.il;

/** The follow-up comes this long before the latest time for Shema (GRA), unless "done" was tapped */
export const TEFILLIN_FOLLOW_MINS = 30;

/** When the morning reminder is due on day `d` (null: no such zman that day) */
export function tefillinTime(d: Date, city: City, s: Settings): Date | null {
  if (s.tefillinAt === 'fixed') {
    const [hh, mm] = (s.tefillinTime || '07:00').split(':').map(Number);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh || 0, mm || 0);
  }
  const row = zmanim(d, city, s).rows.find((r) => r.id === s.tefillinAt);
  return row ? roundTo(row.time, row.round) : null;
}

export function tefillinNotifications(from: Date, days: number, city: City, s: Settings, now: Date): PlannedNotification[] {
  if (!s.tefillinAlert) return [];
  const f = timeFmt(city.tz);
  const out: PlannedNotification[] = [];
  const cholHamoed = tefillinOnCholHamoed(s, city);
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    if (s.tefillinDone === dateKey(d)) continue;
    const kind = tefillinDay(d, city.il);
    if (kind === 'none' || (kind === 'cholhamoed' && !cholHamoed)) continue;
    const rows = zmanim(d, city, s).rows;
    const at = (id: string) => {
      const r = rows.find((x) => x.id === id);
      return r ? roundTo(r.time, r.round) : null;
    };
    const push = (slot: number, when: Date, title: string, body: string) => {
      if (when.getTime() <= now.getTime() + 30000) return;
      out.push({ id: makeId('tefillin', d, slot), at: when, title, body, extra: { tefillinDay: dateKey(d) }, actionType: 'tefillin', group: 'tefillin', channel: 'tefillin' });
    };
    if (kind === 'mincha') {
      const mincha = at('minchaG');
      if (mincha) push(0, mincha, tr('תפילין במנחה', 'Tefillin at Mincha'), `${tr('תשעה באב', "Tish'a B'Av")} · ${tr('מנחה גדולה', 'Mincha Gedola')} ${f.format(mincha)} · ${city.name}`);
      continue;
    }
    const first = tefillinTime(d, city, s);
    const shma = at('shma');
    const tail = `${city.name}${kind === 'cholhamoed' ? ' · ' + tr('חול המועד', 'Chol HaMoed') : ''}`;
    if (first) push(0, first, tr('הנחת תפילין', 'Tefillin'), shma ? `${tr('סוף זמן ק״ש', 'Latest Shema')} ${f.format(shma)} · ${tail}` : tail);
    if (s.tefillinFollowUp && shma) {
      const follow = new Date(shma.getTime() - TEFILLIN_FOLLOW_MINS * 60000);
      // only when it comes well after the first reminder
      if (!first || follow.getTime() - first.getTime() >= 15 * 60000) {
        push(1, follow, tr('תזכורת: תפילין', 'Reminder: tefillin'), `${tr('סוף זמן ק״ש', 'Latest Shema')} ${inMins(TEFILLIN_FOLLOW_MINS)} · ${f.format(shma)} · ${tail}`);
      }
    }
  }
  return out;
}

/* ---------------- seasons (src/lib/seasons.ts) ---------------- */

export function seasonNotifications(from: Date, days: number, city: City, s: Settings, now: Date): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  for (const season of SEASONS) {
    if (!season.notifications) continue;
    for (const n of season.notifications(from, days, now, seasonContext(season.id, city, s))) {
      // the season's id is its own slot within the day; place it in the season range
      const slot = SEASON_SLOTS[season.id] + (n.id % 20);
      out.push({ ...n, id: makeId('season', n.at, slot), group: 'season', channel: 'seasons' });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/* ---------------- the whole plan, within the budget ---------------- */

/**
 * Everything to schedule, at most `budget` notifications (iOS: 64 in total).
 * Priority: personal event reminders (the 20 soonest), candle lighting / end of Shabbat / fasts
 * for two weeks, the seasons, tefillin for 10 days, the next 4 Friday alerts; then as many whole
 * days of zmanim as fit (up to 10; fewer days when many zmanim are on); whatever is left extends
 * the Friday alerts (up to a year) and the remaining event reminders.
 */
export function planNotifications(opts: { now: Date; city: City; settings: Settings; events: MyEvent[]; budget?: number }): Plan {
  const { now, city, settings: s, events } = opts;
  const budget = opts.budget ?? IOS_LIMIT;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);

  const evs = eventNotifications(start, HORIZON.events, events, now);
  const hol = holidayNotifications(start, HORIZON.holiday, city, s, now);
  const fri = fridayNotifications(start, HORIZON.fridayWeeks, city, s, now);
  const sea = seasonNotifications(start, HORIZON.holiday, city, s, now);
  const tef = tefillinNotifications(start, HORIZON.tefillin, city, s, now);

  const take: PlannedNotification[] = [];
  const room = () => budget - take.length;
  const add = (xs: PlannedNotification[]) => {
    const n = Math.max(0, Math.min(xs.length, room()));
    take.push(...xs.slice(0, n));
    return n;
  };

  let evN = add(evs.slice(0, RESERVE.events));
  const holN = add(hol);
  add(sea);
  const tefN = add(tef);
  let friN = add(fri.slice(0, RESERVE.fridayWeeks));

  // zmanim: whole days while they fit
  let zmanDays = 0;
  const zDays = zmanNotifications(start, HORIZON.zmanim, city, s, now);
  for (const day of zDays) {
    if (!day.length) {
      zmanDays++;
      continue;
    }
    if (day.length > room()) {
      if (zmanDays === 0) add(day); // never leave today without its zmanim if anything fits
      break;
    }
    add(day);
    zmanDays++;
  }
  if (!zDays.length) zmanDays = 0;

  friN += add(fri.slice(RESERVE.fridayWeeks));
  evN += add(evs.slice(RESERVE.events));

  take.sort((a, b) => a.at.getTime() - b.at.getTime());
  return { list: take, zmanDays, fridayWeeks: friN, events: evN, holiday: holN, tefillin: tefN };
}
