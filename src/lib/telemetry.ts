/**
 * Anonymous usage statistics: how many people open the app, how often, and which features they use.
 *
 * - Only the Android and iPhone apps send. The web app (GitHub Pages) sends nothing at all; `npm run dev`
 *   with `?telemetry=debug` logs to the console instead of sending.
 * - Anonymous: a random install id (no name, email, phone, coordinates, place names or event text), no person
 *   profiles, and PostHog is told not to look up a location from the IP (`$geoip_disable`).
 * - On by default, with a switch in Settings › פרטיות. Turning it off sends one `analytics_off`, then deletes the
 *   id and the queue and stops sending; turning it on again starts with a new id.
 * - A tiny client instead of posthog-js: events wait in localStorage (at most QUEUE_CAP) and go in batches to
 *   PostHog's /batch/ endpoint on open, every 30 seconds while open, and when the app goes to the background.
 *   A failed send stays queued for the next time; nothing here ever blocks or breaks the app.
 */
import { Capacitor } from '@capacitor/core';

export const POSTHOG_BATCH_URL = 'https://eu.i.posthog.com/batch/';
/** the project's public key (project "לוח יהודי", EU cloud): it can only send events, never read them */
const API_KEY = 'phc_qkJg7Fr5ZfWUvypqj7nPjXzHjHCQbodQuLGkJjx83KbM';
export const QUEUE_KEY = 'luach.stats.queue.v1';
export const ID_KEY = 'luach.stats.id.v1';
/** the local day of the first open since the statistics exist ('YYYY-MM-DD'), or 'before' for an older install */
export const INSTALL_KEY = 'luach.stats.install.v1';
export const QUEUE_CAP = 200;
const BATCH = 40;
const FLUSH_EVERY = 30_000;
/** a return from the background counts as a new open after this long away */
const RESUME_GAP = 30 * 60_000;
const MAX_ERRORS = 5;
const SCREEN_DEDUPE = 2000;

export type Mode = 'send' | 'debug' | 'silent';
export type Value = string | number | boolean | null;
export type Props = Record<string, Value | undefined>;
export interface QueuedEvent {
  event: string;
  properties: Record<string, Value>;
  timestamp: string;
  distinct_id: string;
  /** PostHog drops a second copy with the same uuid, so a batch sent twice is counted once */
  uuid: string;
}
export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}
export interface Env {
  mode: Mode;
  storage: KV | null;
  /** send one /batch/ body; resolves when it was handed over, rejects on a network failure */
  post: (body: string, keepalive: boolean) => Promise<unknown>;
  now?: () => number;
  log?: (...a: unknown[]) => void;
}

/** native apps send; the web never does, except a dev server asked for `?telemetry=debug` (console only) */
export function modeFor(native: boolean, dev: boolean, search: string): Mode {
  if (native) return 'send';
  return dev && /[?&]telemetry=debug(&|$)/.test(search) ? 'debug' : 'silent';
}

/** An error message safe to send: no email addresses, no digits (ids, dates, numbers), at most 120 characters */
export function scrub(msg: unknown): string {
  return String(msg ?? '')
    .replace(/[^\s@<>()[\]"'`,;:]+@[^\s@<>()[\]"'`,;:]+/g, '<email>')
    .replace(/\d+/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

const uuid = (): string => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  const h = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${h(8)}-${h(4)}-4${h(3)}-${'89ab'[Math.floor(Math.random() * 4)]}${h(3)}-${h(12)}`;
};

const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export class Telemetry {
  private ctx: Record<string, Value> = {};
  private base: Record<string, Value> = {};
  private sending = false;
  private errors = 0;
  private lastScreen = '';
  private lastScreenAt = 0;
  private once = new Set<string>();
  private env: Env;
  private enabled: boolean;

  constructor(env: Env, enabled: boolean) {
    this.env = env;
    this.enabled = enabled;
  }

  /** sends (or logs) at all: never on the web build */
  get active() {
    return this.env.mode !== 'silent';
  }
  isEnabled() {
    return this.active && this.enabled;
  }
  private now() {
    return (this.env.now ?? Date.now)();
  }
  private get(k: string): string | null {
    try {
      return this.env.storage?.getItem(k) ?? null;
    } catch {
      return null;
    }
  }
  private set(k: string, v: string) {
    try {
      this.env.storage?.setItem(k, v);
    } catch {
      /* storage full or unavailable: the event is lost, the app goes on */
    }
  }
  private del(k: string) {
    try {
      this.env.storage?.removeItem(k);
    } catch {
      /* ignore */
    }
  }

  /** what waits to be sent */
  queue(): QueuedEvent[] {
    try {
      const q = JSON.parse(this.get(QUEUE_KEY) || '[]');
      return Array.isArray(q) ? q.filter((e) => e && typeof e.event === 'string' && typeof e.uuid === 'string') : [];
    } catch {
      return [];
    }
  }
  private saveQueue(q: QueuedEvent[]) {
    if (q.length) this.set(QUEUE_KEY, JSON.stringify(q.slice(-QUEUE_CAP)));
    else this.del(QUEUE_KEY);
  }
  /** the random install id (null while there is none) */
  id(): string | null {
    return this.get(ID_KEY);
  }
  private ensureId() {
    let id = this.id();
    if (!id) {
      id = uuid();
      this.set(ID_KEY, id);
    }
    return id;
  }

  setBase(p: Record<string, Value>) {
    this.base = { ...this.base, ...p };
  }
  setContext(p: Record<string, Value>) {
    this.ctx = { ...this.ctx, ...p };
  }

  daysSinceInstall(): number | undefined {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(this.get(INSTALL_KEY) ?? '');
    if (!m) return undefined;
    const t = new Date(this.now());
    const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    return Math.max(0, Math.round((today.getTime() - new Date(+m[1], +m[2] - 1, +m[3]).getTime()) / 86400000));
  }

  /**
   * The first open since the statistics exist. A new install sends `first_open` once; an install from before
   * (its settings were already saved) gets no `first_open` and no days_since_install.
   */
  markInstall(returning: boolean) {
    if (!this.active || this.get(INSTALL_KEY)) return;
    this.set(INSTALL_KEY, returning ? 'before' : dayKey(this.now()));
    if (!returning) this.track('first_open');
  }

  track(event: string, props: Props = {}) {
    if (!this.isEnabled()) return;
    const clean: Record<string, Value> = {};
    for (const [k, v] of Object.entries(props)) if (v !== undefined) clean[k] = v;
    const days = this.daysSinceInstall();
    const properties: Record<string, Value> = {
      ...this.base,
      ...this.ctx,
      ...(days === undefined ? {} : { days_since_install: days }),
      ...clean,
      $lib: 'luach-mini',
      $geoip_disable: true,
      $process_person_profile: false,
    };
    const item: QueuedEvent = { event, properties, timestamp: new Date(this.now()).toISOString(), distinct_id: this.ensureId(), uuid: uuid() };
    if (this.env.mode === 'debug') this.env.log?.('[telemetry]', event, properties);
    this.saveQueue([...this.queue(), item]);
  }

  /** an event at most once per app session (a repeated failure, say) */
  trackOnce(key: string, event: string, props?: Props) {
    if (this.once.has(key)) return;
    this.once.add(key);
    this.track(event, props);
  }

  /** a screen; the same screen again within two seconds is one view */
  screen(name: string) {
    const t = this.now();
    if (name === this.lastScreen && t - this.lastScreenAt < SCREEN_DEDUPE) return;
    this.lastScreen = name;
    this.lastScreenAt = t;
    this.track('screen_view', { screen: name });
  }

  /** an uncaught error: its message scrubbed, at most MAX_ERRORS a session */
  error(message: unknown, where: string) {
    if (!this.isEnabled() || this.errors >= MAX_ERRORS) return;
    this.errors++;
    this.track('app_error', { message: scrub(message), where });
  }

  private body(batch: QueuedEvent[]) {
    return JSON.stringify({ api_key: API_KEY, batch });
  }

  /** Send what waits, in batches. Never throws; a failed batch stays for the next time. */
  async flush(keepalive = false): Promise<void> {
    if (!this.isEnabled() || this.sending) return;
    this.sending = true;
    try {
      for (let round = 0; round < 5; round++) {
        const batch = this.queue().slice(0, BATCH);
        if (!batch.length) break;
        if (this.env.mode === 'debug') this.env.log?.('[telemetry] batch', batch.length, batch);
        else await this.env.post(this.body(batch), keepalive);
        // turned off meanwhile: the queue is already gone, leave it gone
        if (!this.isEnabled()) break;
        const sent = new Set(batch.map((e) => e.uuid));
        this.saveQueue(this.queue().filter((e) => !sent.has(e.uuid)));
      }
    } catch {
      /* offline or refused: try again on the next flush */
    } finally {
      this.sending = false;
    }
  }

  /** The Settings switch. Off: one `analytics_off`, then the id and the queue are deleted. On: a new id. */
  setEnabled(on: boolean) {
    if (on === this.enabled) return;
    if (on) {
      this.enabled = true;
      this.track('setting_changed', { key: 'analytics', value: true });
      void this.flush();
      return;
    }
    if (!this.isEnabled()) {
      this.enabled = false;
      return;
    }
    this.track('analytics_off');
    const last = this.queue().filter((e) => e.event === 'analytics_off').slice(-1);
    this.enabled = false;
    this.del(QUEUE_KEY);
    this.del(ID_KEY);
    if (!last.length) return;
    if (this.env.mode === 'debug') {
      this.env.log?.('[telemetry] batch', 1, last);
      return;
    }
    try {
      this.env.post(this.body(last), true).catch(() => {});
    } catch {
      /* ignore */
    }
  }
}

/* ---------------- the app's one instance ---------------- */

declare const __APP_VERSION__: string | undefined;

let tm: Telemetry | null = null;
type OpenHint = { source: 'notification' | 'widget'; kind?: string; widget?: string };
let hint: OpenHint | null = null;
let openTimer: ReturnType<typeof setTimeout> | undefined;
let opening = false;
let bgAt: number | null = null;
/** set at launch: whether the install is from before the statistics (see Telemetry.markInstall) */
let installCheck: boolean | null = null;
let launchProbe: (() => Promise<OpenHint | null>) | null = null;
let snapshot: (() => Props) | null = null;

export const track = (event: string, props?: Props) => tm?.track(event, props);
export const trackOnce = (key: string, event: string, props?: Props) => tm?.trackOnce(key, event, props);
export const trackScreen = (screen: string) => tm?.screen(screen);
/** properties sent with every event (language, theme, the kind of place…) */
export const setTelemetryContext = (p: Record<string, Value>) => tm?.setContext(p);
/** the Settings switch */
export const setAnalytics = (on: boolean) => tm?.setEnabled(on);
/** false on the web build, where there is nothing to switch */
export const telemetryActive = () => !!tm;
/** a few non-personal facts sent with app_open (counts and switches) */
export const setOpenSnapshot = (f: () => Props) => {
  snapshot = f;
};
/** Android: asks the app whether the last launch came from a home-screen widget (lib/native.ts) */
export const setLaunchProbe = (f: () => Promise<OpenHint | null>) => {
  launchProbe = f;
};

/** a local notification was tapped: the open it causes is counted as source 'notification' */
export function noteNotificationOpen(kind: string | null) {
  hint = { source: 'notification', ...(kind ? { kind } : {}) };
  if (!opening) scheduleOpen(null, 400);
}

/** Decide the open a moment later, once a notification tap or a widget launch has had time to say so */
function scheduleOpen(fallback: 'icon' | 'resume' | null, delay: number) {
  if (!tm) return;
  clearTimeout(openTimer);
  opening = true;
  openTimer = setTimeout(async () => {
    // the first open since launch: first_open (new installs) before app_open, once the app has rendered,
    // so it carries the language, the place and the rest of the context
    if (installCheck !== null) {
      tm?.markInstall(installCheck);
      installCheck = null;
    }
    let widget: OpenHint | null = null;
    try {
      widget = launchProbe ? await launchProbe() : null;
    } catch {
      widget = null;
    }
    const src = hint ?? widget ?? (fallback ? { source: fallback } : null);
    hint = null;
    opening = false;
    if (src) tm?.track('app_open', { ...src, ...(snapshot?.() ?? {}) });
    void tm?.flush();
  }, delay);
}

function background() {
  if (bgAt === null) bgAt = Date.now();
  void tm?.flush(true);
}
function foreground() {
  if (bgAt === null) return;
  const gap = Date.now() - bgAt;
  bgAt = null;
  scheduleOpen(gap >= RESUME_GAP ? 'resume' : null, 1000);
}

function safeStorage(): KV | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * Start the statistics (main.tsx, before the first render). `enabled` is the saved switch; `returning` says the
 * app had saved settings before this launch (an install from before the statistics existed).
 */
export function initTelemetry(o: { enabled: boolean; returning: boolean }) {
  const native = Capacitor.isNativePlatform();
  const mode = modeFor(native, !!import.meta.env?.DEV, typeof location === 'undefined' ? '' : location.search);
  if (mode === 'silent') return;
  tm = new Telemetry(
    {
      mode,
      storage: safeStorage(),
      post: (body, keepalive) =>
        // a CORS-safe content type and no-cors: no preflight, and nothing to read back; a network failure rejects
        fetch(POSTHOG_BATCH_URL, { method: 'POST', mode: 'no-cors', keepalive, headers: { 'Content-Type': 'text/plain' }, body }),
      log: (...a) => console.log(...a),
    },
    o.enabled,
  );
  tm.setBase({
    platform: native ? Capacitor.getPlatform() : 'web',
    app_version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev',
  });

  window.addEventListener('error', (e) => tm?.error(e.message, 'error'));
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason as { message?: unknown } | undefined;
    tm?.error(r && typeof r === 'object' && 'message' in r ? r.message : r, 'promise');
  });
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? background() : foreground()));
  window.addEventListener('luachi:pause', background);
  window.addEventListener('luachi:resume', foreground);
  setInterval(() => {
    if (document.visibilityState === 'visible') void tm?.flush();
  }, FLUSH_EVERY);

  void (async () => {
    if (native) {
      try {
        const { App } = await import('@capacitor/app');
        const info = await App.getInfo();
        tm?.setBase({ app_version: info.version, app_build: info.build });
      } catch {
        /* keep the build's version */
      }
    }
    installCheck = o.returning;
    scheduleOpen('icon', 1500);
  })();
}
