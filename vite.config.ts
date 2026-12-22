import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

/**
 * Astryx's stylesheets for the phones the apps support (iOS 15, Android 7 WebViews):
 * - `@scope` needs Safari 17.4 / Chrome 118. The theme sits on <html> only, so the scope's root is written out instead;
 *   :where() keeps the specificity @scope would have given.
 * - light-dark() is lowered by the minifier (build.cssTarget below).
 * - the neutral theme's Google Fonts import is dropped: the app's fonts are bundled and it makes no outside requests.
 */
function astryxForOldPhones(): Plugin {
  return {
    name: 'astryx-for-old-phones',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0];
      if (/theme-neutral[\\/]fonts\.css$/.test(file) || /themes[\\/][\w-]+[\\/][\w-]+\.fonts\.css$/.test(file)) return { code: '', map: null };
      if (!file.endsWith('.css') || !code.includes('@scope')) return null;
      return { code: unscope(code), map: null };
    },
  };
}

/** `@scope (root) to (limit) { :scope {…} a {…} }` → `root {…} :where(root) a {…}` (native nesting is not used in these files) */
function unscope(css: string): string {
  let out = '';
  let i = 0;
  for (;;) {
    const at = css.indexOf('@scope', i);
    if (at < 0) return out + css.slice(i);
    out += css.slice(i, at);
    const open = css.indexOf('{', at);
    const root = /@scope\s*\(([^)]*)\)/.exec(css.slice(at, open))![1];
    let depth = 1;
    let end = open + 1;
    while (depth) {
      if (css[end] === '{') depth++;
      else if (css[end] === '}') depth--;
      end++;
    }
    out += scopeRules(css.slice(open + 1, end - 1), root);
    i = end;
  }
}
function scopeRules(body: string, root: string): string {
  let out = '';
  let i = 0;
  while (i < body.length) {
    const open = body.indexOf('{', i);
    if (open < 0) return out + body.slice(i);
    let depth = 1;
    let end = open + 1;
    while (depth) {
      if (body[end] === '{') depth++;
      else if (body[end] === '}') depth--;
      end++;
    }
    const head = body.slice(i, open);
    const comments = (head.match(/\/\*[\s\S]*?\*\//g) || []).join('');
    const sel = head.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    const inner = body.slice(open + 1, end - 1);
    out += comments;
    if (sel.startsWith('@')) out += `${sel} {${scopeRules(inner, root)}}`;
    else {
      // commas inside :is()/:where() don't separate selectors
      const parts = sel.split(/,(?![^(]*\))/).map((s) => s.trim());
      out += `${parts.map((s) => (s.includes(':scope') ? s.replace(/:scope/g, root) : `:where(${root}) ${s}`)).join(', ')} {${inner}}\n`;
    }
    i = end;
  }
  return out;
}

// mode "single" builds one self-contained HTML file (used for quick previews);
// the default build is an installable, offline-capable PWA.
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  const native = mode === 'native'; // web assets bundled into the Android / iOS apps
  return {
    base: process.env.BASE_PATH || './',
    define: {
      __SINGLE__: JSON.stringify(single),
      __PWA__: JSON.stringify(!single && !native),
      // the usage statistics' app_version off the phone (dev); the apps send their store version (App.getInfo)
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version || 'dev'),
    },
    build: {
      cssTarget: ['ios15.4', 'chrome105'],
      outDir: single ? 'dist-single' : native ? 'dist-native' : 'dist',
      assetsInlineLimit: single ? 100_000_000 : 4096,
    },
    plugins: [
      astryxForOldPhones(),
      react(),
      single
        ? viteSingleFile()
        : native
          ? null
          : VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['icon.svg'],
            manifest: {
              name: 'לוח עברי לועזי',
              short_name: 'לוח עברי לועזי',
              description: 'יומן עברי-לועזי עם זמני היום, חגים ואירועים אישיים',
              lang: 'he',
              dir: 'rtl',
              theme_color: '#17409B',
              background_color: '#17409B',
              display: 'standalone',
              start_url: '.',
              icons: [
                { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
              // the share page (app/) and its picture are for people who don't have the app yet: not part of it
              globIgnores: ['app/**', 'share*.png', 'support.html'],
              navigateFallbackDenylist: [/\/app\/?$/, /\/privacy\.html$/, /\/support\.html$/],
              runtimeCaching: [
                // pictures that load only when needed (the Chanukah card's scene): kept once seen, for offline
                {
                  urlPattern: ({ url }) => url.pathname.includes('/assets/') && url.pathname.endsWith('.webp'),
                  handler: 'CacheFirst',
                  options: { cacheName: 'season-pictures', expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 400 } },
                },
                {
                  urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'google-fonts',
                    expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
                    cacheableResponse: { statuses: [0, 200] },
                  },
                },
              ],
            },
          }),
    ],
  };
});
