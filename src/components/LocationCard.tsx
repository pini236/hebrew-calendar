import { useState } from 'react';
import type { City } from '../lib/cities';
import type { Settings } from '../lib/store';
import { locateDevice, locateMessage } from '../lib/locate';
import { Icon } from './Icon';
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
    <section className="card loc-card" aria-label={tr('מיקום', 'Location')}>
      <div className="loc-card-head">
        <Icon name="pin" size={20} />
        <span>
          <b>{tr(`הזמנים מוצגים לפי ${city.name}`, `Times are shown for ${city.name}`)}</b>
          <small>{tr('זמני היום והשבת משתנים ממקום למקום', 'Zmanim and Shabbat times differ from place to place')}</small>
        </span>
      </div>
      <div className="loc-card-btns">
        <button className="primary" onClick={locate} disabled={busy}>
          <Icon name="locate" size={16} /> {busy ? tr('מאתר…', 'Locating…') : tr('לפי המיקום שלי', 'Use my location')}
        </button>
        <button className="ghost-btn" onClick={onLocation}>
          {tr('בחירת עיר', 'Choose a city')}
        </button>
      </div>
      {msg && (
        <p className="fine" role="status">
          {msg}
        </p>
      )}
      <button
        className="text-btn loc-card-keep"
        onClick={() => {
          track('location_set', { method: 'keep_default', from: 'first_card' });
          onSettings({ ...settings, locAsked: true });
        }}
      >
        {tr(`להשאיר ${city.name}`, `Keep ${city.name}`)}
      </button>
    </section>
  );
}
