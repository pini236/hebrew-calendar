import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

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
      outDir: single ? 'dist-single' : native ? 'dist-native' : 'dist',
      assetsInlineLimit: single ? 100_000_000 : 4096,
    },
    plugins: [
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
              theme_color: '#F5F4F0',
              background_color: '#1E5A45',
              display: 'standalone',
              start_url: '.',
              icons: [
                { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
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
