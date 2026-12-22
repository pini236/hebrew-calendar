import { useEffect, useMemo, useState } from 'react';
import { APP_NAME } from '../lib/brand';
import { CANDLE_OFFSETS, TEFILLIN_FOLLOW_MINS, ZMAN_ALERTS, ZMAN_OFFSETS, planNotifications, tefillinOnCholHamoed, type PlannedNotification } from '../lib/alerts';
import { WEEKDAYS_SHORT, roundTo, timeFmt, today, zmanim } from '../lib/cal';
import type { City } from '../lib/cities';
import type { MyEvent, Settings } from '../lib/store';
import { isNative, notificationPermission } from '../lib/native';
import { Screen } from './Screen';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from './Icon';
import { H, SecHead, T, Toggle, V } from './ui';
import { tr } from '../lib/i18n';

interface Props {
  city: City;
  settings: Settings;
  myEvents: MyEvent[];
  onChange: (s: Settings) => void;
  /** the Friday-morning alert has its own screen (it also works on the web, via the phone's calendar) */
  onFriday: () => void;
  onClose: () => void;
}

const offsetLabel = (m: number) => (m === 0 ? tr('בזמן', 'On time') : tr(`${m} דק׳`, `${m} min`));

export function AlertsScreen({ city, settings, myEvents, onChange, onFriday, onClose, focus }: Props & { focus?: string }) {
  // opened from a zman's bell: bring that zman's row into view
  useEffect(() => {
    if (!focus) return;
    const el = document.getElementById(`al-z-${focus}`)?.closest('.za-row');
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.classList.add('focus');
  }, [focus]);
  const native = isNative();
  const [msg, setMsg] = useState('');
  const set = (p: Partial<Settings>) => onChange({ ...settings, ...p });

  /** switching anything on asks for notification permission first (native apps only) */
  const enable = async (apply: () => void) => {
    setMsg('');
    if (native) {
      try {
        const p = await notificationPermission(true);
        if (p !== 'granted') {
          setMsg(
            tr(
              `ההתראות חסומות. אפשר להפעיל אותן בהגדרות הטלפון ← אפליקציות ← ${APP_NAME} ← התראות, ולנסות שוב.`,
              `Notifications are blocked. Turn them on in phone Settings → Apps → ${APP_NAME} → Notifications, then try again.`,
            ),
          );
          return;
        }
      } catch {
        setMsg(tr('לא הצלחנו לבקש הרשאה להתראות. נסו שוב.', "Couldn't ask for notification permission. Try again."));
        return;
      }
    }
    apply();
  };

  const fmt = useMemo(() => timeFmt(city.tz), [city.tz]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const todayRows = useMemo(() => zmanim(today(), city, settings).rows, [city, settings.useElevation]);
  const plan = useMemo(
    () => planNotifications({ now: new Date(), city, settings, events: myEvents }),
    [city, settings, myEvents],
  );
  // on the website nothing can be switched on, so show what a typical choice would look like
  const sample = useMemo(
    () =>
      native || plan.list.length
        ? plan.list
        : planNotifications({ now: new Date(), city, settings: { ...settings, zmanAlerts: { shma: 15, sunset: 0 }, candleAlert: true, havdalahAlert: true }, events: [] }).list,
    [native, plan, city, settings],
  );

  const zt = (id: string) => {
    const r = todayRows.find((x) => x.id === id);
    return r ? fmt.format(roundTo(r.time, r.round)) : '—';
  };
  const tef = settings.tefillinAlert;

  const setZman = (id: string, mins: number | null) => {
    const next = { ...settings.zmanAlerts };
    if (mins === null) delete next[id];
    else next[id] = mins;
    set({ zmanAlerts: next });
  };

  return (
    <Screen title={tr('התראות', 'Alerts')} onClose={onClose}>
      {!native && (
        <V className="notice" role="note">
          <Icon name="bell" size={20} />
          <V>{tr('ההתראות פועלות באפליקציה לאנדרואיד ולאייפון', 'Alerts work in the Android and iPhone app')}</V>
        </V>
      )}
      {msg && (
        <p className="fine warn" role="alert">
          {msg}
        </p>
      )}

      <V as="section" className="set-sec">
        <SecHead>{tr('שבת, חג וצום', 'Shabbat, holidays & fasts')}</SecHead>
        <V className="field">
          <T>
            {tr('התראה בכל יום שישי', 'Every Friday alert')}
            {native && <small className="sub">{settings.nativeAlerts ? settings.alertTime : tr('כבויה', 'Off')}</small>}
          </T>
          <Button icon={<Icon name="candle" size={18} />} label={tr('הגדרה', 'Set up')} onClick={onFriday} />
        </V>
        <fieldset className="plain" disabled={!native}>
          <V className="za-row">
            <Toggle
              id="al-candle"
              label={tr('תזכורת להדלקת נרות', 'Candle lighting reminder')}
              checked={settings.candleAlert}
              onChange={(v) => (v ? enable(() => set({ candleAlert: true })) : set({ candleAlert: false }))}
            />
            <select
              id="al-candle-mins"
              aria-label={tr('כמה זמן לפני הדלקת הנרות', 'How long before candle lighting')}
              value={settings.candleAlertMins}
              disabled={!settings.candleAlert}
              onChange={(e) => set({ candleAlertMins: +e.target.value })}
            >
              {CANDLE_OFFSETS.map((m) => (
                <option key={m} value={m}>
                  {tr(`${m} דק׳`, `${m} min`)}
                </option>
              ))}
            </select>
          </V>
          <Toggle
            id="al-havdalah"
            label={tr('צאת השבת והחג', 'End of Shabbat & Yom Tov')}
            checked={settings.havdalahAlert}
            onChange={(v) => (v ? enable(() => set({ havdalahAlert: true })) : set({ havdalahAlert: false }))}
          />
          <Toggle
            id="al-fast"
            label={tr('תחילת הצום וסיומו', 'Start and end of fasts')}
            checked={settings.fastAlerts}
            onChange={(v) => (v ? enable(() => set({ fastAlerts: true })) : set({ fastAlerts: false }))}
          />
        </fieldset>
      </V>

      <V as="section" className="set-sec">
        <SecHead>{tr('תפילין', 'Tefillin')}</SecHead>
        <TefillinTimes from={zt('misheyakir')} sunrise={zt('sunrise')} until={zt('shma')} />
        <fieldset className="plain" disabled={!native}>
          <Toggle
            id="al-tefillin"
            label={tr('תזכורת להנחת תפילין', 'Tefillin reminder')}
            sub={tr('רק בימים שמניחים, לא בשבת ובחג', 'Only on days tefillin are worn, not on Shabbat or Yom Tov')}
            checked={tef}
            onChange={(v) => (v ? enable(() => set({ tefillinAlert: true })) : set({ tefillinAlert: false }))}
          />
          <label className="field" htmlFor="al-tefillin-at">
            <T>{tr('מתי', 'When')}</T>
            <select id="al-tefillin-at" value={settings.tefillinAt} disabled={!tef} onChange={(e) => set({ tefillinAt: e.target.value as Settings['tefillinAt'] })}>
              <option value="misheyakir">{tr(`במשיכיר · ${zt('misheyakir')}`, `At Misheyakir · ${zt('misheyakir')}`)}</option>
              <option value="sunrise">{tr(`בהנץ החמה · ${zt('sunrise')}`, `At sunrise · ${zt('sunrise')}`)}</option>
              <option value="fixed">{tr('בשעה קבועה', 'At a fixed time')}</option>
            </select>
          </label>
          {settings.tefillinAt === 'fixed' && (
            <label className="field" htmlFor="al-tefillin-time">
              <T>{tr('שעה', 'Time')}</T>
              <input id="al-tefillin-time" type="time" value={settings.tefillinTime} disabled={!tef} onChange={(e) => e.target.value && set({ tefillinTime: e.target.value })} />
            </label>
          )}
          <Toggle
            id="al-tefillin-follow"
            label={tr('תזכורת נוספת לפני סוף זמן ק״ש', 'Second reminder before the latest Shema')}
            sub={tr(`${TEFILLIN_FOLLOW_MINS} דק׳ לפני, אם לא לחצת "הנחתי"`, `${TEFILLIN_FOLLOW_MINS} min before, unless you tapped "Done"`)}
            checked={tef && settings.tefillinFollowUp}
            disabled={!tef}
            onChange={(v) => set({ tefillinFollowUp: v })}
          />
          <label className="field" htmlFor="al-tefillin-chm">
            <T>{tr('בחול המועד', 'On Chol HaMoed')}</T>
            <select
              id="al-tefillin-chm"
              value={tefillinOnCholHamoed(settings, city) ? 'on' : 'off'}
              disabled={!tef}
              onChange={(e) => set({ tefillinCholHamoed: e.target.value === 'on' })}
            >
              <option value="off">{tr('לא מניח', "Don't put on")}</option>
              <option value="on">{tr('מניח', 'Put on')}</option>
            </select>
          </label>
        </fieldset>
      </V>

      <V as="section" className="set-sec">
        <SecHead>{tr('זמני היום', 'Zmanim')}</SecHead>
        <fieldset className="plain" disabled={!native}>
          {ZMAN_ALERTS.map((z) => {
            const mins = settings.zmanAlerts[z.id];
            const on = mins !== undefined;
            const row = todayRows.find((r) => r.id === z.id);
            return (
              <V className="za-row" key={z.id}>
                <Toggle
                  id={`al-z-${z.id}`}
                  label={z.label}
                  sub={row ? fmt.format(roundTo(row.time, row.round)) : '—'}
                  checked={on}
                  onChange={(v) => (v ? enable(() => setZman(z.id, 15)) : setZman(z.id, null))}
                />
                <select id={`al-zm-${z.id}`} aria-label={tr(`כמה זמן לפני ${z.label}`, `How long before ${z.label}`)} value={mins ?? 15} disabled={!on} onChange={(e) => setZman(z.id, +e.target.value)}>
                  {ZMAN_OFFSETS.map((m) => (
                    <option key={m} value={m}>
                      {offsetLabel(m)}
                    </option>
                  ))}
                </select>
              </V>
            );
          })}
        </fieldset>
      </V>

      <V as="section" className="set-sec">
        <SecHead>{native ? tr('ההתראות הקרובות', 'Upcoming alerts') : tr('כך זה ייראה באפליקציה', 'How it looks in the app')}</SecHead>
        <Preview list={sample.slice(0, 4)} fmt={timeFmt(Intl.DateTimeFormat().resolvedOptions().timeZone)} />
      </V>
    </Screen>
  );
}

function Preview({ list, fmt }: { list: PlannedNotification[]; fmt: Intl.DateTimeFormat }) {
  if (!list.length) return <p className="empty">{tr('עוד לא נבחרה אף התראה.', 'No alerts chosen yet.')}</p>;
  return (
    <V className="alert-preview" aria-label={tr('דוגמה להתראות הקרובות', 'Preview of upcoming alerts')}>
      {list.map((n) => (
        <V className="notif" key={n.id}>
          <H className="notif-head" justify="between" gap={2}>
            <T className="notif-app">
              <Icon name={n.channel === 'zmanim' || n.channel === 'tefillin' ? 'bell' : n.channel === 'reminders' ? 'today' : 'candle'} size={14} /> {APP_NAME}
            </T>
            <T>
              {tr('יום ', '')}
              {WEEKDAYS_SHORT[n.at.getDay()]} · {fmt.format(n.at)}
            </T>
          </H>
          <V className="notif-body">{n.title}</V>
          <V className="notif-text">{n.body}</V>
        </V>
      ))}
    </V>
  );
}

/** The morning hours for tefillin today: from misheyakir, through sunrise, to the latest Shema */
function TefillinTimes({ from, sunrise, until }: { from: string; sunrise: string; until: string }) {
  return (
    <H className="tef" align="center" gap={4}>
      <svg className="tef-box" viewBox="0 0 72 64" aria-hidden="true">
        <path d="M18 6h36v36H18z" />
        <path d="M6 44h60v8H6z" />
        <path className="tef-strap" d="M6 48H0M66 48h6M30 8v32M42 8v32" />
      </svg>
      <H className="tef-times">
        {[
          [tr('משיכיר', 'Misheyakir'), from],
          [tr('הנץ', 'Sunrise'), sunrise],
          [tr('סוף ק״ש', 'Latest Shema'), until],
        ].map(([n, v]) => (
          <T key={n}>
            <small>{n}</small>
            <b className="num">{v}</b>
          </T>
        ))}
      </H>
    </H>
  );
}
