/**
 * The Omer introduction: opened by the notification before Pesach (and from the card's settings).
 * The 49 days as one field, when the count begins (real nightfall for the place), the evening
 * reminder, the nusach, and the home-screen widget: a live preview of it, and on Android a button
 * that asks the launcher to add it.
 */
import { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { WEEKDAYS, gregDateStr, timeFmt } from '../../lib/cal';
import { tr } from '../../lib/i18n';
import { canPinOmerWidget, isNative, notificationPermission, pinOmerWidget } from '../../lib/native';
import { dayNumber, firstEve, omerCells, omerNow, omerPrefs, type OmerPrefs } from '../../lib/seasons/omer';
import { omerWidgetModel, widgetOmer, type WidgetData } from '../../lib/widget';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Screen } from '../Screen';
import { T, Toggle, V } from '../ui';
import { useOmerState } from './OmerCard';
import { OmerField } from './OmerField';
import { NusachPicker } from './OmerSheets';
import { OmerWidgetMock } from './OmerWidgetMock';
import type { SeasonScreenProps } from './index';
import './omer.css';

/** the platform; under `npm run dev`, ?platform=android|ios shows the other platforms' version (previews) */
function platform() {
  const p = import.meta.env.DEV ? new URLSearchParams(location.search).get('platform') : null;
  return p ?? Capacitor.getPlatform();
}

export default function OmerIntro({ now, city, settings, onSettings, onClose }: SeasonScreenProps) {
  const prefs = omerPrefs(settings.seasons?.omer);
  const set = (p: Partial<OmerPrefs>) => onSettings({ ...settings, seasons: { ...(settings.seasons ?? {}), omer: { ...prefs, ...p } } });
  const [st] = useOmerState();
  const fmt = useMemo(() => timeFmt(city.tz), [city.tz]);
  const minute = Math.floor(now.getTime() / 60000);
  const m = useMemo(() => omerNow(now, city, settings), [minute, city]); // eslint-disable-line react-hooks/exhaustive-deps
  const om = useMemo(() => widgetOmer(now, city, settings, st), [minute, city, st]); // eslint-disable-line react-hooks/exhaustive-deps
  const wm = omerWidgetModel({ om, tz: city.tz } as WidgetData, now);
  // the widget follows the app's colour scheme, as the real one does
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);

  // the season shown: this year's while it runs (or until two weeks after it), otherwise the next one
  const inSeason = m.n >= 1 && m.n <= 49 && om.y === m.year;
  const year = om.y;
  const eve = firstEve(year);
  const startAt = new Date(om.t[0]);
  const cells = inSeason ? omerCells(st, m.year, m.n, city.il) : omerCells(st, year, 0, city.il).map((c, i) => (i === 0 ? 'due' : c));

  const plat = platform();
  const [canPin, setCanPin] = useState(import.meta.env.DEV && plat === 'android');
  const [pinned, setPinned] = useState<null | boolean>(null);
  useEffect(() => {
    canPinOmerWidget().then((v) => v && setCanPin(true));
  }, []);
  const native = isNative() || (import.meta.env.DEV && plat !== 'web');

  const when = inSeason
    ? { label: tr('היום בעומר', 'Day of the Omer'), value: dayNumber(m.n), timeLabel: tr('הספירה הבאה', 'Next count'), time: fmt.format(m.next) }
    : {
        label: tr('ליל שני של פסח', 'Second night of Pesach'),
        value: tr(`יום ${WEEKDAYS[eve.getDay()]}, ${gregDateStr(eve, false)}`, `${WEEKDAYS[eve.getDay()]}, ${gregDateStr(eve, false)}`),
        timeLabel: tr('צאת הכוכבים', 'Nightfall'),
        time: fmt.format(startAt),
      };

  return (
    <Screen title={tr('ספירת העומר', 'Sefirat HaOmer')} onClose={onClose}>
      <V className="oi">
        <V className="oi-hero">
          <OmerField cells={cells} current={inSeason ? m.n : 1} week={inSeason ? Math.floor((m.n - 1) / 7) + 1 : 0} year={year} size="large" />
          <Heading level={3} className="oi-title">{tr('49 ימים עד שבועות', '49 days to Shavuot')}</Heading>
          <p className="oi-lead">
            {tr('מליל שני של פסח, בכל ערב בצאת הכוכבים, סופרים עוד יום', 'From the second night of Pesach, each evening at nightfall, one more day is counted')}
          </p>
        </V>

        <V className="plain oi-facts">
          <V className="oi-when">
            <T>
              <small>{when.label}</small>
              <b>{when.value}</b>
            </T>
            <T className="oi-time">
              <small>{when.timeLabel}</small>
              <b>{when.time}</b>
            </T>
          </V>
          {native && (
            <Toggle
              id="oi-remind"
              label={tr('תזכורת בכל ערב', 'A reminder every evening')}
              checked={prefs.remind}
              onChange={(on) => {
                set({ remind: on });
                if (on && isNative()) notificationPermission(true).catch(() => {});
              }}
            />
          )}
          <V className="oi-nusach">
            <T>{tr('נוסח', 'Nusach')}</T>
            <NusachPicker value={prefs.nusach} onChange={(nusach) => set({ nusach })} />
          </V>
        </V>

        {plat !== 'ios' && wm && (
          <V as="section" className="oi-widget" aria-label={tr('ווידג׳ט למסך הבית', 'Home-screen widget')}>
            <Heading level={3} className="group-label">{tr('על מסך הבית', 'On your home screen')}</Heading>
            <V className="oi-plate">
              <OmerWidgetMock m={wm} size="m" theme={dark ? 'dark' : 'light'} />
            </V>
            {plat === 'android' ? (
              canPin ? (
                <>
                  <Button variant="primary" size="lg" label={tr('הוספה למסך הבית', 'Add to home screen')} onClick={() =>
                      pinOmerWidget().then((ok) => {
                        setPinned(ok);
                      })
                    } />
                  {pinned !== null && (
                    <p className="fine oi-note">
                      {pinned ? tr('אשרו במסך הבית שנפתח', 'Confirm on the home screen') : tr('המסך הזה לא מאפשר הוספה מהאפליקציה. לחיצה ארוכה על מסך הבית ← ווידג׳טים ← לוח עברי לועזי', "This launcher can't add it from the app. Long-press the home screen → Widgets → Luach")}
                    </p>
                  )}
                </>
              ) : (
                <p className="fine oi-note">{tr('לחיצה ארוכה על מקום ריק במסך הבית ← ווידג׳טים ← לוח עברי לועזי ← ספירת העומר', 'Long-press the home screen → Widgets → Luach → Sefirat HaOmer')}</p>
              )
            ) : (
              <p className="fine oi-note">{tr('הווידג׳ט נמצא באפליקציה לאנדרואיד', 'The widget comes with the Android app')}</p>
            )}
          </V>
        )}
      </V>
    </Screen>
  );
}
