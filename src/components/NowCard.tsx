/** What matters now: the next zman, Shabbat, a fast or the chametz deadlines, with its countdown */
import { Heading } from '@astryxdesign/core/Heading';
import { tr } from '../lib/i18n';
import { countdown, inTime } from './dayinfo';
import { H, T, V } from './ui';

export interface NowCell {
  label: string;
  time: string;
  sub: string;
  done?: boolean;
  candle?: boolean;
}

export function NowCard({
  tone,
  label,
  eyebrow,
  title,
  hint,
  time,
  count,
  big,
  run,
  cells,
  candles,
}: {
  tone: 'next' | 'kodesh' | 'fast' | 'chametz';
  label: string;
  eyebrow: string;
  title: string;
  hint?: string;
  /** the one time this card is about */
  time?: string;
  /** what it counts to, and how long is left */
  count?: [string, number];
  /** the countdown itself is the large figure (during a fast) */
  big?: boolean;
  /** how much of it has passed, 0..1 */
  run?: number;
  cells?: NowCell[];
  candles?: 'ready' | 'lit';
}) {
  return (
    <V as="section" className={`now now-${tone}`} aria-label={label}>
      <T className="now-eyebrow">{eyebrow}</T>
      <Heading level={2} className="now-title" color="inherit">
        {title}
        {hint && <small>{hint}</small>}
      </Heading>
      {candles && <Candles lit={candles === 'lit'} />}
      {time && (
        <H className="now-row" align="end" justify="between" gap={3}>
          <time className="now-time">{time}</time>
          {count && <T className="now-count">{inTime(count[1])}</T>}
        </H>
      )}
      {big && count && (
        <V className="now-left">
          <T className="now-time">{countdown(count[1])}</T>
          <T className="now-count">{tr(`עד ${count[0]}`, 'until the fast ends')}</T>
        </V>
      )}
      {run !== undefined && (
        <V className="now-run" aria-hidden="true">
          <i style={{ inlineSize: `${Math.max(0, Math.min(1, 1 - run)) * 100}%` }} />
        </V>
      )}
      {cells && (
        <H className="pair">
          {cells.map((c) => (
            <V key={c.label} className={`pair-cell ${c.done ? 'done' : ''} ${c.candle ? 'candle' : ''}`}>
              <T className="pc-label">{c.label}</T>
              <time className="pc-time">{c.time}</time>
              <T className="pc-sub">{c.sub}</T>
            </V>
          ))}
        </H>
      )}
      {!time && !big && count && (
        <p className="now-count">
          {count[0]} {inTime(count[1])}
        </p>
      )}
    </V>
  );
}

/** Two candles: ready on Friday, burning once Shabbat is in */
export function Candles({ lit }: { lit: boolean }) {
  return (
    <svg className={`candles ${lit ? 'lit' : ''}`} viewBox="0 0 64 72" aria-hidden="true">
      {[14, 50].map((x, i) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path className="cn-wick" d="M0 24v8" />
          <path className="cn-body" d="M-7 32H7V72H-7z" />
          {lit && <path className="cn-flame" style={{ animationDelay: `${-i * 0.7}s` }} d="M0 2C7 11 8 16 6 21a6.5 6.5 0 0 1-12 0C-8 16-6 11 0 2z" />}
        </g>
      ))}
    </svg>
  );
}
