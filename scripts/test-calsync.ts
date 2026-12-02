/**
 * Tests for the phone-calendar sync plan (src/lib/calsync.ts), run with TZ=Asia/Jerusalem: npm test
 * Occurrences (the same days the app shows), reminders, the create / update / delete plan and its
 * idempotence, and reading the phone's events back without the app's own copies.
 */
import { HDate } from '@hebcal/core';
import { addDays, dateKey, eventOccursOn, fromKey } from '../src/lib/cal';
import {
  EMPTY_SYNC,
  alarmMinutes,
  byDay,
  defaultCalendar,
  emptyPlan,
  eventDays,
  expandOccurrences,
  findOwnCopy,
  hasOwnLine,
  inboundEvents,
  normalizeCalendars,
  occurrenceDates,
  ownLine,
  planSync,
  remindedByCalendar,
  shownCalendars,
  syncWindow,
  type Occurrence,
  type RawCalendar,
  type RawEvent,
  type SyncPlan,
  type SyncState,
} from '../src/lib/calsync';
import { setLang } from '../src/lib/i18n';
import type { MyEvent } from '../src/lib/store';

let pass = 0;
let fail = 0;
const ok = (c: unknown, msg: string) => (c ? pass++ : (fail++, console.log('  FAIL ' + msg)));
const eq = (a: unknown, b: unknown, msg: string) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

setLang('he');
const APP = 'לוח יהודי';
const NOW = new Date(2026, 11, 2, 10, 0);
const { from, to } = syncWindow(NOW);
const ev = (id: string, date: string, repeat: MyEvent['repeat'], extra: Partial<MyEvent> = {}): MyEvent => ({ id, title: `אירוע ${id}`, date, repeat, color: '#3f8f6b', ...extra });

/* ---------------- the window ---------------- */
eq([dateKey(from), dateKey(to)], ['2026-01-01', '2036-12-31'], 'window: this year and ten more');

/* ---------------- occurrences: exactly the days the app shows ---------------- */
const EVENTS: MyEvent[] = [
  ev('none-in', '2027-05-10', 'none'),
  ev('none-old', '2019-05-10', 'none'),
  ev('none-far', '2040-01-01', 'none'),
  ev('greg', '1990-03-15', 'greg-yearly'),
  ev('feb29', '1988-02-29', 'greg-yearly'),
  ev('heb', '1985-11-20', 'heb-yearly'),
  ev('heb-sunset', '1985-11-20', 'heb-yearly', { afterSunset: true }),
  ev('adar1-30', '2014-03-02', 'heb-yearly'), // 30 Adar I 5774
  ev('adar2', '2014-03-16', 'heb-yearly'), // 14 Adar II 5774 (Purim)
  ev('cheshvan30', '2015-11-12', 'heb-yearly'), // 30 Cheshvan 5776
  ev('yz', '2008-01-12', 'yahrzeit'),
  ev('yz-adar1-30', '2014-03-02', 'yahrzeit'),
  ev('yz-kislev30', '2013-12-03', 'yahrzeit'), // 30 Kislev 5774
  ev('yz-this-year', '2026-02-10', 'yahrzeit'), // died this year: the day itself, then the anniversaries
  ev('born-this-year', '2026-09-01', 'heb-yearly'),
];
// brute force: every day of the window through the app's own eventOccursOn
const scan = (e: MyEvent) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (eventOccursOn(e, d, new HDate(d)) !== null) out.push(dateKey(d));
  return out;
};
for (const e of EVENTS) eq(occurrenceDates(e, from, to).map(dateKey), scan(e), `occurrences of ${e.id} match the day-by-day check`);
eq(occurrenceDates(EVENTS[0], from, to).map(dateKey), ['2027-05-10'], 'a one-time event: its day');
eq(occurrenceDates(EVENTS[1], from, to).length, 0, 'a one-time event before the window: nothing');
eq(occurrenceDates(EVENTS[2], from, to).length, 0, 'a one-time event after the window: nothing yet');
eq(occurrenceDates(EVENTS[3], from, to).length, 11, 'Gregorian yearly: eleven years');
ok(occurrenceDates(EVENTS[4], from, to).map(dateKey).includes('2027-02-28') && occurrenceDates(EVENTS[4], from, to).map(dateKey).includes('2028-02-29'), '29 February: the 28th in an ordinary year');
const heb = occurrenceDates(EVENTS[5], from, to).map(dateKey);
ok(heb.length >= 10 && heb.length <= 12, 'Hebrew yearly: about one a year');
ok(heb.every((k) => new HDate(fromKey(k)).getMonth() === new HDate(fromKey('1985-11-20')).getMonth()), 'Hebrew yearly: always in the same Hebrew month');
const sunset = occurrenceDates(EVENTS[6], from, to).map(dateKey);
ok(sunset.every((k, i) => dateKey(addDays(fromKey(heb[i]), 1)) === k), 'after sunset: the next day each year');
const yz = occurrenceDates(EVENTS[13], from, to).map(dateKey);
eq(yz[0], '2026-02-10', 'a yahrzeit in the year of death: the day itself');
ok(yz.length >= 11, 'then every year');

/* ---------------- reminders ---------------- */
eq(alarmMinutes({ remind: 'day' }), -480, 'all-day, on the day at 08:00: 8 h after midnight');
eq(alarmMinutes({ remind: 'eve' }), 240, 'all-day, the evening before at 20:00: 4 h before');
eq(alarmMinutes({ remind: 'week' }), 7 * 1440 - 480, 'all-day, a week before at 08:00');
eq(alarmMinutes({ remind: 'day', remindTime: '06:30' }), -390, 'a chosen time');
eq(alarmMinutes({ remind: 'day', time: '19:00' }), 660, 'timed, on the day at 08:00: 11 h before 19:00');
eq(alarmMinutes({ remind: 'day', time: '07:00' }), 0, 'timed, reminder after the event: at its start');
eq(alarmMinutes({ remind: 'eve', time: '19:00' }), 1440 + 1140 - 1200, 'timed, the evening before at 20:00');
eq(alarmMinutes({ remind: 'none' }), null, 'no reminder');
eq(alarmMinutes({}), null, 'no reminder (unset)');

/* ---------------- what is written ---------------- */
const mine: MyEvent[] = [
  ev('a', '1961-12-04', 'heb-yearly', { title: 'יום הולדת לאבא', remind: 'eve', note: 'להתקשר' }),
  ev('b', '2027-01-10', 'none', { title: 'רופא שיניים', time: '09:30', remind: 'day' }),
  ev('c', '2008-01-12', 'yahrzeit', { title: 'יארצייט סבא משה' }),
];
const occ = expandOccurrences(mine, from, to, APP);
ok(new Set(occ.map((o) => o.key)).size === occ.length, 'every occurrence has its own key');
ok(occ.every((o) => hasOwnLine(o.notes) && o.notes.endsWith(ownLine(APP))), 'every copy ends with the app line');
ok(hasOwnLine('x\n— לוח עברי') && hasOwnLine('— לוח יהודי  ') && !hasOwnLine('לוח יהודי') && !hasOwnLine(null), 'the app line, in either name');
const a1 = occ.find((o) => o.eventId === 'a' && o.date >= '2027-01-01')!;
ok(a1.allDay && a1.end === a1.start && new Date(a1.start).getHours() === 0, 'all-day: local midnight, one day');
ok(a1.notes.split('\n')[0].includes('שנה') && a1.notes.includes('להתקשר'), 'notes: the Hebrew date with the years, and the note');
eq(a1.alarm, 240, 'its reminder');
const b1 = occ.find((o) => o.eventId === 'b')!;
ok(!b1.allDay && new Date(b1.start).getHours() === 9 && new Date(b1.start).getMinutes() === 30 && b1.end - b1.start === 3600000, 'timed: at its time, an hour long');
ok(!b1.notes.includes('שנה'), 'a one-time event: no years');
eq(occ.find((o) => o.eventId === 'c')!.alarm, null, 'no reminder, no alarm');

/* ---------------- the plan ---------------- */
const live = (list: MyEvent[]) => new Set(list.map((e) => e.id));
let n = 0;
/** what the sync does with a plan: the new state */
function apply(state: SyncState, plan: SyncPlan, cal: string): SyncState {
  const entries = { ...state.entries };
  for (const d of plan.deletes) delete entries[d.key];
  for (const { entry, occ: o } of plan.updates) entries[o.key] = { ...entry, hash: o.hash };
  for (const o of plan.creates) entries[o.key] = { id: `n${++n}`, cal, hash: o.hash, date: o.date, ev: o.eventId, allDay: o.allDay };
  return { entries, ok: true, at: 1 };
}
let p = planSync(occ, EMPTY_SYNC, 'g1', from, live(mine));
eq([p.creates.length, p.updates.length, p.deletes.length], [occ.length, 0, 0], 'first run: everything is created');
let st = apply(EMPTY_SYNC, p, 'g1');
ok(emptyPlan(planSync(occ, st, 'g1', from, live(mine))), 'second run, nothing changed: nothing to do');

// an edit: every occurrence of that event is updated, nothing else
const edited = mine.map((e) => (e.id === 'a' ? { ...e, title: 'יום הולדת לאבא 🎂' } : e));
p = planSync(expandOccurrences(edited, from, to, APP), st, 'g1', from, live(edited));
eq([p.creates.length, p.updates.length, p.deletes.length], [0, occ.filter((o) => o.eventId === 'a').length, 0], 'an edited title: its occurrences are updated');
ok(p.updates.every((u) => u.entry.ev === 'a'), 'only that event');

// the date moved: old days deleted, new days created
const moved = mine.map((e) => (e.id === 'b' ? { ...e, date: '2027-01-11' } : e));
p = planSync(expandOccurrences(moved, from, to, APP), st, 'g1', from, live(moved));
eq([p.creates.map((o) => o.date), p.deletes.map((d) => d.entry.date)], [['2027-01-11'], ['2027-01-10']], 'a moved date: the old day goes, the new one comes');

// a time added: an all-day copy can't become a timed one in place
const timed = mine.map((e) => (e.id === 'c' ? { ...e, time: '18:00' } : e));
p = planSync(expandOccurrences(timed, from, to, APP), st, 'g1', from, live(timed));
const nc = occ.filter((o) => o.eventId === 'c').length;
eq([p.creates.length, p.updates.length, p.deletes.length], [nc, 0, nc], 'all-day to timed: written again');

// deleted in the app: deleted from the calendar
const less = mine.filter((e) => e.id !== 'a');
p = planSync(expandOccurrences(less, from, to, APP), st, 'g1', from, live(less));
ok(p.deletes.length === occ.filter((o) => o.eventId === 'a').length && p.deletes.every((d) => d.entry.ev === 'a') && !p.creates.length, 'a deleted event: all its copies go');

// another calendar chosen: moved
p = planSync(occ, st, 'g2', from, live(mine));
eq([p.creates.length, p.deletes.length], [occ.length, occ.length], 'another calendar: delete there, create here');

// sync turned off: everything the app wrote is removed
p = planSync([], st, null, from, live(mine));
eq([p.creates.length, p.updates.length, p.deletes.length], [0, 0, Object.keys(st.entries).length], 'turned off: every copy is removed');

// a new year: last year's copies stay while their event does
const next = syncWindow(new Date(2027, 0, 5));
const occ2 = expandOccurrences(mine, next.from, next.to, APP);
p = planSync(occ2, st, 'g1', next.from, live(mine));
ok(!p.deletes.length, 'a new year: last year’s copies are kept');
ok(p.creates.length > 0 && p.creates.every((o) => o.date >= '2037-01-01'), 'and the window grows by a year at its end');
st = apply(st, p, 'g1');
ok(emptyPlan(planSync(occ2, st, 'g1', next.from, live(mine))), 'then nothing more to do');
p = planSync(expandOccurrences(less, next.from, next.to, APP), st, 'g1', next.from, live(less));
ok(p.deletes.some((d) => d.entry.date < '2027-01-01' && d.entry.ev === 'a'), 'last year’s copies go when their event is deleted');

/* ---------------- notifications: the calendar carries the reminder ---------------- */
eq([...remindedByCalendar(mine, st)].sort(), ['a', 'b'], 'events with a reminder and copies in the calendar');
eq(remindedByCalendar(mine, EMPTY_SYNC).size, 0, 'nothing synced: the app keeps its own notifications');

/* ---------------- calendars ---------------- */
const androidCals: RawCalendar[] = [
  { id: '7', title: 'My calendar', color: '#8e24aa', allowsContentModifications: true, accountName: 'My calendar', ownerAccount: 'My calendar' },
  { id: '3', title: 'חגים בישראל', color: '#0b8043', allowsContentModifications: false, accountName: 'yael@gmail.com', ownerAccount: 'he.jewish#holiday@group.v.calendar.google.com' },
  { id: '2', title: 'משפחה', color: '#33b679', allowsContentModifications: true, accountName: 'yael@gmail.com', ownerAccount: 'abc@group.calendar.google.com' },
  { id: '1', title: 'yael@gmail.com', color: '#039be5', allowsContentModifications: true, accountName: 'yael@gmail.com', ownerAccount: 'yael@gmail.com' },
];
const ac = normalizeCalendars([...androidCals, { id: '8', title: 'לא מסונכרן', color: '#000', allowsContentModifications: true, accountName: 'yael@gmail.com', ownerAccount: 'x@group.calendar.google.com', visible: false }], 'android');
ok(!ac.some((c) => c.id === '8'), 'a calendar hidden on the phone is left out');
eq(defaultCalendar(ac)?.id, '1', 'Android: the Google account’s own calendar by default');
eq(ac[0].id, '1', 'and it is listed first');
ok(!ac.find((c) => c.id === '3')!.writable, 'a holiday calendar is read-only');
eq(shownCalendars(ac, null).map((c) => c.id).sort(), ['1', '2', '7'], 'shown by default: all but holidays');
eq(shownCalendars(ac, ['3']).map((c) => c.id), ['3'], 'or the chosen ones');
eq(defaultCalendar(normalizeCalendars([androidCals[0]], 'android'))?.id, '7', 'no Google account: the first writable');
const iosCals: RawCalendar[] = [
  { id: 'H', title: 'בית', color: '#f00', allowsContentModifications: true, source: { type: 0, title: 'ב-iPhone' }, type: 0, isSubscribed: false },
  { id: 'G', title: 'yael@gmail.com', color: '#039be5', allowsContentModifications: true, source: { type: 2, title: 'Gmail' }, type: 1, isSubscribed: false },
  { id: 'B', title: 'ימי הולדת', color: '#999', allowsContentModifications: false, source: { type: 5, title: 'Other' }, type: 4, isSubscribed: false },
];
const ic = normalizeCalendars(iosCals, 'ios');
eq(defaultCalendar(ic)?.id, 'G', 'iPhone: the Gmail account’s calendar');
eq([ic.find((c) => c.id === 'G')!.name, ic.find((c) => c.id === 'G')!.account], ['יומן Google', 'yael@gmail.com'], 'iPhone: the account’s calendar by name, its email as the account');
ok(!ic.find((c) => c.id === 'B')!.writable, 'the contacts’ birthdays calendar is read-only');

/* ---------------- in: the phone's events ---------------- */
const raw = (id: string, cal: string, startDate: number, endDate: number, isAllDay = false, description: string | null = null, status: string | null = null): RawEvent => ({
  id, title: `ev ${id}`, calendarId: cal, startDate, endDate, isAllDay, description, location: null, color: null, status,
});
const t = (y: number, m: number, d: number, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi).getTime();
const list = inboundEvents(
  [
    raw('x1', '1', t(2026, 12, 2, 10), t(2026, 12, 2, 11)),
    raw('n1', '1', t(2026, 12, 2), t(2026, 12, 2), true, 'ט״ו כסלו\n— לוח יהודי'), // the app's own copy, id lost
    raw('n2', '1', t(2026, 12, 3), t(2026, 12, 3), true), // the app's own copy, by id
    raw('x2', '1', Date.UTC(2026, 11, 5), Date.UTC(2026, 11, 8), true), // all-day, three days (Android: UTC)
    raw('x3', '9', t(2026, 12, 2, 9), t(2026, 12, 2, 10)), // a calendar not shown
    raw('x4', '1', t(2026, 12, 2, 12), t(2026, 12, 2, 13), false, null, 'canceled'),
    raw('x5', '2', t(2026, 12, 4, 22), t(2026, 12, 5, 2)), // across midnight
  ],
  new Set(['n2']),
  shownCalendars(ac, ['1', '2']),
  'android',
);
eq(list.map((e) => e.id), ['x2', 'x1', 'x5'], 'the app’s own copies, cancelled events and hidden calendars are left out; all-day first');
eq(list.find((e) => e.id === 'x2')!.days, ['2026-12-05', '2026-12-06', '2026-12-07'], 'Android all-day: UTC days, the end not included');
eq(list.find((e) => e.id === 'x5')!.days, ['2026-12-04', '2026-12-05'], 'past midnight: both days');
eq(list.find((e) => e.id === 'x1')!.calendarName, 'יומן Google', 'the account’s own calendar reads "יומן Google"');
eq(list.find((e) => e.id === 'x5')!.calendarName, 'משפחה', 'others by their name');
eq(eventDays({ startDate: t(2026, 12, 5), endDate: t(2026, 12, 6, 23, 59), isAllDay: true }, 'ios'), ['2026-12-05', '2026-12-06'], 'iPhone all-day: local days, end inclusive');
const days = byDay(list, new Date(2026, 11, 1, 12), new Date(2026, 11, 6, 12));
eq([...days.keys()].sort(), ['2026-12-02', '2026-12-04', '2026-12-05', '2026-12-06'], 'by day, inside the range only');

// a lost id: the app's copy on that day is found again instead of written twice
const o0: Occurrence = occ.find((o) => o.eventId === 'b')!;
const there = [raw('q1', '1', o0.start, o0.end, false, 'x'), { ...raw('q2', '1', o0.start, o0.end, false, o0.notes), title: o0.title }];
eq(findOwnCopy(there, o0, new Set(), 'android')?.id, 'q2', 'found by its day, title and app line');
eq(findOwnCopy(there, o0, new Set(['q2']), 'android'), undefined, 'but never claimed twice');

console.log(`calsync: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
