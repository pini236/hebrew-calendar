/* גלילה: measures the live tapes.

   Chromium (Playwright), a 390×844 touch viewport at 2x, CPU throttled through CDP (Emulation.setCPUThrottlingRate).
   Fingers are real touch events (Input.dispatchTouchEvent), so the system's own scrolling, momentum and snapping do the work.

   What is recorded for each scenario:
     compositor  Chrome's own frame reports from a trace (PipelineReporter), one verdict per vsync:
                 presented / presented without the main thread's part ("partial") / dropped / nothing to draw.
                 Frame times are the gaps between presentations while an update was wanted.
     main        requestAnimationFrame deltas: what script and layout cost on the throttled main thread.

   Usage: node measure.cjs <prototype url> <out.json> [throttle=4] [runs=1] [only=scenario,scenario] */
const { chromium } = require('playwright');
const fs = require('fs');

const [,, URL0, OUT, RATE = '4', RUNS = '1', ONLY = ''] = process.argv;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const q = (arr, p) => { if (!arr.length) return 0; const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const r2 = x => +x.toFixed(2);
const stats = d => ({ n: d.length, mean: r2(d.reduce((a, b) => a + b, 0) / Math.max(1, d.length)), p50: r2(q(d, .5)), p95: r2(q(d, .95)), p99: r2(q(d, .99)), max: r2(Math.max(0, ...d)), over20: d.filter(x => x > 20).length, over34: d.filter(x => x > 34).length, over50: d.filter(x => x > 50).length });

async function touch(cdp, type, x, y) { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); }
/* a finger moving at a constant speed from x0 by dx during ms; lifted at the end unless hold */
async function swipe(cdp, x0, y, dx, ms, hold) {
  await touch(cdp, 'touchStart', x0, y);
  const t0 = Date.now();
  for (;;) { const t = Date.now() - t0; if (t >= ms) break; await touch(cdp, 'touchMove', x0 + dx * t / ms, y); await sleep(5); }
  await touch(cdp, 'touchMove', x0 + dx, y);
  if (!hold) await touch(cdp, 'touchEnd');
}

const SCENARIOS = {
  /* six flicks of the days tape forward, as a thumb does it, and two back: momentum and snapping */
  'days-flicks': async (page, cdp, g) => {
    for (let i = 0; i < 6; i++) { await swipe(cdp, 90, g.d, 190, 110); await sleep(950); }
    for (let i = 0; i < 2; i++) { await swipe(cdp, 290, g.d, -190, 110); await sleep(950); }
  },
  /* the days tape held under the finger and pulled back and forth at a steady speed */
  'days-drag': async (page, cdp, g) => {
    await swipe(cdp, 70, g.d, 250, 1500, true); await swipe(cdp, 320, g.d, -250, 1500, true); await swipe(cdp, 70, g.d, 250, 1500, true);
    await touch(cdp, 'touchEnd'); await sleep(700);
  },
  /* hard throws of the days tape: weeks go by under the line */
  'days-throw': async (page, cdp, g) => {
    for (let i = 0; i < 4; i++) { await swipe(cdp, 60, g.d, 300, 70); await sleep(380); }
    await sleep(2400);
  },
  /* the months tape under the finger: every pixel is a ninth of a day, the days tape runs 44/9 times faster */
  'months-drag': async (page, cdp, g) => {
    await swipe(cdp, 80, g.m, 240, 1700, true); await swipe(cdp, 320, g.m, -240, 1700, true);
    await touch(cdp, 'touchEnd'); await sleep(800);
  },
  /* the months tape, thrown: half a year in one gesture */
  'months-throw': async (page, cdp, g) => {
    for (let i = 0; i < 3; i++) { await swipe(cdp, 70, g.m, 280, 90); await sleep(1700); }
  },
  /* the hours tape through midnight, twice: the days tape advances by one, like a counter */
  'hours-midnight': async (page, cdp, g) => {
    for (let i = 0; i < 5; i++) { await swipe(cdp, 70, g.h, 290, 120); await sleep(950); }
  },
  /* the month sheet unrolls and rolls back, three times */
  'sheet-unroll': async (page) => {
    for (let i = 0; i < 3; i++) { await page.evaluate(() => window.__sheet.open()); await sleep(750); await page.evaluate(() => window.__sheet.close()); await sleep(650); }
  },
  /* a jump of three months, and the way back with "today" */
  'jump-and-back': async (page) => {
    await page.evaluate(() => window.__gelila.goTo(window.__gelila.state().sel + 90)); await sleep(1600);
    await page.evaluate(() => window.__gelila.goNow()); await sleep(1600);
  }
};

function frames(events) {
  /* A reporter is one 'b' and one 'e' with the same id, written one after the other; ids are reused, so they are paired in the order of arrival.
     One verdict per vsync (frame source + sequence): presented beats partial beats dropped beats "no update desired". */
  const seq = new Map(), open = new Map(), shown = [];
  for (const e of events) {
    if (e.ph === 'e') { const b = open.get(e.id); if (b) { open.delete(e.id); if (b.rank >= 2) shown.push(e.ts); } continue; }
    if (e.ph !== 'b' || !e.args || !e.args.frame_reporter) continue;
    const f = e.args.frame_reporter, k = f.frame_source + ':' + f.frame_sequence;
    const rank = f.state === 'STATE_PRESENTED_ALL' ? 3 : f.state === 'STATE_PRESENTED_PARTIAL' ? 2 : f.state === 'STATE_DROPPED' ? 1 : 0;
    const active = f.scroll_state !== 'SCROLL_NONE' || !!f.has_compositor_animation || !!f.has_main_animation;
    open.set(e.id, { rank, active });
    const cur = seq.get(k) || { rank: -1, active: false, missing: false };
    if (rank > cur.rank) cur.rank = rank;
    if (active) cur.active = true;
    if (f.has_missing_content || f.checkerboarded_needs_raster || f.checkerboarded_needs_record) cur.missing = true;
    seq.set(k, cur);
  }
  const act = Array.from(seq.values()).filter(f => f.active);
  const out = { vsyncs: act.length, presented: act.filter(f => f.rank === 3).length, partial: act.filter(f => f.rank === 2).length, dropped: act.filter(f => f.rank === 1).length, idle: act.filter(f => f.rank === 0).length, checkerboarded: act.filter(f => f.missing).length };
  out.droppedPct = r2(100 * out.dropped / Math.max(1, out.presented + out.partial + out.dropped));
  /* frame times: the gaps between the moments a moving frame reached the screen. Two reporters of one vsync end together (under 2ms apart);
     a gap above 250ms is the rest between two gestures, not a frame */
  const t = shown.sort((a, b) => a - b), gaps = [];
  let last = -1;
  for (const x of t) { if (last < 0) { last = x; continue; } const d = (x - last) / 1000; if (d < 2) continue; if (d <= 250) gaps.push(d); last = x; }
  out.frameTimes = stats(gaps);
  out.fps = out.frameTimes.mean ? r2(1000 / out.frameTimes.mean) : 0;
  return out;
}

async function run(browser, url, name, rate) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url); await page.evaluate(() => document.fonts.ready); await sleep(700);
  const cdp = await ctx.newCDPSession(page);
  const g = await page.evaluate(() => { const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return Math.round(b.top + b.height / 2); }; return { m: r('.tp-m'), d: r('.tp-d'), h: r('.tp-h') }; });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await page.evaluate(() => { window.__f = []; let last = performance.now(); (function loop(t) { window.__f.push(t - last); last = t; requestAnimationFrame(loop); })(last); });
  const events = []; cdp.on('Tracing.dataCollected', e => { for (const ev of e.value) if (ev.name === 'PipelineReporter') events.push({ ph: ev.ph, ts: ev.ts, id: ev.id || (ev.id2 && (ev.id2.local || ev.id2.global)), args: ev.args }); });
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['cc', 'benchmark', 'disabled-by-default-devtools.timeline.frame'] } });
  await sleep(250);
  const before = await page.evaluate(() => { window.__f.length = 0; return window.__gelila ? window.__gelila.state() : { sel: 0 }; });
  const t0 = Date.now();
  await SCENARIOS[name](page, cdp, g);
  const seconds = (Date.now() - t0) / 1000;
  const after = await page.evaluate(() => ({ s: window.__gelila ? window.__gelila.state() : { sel: 0, timeline: null }, f: window.__f }));
  const done = new Promise(r => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end'); await done;
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await ctx.close();
  return { scenario: name, throttle: rate, follow: after.s.timeline == null ? 'baseline' : after.s.timeline ? 'scroll-timeline' : 'script', dayFrom: before.sel, dayTo: after.s.sel, seconds: r2(seconds), compositor: frames(events), main: stats(after.f), errors };
}

(async () => {
  const browser = await chromium.launch();
  const out = { date: new Date().toISOString(), browser: 'Chromium ' + browser.version() + ', headless, software rendering (no GPU)', viewport: '390x844 @2x, touch', cpuThrottle: +RATE, results: [] };
  const names = Object.keys(SCENARIOS).filter(n => !ONLY || ONLY.split(',').includes(n));
  console.log('follow  scenario         | compositor: fps  mean   p95    max  shown partial dropped idle chk | main: mean   p95    max  >34ms');
  const BASE = /baseline/.test(URL0);
  for (const variant of BASE ? [''] : ['', '&timeline=0']) for (const name of names) for (let r = 0; r < +RUNS; r++) {
    if (BASE && /sheet|jump/.test(name)) continue;
    const res = await run(browser, URL0 + variant, name, +RATE); out.results.push(res);
    const c = res.compositor, f = c.frameTimes, m = res.main, P = (v, n) => String(v).padStart(n);
    console.log((res.follow === 'script' ? 'script ' : res.follow === 'baseline' ? 'basel. ' : 'timeln ') + ' ' + name.padEnd(16) + ' | ' + P(c.fps, 15) + P(f.mean, 6) + P(f.p95, 6) + P(f.max, 7) + P(c.presented, 7) + P(c.partial, 8) + P(c.dropped, 8) + P(c.idle, 5) + P(c.checkerboarded, 4) + ' | ' + P(m.mean, 10) + P(m.p95, 6) + P(m.max, 7) + P(m.over34, 5) + '/' + m.n + '  day ' + res.dayFrom + '→' + res.dayTo + (res.errors.length ? '  ERR ' + res.errors[0] : ''));
  }
  await browser.close();
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
})();
