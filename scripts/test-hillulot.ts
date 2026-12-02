/**
 * Tests for ימי הילולא (src/data/hillulot.ts, src/lib/hillulot.ts): npm test
 * The list itself (valid dates, sources, no figure twice), and where each hillula falls over 30 years:
 * leap years (Adar, Adar I, Adar II), 30 Cheshvan / Kislev in short years, the year of death.
 */
import { HDate, months } from '@hebcal/core';
import { HILLULOT, SOURCES, type Hillula } from '../src/data/hillulot';
import { MONTH_NUM, dayHillulot, hillulaDate, hillulaLine, hillulaName, hillulotOn } from '../src/lib/hillulot';
import { setLang } from '../src/lib/i18n';
import { DEFAULT_SETTINGS } from '../src/lib/store';

let pass = 0;
let fail = 0;
const ok = (c: unknown, msg: string) => (c ? pass++ : (fail++, console.log('  FAIL ' + msg)));
const leap = (y: number) => HDate.isLeapYear(y);

/* ---------------- the list ---------------- */

const THIRTY = new Set(['tishrei', 'cheshvan', 'kislev', 'shevat', 'adar1', 'nisan', 'sivan', 'av']);
const ids = new Set<string>();
const heNames = new Set<string>();
const enNames = new Set<string>();
for (const h of HILLULOT) {
  const at = `${h.id} (${h.day} ${h.month})`;
  ok(!ids.has(h.id), `${at}: id appears twice`);
  ok(!heNames.has(h.he), `${at}: Hebrew name appears twice`);
  ok(!enNames.has(h.en), `${at}: English name appears twice`);
  ids.add(h.id);
  heNames.add(h.he);
  enNames.add(h.en);
  ok(Number.isInteger(h.day) && h.day >= 1 && h.day <= 30, `${at}: day out of range`);
  ok(h.day < 30 || THIRTY.has(h.month), `${at}: this month never has a 30th`);
  ok(h.month in MONTH_NUM, `${at}: unknown month`);
  // a leap-year month needs the leap year it was in; plain Adar is a common year's
  if (h.month === 'adar1' || h.month === 'adar2') ok(h.year !== undefined && leap(h.year), `${at}: Adar I/II needs a leap year of death`);
  if (h.month === 'adar' && h.year !== undefined) ok(!leap(h.year), `${at}: ${h.year} is a leap year: say Adar I or Adar II`);
  // the 30th of a month that can be short: the anniversary depends on the year
  if (h.day === 30 && ['cheshvan', 'kislev', 'adar1'].includes(h.month)) ok(h.year !== undefined, `${at}: the 30th needs the year of death`);
  // the day existed in the year of death
  if (h.year !== undefined) {
    const d = new HDate(h.day, MONTH_NUM[h.month], h.year);
    ok(d.getDate() === h.day && d.getMonth() === MONTH_NUM[h.month], `${at}: no such day in ${h.year}`);
    ok(h.year > 3000 && h.year < 5790, `${at}: year ${h.year} out of range`);
  }
  ok(['general', 'sephardi', 'ashkenazi', 'chassidut'].includes(h.community), `${at}: community`);
  ok(h.he.trim() && h.en.trim() && h.desc.trim() && h.descEn.trim(), `${at}: names and descriptions`);
  ok(!h.place === !h.placeEn && !h.note === !h.noteEn, `${at}: place / note in both languages`);
  ok(/[֐-׿]/.test(h.he + h.desc) && !/[֐-׿]/.test(h.en + h.descEn + (h.placeEn ?? '') + (h.noteEn ?? '')), `${at}: language of the texts`);
  // at least two independent sources (Hamichlol and the yeshiva wiki are both Hebrew Wikipedia)
  ok(h.src.every((s) => s in SOURCES), `${at}: unknown source code`);
  const indep = new Set(h.src.map((s) => (s === 'YW' ? 'M' : s)));
  ok(indep.size >= 2, `${at}: needs two independent sources`);
}
ok(HILLULOT.length >= 130, `about 150 entries (${HILLULOT.length})`);
// balance between the communities
const count = (c: Hillula['community']) => HILLULOT.filter((h) => h.community === c).length;
ok(count('sephardi') >= 25 && count('ashkenazi') >= 25 && count('chassidut') >= 25 && count('general') >= 15, 'every community is well represented');

/* ---------------- 30 years: each one exactly once, on the right day ---------------- */

/** The month and day we expect, worked out from the rules on their own (not through Hebcal's yahrzeit) */
function expected(h: Hillula, y: number): [number, number] {
  if (h.month === 'adar' || h.month === 'adar2') return [leap(y) ? months.ADAR_II : months.ADAR_I, h.day];
  if (h.month === 'adar1') return !leap(y) && h.day === 30 ? [months.SHVAT, 30] : [months.ADAR_I, h.day];
  return [MONTH_NUM[h.month], h.day];
}

const Y0 = 5780;
const Y1 = 5810;
let leapYears = 0;
for (let y = Y0; y <= Y1; y++) {
  if (leap(y)) leapYears++;
  // walk every day of the year
  const seen = new Map<string, HDate[]>();
  const start = new HDate(1, months.TISHREI, y);
  const days = HDate.daysInYear(y);
  for (let i = 0; i < days; i++) {
    const hd = start.add(i, 'd');
    for (const h of hillulotOn(hd)) {
      const arr = seen.get(h.id);
      if (arr) arr.push(hd);
      else seen.set(h.id, [hd]);
    }
  }
  for (const h of HILLULOT) {
    const at = `${h.id} in ${y}`;
    const got = seen.get(h.id) ?? [];
    if (h.year !== undefined && y <= h.year) {
      ok(got.length === 0 && hillulaDate(h, y) === null, `${at}: no hillula in the year of death or before`);
      continue;
    }
    ok(got.length === 1, `${at}: once a year (got ${got.length})`);
    const [m, d] = expected(h, y);
    ok(got[0] && got[0].getMonth() === m && got[0].getDate() === d, `${at}: expected ${d}/${m}, got ${got[0]?.toString()}`);
    // and on the civil day the app looks up
    if (got[0]) ok(hillulotOn(got[0].greg()).some((x) => x.id === h.id), `${at}: found from the Gregorian date`);
  }
}
ok(leapYears >= 10, 'the 30 years include leap years');

/* ---------------- Adar ---------------- */

const byId = (id: string) => HILLULOT.find((h) => h.id === id)!;
const on = (d: number, m: number, y: number) => hillulotOn(new HDate(d, m, y)).map((h) => h.id);
ok(leap(5784) && !leap(5785), 'test years: 5784 leap, 5785 common');
// Moshe Rabbeinu, 7 Adar: Adar II in a leap year (Shulchan Aruch 568:7), Adar in a common one
ok(on(7, months.ADAR_II, 5784).includes('moshe') && !on(7, months.ADAR_I, 5784).includes('moshe'), '7 Adar in a leap year is 7 Adar II');
ok(on(7, months.ADAR_I, 5785).includes('moshe'), '7 Adar in a common year');
// the Chida (died 11 Adar of a common year): the same
ok(on(11, months.ADAR_II, 5784).includes('chida') && on(11, months.ADAR_I, 5785).includes('chida'), 'the Chida: Adar II / Adar');
// Rav Shlomo Zalman Auerbach died 20 Adar I 5755: Adar I in leap years, Adar in common ones (beside the Bach)
ok(on(20, months.ADAR_I, 5784).includes('shlomo-zalman-auerbach') && !on(20, months.ADAR_II, 5784).includes('shlomo-zalman-auerbach'), 'died in Adar I: Adar I in a leap year');
ok(on(20, months.ADAR_II, 5784).includes('bach') && !on(20, months.ADAR_I, 5784).includes('bach'), 'the Bach (common-year Adar) is in Adar II');
ok(on(20, months.ADAR_I, 5785).join() === ['shlomo-zalman-auerbach', 'bach'].join(), 'both on 20 Adar of a common year');
// Rav Moshe Feinstein died 13 Adar II 5746: Adar II / Adar
ok(on(13, months.ADAR_II, 5784).includes('moshe-feinstein') && on(13, months.ADAR_I, 5785).includes('moshe-feinstein'), 'died in Adar II: Adar II / Adar');

/* ---------------- the 30th, with made-up figures (no one on the list died on a 30th that can vanish) ---------------- */

const fake = (day: number, month: Hillula['month'], year: number): Hillula => ({
  id: 'fake', he: 'בדיקה', en: 'Test', day, month, year, community: 'general', desc: 'בדיקה', descEn: 'Test', src: ['Y', 'M'],
});
const longCheshvan = (y: number) => HDate.longCheshvan(y);
const shortKislev = (y: number) => HDate.shortKislev(y);
const findYear = (from: number, test: (y: number) => boolean) => {
  for (let y = from; y < from + 40; y++) if (test(y)) return y;
  throw new Error('no such year');
};
let checked30 = 0;
// died on 30 Cheshvan, and the first anniversary had a 30th: 30 Cheshvan when it exists, else 1 Kislev
{
  const y = findYear(5700, (x) => longCheshvan(x) && longCheshvan(x + 1));
  const h = fake(30, 'cheshvan', y);
  for (let t = Y0; t <= Y1; t++) {
    const d = hillulaDate(h, t)!;
    const want = longCheshvan(t) ? [months.CHESHVAN, 30] : [months.KISLEV, 1];
    ok(d.getMonth() === want[0] && d.getDate() === want[1], `30 Cheshvan ${y} in ${t}: got ${d.toString()}`);
    checked30++;
  }
}
// died on 30 Cheshvan, and the next year's Cheshvan was short: the last day of Cheshvan, the day before
// 1 Kislev (Calendrical Calculations): 29 Cheshvan in a short year, 30 in a long one
{
  const y = findYear(5700, (x) => longCheshvan(x) && !longCheshvan(x + 1));
  const h = fake(30, 'cheshvan', y);
  for (let t = Y0; t <= Y1; t++) {
    const d = hillulaDate(h, t)!;
    ok(d.getMonth() === months.CHESHVAN && d.getDate() === (longCheshvan(t) ? 30 : 29), `30 Cheshvan ${y} (short next year) in ${t}: got ${d.toString()}`);
    checked30++;
  }
}
// the same for Kislev (the last day of Kislev when the first anniversary had no 30th)
{
  const y = findYear(5700, (x) => !shortKislev(x) && !shortKislev(x + 1));
  const h = fake(30, 'kislev', y);
  for (let t = Y0; t <= Y1; t++) {
    const d = hillulaDate(h, t)!;
    const want = !shortKislev(t) ? [months.KISLEV, 30] : [months.TEVET, 1];
    ok(d.getMonth() === want[0] && d.getDate() === want[1], `30 Kislev ${y} in ${t}: got ${d.toString()}`);
    checked30++;
  }
}
{
  const y = findYear(5700, (x) => !shortKislev(x) && shortKislev(x + 1));
  const h = fake(30, 'kislev', y);
  for (let t = Y0; t <= Y1; t++) {
    const d = hillulaDate(h, t)!;
    ok(d.getMonth() === months.KISLEV && d.getDate() === (shortKislev(t) ? 29 : 30), `30 Kislev ${y} (short next year) in ${t}: got ${d.toString()}`);
    checked30++;
  }
}
// 30 Adar I: in a common year the last day of Shevat
{
  const y = findYear(5700, (x) => leap(x));
  const h = fake(30, 'adar1', y);
  for (let t = Y0; t <= Y1; t++) {
    const d = hillulaDate(h, t)!;
    const want = leap(t) ? [months.ADAR_I, 30] : [months.SHVAT, 30];
    ok(d.getMonth() === want[0] && d.getDate() === want[1], `30 Adar I ${y} in ${t}: got ${d.toString()}`);
    checked30++;
  }
}
ok(checked30 === 5 * (Y1 - Y0 + 1), 'the 30th checked every year');
ok([...Array(Y1 - Y0 + 1)].some((_, i) => !longCheshvan(Y0 + i)) && [...Array(Y1 - Y0 + 1)].some((_, i) => shortKislev(Y0 + i)), 'the years include short Cheshvan and Kislev');

/* ---------------- the days in the screenshots, the year of death, the filter ---------------- */

const tevet20 = new HDate(20, months.TEVET, 5787).greg();
ok(hillulotOn(tevet20).map((h) => h.id).join() === 'rambam,abir-yaakov', `20 Tevet 5787: the Rambam and the Abir Yaakov (${tevet20.toDateString()})`);
const iyar18 = new HDate(18, months.IYYAR, 5787).greg();
ok(hillulotOn(iyar18).map((h) => h.id).join() === 'rashbi,rema', '18 Iyar 5787: Rashbi and the Rema');
ok(!on(10, months.SIVAN, 5783).includes('edelstein') && on(10, months.SIVAN, 5784).includes('edelstein'), 'Rav Edelstein (d. 10 Sivan 5783): from 5784');

const tevet24 = new HDate(24, months.TEVET, 5787);
ok(hillulotOn(tevet24, 'sephardi').length === 0, '24 Tevet: nothing for Sephardim');
ok(hillulotOn(tevet24, 'chassidut').map((h) => h.id).join() === 'alter-rebbe,shem-mishmuel,dessler', '24 Tevet, Chassidut: the rebbes and the Ashkenazi gedolim');
ok(hillulotOn(tevet24, 'ashkenazi').map((h) => h.id).join() === 'dessler', '24 Tevet, Ashkenazim: without the rebbes');
ok(hillulotOn(new HDate(20, months.TEVET, 5787), 'sephardi').length === 2 && hillulotOn(new HDate(20, months.TEVET, 5787), 'ashkenazi').map((h) => h.id).join() === 'rambam', '20 Tevet: the Rambam for everyone');
ok(dayHillulot(tevet20, DEFAULT_SETTINGS).length === 2 && dayHillulot(tevet20, { ...DEFAULT_SETTINGS, hillulot: false }).length === 0, 'the setting switches them off');
ok(DEFAULT_SETTINGS.hillulot === true && DEFAULT_SETTINGS.hillulotFilter === 'all', 'on by default, all communities');

setLang('he');
const rambam = byId('rambam');
ok(hillulaName(rambam) === 'הרמב״ם' && hillulaLine(rambam).endsWith(' · טבריה'), 'Hebrew name and line');
setLang('en');
ok(hillulaName(rambam) === 'Rambam (Maimonides)' && hillulaLine(rambam).endsWith(' · Tiberias'), 'English name and line');
ok(hillulaLine(byId('shmuel')).includes('Megillat Taanit'), 'a dispute is shown');
setLang('he');

console.log(`hillulot: ${pass} passed, ${fail} failed (${HILLULOT.length} entries)`);
if (fail) process.exit(1);
