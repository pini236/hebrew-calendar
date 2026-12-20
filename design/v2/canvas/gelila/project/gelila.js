/* גלילה: the shared model and the tape engine.
   The model turns the generated data (gelila-data.js: real zmanim and calendar from the app's own libraries)
   into view models. The engine only moves what the markup already holds: it builds no interface. */
(function () {
  'use strict';
  var D = window.GELILA_DATA, T = D.tables;
  var G = (window.GELILA = { data: D });
  var sp = D.start.split('-'), START = Date.UTC(+sp[0], +sp[1] - 1, +sp[2]), DAY = 86400000;
  var N = (G.N = D.n);
  var PXM = 9, PXD = 44, PXH = 52;
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };

  /* ---------- dates ---------- */

  var monthOf = new Int16Array(N);
  (function () { var k = 0; for (var i = 0; i < N; i++) { while (k + 1 < D.months.length && D.months[k + 1].i <= i) k++; monthOf[i] = k; } })();

  G.clamp = function (i) { return Math.max(0, Math.min(N - 1, i)); };
  G.idx = function (key) { var p = key.split('-'); return Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - START) / DAY); };
  G.civ = function (i) { var d = new Date(START + i * DAY); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay() }; };
  G.key = function (i) { var c = G.civ(i); return c.y + '-' + pad2(c.m + 1) + '-' + pad2(c.d); };
  G.heb = function (i) { var k = monthOf[G.clamp(i)], mo = D.months[k]; return { d: i - mo.i + 1, mo: mo, k: k }; };
  G.wd = function (i) { return (((i + D.wd0) % 7) + 7) % 7; };
  G.t = function (min) { min = Math.round(min); min = ((min % 1440) + 1440) % 1440; return pad2(Math.floor(min / 60)) + ':' + pad2(min % 60); };
  G.hebDay = function (i) { return T.hebNums[G.heb(i).d]; };
  /** "ח׳ בטבת" / "ח׳ בטבת תשפ״ז" / "8 Tevet 5787" */
  G.hebDate = function (i, year, en) {
    var h = G.heb(i);
    if (en) return h.d + ' ' + h.mo.en + (year ? ' ' + h.mo.y : '');
    return T.hebNums[h.d] + ' ב' + h.mo.name + (year ? ' ' + h.mo.yname : '');
  };
  /** "18 בדצמבר 2026" / "December 18, 2026" */
  G.gregDate = function (i, year, en) {
    var c = G.civ(i);
    if (en) return T.gregEn[c.m] + ' ' + c.d + (year === false ? '' : ', ' + c.y);
    return c.d + ' ב' + T.gregHe[c.m] + (year === false ? '' : ' ' + c.y);
  };
  /** "יום שישי" / "שבת" / "Friday" */
  G.dayName = function (i, en) { var w = G.wd(i); return en ? T.weekdaysEn[w] : (w === 6 ? 'שבת' : 'יום ' + T.weekdays[w]); };
  /** "שבוע פרשת ויגש" */
  G.weekName = function (i, en) {
    var w = D.weeks[Math.floor((i + D.wd0) / 7)]; if (!w || !w.he) return '';
    if (en) return /^Parashat/.test(w.en) ? 'Week of ' + w.en : w.en;
    return /^פרשת/.test(w.he) ? 'שבוע ' + w.he : w.he.replace(' (חוה״מ)', ' חול המועד');
  };
  G.rec = function (i) { return D.days[G.clamp(i)]; };
  G.has = function (i, kind) { var it = D.days[i].it; if (!it) return false; for (var k = 0; k < it.length; k++) if (it[k][0] === kind) return true; return false; };
  G.isHoly = function (i) { return G.wd(i) === 6 || G.has(i, 'y'); };

  /** "5:41 שע׳", "15 דק׳", "4:05 דק׳": the app's own countdown wording (src/components/dayinfo.ts) */
  G.countdown = function (minutes, en) {
    var ms = Math.max(0, minutes) * 60000, m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
    if (m >= 1440) { var d = Math.round(m / 1440); return en ? d + (d === 1 ? ' day' : ' days') : d + ' ימים'; }
    if (m >= 60) return Math.floor(m / 60) + ':' + pad2(m % 60) + (en ? ' h' : ' שע׳');
    if (m >= 10) return m + (en ? ' min' : ' דק׳');
    return m + ':' + pad2(s) + (en ? ' min' : ' דק׳');
  };
  G.rel = function (n, en) {
    if (n === 0) return en ? 'today' : 'היום';
    if (n === 1) return en ? 'tomorrow' : 'מחר';
    if (n === -1) return en ? 'yesterday' : 'אתמול';
    if (en) return n > 0 ? 'in ' + n + ' days' : -n + ' days ago';
    if (n === 2) return 'מחרתיים';
    return n > 0 ? 'בעוד ' + n + ' ימים' : 'לפני ' + -n + ' ימים';
  };

  /* ---------- the day's zmanim ---------- */

  var TAPE_NAME = { sunrise: 'הנץ החמה', shma: 'סוף זמן ק״ש', chatzot: 'חצות היום', sunset: 'שקיעה', tzeit: 'צאת הכוכבים' };
  var TAPE_NAME_EN = { sunrise: 'Sunrise', shma: 'Latest Shema', chatzot: 'Midday', sunset: 'Sunset', tzeit: 'Nightfall' };

  /** Every time of the day, in order: the fifteen zmanim, and Shabbat, festival, fast and chametz times in their place */
  G.dayRows = function (i, o) {
    o = o || {}; var en = o.en, r = D.days[i], rows = [], al = o.alerts || {};
    D.zIds.forEach(function (id, k) {
      if (r.z[k] < 0) return; var zn = D.zNames[id];
      rows.push({ id: id, m: r.z[k], name: en ? zn.en : zn.he, hint: en ? zn.enHint : zn.hint, major: zn.major, alert: al[id] });
    });
    var add = function (id, m, he, e2, hint, extra) { var row = { id: id, m: m, name: en ? e2 : he, hint: hint || '', major: true, alert: al[id] }; for (var k in extra || {}) row[k] = extra[k]; rows.push(row); };
    if (r.ce != null) add('chametzEat', r.ce, D.zNames.chametzEat.he, D.zNames.chametzEat.en, en ? D.zNames.chametzEat.enHint : D.zNames.chametzEat.hint);
    if (r.cb != null) add('chametzBurn', r.cb, D.zNames.chametzBurn.he, D.zNames.chametzBurn.en, en ? D.zNames.chametzBurn.enHint : D.zNames.chametzBurn.hint);
    if (r.c != null) add('candles', r.c, 'הדלקת נרות', 'Candle lighting', '', { holy: true });
    if (r.h != null) add('havdalah', r.h, G.wd(i) === 6 ? 'צאת השבת' : 'צאת החג', G.wd(i) === 6 ? 'Shabbat ends' : 'Festival ends', en ? 'Havdalah' : 'הבדלה', { holy: true });
    if (r.fs != null) add('fastStart', r.fs, 'תחילת הצום', 'Fast begins');
    if (r.fe != null) add('fastEnd', r.fe, 'סיום הצום', 'Fast ends');
    rows.sort(function (a, b) { return a.m - b.m; });
    return rows;
  };
  /** The rows that count for "the next zman" and for the order of the day: the main ones, and those with an alert */
  G.mainRows = function (i, o) { return G.dayRows(i, o).filter(function (x) { return x.major || x.alert != null; }); };
  /** The next zman after an absolute minute (minutes since the first day of the data) */
  G.nextZman = function (abs, o) {
    var i = G.clamp(Math.floor(abs / 1440));
    for (var d = i; d <= Math.min(N - 1, i + 1); d++) {
      var rows = G.mainRows(d, o);
      for (var k = 0; k < rows.length; k++) if (d * 1440 + rows[k].m > abs) return { row: rows[k], day: d, abs: d * 1440 + rows[k].m, tomorrow: d > i };
    }
    return null;
  };

  /* ---------- view models of the tapes ---------- */

  /** Day cells of the days tape, for the days a..b-1 */
  G.dayCells = function (a, b, o) {
    o = o || {}; var out = [], ev = o.events || {}, en = o.en;
    for (var i = a; i < b; i++) {
      var r = D.days[i], w = G.wd(i), c = G.civ(i), h = G.heb(i), yt = G.has(i, 'y');
      var cls = 'dc' + (o.today != null && i < o.today ? ' is-past' : '') + (w === 6 ? ' is-shab' : '') + (yt ? ' is-yt' : '') + (i === o.today ? ' is-today' : '') + (i === o.sel ? ' is-sel' : '') + (o.greg ? ' is-greg' : '');
      var x = r.c != null ? G.t(r.c) : r.h != null ? G.t(r.h) : (r.fe != null || G.has(i, 'f')) ? (en ? 'Fast' : 'צום') : '';
      var hebN = en ? String(h.d) : T.hebNums[h.d];
      out.push({ i: i, cls: cls, w: en ? T.weekdaysShortEn[w] : (w === 6 ? 'שבת' : T.weekdaysShort[w]), h: o.greg ? String(c.d) : hebN, g: o.greg ? hebN : String(c.d), x: x, evs: (ev[i] || []).slice(0, 3), label: G.dayName(i, en) + ', ' + G.hebDate(i, false, en) + ', ' + G.gregDate(i, false, en) });
    }
    return out;
  };

  /** The months tape: the Hebrew months hang from the top rule, the civil months stand on the bottom one */
  G.monthsTape = function (o) {
    o = o || {}; var en = o.en, top = [], bot = [], k, i, c;
    for (k = 0; k < D.months.length; k++) {
      var mo = D.months[k]; if (mo.i < 0) continue;
      var t = (en ? mo.en : mo.name) + (mo.m === 7 ? ' ' + (en ? mo.y : mo.yname) : '');
      (o.greg ? bot : top).push({ x: mo.i * PXM, t: t, i: mo.i });
    }
    for (i = 0; i < N; i++) {
      c = G.civ(i); if (c.d !== 1) continue;
      (o.greg ? top : bot).push({ x: i * PXM, t: (en ? T.gregEn[c.m] : T.gregHe[c.m]) + (c.m === 0 ? ' ' + c.y : ''), i: i });
    }
    var s0 = (6 - D.wd0 + 7) % 7;
    return { top: top, bot: bot, width: N * PXM + 63, shab: s0 * PXM, travel: (N - 1) * PXM, hand: o.today != null ? { x: o.today * PXM } : null, snaps: Array.apply(null, { length: N }).map(function (_, n) { return n; }) };
  };

  function estWidth(name) { return Math.round(name.length * 6.3 + 50); }

  /** Which labels fit on the hours tape, and on which of the two rows.
      A label hangs from its pole towards the future (after "now": towards the past), so the reading line never strikes a word.
      When two are close, the earlier one takes the lower row, and its pole passes in front of the later one. */
  function stairs(list) {
    var active = list.slice(), guard = 0;
    for (;;) {
      var placed = [], i, j;
      for (i = active.length - 1; i >= 0; i--) {
        var a = active[i], a0 = a.x, a1 = a.x + a.w, row = -1, ok0 = true, ok1 = true;
        for (j = 0; j < placed.length; j++) {
          var b = placed[j], b0 = b.x, b1 = b.x + b.w;
          if (b.row === 0 && a1 + 6 > b0 && a0 < b1) ok0 = false;
          if (b.row === 1 && b0 >= a0 - 2 && b0 <= a1 + 4) ok0 = false;
          if (b.row === 1 && a1 + 6 > b0 && a0 < b1) ok1 = false;
        }
        row = ok0 ? 0 : ok1 ? 1 : -1; a.row = row;
        if (row >= 0) placed.push(a);
      }
      var bare = active.filter(function (z) { return z.row < 0; });
      if (!bare.length || guard++ > 12) break;
      bare.sort(function (p, q) { return p.pri - q.pri; });
      var top = bare[0], rivals = active.filter(function (z) { return z.row >= 0 && z.pri > top.pri && Math.abs(z.x - top.x) < top.w + z.w; });
      if (rivals.length) { rivals.sort(function (p, q) { return q.pri - p.pri; }); rivals[0].row = -1; rivals[0].out = true; active = active.filter(function (z) { return z !== rivals[0]; }); }
      else { top.out = true; active = active.filter(function (z) { return z !== top; }); }
    }
    list.forEach(function (z) { if (z.out) z.row = -1; });
  }

  var PRI = { candles: 0, havdalah: 0, fastEnd: 1, fastStart: 1, chametzEat: 1, chametzBurn: 1, sunset: 2, sunrise: 3, shma: 4, chatzot: 5, tzeit: 6 };

  /** The hours tape for the days a..b-1. x is measured in px from 00:00 of day a, towards the future.
      hrs: the hour numbers, one cell of 52px each, in order. labels: the zmanim that get a word. ticks: the rest, as one path. */
  G.hoursTape = function (a, b, o) {
    o = o || {}; var en = o.en, al = o.alerts || {}, now = o.now, W = (b - a) * 24 * PXH;
    var out = { a: a, width: W, hrs: [], labels: [], ticks: '', nights: [], dusks: [], days: [], now: null };
    var X = function (d, m) { return ((d - a) * 1440 + m) * PXH / 60; };
    var fut = [], past = [], all = [], bare = [], d, k;
    for (d = a; d < b; d++) {
      for (k = 0; k < 24; k++) out.hrs.push({ t: String(k), cls: 'h-n' + (k === 0 ? ' is-zero' : '') });
      var r = D.days[d], prev = d > 0 ? D.days[d - 1] : null, z = r.z;
      var rows = G.dayRows(d, { en: en, alerts: al });
      rows.forEach(function (row) {
        var abs = d * 1440 + row.m, name = (en ? TAPE_NAME_EN[row.id] : TAPE_NAME[row.id]) || row.name;
        if (row.id === 'tzeit' && r.h != null && Math.abs(r.h - row.m) <= 3) return;
        var isPast = now != null && abs <= now;
        var L = { x: X(d, row.m), name: name, t: G.t(row.m), id: row.id, day: d, w: estWidth(name), pri: PRI[row.id] != null ? PRI[row.id] : 7, holy: !!row.holy, past: isPast, flag: row.alert != null, row: -1 };
        if (!(row.major || row.alert != null)) { bare.push(L.x); return; }
        (isPast ? past : fut).push(L); all.push(L);
      });
      /* the night along the bottom edge: twilight is broken, night is full */
      out.dusks.push({ x: X(d, z[0]), w: (z[2] - z[0]) * PXH / 60 });
      out.dusks.push({ x: X(d, z[11]), w: (z[12] - z[11]) * PXH / 60 });
      out.nights.push({ x: X(d, prev ? prev.z[12] - 1440 : 0), w: (z[0] - (prev ? prev.z[12] - 1440 : 0)) * PXH / 60 });
      if (d === b - 1) out.nights.push({ x: X(d, z[12]), w: (1440 - z[12]) * PXH / 60 });
      /* the two days change at different moments: the Hebrew one at sunset, the civil one at midnight */
      if (d + 1 < N) {
        var holy = G.isHoly(d + 1);
        out.days.push({ x: X(d, z[11]), cls: 'h-day is-heb' + (holy ? ' is-holy' : '') + (now != null && d * 1440 + z[11] <= now ? ' is-past' : ''), t: en ? G.dayName(d + 1, 1) + ' eve · ' + G.hebDate(d + 1, false, 1) : 'ליל ' + (G.wd(d + 1) === 6 ? 'שבת' : T.weekdays[G.wd(d + 1)]) + ' · ' + G.hebDate(d + 1) });
      }
      if (d > a) out.days.push({ x: X(d, 0), cls: 'h-day' + (now != null && d * 1440 <= now ? ' is-past' : ''), t: G.dayName(d, en) + ' · ' + G.gregDate(d, false, en) });
    }
    fut.sort(function (p, q) { return p.x - q.x; }); stairs(fut);
    var mirror = past.map(function (p) { return { x: -p.x, w: p.w, pri: p.pri, src: p }; });
    mirror.sort(function (p, q) { return p.x - q.x; }); stairs(mirror);
    mirror.forEach(function (m) { m.src.row = m.row; });
    all.forEach(function (L) {
      if (L.row < 0) { bare.push(L.x); return; }
      L.cls = 'zl r' + L.row + (L.past ? ' is-past' : '') + (L.holy ? ' is-holy' : ''); out.labels.push(L);
    });
    /* the path is drawn in the strip's own box: in Hebrew the future is on the left */
    out.ticks = bare.map(function (x) { var px = Math.round(en ? x : W - x) + .5; return 'M' + px + ' 0v9'; }).join('');
    if (now != null && now >= a * 1440 && now < b * 1440) out.now = { x: (now - a * 1440) * PXH / 60 };
    return out;
  };

  /** What the reading line reads, for the row under the tapes.
      following: "10:15 · חצות היום בעוד 1:20 שע׳". scrubbed (the hours tape was moved): the time under the line and what comes after it.
      another day, hours untouched: the day itself. back is the word of the way home. */
  G.lineRow = function (sel, abs, now, following, scrubbed, o) {
    o = o || {}; var en = o.en, today = Math.floor(now / 1440);
    var home = sel !== today ? (en ? 'Back to today' : 'חזרה להיום') : (en ? 'Now' : 'עכשיו');
    if (following && sel === today) {
      var nz = G.nextZman(now, o), text = '';
      if (nz) text = nz.tomorrow ? (en ? 'Tomorrow: ' : 'מחר: ') + nz.row.name + ' ' + G.t(nz.row.m) : nz.row.name + ' ' + (en ? 'in ' : 'בעוד ') + G.countdown(nz.abs - now, en);
      return { time: G.t(now % 1440), text: text, back: '' };
    }
    if (scrubbed) {
      var n2 = G.nextZman(abs, o), t2 = '';
      if (n2) t2 = (en ? 'Next: ' : 'הבא: ') + n2.row.name + ' ' + G.t(n2.row.m);
      return { time: G.t(abs % 1440), text: t2, back: home };
    }
    return { time: '', text: G.dayName(sel, en) + ', ' + G.hebDate(sel, false, en), back: home };
  };

  /** A month as a sheet: the tape cut into weeks, Sunday first. a..b-1 are the days of the month */
  G.sheet = function (a, b, o) {
    o = o || {}; var rows = [], first = a - G.wd(a), ev = o.events || {}, en = o.en;
    for (var s = first; s < b; s += 7) {
      var cells = [];
      for (var i = s; i < s + 7; i++) {
        if (i < 0 || i >= N) { cells.push({ i: -1, cls: 'sc is-void', h: '', g: '', lb: '', evs: [] }); continue; }
        var r = D.days[i], w = G.wd(i), h = G.heb(i), c = G.civ(i), inM = i >= a && i < b;
        var hebN = en ? String(h.d) : T.hebNums[h.d];
        cells.push({ i: i, cls: 'sc' + (inM ? '' : ' is-out') + (w === 6 ? ' is-shab' : '') + (G.has(i, 'y') ? ' is-yt' : '') + (i === o.today ? ' is-today' : '') + (i === o.sel ? ' is-sel' : '') + (o.today != null && i < o.today ? ' is-past' : ''),
          h: o.greg ? String(c.d) : hebN, g: o.greg ? hebN : String(c.d), lb: r.lb || '', x: r.c != null ? G.t(r.c) : r.h != null ? G.t(r.h) : '', evs: (ev[i] || []).slice(0, 3) });
      }
      rows.push({ cells: cells, n: rows.length });
    }
    return rows;
  };

  /* ---------- the engine ---------- */

  /** Brings the tapes to life. root holds .tapes with the months scroller, the days scroller and the hours scroller.
      Nothing here builds interface: the engine only moves what the markup already holds.

      The days tape and the months tape are two views of one position. Each is a scroller of the system, with the
      system's own momentum and snapping, and whichever the finger is on leads. The other one follows on the
      compositor, through a scroll-driven animation (scroll-timeline), so no frame of the motion waits for script.
      Where scroll-timeline is missing, the follower is moved with one transform per frame.

      o: { now(): minutes since the first day, rtl, start, startTime, noTimeline, tickMs,
           onDay(i), onRest(i, changed), onTime(abs, following, scrubbed), renderHours(center, done), onMidnight(today) } */
  G.mount = function (root, o) {
    var $ = function (s) { return root.querySelector(s); };
    var tapes = $('.tapes'), dS = $('.tp-d-scroll'), dStrip = $('.d-strip'), mIn = $('.m-in'), hS = $('.tp-h-scroll');
    var mStrips = Array.prototype.slice.call(root.querySelectorAll('.m-strip'));
    var sign = o.rtl === false ? 1 : -1, dir = -sign;
    var pos = function (el) { return sign * el.scrollLeft; };
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var setPos = function (el, v, smooth) { el.scrollTo({ left: sign * v, behavior: smooth && !reduce ? 'smooth' : 'instant' }); };
    var TL = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: --x') && CSS.supports('timeline-scope: --x'));
    var hasEnd = 'onscrollend' in window;
    var now = o.now(), today = Math.floor(now / 1440);
    var sel = o.start != null ? o.start : today, live = sel, driver = null, moving = false, raf = 0, endTimers = {};
    var mode = 'D', m0 = -1, d0 = 0, fingers = 0, rested = false;
    var hCenter = -1, hStart = 0, hT = o.startTime != null ? o.startTime : now, following = o.startTime == null && sel === today, scrubbed = o.startTime != null;
    var drag = null, dragged = false, selEl = null, dead = false, lastFlush = 0, restTimer = 0, restJob = null;

    tapes.style.setProperty('--m-travel', (N - 1) * PXM + 'px');
    tapes.style.setProperty('--d-travel', (N - 1) * PXD + 'px');
    if (TL && !o.noTimeline) tapes.classList.add('has-timeline'); else TL = false;

    function mark(i) {
      if (selEl) selEl.classList.remove('is-sel');
      selEl = i == null ? null : dS.querySelector('.dc[data-i="' + i + '"]');
      if (selEl) selEl.classList.add('is-sel');
    }
    function dock() {
      var off = live - today;   /* is today's hand still on the months tape? */
      tapes.classList.toggle('today-past', off > 30);
      tapes.classList.toggle('today-future', off < -11);
    }
    /* the date above the tapes counts along, but not more often than the eye can read it */
    function flush(t) {
      raf = 0; if (dead) return;
      if (t - lastFlush < 45) { raf = requestAnimationFrame(flush); return; }
      lastFlush = t; dock(); o.onDay && o.onDay(live);
    }
    /* what belongs to rest (the hours of the new day, the page) waits until the tapes and the fingers are still */
    function later(job) { restJob = job; clearTimeout(restTimer); restTimer = setTimeout(runRest, 80); }
    function runRest(force) {
      clearTimeout(restTimer); if (dead || !restJob) return;
      if (force !== true && (fingers > 0 || moving || drag)) { restTimer = setTimeout(runRest, 80); return; }
      var j = restJob; restJob = null; j();
    }
    function whenEnds(name, fn) {
      if (hasEnd) return;
      clearTimeout(endTimers[name]);
      endTimers[name] = setTimeout(function again() { if (fingers > 0) { endTimers[name] = setTimeout(again, 140); return; } fn(); }, 140);
    }
    function shift(els, px) { for (var k = 0; k < els.length; k++) els[k].style.transform = px ? 'translate3d(' + px + 'px,0,0)' : ''; }

    /* the months scroller rests on the same day as the days tape, so that a finger can take it at any moment */
    function anchorM(i) {
      if (m0 === i * PXM) return; m0 = i * PXM;
      for (var k = 0; k < mStrips.length; k++) mStrips[k].style.setProperty('--m0', m0 + 'px');
      setPos(mIn, m0);
      if (!TL) shift(mStrips, 0);
    }
    /* who leads: the days tape (the months follow it) or the months tape (the days follow it, 44/9 times faster) */
    function lead(who) {
      if (who === mode) return -1;
      var i;
      if (who === 'M') {
        i = G.clamp(Math.round(pos(dS) / PXD)); d0 = i * PXD;
        dStrip.style.setProperty('--d0', d0 + 'px');
        setPos(dS, d0); anchorM(i);
        mode = 'M'; tapes.classList.add('is-mdrive');
      } else {
        i = G.clamp(Math.round(pos(mIn) / PXM)); d0 = i * PXD;
        mode = 'D'; tapes.classList.remove('is-mdrive');
        if (!TL) shift([dStrip], 0);
        setPos(dS, d0); m0 = -1; anchorM(i);
      }
      return i;
    }

    /* the hours window: nine days around the day the line reads */
    function hours(center, done) {
      if (center === hCenter) return done && done();
      hCenter = center; hStart = Math.max(0, center - 4) * 1440;
      o.renderHours(center, function () { done && done(); });
    }
    function placeHours() { setPos(hS, (hT - hStart) * PXH / 60); }

    function settle(i, atOnce) {
      i = G.clamp(i);
      var changed = i !== sel || moving, byHours = driver === 'H'; moving = false; sel = live = i; mark(i); dock(); anchorM(i);
      if (!byHours) {
        if (i === today && (following || changed)) { following = true; scrubbed = false; hT = o.now(); }
        else if (changed) { following = false; hT = i * 1440 + (((hT % 1440) + 1440) % 1440); }
      }
      driver = null;
      o.onDay && o.onDay(i); o.onTime && o.onTime(hT, following, scrubbed);
      var first = !rested; rested = true;
      later(function () {
        if (!byHours) hours(i, placeHours);
        if (changed || first) o.onRest && o.onRest(i, changed);
      });
      if (atOnce) runRest(true);
    }
    function step(i) {
      if (!moving) { moving = true; mark(null); }
      if (i !== live) { live = i; if (!raf) raf = requestAnimationFrame(flush); }
    }

    /* days: the system scrolls, we only read where it is */
    function onD() {
      if (mode !== 'D') return;
      var p = pos(dS);
      if (!TL) shift(mStrips, dir * (p * PXM / PXD - m0));
      step(G.clamp(Math.round(p / PXD)));
      whenEnds('d', dEnd);
    }
    function dEnd() {
      if (drag || dead || mode !== 'D') return;
      if (driver === 'H') { live = G.clamp(Math.round(pos(dS) / PXD)); mark(live); moving = false; anchorM(live); return; }
      settle(Math.round(pos(dS) / PXD));
    }
    /* months: the same position, read 44/9 times coarser */
    function onM() {
      if (mode !== 'M') return;
      var p = pos(mIn);
      if (!TL) shift([dStrip], dir * (p * PXD / PXM - d0));
      step(G.clamp(Math.round(p / PXM)));
      whenEnds('m', mEnd);
    }
    function mEnd() {
      if (mode !== 'M' || drag || dead) return;
      var i = lead('D'); driver = 'D'; moving = true; settle(i);
    }
    /* hours: independent, and when midnight passes under the line the days tape advances like a counter */
    function onH() {
      if (driver !== 'H' && driver !== 'H0') return;
      hT = hStart + pos(hS) * 60 / PXH;
      if (driver === 'H') {
        var d = G.clamp(Math.floor(hT / 1440));
        if (d !== sel) { sel = d; setPos(dS, d * PXD, true); }
      }
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (!dead) o.onTime && o.onTime(hT, false, true); });
      whenEnds('h', hEnd);
    }
    function hEnd() {
      if (drag || dead) return;
      if (driver === 'H0') { driver = null; following = true; scrubbed = false; hT = o.now(); o.onTime && o.onTime(hT, true, false); return; }
      if (driver !== 'H') return;
      var c = sel; driver = null; anchorM(c);
      o.onTime && o.onTime(hT, false, true);
      later(function () { hours(c, placeHours); o.onRest && o.onRest(c, true); });
    }

    function take(name) {
      if (name === 'M') { if (mode !== 'M') lead('M'); driver = 'M'; return; }
      if (mode === 'M') { var i = lead('D'); driver = null; moving = true; settle(i); }
      if (name === 'H') { runRest(true); following = false; scrubbed = true; }
      driver = name;
    }
    /* a touch that never became a scroll leaves the months tape as it was */
    function release(name) { if (name === 'M' && mode === 'M' && !moving) { lead('D'); if (driver === 'M') driver = null; } }

    /* a mouse cannot fling a scroller, so it gets a plain drag; fingers and trackpads use the system's own scrolling */
    function down(name, el) {
      return function (e) {
        if (e.pointerType !== 'mouse') { take(name); return; }
        if (e.button !== 0) return;
        take(name); dragged = false;
        drag = { name: name, el: el, x0: e.clientX, p0: pos(el), pts: [[e.timeStamp, e.clientX]] };
        el.setPointerCapture(e.pointerId);
      };
    }
    function move(e) {
      if (!drag) return;
      var dx = e.clientX - drag.x0;
      if (!dragged && Math.abs(dx) > 4) { dragged = true; tapes.classList.add('is-drag'); }
      if (!dragged) return;
      setPos(drag.el, drag.p0 - sign * dx);
      drag.pts.push([e.timeStamp, e.clientX]); if (drag.pts.length > 6) drag.pts.shift();
    }
    function up(e) {
      if (!drag) { if (e.pointerType !== 'mouse' && e.type === 'pointerup' && e.target.closest && e.target.closest('.m-in')) release('M'); return; }
      var g = drag; drag = null;
      if (!dragged) { release(g.name); if (driver === g.name) driver = null; return; }
      var a = g.pts[0], z = g.pts[g.pts.length - 1], v = z[0] > a[0] ? (z[1] - a[1]) / (z[0] - a[0]) : 0;
      var unit = g.name === 'D' ? PXD : g.name === 'M' ? PXM : 0, p = pos(g.el) - sign * v * 180;
      if (unit) p = Math.round(p / unit) * unit;
      var max = g.el.scrollWidth - g.el.clientWidth; p = Math.max(0, Math.min(max, p));
      var done = function () { tapes.classList.remove('is-drag'); g.name === 'D' ? dEnd() : g.name === 'M' ? mEnd() : hEnd(); };
      if (Math.abs(p - pos(g.el)) < 1) { done(); return; }
      var fired = false, once = function () { if (fired) return; fired = true; g.el.removeEventListener('scrollend', once); done(); };
      if (hasEnd) g.el.addEventListener('scrollend', once); else setTimeout(once, 600);
      setPos(g.el, p, true);
    }

    function goTo(i, smooth) {
      i = G.clamp(i);
      if (mode === 'M') lead('D');
      driver = 'D';
      if (i === Math.round(pos(dS) / PXD)) { settle(i); return; }
      moving = true; mark(null);
      var far = Math.abs(i - sel) > 400 || smooth === false || reduce;
      setPos(dS, i * PXD, !far);
      if (!hasEnd || far) setTimeout(dEnd, far ? 0 : 900);
    }
    function goNow() {
      following = true; scrubbed = false; hT = o.now(); today = Math.floor(hT / 1440);
      if (sel !== today || mode === 'M') { goTo(today); return; }
      runRest(true); driver = 'H0'; var p = (hT - hStart) * PXH / 60;
      if (Math.abs(p - pos(hS)) < 1) { hEnd(); return; }
      setPos(hS, p, true); if (!hasEnd || reduce) setTimeout(hEnd, reduce ? 0 : 700);
    }
    function tapD(e) {
      if (dragged) { dragged = false; return; }
      var c = e.target.closest && e.target.closest('.dc'); if (c) goTo(+c.getAttribute('data-i'));
    }
    /* a tap on the months tape goes to that day; on a month's name, to its first day */
    function tapM(e) {
      if (dragged) { dragged = false; return; }
      var r = tapes.getBoundingClientRect(), lineX = sign < 0 ? r.right - 110 : r.left + 110;
      var i = G.clamp(sel + Math.round(-sign * (e.clientX - lineX) / PXM));
      var upper = e.clientY - r.top < 24, h = G.heb(i), c = G.civ(i);
      if (upper && h.d <= 5) i = i - h.d + 1; else if (!upper && c.d <= 6) i = i - c.d + 1;
      goTo(i);
    }
    function key(e) {
      var k = e.key, f = sign < 0 ? 1 : -1, n = k === 'ArrowLeft' ? f : k === 'ArrowRight' ? -f : k === 'ArrowDown' ? 7 : k === 'ArrowUp' ? -7 : k === 'PageDown' ? 30 : k === 'PageUp' ? -30 : 0;
      if (n) { e.preventDefault(); goTo(sel + n); }
    }
    function tick() {
      if (dead) return;
      var n = o.now(), t2 = Math.floor(n / 1440);
      if (t2 !== today) { today = t2; o.onMidnight && o.onMidnight(today); }
      if (following && !driver && !drag && sel === today) { hT = n; placeHours(); o.onTime && o.onTime(hT, true, false); }
    }
    function finger(n) { return function (e) { fingers = Math.max(0, n ? e.touches.length : e.touches.length); }; }

    var pv = { passive: true };
    var L = [
      [dS, 'scroll', onD, pv], [mIn, 'scroll', onM, pv], [hS, 'scroll', onH, pv],
      [dS, 'scrollend', dEnd], [mIn, 'scrollend', mEnd], [hS, 'scrollend', hEnd],
      [dS, 'pointerdown', down('D', dS)], [mIn, 'pointerdown', down('M', mIn)], [hS, 'pointerdown', down('H', hS)],
      [dS, 'wheel', function () { take('D'); }, pv], [mIn, 'wheel', function () { take('M'); }, pv], [hS, 'wheel', function () { take('H'); }, pv],
      [tapes, 'touchstart', finger(1), pv], [tapes, 'touchend', finger(0), pv], [tapes, 'touchcancel', finger(0), pv],
      [tapes, 'pointermove', move], [tapes, 'pointerup', up], [tapes, 'pointercancel', up],
      [dS, 'click', tapD], [mIn, 'click', tapM], [tapes, 'keydown', key]
    ];
    L.forEach(function (l) { l[0].addEventListener(l[1], l[2], l[3]); });
    var timer = setInterval(tick, o.tickMs || 1000);

    /* first placement, without motion */
    setPos(dS, sel * PXD); anchorM(sel); mark(sel); dock();
    hours(sel, function () { placeHours(); o.onDay && o.onDay(sel); o.onTime && o.onTime(hT, following, scrubbed); rested = true; o.onRest && o.onRest(sel, true); });
    lastFlush = -100;

    return {
      goTo: goTo, goNow: goNow,
      week: function (n) { goTo(sel + 7 * n); },
      state: function () { return { sel: sel, live: live, today: today, time: hT, following: following, scrubbed: scrubbed, driver: driver, mode: mode, timeline: TL }; },
      destroy: function () { dead = true; clearInterval(timer); clearTimeout(restTimer); for (var k in endTimers) clearTimeout(endTimers[k]); L.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); }); }
    };
  };
})();
