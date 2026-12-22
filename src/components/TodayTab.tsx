import { useMemo, useRef, useState } from 'react';
import { HDate } from '@hebcal/core';
import {
  WEEKDAYS,
  WEEKDAYS_SHORT,
  addDays,
  dateKey,
  eventsOn,
  gregDateStr,
  hebDateStr,
  hebMonthName,
  hebNum,
  itemTitle,
  learningLabel,
  isWalledCity,
  prayerNotes,
  rangeItems,
  roundTo,
  sameDay,
  shortTitle,
  zmanim,
  type DayItem,
  type ZmanRow,
} from '../lib/cal';
import type { City } from '../lib/cities';
import { isHe, tr } from '../lib/i18n';
import type { MyEvent, Settings } from '../lib/store';
import { Icon } from './Icon';
import { NowCard, type NowCell } from './NowCard';
import { DayField } from './DayField';
import { MoonPhase } from './Moon';
import { SunBand } from './SunBand';
import { H, SecHead, T, V } from './ui';
import { moonAngle, moonFlipped } from '../lib/moon';
import { Button } from '@astryxdesign/core/Button';
import { LocationCard } from './LocationCard';
import { SeasonCards } from './seasons';
import { agendaRows, dayName, daysBetween, inTime, nextShabbat, relWords, splitPhone, weekParasha, yearsWord, type ShabbatInfo } from './dayinfo';
import { usePhoneEvents } from '../lib/phonecal';
import { chametzOn, chametzShown, fastAround, fastShown } from '../lib/fasts';
import { dayHillulot, hillulaLine, hillulaName, type Hillula } from '../lib/hillulot';
import type { PhoneEvent } from '../lib/calsync';

/** The phone calendar's events (Google Calendar) of the selected week, by day: read-only, marked with a ring */
type Phone = { phone: Map<string, PhoneEvent[]> };

type Z = ReturnType<typeof zmanim>;

interface Props {
  selected: Date;
  now: Date;
  city: City;
  settings: Settings;
  myEvents: MyEvent[];
  fmt: Intl.DateTimeFormat;
  items: DayItem[];
  z: Z;
  mine: { ev: MyEvent; years: number }[];
  onSelect: (d: Date) => void;
  onToday: () => void;
  onJump: () => void;
  onLocation: () => void;
  onAddEvent: () => void;
  onEditEvent: (e: MyEvent) => void;
  onAllZmanim: () => void;
  /** save settings (the seasons' own preferences) */
  onSettings: (s: Settings) => void;
}

const DAY_KINDS = new Set(['yomtov', 'cholhamoed', 'erev', 'fast', 'minor', 'roshchodesh', 'modern', 'special-shabbat', 'parasha', 'mevarchim']);

export function TodayTab(p: Props) {
  const { selected, now, city, settings, items, z } = p;
  const isToday = sameDay(selected, now);
  const afterSunset = isToday && now.getTime() > z.sunset.getTime();
  const tonight = new HDate(addDays(selected, 1));
  const tonightDow = addDays(selected, 1).getDay();
  const tonightDay = WEEKDAYS[tonightDow];
  const weekStart = addDays(selected, -selected.getDay());
  const phone = usePhoneEvents(weekStart, addDays(weekStart, 6), settings);

  return (
    <V className="today">
      <DayField
        selected={selected}
        city={city}
        items={items}
        theme={settings.theme + settings.highContrast}
        onJump={p.onJump}
        onLocation={p.onLocation}
        note={
          afterSunset
            ? tr(
                `מהשקיעה כבר ${hebDateStr(tonight, false)}, אור ל${tonightDow === 6 ? 'שבת' : `יום ${tonightDay}`}`,
                `Since sunset it's ${hebDateStr(tonight, false)}, the eve of ${tonightDay}`,
              )
            : undefined
        }
      >
        <WeekStrip {...p} phone={phone} />
      </DayField>

      <V className="tab today-tab">
        <LocationCard city={city} settings={settings} onSettings={p.onSettings} onLocation={p.onLocation} />

        <SeasonCards day={selected} now={now} city={city} settings={settings} z={z} onSettings={p.onSettings} />

        <V className="today-grid">
          <V className="today-main">
            <NowHero {...p} isToday={isToday} />
            <Agenda {...p} isToday={isToday} phone={phone} />
          </V>
          <V className="today-side">
            <SunBand selected={selected} now={now} city={city} z={z} fmt={p.fmt} live={isToday} />
            <Notes date={selected} il={city.il} jerusalem={isWalledCity(city)} items={items} showLearning={settings.showLearning} hillulot={dayHillulot(selected, settings)} />
          </V>
        </V>
      </V>
    </V>
  );
}

/* ---------------- week strip ---------------- */

function WeekStrip({ selected, now, city, settings, myEvents, phone, onSelect, onToday }: Props & Phone) {
  const start = addDays(selected, -selected.getDay());
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const map = useMemo(
    () => rangeItems(start, days[6], city, settings, false),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateKey(start), city, settings.showModern, settings.candleMins, settings.havdalah],
  );
  const parasha = useMemo(() => weekParasha(start, city, settings), [dateKey(start), city, settings.showModern]); // eslint-disable-line react-hooks/exhaustive-deps
  const heb = settings.monthMode === 'heb';
  const touch = useRef<{ x: number; y: number } | null>(null);
  const thisWeek = sameDay(addDays(now, -now.getDay()), start);
  const h0 = new HDate(days[0]);
  const h6 = new HDate(days[6]);
  const months =
    h0.getMonth() === h6.getMonth()
      ? hebMonthName(h0.getMonth(), h0.getFullYear())
      : `${hebMonthName(h0.getMonth(), h0.getFullYear())}–${hebMonthName(h6.getMonth(), h6.getFullYear())}`;

  return (
    <V as="section" className="week" aria-label={tr('השבוע', 'Week')}>
      <H className="week-head" align="center" gap={1}>
        <button className="sky-btn round" onClick={() => onSelect(addDays(selected, -7))} aria-label={tr('השבוע הקודם', 'Previous week')}>
          <Icon name="prev" />
        </button>
        <T className="week-name">
          {parasha ? tr(`שבוע ${parasha.title}`, itemTitle(parasha)) : months}
          {parasha && <small>{months}</small>}
        </T>
        {!sameDay(selected, now) && (
          <button className="sky-btn week-today" onClick={onToday}>
            {thisWeek ? tr('היום', 'Today') : tr('חזרה להיום', 'Back to today')}
          </button>
        )}
        <button className="sky-btn round" onClick={() => onSelect(addDays(selected, 7))} aria-label={tr('השבוע הבא', 'Next week')}>
          <Icon name="next" />
        </button>
      </H>
      <H
        className="week-days"
        role="group"
        aria-label={tr('ימי השבוע', 'Days of the week')}
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={(e) => {
          const t = touch.current;
          touch.current = null;
          if (!t) return;
          const dx = e.changedTouches[0].clientX - t.x;
          const dy = e.changedTouches[0].clientY - t.y;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) onSelect(addDays(selected, dx > 0 ? 7 : -7));
        }}
      >
        {days.map((d) => {
          const h = new HDate(d);
          const its = map.get(dateKey(d)) ?? [];
          const chag = its.some((i) => i.kind === 'yomtov');
          const has = eventsOn(myEvents, d).length > 0 || (phone.get(dateKey(d))?.length ?? 0) > 0;
          const sel = sameDay(d, selected);
          const tod = sameDay(d, now);
          return (
            <button
              key={dateKey(d)}
              className={`wd ${sel ? 'sel' : ''} ${tod ? 'today' : ''} ${chag ? 'chag' : ''} ${d.getDay() === 6 ? 'sat' : ''}`}
              onClick={() => onSelect(d)}
              aria-pressed={sel}
              aria-label={tr(
                `יום ${WEEKDAYS[d.getDay()]}, ${hebDateStr(h, false)}, ${gregDateStr(d, false)}${tod ? ', היום' : ''}`,
                `${WEEKDAYS[d.getDay()]}, ${hebDateStr(h, false)}, ${gregDateStr(d, false)}${tod ? ', today' : ''}`,
              )}
            >
              <T className="wd-name">{WEEKDAYS_SHORT[d.getDay()]}</T>
              <MoonPhase angle={moonAngle(d)} flipped={moonFlipped(city)} />
              <T className={`wd-num ${heb ? 'heb' : ''}`}>{heb ? hebNum(h.getDate()) : d.getDate()}</T>
              <T className={`wd-sub ${heb ? '' : 'heb'}`}>{heb ? d.getDate() : hebNum(h.getDate())}</T>
              <i className={`wd-dot ${has ? 'on' : ''}`} aria-hidden="true" />
            </button>
          );
        })}
      </H>
    </V>
  );
}

/* ---------------- what matters now ---------------- */

function showShabbat(sh: ShabbatInfo | null, selected: Date, now: Date) {
  if (!sh) return false;
  // after havdalah it is over, even though it is still the same day
  if (sh.havdalah.it.time && now.getTime() >= sh.havdalah.it.time.getTime() && daysBetween(now, selected) <= 0) return false;
  const toCandle = daysBetween(selected, sh.candle.d);
  const toEnd = daysBetween(selected, sh.havdalah.d);
  return toCandle <= 1 && toEnd >= 0;
}

function NowHero({ selected, now, city, settings, fmt, z, isToday }: Props & { isToday: boolean }) {
  const sh = useMemo(
    () => nextShabbat(selected, city, settings),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateKey(selected), city, settings.candleMins, settings.havdalah, settings.useElevation],
  );
  const t = now.getTime();

  // the next zman of today; after the last one, tomorrow's first. The same zmanim as the day's
  // schedule below (the main ones and those with an alert), so the two never name different times.
  const shown = (r: ZmanRow) => !!r.major || settings.zmanAlerts[r.id] !== undefined;
  let next: { name: string; hint?: string; time: Date; tomorrow?: boolean } | null = null;
  if (isToday) {
    const r = z.rows
      .filter(shown)
      .map((x) => ({ ...x, time: roundTo(x.time, x.round) }))
      .find((x) => x.time.getTime() > t);
    if (r) next = r;
    else {
      const tz = zmanim(addDays(selected, 1), city, settings).rows.filter(shown)[0];
      if (tz) next = { name: tz.name, hint: tz.hint, time: roundTo(tz.time, tz.round), tomorrow: true };
    }
  }
  const shabShown = showShabbat(sh, selected, now) ? sh : null;
  const inShabbat = !!shabShown && isToday && t >= shabShown.candle.it.time!.getTime();

  // a fast or Erev Pesach takes the card, as candle lighting does on a Friday. Shabbat or Yom Tov already in
  // keeps it (Yom Kippur is the fast itself), and so does a Friday whose candles come during a fast from dawn.
  const fastAt = useMemo(
    () => fastAround(selected, city, settings),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateKey(selected), city, settings.candleMins, settings.havdalah, settings.useElevation],
  );
  const chametzAt = chametzOn(selected, z);
  let fast = fastAt && fastShown(fastAt, selected, now, isToday, z.sunset) ? fastAt : null;
  if (fast && !fast.yk && shabShown && (inShabbat || daysBetween(selected, shabShown.candle.d) === 0)) fast = null;
  const chametz = !fast && chametzAt && chametzShown(chametzAt, now, isToday) && !inShabbat ? chametzAt : null;
  const shab = fast || chametz ? null : shabShown;
  const ykAhead = !!shab && shab.isYk;

  const fastStarted = !!fast && isToday && t >= fast.start.getTime();

  if (fast) {
    const name = isHe() ? fast.title : fast.en;
    return (
      <NowCard
        tone="fast"
        label={name}
        eyebrow={`${tr('צום', 'Fast')} · ${fastStarted ? tr('עכשיו', 'now') : tr(`מתחיל ${relWords(daysBetween(selected, fast.startDay))}`, `begins ${relWords(daysBetween(selected, fast.startDay))}`)}`}
        title={name}
        count={isToday ? (fastStarted ? [tr('סיום הצום', 'Fast ends'), fast.end.getTime() - t] : [tr('תחילת הצום', 'Fast begins'), fast.start.getTime() - t]) : undefined}
        big={fastStarted}
        run={fastStarted ? (t - fast.start.getTime()) / (fast.end.getTime() - fast.start.getTime()) : undefined}
        cells={[
          {
            label: tr('תחילת הצום', 'Fast begins'),
            time: fmt.format(fast.start),
            sub: fast.candles
              ? `${tr('הדלקת נרות', 'Candle lighting')} ${fmt.format(fast.candles)}`
              : fast.major
                ? `${dayName(fast.startDay)} · ${tr('בשקיעה', 'at sunset')}`
                : `${dayName(fast.startDay)} · ${tr('עלות השחר', 'dawn')}`,
            done: fastStarted,
          },
          { label: tr('סיום הצום', 'Fast ends'), time: fmt.format(fast.end), sub: fast.endDay.getDay() === 6 ? tr('מוצאי שבת', 'Saturday night') : dayName(fast.endDay) },
        ]}
      />
    );
  }
  if (chametz) {
    const ate = isToday && t >= chametz.eat.getTime();
    return (
      <NowCard
        tone="chametz"
        label={tr('ערב פסח', 'Erev Pesach')}
        eyebrow={tr('ערב פסח', 'Erev Pesach')}
        title={tr('זמני חמץ', 'Chametz deadlines')}
        count={isToday ? (ate ? [tr('סוף ביעור חמץ', 'Burn chametz by'), chametz.burn.getTime() - t] : [tr('סוף אכילת חמץ', 'Stop eating chametz'), chametz.eat.getTime() - t]) : undefined}
        cells={[
          { label: tr('סוף אכילת חמץ', 'Stop eating chametz'), time: fmt.format(chametz.eat), sub: tr('הגר״א', 'GRA'), done: ate },
          { label: tr('סוף ביעור חמץ', 'Burn chametz by'), time: fmt.format(chametz.burn), sub: tr('הגר״א', 'GRA') },
        ]}
      />
    );
  }
  if (shab) {
    const chagOnly = shab.isChag && !shab.isShabbat;
    const kind = ykAhead ? tr('צום', 'Fast') : shab.isChag ? (shab.isShabbat ? tr('שבת וחג', 'Shabbat & Yom Tov') : tr('החג', 'Yom Tov')) : tr('שבת', 'Shabbat');
    const candlesToday = daysBetween(selected, shab.candle.d) === 0;
    const ends = ykAhead ? tr('סיום הצום', 'Fast ends') : chagOnly ? tr('צאת החג', 'Yom Tov ends') : tr('צאת השבת', 'Shabbat ends');
    const cells: NowCell[] = [
      { label: tr('הדלקת נרות', 'Candle lighting'), time: fmt.format(shab.candle.it.time!), sub: dayName(shab.candle.d), done: inShabbat, candle: true },
      { label: ends, time: fmt.format(shab.havdalah.it.time!), sub: shab.havdalah.d.getDay() === 6 ? tr('מוצאי שבת', 'Saturday night') : dayName(shab.havdalah.d) },
    ];
    return (
      <NowCard
        tone="kodesh"
        candles={inShabbat ? 'lit' : 'ready'}
        label={shab.isChag ? tr('החג', 'Yom Tov') : tr('שבת', 'Shabbat')}
        eyebrow={`${kind} · ${
          inShabbat
            ? tr('עכשיו', 'now')
            : tr(`${ykAhead ? 'מתחיל' : chagOnly ? 'נכנס' : 'נכנסת'} ${candlesToday ? 'היום' : 'מחר'}`, `begins ${candlesToday ? 'today' : 'tomorrow'}`)
        }`}
        title={ykAhead ? tr('יום הכיפורים', 'Yom Kippur') : itemTitle(shab)}
        count={isToday ? (inShabbat ? [ends, shab.havdalah.it.time!.getTime() - t] : [tr('הדלקת נרות', 'Candle lighting'), shab.candle.it.time!.getTime() - t]) : undefined}
        cells={cells}
      />
    );
  }
  // another day: its date is above and its times are below, so there is nothing to count here
  if (!next) return null;
  return (
    <NowCard
      tone="next"
      label={tr('הזמן הבא', 'Next zman')}
      eyebrow={next.tomorrow ? tr('הזמן הבא · מחר', 'Next zman · tomorrow') : tr('הזמן הבא', 'Next zman')}
      title={next.name}
      hint={next.hint}
      time={fmt.format(next.time)}
      count={['', next.time.getTime() - t]}
    />
  );
}

/* ---------------- the day as an agenda ---------------- */

function Agenda({ selected, now, items, z, mine, settings, city, fmt, isToday, phone, onAddEvent, onEditEvent, onAllZmanim }: Props & Phone & { isToday: boolean }) {
  const alerted = settings.zmanAlerts;
  const ph = splitPhone(phone.get(dateKey(selected)) ?? [], selected);
  const rows = agendaRows(z.rows, items, mine, selected, (r) => !!r.major || alerted[r.id] !== undefined, settings.candleMins ?? city.candle, ph.timed);
  const allDay: { key: string; title: string; kind: string }[] = items
    .filter((i) => DAY_KINDS.has(i.kind))
    // Hebrew: the short cell title (the parasha in full); English: the full title, which reads better in a row
    .map((i, n) => ({ key: i.kind + n, title: isHe() ? (i.kind === 'parasha' ? i.title : shortTitle(i.title)) : itemTitle(i), kind: i.kind }));
  if (selected.getDay() === 5 && !items.some((i) => i.kind === 'erev' || i.kind === 'yomtov')) allDay.unshift({ key: 'erev-shabbat', title: tr('ערב שבת קודש', 'Erev Shabbat'), kind: 'erev' });
  // events that take the whole day (mine without a time, and the phone calendar's): on the timeline itself, at its
  // top under "כל היום", in the same rows as the timed ones; more than three fold into one line
  const dayRows: { key: string; title: string; sub?: string; color?: string; ev?: MyEvent; phone?: boolean }[] = [
    ...mine.filter((m) => !m.ev.time).map((m) => ({ key: 'ev' + m.ev.id, title: m.ev.title, sub: m.ev.repeat !== 'none' && m.years > 0 ? yearsWord(m.years) : undefined, color: m.ev.color, ev: m.ev })),
    ...ph.allDay.map((p) => ({ key: `ph${p.id}-${p.start}`, title: p.title, sub: p.calendarName, color: p.color, phone: true })),
  ];
  const [showDay, setShowDay] = useState(false);
  const dayFold = dayRows.length > 3 && !showDay;
  const dayShown = dayFold ? dayRows.slice(0, 2) : dayRows;

  const t = now.getTime();
  const nextIdx = isToday ? rows.findIndex((r) => r.time.getTime() > t) : -2;
  // today: the zmanim that already passed fold into one line, so "now" sits near the top
  const [showPast, setShowPast] = useState(false);
  const pastCount = isToday ? (nextIdx === -1 ? rows.length : nextIdx) : 0;
  const fold = pastCount > 1 && !showPast;
  const mineById = new Map(mine.map((m) => [m.ev.id, m.ev]));

  return (
    <V as="section" className="agenda" aria-label={tr('סדר היום', 'Schedule')}>
      <SecHead end={<Button variant="ghost" size="sm" label={tr('כל הזמנים', 'All zmanim')} onClick={onAllZmanim} />}>{tr('סדר היום', 'Schedule')}</SecHead>

      {allDay.length > 0 && (
        <ul className="allday">
          {allDay.map((a) => (
            <li key={a.key} className={`ad-row k-${a.kind}`}>
              <i className="mk" />
              <T className="ad-title">{a.title}</T>
            </li>
          ))}
        </ul>
      )}

      <ol className="tl">
        {dayShown.map((d, i) => {
          const body = (
            <>
              <T className="tl-time tl-allday">{i === 0 ? tr('כל היום', 'All day') : ''}</T>
              <i className="tl-dot" style={d.phone ? { borderColor: d.color } : d.color ? { background: d.color, borderColor: d.color } : undefined} aria-hidden="true" />
              <T className="tl-name">
                {d.title}
                {d.sub && <small>{d.sub}</small>}
              </T>
            </>
          );
          return (
            <li key={d.key} className={`tl-row k-day ${d.phone ? 'k-phone' : 'k-mine'}`}>
              {d.ev ? (
                <button className="tl-body" onClick={() => onEditEvent(d.ev!)}>
                  {body}
                </button>
              ) : (
                <H className="tl-body">{body}</H>
              )}
            </li>
          );
        })}
        {dayFold && (
          <li className="tl-row folded k-day">
            <button className="tl-body" onClick={() => setShowDay(true)}>
              <T className="tl-time">{''}</T>
              <i className="tl-dot" aria-hidden="true" />
              <T className="tl-name">{tr(`עוד ${dayRows.length - 2} לכל היום`, `${dayRows.length - 2} more all-day`)}</T>
              <Icon name="down" size={16} />
            </button>
          </li>
        )}
        {fold && (
          <li className="tl-row folded">
            <button className="tl-body" onClick={() => setShowPast(true)}>
              <T className="tl-time">{fmt.format(rows[0].time)}</T>
              <i className="tl-dot" aria-hidden="true" />
              <T className="tl-name">
                {tr(`${pastCount} זמנים שעברו`, `${pastCount} earlier zmanim`)}
              </T>
              <Icon name="down" size={16} />
            </button>
          </li>
        )}
        {rows.map((r, i) => {
          if (fold && i < pastCount) return null;
          const past = isToday && r.time.getTime() <= t;
          const ev = r.kind === 'mine' ? mineById.get(r.key.slice(2)) : undefined;
          const body = (
            <>
              <time className="tl-time">{fmt.format(r.time)}</time>
              <i className="tl-dot" style={r.kind === 'phone' ? { borderColor: r.color } : r.color ? { background: r.color, borderColor: r.color } : undefined} aria-hidden="true" />
              <T className="tl-name">
                {r.name}
                {r.hint && <small>{r.hint}</small>}
              </T>
              {r.zmanId && alerted[r.zmanId] !== undefined && (
                <T className="tl-bell" aria-label={tr('יש התראה', 'Alert on')}>
                  <Icon name="bell" size={18} />
                </T>
              )}
            </>
          );
          return (
            <li key={r.key} className={`tl-row k-${r.kind} ${past ? 'past' : ''}`}>
              {i === nextIdx && (
                <H className="now-line" aria-label={tr(`עכשיו ${fmt.format(now)}`, `Now ${fmt.format(now)}`)}>
                  <T className="nl-time">{fmt.format(now)}</T>
                  <i />
                  <T className="nl-text">
                    {r.name.split(' — ')[0]} {inTime(r.time.getTime() - t)}
                  </T>
                </H>
              )}
              {ev ? (
                <button className="tl-body" onClick={() => onEditEvent(ev)}>
                  {body}
                </button>
              ) : (
                <H className="tl-body">{body}</H>
              )}
            </li>
          );
        })}
        {isToday && nextIdx === -1 && rows.length > 0 && (
          <li className="tl-row">
            <H className="now-line">
              <T className="nl-time">{fmt.format(now)}</T>
              <i />
              <T className="nl-text">{tr('הזמנים של היום עברו', "Today's zmanim have passed")}</T>
            </H>
          </li>
        )}
      </ol>
      <button className="add-row" onClick={onAddEvent}>
        <Icon name="plus" size={18} />
        <T>{tr('הוספת אירוע ביום הזה', 'Add an event on this day')}</T>
      </button>
    </V>
  );
}

/* ---------------- prayer + learning, as compact rows ---------------- */

function Notes({ date, il, jerusalem, items, showLearning, hillulot }: { date: Date; il: boolean; jerusalem: boolean; items: DayItem[]; showLearning: boolean; hillulot: Hillula[] }) {
  const notes = prayerNotes(date, il, items, jerusalem);
  const omer = items.find((i) => i.kind === 'omer');
  const learning = showLearning ? items.filter((i) => i.kind === 'learning') : [];
  return (
    <V as="section" className="notes" aria-label={tr('בתפילה ובלימוד', 'Prayer and learning')}>
      <SecHead>{learning.length ? tr('בתפילה ובלימוד', 'Prayer & learning') : tr('בתפילה', 'Prayer')}</SecHead>
      <dl className="facts">
        <V>
          <dt>{tr('בתפילה', 'Prayer')}</dt>
          <dd>
            {notes.map((n) => (
              <T key={n}>{n}</T>
            ))}
          </dd>
        </V>
        {omer && (
          <V>
            <dt>{tr('ספירת העומר', 'Omer count')}</dt>
            <dd>{itemTitle(omer)}</dd>
          </V>
        )}
        {hillulot.length > 0 && (
          <V className="f-hillula">
            <dt>{tr('יום הילולא', 'Yahrzeit')}</dt>
            <dd>
              {hillulot.map((h) => (
                <T key={h.id} className="hl">
                  {hillulaName(h)}
                  <small>{hillulaLine(h)}</small>
                </T>
              ))}
            </dd>
          </V>
        )}
        {learning.map((x, i) => (
          <V key={i}>
            <dt>{learningLabel(x)}</dt>
            <dd>{itemTitle(x)}</dd>
          </V>
        ))}
      </dl>
    </V>
  );
}
