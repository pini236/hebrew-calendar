import { useEffect, useState } from 'react';
import { defaultCalendar, shownCalendars, SYNC_YEARS, type PhoneCalendar } from '../lib/calsync';
import { tr } from '../lib/i18n';
import { calendarPermission, calendarPlatform, listPhoneCalendars, refreshPhoneEvents, useSyncStatus } from '../lib/phonecal';
import type { Settings } from '../lib/store';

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

  /** permission is asked at the moment a switch is turned on */
  const turnOn = async (which: 'out' | 'in') => {
    setBusy(true);
    setMsg('');
    try {
      if ((await calendarPermission(true)) !== 'granted') {
        setMsg(denied);
        return;
      }
      const list = await listPhoneCalendars();
      setCals(list);
      if (which === 'out') {
        const def = defaultCalendar(list);
        if (!def) {
          setMsg(tr('לא נמצא בטלפון יומן שאפשר להוסיף אליו אירועים.', 'No calendar on the phone can take new events.'));
          return;
        }
        onUpdate((s) => ({ ...s, calOut: true, calOutId: s.calOutId && list.some((c) => c.id === s.calOutId && c.writable) ? s.calOutId : def.id }));
      } else {
        onUpdate((s) => ({ ...s, calIn: true }));
        refreshPhoneEvents();
      }
    } catch {
      setMsg(denied);
    } finally {
      setBusy(false);
    }
  };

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

  const until = new Date().getFullYear() + SYNC_YEARS;
  const status =
    !settings.calOut || busy
      ? ''
      : st.phase === 'running'
        ? tr('מעדכן את היומן…', 'Updating the calendar…')
        : st.phase === 'done'
          ? st.count
            ? tr(`${st.count} אירועים ביומן, עד ${until}. כיבוי יסיר אותם.`, `${st.count} events in the calendar, through ${until}. Turning this off removes them.`)
            : tr('אין עדיין אירועים בלשונית שלי.', 'No events in Mine yet.')
          : st.phase === 'denied'
            ? denied
            : st.phase === 'error'
              ? tr('חלק מהאירועים לא נכתבו. ננסה שוב בפתיחה הבאה.', 'Some events were not written. The app will try again next time.')
              : '';

  return (
    <section className="set-group" aria-labelledby="sg-gcal">
      <h3 className="group-label" id="sg-gcal">
        {tr('יומן Google', 'Google Calendar')}
      </h3>
      <div className="card-list form-list">
        <Switch
          id="set-cal-out"
          label={tr('הוספת האירועים שלי ליומן', 'Add my events to the calendar')}
          sub={tr('ימי הולדת, יארצייט ואירועים, עם התזכורת', 'Birthdays, yahrzeits and events, with their reminder')}
          on={settings.calOut}
          disabled={busy}
          onChange={(v) => (v ? turnOn('out') : onUpdate((s) => ({ ...s, calOut: false })))}
        />
        {settings.calOut && writable.length > 0 && (
          <label className="field">
            <span>
              {tr('יומן', 'Calendar')}
              {target && accountOf(target) && (
                <small className="sub">
                  {accountOf(target)}
                </small>
              )}
            </span>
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
        {status && (
          <p className={`fine cal-note ${st.phase === 'denied' || st.phase === 'error' ? 'warn' : ''}`} role="status">
            {status}
          </p>
        )}
        <Switch
          id="set-cal-in"
          label={tr('הצגת אירועי היומן בלוח', 'Show calendar events in the app')}
          sub={tr('לקריאה בלבד, מסומנים בעיגול', 'Read-only, marked with a ring')}
          on={settings.calIn}
          disabled={busy}
          onChange={(v) => (v ? turnOn('in') : onUpdate((s) => ({ ...s, calIn: false })))}
        />
        {settings.calIn && cals && cals.length > 0 && (
          <ul className="cal-picks" aria-label={tr('אילו יומנים להציג', 'Which calendars to show')}>
            {cals.map((c) => (
              <li key={c.id}>
                <label className="cal-pick" htmlFor={`cal-in-${c.id}`}>
                  <span className="swatch" style={{ borderColor: c.color }} aria-hidden="true" />
                  <span className="cp-name">
                    {c.name}
                    {accountOf(c) && (
                      <small className="sub">
                        {accountOf(c)}
                      </small>
                    )}
                  </span>
                  <input id={`cal-in-${c.id}`} type="checkbox" checked={shown.has(c.id)} onChange={(e) => toggleShown(c.id, e.target.checked)} />
                </label>
              </li>
            ))}
          </ul>
        )}
        {msg && (
          <p className="fine cal-note warn" role="alert">
            {msg}
          </p>
        )}
        {ios && (
          <p className="fine cal-note">
            {tr('כדי שיומן Google יופיע כאן, הוסיפו את חשבון Google בהגדרות האייפון › יומן.', 'For Google Calendar to show up here, add your Google account in iPhone Settings › Calendar.')}
          </p>
        )}
      </div>
    </section>
  );
}

function Switch({ id, label, sub, on, disabled, onChange }: { id: string; label: string; sub?: string; on: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle" htmlFor={id}>
      <span>
        {label}
        {sub && <small className="sub">{sub}</small>}
      </span>
      <input id={id} type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <i aria-hidden="true" />
    </label>
  );
}
