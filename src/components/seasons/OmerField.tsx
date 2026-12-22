/**
 * The 49 days of the Omer as moons: a row for each week, a moon for each day at its real phase, from the full moon of
 * Pesach round to the young moon of Sivan (day 1 at the start of the first row). A counted day's moon turns gold; one
 * counted by day is gold only at its rim; a day missed after the user began marking keeps a small dot; days that went
 * by unmarked stay pale; the day of now is ringed in shani, the app's mark for "now", in every screen.
 */
import { useMemo } from 'react';
import { tr } from '../../lib/i18n';
import type { Cell } from '../../lib/seasons/omer';
import { HDate, months } from '@hebcal/core';
import { moonAngle } from '../../lib/moon';
import { MoonPhase } from '../Moon';
import { V } from '../ui';

export interface OmerFieldProps {
  cells: Cell[];
  /** the day of now (1–49), 0 for none */
  current: number;
  /** the week on the band (1–7), 0 for none */
  week: number;
  /** a past day tapped: mark it counted, or take the mark back */
  onCell?: (n: number) => void;
  /** the Hebrew year, for the moons */
  year: number;
  /** when the last count was made: its moon turns gold as you watch */
  nudge?: number;
  size?: 'card' | 'large';
  className?: string;
}

const LABEL: Record<Cell, () => string> = {
  counted: () => tr('נספר', 'counted'),
  byDay: () => tr('נספר ביום', 'counted by day'),
  missed: () => tr('לא סומן', 'not marked'),
  assumed: () => tr('שבת או חג', 'Shabbat or Yom Tov'),
  passed: () => tr('עבר', 'passed'),
  due: () => tr('הספירה של עכשיו', 'the count of now'),
  future: () => tr('עוד לא הגיע', 'still ahead'),
};

export function OmerField({ cells, current, week, year, onCell, nudge = 0, size = 'card', className }: OmerFieldProps) {
  const moons = useMemo(() => {
    const first = new HDate(16, months.NISAN, year).greg();
    return Array.from({ length: 49 }, (_, i) => moonAngle(new Date(first.getFullYear(), first.getMonth(), first.getDate() + i, 12)));
  }, [year]);
  const rows = Array.from({ length: 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  return (
    <V className={`om-field om-${size} ${className ?? ''}`} role="group" aria-label={tr('49 ימי הספירה', 'The 49 days of the count')}>
      {rows.map((row, w) => (
        <V key={w} className={`om-row ${week === w + 1 ? 'wk' : ''}`}>
          {row.map((c, i) => {
            const n = w * 7 + i + 1;
            const here = n === current;
            const tappable = !!onCell && c !== 'future' && c !== 'due';
            const cls = `om-cell c-${c} ${here ? 'here' : ''} ${here && nudge ? 'just' : ''}`;
            const label = `${tr('יום', 'Day')} ${n}, ${LABEL[c]()}`;
            const inner = <MoonPhase angle={moons[n - 1]} />;
            return tappable ? (
              <button key={n} type="button" className={cls} aria-label={label} aria-pressed={c === 'counted' || c === 'byDay'} onClick={() => onCell!(n)}>
                {inner}
              </button>
            ) : (
              <i key={n} className={cls} role="img" aria-label={label}>
                {inner}
              </i>
            );
          })}
        </V>
      ))}
    </V>
  );
}
