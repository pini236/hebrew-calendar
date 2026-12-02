// The picture WhatsApp, Telegram and Facebook show when the app's link is shared (public/share-v5.png, 1200×630; a new name when it changes, since WhatsApp keeps the old picture):
// the icon, the name and a line, beside two phones: the month in light (from the store screenshots) and a dark home
// screen with the Omer widget on it (from its design preview). Run after npm run screenshots: node scripts/build-share-image.mjs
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
.phone{position:absolute;top:60px;width:300px;height:652px;border-radius:44px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35),0 0 0 2px rgba(0,0,0,.2)}
.phone img{width:100%;height:100%;display:block;object-fit:cover;object-position:top}
.home{background:radial-gradient(120% 60% at 70% 8%,#3a4d7a 0%,rgba(58,77,122,0) 60%),radial-gradient(90% 50% at 10% 95%,#3b2a4d 0%,rgba(59,42,77,0) 70%),linear-gradient(180deg,#18223d 0%,#0c1224 100%);display:flex;flex-direction:column;align-items:center;font-family:A;color:#eef1f8}
.home .clock{margin-top:72px;font-family:Roboto,'DejaVu Sans',system-ui,sans-serif;font-size:62px;font-weight:300;letter-spacing:1px;line-height:1}
.home .date{margin-top:8px;font-size:15px;opacity:.85}
.home .w{margin-top:40px;width:256px;border-radius:24px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.home .w img{width:100%;height:auto;display:block}
.home .app{margin-top:28px;align-self:flex-end;margin-inline-start:26px;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px}
.home .app img{width:52px;height:52px;border-radius:14px;object-fit:cover}
.a{left:350px;transform:rotate(-3deg)}
.b{left:36px;top:84px;transform:rotate(3deg)}
</style></head><body>
<div class="phone b home">
  <span class="clock">20:41</span>
  <span class="date">יום שני, 24 במאי</span>
  <div class="w"><img src="${png('design/omer/widget-v2-counted-dark-plain.png')}" data-crop="268,91,742,490"></div>
  <div class="app"><img src="${png('assets/icon-only.png')}"><span>לוח יהודי</span></div>
</div>
<div class="phone a">${crop(shot('3-month'))}</div>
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
  }
  for (const img of document.querySelectorAll('img')) await img.decode();
  await document.fonts.ready;
});
await page.screenshot({ path: 'public/share-v5.png' });
await browser.close();
console.log('public/share-v5.png');
