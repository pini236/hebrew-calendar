// The lettering over the picture, transparent, 1080x1920. node titles.cjs OUTDIR    [lines, top in px, size, colour]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '../..'), OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const face = (fam, pkg, w) => ['hebrew', 'latin'].map((s) => { const p = `${R}/node_modules/@fontsource/${pkg}/files/${pkg}-${s}-${w}-normal.woff2`; return fs.existsSync(p) ? `@font-face{font-family:${fam};font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(p).toString('base64')});unicode-range:${s === 'hebrew' ? 'U+0590-05FF,U+200C-2010,U+20AA,U+FB1D-FB4F' : 'U+0000-00FF,U+2013-2026'}}` : ''; }).join('');
const F = [500, 700, 900].map((w) => face('R', 'frank-ruhl-libre', w)).join('') + [500, 600, 700].map((w) => face('S', 'ibm-plex-sans-hebrew', w)).join(''), NAVY = '#13233d', PALE = '#fff6e6';
const T = {
  q_fast: [['מתי יוצא הצום?'], 190, 124, NAVY], p_fast: [['הצום נגמר.', 'הפרסומות עוד לא.'], 1668, 104, NAVY],
  q_friday: [['מתי נכנסת שבת?'], 190, 124, NAVY], p_friday: [['היא כבר נכנסה.'], 1700, 124, PALE],
  q_group: [['השנה אני לא', 'מפסיד אף יום.'], 170, 124, PALE], p_group: [['חסמת. השתקת.', 'ומי יזכיר היום?'], 1668, 104, PALE],
  a_quiet: [['הזמנים באים אליך.', 'לא צריך לחפש.'], 1668, 104, PALE], b_quiet: [['בלי פרסומות. בלי קבוצות.', 'בלי לחפש זמנים בסטטוסים.', 'ובחינם.'], 1640, 80, PALE] };
const roof = `<svg width="118" height="100" viewBox="0 0 40 34" fill="none"><path d="M6 30 20 16l14 14" stroke="${NAVY}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20" cy="6" r="3.6" fill="#d98a12"/></svg>`;
const H = Object.fromEntries(Object.entries(T).map(([n, [l, y, z, c]]) => [n, `<div style="top:${y}px;font:900 ${z}px/${Math.round(z * 1.08)}px R;color:${c}">${l.join('<br>')}</div>`]));
H.e_name = `<div style="top:300px;color:${NAVY}"><img src="data:image/png;base64,${fs.readFileSync(R + '/public/icon-512.png').toString('base64')}" style="width:210px;height:210px;border-radius:47px"><p style="font:900 158px/170px R;margin-top:34px">לוח עברי לועזי</p></div>`;
H.e_get = `<div style="top:770px;font:600 56px/78px S;color:${NAVY}">להורדה באנדרואיד ובאייפון,<br>בחינם ובלי פרסומות</div>`;
H.e_studio = `<div dir="ltr" style="top:985px;display:flex;justify-content:center;align-items:center;gap:24px;font:700 46px/60px S;color:${NAVY}">${roof}<span>Rooftop <span style="font-weight:500">AI Studio</span></span></div>`;
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); for (const [n, h] of Object.entries(H)) { await p.setContent(`<!doctype html><html dir="rtl"><style>${F}*{margin:0}body>div{position:absolute;left:0;right:0;text-align:center}</style><body>${h}`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${OUT}/${n}.png`, omitBackground: true }); } await b.close(); })();
