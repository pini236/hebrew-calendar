/**
 * Tests for fast days and Erev Pesach on היום (src/lib/fasts.ts), Yom Kippur as a fast (src/lib/cal.ts, the
 * alerts and the widget), and Al HaNissim (src/lib/cal.ts).   npm test   (runs with TZ=Asia/Jerusalem)
 */
import { holidayNotifications } from '../src/lib/alerts';
import { agendaRows } from '../src/components/dayinfo';
import { alHaNissim, dateKey, isWalledCity, prayerNotes, rangeItems, zmanim } from '../src/lib/cal';
import { findCity } from '../src/lib/cities';
import { chametzOn, chametzShown, fastAround, fastShown } from '../src/lib/fasts';
import { setLang } from '../src/lib/i18n';
import { DEFAULT_SETTINGS, type Settings } from '../src/lib/store';
import { buildWidgetData } from '../src/lib/widget';

let failed = 0;
let passed = 0;
function check(cond: unknown, msg: string) {
  if (cond) passed++;
  else {
    failed++;
    console.log('  FAIL ' + msg);
  }
}

setLang('he');
const jlm = findCity('jerusalem')!;
const ta = findCity('tel-aviv')!;
const ny = findCity('new-york')!;
const s: Settings = DEFAULT_SETTINGS;
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const at = (y: number, m: number, d: number, h: number, mi = 0) => new Date(y, m - 1, d, h, mi);
const hm = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' });
const sunsetOf = (d: Date) => zmanim(d, jlm, s).sunset;

/* ---- 1. a fast from dawn: Asara B'Tevet 5787 (Sunday, 20 Dec 2026) ---- */
{
  const eve = day(2026, 12, 19);
  const f = fastAround(eve, jlm, s)!;
  check(f && f.title === 'עשרה בטבת' && !f.major && !f.yk, `the day before: finds עשרה בטבת (got ${f?.title})`);
  check(dateKey(f.startDay) === '2026-12-20' && dateKey(f.endDay) === '2026-12-20', 'it starts and ends on the fast day');
  check(f.start.getTime() < f.end.getTime() && hm(f.start) < '06:00' && hm(f.end) > '16:30', `dawn to nightfall (${hm(f.start)}–${hm(f.end)})`);
  check(!fastShown(f, eve, at(2026, 12, 19, 15), true, sunsetOf(eve)), 'Motzei Shabbat before sunset: still the usual card');
  check(fastShown(f, eve, at(2026, 12, 19, 18), true, sunsetOf(eve)), 'after sunset the evening before: the fast card');
  check(!fastShown(f, eve, at(2026, 12, 18, 18), false, sunsetOf(eve)), 'the day before, looked at from another day: the usual card');
  const fd = day(2026, 12, 20);
  const g = fastAround(fd, jlm, s)!;
  check(fastShown(g, fd, at(2026, 12, 20, 9, 7), true, sunsetOf(fd)), 'the fast day in the morning: the fast card');
  check(!fastShown(g, fd, new Date(g.end.getTime() + 60000), true, sunsetOf(fd)), 'after the fast ends: back to the usual card');
  check(fastShown(g, fd, at(2026, 12, 25, 9), false, sunsetOf(fd)), 'the fast day looked at from another day: the fast card');
  check(fastAround(day(2026, 12, 21), jlm, s) === null, 'the day after: no fast');
}

/* ---- 2. Tish'a B'Av 5787 (Thursday, 12 Aug 2027): from sunset, shown all the day before ---- */
{
  const eve = day(2027, 8, 11);
  const f = fastAround(eve, jlm, s)!;
  check(f && f.major && f.title === 'תשעה באב', `Erev Tish'a B'Av: finds תשעה באב (got ${f?.title})`);
  check(dateKey(f.startDay) === '2027-08-11' && Math.abs(f.start.getTime() - sunsetOf(eve).getTime()) < 90000, `it starts at sunset the evening before (${hm(f.start)})`);
  check(fastShown(f, eve, at(2027, 8, 11, 9), true, sunsetOf(eve)), 'the morning before: already the fast card');
}

/* ---- 3. Yom Kippur 5788 (Monday, 11 Oct 2027): a fast, not just a Yom Tov ---- */
{
  const map = rangeItems(day(2027, 10, 10), day(2027, 10, 11), jlm, s);
  const eve = map.get('2027-10-10')!;
  const yk = map.get('2027-10-11')!;
  const fs = eve.find((i) => i.kind === 'fast-start');
  const fe = yk.find((i) => i.kind === 'fast-end');
  const hav = yk.find((i) => i.kind === 'havdalah');
  check(fs && Math.abs(fs.time!.getTime() - sunsetOf(day(2027, 10, 10)).getTime()) < 90000, 'Erev Yom Kippur: "תחילת הצום" at sunset');
  check(fe && hav && fe.time!.getTime() === hav.time!.getTime(), 'Yom Kippur: "סיום הצום" at havdalah');
  const f = fastAround(day(2027, 10, 10), jlm, s)!;
  check(f && f.yk && f.major && f.title === 'יום הכיפורים', `fastAround on its eve: יום הכיפורים (got ${f?.title})`);
  check(f.candles && f.candles.getTime() < f.start.getTime(), 'with candle lighting before the fast begins');
  check(fastAround(day(2027, 10, 9), jlm, s) === null, 'two days before: no fast');
  // the agenda: one row for its end, not "צאת החג" and "סיום הצום" side by side
  const rows = agendaRows([], yk, [], day(2027, 10, 11), () => true, 40);
  check(rows.filter((r) => r.time.getTime() === hav!.time!.getTime()).length === 1, 'agenda: one row at the end of Yom Kippur');
  check(rows.some((r) => r.name === 'סיום הצום'), 'agenda: it is called "סיום הצום"');
  // the alerts: the fast's alerts work for it, and its end is one alert
  const all: Settings = { ...s, fastAlerts: true, havdalahAlert: true, candleAlert: true };
  const n = holidayNotifications(day(2027, 10, 9), 4, jlm, all, at(2027, 10, 1, 12));
  check(n.some((x) => x.title.startsWith('יום הכיפורים: הצום מתחיל')), 'alert: "יום הכיפורים: הצום מתחיל בעוד 30 דק׳"');
  const ends = n.filter((x) => x.at.getTime() === hav!.time!.getTime());
  check(ends.length === 1 && ends[0].title === 'סיום הצום', `alert at its end: one, "סיום הצום" (got ${ends.map((x) => x.title).join(' / ')})`);
  const fastOnly = holidayNotifications(day(2027, 10, 9), 4, jlm, { ...s, fastAlerts: true, havdalahAlert: false, candleAlert: false }, at(2027, 10, 1, 12));
  check(fastOnly.filter((x) => x.title === 'סיום הצום').length === 1, 'fast alerts alone: "סיום הצום" fires on Yom Kippur');
  // the widget counts down to "סיום הצום", with no second "צאת השבת" in the same minute
  const w = buildWidgetData(day(2027, 10, 11), 1, jlm, s);
  const wz = w.days[0].z;
  check(wz.some((x) => x.n === 'סיום הצום') && !wz.some((x) => x.n === 'צאת השבת'), `widget: "סיום הצום" only (got ${wz.map((x) => x.n).join(', ')})`);
}

/* ---- 4. no main card for Ta'anit Bechorot; Erev Pesach shows the chametz deadlines ---- */
{
  const ep = day(2027, 4, 21);
  check(fastAround(day(2027, 4, 20), jlm, s) === null && fastAround(ep, jlm, s) === null, "Ta'anit Bechorot: no fast card");
  const c = chametzOn(ep, zmanim(ep, jlm, s))!;
  check(c && c.eat.getTime() < c.burn.getTime(), `Erev Pesach: eat by ${c && hm(c.eat)}, burn by ${c && hm(c.burn)}`);
  check(chametzShown(c, at(2027, 4, 21, 8), true) && !chametzShown(c, new Date(c.burn.getTime() + 60000), true), 'shown until the time to burn chametz');
  check(chametzOn(day(2027, 4, 20), zmanim(day(2027, 4, 20), jlm, s)) === null, '13 Nisan: nothing');
}

/* ---- 5. Al HaNissim ---- */
{
  check(!alHaNissim(day(2026, 12, 4), false), '24 Kislev 5787 (Erev Chanukah): no');
  check(alHaNissim(day(2026, 12, 5), false), '25 Kislev: yes');
  check(alHaNissim(day(2026, 12, 12), false), '2 Tevet 5787, the eighth day: yes');
  check(!alHaNissim(day(2026, 12, 13), false), '3 Tevet: no');
  // 5787 is a leap year: Purim is in Adar II (23–24 Mar 2027)
  check(!alHaNissim(day(2027, 2, 21), false), '14 Adar I (Purim Katan): no');
  check(alHaNissim(day(2027, 3, 23), false) && !alHaNissim(day(2027, 3, 23), true), '14 Adar II: yes, except in Jerusalem');
  check(!alHaNissim(day(2027, 3, 24), false) && alHaNissim(day(2027, 3, 24), true), '15 Adar II (Shushan Purim): only in Jerusalem');
  // 5788, not a leap year: Purim on 14 Adar (13 Mar 2028)
  check(alHaNissim(day(2028, 3, 12), false) && !alHaNissim(day(2028, 3, 13), false), '5788: 14 Adar yes, 15 Adar no');
  check(isWalledCity(jlm) && !isWalledCity(ta) && !isWalledCity(ny), 'Jerusalem is walled; Tel Aviv and New York are not');
  check(isWalledCity({ id: 'here', il: true, lat: 31.79, lon: 35.2 }), 'a located position in Jerusalem counts as Jerusalem');
  const notes = (d: Date, c = ta) => prayerNotes(d, c.il, rangeItems(d, d, c, s).get(dateKey(d)) ?? [], isWalledCity(c));
  check(!notes(day(2027, 3, 24)).includes('על הניסים'), 'prayer notes, Shushan Purim in Tel Aviv: no Al HaNissim');
  check(notes(day(2027, 3, 24), jlm).includes('על הניסים'), 'prayer notes, Shushan Purim in Jerusalem: Al HaNissim');
}

console.log(`fasts: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
