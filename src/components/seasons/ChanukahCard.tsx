/**
 * Chanukah on היום: tonight's chanukiah (drawn from code, chanukahPaint.ts), tonight's light in a few words, and the
 * blessings, הנרות הללו and מעוז צור a tap away in a sheet.
 *
 * Before the lighting time tonight's bowls hold oil (as many as tonight, from the right) and wait, with a live
 * countdown. At the lighting time, or when "הדלקתי" is tapped, the shamash catches and lights them one by one, the
 * newest first; once an evening on each device, then they simply burn, the oil going down until the next sunrise
 * (see src/lib/seasons/chanukah.ts). With reduced motion they are lit at once and still.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { addDays, dateKey, roundTo, sameDay, timeFmt } from '../../lib/cal';
import { isHe, tr } from '../../lib/i18n';
import { isNative, notificationPermission } from '../../lib/native';
import { track } from '../../lib/telemetry';
import { loadSeasonState, saveSeasonState, seasonContext } from '../../lib/seasons';
import {
  CHANUKAH_STATE,
  candleName,
  chanukahNight,
  litAt,
  litUntil,
  prefsOf,
  type ChanukahPrefs,
  type ChanukahState,
} from '../../lib/seasons/chanukah';
import { sunAltitude } from '../../lib/moon';
import { inTime } from '../dayinfo';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '../Icon';
import { H, Seg, T, Toggle, V } from '../ui';
import { ChanukiahPainter, type StageState } from './chanukahPaint';
import { VIEW } from './chanukahScene';
import { BLESSINGS, HANEROT_HALALU, MAOZ_TZUR } from './chanukahTexts';
import type { SeasonCardProps } from './index';
import './chanukah.css';

type Phase = 'before' | 'lit' | 'after' | 'future' | 'past' | 'eighth';
type Tab = 'blessings' | 'halalu' | 'maoz' | 'settings';

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

function useSeasonState() {
  const [st, setSt] = useState<ChanukahState>(() => loadSeasonState('chanukah', CHANUKAH_STATE));
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent).detail === 'chanukah') setSt(loadSeasonState('chanukah', CHANUKAH_STATE));
    };
    window.addEventListener('luachi:season-state', on);
    return () => window.removeEventListener('luachi:season-state', on);
  }, []);
  const save = useCallback((patch: Partial<ChanukahState>) => {
    const cur = loadSeasonState('chanukah', CHANUKAH_STATE);
    const next = { ...cur, ...patch };
    // keep the last few evenings only
    next.lit = Object.fromEntries(Object.entries(next.lit).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 10));
    saveSeasonState('chanukah', next);
    setSt(next);
  }, []);
  return [st, save] as const;
}

export default function ChanukahCard({ day, now, city, settings, setPrefs }: SeasonCardProps) {
  const prefs = prefsOf(seasonContext('chanukah', city, settings));
  const [state, saveState] = useSeasonState();
  const night = useMemo(() => chanukahNight(day, city, settings, prefs), [dateKey(day), city, settings.candleMins, settings.havdalah, settings.useElevation, prefs.basis]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = dateKey(day);
  const isToday = sameDay(day, now);
  const t = now.getTime();
  const from = night ? litAt(night, state).getTime() : 0;
  const to = night ? litUntil(night, state).getTime() : 0;

  // the evening before: its lights still burn until tonight's lighting (and on the eighth day, all day)
  const prev = useMemo(() => chanukahNight(addDays(day, -1), city, settings, prefs), [dateKey(day), city, settings.candleMins, settings.havdalah, settings.useElevation, prefs.basis]); // eslint-disable-line react-hooks/exhaustive-deps
  const pFrom = prev ? litAt(prev, state).getTime() : 0;
  const pTo = prev ? litUntil(prev, state).getTime() : 0;

  let phase: Phase;
  if (!night) phase = 'eighth';
  else if (!isToday) phase = day.getTime() < now.getTime() ? 'past' : 'future';
  else if (t < from) phase = 'before';
  else if (t < to) phase = 'lit';
  else phase = 'after';

  // the window's sky: now (today); that evening's lighting time (another day); late evening once they're out
  const skyMoment = phase === 'future' ? night!.at.getTime() : phase === 'past' ? new Date(day.getFullYear(), day.getMonth(), day.getDate(), 21).getTime() : t;
  const skyMin = Math.floor(skyMoment / 60000);
  const stage = useMemo<StageState>(() => {
    // what burns in the window: tonight's lights once lit; before that (and on the eighth day) last night's
    const carry = (phase === 'before' || phase === 'eighth') && !!prev && skyMin * 60000 >= pFrom && skyMin * 60000 < pTo;
    const burning = phase === 'lit' || phase === 'past' || phase === 'future' || carry;
    const [a, b] = carry ? [pFrom, pTo] : [from, to];
    const burnt = phase === 'lit' || carry ? clamp01((skyMin * 60000 - a) / Math.max(1, b - a)) : phase === 'past' || phase === 'future' ? 0.3 : phase === 'after' || phase === 'eighth' ? 1 : 0;
    return {
      placed: carry ? prev!.candles : night ? night.candles : 8,
      lit: burning,
      burnt: Math.round(burnt * 200) / 200,
      night: 1 - clamp01((sunAltitude(skyMin * 60000, city) + 8) / 12),
    };
  }, [skyMin, city, phase, night, prev, from, to, pFrom, pTo, key]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------- the canvases and their loop ---------------- */

  const host = useRef<HTMLDivElement>(null);
  const lightC = useRef<HTMLCanvasElement>(null);
  const artC = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof startStage> | null>(null);
  useLayoutEffect(() => {
    engine.current = startStage(lightC.current!, artC.current!, host.current!);
    return () => engine.current?.stop();
  }, []);
  useEffect(() => {
    engine.current?.set(stage);
  }, [stage]);

  // the lighting: once an evening on this device, when the candles are lit (by the time or by a tap)
  useEffect(() => {
    if (phase !== 'lit' || !isToday) return;
    if (state.played === key) return;
    const e = engine.current;
    if (!e) return;
    e.light(() => saveState({ played: key }));
  }, [phase, isToday, key, state.played]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------- words ---------------- */

  const fmt = useMemo(() => timeFmt(city.tz), [city.tz]);
  const n = night?.candles ?? 8;
  const at = night ? fmt.format(night.at) : '';
  const lighting = () => {
    if (!night) return '';
    if (night.rule === 'friday') return tr(`הדלקה לפני נרות שבת, עד ${at}`, `Light before the Shabbat candles, by ${at}`);
    if (night.rule === 'motzash') return tr(`הדלקה אחרי הבדלה, ${at}`, `Light after havdalah, ${at}`);
    return tr(`הדלקה ${at}`, `Lighting ${at}`);
  };
  let eyebrow = tr('חנוכה', 'Chanukah');
  let title = candleName(n);
  let line = '';
  let count = '';
  switch (phase) {
    case 'eighth':
      eyebrow = tr('חנוכה · היום השמיני', 'Chanukah · the eighth day');
      title = tr('זאת חנוכה', 'Zot Chanukah');
      line = tr('הנרות של אמש היו האחרונים השנה', "Last night's lights were the last this year");
      break;
    case 'before':
      eyebrow = n === 1 ? tr('ערב חנוכה · הלילה', 'Erev Chanukah · tonight') : tr('חנוכה · הלילה', 'Chanukah · tonight');
      line = lighting();
      count = inTime(night!.at.getTime() - t);
      break;
    case 'lit': {
      eyebrow = tr('חנוכה · הלילה', 'Chanukah · tonight');
      const when = fmt.format(roundTo(new Date(from), 'floor'));
      line = n === 1 ? tr(`הנר הודלק ב־${when}`, `Lit at ${when}`) : tr(`הנרות הודלקו ב־${when}`, `Lit at ${when}`);
      break;
    }
    case 'after':
      eyebrow = tr('חנוכה · הלילה', 'Chanukah · tonight');
      line = n < 8 ? tr(`מחר בערב ${candleName(n + 1)}`, `Tomorrow evening: ${candleName(n + 1)}`) : tr('מחר זאת חנוכה, היום השמיני', 'Tomorrow is the eighth day');
      break;
    case 'future':
    case 'past':
      line = lighting();
      break;
  }
  const canLight = phase === 'before' && !!night && t >= night.earliest.getTime();

  /* ---------------- the sheet ---------------- */

  const [tab, setTab] = useState<Tab | null>(null);

  const label = phase === 'lit' ? tr(`חנוכייה, ${candleName(n)} דולק`, `A chanukiah, ${candleName(n)} burning`) : tr(`חנוכייה, ${phase === 'eighth' ? 'הנרות כבו' : `${n === 1 ? 'נר אחד' : `${n} נרות`} במקומם`}`, `A chanukiah, ${n} ${n === 1 ? 'candle' : 'candles'} in place`);

  return (
    <V as="section" className="ch-card" aria-label={tr('חנוכה', 'Chanukah')}>
      {/* the stage holds its shape from the first paint, before its stylesheet arrives */}
      <V className="ch-stage" ref={host} role="img" aria-label={label} style={{ aspectRatio: `${VIEW[0]} / ${VIEW[1]}` }}>
        <canvas ref={lightC} aria-hidden="true" />
        <canvas ref={artC} aria-hidden="true" />
      </V>
      <V className="ch-body">
        <T className="now-eyebrow">{eyebrow}</T>
        <Heading level={2} className="now-title" color="inherit">
          {title}
        </Heading>
        {(line || count) && (
          <p className="ch-line">
            {line}
            {count && <T className="ch-count"> · {count}</T>}
          </p>
        )}
        {canLight && (
          <Button
            variant="primary"
            size="lg"
            className="ch-lit"
            label={tr('הדלקתי', 'I lit them')}
            onClick={() => {
              track('chanukah_lit_tap');
              saveState({ lit: { ...state.lit, [key]: Date.now() } });
            }}
          />
        )}
        <H className="ch-links" align="center" gap={1}>
          <Button variant="ghost" label={tr('ברכות', 'Blessings')} onClick={() => setTab('blessings')} />
          <Button variant="ghost" label={tr('מעוז צור', 'Maoz Tzur')} onClick={() => setTab('maoz')} />
          <IconButton variant="ghost" className="ch-set" icon={<Icon name="bell" size={20} />} label={tr('הגדרות חנוכה: זמן ההדלקה ותזכורת', 'Chanukah settings: lighting time and reminder')} onClick={() => setTab('settings')} />
        </H>
      </V>
      {tab && <ChanukahSheet tab={tab} setTab={setTab} first={n === 1 && phase !== 'eighth'} prefs={prefs} setPrefs={setPrefs} onClose={() => setTab(null)} />}
    </V>
  );
}

/* ---------------- the sheet: blessings, הנרות הללו, מעוז צור, settings ---------------- */

function ChanukahSheet({ tab, setTab, first, prefs, setPrefs, onClose }: { tab: Tab; setTab: (t: Tab) => void; first: boolean; prefs: ChanukahPrefs; setPrefs: (p: Partial<ChanukahPrefs>) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  // one history entry, so the phone's back gesture closes the sheet (as the app's own screens)
  useEffect(() => {
    const d = ref.current!;
    try {
      d.showModal();
    } catch {
      d.setAttribute('open', '');
    }
    try {
      history.pushState({ luachSheet: true }, '');
    } catch {
      /* sandboxed preview */
    }
    const onPop = () => {
      closing.current = true;
      onClose();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (history.state?.luachSheet) history.back();
    else onClose();
  };
  const he = isHe();
  const tabs: [Tab, string][] = [
    ['blessings', tr('ברכות', 'Blessings')],
    ['halalu', tr('הנרות הללו', 'HaNerot Halalu')],
    ['maoz', tr('מעוז צור', 'Maoz Tzur')],
    ['settings', tr('הגדרות', 'Settings')],
  ];
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [tab]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={tr('חנוכה', 'Chanukah')}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <V className="sheet-in">
        <H as="header" className="sheet-bar" align="center" gap={2}>
          <Seg label={tr('חנוכה', 'Chanukah')} value={tab} onChange={setTab} options={tabs} size="sm" hug />
          <IconButton variant="ghost" icon={<Icon name="close" size={22} />} label={tr('סגירה', 'Close')} onClick={close} />
        </H>
        <V className="sheet-body" ref={body}>
          {tab === 'blessings' && (
            <>
              <p className="ch-note">{tr('לפני ההדלקה מברכים:', 'Before lighting:')}</p>
              {BLESSINGS.filter((b) => first || !b.firstNight).map((b, i) => (
                <V key={i} className="ch-text">
                  <p lang="he" dir="rtl">
                    {b.he}
                  </p>
                  {!he && <p className="ch-en">{b.en}</p>}
                </V>
              ))}
              {!first && <p className="ch-note">{tr('בלילה הראשון מוסיפים שהחיינו.', 'On the first night, Shehecheyanu is added.')}</p>}
            </>
          )}
          {tab === 'halalu' && (
            <>
              <p className="ch-note">{tr('אחרי הדלקת הנר הראשון:', 'After lighting the first candle:')}</p>
              <V className="ch-text">
                <p lang="he" dir="rtl">
                  {HANEROT_HALALU.he}
                </p>
                {!he && <p className="ch-en">{HANEROT_HALALU.en}</p>}
              </V>
            </>
          )}
          {tab === 'maoz' &&
            MAOZ_TZUR.map((st, i) => (
              <p key={i} className="ch-text ch-verse" lang="he" dir="rtl">
                {st.map((l, j) => (
                  <T key={j}>{l}</T>
                ))}
              </p>
            ))}
          {tab === 'settings' && <ChanukahSettings prefs={prefs} setPrefs={setPrefs} />}
        </V>
      </V>
    </dialog>
  );
}

function ChanukahSettings({ prefs, setPrefs }: { prefs: ChanukahPrefs; setPrefs: (p: Partial<ChanukahPrefs>) => void }) {
  const native = isNative();
  return (
    <V className="form-list ch-form">
      <V className="field stack">
        <T id="ch-basis">{tr('זמן ההדלקה', 'Lighting time')}</T>
        <Seg
          label={tr('זמן ההדלקה', 'Lighting time')}
          value={prefs.basis}
          onChange={(k) => setPrefs({ basis: k })}
          options={[
            ['tzeit', tr('צאת הכוכבים', 'Nightfall')],
            ['sunset', tr('שקיעה', 'Sunset')],
          ]}
        />
        <small className="sub">{tr('בערב שבת לפני הדלקת נרות שבת, ובמוצאי שבת אחרי הבדלה.', 'On Friday before the Shabbat candles; on Saturday night after havdalah.')}</small>
      </V>
      {native ? (
        <>
          <Toggle
            id="ch-remind"
            label={tr('תזכורת בכל ערב', 'A reminder each evening')}
            sub={tr('בזמן ההדלקה. בערב שבת לפני נרות שבת.', 'At lighting time; on Friday before the Shabbat candles.')}
            checked={prefs.remind}
            onChange={(on) => {
              setPrefs({ remind: on });
              if (on) notificationPermission(true).catch(() => {});
            }}
          />
          {prefs.remind && (
            <V className="field stack">
              <T id="ch-fri">{tr('בערב שבת, כמה לפני נרות שבת', 'On Friday, how long before the Shabbat candles')}</T>
              <Seg
                label={tr('בערב שבת, כמה לפני נרות שבת', 'On Friday, how long before the Shabbat candles')}
                value={String(prefs.fridayMins)}
                onChange={(m) => setPrefs({ fridayMins: +m })}
                options={[10, 20, 30, 45].map((m) => [String(m), tr(`${m} דק׳`, `${m} min`)])}
              />
            </V>
          )}
        </>
      ) : (
        <p className="ch-note">{tr('תזכורת להדלקה בכל ערב יש באפליקציה לטלפון.', 'An evening reminder is available in the phone app.')}</p>
      )}
    </V>
  );
}

/* ---------------- the loop: 30 fps while the candles burn, 60 while the shamash moves, only while seen ---------------- */

function startStage(light: HTMLCanvasElement, art: HTMLCanvasElement, host: HTMLElement) {
  const painter = new ChanukiahPainter(light, art);
  const reducedMq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let reduced = !!reducedMq?.matches;
  let inView = true;
  // most of the window is on screen: the lighting waits for this, so it is seen from its start
  let seen = true;
  let raf = 0;
  let last = 0;
  let size = '';
  // the scene's own clock: it only runs while the scene is drawn, so the lighting never jumps ahead off screen
  let clock = 0;
  let prev = 0;
  let pending: (() => void) | null = null;

  const running = () => inView && !document.hidden && !reduced && (painter.animating || painter.burningNow);
  const tick = (now: number) => {
    raf = 0;
    if (!inView || document.hidden) return;
    // nothing to draw until the pictures are in (and the scene's clock waits for them: onReady restarts it)
    if (!painter.ready) {
      prev = 0;
      return;
    }
    const fps = painter.animating ? 60 : 30;
    if (now - last >= 1000 / fps - 4) {
      clock += prev ? Math.min(0.1, (now - prev) / 1000) : 0;
      prev = now;
      last = now;
      painter.frame(clock, reduced);
    }
    if (running()) raf = requestAnimationFrame(tick);
    else prev = 0;
  };
  const go = () => {
    if (!raf && inView && !document.hidden) raf = requestAnimationFrame(tick);
  };
  // the pictures load with the card: paint as soon as they are in
  painter.onReady = go;

  const measure = () => {
    const r = host.getBoundingClientRect();
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const zoom = r.width / w;
    const dpr = Math.min(2, (window.devicePixelRatio || 1) * zoom);
    const k = `${w}x${h}@${dpr}`;
    if (k === size) return;
    size = k;
    painter.resize(w, h, dpr);
    go();
  };
  const ro = new ResizeObserver(measure);
  ro.observe(host);
  const io = new IntersectionObserver(
    (es) => {
      const e = es[es.length - 1];
      inView = e.isIntersecting;
      seen = e.intersectionRatio >= 0.6;
      if (seen && pending) {
        const p = pending;
        pending = null;
        // a moment to arrive before the lighting starts
        setTimeout(p, 500);
      }
      go();
    },
    { threshold: [0, 0.6] },
  );
  io.observe(host);
  const onVis = () => {
    if (!document.hidden && seen && pending) {
      const p = pending;
      pending = null;
      setTimeout(p, 500);
    }
    go();
  };
  document.addEventListener('visibilitychange', onVis);
  const onMq = () => {
    reduced = !!reducedMq?.matches;
    if (reduced && painter.animating) painter.lightNow();
    go();
  };
  reducedMq?.addEventListener?.('change', onMq);
  measure();

  (window as unknown as { __chanukiah?: ChanukiahPainter }).__chanukiah = painter;

  return {
    set(s: StageState) {
      painter.set(s);
      go();
    },
    /** light tonight's candles with the shamash (at once with reduced motion); `done` when it's over */
    light(done: () => void) {
      const run = () => {
        if (reduced) {
          painter.lightNow();
          done();
        } else painter.light(clock, done);
        go();
      };
      if (seen && !document.hidden) run();
      else {
        painter.wait();
        pending = run;
      }
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      reducedMq?.removeEventListener?.('change', onMq);
    },
  };
}
