import { useMemo } from 'react';
import { HDate } from '@hebcal/core';
import { addDays, dateKey, gregDateStr, hebDateStr, itemTitle, sameDay, zmanim, type DayItem } from '../lib/cal';
import type { City } from '../lib/cities';
import { plural, tr } from '../lib/i18n';
import type { Settings } from '../lib/store';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Heading } from '@astryxdesign/core/Heading';
import { sunAltitude } from '../lib/moon';
import { SunCurve } from './SunCurve';
import { Icon } from './Icon';
import { H, LinkRow, T, V } from './ui';
import { agendaRows, dayName, inTime, nextShabbat, type AgendaRow } from './dayinfo';

type Z = ReturnType<typeof zmanim>;

interface Props {
  selected: Date;
  now: Date;
  city: City;
  settings: Settings;
  fmt: Intl.DateTimeFormat;
  items: DayItem[];
  z: Z;
  onSelect: (d: Date) => void;
  onJump: () => void;
  onLocation: () => void;
  onAlerts: (zmanId?: string) => void;
  onFriday: () => void;
  onSettings: () => void;
}

export function ZmanimTab({ selected, now, city, settings, fmt, items, z, onSelect, onJump, onLocation, onAlerts, onFriday, onSettings }: Props) {
  const isToday = sameDay(selected, now);
  const hd = new HDate(selected);
  const candleMins = settings.candleMins ?? city.candle;
  const rows = agendaRows(z.rows, items, [], selected, () => true, candleMins);
  const chatzot = z.rows.find((r) => r.id === 'chatzot')?.time ?? z.sunrise;
  const groups: [string, AgendaRow[]][] = [
    [tr('בוקר', 'Morning'), rows.filter((r) => r.time < chatzot)],
    [tr('צהריים', 'Afternoon'), rows.filter((r) => r.time >= chatzot && r.time < z.sunset)],
    [tr('ערב ולילה', 'Evening & night'), rows.filter((r) => r.time >= z.sunset)],
  ];
  const t = now.getTime();
  const next = isToday ? rows.find((r) => r.time.getTime() > t) : undefined;
  const sh = useMemo(
    () => nextShabbat(selected, city, settings),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateKey(selected), city, settings.candleMins, settings.havdalah, settings.useElevation],
  );

  const alt = (r: AgendaRow) => sunAltitude(r.time.getTime(), city);

  return (
    <V className="tab zmanim-tab">
      <Heading level={1} className="tab-title">
        {tr('זמני היום', 'Zmanim')}
      </Heading>
      <button className="z-place" onClick={onLocation} aria-label={tr(`מיקום: ${city.name}. שינוי מיקום`, `Location: ${city.name}. Change location`)}>
        <Icon name={city.id === 'gps' ? 'locate' : 'pin'} size={18} />
        <T>{city.name}</T>
        <T className="z-change">{tr('שינוי', 'Change')}</T>
      </button>

      <H className="day-switch" align="center" gap={1}>
        <IconButton variant="ghost" icon={<Icon name="prev" size={24} />} label={tr('היום הקודם', 'Previous day')} onClick={() => onSelect(addDays(selected, -1))} />
        <button className="ds-mid" onClick={onJump} aria-label={tr('מעבר לתאריך אחר', 'Go to another date')}>
          <b>
            {dayName(selected)}, {hebDateStr(hd, false)}
          </b>
          <small>{isToday ? `${tr('היום', 'Today')} · ${gregDateStr(selected)}` : gregDateStr(selected)}</small>
        </button>
        <IconButton variant="ghost" icon={<Icon name="next" size={24} />} label={tr('היום הבא', 'Next day')} onClick={() => onSelect(addDays(selected, 1))} />
      </H>

      <V className="zmanim-cols">
        <V className="z-table">
          <SunCurve alts={rows.map(alt)} at={isToday ? { row: next ? rows.indexOf(next) : rows.length, alt: sunAltitude(t, city) } : undefined} />
          {groups.map(([name, list]) =>
            list.length ? (
              <V as="section" key={name} aria-label={name}>
                <Heading level={3} className="z-part">
                  {name}
                </Heading>
                <ol>
                  {list.map((r) => {
                    const past = isToday && r.time.getTime() <= t;
                    const isNext = next === r;
                    const mins = r.zmanId ? settings.zmanAlerts[r.zmanId] : undefined;
                    return (
                      <li key={r.key} className={`z-row k-${r.kind} ${past ? 'past' : ''} ${isNext ? 'next' : ''}`}>
                        <time className="z-time">{fmt.format(r.time)}</time>
                        <T className="z-name">
                          {r.name}
                          {r.hint && <small>{r.hint}</small>}
                          {isNext && <small className="z-count">{inTime(r.time.getTime() - t)}</small>}
                        </T>
                        {r.zmanId ? (
                          <button
                            className={`bell ${mins !== undefined ? 'on' : ''}`}
                            onClick={() => onAlerts(r.zmanId)}
                            aria-label={
                              mins !== undefined
                                ? tr(`התראה ${mins === 0 ? 'בזמן' : `${mins} דקות לפני`} ${r.name}. שינוי`, `Alert ${mins === 0 ? 'at' : `${mins} ${plural(mins, 'minute', 'minutes')} before`} ${r.name}. Change`)
                                : tr(`הוספת התראה ל${r.name}`, `Add an alert for ${r.name}`)
                            }
                          >
                            <Icon name="bell" size={20} solid={mins !== undefined} />
                            {mins !== undefined && <T>{mins === 0 ? tr('בזמן', 'on time') : `${mins}′`}</T>}
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </V>
            ) : null,
          )}
        </V>

        <V className="z-side">
          {sh && (
            <V as="section" className="now now-kodesh" aria-label={tr('שבת וחג', 'Shabbat & Yom Tov')}>
              <T className="now-eyebrow">
                {sh.isChag ? (sh.isShabbat ? tr('שבת וחג', 'Shabbat & Yom Tov') : tr('החג הקרוב', 'Coming Yom Tov')) : tr('שבת הקרובה', 'This Shabbat')}
              </T>
              <Heading level={3} className="now-title" color="inherit">
                {itemTitle(sh)}
              </Heading>
              <H className="pair">
                <button className="pair-cell candle" onClick={() => onSelect(sh.candle.d)}>
                  <T className="pc-label">{tr('הדלקת נרות', 'Candle lighting')}</T>
                  <time className="pc-time">{fmt.format(sh.candle.it.time!)}</time>
                  <T className="pc-sub">{dayName(sh.candle.d)}</T>
                </button>
                <button className="pair-cell" onClick={() => onSelect(sh.havdalah.d)}>
                  <T className="pc-label">{tr('יציאה', 'Havdalah')}</T>
                  <time className="pc-time">{fmt.format(sh.havdalah.it.time!)}</time>
                  <T className="pc-sub">{sh.havdalah.d.getDay() === 6 ? tr('מוצאי שבת', 'Saturday night') : dayName(sh.havdalah.d)}</T>
                </button>
              </H>
            </V>
          )}
          <V className="card-list">
            <LinkRow icon="bell" label={tr('התראות לזמנים', 'Zmanim alerts')} onClick={() => onAlerts()} />
          </V>
        </V>
      </V>
    </V>
  );
}
