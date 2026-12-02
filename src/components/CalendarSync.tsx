import { useEffect, useState } from 'react';
import { defaultCalendar, shownCalendars, type PhoneCalendar } from '../lib/calsync';
import { tr } from '../lib/i18n';
import { calendarPermission, calendarPlatform, listPhoneCalendars, refreshPhoneEvents, useLastRead, useSyncStatus } from '../lib/phonecal';
import type { Settings } from '../lib/store';
import { Icon } from './Icon';

type Update = (f: (s: Settings) => Settings) => void;

/** The account under a calendar's name (an email for Google on Android, "Gmail" on the iPhone), unless the name already says it */
const accountOf = (c: PhoneCalendar) => (c.account && c.account !== c.name ? c.account : '');

/**
 * Settings › יומן Google: my events into the phone's calendar, and the calendar's events in the app.
 * Only in the Android and iPhone apps (SettingsTab hides it on the web).
 */
export function CalendarSync({ settings, onUpdate }: { settings: Settings; onUpdate: Update }) {
  const [cals, setCals] = useState<PhoneCalendar[] | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const st = useSyncStatus();
  const read = useLastRead();
  const ios = calendarPlatform() === 'ios';
  const denied = tr('אין גישה ליומן. אפשר לאשר אותה בהגדרות הטלפון.', 'No calendar access. You can allow it in the phone’s settings.');

  // the calendars, once there is permission (never asks by itself)
  useEffect(() => {
    if (!settings.calOut && !settings.calIn) return;
    let live = true;
    calendarPermission(false)
      .then((p) => (p === 'granted' ? listPhoneCalendars() : null))
      .then((l) => live && l && setCals(l))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [settings.calOut, settings.calIn]);

  /** one switch: permission is asked at the moment it is turned on; both directions start together */
  const turnOn = async () => {
    setBusy(true);
    setMsg('');
    try {
      if ((await calendarPermission(true)) !== 'granted') {
        setMsg(denied);
        return;
      }
      const list = await listPhoneCalendars();
      setCals(list);
      const def = defaultCalendar(list);
      if (!def) setMsg(tr('לא נמצא בטלפון יומן שאפשר להוסיף אליו אירועים.', 'No calendar on the phone can take new events.'));
      onUpdate((s) => ({
        ...s,
        calIn: true,
        calOut: !!def,
        calOutId: def ? (s.calOutId && list.some((c) => c.id === s.calOutId && c.writable) ? s.calOutId : def.id) : s.calOutId,
      }));
      refreshPhoneEvents();
    } catch {
      setMsg(denied);
    } finally {
      setBusy(false);
    }
  };
  const on = settings.calOut || settings.calIn;

  const writable = (cals ?? []).filter((c) => c.writable || c.id === settings.calOutId);
  const target = writable.find((c) => c.id === settings.calOutId);
  // two calendars with the same name (two Google accounts): the option names its account
  const twice = (c: PhoneCalendar) => writable.filter((x) => x.name === c.name).length > 1;
  const shown = cals ? new Set(shownCalendars(cals, settings.calInIds).map((c) => c.id)) : new Set<string>();
  const toggleShown = (id: string, on: boolean) => {
    if (!cals) return;
    const next = new Set(shown);
    if (on) next.add(id);
    else next.delete(id);
    onUpdate((s) => ({ ...s, calInIds: cals.filter((c) => next.has(c.id)).map((c) => c.id) }));
    refreshPhoneEvents();
  };

  const status =
    !settings.calOut || busy
      ? ''
      : st.phase === 'running'
        ? tr('מעדכן את היומן…', 'Updating the calendar…')
        : st.phase === 'done'
          ? st.count
            ? tr(`${st.count} אירועים ביומן`, `${st.count} events in the calendar`)
            : ''
          : st.phase === 'denied'
            ? denied
            : st.phase === 'error'
              ? tr('חלק מהאירועים לא נכתבו. ננסה שוב בפתיחה הבאה.', 'Some events were not written. The app will try again next time.')
              : '';

  const account = target ? accountOf(target) : '';
  return (
    <section className="set-group" aria-labelledby="sg-gcal">
      <h3 className="group-label" id="sg-gcal">
        {tr('יומן', 'Calendar')}
      </h3>
      <div className="card-list form-list">
        <label className="toggle gcal-main" htmlFor="set-cal">
          <span className="gcal-icon" aria-hidden="true">
            <Icon name="today" size={20} />
          </span>
          <span className="gcal-text">
            {tr('סנכרון עם יומן Google', 'Sync with Google Calendar')}
            <small className="sub">{tr('האירועים שלך ביומן, ואירועי היומן בלוח', 'Your events in the calendar, and its events in the app')}</small>
          </span>
          <input id="set-cal" type="checkbox" checked={on} disabled={busy} onChange={(e) => (e.target.checked ? turnOn() : onUpdate((s) => ({ ...s, calOut: false, calIn: false })))} />
          <i aria-hidden="true" />
        </label>
        {on && (status || account) && (
          <p className={`fine cal-note ${st.phase === 'denied' || st.phase === 'error' ? 'warn' : ''}`} role="status">
            {[account && tr(`מחובר ל־${account}`, `Connected to ${account}`), status].filter(Boolean).join(' · ')}
          </p>
        )}
        {on && cals && cals.length > 0 && (
          <details className="gcal-more">
            <summary>
              {tr('אפשרויות', 'Options')}
              <Icon name="down" size={16} />
            </summary>
            {settings.calOut && writable.length > 0 && (
              <label className="field">
                <span>{tr('היומן לאירועים שלי', 'Calendar for my events')}</span>
                <select id="set-cal-out-id" value={target?.id ?? ''} onChange={(e) => e.target.value && onUpdate((s) => ({ ...s, calOutId: e.target.value }))}>
                  {/* the chosen calendar is gone (its account was removed from the phone) */}
                  {!target && <option value="">{tr('בחרו יומן', 'Choose a calendar')}</option>}
                  {writable.map((c) => (
                    <option key={c.id} value={c.id}>
                      {twice(c) && accountOf(c) ? `${c.name} · ${c.account}` : c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p className="gcal-sub">{tr('יומנים שמופיעים בלוח', 'Calendars shown in the app')}</p>
            <ul className="cal-picks" aria-label={tr('אילו יומנים להציג', 'Which calendars to show')}>
              {cals.map((c) => (
                <li key={c.id}>
                  <label className="cal-pick" htmlFor={`cal-in-${c.id}`}>
                    <span className="swatch" style={{ borderColor: c.color }} aria-hidden="true" />
                    <span className="cp-name">
                      {c.name}
                      {accountOf(c) && <small className="sub">{accountOf(c)}</small>}
                    </span>
                    <input id={`cal-in-${c.id}`} type="checkbox" checked={shown.has(c.id)} onChange={(e) => toggleShown(c.id, e.target.checked)} />
                  </label>
                </li>
              ))}
            </ul>
            {read && (
              <p className={`gcal-sub ${read.error || read.failed.length ? 'warn' : ''}`} role="status">
                {read.error
                  ? tr(`לא הצלחנו לקרוא את היומן: ${read.error}`, `Couldn't read the calendar: ${read.error}`)
                  : tr(`נקראו ${read.events} אירועים מ־${read.calendars} יומנים`, `Read ${read.events} events from ${read.calendars} calendars`)}
                {read.range && <span className="gcal-fail">{`${read.range} · raw ${read.raw}`}</span>}
                {read.sample?.map((x, i) => (
                  <span key={i} className="gcal-fail" dir="ltr">
                    {x}
                  </span>
                ))}
                {read.failed.map((f) => (
                  <span key={f.name} className="gcal-fail">
                    {tr(`לא נקרא: ${f.name} · ${f.error}`, `Not read: ${f.name} · ${f.error}`)}
                  </span>
                ))}
              </p>
            )}
          </details>
        )}
        {msg && (
          <p className="fine cal-note warn" role="alert">
            {msg}
          </p>
        )}
        {ios && !on && (
          <p className="fine cal-note">
            {tr('באייפון: חשבון Google צריך להיות מחובר בהגדרות › יומן.', 'On iPhone: your Google account needs to be added in Settings › Calendar.')}
          </p>
        )}
      </div>
    </section>
  );
}
