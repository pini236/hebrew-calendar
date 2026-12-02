/**
 * ימי הילולא: which tzaddik's yahrzeit falls on a day (the list is in src/data/hillulot.ts).
 *
 * The anniversary in any year comes from Hebcal's yahrzeit rules (HebrewCalendar.getYahrzeit, after
 * Calendrical Calculations), the same ones the app uses for personal yahrzeits: 30 Cheshvan / Kislev
 * in a year where the month is short, 30 Adar I in a common year, and so on.
 *
 * Adar in a leap year. A tzaddik who died in Adar of a common year is remembered in Adar II.
 * That is the ruling of the Shulchan Aruch for a yahrzeit (OC 568:7: "יתענה באדר שני"), and in Eretz
 * Yisrael the custom for the days of Adar, Moshe Rabbeinu's 7 Adar among them, is Adar II as well.
 * The Rema there puts it in Adar I, some keep both, and the Mishnah Berurah (on OC 580) brings that
 * Ashkenazim abroad keep 7 Adar in Adar I. Sources: yeshiva.org.il/midrash/49201 and
 * kipa.co.il/חדשות/1152575-0 (7 Adar in a leap year), yeshiva.org.il/ask/113892 (a yahrzeit in Adar).
 * Hebcal on its own would keep such a date in Adar I, so we hand it over as a death in Adar II, which
 * Hebcal places in the last month of every year: Adar in a common year, Adar II in a leap year.
 * Someone who died in Adar I or Adar II of a leap year keeps that month in leap years and Adar in
 * common ones, as Hebcal does (Rav Shlomo Zalman Auerbach, 20 Adar I; Rav Moshe Feinstein, 13 Adar II).
 */
import { HDate, HebrewCalendar, months } from '@hebcal/core';
import { HILLULOT, type HebMonth, type Hillula } from '../data/hillulot';
import { isHe } from './i18n';

export type { Hillula, Community } from '../data/hillulot';

/** Settings › ימי הילולא: whose days to show */
export type HillulaFilter = 'all' | 'sephardi' | 'ashkenazi' | 'chassidut';

export const MONTH_NUM: Record<HebMonth, number> = {
  nisan: months.NISAN,
  iyar: months.IYYAR,
  sivan: months.SIVAN,
  tammuz: months.TAMUZ,
  av: months.AV,
  elul: months.ELUL,
  tishrei: months.TISHREI,
  cheshvan: months.CHESHVAN,
  kislev: months.KISLEV,
  tevet: months.TEVET,
  shevat: months.SHVAT,
  adar: months.ADAR_I,
  adar1: months.ADAR_I,
  adar2: months.ADAR_II,
};

/** The last leap year before `y` */
function leapBefore(y: number) {
  let x = y - 1;
  while (!HDate.isLeapYear(x)) x--;
  return x;
}

/**
 * The date of death as Hebcal should see it. Only the day, the month and (where the rules need it)
 * the year matter; the anniversary is never asked for a year before it.
 */
function deathDate(h: Hillula, hyear: number): HDate {
  // Adar of a common year: remembered as Adar II (see above)
  if (h.month === 'adar') return new HDate(h.day, months.ADAR_II, leapBefore(hyear));
  // the year decides Adar I/II and the 30th of Cheshvan/Kislev; for any other day, any earlier year will do
  return new HDate(h.day, MONTH_NUM[h.month], h.year ?? hyear - 1);
}

/** The hillula in a Hebrew year, or null in the year of death and before it */
export function hillulaDate(h: Hillula, hyear: number): HDate | null {
  if (h.year !== undefined && hyear <= h.year) return null;
  return HebrewCalendar.getYahrzeit(hyear, deathDate(h, hyear)) ?? null;
}

/** The community filter: everyone sees the figures of the whole of Israel; Chassidim also the Ashkenazi gedolim */
export function shownFor(h: Hillula, f: HillulaFilter) {
  if (f === 'all' || h.community === 'general') return true;
  if (f === 'chassidut') return h.community === 'chassidut' || h.community === 'ashkenazi';
  return h.community === f;
}

// one Hebrew year at a time, by "month-day" of the anniversary
const byYear = new Map<number, Map<string, Hillula[]>>();
const dayKey = (hd: HDate) => `${hd.getMonth()}-${hd.getDate()}`;

function yearIndex(hyear: number) {
  let m = byYear.get(hyear);
  if (!m) {
    m = new Map();
    for (const h of HILLULOT) {
      const d = hillulaDate(h, hyear);
      if (!d) continue;
      const k = dayKey(d);
      const arr = m.get(k);
      if (arr) arr.push(h);
      else m.set(k, [h]);
    }
    if (byYear.size > 8) byYear.clear();
    byYear.set(hyear, m);
  }
  return m;
}

/** The hillulot on a civil day (its daytime Hebrew date), filtered by community */
export function hillulotOn(d: Date | HDate, filter: HillulaFilter = 'all'): Hillula[] {
  const hd = d instanceof HDate ? d : new HDate(d);
  return (yearIndex(hd.getFullYear()).get(dayKey(hd)) ?? []).filter((h) => shownFor(h, filter));
}

/** The hillulot to show for a day under the user's settings (none when switched off) */
export function dayHillulot(d: Date, s: { hillulot?: boolean; hillulotFilter?: HillulaFilter }) {
  return s.hillulot === false ? [] : hillulotOn(d, s.hillulotFilter ?? 'all');
}

/* ---------- text in the interface language ---------- */

export const hillulaName = (h: Hillula) => (isHe() ? h.he : h.en);
/** The one line under the name: who, where, and any dispute about the day */
export function hillulaLine(h: Hillula) {
  const parts = isHe() ? [h.desc, h.place, h.note] : [h.descEn, h.placeEn, h.noteEn];
  return parts.filter(Boolean).join(' · ');
}
