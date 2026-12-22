/**
 * The moon and the sun of a day, for the pictures only (the calendar and the zmanim come from Hebcal and KosherJava).
 * The phase and the sun's height come from SunCalc (after Meeus' Astronomical Algorithms).
 */
import * as SunCalc from 'suncalc';
import type { City } from './cities';

/** The moon's phase as an angle: 0 new, 90 first quarter, 180 full, 270 last quarter */
export function moonAngle(d: Date) {
  return SunCalc.getMoonIllumination(d).phase * 360;
}

/** South of the equator the moon is seen the other way up: the young moon is lit on its left */
export const moonFlipped = (city: Pick<City, 'lat'>) => city.lat < 0;

/** The lit part of a disc of radius 1 (north up, as seen from Israel: a young moon is lit on its right) */
export function litPath(angle: number) {
  const a = ((angle % 360) + 360) % 360;
  const wane = a > 180;
  const c = Math.cos(((wane ? 360 - a : a) * Math.PI) / 180);
  const limb = wane ? 0 : 1;
  const back = c > 0 === wane ? 1 : 0;
  return `M0-1A1 1 0 0 ${limb} 0 1A${Math.abs(c).toFixed(3)} 1 0 0 ${back} 0-1Z`;
}

/** The sun's height above the horizon in degrees */
export const sunAltitude = (at: number, city: Pick<City, 'lat' | 'lon'>) => SunCalc.getPosition(new Date(at), city.lat, city.lon).altitude;
