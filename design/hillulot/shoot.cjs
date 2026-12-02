// Screenshots of ימי הילולא (src/data/hillulot.ts): the Today notes and the Month day summary on a day
// with a hillula, light and dark, Hebrew and English, and the setting.
//
//   npx vite --port 5288            (in another terminal)
//   node design/hillulot/shoot.cjs [base-url] [only]
//
// Playwright is the copy installed globally with its browser (not a project dependency).
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), '/opt/node-tools/node_modules', '/opt/node22/lib/node_modules'] }));
const path = require('node:path');

const BASE = process.argv[2] || 'http://localhost:5288/';
const ONLY = process.argv[3];
const OUT = __dirname;

// 20 Tevet 5787 is Wednesday 30.12.2026 (the Rambam, the Abir Yaakov); 18 Iyar 5787 is Tuesday 25.5.2027 (Rashbi, the Rema)
const TEVET = '2026-12-30T10:00:00+02:00';
const IYAR = '2027-05-25T10:00:00+03:00';

const SHOTS = [
  { name: 'today-20-tevet', time: TEVET, part: '.notes' },
  { name: 'today-20-tevet-dark', time: TEVET, part: '.notes', theme: 'dark' },
  { name: 'today-20-tevet-en', time: TEVET, part: '.notes', lang: 'en' },
  { name: 'today-18-iyar', time: IYAR, part: '.notes' },
  { name: 'today-18-iyar-dark', time: IYAR, part: '.notes', theme: 'dark' },
  { name: 'month-20-tevet', time: TEVET, tab: 'לוח', part: '.day-sum' },
  { name: 'month-20-tevet-dark', time: TEVET, tab: 'לוח', part: '.day-sum', theme: 'dark' },
  { name: 'month-18-iyar', time: IYAR, tab: 'לוח', part: '.day-sum' },
  { name: 'month-18-iyar-dark', time: IYAR, tab: 'לוח', part: '.day-sum', theme: 'dark' },
  { name: 'month-20-tevet-en', time: TEVET, tab: 'Calendar', part: '.day-sum', lang: 'en' },
  // the whole screens, for context
  { name: 'today-20-tevet-full', time: TEVET, full: '.notes' },
  { name: 'month-20-tevet-full', time: TEVET, tab: 'לוח', full: '.day-sum' },
  { name: 'month-18-iyar-full-dark', time: IYAR, tab: 'לוח', full: '.day-sum', theme: 'dark' },
  { name: 'settings', time: TEVET, tab: 'הגדרות', part: '#sg-cal', group: true },
  { name: 'settings-dark', time: TEVET, tab: 'הגדרות', part: '#sg-cal', group: true, theme: 'dark' },
];

async function shot(browser, s) {
  const theme = s.theme || 'light';
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    colorScheme: theme,
    timezoneId: 'Asia/Jerusalem',
    locale: s.lang === 'en' ? 'en-US' : 'he-IL',
    serviceWorkers: 'block',
  });
  await ctx.clock.install({ time: new Date(s.time) });
  await ctx.addInitScript((settings) => localStorage.setItem('luach.settings.v1', JSON.stringify(settings)), {
    cityId: 'jerusalem',
    theme,
    themeV: 2,
    lang: s.lang || 'he',
    locAsked: true,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(BASE);
  await page.clock.resume();
  await page.waitForSelector('.tabbar', { timeout: 15000 });
  if (s.tab) await page.locator('.tabbar').getByRole('button', { name: s.tab, exact: true }).click();
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(OUT, `${s.name}.png`);
  if (s.full) {
    // the phone screen, scrolled so the part sits just above the tab bar
    await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: 'end' }), s.full);
    await page.evaluate(() => window.scrollBy(0, 96));
    await page.waitForTimeout(600);
    await page.screenshot({ path: file });
  } else {
    // just the part: the tab bar (fixed to the bottom) out of the way
    await page.addStyleTag({ content: '.tabbar{visibility:hidden}' });
    let el = await page.$(s.part);
    if (s.group) el = await el.evaluateHandle((n) => n.closest('section'));
    if (!el) throw new Error(`${s.name}: no ${s.part}`);
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const b = await el.boundingBox();
    await page.screenshot({ path: file, clip: { x: 0, y: Math.max(0, b.y - 16), width: 390, height: Math.min(b.height + 32, 844 - Math.max(0, b.y - 16)) } });
  }
  if (errors.length) console.log(`  ${s.name}: ${errors.join(' | ')}`);
  console.log(`${s.name}.png`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const s of SHOTS) if (!ONLY || s.name.includes(ONLY)) await shot(browser, s);
  await browser.close();
})();
