import { useCallback, useEffect, useState } from 'react';
import type { City } from './cities';
import type { LangPref } from './i18n';
import type { HillulaFilter } from './hillulot';

export type HavdalahOpinion = 'deg8.5' | 'min42' | 'min50' | 'min72';
export type Theme = 'auto' | 'light' | 'dark';
export type TextSize = 'normal' | 'large' | 'xlarge';

export interface Settings {
  cityId: string;
  /** a location from GPS (overrides cityId when set) */
  gps: City | null;
  /** null = use the city's custom */
  candleMins: number | null;
  havdalah: HavdalahOpinion;
  useElevation: boolean;
  showLearning: boolean;
  showModern: boolean;
  /** ימי הילולא of tzaddikim on the day (src/lib/hillulot.ts) */
  hillulot: boolean;
  /** whose hillulot: all communities, or the whole of Israel's figures plus one community */
  hillulotFilter: HillulaFilter;
  theme: Theme;
  /** interface language: 'auto' follows the phone */
  lang: LangPref;
  /** 2 = saved after light became the default (an older 'auto' was never a choice) */
  themeV?: number;
  monthMode: 'greg' | 'heb';
  /** Friday alert time HH:MM (phone local time) */
  alertTime: string;
  alertWeeks: number;
  /** native apps: Friday notifications switched on */
  nativeAlerts: boolean;
  /** a place picked from the worldwide search (overrides cityId; GPS overrides it) */
  place: City | null;
  /** the last places picked, newest first (max 5) */
  recentPlaces: City[];
  textSize: TextSize;
  highContrast: boolean;
  /** native apps: zman id → minutes before it to notify (a missing id = off) */
  zmanAlerts: Record<string, number>;
  /** native apps: reminder before candle lighting (Shabbat and Yom Tov) */
  candleAlert: boolean;
  candleAlertMins: number;
  /** native apps: notification at the end of Shabbat / Yom Tov */
  havdalahAlert: boolean;
  /** native apps: notifications for the start and the end of fasts */
  fastAlerts: boolean;
  /** the user answered the first-open location card (located, picked a place, or kept the default) */
  locAsked?: boolean;
  /** each season's own preferences (src/lib/seasons.ts), by season id */
  seasons?: Record<string, Record<string, unknown>>;
  /** native apps: write my events into a calendar on the phone (Google Calendar through the phone's calendar store) */
  calOut: boolean;
  /** the phone calendar my events go into */
  calOutId: string | null;
  /** native apps: show the phone calendar's events in the app (read-only) */
  calIn: boolean;
  /** which phone calendars to show; null = all but holiday calendars (src/lib/calsync.ts defaultShown) */
  calInIds: string[] | null;
  /** native apps: a morning reminder to put on tefillin, on the days they are put on (src/lib/alerts.ts) */
  tefillinAlert: boolean;
  /** when: at a zman (misheyakir / sunrise) or at a fixed time of day */
  tefillinAt: 'misheyakir' | 'sunrise' | 'fixed';
  /** HH:MM, phone local time, for tefillinAt 'fixed' */
  tefillinTime: string;
  /** a second reminder before the latest time for Shema, unless "הנחתי" was tapped */
  tefillinFollowUp: boolean;
  /** put on during Chol HaMoed; null = by the place (not in Israel, yes abroad) */
  tefillinCholHamoed: boolean | null;
  /** the day (yyyy-mm-dd) "הנחתי" was last tapped: no more tefillin reminders that day */
  tefillinDone: string | null;
  /** native apps: anonymous usage statistics (src/lib/telemetry.ts); on unless switched off in Settings › פרטיות */
  analytics: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  cityId: 'jerusalem',
  gps: null,
  candleMins: null,
  havdalah: 'deg8.5',
  useElevation: false,
  showLearning: true,
  showModern: true,
  hillulot: true,
  hillulotFilter: 'all',
  theme: 'light',
  lang: 'auto',
  themeV: 2,
  monthMode: 'greg',
  alertTime: '08:00',
  alertWeeks: 52,
  nativeAlerts: false,
  place: null,
  recentPlaces: [],
  textSize: 'normal',
  highContrast: false,
  zmanAlerts: {},
  candleAlert: false,
  candleAlertMins: 30,
  havdalahAlert: false,
  fastAlerts: false,
  calOut: false,
  calOutId: null,
  calIn: false,
  calInIds: null,
  tefillinAlert: false,
  tefillinAt: 'misheyakir',
  tefillinTime: '07:00',
  tefillinFollowUp: true,
  tefillinCholHamoed: null,
  tefillinDone: null,
  analytics: true,
};

/** 'yahrzeit': yearly by the Hebrew date with the anniversary-of-death rules (Hebcal getYahrzeit) */
export type Repeat = 'none' | 'heb-yearly' | 'greg-yearly' | 'yahrzeit';
/** reminder for a personal event: on the day, the evening before, or a week before */
export type Remind = 'none' | 'day' | 'eve' | 'week';

export interface MyEvent {
  id: string;
  title: string;
  /** ISO yyyy-mm-dd of the original Gregorian date */
  date: string;
  repeat: Repeat;
  color: string;
  note?: string;
  time?: string;
  /** the event happened after sunset, so its Hebrew date is that of the next day */
  afterSunset?: boolean;
  remind?: Remind;
  /** HH:MM, phone local time, for the reminder */
  remindTime?: string;
}

export const REMIND_DEFAULT_TIME: Record<Exclude<Remind, 'none'>, string> = { day: '08:00', eve: '20:00', week: '08:00' };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode etc.) — keep working in memory */
  }
}

export function usePersistent<T>(key: string, fallback: T, merge?: (stored: T) => T) {
  const [value, setValue] = useState<T>(() => {
    const v = read(key, fallback);
    return merge ? merge(v) : v;
  });
  useEffect(() => write(key, value), [key, value]);
  const update = useCallback((v: T | ((prev: T) => T)) => setValue(v), []);
  return [value, update] as const;
}

export const SETTINGS_KEY = 'luach.settings.v1';
export const EVENTS_KEY = 'luach.events.v1';

const isCity = (c: unknown): c is City => {
  const x = c as City;
  return !!x && typeof x === 'object' && typeof x.name === 'string' && Number.isFinite(x.lat) && Number.isFinite(x.lon) && typeof x.tz === 'string';
};

/** Saved settings from any earlier version, filled up with the current defaults */
export function mergeSettings(s: Partial<Settings>): Settings {
  const m: Settings = { ...DEFAULT_SETTINGS, ...(s && typeof s === 'object' ? s : {}) };
  // light is the default since themeV 2: an 'auto' saved before then was the old default, not a choice
  if (!(s && typeof s === 'object' && s.themeV === 2)) {
    if (m.theme === 'auto') m.theme = 'light';
    m.themeV = 2;
  }
  if (!['auto', 'light', 'dark'].includes(m.theme)) m.theme = 'light';
  if (!['auto', 'he', 'en'].includes(m.lang)) m.lang = 'auto';
  if (!isCity(m.gps)) m.gps = null;
  if (!isCity(m.place)) m.place = null;
  m.recentPlaces = Array.isArray(m.recentPlaces) ? m.recentPlaces.filter(isCity).slice(0, 5) : [];
  if (!['normal', 'large', 'xlarge'].includes(m.textSize)) m.textSize = 'normal';
  m.hillulot = m.hillulot !== false;
  if (!['all', 'sephardi', 'ashkenazi', 'chassidut'].includes(m.hillulotFilter)) m.hillulotFilter = 'all';
  if (!m.zmanAlerts || typeof m.zmanAlerts !== 'object' || Array.isArray(m.zmanAlerts)) m.zmanAlerts = {};
  if (!Number.isFinite(m.candleAlertMins)) m.candleAlertMins = DEFAULT_SETTINGS.candleAlertMins;
  m.calOut = m.calOut === true;
  m.calIn = m.calIn === true;
  if (typeof m.calOutId !== 'string') m.calOutId = null;
  // one switch since version 60: syncing my events out also shows the calendar's events in the app
  if (m.calOut) m.calIn = true;
  m.calInIds = Array.isArray(m.calInIds) ? m.calInIds.filter((x) => typeof x === 'string') : null;
  m.tefillinAlert = m.tefillinAlert === true;
  if (!['misheyakir', 'sunrise', 'fixed'].includes(m.tefillinAt)) m.tefillinAt = 'misheyakir';
  if (typeof m.tefillinTime !== 'string' || !/^\d{2}:\d{2}$/.test(m.tefillinTime)) m.tefillinTime = DEFAULT_SETTINGS.tefillinTime;
  m.tefillinFollowUp = m.tefillinFollowUp !== false;
  if (typeof m.tefillinCholHamoed !== 'boolean') m.tefillinCholHamoed = null;
  if (typeof m.tefillinDone !== 'string') m.tefillinDone = null;
  // added in December 2026, on by default: only an explicit "off" keeps it off
  m.analytics = m.analytics !== false;
  return m;
}

export const EVENT_COLORS = ['#e0793c', '#3f8f6b', '#4a6fd1', '#b5487a', '#8a6ad6', '#c49a2c'];

export function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
