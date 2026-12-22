import { HDate } from '@hebcal/core';
import { hebMonthsOfYear, hebNum, hebYear } from '../lib/cal';
import { isHe, tr } from '../lib/i18n';
import { T, V } from './ui';

export interface HebParts {
  d: number;
  m: number;
  y: number;
}

/** Clamp a day / month to what exists in that Hebrew year (Adar II only in leap years, 30th day only in full months) */
export function safeHeb({ d, m, y }: HebParts): HebParts {
  const months = hebMonthsOfYear(y);
  const sm = months.some((x) => x.month === m) ? m : m === 13 ? 12 : m;
  return { d: Math.min(d, HDate.daysInMonth(sm, y)), m: sm, y };
}

export const hebPartsOf = (date: Date): HebParts => {
  const h = new HDate(date);
  return { d: h.getDate(), m: h.getMonth(), y: h.getFullYear() };
};

export const hebPartsToDate = (p: HebParts) => {
  const s = safeHeb(p);
  return new HDate(s.d, s.m, s.y).greg();
};

/** The Hebrew years to choose from: a few years ahead down to 5600 (1839), newest first, and the value itself if outside */
function years(y: number) {
  const now = new HDate().getFullYear();
  const list: number[] = [];
  for (let n = now + 5; n >= 5600; n--) list.push(n);
  if (!list.includes(y)) list.push(y);
  return list.sort((a, b) => b - a);
}
/** "תשפ״ז · 2026–27" (the Gregorian years it spans); English: "5787 · 2026–27" */
// the Gregorian years are isolated left-to-right (U+2066…U+2069), so "1989–90" doesn't turn into "90–1989" in Hebrew
const yearLabel = (n: number) => `${isHe() ? hebYear(n) : n} · \u2066${n - 3761}–${String(n - 3760).slice(-2)}\u2069`;

/** Day / month / year pickers for a Hebrew date */
export function HebDatePicker({ value, onChange, idPrefix }: { value: HebParts; onChange: (v: HebParts) => void; idPrefix: string }) {
  const { d, m, y } = safeHeb(value);
  const maxD = HDate.daysInMonth(m, y);
  return (
    <V className="picker heb">
      <label>
        <T>{tr('יום', 'Day')}</T>
        <select id={`${idPrefix}-hd`} value={d} onChange={(e) => onChange({ ...value, d: +e.target.value })}>
          {Array.from({ length: maxD }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {hebNum(n)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <T>{tr('חודש', 'Month')}</T>
        <select id={`${idPrefix}-hm`} value={m} onChange={(e) => onChange({ ...value, m: +e.target.value })}>
          {hebMonthsOfYear(y).map((x) => (
            <option key={x.month} value={x.month}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <T>{tr('שנה', 'Year')}</T>
        <select id={`${idPrefix}-hy`} value={y} onChange={(e) => onChange({ d: value.d, m: value.m, y: +e.target.value })}>
          {years(y).map((n) => (
            <option key={n} value={n}>
              {yearLabel(n)}
            </option>
          ))}
        </select>
      </label>
    </V>
  );
}
