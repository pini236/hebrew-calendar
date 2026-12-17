/**
 * Tests for the anonymous usage statistics (src/lib/telemetry.ts): npm test
 * The queue and its cap, the Settings switch (nothing queued while off; off deletes the id and the queue),
 * the error-message scrubber, batches and retries, and that the web build sends nothing.
 */
import {
  ID_KEY,
  INSTALL_KEY,
  QUEUE_CAP,
  QUEUE_KEY,
  Telemetry,
  initTelemetry,
  modeFor,
  scrub,
  setAnalytics,
  telemetryActive,
  track,
  type Env,
  type KV,
  type Mode,
} from '../src/lib/telemetry';

let pass = 0;
let fail = 0;
const ok = (c: unknown, msg: string) => (c ? pass++ : (fail++, console.log('  FAIL ' + msg)));
const eq = (a: unknown, b: unknown, msg: string) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

class Mem implements KV {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

function make(o: { mode?: Mode; enabled?: boolean; fail?: boolean; now?: number } = {}) {
  const storage = new Mem();
  const posts: { body: { api_key: string; batch: { event: string; properties: Record<string, unknown>; distinct_id: string; uuid: string }[] }; keepalive: boolean }[] = [];
  const logs: unknown[][] = [];
  let t = o.now ?? new Date(2026, 11, 17, 10, 0).getTime();
  const env: Env = {
    mode: o.mode ?? 'send',
    storage,
    post: async (body, keepalive) => {
      if (o.fail) throw new Error('offline');
      posts.push({ body: JSON.parse(body), keepalive });
    },
    now: () => t,
    log: (...a) => logs.push(a),
  };
  const tm = new Telemetry(env, o.enabled ?? true);
  return { tm, storage, posts, logs, advance: (ms: number) => (t += ms) };
}

/* ---------------- the queue ---------------- */
{
  const { tm, storage } = make();
  tm.setBase({ platform: 'android', app_version: '1.0.0' });
  tm.setContext({ lang: 'he', city_kind: 'listed', city_id: 'jerusalem', il: true });
  tm.track('app_open', { source: 'icon', dropped: undefined });
  const q = tm.queue();
  eq(q.length, 1, 'one event queued');
  const p = q[0].properties;
  eq([p.platform, p.app_version, p.lang, p.city_kind, p.city_id, p.il, p.source], ['android', '1.0.0', 'he', 'listed', 'jerusalem', true, 'icon'], 'base, context and event properties');
  ok(p.$geoip_disable === true, 'every event asks PostHog not to look up the IP');
  ok(p.$process_person_profile === false, 'no person profiles');
  ok(!('dropped' in p), 'undefined properties are left out');
  ok(typeof q[0].distinct_id === 'string' && q[0].distinct_id === storage.getItem(ID_KEY), 'distinct_id is the stored install id');
  ok(typeof q[0].uuid === 'string' && q[0].uuid.length >= 32, 'each event carries a uuid');
  ok(!Number.isNaN(Date.parse(q[0].timestamp)), 'ISO timestamp');

  for (let i = 0; i < QUEUE_CAP + 50; i++) tm.track('screen_view', { screen: 's' + i });
  const capped = tm.queue();
  eq(capped.length, QUEUE_CAP, `the queue is capped at ${QUEUE_CAP}`);
  eq(capped[capped.length - 1].properties.screen, 's' + (QUEUE_CAP + 49), 'the newest event is kept');
  eq(capped[0].properties.screen, 's50', 'the oldest events are dropped first');
}

/* ---------------- off: nothing is queued; turning off deletes the id and the queue ---------------- */
{
  const { tm, storage, posts } = make({ enabled: false });
  tm.track('app_open', { source: 'icon' });
  tm.screen('today');
  tm.error('boom', 'error');
  eq(tm.queue().length, 0, 'nothing is queued while the switch is off');
  eq(storage.getItem(ID_KEY), null, 'no id is made while off');
  eq(posts.length, 0, 'nothing is sent while off');
}
{
  const { tm, storage, posts } = make();
  tm.track('app_open', { source: 'icon' });
  tm.track('screen_view', { screen: 'today' });
  const oldId = storage.getItem(ID_KEY);
  ok(!!oldId, 'an id exists while on');
  tm.setEnabled(false);
  await Promise.resolve();
  eq(storage.getItem(ID_KEY), null, 'turning off deletes the id');
  eq(storage.getItem(QUEUE_KEY), null, 'turning off deletes the queue');
  eq(tm.queue().length, 0, 'the queue is empty after turning off');
  eq(posts.length, 1, 'turning off sends one batch');
  eq(
    posts[0].body.batch.map((e) => e.event),
    ['analytics_off'],
    'that batch is only analytics_off',
  );
  ok(posts[0].keepalive, 'analytics_off is sent with keepalive');
  eq(posts[0].body.batch[0].distinct_id, oldId, 'analytics_off carries the old id');
  tm.track('app_open', { source: 'icon' });
  await tm.flush();
  eq(posts.length, 1, 'nothing more is sent after turning off');
  eq(tm.queue().length, 0, 'nothing is queued after turning off');

  tm.setEnabled(true);
  await Promise.resolve();
  const newId = storage.getItem(ID_KEY);
  ok(!!newId && newId !== oldId, 'turning on again starts with a new id');
  const last = posts[posts.length - 1];
  eq(last?.body.batch.map((e) => [e.event, e.properties.key, e.properties.value]), [['setting_changed', 'analytics', true]], 'turning on sends setting_changed analytics=true');
}

/* ---------------- the scrubber ---------------- */
{
  const s = scrub('Failed for david.cohen+1@gmail.com at 2026-12-17 id 4815162342 (user@x.co.il)');
  ok(!/\d/.test(s), `no digits left: ${s}`);
  ok(!/@/.test(s), `no email left: ${s}`);
  ok(s.includes('<email>'), 'an email is replaced by <email>');
  ok(s.startsWith('Failed for'), 'the words stay');
  eq(scrub('x'.repeat(500)).length, 120, 'at most 120 characters');
  eq(scrub(undefined), '', 'nothing to scrub');
  const { tm } = make();
  tm.error(new Error('call 0521234567 or mail a@b.com').message, 'promise');
  const m = tm.queue()[0];
  eq(m.event, 'app_error', 'an error is an app_error');
  ok(!/\d|@/.test(String(m.properties.message)), 'app_error message is scrubbed');
  for (let i = 0; i < 10; i++) tm.error('again', 'error');
  eq(tm.queue().filter((e) => e.event === 'app_error').length, 5, 'at most 5 errors a session');
}

/* ---------------- sending ---------------- */
{
  const { tm, posts } = make();
  for (let i = 0; i < 90; i++) tm.track('screen_view', { screen: 's' + i });
  await tm.flush();
  eq(posts.length, 3, '90 events go in batches of 40');
  eq(posts[0].body.api_key.startsWith('phc_'), true, 'the batch carries the project key');
  eq(posts.reduce((n, p) => n + p.body.batch.length, 0), 90, 'every event sent once');
  eq(tm.queue().length, 0, 'sent events leave the queue');
}
{
  const { tm, posts } = make({ fail: true });
  tm.track('app_open', { source: 'icon' });
  await tm.flush();
  eq(posts.length, 0, 'a failed send');
  eq(tm.queue().length, 1, 'a failed send stays queued for the next time');
}
{
  const { tm, posts, logs } = make({ mode: 'debug' });
  tm.track('app_open', { source: 'icon' });
  await tm.flush();
  eq(posts.length, 0, 'debug mode never sends');
  ok(logs.length >= 2, 'debug mode logs the event and the batch');
  eq(tm.queue().length, 0, 'debug mode empties the queue as if sent');
}

/* ---------------- install, screens ---------------- */
{
  const { tm, storage, advance } = make();
  tm.markInstall(false);
  eq(
    tm.queue().map((e) => e.event),
    ['first_open'],
    'a new install sends first_open',
  );
  tm.markInstall(false);
  eq(tm.queue().length, 1, 'first_open only once');
  eq(tm.queue()[0].properties.days_since_install, 0, 'days_since_install is 0 on the first day');
  advance(3 * 86400000);
  tm.track('app_open', { source: 'icon' });
  eq(tm.queue()[1].properties.days_since_install, 3, 'days_since_install counts days');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(storage.getItem(INSTALL_KEY) ?? ''), 'the install day is kept');
}
{
  const { tm } = make();
  tm.markInstall(true);
  tm.track('app_open', { source: 'icon' });
  eq(
    tm.queue().map((e) => e.event),
    ['app_open'],
    'an install from before the statistics gets no first_open',
  );
  ok(!('days_since_install' in tm.queue()[0].properties), 'and no days_since_install');
}
{
  const { tm, advance } = make();
  tm.screen('today');
  tm.screen('today');
  advance(500);
  tm.screen('today');
  tm.screen('month');
  advance(3000);
  tm.screen('month');
  eq(
    tm.queue().map((e) => e.properties.screen),
    ['today', 'month', 'month'],
    'the same screen again within two seconds is one view',
  );
}

/* ---------------- the web build sends nothing ---------------- */
{
  eq(modeFor(false, false, ''), 'silent', 'web build: silent');
  eq(modeFor(false, false, '?telemetry=debug'), 'silent', 'web build ignores ?telemetry=debug');
  eq(modeFor(false, true, ''), 'silent', 'dev server without the flag: silent');
  eq(modeFor(false, true, '?telemetry=debug'), 'debug', 'dev server with ?telemetry=debug: console only');
  eq(modeFor(true, false, ''), 'send', 'native apps send');

  const { tm, storage, posts } = make({ mode: 'silent' });
  tm.markInstall(false);
  tm.track('app_open', { source: 'icon' });
  tm.screen('today');
  await tm.flush();
  eq(posts.length, 0, 'silent: nothing sent');
  eq(storage.m.size, 0, 'silent: nothing stored, not even an id');

  // the real entry point, as the web build runs it (not native, not a dev server)
  let fetched = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetched++;
    return new Response('');
  }) as typeof fetch;
  initTelemetry({ enabled: true, returning: false });
  track('app_open', { source: 'icon' });
  setAnalytics(false);
  setAnalytics(true);
  await new Promise((r) => setTimeout(r, 20));
  globalThis.fetch = realFetch;
  ok(!telemetryActive(), 'web build: telemetry is not active');
  eq(fetched, 0, 'web build: no request is made');
}

console.log(`telemetry: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
