import { useMemo, useState } from 'react';
import { APP_NAME } from '../lib/brand';
import { WEEKDAYS, gregDateStr, today } from '../lib/cal';
import type { City } from '../lib/cities';
import { alertText, buildShabbatIcs, shabbatAlerts } from '../lib/ics';
import type { Settings } from '../lib/store';
import { Screen } from './Screen';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from './Icon';
import { H, T, Toggle, V } from './ui';
import { cancelGroups, isNative, notificationPermission } from '../lib/native';
import { isHe, tr } from '../lib/i18n';
import { track } from '../lib/telemetry';

interface Props {
  city: City;
  settings: Settings;
  onChange: (s: Settings) => void;
  onClose: () => void;
}

declare const __SINGLE__: boolean;

const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent + (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent) ? 'iPad' : ''));
const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

export function NotifyScreen(props: Props) {
  return isNative() ? <NativeNotify {...props} /> : <WebNotify {...props} />;
}

/** Android / iOS app: real local notifications, rescheduled every time the app opens */
function NativeNotify({ city, settings, onChange, onClose }: Props) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const alerts = useMemo(
    () => shabbatAlerts(today(), 4, city, settings),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [city, settings.candleMins, settings.havdalah, settings.useElevation],
  );
  const set = (p: Partial<Settings>) => onChange({ ...settings, ...p });

  const toggle = async (on: boolean) => {
    setBusy(true);
    setMsg('');
    try {
      if (on) {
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
        set({ nativeAlerts: true });
        setMsg(tr('מופעל. ההתראות מתעדכנות אוטומטית בכל פתיחה של האפליקציה, גם אם תחליפו עיר.', 'On. The alerts update automatically every time you open the app, even if you change city.'));
      } else {
        await cancelGroups(['friday']);
        set({ nativeAlerts: false });
        setMsg(tr('ההתראות כובו.', 'Alerts turned off.'));
      }
    } catch {
      setMsg(tr('לא הצלחנו לעדכן את ההתראות. נסו שוב.', "Couldn't update the alerts. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={tr('התראה בכל יום שישי', 'Every Friday alert')} onClose={onClose}>
      <Toggle id="native-alerts" label={tr('התראה בכל יום שישי', 'Every Friday alert')} checked={settings.nativeAlerts} disabled={busy} onChange={toggle} />
      <label className="field">
        <T>{tr('שעת ההתראה', 'Alert time')}</T>
        <input id="alert-time" type="time" value={settings.alertTime} onChange={(e) => e.target.value && set({ alertTime: e.target.value })} />
      </label>
      <Preview alerts={alerts} city={city} time={settings.alertTime} />
      {msg && (
        <p className="fine" role="status">
          {msg}
        </p>
      )}
    </Screen>
  );
}

function Preview({ alerts, city, time }: { alerts: ReturnType<typeof shabbatAlerts>; city: City; time: string }) {
  return (
    <V className="alert-preview" aria-label={tr('דוגמה להתראות הקרובות', 'Preview of upcoming alerts')}>
      {alerts.slice(0, 3).map((a) => {
        const t = alertText(a, city);
        return (
          <V className="notif" key={a.friday.getTime()}>
            <H className="notif-head" justify="between" gap={2}>
              <T className="notif-app">
                <Icon name="candle" size={14} /> {APP_NAME}
              </T>
              <T>
                {tr('יום ', '')}
                {WEEKDAYS[5]}, {gregDateStr(a.friday, false)} · {time}
              </T>
            </H>
            <V className="notif-body">{t.summary.replace(/^🕯️\s*/, '')}</V>
          </V>
        );
      })}
      {alerts.length === 0 && <p className="empty">{tr('לא נמצאו זמני שבת לטווח הזה.', 'No Shabbat times found for this range.')}</p>}
    </V>
  );
}

/** Website / PWA: add the alerts to the phone's calendar with an .ics file */
function WebNotify({ city, settings, onChange, onClose }: Props) {
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);
  const alerts = useMemo(
    () => shabbatAlerts(today(), settings.alertWeeks, city, settings),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [city, settings.alertWeeks, settings.candleMins, settings.havdalah, settings.useElevation],
  );
  const set = (p: Partial<Settings>) => onChange({ ...settings, ...p });

  const makeFile = () => {
    const ics = buildShabbatIcs(alerts, city, settings.alertTime);
    return new File([ics], 'shabbat-times.ics', { type: 'text/calendar' });
  };

  const addToCalendar = () => {
    try {
      const file = makeFile();
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      // iOS opens a calendar file straight into "Add all events"; elsewhere it downloads
      if (isIOS) a.target = '_blank';
      else a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setDone(true);
      track('shabbat_shared', { how: 'file' });
      setMsg(tr(`נוצר קובץ עם ${alerts.length} התראות שבת.`, `Created a file with ${alerts.length} Shabbat ${alerts.length === 1 ? 'alert' : 'alerts'}.`));
    } catch {
      setMsg(tr('לא הצלחנו ליצור את הקובץ במכשיר הזה. נסו "שיתוף הקובץ".', 'Couldn\'t create the file on this device. Try "Share file".'));
    }
  };

  const canShare = typeof navigator !== 'undefined' && !!navigator.canShare && (() => {
    try {
      return navigator.canShare({ files: [new File(['x'], 'a.ics', { type: 'text/calendar' })] });
    } catch {
      return false;
    }
  })();

  const share = async () => {
    try {
      await navigator.share({ files: [makeFile()], title: tr(`זמני שבת — ${APP_NAME}`, `Shabbat times — ${APP_NAME}`) });
      setDone(true);
      track('shabbat_shared', { how: 'share' });
      setMsg(tr('שותף. בחרו באפליקציית היומן כדי להוסיף את ההתראות.', 'Shared. Choose your calendar app to add the alerts.'));
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') setMsg(tr('השיתוף לא הצליח במכשיר הזה. נסו "הוספה ליומן".', 'Sharing didn\'t work on this device. Try "Add to calendar".'));
    }
  };

  const preview = alerts.slice(0, 3);

  return (
    <Screen title={tr('התראה בכל יום שישי', 'Every Friday alert')} onClose={onClose}>

      <V className="two">
        <label className="field col">
          <T>{tr('שעת ההתראה ביום שישי', 'Friday alert time')}</T>
          <input id="alert-time" type="time" value={settings.alertTime} onChange={(e) => e.target.value && set({ alertTime: e.target.value })} />
        </label>
        <label className="field col">
          <T>{tr('לכמה זמן קדימה', 'How far ahead')}</T>
          <select id="alert-weeks" value={settings.alertWeeks} onChange={(e) => set({ alertWeeks: +e.target.value })}>
            <option value={13}>{tr('3 חודשים', '3 months')}</option>
            <option value={26}>{tr('חצי שנה', '6 months')}</option>
            <option value={52}>{tr('שנה', '1 year')}</option>
            <option value={104}>{tr('שנתיים', '2 years')}</option>
          </select>
        </label>
      </V>

      <V className="alert-preview" aria-label={tr('דוגמה להתראות הקרובות', 'Preview of upcoming alerts')}>
        {preview.map((a) => {
          const t = alertText(a, city);
          return (
            <V className="notif" key={a.friday.getTime()}>
              <H className="notif-head" justify="between" gap={2}>
                <T className="notif-app">
                  <Icon name="candle" size={14} /> {tr('יומן', 'Calendar')}
                </T>
                <T>
                  {tr('יום ', '')}
                  {WEEKDAYS[5]}, {gregDateStr(a.friday, false)} · {settings.alertTime}
                </T>
              </H>
              <V className="notif-body">{t.summary.replace(/^🕯️\s*/, '')}</V>
            </V>
          );
        })}
        {alerts.length === 0 && <p className="empty">{tr('לא נמצאו זמני שבת לטווח הזה.', 'No Shabbat times found for this range.')}</p>}
      </V>

      <V className="row-btns">
        <Button variant="primary" icon={<Icon name="today" size={18} />} label={tr(`הוספה ליומן (${alerts.length} שבתות)`, `Add to calendar (${alerts.length} ${alerts.length === 1 ? 'week' : 'weeks'})`)} onClick={addToCalendar} isDisabled={!alerts.length} />
        {canShare && (
          <Button icon={<Icon name="share" size={18} />} label={tr('שיתוף הקובץ', 'Share file')} onClick={share} isDisabled={!alerts.length} />
        )}
      </V>
      {__SINGLE__ && (
        <p className="fine" role="note">
          {tr(
            'בתצוגה המקדימה הזאת הדפדפן חוסם הורדת קבצים. הכפתור יעבוד באפליקציה המותקנת (אחרי הפרסום ב־GitHub Pages).',
            'This preview blocks file downloads. The button works in the installed app (after publishing to GitHub Pages).',
          )}
        </p>
      )}
      {msg && (
        <p className="fine" role="status">
          {msg}
        </p>
      )}

      <details className="howto" open={done}>
        {isHe() ? (
          <>
            <summary>איך זה עובד בטלפון שלי?</summary>
            {isIOS || !isAndroid ? (
              <ol>
                <li>
                  <b>אייפון:</b> אחרי הלחיצה ייפתח חלון עם רשימת האירועים. לוחצים "הוסף הכל" ובוחרים יומן.
                </li>
                <li>
                  ההתראה מופיעה בשעה שבחרתם. אם היא לא מגיעה, בדקו ב"הגדרות ← יומן ← עדכונים" שההתראות של היומן מופעלות.
                </li>
              </ol>
            ) : null}
            {isAndroid || !isIOS ? (
              <ol>
                <li>
                  <b>אנדרואיד:</b> פותחים את הקובץ שירד (shabbat-times.ics) באפליקציית היומן, או משתפים אותו ישירות אליה. יומן Samsung
                  ורוב היומנים מייבאים אותו מיד.
                </li>
                <li>
                  ב־Google Calendar, אם הקובץ לא נפתח: calendar.google.com במחשב ← הגדרות ← ייבוא. גוגל מצמיד להתראה את התזכורת
                  הרגילה של היומן שלכם.
                </li>
              </ol>
            ) : null}
          </>
        ) : (
          <>
            <summary>How does it work on my phone?</summary>
            {isIOS || !isAndroid ? (
              <ol>
                <li>
                  <b>iPhone:</b> after you tap, a window opens with the list of events. Tap &quot;Add All&quot; and choose a calendar.
                </li>
                <li>
                  The alert shows up at the time you chose. If it doesn&apos;t, check in Settings → Calendar that calendar alerts are on.
                </li>
              </ol>
            ) : null}
            {isAndroid || !isIOS ? (
              <ol>
                <li>
                  <b>Android:</b> open the downloaded file (shabbat-times.ics) in your calendar app, or share it straight to it. Samsung
                  Calendar and most calendars import it right away.
                </li>
                <li>
                  In Google Calendar, if the file doesn&apos;t open: calendar.google.com on a computer → Settings → Import. Google adds your
                  calendar&apos;s usual reminder to the alert.
                </li>
              </ol>
            ) : null}
          </>
        )}
      </details>
    </Screen>
  );
}
