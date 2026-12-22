import { useRef, useState } from 'react';
import type { City } from '../lib/cities';
import type { MyEvent, Settings } from '../lib/store';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { BrandMark, Icon } from './Icon';
import { LinkRow, Seg, T, Toggle, V } from './ui';
import { APP_NAME } from '../lib/brand';
import { isNative, shareTextFile } from '../lib/native';
import { isHe, plural, tr } from '../lib/i18n';
import { calendarAvailable } from '../lib/phonecal';
import { CalendarSync } from './CalendarSync';
import { telemetryActive, track } from '../lib/telemetry';

const PRIVACY_URL = 'https://pini236.github.io/hebrew-calendar/privacy.html';

interface Props {
  settings: Settings;
  city: City;
  myEvents: MyEvent[];
  /** a new settings object, or a change to the latest one */
  onChange: (s: Settings | ((cur: Settings) => Settings)) => void;
  onImport: (list: MyEvent[]) => void;
  onNotify: () => void;
  onAlerts: () => void;
  onLocation: () => void;
}

export function SettingsTab({ settings, city, myEvents, onChange, onImport, onNotify, onAlerts, onLocation }: Props) {
  const [ioMsg, setIoMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<Settings>) => onChange({ ...settings, ...p });
  const nEvents = (n: number) => `${n} ${plural(n, 'event', 'events')}`;

  const exportEvents = async () => {
    const data = JSON.stringify({ app: 'luach', version: 1, events: myEvents }, null, 2);
    if (isNative()) {
      try {
        await shareTextFile('luach-ivri-backup.json', data, tr('גיבוי האירועים שלי', 'My events backup'));
        track('backup_export');
        setIoMsg(tr(`נשמרו ${myEvents.length} אירועים. שמרו את הקובץ בדרייב, במייל או בוואטסאפ.`, `Saved ${nEvents(myEvents.length)}. Keep the file in Drive, email or WhatsApp.`));
      } catch {
        setIoMsg(tr('הייצוא בוטל.', 'Export canceled.'));
      }
      return;
    }
    try {
      const blob = new Blob([data], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'luach-events.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setIoMsg(tr(`יוצאו ${myEvents.length} אירועים לקובץ.`, `Exported ${nEvents(myEvents.length)} to a file.`));
    } catch {
      setIoMsg(tr('הייצוא נכשל.', 'Export failed.'));
    }
  };

  const importEvents = async (f: File) => {
    try {
      const j = JSON.parse(await f.text());
      const evs: MyEvent[] = Array.isArray(j) ? j : j.events;
      if (!Array.isArray(evs)) throw new Error();
      const ok = evs.filter((e) => e && typeof e.title === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date));
      onImport(ok);
      track('backup_import');
      setIoMsg(tr(`יובאו ${ok.length} אירועים.`, `Imported ${nEvents(ok.length)}.`));
    } catch {
      setIoMsg(tr('הקובץ לא נקרא. בחרו קובץ גיבוי שנוצר בייצוא מהאפליקציה.', "Couldn't read the file. Choose a backup file exported from the app."));
    }
  };

  return (
    <V className="tab settings-tab">
      <Heading level={1} className="tab-title">
        {tr('הגדרות', 'Settings')}
      </Heading>

      <V className="settings-cols">
        <V>
          <V as="section" className="set-group" aria-labelledby="sg-place">
            <Heading level={3} className="group-label" id="sg-place">
              {tr('מיקום', 'Location')}
            </Heading>
            <V className="card-list">
              <LinkRow icon={city.id === 'gps' ? 'locate' : 'pin'} label={city.name} onClick={onLocation} />
            </V>
          </V>

          <V as="section" className="set-group" aria-labelledby="sg-alerts">
            <Heading level={3} className="group-label" id="sg-alerts">
              {tr('התראות', 'Alerts')}
            </Heading>
            <V className="card-list">
              <LinkRow icon="bell" label={tr('התראות', 'Alerts')} onClick={onAlerts} />
              <LinkRow icon="candle" label={tr('התראה בכל יום שישי', 'Every Friday alert')} onClick={onNotify} />
            </V>
          </V>

          {calendarAvailable() && <CalendarSync settings={settings} onUpdate={onChange} />}

          <V as="section" className="set-group" aria-labelledby="sg-shabbat">
            <Heading level={3} className="group-label" id="sg-shabbat">
              {tr('שבת וחג', 'Shabbat & holidays')}
            </Heading>
            <V className="card-list form-list">
              <label className="field">
                <T>{tr('הדלקת נרות', 'Candle lighting')}</T>
                <select id="set-candle" value={settings.candleMins ?? ''} onChange={(e) => set({ candleMins: e.target.value === '' ? null : +e.target.value })}>
                  <option value="">{tr(`מנהג העיר (${city.candle} דק׳)`, `Local (${city.candle} min)`)}</option>
                  {[15, 18, 20, 22, 24, 30, 40].map((m) => (
                    <option key={m} value={m}>
                      {tr(`${m} דק׳ לפני השקיעה`, `${m} min before sunset`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <T>{tr('צאת שבת', 'End of Shabbat')}</T>
                <select id="set-havdalah" value={settings.havdalah} onChange={(e) => set({ havdalah: e.target.value as Settings['havdalah'] })}>
                  <option value="deg8.5">{tr('צאת הכוכבים (8.5°)', 'Nightfall (8.5°)')}</option>
                  <option value="min42">{tr('42 דקות אחרי השקיעה', '42 min after sunset')}</option>
                  <option value="min50">{tr('50 דקות אחרי השקיעה', '50 min after sunset')}</option>
                  <option value="min72">{tr('רבנו תם (72 דקות)', 'Rabbeinu Tam (72 min)')}</option>
                </select>
              </label>
            </V>
          </V>

          <V as="section" className="set-group" aria-labelledby="sg-cal">
            <Heading level={3} className="group-label" id="sg-cal">
              {tr('לוח וזמנים', 'Calendar & zmanim')}
            </Heading>
            <V className="card-list form-list">
              <Toggle
                id="set-elev"
                label={tr('זריחה ושקיעה לפי גובה המקום', 'Sunrise and sunset by elevation')}
                checked={settings.useElevation} onChange={(v) => set({ useElevation: v })} />
              <Toggle
                id="set-learn"
                label={tr('לימוד יומי', 'Daily learning')}
                checked={settings.showLearning} onChange={(v) => set({ showLearning: v })} />
              <Toggle id="set-modern" label={tr('ימי זיכרון ומועדים ממלכתיים', 'Israeli national days')} checked={settings.showModern} onChange={(v) => set({ showModern: v })} />
              <Toggle
                id="set-hillulot"
                label={tr('ימי הילולא', 'Yahrzeits of tzaddikim')}
                sub={tr('של צדיקים וגדולי ישראל, ביום שבו הם חלים', 'Of tzaddikim and great rabbis, on the day')}
                checked={settings.hillulot} onChange={(v) => set({ hillulot: v })} />
              {settings.hillulot && (
                <V className="field stack">
                  <T>{tr('של אילו עדות', 'Which communities')}</T>
                <Seg label={tr('של אילו עדות', 'Which communities')} value={settings.hillulotFilter} onChange={(k) => set({ hillulotFilter: k })} options={[['all', tr('כל העדות', 'All')],
                        ['sephardi', tr('ספרדים', 'Sephardi')],
                        ['ashkenazi', tr('אשכנזים', 'Ashkenazi')],
                        ['chassidut', tr('חסידות', 'Chassidic')],]} />
                </V>
              )}
            </V>
          </V>
        </V>

        <V>
          <V as="section" className="set-group" aria-labelledby="sg-look">
            <Heading level={3} className="group-label" id="sg-look">
              {tr('תצוגה וקריאות', 'Display & readability')}
            </Heading>
            <V className="card-list form-list">
              <V className="field stack">
                <T>{tr('גודל טקסט', 'Text size')}</T>
                <Seg label={tr('גודל טקסט', 'Text size')} value={settings.textSize} onChange={(k) => set({ textSize: k })} options={[['normal', tr('רגיל', 'Normal')],
                      ['large', tr('גדול', 'Large')],
                      ['xlarge', tr('גדול מאוד', 'Extra large')],]} />
              </V>
              <V className="field stack">
                <T>{tr('ערכת צבעים', 'Color scheme')}</T>
                <Seg label={tr('ערכת צבעים', 'Color scheme')} value={settings.theme} onChange={(k) => set({ theme: k })} options={[['light', tr('בהירה', 'Light')],
                      ['dark', tr('כהה', 'Dark')],
                      ['auto', tr('כמו הטלפון', 'Like phone')],]} />
              </V>
              <V className="field stack">
                <T>{tr('שפה', 'Language')}</T>
                <Seg label={tr('שפה', 'Language')} value={settings.lang} onChange={(k) => set({ lang: k })} options={[['he', 'עברית'],
                      ['en', 'English'],
                      ['auto', tr('לפי הטלפון', 'Phone language')],]} />
              </V>
              <Toggle
                id="set-contrast"
                label={tr('ניגודיות גבוהה', 'High contrast')}
                checked={settings.highContrast} onChange={(v) => set({ highContrast: v })} />
            </V>
          </V>

          <V as="section" className="set-group" aria-labelledby="sg-backup" id="backup">
            <Heading level={3} className="group-label" id="sg-backup">
              {tr('גיבוי', 'Backup')}
            </Heading>
            <V className="card-list form-list">
              <V className="row-btns">
                <Button icon={<Icon name="download" size={18} />} label={`${tr('ייצוא', 'Export')} (${myEvents.length})`} onClick={exportEvents} />
                <Button icon={<Icon name="upload" size={18} />} label={tr('ייבוא מקובץ', 'Import file')} onClick={() => fileRef.current?.click()} />
                <input
                  ref={fileRef}
                  id="import-file"
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) importEvents(f);
                    e.target.value = '';
                  }}
                />
              </V>
              {ioMsg && (
                <p className="fine" role="status">
                  {ioMsg}
                </p>
              )}
            </V>
          </V>

          {telemetryActive() && (
            <V as="section" className="set-group" aria-labelledby="sg-privacy">
              <Heading level={3} className="group-label" id="sg-privacy">
              {tr('פרטיות', 'Privacy')}
            </Heading>
              <V className="card-list form-list">
                <Toggle
                  id="set-analytics"
                  label={tr('שיתוף נתוני שימוש אנונימיים', 'Share anonymous usage data')}
                  sub={tr('כמה משתמשים ובאילו אפשרויות, בלי שמות, בלי מיקום ובלי תוכן האירועים', 'How many people use which options. No names, no location, no event details')}
                  checked={settings.analytics}
                  onChange={(v) => set({ analytics: v })}
                />
                <a className="privacy-link" href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">
                  {tr('מדיניות הפרטיות', 'Privacy policy')}
                  <Icon name="next" size={16} />
                </a>
              </V>
            </V>
          )}

          <V className="about">
            <BrandMark size={40} />
            <V>
              <b>{APP_NAME}</b>
              <p className="fine keys">
                {isHe() ? (
                  <>
                    מקלדת: <kbd>←</kbd> <kbd>→</kbd> ימים · <kbd>PgUp</kbd> <kbd>PgDn</kbd> חודשים · <kbd>T</kbd> היום · <kbd>G</kbd> מעבר לתאריך · <kbd>1</kbd>–<kbd>5</kbd> לשוניות
                  </>
                ) : (
                  <>
                    Keyboard: <kbd>←</kbd> <kbd>→</kbd> days · <kbd>PgUp</kbd> <kbd>PgDn</kbd> months · <kbd>T</kbd> today · <kbd>G</kbd> go to date · <kbd>1</kbd>–<kbd>5</kbd> tabs
                  </>
                )}
              </p>
            </V>
          </V>
        </V>
      </V>
    </V>
  );
}
