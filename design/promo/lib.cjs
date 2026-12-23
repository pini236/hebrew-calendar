// Shared by the promo scripts: Playwright, the app's fonts as data URLs, and the work folder.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), '/opt/node-tools/node_modules', '/opt/node22/lib/node_modules'] }));
const ROOT = path.resolve(__dirname, '../..');
const WORK = process.env.PROMO_WORK || path.join(ROOT, 'design/promo/work');
const b64 = (p) => fs.readFileSync(path.join(ROOT, p)).toString('base64');
const face = (fam, w, p, r = '') => `@font-face{font-family:${fam};font-weight:${w};src:url(data:font/woff2;base64,${b64(p)})${r}}`;
const M = 'node_modules/@fontsource';
const G = ';unicode-range:U+05F3-05F4';
const FONTS = [
  ...[500, 700, 900].flatMap((w) => [face('F', w, `${M}/frank-ruhl-libre/files/frank-ruhl-libre-hebrew-${w}-normal.woff2`), face('GF', w, 'src/fonts/geresh-serif.woff2', G)]),
  ...[400, 500, 600].flatMap((w) => [
    face('P', w, `${M}/ibm-plex-sans-hebrew/files/ibm-plex-sans-hebrew-hebrew-${w}-normal.woff2`),
    face('PL', w, `${M}/ibm-plex-sans-hebrew/files/ibm-plex-sans-hebrew-latin-${w}-normal.woff2`),
    face('GP', w, 'src/fonts/geresh-sans.woff2', G),
  ]),
].join('\n');
const SERIF = 'GF,F,PL';
const SANS = 'GP,PL,P,"Noto Color Emoji"';
const ICON = `data:image/png;base64,${b64('assets/icon-only.png')}`;
module.exports = { chromium, fs, path, ROOT, WORK, FONTS, SERIF, SANS, ICON };
