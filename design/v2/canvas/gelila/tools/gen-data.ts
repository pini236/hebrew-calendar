/**
 * Real data for the "גלילה" canvas, computed with the app's own libraries (never by hand):
 * zmanim from kosher-zmanim and calendar items from @hebcal/core, both through src/lib/cal.ts,
 * with the app's default settings for Jerusalem.
 *
 * Run from the repo root:
 *   TZ=Asia/Jerusalem npx tsx design/v2/canvas/gelila/tools/gen-data.ts
 * Writes:
 *   design/v2/canvas/gelila/data/days.json    every day of the range, compact (tapes, prototype)
 *   design/v2/canvas/gelila/data/scenes.json  the full detail of the dates the artboards show
 *   design/v2/canvas/gelila/data/scenes.txt   the same, readable
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cal from '../../../../../src/lib/cal';
import { setLang } from '../../../../../src/lib/i18n';
import { DEFAULT_SETTINGS } from '../../../../../src/lib/store';
import { CITIES } from '../../../../../src/lib/cities';
import { dayHillulot, hillulaLine, hillulaName } from '../../../../../src/lib/hillulot';
import { nextShabbat, weekParasha } from '../../../../../src/components/dayinfo';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'data');
mkdirSync(out, { recursive: true });

if (new Date(2026, 11, 18, 12).getTimezoneOffset() !== -120) {
  throw new Error('run with TZ=Asia/Jerusalem, so that the phone clock is the clock of the place');
}

setLang('he');
const city = CITIES.find((c) => c.id === 'jerusalem')!;
const settings = { ...DEFAULT_SETTINGS };

const START = new Date(2025, 11, 20, 12);
const END = new Date(2027, 11, 31, 12);

/** Clock minutes of `t` counted from the midnight that opens the day `d` (may pass 1440 after midnight) */
function clock(t: Date, d: Date) {
  const days = Math.round((cal.noon(t).getTime() - cal.noon(d).getTime()) / 86400000);
  return days * 1440 + t.getHours() * 60 + t.getMinutes();
}
const hhmm = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

const Z_IDS = ['alot', 'misheyakir', 'sunrise', 'shmaMGA', 'shma', 'tfillaMGA', 'tfilla', 'chatzot', 'minchaG', 'minchaK', 'plag', 'sunset', 'tzeit', 'tzeitRT', 'chatzotNight'];
const KIND_CODE: Record<string, string> = {
  yomtov: 'y', cholhamoed: 'c', erev: 'e', fast: 'f', minor: 'm', roshchodesh: 'r', modern: 'o', 'special-shabbat': 's', parasha: 'p', mevarchim: 'v',
};

interface DayRec {
  /** the fifteen zmanim, clock minutes, rounded as the app rounds them (-1: does not exist that day) */
  z: number[];
  /** candle lighting, havdalah, fast begins, fast ends, latest eating chametz, latest burning chametz */
  c?: number; h?: number; fs?: number; fe?: number; ce?: number; cb?: number;
  /** the day's items: [kind code, Hebrew title] */
  it?: [string, string][];
  /** day of the Omer */
  om?: number;
  /** the short label of the day's cell, by the app's own priority (cellLabel + shortTitle) */
  lb?: string;
}

const days: DayRec[] = [];
const months: { i: number; m: number; y: number; len: number; name: string; en: string; yname: string }[] = [];
const n = cal.daysBetween(START, END) + 1;
const items = cal.rangeItems(START, END, city, settings, false);

for (let i = 0; i < n; i++) {
  const d = cal.addDays(START, i);
  const hd = new cal.HDate(d);
  if (i === 0 || hd.getDate() === 1) {
    months.push({ i: i - (hd.getDate() - 1), m: hd.getMonth(), y: hd.getFullYear(), len: hd.daysInMonth(), name: cal.hebMonthName(hd.getMonth(), hd.getFullYear()), en: hd.getMonthName(), yname: cal.hebYear(hd.getFullYear()) });
  }
  const zm = cal.zmanim(d, city, settings);
  const rec: DayRec = { z: Z_IDS.map((id) => { const r = zm.rows.find((x) => x.id === id); return r ? clock(cal.roundTo(r.time, r.round), d) : -1; }) };
  const ce = zm.rows.find((x) => x.id === 'chametzEat');
  const cb = zm.rows.find((x) => x.id === 'chametzBurn');
  if (ce) rec.ce = clock(cal.roundTo(ce.time, ce.round), d);
  if (cb) rec.cb = clock(cal.roundTo(cb.time, cb.round), d);
  const lab = cal.cellLabel(items.get(cal.dateKey(d)) ?? []);
  if (lab) rec.lb = cal.shortTitle(lab.title);
  for (const it of items.get(cal.dateKey(d)) ?? []) {
    if (it.kind === 'candles' && it.time) rec.c = clock(it.time, d);
    else if (it.kind === 'havdalah' && it.time) rec.h = clock(it.time, d);
    else if (it.kind === 'fast-start' && it.time) rec.fs = clock(it.time, d);
    else if (it.kind === 'fast-end' && it.time) rec.fe = clock(it.time, d);
    else if (it.kind === 'omer') rec.om = Number(/\d+/.exec(it.en ?? '')?.[0] ?? 0) || undefined;
    else if (KIND_CODE[it.kind]) (rec.it ??= []).push([KIND_CODE[it.kind], it.title]);
  }
  days.push(rec);
}

const gregHe = Array.from({ length: 12 }, (_, m) => new Intl.DateTimeFormat('he-IL', { month: 'long' }).format(new Date(2026, m, 15)));
const gregEn = Array.from({ length: 12 }, (_, m) => new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(2026, m, 15)));
const tables = {
  hebNums: Array.from({ length: 50 }, (_, k) => (k === 0 ? '' : cal.hebNum(k))),
  weekdays: cal.WEEKDAYS, weekdaysShort: cal.WEEKDAYS_SHORT, gregHe, gregEn,
  weekdaysEn: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Shabbat'],
  weekdaysShortEn: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Shab'],
};
/* the name of each week (Sunday to Shabbat): the parasha or the holiday of its Shabbat */
const wd0 = START.getDay();
const weeks: { he: string; en: string }[] = [];
for (let w = 0; 7 * w - wd0 < n; w++) {
  const wp = weekParasha(cal.addDays(START, Math.max(0, 7 * w - wd0)), city, settings);
  weeks.push({ he: wp?.title ?? '', en: wp?.en ?? '' });
}
/* the names of the zmanim, in both languages */
const zNames: Record<string, { he: string; hint: string; en: string; enHint: string; major: boolean }> = {};
for (const key of ['2026-12-18', '2027-04-21']) {
  const dd = cal.fromKey(key);
  const he = cal.zmanim(dd, city, settings).rows;
  setLang('en');
  const en = cal.zmanim(dd, city, settings).rows;
  setLang('he');
  he.forEach((r, k) => { zNames[r.id] = { he: r.name, hint: r.hint ?? '', en: en[k].name, enHint: en[k].hint ?? '', major: !!r.major }; });
}
const daysOut = { place: city.name, tz: city.tz, start: cal.dateKey(START), n, zIds: Z_IDS, zNames, kinds: KIND_CODE, wd0, weeks, tables, months, days };
writeFileSync(join(out, 'days.json'), JSON.stringify(daysOut));

/* ---------- the dates the artboards show, in full ---------- */

const SCENES: Record<string, string> = {
  weekday: '2026-12-16', erev: '2026-12-18', shabbat: '2026-12-19', fast: '2026-12-20', next: '2026-12-21', tue: '2026-12-22',
  chanukah5: '2026-12-08', chanukah6: '2026-12-09', chanukahFri: '2026-12-11', chanukahShabbat: '2026-12-12',
  purim: '2027-03-23', shushan: '2027-03-24', erevPesach: '2027-04-21', pesach: '2027-04-22',
  omer32: '2027-05-24', lag: '2027-05-25', erevShavuot: '2027-06-10', tishaBav: '2027-08-12',
  roshHashana: '2027-10-02', kippur: '2027-10-11',
};

function detail(key: string) {
  const d = cal.fromKey(key);
  const hd = new cal.HDate(d);
  const zm = cal.zmanim(d, city, settings);
  const its = cal.rangeItems(d, d, city, settings, true).get(key) ?? [];
  setLang('en');
  const zmEn = cal.zmanim(d, city, settings);
  const notesEn = cal.prayerNotes(d, city.il, its);
  const hebEn = cal.hebDateStr(hd);
  const gregEn = cal.gregDateStr(d);
  const weekdayEn = cal.WEEKDAYS[d.getDay()];
  setLang('he');
  const ns = nextShabbat(d, city, settings);
  const wp = weekParasha(d, city, settings);
  return {
    key,
    weekday: cal.WEEKDAYS[d.getDay()], weekdayEn,
    greg: cal.gregDateStr(d), gregEn,
    heb: cal.hebDateStr(hd), hebEn,
    hebDay: cal.hebNum(hd.getDate()), hebMonth: cal.hebMonthName(hd.getMonth(), hd.getFullYear()), hebYear: cal.hebYear(hd.getFullYear()),
    zmanim: zm.rows.map((r, i) => ({ id: r.id, name: r.name, hint: r.hint ?? '', en: zmEn.rows[i].name, enHint: zmEn.rows[i].hint ?? '', t: hhmm(clock(cal.roundTo(r.time, r.round), d)), major: !!r.major })),
    shaahZmanit: Math.round(zm.shaahZmanit * 10) / 10,
    items: its.filter((x) => x.kind !== 'learning').map((x) => ({ kind: x.kind, title: x.title, short: cal.shortTitle(x.title), en: x.en ?? '', t: x.time ? hhmm(clock(x.time, d)) : '' })),
    label: (() => { const l = cal.cellLabel(its); return l ? cal.shortTitle(l.title) : ''; })(),
    learning: its.filter((x) => x.kind === 'learning').map((x) => ({ label: x.label ?? '', title: x.title, en: x.en ?? '' })),
    prayer: cal.prayerNotes(d, city.il, its), prayerEn: notesEn,
    hillulot: dayHillulot(d, settings).map((h) => ({ name: hillulaName(h), line: hillulaLine(h) })),
    weekParasha: wp?.title ?? '', weekParashaEn: wp?.en ?? '',
    nextShabbat: ns && {
      title: ns.title, en: ns.en, isShabbat: ns.isShabbat, isChag: ns.isChag,
      candle: { day: cal.dateKey(ns.candle.d), t: hhmm(clock(ns.candle.it.time!, ns.candle.d)) },
      havdalah: { day: cal.dateKey(ns.havdalah.d), t: hhmm(clock(ns.havdalah.it.time!, ns.havdalah.d)) },
    },
  };
}

const scenes = Object.fromEntries(Object.entries(SCENES).map(([k, v]) => [k, detail(v)]));
writeFileSync(join(out, 'scenes.json'), JSON.stringify(scenes, null, 1));
/* the same data as one script for the canvas and the prototype (a support file, loaded with <script src>) */
mkdirSync(join(here, '..', 'project'), { recursive: true });
writeFileSync(join(here, '..', 'project', 'gelila-data.js'),
  `/* Generated by tools/gen-data.ts from kosher-zmanim and @hebcal/core through src/lib/cal.ts. Do not edit by hand. */\nwindow.GELILA_DATA = ${JSON.stringify({ ...daysOut, scenes })};\n`);

let txt = '';
for (const [name, s] of Object.entries(scenes)) {
  txt += `\n=== ${name} · ${s.key} · יום ${s.weekday} · ${s.heb} · ${s.greg} | ${s.weekdayEn}, ${s.hebEn}, ${s.gregEn}\n`;
  txt += `  שבוע: ${s.weekParasha} | ${s.weekParashaEn} · תווית תא: ${s.label} · שעה זמנית ${s.shaahZmanit} דק׳\n`;
  txt += `  זמנים: ${s.zmanim.map((z) => `${z.name}${z.hint ? ` (${z.hint})` : ''} ${z.t}${z.major ? '*' : ''}`).join(' · ')}\n`;
  txt += `  פריטים: ${s.items.map((x) => `[${x.kind}] ${x.title}${x.t ? ' ' + x.t : ''} | ${x.en}`).join(' · ')}\n`;
  txt += `  תפילה: ${s.prayer.join(' · ')} | ${s.prayerEn.join(' · ')}\n`;
  txt += `  לימוד: ${s.learning.map((x) => `${x.label}: ${x.title}`).join(' · ')}\n`;
  if (s.hillulot.length) txt += `  הילולות: ${s.hillulot.map((h) => `${h.name}: ${h.line}`).join(' · ')}\n`;
  if (s.nextShabbat) txt += `  שבת/חג קרובים: ${s.nextShabbat.title} · הדלקה ${s.nextShabbat.candle.day} ${s.nextShabbat.candle.t} · צאת ${s.nextShabbat.havdalah.day} ${s.nextShabbat.havdalah.t} (שבת ${s.nextShabbat.isShabbat}, חג ${s.nextShabbat.isChag})\n`;
}
writeFileSync(join(out, 'scenes.txt'), txt);
console.log(`days ${n} (${cal.dateKey(START)} → ${cal.dateKey(END)}), months ${months.length}, scenes ${Object.keys(scenes).length}`);
