/** The day's sun, from midnight to midnight: its real height over this place, the horizon, and where it is now */
import { useMemo } from 'react';
import { dateKey, roundTo, type zmanim } from '../lib/cal';
import type { City } from '../lib/cities';
import { isHe, tr } from '../lib/i18n';
import { sunAltitude } from '../lib/moon';
import { H, T, V } from './ui';

const TOP = 90;

export function SunBand({ selected, now, city, z, fmt, live }: { selected: Date; now: Date; city: City; z: ReturnType<typeof zmanim>; fmt: Intl.DateTimeFormat; live: boolean }) {
  // the band is centred on the sun's highest point, so it also reads right for a place in another time zone
  const { from, pts } = useMemo(() => {
    const from = (z.sunrise.getTime() + z.sunset.getTime()) / 2 - 12 * 3600000;
    return { from, pts: Array.from({ length: 73 }, (_, i) => [(i / 72) * 100, sunAltitude(from + (i / 72) * 86400000, city)] as const) };
  }, [dateKey(selected), city.lat, city.lon]); // eslint-disable-line react-hooks/exhaustive-deps
  const x = (t: number) => Math.max(0, Math.min(100, ((t - from) / 86400000) * 100));
  const px = (v: number) => (isHe() ? 100 - v : v);
  const line = pts.map(([a, b]) => `${px(a).toFixed(2)} ${(-b).toFixed(2)}`).join('L');
  const at = x(now.getTime());
  const alt = sunAltitude(now.getTime(), city);
  const max = Math.max(...pts.map((p) => p[1])) + 6;
  const min = Math.min(...pts.map((p) => p[1]), -20);
  const tall = max - min;
  return (
    <V className="sunband" role="group" aria-label={tr('השמש היום', 'The sun today')}>
      <V className="sb-sky" style={{ aspectRatio: `${TOP * 3.4} / ${tall}` }}>
        <svg viewBox={`0 ${-max} 100 ${tall}`} preserveAspectRatio="none" aria-hidden="true">
          <clipPath id="sb-day">
            <rect x="0" y={-max} width="100" height={max} />
          </clipPath>
          <path d={`M${px(0)} 0L${line}L${px(100)} 0Z`} className="sb-fill" clipPath="url(#sb-day)" />
          <path d={`M${line}`} className="sb-line" vectorEffect="non-scaling-stroke" />
          <path d="M0 0H100" className="sb-horizon" vectorEffect="non-scaling-stroke" />
        </svg>
        {live && <i className={`sb-sun ${alt > -0.8 ? 'up' : ''}`} style={{ insetInlineStart: `${at}%`, top: `${((max - alt) / tall) * 100}%` }} />}
      </V>
      <H className="sb-ends">
        <T style={{ insetInlineStart: `${x(z.sunrise.getTime())}%` }}>
          <small>{tr('זריחה', 'Sunrise')}</small>
          <b>{fmt.format(roundTo(z.sunrise, 'round'))}</b>
        </T>
        <T style={{ insetInlineStart: `${x(z.sunset.getTime())}%` }}>
          <small>{tr('שקיעה', 'Sunset')}</small>
          <b>{fmt.format(roundTo(z.sunset, 'floor'))}</b>
        </T>
      </H>
    </V>
  );
}
