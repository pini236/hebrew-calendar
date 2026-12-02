// The picture WhatsApp, Telegram and Facebook show when the app's link is shared (public/share-v3.png, 1200×630; a new name when it changes, since WhatsApp keeps the old picture):
// the icon, the name and a line, beside the app itself (the month from the store screenshots, and the Omer
// widget from its design preview). Run after npm run screenshots: node scripts/build-share-image.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const GREEN = '#1E5A45';
const CREAM = '#F6F0E2';
const font = (p) => `data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/${p}`).toString('base64')}`;
const png = (p) => `data:image/png;base64,${readFileSync(p).toString('base64')}`;
// the store screenshots are framed: the app sits at 110 px from the sides, 470 from the top, 110 from the bottom
// (cropped here with a canvas, then drawn as an <img> once loaded)
const shot = (name) => png(`store/screenshots/ios-${name}.png`);
const crop = (src) => `<img data-src="${src}">`;

const html = `<!doctype html><html dir="rtl" lang="he"><head><meta charset="utf-8"><style>
@font-face{font-family:F;font-weight:500;src:url(${font('frank-ruhl-libre/files/frank-ruhl-libre-hebrew-500-normal.woff2')})}
@font-face{font-family:A;font-weight:400;src:url(${font('ibm-plex-sans-hebrew/files/ibm-plex-sans-hebrew-hebrew-400-normal.woff2')})}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:${GREEN};color:${CREAM};overflow:hidden;position:relative;font-family:A}
.text{position:absolute;right:84px;top:0;bottom:0;width:500px;display:flex;flex-direction:column;justify-content:center;gap:22px}
.icon{width:112px;height:112px;border-radius:26px;box-shadow:0 10px 30px rgba(0,0,0,.25)}
h1{font:500 104px/1 F}
p{font-size:34px;line-height:1.35;opacity:.86}
.free{font-size:28px;opacity:.75}
.phone{position:absolute;left:150px;top:40px;width:300px;height:652px;border-radius:44px;overflow:hidden;transform:rotate(-3deg);box-shadow:0 18px 50px rgba(0,0,0,.35),0 0 0 2px rgba(0,0,0,.2)}
.phone img{width:100%;height:100%;display:block;object-fit:cover;object-position:top}
.widget{position:absolute;left:36px;top:404px;width:340px;border-radius:26px;overflow:hidden;transform:rotate(2deg);box-shadow:0 18px 44px rgba(0,0,0,.4)}
.widget img{width:100%;display:block}
</style></head><body>
<div class="phone">${crop(shot('3-month'))}</div>
<div class="widget"><img src="${png('design/omer/widget-v2-counted-light-plain.png')}" data-crop="272,95,734,482"></div>
<div class="text">
  <img class="icon" src="${png('assets/icon-only.png')}">
  <h1>לוח יהודי</h1>
  <p>לוח עברי ולועזי, זמני היום,<br>שבת, חגים וספירת העומר</p>
  <span class="free">חינם · בלי פרסומות</span>
</div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(async () => {
  // each screenshot without its frame: the app is 1100×2288 at (110, 470)
  for (const img of document.querySelectorAll('img[data-src]')) {
    const src = new Image();
    src.src = img.dataset.src;
    await src.decode();
    const cv = document.createElement('canvas');
    cv.width = 1100;
    cv.height = 2288;
    cv.getContext('2d').drawImage(src, 110, 470, 1100, 2288, 0, 0, 1100, 2288);
    img.src = cv.toDataURL();
    await img.decode();
  }
  // the Omer widget, cut out of its preview (x, y, w, h)
  for (const img of document.querySelectorAll('img[data-crop]')) {
    await img.decode();
    const [x, y, w, h] = img.dataset.crop.split(',').map(Number);
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    cv.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h);
    img.removeAttribute('data-crop');
    img.src = cv.toDataURL();
    await img.decode();
  }
  await document.fonts.ready;
});
await page.screenshot({ path: 'public/share-v3.png' });
await browser.close();
console.log('public/share-v3.png');
