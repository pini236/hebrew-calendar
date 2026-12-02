/**
 * Development only (`?mockcal=android` / `?mockcal=ios` with `npm run dev`): a stand-in phone calendar
 * with a Google account, so the settings section and the phone's events can be seen in a browser.
 * phonecal.ts imports this file only behind import.meta.env.DEV, so production builds leave it out.
 */
import type { CalApi } from './phonecal';
import type { Platform, RawCalendar, RawEvent } from './calsync';

const KEY = 'luach.mockcal.events';
const PERM = 'luach.mockcal.perm';

const CALS = (p: Platform): RawCalendar[] => {
  const g = (id: string, title: string, color: string, extra: Partial<RawCalendar> = {}): RawCalendar =>
    p === 'android'
      ? { id, title, color, allowsContentModifications: true, accountName: 'yael.levi@gmail.com', ownerAccount: id === '1' ? 'yael.levi@gmail.com' : `${id}@group.calendar.google.com`, visible: true, ...extra }
      : { id, title, color, allowsContentModifications: true, source: { type: 2, title: 'Gmail' }, type: 1, isSubscribed: false, isImmutable: false, ...extra };
  return [
    g('1', 'yael.levi@gmail.com', '#039be5'),
    g('2', 'משפחה', '#33b679'),
    g('3', 'חגים בישראל', '#0b8043', p === 'android' ? { allowsContentModifications: false, ownerAccount: 'en.jewish#holiday@group.v.calendar.google.com' } : { allowsContentModifications: false, isSubscribed: true }),
    p === 'android'
      ? { id: '4', title: 'My calendar', color: '#8e24aa', allowsContentModifications: true, accountName: 'My calendar', ownerAccount: 'My calendar', visible: true }
      : { id: '4', title: 'בית', color: '#8e24aa', allowsContentModifications: true, source: { type: 0, title: 'ב-iPhone' }, type: 0, isSubscribed: false, isImmutable: false },
  ];
};

/** A few events around today in the Google calendars */
function seed(p: Platform): RawEvent[] {
  const t = new Date();
  const at = (days: number, h: number, m = 0) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + days, h, m).getTime();
  const allDay = (days: number, len = 1) => {
    if (p === 'android') {
      const s = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate() + days);
      return { startDate: s, endDate: s + len * 86400000 };
    }
    return { startDate: at(days, 0), endDate: at(days + len - 1, 23, 59) };
  };
  const ev = (id: string, cal: string, title: string, times: { startDate: number; endDate: number }, isAllDay = false, location: string | null = null): RawEvent => ({
    id,
    title,
    calendarId: cal,
    ...times,
    isAllDay,
    description: null,
    location,
    color: null,
  });
  return [
    ev('m1', '1', 'פגישה עם רואה החשבון', { startDate: at(0, 10), endDate: at(0, 11) }, false, 'רחוב יפו 97'),
    ev('m2', '2', 'איסוף מהגן', { startDate: at(0, 16, 30), endDate: at(0, 17) }),
    ev('m3', '2', 'ארוחת ערב אצל ההורים', { startDate: at(2, 19), endDate: at(2, 21) }),
    ev('m4', '1', 'חופשה באילת', allDay(5, 3), true),
    ev('m5', '1', 'רופא שיניים', { startDate: at(-3, 8, 30), endDate: at(-3, 9) }),
    ev('m6', '1', 'יום ספורט בבית הספר', allDay(1), true),
    ev('m7', '3', 'חנוכה', allDay(2), true),
    ev('m8', '1', 'שיחת צוות', { startDate: at(8, 9), endDate: at(8, 9, 30) }),
    ev('m9', '2', 'יום הולדת לסבתא רחל', allDay(12), true),
  ];
}

export function mockApi(p: Platform): CalApi {
  const load = (): RawEvent[] => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (Array.isArray(s)) return s;
    } catch {
      /* ignore */
    }
    return seed(p);
  };
  const save = (l: RawEvent[]) => localStorage.setItem(KEY, JSON.stringify(l));
  // `?mockperm=denied` shows the line for a refused permission
  const deny = new URLSearchParams(location.search).get('mockperm') === 'denied';
  const toRaw = (id: string, o: Parameters<CalApi['create']>[0], cal: string): RawEvent => ({
    id,
    title: o.title,
    calendarId: cal,
    startDate: o.allDay && p === 'android' ? Date.UTC(new Date(o.start).getFullYear(), new Date(o.start).getMonth(), new Date(o.start).getDate()) : o.start,
    endDate: o.allDay ? (p === 'android' ? Date.UTC(new Date(o.start).getFullYear(), new Date(o.start).getMonth(), new Date(o.start).getDate() + 1) : o.start + 86399000) : o.end,
    isAllDay: o.allDay,
    description: o.notes,
    location: null,
    color: null,
  });
  return {
    platform: p,
    async permission(request) {
      if (deny) return request ? 'denied' : localStorage.getItem(PERM) ? 'denied' : 'prompt';
      if (localStorage.getItem(PERM) === 'granted') return 'granted';
      if (!request) return 'prompt';
      localStorage.setItem(PERM, 'granted');
      return 'granted';
    },
    async calendars() {
      return CALS(p);
    },
    async events(from, to, ids) {
      return load().filter((e) => ids.includes(String(e.calendarId)) && e.startDate < to && e.endDate > from);
    },
    async create(o, cal) {
      const l = load();
      const id = 'w' + Math.random().toString(36).slice(2, 9);
      l.push(toRaw(id, o, cal));
      save(l);
      return id;
    },
    async modify(id, o) {
      const l = load();
      const i = l.findIndex((e) => e.id === id);
      if (i < 0) throw new Error('not found');
      l[i] = toRaw(id, o, String(l[i].calendarId));
      save(l);
    },
    async remove(ids) {
      save(load().filter((e) => !ids.includes(e.id)));
    },
  };
}
