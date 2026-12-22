// The app's icon and splash, from one drawing: a calendar page in two halves, the first of the month in both its
// calendars, א and 1. Writes public/, assets/, the Android mipmaps and splashes and the iOS asset catalogs.
// Run: node scripts/icon/build.mjs   (the letters' outlines: scripts/icon/glyphs.py)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const FIELD = '#17409B';
const GOLD = '#F2B01E';
const PAGE = '#FFFFFF';
const GLYPHS = JSON.parse(readFileSync('scripts/icon/glyphs.json', 'utf8'));

const glyph = (name, cx, cy, h) => {
  const { d, box } = GLYPHS[name];
  const k = h / (box[3] - box[1]);
  return `<path fill="${FIELD}" transform="translate(${cx} ${cy}) scale(${k.toFixed(5)}) translate(${-(box[0] + box[2]) / 2} ${-(box[1] + box[3]) / 2})" d="${d}"/>`;
};
const ring = (x) => `<rect x="${x - 19}" y="50" width="38" height="96" rx="19" fill="${FIELD}"/><rect x="${x - 9}" y="60" width="18" height="76" rx="9" fill="${PAGE}"/>`;
/** the mark in a 512 square: read from the right, the Hebrew half first */
const mark = () => `<path fill="${PAGE}" d="M256 98h146a48 48 0 0 1 48 48v252a48 48 0 0 1-48 48H256z"/><path fill="${GOLD}" d="M256 98H110a48 48 0 0 0-48 48v252a48 48 0 0 0 48 48h146z"/>${glyph('alef', 352, 290, 158)}${glyph('one', 160, 290, 158)}${ring(160)}${ring(352)}`;
const svg = (inner, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" ${extra}>${inner}</svg>`;
const ground = (r = 0) => `<rect width="512" height="512" rx="${r}" fill="${FIELD}"/>`;

const FULL = svg(ground() + mark());
const TILE = svg(ground(112) + mark());
const ROUND = svg(`<circle cx="256" cy="256" r="256" fill="${FIELD}"/>` + mark());
// maskable: everything inside the safe circle (80%)
const MASK = svg(ground() + `<g transform="translate(256 256) scale(.88) translate(-256 -256)">${mark()}</g>`);
const FORE = svg(`<g transform="translate(256 256) scale(.68) translate(-256 -256)">${mark()}</g>`);
const GROUND = svg(ground());
/** splash: the mark small on the field; at night the field is deeper */
const splash = (w, h, dark) => {
  const s = Math.min(w, h) * 0.34;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${dark ? '#0B1024' : FIELD}"/><svg x="${(w - s) / 2}" y="${(h - s) / 2}" width="${s}" height="${s}" viewBox="0 0 512 512">${mark()}</svg></svg>`;
};

writeFileSync('public/icon.svg', TILE + '\n');
const browser = await chromium.launch();
const page = await browser.newPage();
async function png(path, w, h, art) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<style>body{margin:0}svg{display:block}body>svg{width:${w}px;height:${h}px}</style>${art}`);
  await page.screenshot({ path, omitBackground: true });
}
await png('public/icon-192.png', 192, 192, FULL);
await png('public/icon-512.png', 512, 512, FULL);
await png('public/icon-maskable-512.png', 512, 512, MASK);
await png('assets/icon-only.png', 1024, 1024, FULL);
await png('assets/icon-background.png', 1024, 1024, GROUND);
await png('assets/icon-foreground.png', 1024, 1024, FORE);
await png('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024, 1024, FULL);
const RES = 'android/app/src/main/res';
for (const [q, s] of [['ldpi', 36], ['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  await png(`${RES}/mipmap-${q}/ic_launcher.png`, s, s, TILE);
  await png(`${RES}/mipmap-${q}/ic_launcher_round.png`, s, s, ROUND);
  await png(`${RES}/mipmap-${q}/ic_launcher_background.png`, s, s, GROUND);
  await png(`${RES}/mipmap-${q}/ic_launcher_foreground.png`, s, s, FORE);
}
// every splash keeps the size it has
const old = execSync(`git ls-files -z '${RES}/drawable*/splash.png' 'ios/App/App/Assets.xcassets/Splash.imageset/*.png' 'assets/splash*.png'`).toString().split('\0').filter(Boolean);
for (const f of old) {
  const b = readFileSync(f);
  await png(f, b.readUInt32BE(16), b.readUInt32BE(20), splash(b.readUInt32BE(16), b.readUInt32BE(20), /night|dark/.test(f)));
}
await browser.close();
// the app draws opaque icons for iOS: no alpha channel is allowed there
execSync(`python3 -c "from PIL import Image;p='ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png';Image.open(p).convert('RGB').save(p)"`);
console.log('icon and', old.length, 'splashes');
