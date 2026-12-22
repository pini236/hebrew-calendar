/** The top of a day: its date in large letters over its own moon, on the colour of that kind of day */
import type { ReactNode } from 'react';
import { HDate, dateKey, fastOf, gregDateStr, hebDateStr, hebMonthName, hebNum, hebYear, itemTitle, shortTitle, type DayItem } from '../lib/cal';
import type { City } from '../lib/cities';
import { isHe, tr } from '../lib/i18n';
import { moonAngle, moonFlipped } from '../lib/moon';
import { dayName } from './dayinfo';
import { Icon } from './Icon';
import { MoonEngraving } from './Moon';
import { H, T, V } from './ui';

export type DayTone = 'hol' | 'kodesh' | 'fast';

/** Weekday blue, Shabbat and Yom Tov argaman, a public fast dark */
export function dayTone(d: Date, items: DayItem[]): DayTone {
  if (d.getDay() === 6 || items.some((i) => i.kind === 'yomtov')) return 'kodesh';
  return fastOf(items) ? 'fast' : 'hol';
}

const NAMED = ['yomtov', 'fast', 'cholhamoed', 'roshchodesh', 'minor', 'erev', 'special-shabbat', 'parasha', 'modern'];

export function DayField({ selected, city, items, theme, note, onJump, onLocation, children }: { selected: Date; city: City; items: DayItem[]; theme: string; note?: string; onJump: () => void; onLocation: () => void; children?: ReactNode }) {
  const hd = new HDate(selected);
  const tone = dayTone(selected, items);
  const named = NAMED.map((k) => items.find((i) => i.kind === k)).find(Boolean);
  const occasion = named && (isHe() ? (named.kind === 'parasha' ? named.title : shortTitle(named.title)) : itemTitle(named));
  return (
    <V as="header" className={`sky tone-${tone}`}>
      <MoonEngraving angle={moonAngle(selected)} flipped={moonFlipped(city)} tone={tone + theme} className="sky-moon" />
      <H className="sky-top" align="center" justify="between" gap={2}>
        <button className="sky-btn" onClick={onLocation} aria-label={tr(`מיקום: ${city.name}. שינוי מיקום`, `Location: ${city.name}. Change location`)}>
          <Icon name={city.id === 'gps' ? 'locate' : 'pin'} size={18} />
          <T>{city.name}</T>
        </button>
        <button className="sky-btn" onClick={onJump}>
          <Icon name="today" size={18} />
          <T>{tr('תאריך אחר', 'Other date')}</T>
        </button>
      </H>
      <button className="sky-date" onClick={onJump} aria-label={tr(`${hebDateStr(hd)}. מעבר לתאריך אחר`, `${hebDateStr(hd)}. Go to another date`)}>
        <T className="fd-num" key={dateKey(selected)}>
          {hebNum(hd.getDate())}
        </T>
        <T className="fd-month">
          {hebMonthName(hd.getMonth(), hd.getFullYear())} <T className="fd-year">{hebYear(hd.getFullYear())}</T>
        </T>
        <T className="fd-greg">
          {dayName(selected)}, {gregDateStr(selected)}
        </T>
        {occasion && <T className="fd-occasion">{occasion}</T>}
      </button>
      {note && <p className="sky-note">{note}</p>}
      {children}
    </V>
  );
}
