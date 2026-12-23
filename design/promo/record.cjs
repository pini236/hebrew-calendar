// Records the real app for the promo film: the built app, on Playwright's fake clock, one screenshot per frame.
//   npm run build && npx vite preview --port 4180   (another terminal)
//   PROMO_WORK=<work folder> node design/promo/record.cjs [shot,shot]
// The notifications are drawn over it with the exact wording the app sends (src/lib/alerts.ts, src/lib/ics.ts).
const { chromium, WORK, FONTS, SERIF, SANS, ICON, path, fs } = require('./lib.cjs');
const BASE = process.env.BASE || 'http://localhost:4180/';
const only = process.argv[2]?.split(',');
const ISR = (s) => new Date(s + '+02:00').getTime();
const MIN = 60000;
const ease = (x) => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));
const EVENTS = [
  { id: 'e5', title: 'יארצייט סבא משה', date: '2008-01-12', repeat: 'yahrzeit', color: '#4a6fd1', remind: 'eve' },
  { id: 'e4', title: 'יום הולדת לאבא', date: '1961-02-11', repeat: 'heb-yearly', color: '#e0793c', remind: 'eve' },
  { id: 'e6', title: 'יום הולדת לנועם', date: '2017-02-14', repeat: 'heb-yearly', color: '#8a6ad6', remind: 'day' },
  { id: 'e3', title: 'סיום מסכת', date: '2027-01-24', repeat: 'none', color: '#3f8f6b', time: '20:00' },
];
const dusk1 = ISR('2026-12-29T16:37:00');
const hour = (h) => ISR('2026-12-29T00:00:00') + h * 60 * MIN; // hours since that midnight, as in scene.py

// what the page needs besides itself: a phone's status bar, and the notifications
const HELP = `
const st=document.createElement('style');st.textContent=${JSON.stringify(FONTS)}+
'#sb{position:fixed;top:0;left:0;right:0;height:34px;z-index:9990;display:flex;direction:ltr;justify-content:space-between;align-items:center;padding:4px 24px 0 26px;font:600 14px PL;color:#fff;pointer-events:none}'+
'#sb i{position:absolute;left:50%;top:11px;width:13px;height:13px;margin-left:-6px;border-radius:50%;background:#000}'+
'#nt{position:fixed;left:9px;right:9px;top:0;z-index:9995;direction:rtl;background:#fbfaf6;color:#1b1b18;border-radius:24px;padding:14px 17px 15px;box-shadow:0 10px 34px rgba(0,0,0,.34);font-family:'+${JSON.stringify(SANS)}+';transform:translateY(-190px)}'+
'#nt .h{display:flex;align-items:center;gap:8px;font-size:13px;color:#5d5d57}#nt img{width:21px;height:21px;border-radius:6px}#nt .t{font-weight:600;font-size:20px;margin-top:8px;line-height:1.25}#nt .b{font-size:16.5px;margin-top:3px;color:#33332e}'+
'#nt .a{display:inline-block;margin-top:9px;font-weight:600;font-size:16px;color:#1d6b4c;padding:5px 13px;margin-right:-13px;border-radius:14px}';
document.head.append(st);
// the sunset line, brought forward on the screen: the same words, larger, the rest a little darker
const veil=document.createElement('div');veil.style.cssText='position:fixed;inset:0;z-index:9980;background:#0c0a14;opacity:0;pointer-events:none';
const cl=document.createElement('div');cl.style.cssText='position:fixed;left:12px;right:12px;z-index:9985;background:#fffefa;border-radius:17px;padding:11px 0 13px;text-align:center;direction:rtl;font:600 20.5px/1.3 '+${JSON.stringify(SANS)}+';color:#8a5608;opacity:0;box-shadow:0 8px 26px rgba(0,0,0,.35);white-space:nowrap';document.body.append(veil,cl);
window.__line=(k)=>{const e=[...document.querySelectorAll('body *')].find(e=>e!==cl&&!e.children.length&&e.textContent.startsWith('מהשקיעה כבר'));if(!e||k<=0){veil.style.opacity=cl.style.opacity=0;return}
const r=e.getBoundingClientRect();cl.textContent=e.textContent;cl.style.top=(r.top+r.height/2-25)+'px';cl.style.opacity=Math.min(1,k*2);cl.style.transform='scale('+(.66+.34*k)+')';veil.style.opacity=.34*k};
const sb=document.createElement('div');sb.id='sb';document.body.append(sb);
const nt=document.createElement('div');nt.id='nt';document.body.append(nt);
window.__sb=(t,dark)=>{sb.style.color=dark?'#1d1d1a':'#fff';sb.innerHTML='<span>'+t+'</span><i></i><svg width="46" height="13" viewBox="0 0 46 13" fill="currentColor"><path d="M0 12h3V9H0zM4.500 12h3V6h-3zM9 12h3V3H9zM13.500 12h3V0h-3z"/><rect x="22.500" y="1" width="20" height="11" rx="3" fill="none" stroke="currentColor"/><rect x="24.500" y="3" width="14" height="7" rx="1.500"/><rect x="43.500" y="4.500" width="1.800" height="4" rx=".9"/></svg>'};
window.__nt=(n,y,press)=>{if(n)nt.innerHTML='<div class="h"><img src="${ICON}"><span>לוח עברי לועזי</span><span>·</span><span>'+n.at+'</span></div><div class="t">'+n.t+'</div><div class="b">'+n.b+'</div>'+(n.a?'<div class="a">'+n.a+'</div>':'');
nt.style.transform='translateY('+y+'px)';const a=nt.querySelector('.a');if(a)a.style.background='rgba(29,107,76,'+.2*press+')'};
`;
const drop = (f, a, b) => { // slides in at frame a (with a small overshoot), out at frame b
  const i = Math.max(0, Math.min(1, (f - a) / 11)), o = ease((f - b) / 8);
  const k = i <= 0 ? 0 : 1 + 2.2 * Math.pow(i - 1, 3) + 1.2 * Math.pow(i - 1, 2);
  return -190 + 236 * k - 236 * o;
};
const TEF = { at: '07:00', t: 'הנחת תפילין', b: 'סוף זמן ק״ש 09:10 · ירושלים', a: 'הנחתי' };
const SHMA = { at: '08:19', t: 'סוף זמן ק״ש (מג״א) בעוד 15 דק׳', b: '08:34 · ירושלים' };
const CAND = { at: '15:36', t: '🕯️ הדלקת נרות בעוד 30 דק׳', b: '16:06 · ירושלים · פרשת שמות' };

const SHOTS = {
  // sunset: the line "מהשקיעה כבר כ׳ טבת" comes in
  s2: { n: 150, line: (f) => ease((f - 68) / 14), time: (f) => dusk1 + (24 * MIN * f) / 149 },
  // the night and the morning, at the hours of scene.py s3
  s3: { n: 150, time: (f) => { const u = f / 149; return hour(17.02 + (31 - 17.02) * (0.5 * u + 0.5 * ease(u))); }, after: hour(24), act: (p) => p.locator('button:not(.tabbar button)', { hasText: /^היום$/ }).first().click() }, // past midnight: today's page, as whoever opens the app then sees it
  s4: { n: 150, time: (f) => (f < 72 ? hour(31) + 1000 * f / 30 : hour(24 + 8 + 19 / 60) + 1000 * f / 30), nt: (f) => (f < 72 ? [TEF, drop(f, 6, 62), f > 48 && f < 60 ? 1 : 0] : [SHMA, drop(f, 80, 999), 0]) },
  s5a: { n: 75, tab: 'זמנים', dark: true, time: () => hour(32.4), scroll: (f) => 330 * ease((f - 12) / 46) },
  s5b: { n: 75, time: () => hour(32.0), from: '.x', scroll: (f, h) => h.learn - 250 + 105 * ease((f - 14) / 46) },
  s5c: { n: 75, tab: 'לוח', dark: true, time: () => hour(32.4), greg: true, act: { 26: (p) => p.getByText('עברי', { exact: true }).first().click() } },
  s5d: { n: 75, tab: 'שלי', dark: true, time: () => hour(40.7), scroll: () => 0 },
  s7: { n: 90, time: (f) => ISR('2027-01-01T15:36:02') + 1000 * f / 30, nt: (f) => [CAND, drop(f, 8, 999), 0] },
};

(async () => {
  const b = await chromium.launch();
  await Promise.all(Object.entries(SHOTS).filter(([k]) => !only || only.includes(k)).map(async ([name, s]) => {
    const dir = path.join(WORK, 'ui', name);
    fs.mkdirSync(dir, { recursive: true });
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, colorScheme: 'light', timezoneId: 'Asia/Jerusalem', locale: 'he-IL', serviceWorkers: 'block' });
    await ctx.clock.install({ time: new Date(s.time(0)) });
    await ctx.addInitScript(([st, ev]) => { localStorage.setItem('luach.settings.v1', st); localStorage.setItem('luach.events.v1', ev); }, [JSON.stringify({ theme: 'light', monthMode: s.greg ? 'greg' : 'heb', locAsked: true }), JSON.stringify(EVENTS)]);
    // the phone's safe area, which only a real phone reports
    await ctx.route('**/*.css', async (r) => { const x = await r.fetch(); r.fulfill({ response: x, body: (await x.text()).replaceAll('env(safe-area-inset-top)', '30px') }); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.error(name, e.message));
    await p.goto(BASE);
    await p.waitForSelector('.tabbar');
    if (s.tab) await p.locator('.tabbar').getByRole('button', { name: s.tab, exact: true }).click();
    await p.evaluate(HELP);
    await p.evaluate(() => document.fonts.ready);
    await p.clock.runFor(1500);
    const h = await p.evaluate(() => ({ learn: [...document.querySelectorAll('h2,h3')].map((e) => [e.textContent, e.getBoundingClientRect().top + scrollY]).find((x) => x[0].includes('בתפילה ובלימוד'))?.[1] ?? 0 }));
    const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' });
    let now = s.time(0) + 1500, passed = false;
    for (let f = 0; f < s.n; f++) {
      const t = s.time(f);
      if (t - now > 40) { if (t - now > 3000) await p.clock.fastForward(t - now); else await p.clock.runFor(t - now); now = t; }
      if (s.after ? t >= s.after && !passed && (passed = true) : s.act?.[f]) await (s.after ? s.act : s.act[f])(p);
      await p.clock.runFor(33); now += 33;
      const [n, y, press] = s.nt ? s.nt(f) : [null, -300, 0];
      await p.evaluate(([t, dark, n, y, press, sc]) => { window.__sb(t, dark); window.__nt(n, y, press); if (sc != null) scrollTo(0, sc); }, [fmt.format(t), !!s.dark, n, y, press, s.scroll ? s.scroll(f, h) : null]);
      if (s.line) await p.evaluate((k) => window.__line(k), s.line(f));
      await p.screenshot({ path: path.join(dir, String(f).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 95 });
    }
    console.log(name, h.learn);
    await ctx.close();
  }));
  await b.close();
})();
