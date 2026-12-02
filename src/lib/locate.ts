/**
 * The device's location as a place for the zmanim: one function for the location screen, the first-open
 * card on היום, and the quiet refresh on resume (a GPS location follows the user when they travel).
 */
import { cityLabel, findCity, nearestCity, type City } from './cities';
import { loadPlaces, nearestPlace, type PlaceDB } from './places';
import { isNative, nativePosition } from './native';
import { tr } from './i18n';

/** A place for a position: named after the city it is in, or the nearest place in the worldwide list */
export async function cityFromPosition(lat: number, lon: number, altitude: number | null | undefined, db?: PlaceDB | null): Promise<City> {
  const near = nearestCity(lat, lon);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || near.city.tz;
  const il = tz === 'Asia/Jerusalem';
  // the name of the place found: a Hebrew-named city when inside it, otherwise the closest place
  // in the worldwide list (every locality in Israel is there), otherwise "near" the closest city.
  // The name is kept in the interface language of the moment it was found.
  const d = db ?? (await loadPlaces().catch(() => null));
  const p = d && nearestPlace(d, lat, lon);
  const known = p?.place.cityId ? findCity(p.place.cityId) : undefined;
  const pName = p ? (known && cityLabel(known)) || p.place.name : '';
  const name =
    near.km < 5 || (near.km < 10 && !(p && p.km < near.km))
      ? cityLabel(near.city)
      : p && p.km < 10
        ? pName
        : p && p.km < 30
          ? tr(`ליד ${pName}`, `Near ${pName}`)
          : tr(`ליד ${near.city.name}`, `Near ${cityLabel(near.city)}`);
  return {
    id: 'gps',
    name,
    lat: +lat.toFixed(5),
    lon: +lon.toFixed(5),
    tz,
    elev: altitude && altitude > 0 ? Math.round(altitude) : near.km < 15 ? near.city.elev : 0,
    candle: near.km < 15 ? near.city.candle : il ? 20 : 18,
    il,
  };
}

export type LocateError = 'denied' | 'unsupported' | 'failed';

/** Ask for the location (the system asks for permission the first time) and make it a place */
export async function locateDevice(db?: PlaceDB | null): Promise<City> {
  let c: { latitude: number; longitude: number; altitude?: number | null };
  if (isNative()) {
    c = await nativePosition().catch((e: Error) => {
      throw new Error(e?.message === 'denied' ? 'denied' : 'failed');
    });
  } else {
    if (!('geolocation' in navigator)) throw new Error('unsupported');
    c = await new Promise((ok, fail) =>
      navigator.geolocation.getCurrentPosition(
        (pos) => ok(pos.coords),
        (err) => fail(new Error(err.code === err.PERMISSION_DENIED ? 'denied' : 'failed')),
        { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
      ),
    );
  }
  return cityFromPosition(c.latitude, c.longitude, c.altitude, db);
}

/** The message for a failed locate */
export function locateMessage(e: unknown) {
  const code = (e as Error)?.message as LocateError;
  if (code === 'unsupported') return tr('המכשיר לא תומך באיתור מיקום. חפשו עיר ברשימה.', "This device can't find its location. Search for a city.");
  if (code === 'denied') return tr('לא התקבלה הרשאה למיקום. אפשר לאשר מיקום בהגדרות, או לחפש עיר.', 'No location permission. Allow location in Settings, or search for a city.');
  return tr('לא הצלחנו לאתר את המיקום. נסו שוב, או חפשו עיר.', "Couldn't find your location. Try again, or search for a city.");
}

/** Has the user already allowed the location? (never asks) */
export async function locationAllowed(): Promise<boolean> {
  try {
    if (isNative()) {
      const { Geolocation } = await import('@capacitor/geolocation');
      const p = await Geolocation.checkPermissions();
      return p.location === 'granted' || p.coarseLocation === 'granted';
    }
    if (!navigator.permissions) return false;
    const s = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
    return s.state === 'granted';
  } catch {
    return false;
  }
}

/** Distance in km between two places (haversine) */
export function kmBetween(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
