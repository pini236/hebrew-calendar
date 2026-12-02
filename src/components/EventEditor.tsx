import { useEffect, useState } from 'react';
import { HDate } from '@hebcal/core';
import { dateKey, eventHebDate, fromKey, gregDateStr, hebDateStr } from '../lib/cal';
import { byLang, tr } from '../lib/i18n';
import { EVENT_COLORS, REMIND_DEFAULT_TIME, newId, type MyEvent, type Remind, type Repeat } from '../lib/store';
import { isNative, notificationPermission } from '../lib/native';
import { Screen } from './Screen';
import { Icon } from './Icon';
import { listPhoneCalendars } from '../lib/phonecal';
import { HebDatePicker, hebPartsOf, hebPartsToDate, type HebParts } from './HebDatePicker';

interface Props {
  initial: MyEvent | null;
  date: string;
  onSave: (e: MyEvent) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  /** the phone calendar my events are added to (Settings › יומן), or null when that sync is off */
  calOutId?: string | null;
}

// reads in the interface language wherever it is indexed (i18n.ts byLang)
const COLOR_NAMES = byLang(['כתום', 'ירוק', 'כחול', 'ורוד', 'סגול', 'חרדל'], ['orange', 'green', 'blue', 'pink', 'purple', 'mustard']);

const reminds = (): [Remind, string][] => [
  ['none', tr('ללא', 'None')],
  ['day', tr('ביום עצמו', 'Same day')],
  ['eve', tr('בערב שלפני', 'Day before')],
  ['week', tr('שבוע לפני', 'A week')],
];

export function EventEditor({ initial, date, onSave, onDelete, onClose, calOutId }: Props) {
  // where the event is also written: one calendar, the one chosen in Settings › יומן
  const [calLabel, setCalLabel] = useState('');
  useEffect(() => {
    if (!calOutId) return;
    let live = true;
    listPhoneCalendars()
      .then((l) => {
        const c = l.find((x) => x.id === calOutId);
        if (live && c) setCalLabel(c.google && /@/.test(c.account) ? (c.primary ? c.account : `${c.title} · ${c.account}`) : c.title);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [calOutId]);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [d, setD] = useState(initial?.date ?? date);
  const [afterSunset, setAfterSunset] = useState(!!initial?.afterSunset);
  const [dateMode, setDateMode] = useState<'greg' | 'heb'>('greg');
  const [heb, setHeb] = useState<HebParts>(() => hebPartsOf(eventHebDate({ date: initial?.date ?? date, afterSunset: initial?.afterSunset }).greg()));
  const [repeat, setRepeat] = useState<Repeat>(initial?.repeat ?? 'none');
  const [color, setColor] = useState(initial?.color ?? EVENT_COLORS[0]);
  const [time, setTime] = useState(initial?.time ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [remind, setRemind] = useState<Remind>(initial?.remind ?? 'none');
  const [remindTime, setRemindTime] = useState(initial?.remindTime ?? '');
  const [confirmDel, setConfirmDel] = useState(false);

  // in Hebrew mode the Hebrew date is what the user chose; the Gregorian date is the daytime of that day
  const key = dateMode === 'heb' ? dateKey(hebPartsToDate(heb)) : d;
  const sunset = dateMode === 'heb' ? false : afterSunset;
  const valid = title.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(key);
  const gd = /^\d{4}-\d{2}-\d{2}$/.test(key) ? fromKey(key) : null;
  const hd = gd ? eventHebDate({ date: key, afterSunset: sunset }) : null;

  const switchMode = (m: 'greg' | 'heb') => {
    if (m === dateMode) return;
    if (m === 'heb' && hd) setHeb(hebPartsOf(hd.greg()));
    if (m === 'greg') {
      setD(key);
      setAfterSunset(false);
    }
    setDateMode(m);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    // a reminder on the phone needs notification permission; ask now, while the user is choosing it
    if (remind !== 'none' && isNative()) notificationPermission(true).catch(() => {});
    onSave({
      id: initial?.id ?? newId(),
      title: title.trim(),
      date: key,
      repeat,
      color,
      time: time || undefined,
      note: note.trim() || undefined,
      afterSunset: sunset || undefined,
      remind: remind === 'none' ? undefined : remind,
      remindTime: remind === 'none' || !remindTime || remindTime === REMIND_DEFAULT_TIME[remind] ? undefined : remindTime,
    });
  };

  return (
    <Screen title={initial ? tr('עריכת אירוע', 'Edit event') : tr('אירוע חדש', 'New event')} onClose={onClose}>
      <form className="editor" onSubmit={save}>
        <label className="field col">
          <span>{tr('כותרת', 'Title')}</span>
          <input id="ev-title" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={tr('לדוגמה: יום הולדת לאבא', "e.g. Dad's birthday")} maxLength={80} />
        </label>

        <div className="field col">
          <span id="lbl-ev-datemode">{tr('תאריך', 'Date')}</span>
          <div className="seg small" role="group" aria-labelledby="lbl-ev-datemode">
            <button type="button" className={dateMode === 'greg' ? 'on' : ''} aria-pressed={dateMode === 'greg'} onClick={() => switchMode('greg')}>
              {tr('לועזי', 'Gregorian')}
            </button>
            <button type="button" className={dateMode === 'heb' ? 'on' : ''} aria-pressed={dateMode === 'heb'} onClick={() => switchMode('heb')}>
              {tr('עברי', 'Hebrew')}
            </button>
          </div>
        </div>
        {dateMode === 'greg' ? (
          <div className="two">
            <label className="field col">
              <span>{tr('תאריך לועזי', 'Gregorian date')}</span>
              <input id="ev-date" type="date" value={d} onChange={(e) => setD(e.target.value)} />
            </label>
            <label className="field col">
              <span>{tr('שעה (רשות)', 'Time (optional)')}</span>
              <input id="ev-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
          </div>
        ) : (
          <>
            <HebDatePicker idPrefix="ev" value={heb} onChange={setHeb} />
            <label className="field">
              <span>{tr('שעה (רשות)', 'Time (optional)')}</span>
              <input id="ev-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
          </>
        )}
        {dateMode === 'greg' && (
          <label className="toggle" htmlFor="ev-sunset">
            <span>{tr('אחרי השקיעה', 'After sunset')}</span>
            <input id="ev-sunset" type="checkbox" checked={afterSunset} onChange={(e) => setAfterSunset(e.target.checked)} />
            <i aria-hidden="true" />
          </label>
        )}
        {gd && hd && (
          <p className="fine" aria-live="polite">
            {gregDateStr(gd)}
            {sunset ? tr(' (בערב)', ' (evening)') : ''} · <b>{hebDateStr(hd)}</b>
            {sunset && <> · {tr(`ביום עצמו היה ${hebDateStr(new HDate(gd), false)}`, `in the daytime it was ${hebDateStr(new HDate(gd), false)}`)}</>}
          </p>
        )}

        <div className="field col">
          <span id="lbl-ev-repeat">{tr('חזרה', 'Repeat')}</span>
          <div className="seg small wrap" role="group" aria-labelledby="lbl-ev-repeat">
            {(
              [
                ['none', tr('חד־פעמי', 'Once')],
                ['heb-yearly', tr('שנתי · עברי', 'Hebrew')],
                ['greg-yearly', tr('שנתי · לועזי', 'Gregorian')],
                ['yahrzeit', tr('יארצייט', 'Yahrzeit')],
              ] as [Repeat, string][]
            ).map(([k, l]) => (
              <button
                type="button"
                key={k}
                className={repeat === k ? 'on' : ''}
                aria-pressed={repeat === k}
                onClick={() => {
                  setRepeat(k);
                  // a yahrzeit is remembered the evening before (the candle is lit then)
                  if (k === 'yahrzeit' && remind === 'none') {
                    setRemind('eve');
                    setRemindTime(REMIND_DEFAULT_TIME.eve);
                  }
                }}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="field col">
          <span id="lbl-ev-remind">{tr('תזכורת', 'Reminder')}</span>
          <div className="seg small wrap" role="group" aria-labelledby="lbl-ev-remind">
            {reminds().map(([k, l]) => (
              <button
                type="button"
                key={k}
                className={remind === k ? 'on' : ''}
                aria-pressed={remind === k}
                onClick={() => {
                  setRemind(k);
                  setRemindTime(k === 'none' ? '' : REMIND_DEFAULT_TIME[k]);
                }}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        {remind !== 'none' && (
          <>
            <label className="field">
              <span>{tr('שעת התזכורת', 'Reminder time')}</span>
              <input id="ev-remind-time" type="time" value={remindTime || REMIND_DEFAULT_TIME[remind]} onChange={(e) => e.target.value && setRemindTime(e.target.value)} />
            </label>
          </>
        )}

        <div className="field col">
          <span>{tr('צבע', 'Color')}</span>
          <div className="swatches">
            {EVENT_COLORS.map((c, i) => (
              <button type="button" key={c} className={color === c ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} aria-label={tr(`צבע ${COLOR_NAMES[i] ?? i + 1}`, `Color: ${COLOR_NAMES[i] ?? i + 1}`)} aria-pressed={color === c} />
            ))}
          </div>
        </div>
        <label className="field col">
          <span>{tr('הערה (רשות)', 'Note (optional)')}</span>
          <textarea id="ev-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
        </label>
        {calLabel && (
          <p className="fine ev-cal">
            <Icon name="today" size={14} /> {tr(`יישמר גם ביומן Google של ${calLabel}`, `Also saved to Google Calendar: ${calLabel}`)}
          </p>
        )}
        <div className="editor-actions">
          <button className="primary" type="submit" disabled={!valid}>
            {tr('שמירה', 'Save')}
          </button>
          {initial &&
            (confirmDel ? (
              <span className="confirm">
                {tr('למחוק את האירוע?', 'Delete this event?')}
                <button type="button" className="danger" onClick={() => onDelete(initial.id)}>
                  {tr('כן, למחוק', 'Yes, delete')}
                </button>
                <button type="button" className="ghost-btn" onClick={() => setConfirmDel(false)}>
                  {tr('ביטול', 'Cancel')}
                </button>
              </span>
            ) : (
              <button type="button" className="ghost-btn danger-text" onClick={() => setConfirmDel(true)}>
                {tr('מחיקה', 'Delete')}
              </button>
            ))}
        </div>
      </form>
    </Screen>
  );
}
