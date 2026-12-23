// The film's titles, each line a transparent 1080-wide PNG (comp.py moves them).
const { chromium, WORK, FONTS, SERIF, SANS, path, fs } = require('./lib.cjs');
const OUT = path.join(WORK, 'txt');
fs.mkdirSync(OUT, { recursive: true });
const big = (t, s = 128, c = '#FBF4E4') => `<div style="font:900 ${s}px/1.16 ${SERIF};color:${c}">${t}</div>`;
const sub = (t, s = 50, c = '#FBF4E4') => `<div style="font:500 ${s}px/1.35 ${SANS};color:${c}">${t}</div>`;
const GOLD = '#FFCB6B';
const L = {
  a1: big('עוד לא חמש.', 150), a2: big('וכבר מחר.', 150, GOLD),
  b1: big('בשקיעה מתחלף היום.', 112), b2: big('והלוח הזה יודע.', 112, GOLD),
  b3: `<div style="display:inline-block;background:#fbfaf6;border-radius:34px;padding:20px 40px 24px;font:600 46px/1.3 ${SANS};color:#8a5608;box-shadow:0 18px 50px rgba(0,0,0,.45)">מהשקיעה כבר כ׳ טבת, אור ליום רביעי</div>`,
  c1: big('השמיים שבמסך', 122), c2: big('זזים עם השעה.', 122, GOLD),
  d1: big('תזכורת לתפילין.', 118), d2: big('רק בימים שמניחים.', 118, GOLD),
  e1: big('לא מפספסים', 118), e2: big('סוף זמן ק״ש.', 118, GOLD),
  f1: big('כל זמני היום.', 118), f2: big('מג״א וגם הגר״א.', 118, GOLD),
  g1: big('של מי ההילולא היום?', 108), g2: big('ומה הדף היומי?', 108, GOLD),
  h1: big('חודש לועזי.', 118), h2: big('או חודש עברי.', 118, GOLD),
  i1: big('יארצייט ויום הולדת', 108), i2: big('לפי התאריך העברי.', 108, GOLD),
  j2: sub('השוואות של זמנים, מול ספרייה שנייה', 52), j3: big('ההפרש הכי גדול: שנייה.', 96, GOLD),
  k1: big('מזכיר לכם', 118), k2: big('לפני הדלקת נרות.', 118, GOLD),
  l1: big('שבת.', 170, GOLD), l2: big('גם הטלפון נח.', 118),
  m1: big('לוח עברי לועזי', 142), m2: sub('חינם. בלי פרסומות. בלי הרשמה.', 58), m3: sub('לאנדרואיד ולאייפון', 48, '#CFE3D8'),
  m4: `<div style="display:inline-block;background:#F6EFE2;border-radius:24px;padding:22px 54px 26px;font:600 56px/1.2 ${SANS};color:#17513c">להורדה: הקישור בהודעה</div>`,
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 300 } });
  const shot = async (n, html, sh = true) => {
    await p.setContent(`<!doctype html><html dir="rtl"><style>${FONTS}*{margin:0;box-sizing:border-box}body{background:transparent;text-align:center;padding:30px 0 40px;${sh ? 'filter:drop-shadow(0 3px 16px rgba(10,8,20,.55)) drop-shadow(0 1px 3px rgba(10,8,20,.4))' : ''}}</style><body>${html}</body></html>`);
    await p.evaluate(() => document.fonts.ready);
    const h = await p.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
    await p.screenshot({ path: `${OUT}/${n}.png`, omitBackground: true, clip: { x: 0, y: 0, width: 1080, height: h } });
  };
  for (const [n, h] of Object.entries(L)) await shot(n, h, !/^(m|b3)/.test(n));
  // the counter: the number `npm run verify` reports
  for (let i = 0; i <= 30; i++) await shot(`j1-${i}`, `<div dir="ltr" style="font:600 190px/1.1 ${SANS};color:#FBF4E4;font-variant-numeric:tabular-nums">${Math.round(391562 * (1 - Math.pow(1 - i / 30, 3))).toLocaleString('en-US')}</div>`);
  await b.close();
})();
