/**
 * The moments of a day that take over the main card on היום, the way candle lighting does on a Friday:
 * a fast (its start and its end), and Erev Pesach (the chametz deadlines).
 *
 * Only days whose times change what you do get this: the four public fasts, Tish'a B'Av and Yom Kippur
 * (when to stop eating, when you may eat again), and Erev Pesach. Every other special day keeps the usual
 * "next zman". Pure logic, no React, so it can be tested.
 */
import { HDate } from '@hebcal/core';
import { addDays, dateKey, fastOf, rangeItems, roundTo, sameDay, type zmanim } from './cal';
import type { City } from './cities';
import type { Settings } from './store';

export interface FastMoment {
  kind: 'fast';
  /** the fast's name (Hebrew / English) */
  title: string;
  en: string;
  /** Tish'a B'Av and Yom Kippur: start at sunset, shown from the morning of the day before */
  major: boolean;
  yk: boolean;
  /** the fast day itself */
  day: Date;
  start: Date;
  startDay: Date;
  end: Date;
  endDay: Date;
  /** Yom Kippur: candle lighting on its eve */
  candles?: Date;
}

export interface ChametzMoment {
  kind: 'chametz';
  eat: Date;
  burn: Date;
}

/** The fast on `selected` or on the day after it, with its start and end (no "now" involved) */
export function fastAround(selected: Date, city: City, s: Settings): FastMoment | null {
  const map = rangeItems(addDays(selected, -1), addDays(selected, 1), city, s, false);
  const get = (d: Date) => map.get(dateKey(d)) ?? [];
  for (const day of [selected, addDays(selected, 1)]) {
    const its = get(day);
    const f = fastOf(its);
    if (!f) continue;
    const prev = get(addDays(day, -1));
    const end = its.find((i) => i.kind === 'fast-end')?.time;
    // a fast from dawn starts on its own day; Tish'a B'Av and Yom Kippur start at sunset the evening before
    const startSame = its.find((i) => i.kind === 'fast-start')?.time;
    const startPrev = prev.find((i) => i.kind === 'fast-start')?.time;
    const start = startSame ?? startPrev;
    if (!start || !end) continue;
    const yk = f.en === 'Yom Kippur';
    return {
      kind: 'fast',
      title: f.title,
      en: f.en,
      major: f.major,
      yk,
      day,
      start,
      startDay: startSame ? day : addDays(day, -1),
      end,
      endDay: day,
      candles: yk ? prev.find((i) => i.kind === 'candles')?.time : undefined,
    };
  }
  return null;
}

/**
 * Whether the fast takes the main card on `selected`: on the fast day until it ends; the day before, for
 * Tish'a B'Av and Yom Kippur all day, for a fast from dawn only from sunset (it is still a day to eat).
 */
export function fastShown(f: FastMoment, selected: Date, now: Date, isToday: boolean, sunset: Date) {
  if (isToday && now.getTime() >= f.end.getTime()) return false;
  if (sameDay(f.day, selected)) return true;
  if (f.major) return true;
  return isToday && now.getTime() >= sunset.getTime();
}

/** Erev Pesach (the 14th of Nisan): the latest times to eat and to burn chametz */
export function chametzOn(selected: Date, z: ReturnType<typeof zmanim>): ChametzMoment | null {
  const hd = new HDate(selected);
  if (hd.getMonth() !== 1 || hd.getDate() !== 14) return null;
  const eat = z.rows.find((r) => r.id === 'chametzEat');
  const burn = z.rows.find((r) => r.id === 'chametzBurn');
  if (!eat || !burn) return null;
  return { kind: 'chametz', eat: roundTo(eat.time, eat.round), burn: roundTo(burn.time, burn.round) };
}

/** Erev Pesach takes the main card until the time to burn chametz has passed */
export function chametzShown(c: ChametzMoment, now: Date, isToday: boolean) {
  return !(isToday && now.getTime() >= c.burn.getTime());
}
