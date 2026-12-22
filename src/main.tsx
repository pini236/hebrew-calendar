import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@fontsource/suez-one/hebrew-400.css';
import '@fontsource/suez-one/latin-400.css';
import '@fontsource/miriam-libre/hebrew-400.css';
import '@fontsource/miriam-libre/hebrew-700.css';
import '@fontsource/miriam-libre/latin-400.css';
import '@fontsource/miriam-libre/latin-700.css';
import './styles/base.css';
import './styles/today.css';
import './styles/month.css';
import './styles/zmanim.css';
import './styles/screens.css';
import { Capacitor } from '@capacitor/core';
import { initNative } from './lib/native';
import { initTelemetry } from './lib/telemetry';
import { SETTINGS_KEY } from './lib/store';

declare const __PWA__: boolean;

document.documentElement.lang = 'he';
document.documentElement.dir = 'rtl';

// anonymous usage statistics (Android / iPhone only; lib/telemetry.ts), started before the app saves its settings,
// so an install from before the statistics existed is told apart from a new one
{
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(SETTINGS_KEY);
  } catch {
    /* storage unavailable */
  }
  let enabled = true;
  try {
    enabled = (JSON.parse(saved || '{}') as { analytics?: unknown }).analytics !== false;
  } catch {
    /* unreadable settings: the default */
  }
  initTelemetry({ enabled, returning: saved !== null });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// offline support + installable app (skipped in the single-file preview build)
if (Capacitor.isNativePlatform()) {
  initNative();
} else if (__PWA__ && 'serviceWorker' in navigator) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {});
}
