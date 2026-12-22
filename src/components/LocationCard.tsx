import { useState } from 'react';
import type { City } from '../lib/cities';
import type { Settings } from '../lib/store';
import { locateDevice, locateMessage } from '../lib/locate';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from './Icon';
import { H, T, V } from './ui';
import { tr } from '../lib/i18n';
import { track } from '../lib/telemetry';

/**
 * On היום until the user answers it: the zmanim start out for Jerusalem, so the first thing offered is the
 * phone's own location (the system asks for permission on the tap), or another city. Shown while no place
 * was ever located or chosen; "Jerusalem is right" also answers it.
 */
export function LocationCard({ city, settings, onSettings, onLocation }: { city: City; settings: Settings; onSettings: (s: Settings) => void; onLocation: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (settings.gps || settings.place || settings.locAsked) return null;

  const locate = () => {
    setBusy(true);
    setMsg('');
    locateDevice()
      .then((gps) => {
        track('location_set', { method: 'gps', from: 'first_card' });
        onSettings({ ...settings, gps, locAsked: true });
      })
      .catch((e) => {
        setBusy(false);
        setMsg(locateMessage(e));
      });
  };

  return (
    <V as="section" className="loc-card" aria-label={tr('מיקום', 'Location')}>
      <T>
        <b>{tr(`הזמנים מוצגים לפי ${city.name}`, `Times are shown for ${city.name}`)}</b>
        <small>{tr('זמני היום והשבת משתנים ממקום למקום', 'Zmanim and Shabbat times differ from place to place')}</small>
      </T>
      <H gap={2} wrap="wrap">
        <Button variant="primary" icon={<Icon name="locate" size={18} />} label={busy ? tr('מאתר…', 'Locating…') : tr('לפי המיקום שלי', 'Use my location')} onClick={locate} isDisabled={busy} />
        <Button variant="secondary" label={tr('בחירת עיר', 'Choose a city')} onClick={onLocation} />
        <Button
          variant="ghost"
          label={tr(`להשאיר ${city.name}`, `Keep ${city.name}`)}
          onClick={() => {
            track('location_set', { method: 'keep_default', from: 'first_card' });
            onSettings({ ...settings, locAsked: true });
          }}
        />
      </H>
      {msg && (
        <p className="fine" role="status">
          {msg}
        </p>
      )}
    </V>
  );
}
