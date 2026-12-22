// The app's icon and splash, from one drawing: the full moon of the 15th (ט״ו) in front of the sun, the two clocks of a
// Hebrew-Gregorian calendar. Writes public/, assets/, the Android mipmaps and splashes and the iOS asset catalogs.
// Run: node scripts/icon/build.mjs   (the letters' outlines: scripts/icon/glyphs.py)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const FIELD = '#17409B';
const SUN = '#F2B01E';
const MOON = '#FFFFFF';
const { d, box } = JSON.parse(readFileSync('scripts/icon/tet-vav.json', 'utf8'));
const [x0, y0, x1, y1] = box;

/** the mark in a 512 square, `ground` the colour that parts the moon from the sun */
const letters = (cx, cy, w, fill) => {
  const k = w / (x1 - x0);
  return `<path fill="${fill}" transform="translate(${cx} ${cy}) scale(${k.toFixed(5)}) translate(${-(x0 + x1) / 2} ${-(y0 + y1) / 2})" d="${d}"/>`;
};
const mark = (id = 'm') => `<mask id="${id}"><rect width="512" height="512" fill="#fff"/><circle cx="287" cy="287" r="164" fill="#000"/></mask>
<circle cx="215" cy="215" r="142" fill="${SUN}" mask="url(#${id})"/><circle cx="287" cy="287" r="148" fill="${MOON}"/>${letters(287, 290, 214, FIELD)}`;
const svg = (inner, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" ${extra}>${inner}</svg>`;
const ground = (r = 0) => `<rect width="512" height="512" rx="${r}" fill="${FIELD}"/>`;

const FULL = svg(ground() + mark());
const TILE = svg(ground(112) + mark());
const ROUND = svg(`<circle cx="256" cy="256" r="256" fill="${FIELD}"/>` + mark());
// maskable: everything inside the safe circle (80%)
const MASK = svg(ground() + `<g transform="translate(256 256) scale(.86) translate(-256 -256)">${mark()}</g>`);
const FORE = svg(`<g transform="translate(256 256) scale(.9) translate(-256 -256)">${mark()}</g>`);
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
