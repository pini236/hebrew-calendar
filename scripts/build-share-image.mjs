// The picture WhatsApp, Telegram and Facebook show when the app's link is shared (public/share-v7.png, 1200×630; a new name when it changes, since WhatsApp keeps the old picture):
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
h1{font:500 84px/1.05 F}
p{font-size:34px;line-height:1.35;opacity:.86}
.free{font-size:28px;opacity:.75}
.phone{position:absolute;top:60px;width:300px;height:652px;border-radius:44px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35),0 0 0 2px rgba(0,0,0,.2)}
.phone img{width:100%;height:100%;display:block;object-fit:cover;object-position:top}
.home{position:absolute;overflow:hidden;font-family:A;color:#eef1f8;background:#0d1426}
.home .wall{position:absolute;inset:-40px;background:
  radial-gradient(55% 38% at 78% 18%,#4b5fa6 0%,rgba(75,95,166,0) 100%),
  radial-gradient(60% 40% at 12% 52%,#2f6f78 0%,rgba(47,111,120,0) 100%),
  radial-gradient(70% 45% at 70% 92%,#5a3a78 0%,rgba(90,58,120,0) 100%),
  linear-gradient(170deg,#1a2342 0%,#0c1223 100%);filter:blur(8px)}
.home>*:not(.wall){position:relative}
.home .status{display:flex;justify-content:space-between;align-items:center;height:30px;padding:6px 22px 0;font:500 12px/1 Roboto,'DejaVu Sans',sans-serif}
.home .status svg{display:block}
.home .sys{display:flex;gap:5px;align-items:center}
.home .glance{margin:30px 22px 0;font-size:17px;line-height:1.25}
.home .glance small{display:block;font-size:12px;opacity:.75;margin-top:3px}
.home .w{margin:22px 12px 0;border-radius:22px;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,.35)}
.home .w img{width:100%;height:auto;display:block}
.home .row{display:flex;justify-content:space-around;padding:0 10px}
.home .grid{margin-top:34px}
.home .dock{margin-top:26px}
.home .ic{width:62px;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:10.5px;color:#e9ecf5}
.home .ic i{width:44px;height:44px;border-radius:50%;background:#d7def7;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.home .ic i svg{width:22px;height:22px;fill:none;stroke:#26335c;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.home .ic img{width:44px;height:44px;border-radius:50%;display:block;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.home .search{margin:22px 14px 0;height:40px;border-radius:20px;background:rgba(215,222,247,.92);display:flex;align-items:center;padding:0 14px;gap:10px;color:#3a4566;font-size:13px}
.home .search svg{width:18px;height:18px;fill:none;stroke:#3a4566;stroke-width:2;stroke-linecap:round}
.a{left:350px;transform:rotate(-3deg)}
.b{left:36px;top:70px;transform:rotate(3deg)}
</style></head><body>
<div class="phone b home">
  <span class="wall"></span>
  <div class="status"><span>20:41</span><span class="sys"><svg width="14" height="11" viewBox="0 0 14 11"><path d="M1 4a9 9 0 0 1 12 0L7 10.5z" fill="#eef1f8"/></svg><svg width="12" height="11" viewBox="0 0 12 11"><path d="M11 0v11H0z" fill="#eef1f8"/></svg><svg width="20" height="11" viewBox="0 0 20 11"><rect x=".6" y=".6" width="16.5" height="9.8" rx="2.5" fill="none" stroke="#eef1f8" stroke-width="1.2"/><rect x="2.3" y="2.3" width="11" height="6.4" rx="1.2" fill="#eef1f8"/><rect x="17.8" y="3.6" width="1.6" height="3.8" rx=".8" fill="#eef1f8"/></svg></span></div>
  <div class="glance">יום שני, 24 במאי<small>הערב: ספירת העומר, יום ל״ג</small></div>
  <div class="w"><img src="${png('design/omer/widget-v2-counted-dark-plain.png')}" data-crop="268,91,742,490"></div>
  <div class="row grid"><span class="ic"><i><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg></i>שעון</span><span class="ic"><img src="${png('android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png')}">לוח עברי לועזי</span><span class="ic"><i><svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="3"/><path d="m6.5 16 4-4.5 3 3 2-2 2.5 3.5"/><circle cx="15.5" cy="9" r="1.3"/></svg></i>גלריה</span><span class="ic"><i><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6"/></svg></i>הגדרות</span></div>
  <div class="row dock"><span class="ic"><i><svg viewBox="0 0 24 24"><path d="M7.2 4.5h2.4l1.3 3.6-1.7 1.1a9.5 9.5 0 0 0 5.6 5.6l1.1-1.7 3.6 1.3v2.4a2 2 0 0 1-2.2 2A15 15 0 0 1 5.2 6.7a2 2 0 0 1 2-2.2z"/></svg></i></span><span class="ic"><i><svg viewBox="0 0 24 24"><path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4 3.5V16h-.5A.5.5 0 0 1 5 15.5z"/></svg></i></span><span class="ic"><i><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/></svg></i></span><span class="ic"><i><svg viewBox="0 0 24 24"><path d="M4.5 8.5A2 2 0 0 1 6.5 6.5h1.8L9.7 4.5h4.6l1.4 2h1.8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.2"/></svg></i></span></div>
  <div class="search"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4.5 4.5"/></svg>חיפוש</div>
</div>
<div class="phone a">${crop(shot('3-month'))}</div>
<div class="text">
  <img class="icon" src="${png('assets/icon-only.png')}">
  <h1>לוח עברי לועזי</h1>
  <p>זמני היום, שבת וחגים,<br>יארצייט וספירת העומר</p>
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
await page.screenshot({ path: 'public/share-v7.png' });
await browser.close();
console.log('public/share-v7.png');
