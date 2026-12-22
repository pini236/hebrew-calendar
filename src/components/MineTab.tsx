import { useMemo, useState } from 'react';
import { HDate } from '@hebcal/core';
import { dateKey, eventHebDate, fromKey, gregDateStr, hebDateStr } from '../lib/cal';
import { isHe, plural, tr } from '../lib/i18n';
import type { MyEvent } from '../lib/store';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { MoonPhase } from './Moon';
import { Icon } from './Icon';
import { H, LinkRow, T, V } from './ui';
import { dayName, upcomingEvents, yearsWord, type Upcoming } from './dayinfo';

interface Props {
  myEvents: MyEvent[];
  today: Date;
  onAdd: () => void;
  onEdit: (e: MyEvent) => void;
  onOpenDay: (d: Date) => void;
  onAlerts: () => void;
  onBackup: () => void;
}


export function MineTab({ myEvents, today, onAdd, onEdit, onOpenDay, onAlerts, onBackup }: Props) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { upcoming, past } = useMemo(() => upcomingEvents(myEvents, today), [myEvents, dateKey(today)]);
  const [showPast, setShowPast] = useState(false);
  const groups: [string, Upcoming[]][] = [
    [tr('השבוע', 'This week'), upcoming.filter((u) => u.inDays < 7)],
    [tr('החודש הקרוב', 'Coming month'), upcoming.filter((u) => u.inDays >= 7 && u.inDays < 31)],
    [tr('בהמשך השנה', 'Later this year'), upcoming.filter((u) => u.inDays >= 31)],
  ];

  return (
    <V className="tab mine-tab">
      <H as="header" className="tab-head" align="center" justify="between" gap={3}>
        <Heading level={1} className="tab-title">
          {tr('האירועים שלי', 'My events')}
        </Heading>
        {myEvents.length > 0 && <Button variant="primary" icon={<Icon name="plus" size={18} />} label={tr('אירוע חדש', 'New event')} onClick={onAdd} />}
      </H>

      {myEvents.length === 0 ? (
        <V as="section" className="empty-state">
          <EmptyMoons />
          <Heading level={2}>{tr('ימי הולדת ויארצייט, לפי התאריך העברי', 'Birthdays and yahrzeits, by the Hebrew date')}</Heading>
          <p>
            {tr(
              'מוסיפים פעם אחת, והאירוע חוזר כל שנה בתאריך העברי הנכון, עם תזכורת ביום עצמו, בערב שלפניו או שבוע לפני. אפשר גם אירוע חד־פעמי או לפי התאריך הלועזי.',
              'Add it once and it comes back every year on the right Hebrew date, with a reminder on the day, the evening before or a week before. One-time events and events by the Gregorian date work too.',
            )}
          </p>
          <Button variant="primary" size="lg" icon={<Icon name="plus" size={18} />} label={tr('הוספת האירוע הראשון', 'Add your first event')} onClick={onAdd} />
        </V>
      ) : (
        <V className="mine-cols">
          <V className="mine-list">
            {groups.map(([name, list]) =>
              list.length ? (
                <V as="section" key={name} aria-label={name}>
                  <Heading level={3} className="group-label">
                    {name}
                  </Heading>
                  <ul className="list">
                    {list.map((u) => (
                      <li key={u.ev.id}>
                        <EventRow u={u} onEdit={onEdit} onOpenDay={onOpenDay} />
                      </li>
                    ))}
                  </ul>
                </V>
              ) : null,
            )}
            {past.length > 0 && (
              <V as="section" aria-label={tr('אירועים שעברו', 'Past events')}>
                <button className="group-label as-btn" onClick={() => setShowPast((v) => !v)} aria-expanded={showPast}>
                  {tr(`שעברו (${past.length})`, `Past (${past.length})`)}
                  <Icon name="down" size={16} />
                </button>
                {showPast && (
                  <ul className="list">
                    {past.map((e) => (
                      <li key={e.id}>
                        <button className="ev-row past" onClick={() => onEdit(e)}>
                          <T className="ev-when">
                            <i style={{ background: e.color }} />
                          </T>
                          <T className="ev-main">
                            <b>{e.title}</b>
                            <small>
                              {hebDateStr(eventHebDate(e))} · {gregDateStr(fromKey(e.date))}
                            </small>
                          </T>
                          <Icon name="edit" size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </V>
            )}
          </V>

          <V className="mine-side">
            <V className="card-list">
              <LinkRow icon="bell" label={tr('התראות', 'Alerts')} onClick={onAlerts} />
              <LinkRow icon="download" label={tr('גיבוי', 'Backup')} onClick={onBackup} />
            </V>
          </V>
        </V>
      )}
    </V>
  );
}

function EventRow({ u, onEdit, onOpenDay }: { u: Upcoming; onEdit: (e: MyEvent) => void; onOpenDay: (d: Date) => void }) {
  const { ev, d, years, inDays } = u;
  const hd = new HDate(d);
  const when = inDays === 0 ? tr('היום', 'Today') : inDays === 1 ? tr('מחר', 'Tomorrow') : null;
  // "Tomorrow" is too wide for the box in English: it shows "1 day" there
  const word = inDays === 1 && !isHe() ? null : when;
  return (
    <V className="ev-row">
      <button className="ev-when" onClick={() => onOpenDay(d)} aria-label={tr(`${when ?? `בעוד ${inDays} ימים`}. פתיחת היום`, `${when ?? `In ${inDays} days`}. Open the day`)}>
        {word ? (
          <b className="word">{word}</b>
        ) : (
          <>
            <b>{inDays}</b>
            <small>{tr('ימים', plural(inDays, 'day', 'days'))}</small>
          </>
        )}
      </button>
      <button className="ev-main" onClick={() => onEdit(ev)}>
        <b>
          <i style={{ background: ev.color }} aria-hidden="true" />
          {ev.title}
          {ev.repeat !== 'none' && years > 0 && <T className="ev-years"> · {yearsWord(years)}</T>}
        </b>
        <small>
          {hebDateStr(hd, false)} · {dayName(d)}, {gregDateStr(d, false)}
          {ev.time ? ` · ${ev.time}` : ''}
        </small>
      </button>
      {ev.remind && ev.remind !== 'none' && (
        <T className="ev-bell" aria-label={tr('יש תזכורת', 'Reminder on')}>
          <Icon name="bell" size={16} />
        </T>
      )}
    </V>
  );
}

/** A date comes round every year: the same moon, year after year */
function EmptyMoons() {
  return (
    <H className="empty-moons" aria-hidden="true">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <MoonPhase key={a} angle={a} />
      ))}
    </H>
  );
}
