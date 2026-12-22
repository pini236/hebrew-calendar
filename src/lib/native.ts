import { Capacitor, registerPlugin } from '@capacitor/core';
import { ACTION_TYPES, CHANNELS, IOS_LIMIT, groupOf, type Group, type PlannedNotification } from './alerts';
import { noteNotificationOpen, setLaunchProbe, track } from './telemetry';

export const isNative = () => Capacitor.isNativePlatform();

/** One-time native setup: status bar, and a "resume" event the app listens to */
export async function initNative() {
  document.documentElement.classList.add('native');
  // the status bar is set by the app once the theme is known (App.tsx)
  try {
    const { App } = await import('@capacitor/app');
    App.addListener('resume', () => window.dispatchEvent(new Event('luachi:resume')));
    App.addListener('pause', () => window.dispatchEvent(new Event('luachi:pause')));
  } catch {
    /* ignore */
  }
  // a tapped notification can name a screen to open (PlannedNotification.extra.screen)
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
      noteNotificationOpen(groupOf(a.notification.id));
      // "הנחתי" on a tefillin reminder: no more tefillin reminders that day
      const day = (a.notification.extra as { tefillinDay?: unknown } | undefined)?.tefillinDay;
      if (a.actionId === 'done' && typeof day === 'string') markTefillin(day);
      const screen = (a.notification.extra as { screen?: unknown } | undefined)?.screen;
      if (typeof screen === 'string') requestOpen(screen);
    });
  } catch {
    /* notifications plugin unavailable */
  }
  // the usage statistics ask whether a launch came from a home-screen widget (Android)
  setLaunchProbe(launchSource);
}

/* ---------------- opening a screen from outside (a tapped notification, a season card) ---------------- */

let pendingTefillin: string | null = null;
/** The day "הנחתי" was tapped on a notification; App.tsx listens for 'luachi:tefillin', and takes one that came before it was ready */
function markTefillin(day: string) {
  pendingTefillin = day;
  window.dispatchEvent(new CustomEvent('luachi:tefillin', { detail: day }));
}
export function takePendingTefillin() {
  const d = pendingTefillin;
  pendingTefillin = null;
  return d;
}

let pendingOpen: string | null = null;
/** Ask the app to open a screen; App.tsx listens for 'luachi:open', and takes one that came before it was ready */
export function requestOpen(screen: string) {
  pendingOpen = screen;
  window.dispatchEvent(new CustomEvent('luachi:open', { detail: screen }));
}
export function takePendingOpen() {
  const s = pendingOpen;
  pendingOpen = null;
  return s;
}

/** The status bar in the colour behind it (#rrggbb): light icons over a dark page or the day's field, dark icons on the light one */
export async function setStatusBar(dark: boolean, color: string) {
  if (!isNative()) return;
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
    if (Capacitor.getPlatform() === 'android') await StatusBar.setBackgroundColor({ color });
  } catch {
    /* status bar plugin unavailable */
  }
}

/* ---------------- local notifications ---------------- */

export async function notificationPermission(request: boolean): Promise<'granted' | 'denied' | 'prompt'> {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  let p = await LocalNotifications.checkPermissions();
  if (p.display !== 'granted' && request) {
    p = await LocalNotifications.requestPermissions();
    track('notification_permission', { result: p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt' });
  }
  return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt';
}

let channelsMade = false;
let actionsMade = false;
async function ensureChannels() {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  if (!actionsMade) {
    // the "הנחתי" button; it opens the app, so the app can drop that day's follow-up
    const t = ACTION_TYPES.tefillin;
    await LocalNotifications.registerActionTypes({ types: [{ id: t.id, actions: t.actions.map((a) => ({ ...a, foreground: true })) }] }).catch(() => {});
    actionsMade = true;
  }
  if (channelsMade || Capacitor.getPlatform() !== 'android') return;
  for (const [id, c] of Object.entries(CHANNELS)) {
    await LocalNotifications.createChannel({ id, name: c.name, description: c.description, importance: 4, visibility: 1 });
  }
  channelsMade = true;
}

/** Cancel the pending notifications of some groups (every group of the app when omitted) */
export async function cancelGroups(groups?: Group[]) {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const pending = await LocalNotifications.getPending();
  const mine = pending.notifications.filter((n) => {
    const g = groupOf(n.id);
    return g !== null && (!groups || groups.includes(g));
  });
  if (mine.length) await LocalNotifications.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
}

let syncing: Promise<number> = Promise.resolve(0);

/**
 * Make the pending notifications exactly `list` (already within the iOS budget, see lib/alerts.ts).
 * Does nothing without notification permission: the app asks for it only when the user switches an alert on.
 * Calls run one after another, so two quick changes can't interleave their cancel / schedule steps.
 */
export function syncNotifications(list: PlannedNotification[]): Promise<number> {
  syncing = syncing
    .catch(() => 0)
    .then(async () => {
      if ((await notificationPermission(false)) !== 'granted') return 0;
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      await ensureChannels();
      await cancelGroups();
      const now = Date.now();
      const future = list.filter((a) => a.at.getTime() > now + 30000).slice(0, IOS_LIMIT);
      if (!future.length) return 0;
      await LocalNotifications.schedule({
        notifications: future.map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          largeBody: a.body,
          channelId: a.channel,
          ...(a.extra ? { extra: a.extra } : {}),
          ...(a.actionType ? { actionTypeId: a.actionType } : {}),
          schedule: { at: a.at, allowWhileIdle: true },
          // inexact on Android: may arrive a few minutes late, but needs no special "alarms" permission
          isExactNotification: false,
        })),
      });
      return future.length;
    });
  return syncing;
}

/* ---------------- location ---------------- */

export async function nativePosition() {
  const { Geolocation } = await import('@capacitor/geolocation');
  const perm = await Geolocation.requestPermissions({ permissions: ['coarseLocation'] }).catch(() => null);
  if (perm && perm.coarseLocation === 'denied' && perm.location === 'denied') throw new Error('denied');
  const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
  return pos.coords;
}

/* ---------------- sharing a file (backup export) ---------------- */

export async function shareTextFile(filename: string, data: string, title: string) {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');
  const res = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title, files: [res.uri] });
}

/* ---------------- home-screen widget (Android) ---------------- */

interface LuachWidgetPlugin {
  setData(o: { json: string }): Promise<void>;
  /** Android 8+: the launcher can pin a widget for us (it asks the user) */
  canPin(): Promise<{ value: boolean }>;
  /** ask the launcher to add the Omer widget; resolves once the request is shown */
  pinOmer(): Promise<{ value: boolean }>;
  /** where the last launch or return came from, once: 'widget' (with which one) or '' */
  takeLaunchSource(): Promise<{ source: string; widget?: string }>;
}
let widgetPlugin: LuachWidgetPlugin | null = null;

/** Hand the precomputed widget data to the native widget (Android only for now). */
export async function pushWidget(json: string) {
  if (Capacitor.getPlatform() !== 'android') return;
  await widgetBridge().setData({ json });
}

function widgetBridge() {
  if (!widgetPlugin) widgetPlugin = registerPlugin<LuachWidgetPlugin>('LuachWidget');
  return widgetPlugin;
}
/** The Omer widget can be added from the app (Android 8+ with a launcher that supports it) */
export async function canPinOmerWidget(): Promise<boolean> {
  if (Capacitor.getPlatform() !== 'android') return false;
  try {
    return (await widgetBridge().canPin()).value;
  } catch {
    return false;
  }
}
export async function pinOmerWidget(): Promise<boolean> {
  try {
    return (await widgetBridge().pinOmer()).value;
  } catch {
    return false;
  }
}

/** Android: the app was opened from a home-screen widget (its tap carries a marker; read once) */
async function launchSource(): Promise<{ source: 'widget'; widget?: string } | null> {
  if (Capacitor.getPlatform() !== 'android') return null;
  try {
    const r = await widgetBridge().takeLaunchSource();
    return r.source === 'widget' ? { source: 'widget', ...(r.widget ? { widget: r.widget } : {}) } : null;
  } catch {
    return null; // an app build from before the marker
  }
}
