// The printed things in the 3D scene: the tear-off calendar's pages and the siddur's cover.
const { chromium, WORK, FONTS, SERIF, path, fs } = require('./lib.cjs');
const OUT = path.join(WORK, 'tex');
fs.mkdirSync(OUT, { recursive: true });
const page = (big, wd) => `<body style="width:1100px;height:1300px;background:#f4ecd9;color:#1b4d3b;position:relative;text-align:center">
<div style="font:700 92px/1 ${SERIF};padding-top:120px">טבת תשפ״ז</div>
<div style="font:900 640px/1 ${SERIF};margin-top:36px;height:700px">${big}</div>
<div style="font:500 84px/1 ${SERIF};color:#6b5a35;margin-top:120px">${wd}</div></body>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1300 } });
  const doc = (x) => `<!doctype html><html dir="rtl"><style>${FONTS}*{margin:0;box-sizing:border-box}</style>${x}</html>`;
  for (const [n, big, wd] of [['p18', 'י״ח', 'יום שני'], ['p19', 'י״ט', 'יום שלישי'], ['p20', 'כ׳', 'יום רביעי']]) {
    await p.setContent(doc(page(big, wd)));
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${OUT}/${n}.png` });
  }
  // the siddur's cover: white = gilt, black = leather
  await p.setViewportSize({ width: 900, height: 1300 });
  await p.setContent(doc(`<body style="width:900px;height:1300px;background:#000;color:#fff;display:grid;place-items:center">
  <div style="position:absolute;inset:60px;border:7px solid #fff;border-radius:10px"></div><div style="position:absolute;inset:86px;border:2px solid #fff"></div>
  <div style="font:900 230px/1 ${SERIF}">סידור</div></body>`));
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `${OUT}/siddur.png` });
  await b.close();
})();
