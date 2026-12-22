/**
 * The day's sun beside its zmanim: each time sits where the sun stands at that moment, out from the horizon by day
 * (gold) and back behind it by night (blue). One dot per row; the rows' places are measured, so any text size fits.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { isHe } from '../lib/i18n';

const W = 100;
/** where the horizon runs, and how far a degree goes */
const H0 = 42;
const xOf = (alt: number) => H0 + (alt > 0 ? alt * 0.62 : Math.max(-34, alt * 0.75));

export function SunCurve({ alts, at }: { alts: number[]; at?: { row: number; alt: number } }) {
  const ref = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState<{ h: number; ys: number[] }>({ h: 0, ys: [] });
  useLayoutEffect(() => {
    const host = ref.current!.parentElement!;
    const read = () => {
      const top = host.getBoundingClientRect().top;
      const ys = [...host.querySelectorAll('.z-row')].map((r) => {
        const b = r.getBoundingClientRect();
        return Math.round(b.top - top + b.height / 2);
      });
      const h = host.clientHeight;
      setBox((p) => (p.h === h && p.ys.join() === ys.join() ? p : { h, ys }));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(host);
    return () => ro.disconnect();
  }, [alts.length]);
  const flip = isHe() ? undefined : `translate(${W} 0) scale(-1 1)`;
  const pts = box.ys.map((y, i) => [xOf(alts[i] ?? 0), y] as const);
  let d = '';
  if (pts.length > 1) {
    const ends = [[xOf(-40), 0], ...pts, [xOf(-40), box.h]] as const;
    d = `M${ends[0][0]} ${ends[0][1]}`;
    for (let i = 1; i < ends.length; i++) {
      const [x0, y0] = ends[i - 1];
      const [x1, y1] = ends[i];
      const m = (y0 + y1) / 2;
      d += `C${x0} ${m} ${x1} ${m} ${x1} ${y1}`;
    }
  }
  const y = at && box.ys.length ? (at.row >= box.ys.length ? box.h - 8 : at.row > 0 ? (box.ys[at.row - 1] + box.ys[at.row]) / 2 : box.ys[0] - 24) : null;
  return (
    <svg ref={ref} className="z-curve" viewBox={`0 0 ${W} ${box.h || 1}`} aria-hidden="true">
      <g transform={flip}>
        <clipPath id="zc-day">
          <rect x={H0} width={W} height={box.h} />
        </clipPath>
        <clipPath id="zc-night">
          <rect x={-W} width={W + H0} height={box.h} />
        </clipPath>
        {d && <path d={`${d}L${H0} ${box.h}L${H0} 0Z`} className="zc-day" clipPath="url(#zc-day)" />}
        {d && <path d={`${d}L${H0} ${box.h}L${H0} 0Z`} className="zc-night" clipPath="url(#zc-night)" />}
        <path d={`M${H0} 0V${box.h}`} className="zc-horizon" />
        {d && <path d={d} className="zc-line" />}
        {pts.map(([x, py], i) => (
          <circle key={i} cx={x} cy={py} r="5" className={(alts[i] ?? 0) > -0.9 ? 'zc-dot day' : 'zc-dot'} />
        ))}
        {y !== null && <circle cx={xOf(at!.alt)} cy={y} r="8" className="zc-now" />}
      </g>
    </svg>
  );
}
