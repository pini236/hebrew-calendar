/**
 * The phone's calendar (Google Calendar on the phone), through @ebarooni/capacitor-calendar:
 * CalendarContract on Android, EventKit on iOS. The plan itself is in calsync.ts (pure, tested).
 *
 * Nothing leaves the phone from here: the app only reads and writes the phone's own calendar store,
 * and the phone's Google account syncs that calendar with Google by itself.
 *
 * Development only: `?mockcal=android` or `?mockcal=ios` in the URL stands in a fake calendar
 * (phonecal-mock.ts), so the screens can be seen in a browser. Production builds never include it.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { dateKey, addDays } from './cal';
import {
  EMPTY_SYNC,
  byDay,
  emptyPlan,
  expandOccurrences,
  findOwnCopy,
  inboundEvents,
  normalizeCalendars,
  planSync,
  shownCalendars,
  syncWindow,
  type Occurrence,
  type PhoneCalendar,
  type PhoneEvent,
  type Platform,
  type RawCalendar,
  type RawEvent,
  type SyncState,
} from './calsync';
import type { MyEvent, Settings } from './store';

export type Perm = 'granted' | 'denied' | 'prompt';

/** What the app needs from the calendar plugin (or from the development stand-in) */
export interface CalApi {
  platform: Platform;
  permission(request: boolean): Promise<Perm>;
  calendars(): Promise<RawCalendar[]>;
  events(from: number, to: number, calendarIds: string[]): Promise<RawEvent[]>;
  create(o: Occurrence, calendarId: string): Promise<string | null>;
  modify(id: string, o: Occurrence): Promise<void>;
  remove(ids: string[]): Promise<void>;
}

const mockFlag = (): Platform | null => {
  if (!import.meta.env.DEV || typeof location === 'undefined') return null;
  const p = new URLSearchParams(location.search).get('mockcal');
  return p === 'ios' || p === 'android' ? p : null;
};

/** The app can reach a calendar on this device: the Android and iPhone apps (not the web / PWA) */
export const calendarAvailable = () => Capacitor.isNativePlatform() || mockFlag() !== null;
/** Which phone: the iPhone needs a word about adding the Google account in its Settings */
export const calendarPlatform = (): Platform => mockFlag() ?? (Capacitor.getPlatform() === 'ios' ? 'ios' : 'android');

let apiP: Promise<CalApi> | null = null;
function api(): Promise<CalApi> {
  if (!apiP) {
    const mock = mockFlag();
    if (import.meta.env.DEV && mock) apiP = import('./phonecal-mock').then((m) => m.mockApi(mock));
    else apiP = nativeApi();
    apiP.catch(() => (apiP = null));
  }
  return apiP;
}

async function nativeApi(): Promise<CalApi> {
  const { CapacitorCalendar, CalendarPermissionScope } = await import('@ebarooni/capacitor-calendar');
  const platform: Platform = Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
  const fields = (o: Occurrence) => ({
    title: o.title,
    startDate: o.start,
    endDate: o.end,
    isAllDay: o.allDay,
    description: o.notes,
    // no alarm: the app's own notifications are the reminders (an empty list also clears any on an update)
    alerts: [] as number[],
  });
  return {
    platform,
    async permission(request) {
      const check = async () => {
        const r = (await CapacitorCalendar.checkPermission({ scope: CalendarPermissionScope.READ_CALENDAR })).result;
        const w = (await CapacitorCalendar.checkPermission({ scope: CalendarPermissionScope.WRITE_CALENDAR })).result;
        if (r === 'granted' && w === 'granted') return 'granted' as const;
        return r === 'denied' || w === 'denied' ? ('denied' as const) : ('prompt' as const);
      };
      const now = await check();
      if (now === 'granted' || !request) return now;
      // Android: read + write; iOS 17+: full access (it shows the Info.plist text)
      await CapacitorCalendar.requestFullCalendarAccess();
      return (await check()) === 'granted' ? 'granted' : 'denied';
    },
    async calendars() {
      return (await CapacitorCalendar.listCalendars()).result as unknown as RawCalendar[];
    },
    async events(from, to, calendarIds) {
      if (!calendarIds.length) return [];
      return (await CapacitorCalendar.listEventsInRange({ from, to, calendarIds })).result as unknown as RawEvent[];
    },
    async create(o, calendarId) {
      return (await CapacitorCalendar.createEvent({ ...fields(o), calendarId })).id;
    },
    async modify(id, o) {
      await CapacitorCalendar.modifyEvent({ id, ...fields(o) });
    },
    async remove(ids) {
      if (ids.length) await CapacitorCalendar.deleteEventsById({ ids });
    },
  };
}

/* ---------------- permission and calendars ---------------- */

export async function calendarPermission(request: boolean): Promise<Perm> {
  try {
    return await (await api()).permission(request);
  } catch {
    return 'denied';
  }
}

export async function listPhoneCalendars(): Promise<PhoneCalendar[]> {
  const a = await api();
  return normalizeCalendars(await a.calendars(), a.platform);
}

/* ---------------- what the app wrote: kept on the phone, by occurrence ---------------- */

const STATE_KEY = 'luach.calsync.v1';

function loadState(): SyncState {
  try {
    const s = JSON.parse(localStorage.getItem(STATE_KEY) || 'null') as SyncState | null;
    if (s && typeof s === 'object' && s.entries && typeof s.entries === 'object') return { ...EMPTY_SYNC, ...s };
  } catch {
    /* storage unavailable */
  }
  return { ...EMPTY_SYNC, entries: {} };
}
function saveState(s: SyncState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

/* ---------------- status, for the settings screen ---------------- */

export type SyncPhase = 'idle' | 'running' | 'done' | 'denied' | 'error';
export interface SyncStatus {
  phase: SyncPhase;
  /** calendar events the app keeps in the calendar (this year on) */
  count: number;
}
let status: SyncStatus = { phase: 'idle', count: 0 };
const listeners = new Set<() => void>();
function setStatus(s: SyncStatus) {
  status = s;
  listeners.forEach((l) => l());
}
export function useSyncStatus() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}

/** Tell the views to read the phone's events again (after a sync, a resume, a settings change) */
export const PHONECAL_EVENT = 'luachi:phonecal';
const changed = () => window.dispatchEvent(new Event(PHONECAL_EVENT));

/* ---------------- out: my events into the calendar ---------------- */

let chain: Promise<unknown> = Promise.resolve();

/**
 * Make the calendar hold exactly my events (create the missing, update the changed, delete the
 * removed). Runs when sync is turned on, after every change to the events, and on open / resume.
 * Never asks for permission (the settings screen does, when the user turns sync on).
 * Calls run one after another, so two quick edits can't write the same event twice.
 */
export function syncOut(events: MyEvent[], s: Pick<Settings, 'calOut' | 'calOutId'>, appName: string): Promise<void> {
  const run = chain.catch(() => {}).then(() => doSync(events, s, appName));
  chain = run;
  return run;
}

async function doSync(events: MyEvent[], s: Pick<Settings, 'calOut' | 'calOutId'>, appName: string) {
  const state = loadState();
  const calendarId = s.calOut ? s.calOutId : null;
  if (!calendarId && !Object.keys(state.entries).length) {
    setStatus({ phase: 'idle', count: 0 });
    return;
  }
  const a = await api();
  if ((await a.permission(false)) !== 'granted') {
    saveState({ ...state, ok: false });
    setStatus({ phase: calendarId ? 'denied' : 'idle', count: 0 });
    return;
  }
  const now = new Date();
  const { from, to } = syncWindow(now);
  const desired = calendarId ? expandOccurrences(events, from, to, appName) : [];
  const plan = planSync(desired, state, calendarId, from, new Set(events.map((e) => e.id)));
  const count = () => Object.values(state.entries).filter((e) => e.cal === calendarId).length;
  if (emptyPlan(plan)) {
    saveState({ ...state, ok: !!calendarId, at: Date.now() });
    setStatus({ phase: calendarId ? 'done' : 'idle', count: calendarId ? count() : 0 });
    return;
  }
  setStatus({ phase: 'running', count: count() });
  let failed = 0;
  let steps = 0;
  const step = () => {
    if (++steps % 20 === 0) saveState(state); // a closed app mid-way never forgets what it wrote
  };

  // deletes: an id that is already gone (deleted in the calendar) is fine
  for (let i = 0; i < plan.deletes.length; i += 50) {
    const part = plan.deletes.slice(i, i + 50);
    try {
      await a.remove(part.map((d) => d.entry.id));
    } catch {
      for (const d of part) await a.remove([d.entry.id]).catch(() => {});
    }
    for (const d of part) delete state.entries[d.key];
    step();
  }

  // a fresh start on this phone (a restored backup, a reinstall): look for the app's copies already
  // in the calendar before writing new ones, so nothing is doubled
  const fresh = !Object.keys(state.entries).length;
  const claimed = new Set<string>();
  const sameDay = async (o: Occurrence) => {
    const d = new Date(o.start);
    const lo = addDays(d, -1).getTime();
    const hi = addDays(d, 2).getTime();
    const list = await a.events(lo, hi, [calendarId!]).catch(() => [] as RawEvent[]);
    return findOwnCopy(list, o, claimed, a.platform);
  };
  const write = async (o: Occurrence, existing?: RawEvent) => {
    let id: string | null = null;
    if (existing) {
      claimed.add(String(existing.id));
      await a.modify(String(existing.id), o);
      id = String(existing.id);
    } else id = await a.create(o, calendarId!);
    if (!id) throw new Error('no id');
    state.entries[o.key] = { id, cal: calendarId!, hash: o.hash, date: o.date, ev: o.eventId, allDay: o.allDay };
  };

  for (const { entry, occ } of plan.updates) {
    try {
      await a.modify(entry.id, occ);
      state.entries[occ.key] = { ...entry, hash: occ.hash, date: occ.date };
    } catch {
      // gone, or its id changed (iOS can renumber after a server sync): find it on its day, or write it again
      delete state.entries[occ.key];
      try {
        await write(occ, await sameDay(occ));
      } catch {
        failed++;
      }
    }
    step();
  }
  for (const occ of plan.creates) {
    try {
      await write(occ, fresh ? await sameDay(occ) : undefined);
    } catch {
      failed++;
    }
    step();
  }

  state.ok = !!calendarId && failed === 0;
  state.at = Date.now();
  saveState(state);
  setStatus({ phase: !calendarId ? 'idle' : failed ? 'error' : 'done', count: count() });
  changed();
}

/* ---------------- in: the calendar's events in the app ---------------- */

let calCache: Promise<PhoneCalendar[]> | null = null;
const rangeCache = new Map<string, Promise<PhoneEvent[]>>();
let version = 0;

/** Forget what was read (the calendar may have changed while the app was in the background) */
export function refreshPhoneEvents() {
  calCache = null;
  rangeCache.clear();
  version++;
  changed();
}

/** The last read of the calendar's events, for a line under the settings' options (what was read, or why not) */
export interface ReadInfo {
  at: number;
  calendars: number;
  events: number;
  /** calendars whose events could not be read, with the reason */
  failed: { name: string; error: string }[];
  error?: string;
  /** temporary, while the read is being checked on a phone: the range asked for and what came back */
  range?: string;
  raw?: number;
  sample?: string[];
}
let lastRead: ReadInfo | null = null;
const readListeners = new Set<() => void>();
function setRead(r: ReadInfo) {
  lastRead = r;
  readListeners.forEach((l) => l());
}
export function useLastRead() {
  return useSyncExternalStore(
    (l) => {
      readListeners.add(l);
      return () => readListeners.delete(l);
    },
    () => lastRead,
  );
}
const errText = (e: unknown) => String((e as { message?: string })?.message ?? e ?? '').slice(0, 120) || 'error';

async function readRange(from: Date, to: Date, chosen: string[] | null): Promise<PhoneEvent[]> {
  try {
    if ((await calendarPermission(false)) !== 'granted') {
      setRead({ at: Date.now(), calendars: 0, events: 0, failed: [], error: 'no permission' });
      return [];
    }
    const a = await api();
    if (!calCache) calCache = a.calendars().then((r) => normalizeCalendars(r, a.platform));
    calCache.catch(() => (calCache = null));
    const cals = shownCalendars(await calCache, chosen);
    if (!cals.length) {
      setRead({ at: Date.now(), calendars: 0, events: 0, failed: [] });
      return [];
    }
    // a day either side: Android keeps all-day events at UTC midnights
    const lo = addDays(from, -1).getTime();
    const hi = addDays(to, 2).getTime();
    // one calendar at a time: a calendar the plugin can't read (a contacts' birthdays calendar, an account
    // being removed) must not hide the others
    const raw: RawEvent[] = [];
    const failed: ReadInfo['failed'] = [];
    for (const c of cals) {
      try {
        raw.push(...(await a.events(lo, hi, [c.id])));
      } catch (e) {
        failed.push({ name: c.account ? `${c.name} (${c.account})` : c.name, error: errText(e) });
      }
    }
    const own = new Set(Object.values(loadState().entries).map((e) => e.id));
    const list = inboundEvents(raw, own, cals, a.platform);
    const t = (ms: number) => new Date(ms).toISOString().slice(0, 16);
    setRead({
      at: Date.now(),
      calendars: cals.length,
      events: list.length,
      failed,
      range: `${dateKey(from)} – ${dateKey(to)}`,
      raw: raw.length,
      sample: raw.slice(0, 12).map((r) => {
        const shown = list.find((x) => x.id === String(r.id));
        return `${(r.title || '').slice(0, 24)} | cal ${r.calendarId} | ${r.isAllDay ? 'allday ' : ''}${t(r.startDate)}→${t(r.endDate)} | ${shown ? shown.days.join(',') : 'hidden'}`;
      }),
    });
    return list;
  } catch (e) {
    setRead({ at: Date.now(), calendars: 0, events: 0, failed: [], error: errText(e) });
    throw e;
  }
}

const EMPTY = new Map<string, PhoneEvent[]>();

/**
 * The phone calendar's events for the days from `from` to `to`, by day (yyyy-mm-dd).
 * Empty when "show the calendar's events" is off, on the web, or without permission.
 */
export function usePhoneEvents(from: Date, to: Date, s: Pick<Settings, 'calIn' | 'calInIds'>): Map<string, PhoneEvent[]> {
  const on = s.calIn && calendarAvailable();
  const ids = s.calInIds ? s.calInIds.join(',') : '*';
  const lo = dateKey(from);
  const hi = dateKey(to);
  const [res, setRes] = useState<{ key: string; map: Map<string, PhoneEvent[]> }>({ key: '', map: EMPTY });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on2 = () => setTick((t) => t + 1);
    window.addEventListener(PHONECAL_EVENT, on2);
    return () => window.removeEventListener(PHONECAL_EVENT, on2);
  }, []);
  const key = `${lo}|${hi}|${ids}|${version}`;
  useEffect(() => {
    if (!on) return;
    let live = true;
    let p = rangeCache.get(key);
    if (!p) {
      p = readRange(from, to, s.calInIds);
      rangeCache.set(key, p);
      p.catch(() => rangeCache.delete(key));
    }
    p.then((list) => live && setRes({ key, map: byDay(list, from, to) })).catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, key, tick]);
  return on && res.key.startsWith(`${lo}|${hi}|${ids}|`) ? res.map : EMPTY;
}
