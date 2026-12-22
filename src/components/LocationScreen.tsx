import { useEffect, useMemo, useState } from 'react';
import { CITIES, cityLabel, type City } from '../lib/cities';
import { loadPlaces, placeSub, placeToCity, searchPlaces, type PlaceDB } from '../lib/places';
import { locateDevice, locateMessage } from '../lib/locate';
import type { Settings } from '../lib/store';
import { Screen } from './Screen';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from './Icon';
import { H, SecHead, T, V } from './ui';
import { isHe, tr } from '../lib/i18n';
import { track } from '../lib/telemetry';

interface Props {
  settings: Settings;
  city: City;
  onChange: (s: Settings) => void;
  onClose: () => void;
}

/** Settings after choosing a place: built-in cities by id, others as a full City; remembered in "recent" */
export function choosePlace(settings: Settings, c: City): Settings {
  const recentPlaces = [c, ...settings.recentPlaces.filter((r) => r.id !== c.id)].slice(0, 5);
  const builtIn = CITIES.some((x) => x.id === c.id);
  return builtIn ? { ...settings, cityId: c.id, gps: null, place: null, recentPlaces, locAsked: true } : { ...settings, place: c, gps: null, recentPlaces, locAsked: true };
}

export function LocationScreen({ settings, city, onChange, onClose }: Props) {
  const [q, setQ] = useState('');
  const [db, setDb] = useState<PlaceDB | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [gpsMsg, setGpsMsg] = useState('');

  // the worldwide list is loaded only now, when this screen opens
  useEffect(() => {
    let live = true;
    loadPlaces()
      .then((d) => live && setDb(d))
      .catch(() => live && setLoadErr(true));
    return () => {
      live = false;
    };
  }, []);

  const hits = useMemo(() => searchPlaces(db, q), [db, q]);
  const pick = (c: City) => {
    track('location_set', { method: CITIES.some((x) => x.id === c.id) ? 'city' : 'search', from: 'location_screen' });
    onChange(choosePlace(settings, c));
    onClose();
  };

  const locate = () => {
    setGpsMsg(tr('מאתר מיקום…', 'Finding your location…'));
    locateDevice(db)
      .then((gps) => {
        track('location_set', { method: 'gps', from: 'location_screen' });
        onChange({ ...settings, gps, locAsked: true });
        setGpsMsg(''); // the card above now shows the place found
      })
      .catch((e) => setGpsMsg(locateMessage(e)));
  };

  const current = (c: City) => c.id === city.id && !settings.gps;
  const searching = q.trim().length > 0;

  return (
    <Screen title={tr('מיקום', 'Location')} onClose={onClose}>
      <H className="loc-now" align="center" gap={3}>
        <Icon name={settings.gps ? 'locate' : 'pin'} size={20} />
        <T className="pr-text">
          {settings.gps && <small className="loc-kicker">GPS</small>}
          <b>{city.name}</b>
          <small>
            <bdi dir="ltr">
              {city.lat.toFixed(3)}, {city.lon.toFixed(3)}
            </bdi>
            {city.elev ? tr(` · ${city.elev} מ׳`, ` · ${city.elev} m`) : ''}
          </small>
        </T>
        {settings.gps && (
          <Button variant="ghost" label={tr('ביטול', 'Cancel')} onClick={() => onChange({ ...settings, gps: null })} />
        )}
      </H>
      <V className="row-btns">
        <Button variant="primary" icon={<Icon name="locate" size={18} />} label={settings.gps ? tr('איתור מחדש לפי GPS', 'Locate again by GPS') : tr('איתור לפי GPS', 'Locate by GPS')} onClick={locate} />
      </V>
      {gpsMsg && (
        <p className="fine" role="status">
          {gpsMsg}
        </p>
      )}

      <label className="search">
        <Icon name="search" size={18} />
        <input
          id="place-search"
          type="search"
          autoComplete="off"
          placeholder={tr('חיפוש עיר או יישוב, בעברית או באנגלית', 'Search for a city or town')}
          aria-label={tr('חיפוש עיר', 'Search for a city')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>

      {searching ? (
        <ul className="place-list" aria-label={tr('תוצאות החיפוש', 'Search results')} aria-busy={!db && !loadErr}>
          {hits.map((h, i) => {
            const c = h.city ?? placeToCity(h.place!);
            // a listed city found by its English name: in Hebrew, also show the name searched for
            const he = isHe() && (h.city || (h.place?.cityId && c.name !== h.place.name));
            return (
              <li key={(h.place ? h.place.rank : c.id) + ':' + i}>
                <button className={current(c) ? 'on' : ''} onClick={() => pick(c)}>
                  <T className="pl-name">
                    {cityLabel(c)}
                    {he && h.place && <small> · {h.place.name}</small>}
                  </T>
                  <T className="pl-sub">{h.place ? placeSub(h.place) : c.il ? tr('ישראל', 'Israel') : tr('חו״ל', 'Outside Israel')}</T>
                </button>
              </li>
            );
          })}
          {hits.length === 0 && (
            <li className="empty">
              {loadErr
                ? tr('לא הצלחנו לטעון את מאגר המקומות. נסו שוב.', "Couldn't load the list of places. Try again.")
                : !db
                  ? tr('טוען את מאגר המקומות…', 'Loading the list of places…')
                  : tr('לא נמצא מקום בשם הזה. נסו באנגלית, למשל Paris, או "Springfield, Illinois".', 'No place by that name. Try e.g. Paris, or "Springfield, Illinois".')}
            </li>
          )}
        </ul>
      ) : (
        <>
          {settings.recentPlaces.length > 0 && (
            <V as="section" className="set-sec">
              <SecHead>{tr('אחרונים', 'Recent')}</SecHead>
              <V className="city-list">
                {settings.recentPlaces.map((c) => (
                  <button key={c.id} className={current(c) ? 'on' : ''} onClick={() => pick(c)}>
                    {cityLabel(c)}
                    </button>
                ))}
              </V>
            </V>
          )}
          <V as="section" className="set-sec">
            <SecHead>{tr('ערים נפוצות', 'Popular cities')}</SecHead>
            <V className="city-list">
              {CITIES.map((c) => (
                <button key={c.id} className={current(c) ? 'on' : ''} onClick={() => pick(c)}>
                  {cityLabel(c)}
                </button>
              ))}
            </V>
          </V>
        </>
      )}
    </Screen>
  );
}
