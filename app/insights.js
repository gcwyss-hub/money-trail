/* Insights: what his spending looks like. The pay period as blocks on a stand, then the sentence that matters, the pace, where it went and what stood out. */
(function (root) {
'use strict';
const M = root.MT, S = root.MTStore, U = root.MTUI, h = U.h, s = U.s, doc = document;

/* What the page remembers while the app is open: the pay period he stepped to (null is now), and the last picture, so the next one can move on from there. */
const st = {start: null, door: false, step: false, out: null, room: 0, under: 0, width: 0};
/* Every figure is a door to the entries behind it. After a door the same pay period is still open when he comes back; otherwise the page starts at now. */
const door = want => { st.door = true; U.go('activity', want); };

/* ---------- words ---------- */
const and = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
const times = n => n === 1 ? 'Once' : n === 2 ? 'Twice' : n + ' times';
const money = (n, cls) => h('span.amt' + (cls ? '.' + cls : ''), {text: U.cash(n, 0)});
const catName = c => M.CATS[c] || 'Other';
const lapWord = v => v.real ? 'pay period' : 'month';
/* 'Dec 15 to Jan 14', or the month when there is no payday. The year is added once it is needed to tell two apart. */
const span = (l, v) => (v.real ? U.date(l.start) + ' to ' + U.date(l.last) : M.dt(l.start).toLocaleDateString('en-US', {month: 'long'})) + (M.gap(l.last, v.t) > 300 ? ', ' + l.last.slice(0, 4) : '');
/* What a day was spent on, the largest first and as many names as fit: 'Lyft, Tim Hortons twice and 2 more'. */
function what(items, room) {
  const by = {}; items.forEach(x => { const w = x.w || catName(x.c), p = by[w] || (by[w] = {w, a: 0, n: 0}); p.a += x.a; p.n++; });
  const l = Object.values(by).sort((a, b) => b.a - a.a).map(p => p.w + (p.n > 1 ? ' ' + times(p.n).toLowerCase() : ''));
  for (let k = Math.min(4, l.length); ; k--) { const line = and(k < l.length ? l.slice(0, k).concat(l.length - k + ' more') : l); if (k < 2 || line.length <= room) return line; }
}

/* ---------- the numbers ---------- */
/* M.sum sorts every entry each time it is asked, so each pay period first gets its own small copy of the data. With years of entries that keeps the page quick. */
function boxes(D, laps) { const out = laps.map(() => ({settings: D.settings, items: {}})); for (const k in D.items) { const d = D.items[k].d, j = laps.findIndex(l => d >= l.start && d <= l.last); if (j >= 0) out[j].items[k] = D.items[k]; } return out; }

/* Everything the page shows, worked out once per drawing. */
function read(D, t) {
  const laps = M.laps(D, t, 60), i = Math.max(0, laps.findIndex(l => l.start === st.start)), l = laps[i], lo = Math.max(0, i - 5), near = laps.slice(lo, lo + 7), box = boxes(D, near);
  /* Days after the last entry are unknown, not free. Once nothing was written for three days, the page only speaks up to that last entry. */
  const fresh = M.fresh(D, t), silent = fresh.days >= 3 ? fresh.entry : t;
  const sums = near.map((q, j) => { const end = q.last < t ? q.last : t, open = silent < end && silent >= q.start, to = open ? silent : end; return {l: q, box: box[j], open, to, n: M.gap(q.start, to) + 1, fair: M.fair(D, q.start), day: M.sum(box[j], q.start, to, {everyday: true}), all: M.sum(box[j], q.start, to)}; });
  const me = sums[i - lo], old = sums[i - lo + 1], n = me.n, v = {D, t, laps, i, l, me, old, sums, n, sum: me.day, real: M.cycle(D, t).real, hues: {}};
  v.hueAc = id => v.hues[id] || (v.hues[id] = U.hueAc(id));                                          // these two work out every balance, so ask once per account
  v.hueCat = c => v.hues['c ' + c] || (v.hues['c ' + c] = U.hueCat(c));

  /* The pay period before, but only the same number of days, and only if it was written down from its first day. */
  if (old && old.fair) { const m = Math.min(n, old.n), first = q => M.sum(q.box, q.l.start, M.addD(q.l.start, m - 1), {everyday: true}); v.same = {n: m, now: first(me), then: first(old)}; }

  /* The accounts that are filled back up on payday, together. An entry from before they existed counts by its category. */
  const from = (D.settings.pots || {}).from || ''; v.pots = M.pots(D, t).filter(p => !p.carry && p.plan > 0 && M.acct(D, p.ac));
  v.potOf = x => v.pots.findIndex(p => x.d >= from ? p.ac === x.ac : p.cats.includes(x.c));
  v.plan = v.pots.reduce((a, p) => a + (l.now ? p.plan : p.monthly || p.plan), 0);
  sums.forEach(q => { q.run = v.pots.length ? q.all.items.filter(x => v.potOf(x) >= 0) : q.day.items; q.spent = M.r2(q.run.reduce((a, x) => a + x.a, 0)); });
  return v;
}
/* Money added up day by day: one number for the end of each day. */
function climb(items, start, days) { const out = Array(days).fill(0); items.forEach(x => { const k = M.gap(start, x.d); if (k >= 0 && k < days) out[k] += x.a; }); for (let k = 0; k < days; k++) out[k] = M.r2(out[k] + (out[k - 1] || 0)); return out; }
const firstDay = v => Object.values(v.D.items).reduce((m, x) => x.d < m ? x.d : m, v.t);

/* ---------- the landscape: one block a day on a stand, weeks as rows ---------- */
/* A parallel projection, so a dollar is as tall in the last week as in the first. On the ground x runs along a week and y from week to week; up is up. */
const TURN = 24 * Math.PI / 180, TILT = 44 * Math.PI / 180, A = Math.cos(TURN), B = Math.sin(TURN) * Math.sin(TILT), C = -Math.sin(TURN), E = Math.cos(TURN) * Math.sin(TILT);
const at = (x, y) => [A * x + C * y, B * x + E * y], f = v => String(Math.round(v * 100) / 100), move = (x, y) => `translate(${f(x)} ${f(y)})`, flat = (x, y) => `matrix(${[A, B, C, E, x, y].map(f).join(' ')})`;

/* A box with round corners. Its outline on the ground is always the same, so the curves are worked out once and reused at every height. */
function shape(w, d, r) {
  const Q = Math.PI / 2, go = (x, y) => at(x, y).map(f).join(' '), line = (x, y) => 'l' + go(x, y), W = w - 2 * r, H = d - 2 * r;
  const arc = (a, b) => { const k = 4 / 3 * Math.tan((b - a) / 4), x0 = Math.cos(a), y0 = Math.sin(a), x1 = Math.cos(b), y1 = Math.sin(b); return 'c' + go(-r * k * y0, r * k * x0) + ' ' + go(r * (x1 + k * y1 - x0), r * (y1 - k * x1 - y0)) + ' ' + go(r * (x1 - x0), r * (y1 - y0)); };
  const L = at(r - r * Math.cos(TURN), d - r + r * Math.sin(TURN)), R = at(w - r + r * Math.cos(TURN), r - r * Math.sin(TURN));      // where the outline is widest on the screen
  const near = arc(Math.PI - TURN, Q) + line(W, 0) + arc(Q, 0) + line(0, -H) + arc(0, -TURN), back = arc(-TURN, 0) + line(0, H) + arc(0, Q) + line(-W, 0) + arc(Q, Math.PI - TURN), start = z => 'M' + f(L[0]) + ' ' + f(L[1] - z);
  return {L, R, edge: z => start(z) + near, side: (a, b) => start(a) + near + 'v' + f(a - b) + back + 'z', top: start(0) + near + arc(-TURN, -Q) + line(-W, 0) + arc(-Q, -Math.PI) + line(0, H) + arc(Math.PI, Math.PI - TURN) + 'z',
    turns: [0].concat([at(r, d), at(w - r, d), at(w - r + r * Math.SQRT1_2, d - r + r * Math.SQRT1_2), at(w, d - r), at(w, r)].map(q => (q[0] - L[0]) / (R[0] - L[0])), 1)};      // where the light changes along the side
}
/* One height for one dollar in every pay period, so a quiet one looks quiet. A day far above all others would flatten them, so it is cut and its amount printed. */
function scale(v) {
  const l = [].concat(...v.sums.slice(0, 6).map(q => Object.values(q.day.day))).sort((a, b) => b - a), mid = l[l.length >> 1]; let k = 0;
  while (k < l.length - 3 && (l[k] > l[k + 1] * 1.8 || l[k] > mid * 8)) k++;
  return k ? l[k] * 1.1 : l[0] || 1;
}
function land(v, W, grow) {
  const {l, t} = v, em = parseFloat(getComputedStyle(doc.documentElement).fontSize), weeks = q => Math.ceil((M.dt(q.start).getDay() + q.days + (v.real ? 1 : 0)) / 7), rows = weeks(l), most = Math.max(rows, ...v.laps.slice(0, 12).map(weeks));      // blocks keep their size from one pay period to the next
  const rim = .32, p = Math.min(80, (W - 14) / ((7 + 2 * rim) * A - (most + 2 * rim) * C)), gap = p * .14, q = p - gap, m = p * rim, foot = Math.round(em * 1.24), tall = p * 3, top = scale(v), lead = M.dt(l.start).getDay();
  const block = shape(q, q, p * .17), face = shape(q - 2.6, q - 2.6, p * .17 - 1.3), slab = shape(7 * p + 2 * m, rows * p + 2 * m, p * .42), mid = at(q / 2, q / 2), inset = at(1.3, 1.3), pos = k => at(m + k % 7 * p + gap / 2, m + Math.floor(k / 7) * p + gap / 2);

  const days = []; for (let k = 0; k < l.days; k++) days.push({k, d: M.addD(l.start, k), items: [], by: {}});
  v.sum.items.forEach(x => { const d = days[M.gap(l.start, x.d)], c = v.hueAc(x.ac); d.items.push(x); d.by[c] = (d.by[c] || 0) + x.a; });
  days.forEach(d => { d.v = v.sum.day[d.d] || 0; d.fixed = !d.v && v.me.all.day[d.d] > 0; d.next = d.d > t; d.gap = !d.next && d.d > v.me.to; d.cut = d.v > top; d.z = d.cut ? tall * 1.14 : d.v ? Math.max(2, d.v / top * tall) : d.next || d.gap ? 0 : 3; [d.x, d.y] = pos(lead + d.k); });
  const peak = days.reduce((a, d) => d.v > a.v ? d : a), room = Math.max(6, ...days.filter(d => d.v).map(d => d.z - d.y + (d.cut || d === peak ? em * 1.25 : 4)));

  /* Paint and light: one set for each account colour, shared by all blocks. */
  const used = [...new Set([].concat(...days.map(d => Object.keys(d.by))))], stops = (list, c) => list.map((o, k) => s('stop', {offset: f(o * 100) + '%', class: c + k}));
  const side = (id, g, cls) => s('linearGradient', {id, class: cls, gradientUnits: 'userSpaceOnUse', x1: f(g.L[0]), x2: f(g.R[0]), y1: 0, y2: 0}, stops(g.turns, 'in-s')), lid = (id, cls) => s('linearGradient', {id, class: cls, x1: 0, y1: 0, x2: 1, y2: 1}, stops([0, 1], 'in-t'));
  const blur = (id, by) => s('filter', {id, x: '-20%', y: '-20%', width: '140%', height: '160%'}, s('feGaussianBlur', {stdDeviation: f(by)}));
  const defs = s('defs', null, used.map(c => [side('in-side-' + c, block, c), lid('in-top-' + c, c)]), side('in-side-stand', slab, 'in-stand'), lid('in-top-stand', 'in-stand'), s('linearGradient', {id: 'in-deep', x1: 0, y1: 0, x2: 0, y2: 1}, stops([.3, 1], 'in-d')),
    blur('in-soft', p * .075), blur('in-softer', p * .3), s('clipPath', {id: 'in-slot'}, s('path', {d: block.side(0, 900)})), s('clipPath', {id: 'in-board'}, s('path', {d: slab.top})));

  /* A cut block shows a crack all around, dark inside, with its amount on top. */
  const crack = z => { const l = [0, 1, 2, 3, 4, 5, 6].map(j => at(j / 6 * q, q)).concat([1, 2, 3, 4].map(j => at(q, q - j / 4 * q))).map((c, j) => [c[0], c[1] - z + (j % 2 ? -3 : 3)]), row = (l, up) => l.map(c => f(c[0]) + ' ' + f(c[1] - up)).join('L'); return 'M' + row(l, 6) + 'L' + row(l.slice().reverse(), 0) + 'z'; };
  let shade = '';
  const blocks = days.map(d => {
    const g = s('g', {class: 'in-b', transform: move(d.x, d.y), 'data-k': d.k, style: `--z:${f(d.z)}px;--n:${(lead + d.k) % 7 + Math.floor((lead + d.k) / 7)}`}), up = s('g.in-up'), num = c => s('text', {class: 'in-num ' + c, transform: flat(mid[0], mid[1] - d.z), text: +d.d.slice(8)});
    if (!d.v) { g.append(s('path', {class: 'in-tile', d: block.top}), up); if (d.z) up.append(s('path', {class: 'in-rim', d: block.side(0, d.z)}), s('path', {class: 'in-low', d: block.top, transform: move(0, -d.z)})); up.append(num('off')); return g; }
    const len = Math.min(d.z * .5, p * .6) + 3, box = [[0, q], [0, 0], [q, 0], [q, q]].map(c => at(c[0], c[1])); shade += 'M' + [box[0], box[1], ...box.slice(1).map(c => [c[0] + len, c[1] + len * .1]), box[3]].map(c => f(c[0] + d.x) + ' ' + f(c[1] + d.y + 1)).join('L') + 'z';
    /* The account that took most lies on top, so the colour seen from above is the answer. */
    const parts = Object.keys(d.by).sort((a, b) => d.by[a] - d.by[b]), last = parts[parts.length - 1]; let z = 0;
    parts.forEach(c => { const z1 = z + d.by[c] / d.v * d.z; up.append(s('path', {d: block.side(z, z1), fill: `url(#in-side-${c})`})); if (z) up.append(s('path', {class: 'in-seam', d: block.edge(z)})); z = z1; });
    up.append(s('path', {d: block.side(0, d.z), fill: 'url(#in-deep)'})); if (d.cut) up.append(s('path', {class: 'in-crack ' + last, d: crack(d.z * .62), 'clip-path': 'url(#in-slot)'}));
    up.append(s('path', {class: 'in-edge ' + last, d: block.top, transform: move(0, -d.z)}), s('path', {d: face.top, fill: `url(#in-top-${last})`, transform: move(inset[0], inset[1] - d.z)}), num(last));
    g.append(s('path', {class: 'in-well', d: block.top}), up); return g;
  });
  const now = days.find(d => d.d === t), ring = now && s('path', {class: 'in-ring', d: block.top, transform: move(now.x, now.y)}), end = pos(lead + l.days), pole = at(q * .5, q * .14);
  const flag = v.real && s('g.in-flag', {transform: move(end[0], end[1])}, s('path', {class: 'in-tile', d: block.top}), s('text', {class: 'in-num off', transform: flat(mid[0], mid[1]), text: +l.end.slice(8)}),
    s('g', {transform: move(pole[0], pole[1])}, s('ellipse', {class: 'in-foot', rx: 4, ry: 2.4}), s('path', {class: 'in-pole', d: `M0 0v${f(-p * .95)}`}), s('path', {class: 'in-pen', transform: `translate(.8 ${f(-p * .95)}) scale(${f(p / 40)})`, d: 'M0 0c6-3 9 3 17 0l-3.500 6 3.500 6c-8 3-11-3-17 0z'})));
  const letters = 'SMTWTFS'.split('').map((c, k) => { const a = at(m + (k + .5) * p, rows * p + 2 * m); return s('text', {class: 'in-day', transform: `matrix(${f(A)} ${f(B)} 0 1 ${f(a[0])} ${f(a[1] + foot / 2)})`, text: c}); });
  const tags = days.filter(d => d.v && (d.cut || d === peak)).map(d => s('g', {class: 'in-tag', 'data-k': d.k}, s('text.amt', {x: f(d.x + mid[0]), y: f(d.y - d.z - em * .52), text: U.cash(d.v, 0)})));

  const low = at(7 * p + 2 * m, rows * p + 2 * m)[1] + foot, H = room + low + 14, dx = (W - slab.R[0] + slab.L[0]) / 2 - slab.L[0];
  /* Three sheets on top of each other: while blocks move, only the blocks are painted again and never the soft shadows. */
  const sheet = (cls, a, ...kids) => s('svg.' + cls, Object.assign({width: f(W), height: f(H), viewBox: `0 0 ${f(W)} ${f(H)}`}, a), s('g', {transform: move(dx, room)}, kids)), hidden = {'aria-hidden': 'true'};
  const svg = sheet('in-land', {role: 'img', 'aria-label': tell(v, peak)}, ring, blocks, flag, tags), stage = h('div.in-stage' + (grow ? '.grow' : ''), {style: `--k:${f(Math.max(1, Math.min(1.35, p / 52)))}`},
    sheet('in-base', hidden, defs, s('path', {class: 'in-under', d: slab.side(-foot - 6, -foot), filter: 'url(#in-softer)'}), s('path', {d: slab.side(-foot, 0), fill: 'url(#in-side-stand)'}), s('path', {class: 'in-lip', d: slab.top}), s('path', {d: slab.top, fill: 'url(#in-top-stand)', transform: 'translate(0 1.200)'}), letters),
    sheet('in-shades', hidden, s('g', {'clip-path': 'url(#in-board)'}, s('path', {d: shade, filter: 'url(#in-soft)'}))), svg);
  if (grow) setTimeout(() => stage.classList.remove('grow'), 1200);                                  // the slots the blocks rise from are only needed while they rise
  /* The stand leaves a corner free at the lower left. Words that end at x may move up by this much. */
  const free = x => low - foot - at(0, rows * p + 2 * m)[1] - Math.max(0, x - dx - slab.L[0]) * B / A;
  return {svg, stage, days, peak, room, free, spot: d => [d.x + mid[0] + dx, d.y + mid[1] - d.z + room]};
}
const tell = (v, peak) => 'Everyday spending day by day, ' + span(v.l, v) + '. ' + (peak.v ? U.cash(v.sum.out) + ' on ' + U.n(Object.keys(v.sum.day).length, 'day') + '. The most was ' + U.cash(peak.v) + ' on ' + U.long(peak.d) + '.' : 'Nothing spent yet.');

/* A finger or a mouse on a picture. Sideways, or after a short hold, it looks around; up and down still scrolls the page; a quick tap is a tap. */
function feel(el, on) {
  let x = 0, y = 0, since = 0, live = false, moved = false, soon = 0, hold = 0; const stop = () => { clearTimeout(soon); clearTimeout(hold); live = false; };
  el.addEventListener('pointerdown', e => {
    stop(); x = e.clientX; y = e.clientY; since = e.timeStamp; moved = false; if (e.pointerType === 'mouse') return on.show(e);
    soon = setTimeout(() => on.show(e), 70); hold = setTimeout(() => { live = true; }, 240);           // not at once, so nothing twitches when he only scrolls past
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') return on.show(e); const dx = Math.abs(e.clientX - x), dy = Math.abs(e.clientY - y); if (dx < 8 && dy < 8 && !moved) return;
    if (!moved && dx > dy) live = true; moved = true; clearTimeout(hold); if (live) on.show(e); else clearTimeout(soon);
  });
  el.addEventListener('touchmove', e => { if (live && e.cancelable) e.preventDefault(); }, {passive: false});
  el.addEventListener('pointerup', e => { stop(); if (on.up && e.pointerType !== 'mouse') on.up(); }); el.addEventListener('pointercancel', () => { stop(); on.leave(); }); el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') on.leave(); });
  el.addEventListener('click', e => { if (on.tap && !moved && e.timeStamp - since < 450) on.tap(e); });
}

/* The picture with the line above it, and one real button per day for the keyboard and VoiceOver. */
function picture(v, W, grow) {
  const pic = land(v, W, grow), {svg, days} = pic, home = days.find(d => d.d === v.t) || pic.peak; let cur = home, up = null;
  const name = d => d.d === v.t ? 'Today' : U.week(d.d) + ', ' + U.date(d.d), story = (d, room) => d.next ? 'Still to come' : d.v ? what(d.items, room) : d.fixed ? 'Only rent or bills' : d.gap ? 'Nothing written down' : d.d === v.t ? 'Nothing spent yet' : 'Nothing spent';
  const open = d => { if (d.v || d.fixed) door({from: d.d, to: d.d, label: name(d)}); };
  const b = h('b'), small = h('small'), amt = h('span.big.amt'), line = h('button.in-line', {type: 'button', onclick: () => open(cur)}, h('span.rt', b, small), amt);
  const show = d => { cur = d; b.textContent = name(d); small.textContent = story(d, W / 11.5); U.setBig(amt, d.v); amt.hidden = d.next || d.gap; line.disabled = !(d.v || d.fixed); };
  const lift = (d, on) => svg.querySelectorAll(`[data-k="${d.k}"]`).forEach(n => n.classList.toggle('on', on));
  const pick = d => { if (d === up) return; if (up) lift(up, false); if (d) lift(d, true); up = d; show(d || home); };
  const under = e => { const n = doc.elementFromPoint(e.clientX, e.clientY), k = n && n.closest('[data-k]'); return k && svg.contains(k) ? days[+k.dataset.k] : null; };
  feel(pic.stage, {show: e => { const d = under(e); if (d) pick(d); }, leave: () => pick(null), tap: e => { const d = under(e); if (d) open(d); }});

  const hits = days.filter(d => !d.next).map(d => { const [x, y] = pic.spot(d); return h('button.in-hit', {type: 'button', tabindex: d === home ? 0 : -1, style: `left:${f(x)}px;top:${f(y)}px`, 'aria-label': name(d) + ', ' + (d.v ? U.cash(d.v) + ', ' : '') + story(d, 1e3), onclick: () => open(d), onfocus: () => pick(d)}); });
  const keys = h('div.in-hits', {role: 'group', 'aria-label': 'Each day', onfocusout: () => pick(null), onkeydown: e => {
    const by = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -99, End: 99}[e.key]; if (!by) return; e.preventDefault();
    const k = Math.max(0, Math.min(hits.length - 1, hits.indexOf(doc.activeElement) + by)); hits.forEach((n, j) => { n.tabIndex = j === k ? 0 : -1; }); hits[k].focus({preventScroll: true});
  }}, hits);
  show(home);
  return Object.assign(pic, {line, view: h('div.in-pic', pic.stage, keys), wave: list => { list.forEach(d => lift(d, true)); setTimeout(() => list.forEach(d => { if (d !== up) lift(d, false); }), 2400); }});
}

/* ---------- the pay period: one pill ---------- */
const openLap = l => { st.start = l.now ? null : l.start; st.step = true; if (U.sheetOpen()) U.close(); U.draw(false); };
function pill(v) {
  const step = (icon, say, l) => h('button.in-step', {type: 'button', 'aria-label': say + ' ' + lapWord(v), disabled: !l, onclick: () => openLap(l)}, U.icon(icon));
  return h('div.in-pill', {role: 'group', 'aria-label': v.real ? 'Pay period' : 'Month'}, step('back', 'Earlier', v.laps[v.i + 1]), h('button.in-which', {type: 'button', onclick: allLaps}, span(v.l, v)), step('chev', 'Later', v.laps[v.i - 1]));
}
/* All of them in one list, for going further back than a few steps. */
const allLaps = () => U.open(() => {
  const v = read(U.D(), U.today()), box = boxes(v.D, v.laps), sums = v.laps.map((l, j) => M.sum(box[j], l.start, l.last, {everyday: true})), top = Math.max(1, ...sums.map(q => q.out));
  return {title: v.real ? 'Pay periods' : 'Months', body: [h('p.say', {text: 'Everyday spending, with rent and bills left out.'}), h('div', v.laps.map((l, j) => U.row({flat: true, tap: () => openLap(l), a: span(l, v), b: l.now ? 'Now' : l.whole ? U.n(sums[j].n, 'purchase') : 'From ' + U.date(firstDay(v)), v: money(sums[j].out), more: U.bar(sums[j].out / top, 'in-ink'), end: j === v.i ? U.icon('check', 'in-on') : null})))]};
});

/* ---------- the sentence that matters, and its parts by account ---------- */
/* 'less' and 'more' always come with an arrow, so the colour is never the only sign. */
const than = (d, after) => [h('span.in-diff.' + (d < 0 ? 'good' : 'warn'), U.icon(d < 0 ? 'down' : 'up'), money(Math.abs(d)), d < 0 ? ' less' : ' more'), after];
function total(v) {
  const {sum, l, same, n} = v, word = lapWord(v);
  if (!sum.n) return h('div.in-sum', h('h2.in-say', {text: l.now ? 'No everyday spending written down yet this ' + word + '.' : 'Nothing written down for these days.'}), l.now && v.laps[1] && U.link('Look at the last one', () => openLap(v.laps[1])));
  const d = same && M.r2(same.now.out - same.then.out), when = !same ? '' : l.now ? 'in the first ' + U.n(same.n, 'day') + ' of last ' + word + '.' : 'in the ' + word + ' before' + (same.n === l.days && same.n === v.old.l.days ? '.' : ', over the same ' + same.n + ' days.'), big = h('span.big.amt'); U.setBig(big, sum.out);
  return h('div.in-sum', h('button.in-total', {type: 'button', 'aria-label': U.cash(sum.out) + ' spent. See the purchases', onclick: () => door({from: l.start, to: l.last, cats: Object.keys(sum.cat), label: 'Everyday spending'})}, big),
    h('p.in-say', {text: 'spent ' + (l.now || v.me.open ? 'in ' + U.n(n, 'day') : 'in all') + ', rent and bills aside.'}), same && h('p.in-than', Math.abs(d) < 1 ? 'About the same as ' + when : than(d, ' than ' + when)),
    v.me.open && h('p.in-than', {text: 'Nothing is written down after ' + U.long(v.me.to) + ', so this may be too low.'}), v.me.open && U.link('Catch up', () => U.catchUp()));
}
const cube = c => s('svg', {class: 'in-cube ' + c, viewBox: '0 0 16 16', 'aria-hidden': 'true'}, s('path', {d: 'M8 1 14.500 4.400 8 7.800 1.500 4.400z'}), s('path', {d: 'M1.500 4.400 8 7.800V15L1.500 11.600z'}), s('path', {d: 'M14.500 4.400 8 7.800V15l6.500-3.400z'}));
function parts(v) {
  const by = {}; v.sum.items.forEach(x => { by[x.ac] = (by[x.ac] || 0) + x.a; });
  return v.sum.n ? h('div.in-keys', Object.keys(by).sort((a, b) => by[b] - by[a]).map(ac => { const name = M.an(v.D, ac) || 'No account'; return h('button.in-key', {type: 'button', onclick: () => door({from: v.l.start, to: v.l.last, ac, cats: Object.keys(v.sum.cat), label: name})}, cube(v.hueAc(ac)), h('span.nm', {text: name}), money(by[ac], 'mut')); })) : null;
}

/* ---------- the pace of the accounts that have to last ---------- */
/* Drawn in days across and percent up, then stretched to the card, so it needs no measuring. Money goes in steps, so the line has steps; each stands in the middle of its day. */
function pace(v) {
  const {l, me, old, n, pots, plan} = v, days = l.days, mine = climb(me.run, l.start, n), then = old && old.fair ? climb(old.run, old.l.start, Math.min(old.n, days)) : null; if (!plan && !mine[n - 1]) return null;
  const top = Math.max(plan, mine[n - 1], then ? then[then.length - 1] : 0) * 1.04, Y = a => f(100 - a / top * 100), steps = c => 'M.5 100' + c.map((a, k) => 'V' + Y(a) + 'H' + (k + 1 < c.length ? k + 1.5 : k + 1)).join('');
  const off = k => M.r2(plan * (k + 1) / days - mine[k]), flag = d => Math.abs(d) < 1 ? ['', 'On pace', ''] : [U.cash(Math.abs(d), 0), d > 0 ? ' under' : ' over', d > 0 ? 'good' : 'warn'];
  const layers = (pots.length ? pots : [null]).map((p, j) => ({hue: p ? 'h' + p.i % 4 : 'h5', c: p ? climb(me.run.filter(x => v.potOf(x) <= j), l.start, n) : mine}));

  const dot = h('i.in-dot'), wire = h('i.in-wire'), note = h('span'), say = h('p.say'), slide = h('input.in-slide', {type: 'range', min: 1, max: n, 'aria-label': 'Day', oninput: e => show(e.target.value - 1)});
  const show = k => {
    const x = (k + 1) / days * 100, y = mine[k] / top * 100, [sum, word, cls] = plan ? flag(off(k)) : [U.cash(mine[k], 0), '', ''], end = k === n - 1, day = U.long(M.addD(l.start, k));
    [dot, wire, note].forEach(e => { e.style.left = x + '%'; }); dot.style.bottom = y + '%'; wire.hidden = end; note.style.bottom = Math.max(9, y) + '%'; note.className = 'in-note ' + cls + (x > 58 ? ' left' : ''); note.replaceChildren(h('span.amt', {text: sum}), word); note.hidden = !mine[k] && end;
    say.replaceChildren(end ? '' : day + ': ', money(mine[k]), ...(plan ? [' of ', money(plan)] : []), ' used', end && !l.now ? '.' : ' by day ' + (k + 1) + ' of ' + days + '.'); slide.value = k + 1; slide.setAttribute('aria-valuetext', U.hide(day + ', ' + U.cash(mine[k], 0) + ' used' + (plan ? ', ' + sum + word : '')));
  };
  const last = flag(off(n - 1)), svg = s('svg', {class: 'in-pace', viewBox: `0 0 ${days} 100`, preserveAspectRatio: 'none', role: 'img', 'aria-label': (pots.length ? and(pots.map(p => p.name)) : 'Everyday spending') + ': ' + U.cash(mine[n - 1], 0) + ' used after ' + n + ' of ' + days + ' days' + (plan ? ', ' + (last[0] ? last[0] + last[1] : 'right on') + ' an even pace to ' + U.cash(plan, 0) : '') + '.'},
    layers.reverse().map(q => s('path', {class: 'in-area ' + q.hue, d: steps(q.c) + 'V100z'})), then && s('path', {class: 'in-then', d: steps(then)}), plan > 0 && s('path', {class: 'in-even', d: `M0 100L${days} ${Y(plan)}`}), s('path', {class: 'in-mine', d: steps(mine)}));
  const box = h('div.in-chart', svg, wire, dot, note, slide), pick = e => { const r = box.getBoundingClientRect(); show(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * days)))); }, home = () => show(n - 1); feel(box, {show: pick, up: home, leave: home}); home();
  const key = (mark, ...text) => h('span', h('i.' + mark), text);
  return U.card(plan ? 'Pace' : 'Running total', null, say, box, h('div.in-ax', h('span', {text: U.date(l.start)}), h('span', {text: U.date(v.real ? l.end : l.last)})),
    h('div.in-lines', pots.map(p => key('h' + p.i % 4, p.name)), plan > 0 && key('even', 'Even pace to ', money(plan)), then && key('then', l.now ? 'Last ' + lapWord(v) : 'The ' + lapWord(v) + ' before')),
    !plan && h('p.say', 'With a plan this also shows if you are on pace. ', U.link('Make a plan', () => U.go('plan'))));
}

/* ---------- where it went ---------- */
function where(v) {
  const {sum, same, l} = v; if (!sum.n) return null;
  const all = Object.keys(sum.cat).sort((a, b) => sum.cat[b] - sum.cat[a]), cut = all.length > 6 ? 5 : 6, rows = all.slice(0, cut).map(c => ({cats: [c], name: catName(c), icon: U.iconOf({c}), hue: v.hueCat(c)})); if (all.length > cut) rows.push({cats: all.slice(cut), name: 'Everything else', icon: 'list', hue: 'h5'});
  const count = {}, add = (q, r) => M.r2(r.cats.reduce((a, c) => a + (q.cat[c] || 0), 0));
  rows.forEach(r => { r.a = add(sum, r); r.n = sum.items.filter(x => r.cats.includes(x.c)).length; r.k = count[r.hue] = (count[r.hue] || 0) + 1; r.d = same ? M.r2(add(same.now, r) - add(same.then, r)) : 0; if (Math.abs(r.d) < 10 || Math.abs(r.d) < add(same.then, r) * .1) r.d = 0; });
  const paint = (r, cls) => h('i' + cls + '.' + r.hue, {style: `--p:${f(100 - (r.k - 1) * Math.min(28, 62 / Math.max(1, count[r.hue] - 1)))}%;flex-grow:${r.a}`}), fixed = v.me.all.fixed;
  return U.card('Where it went', null, h('div.in-split', {'aria-hidden': 'true'}, rows.map(r => paint(r, ''))),
    h('div', rows.map(r => U.row({tap: () => door({from: l.start, to: l.last, cats: r.cats, label: r.name}), icon: r.icon, hue: r.hue, a: r.name, b: [paint(r, '.in-sw'), Math.round(r.a / sum.out * 100) + '%, ' + U.n(r.n, 'purchase')],
      v: h('span.in-v', U.amt(r.a, {places: 2}), r.d ? h('small.' + (r.d < 0 ? 'good' : 'warn'), U.icon(r.d < 0 ? 'down' : 'up'), money(Math.abs(r.d)), h('span.sr', {text: r.d < 0 ? ' less' : ' more'})) : null)})),
      fixed ? U.row({tap: () => door({from: l.start, to: l.last, cats: Object.keys(M.FIXED), label: 'Rent and bills'}), icon: 'bills', hue: 'h4', a: 'Rent and bills', b: 'Not counted above', v: U.amt(fixed, {places: 2, cls: 'mut'})}) : null),
    rows.some(r => r.d) ? h('p.say', {text: 'Arrows compare with the same ' + U.n(same.n, 'day') + ' of the ' + lapWord(v) + ' before.'}) : null);
}

/* ---------- what stood out ---------- */
/* What to search for in Activity to get exactly these visits: the name, or what their names have in common. */
const query = l => l.every(x => x.w === l[0].w) ? l[0].w : M.placeKey(l[0].w);
/* At most three findings, each with a real test behind it, the most money first. A place or a category is mentioned once. */
function findings(v, pic) {
  const {D, l, sum, same} = v, out = [], add = (worth, about, o) => out.push(Object.assign({worth, about}, o)), key = x => M.placeKey(x.w), median = a => a.sort((p, q) => p - q)[a.length >> 1];
  const past = {}, visits = {}, bills = {}, from = M.addD(l.start, -120);
  for (const k in D.items) { const x = D.items[k]; if (!M.spent(x) || x.d < from || x.d > v.me.to) continue; const w = key(x); (past[x.c] = past[x.c] || []).push(x.a); (visits[w] = visits[w] || []).push(x.a); if (M.FIXED[x.c]) (bills[w] = bills[w] || []).push(x); }

  /* A category at least $25 and a quarter away from the same days last time, and the place behind it when one place explains most of it. */
  if (same) for (const c in Object.assign({}, same.now.cat, same.then.cat)) {
    const was = same.then.cat[c] || 0, now = same.now.cat[c] || 0, d = M.r2(now - was), way = Math.sign(d), by = {}; if (Math.abs(d) < 25 || Math.abs(d) < was * .25) continue;
    [[same.now, way], [same.then, -way]].forEach(([q, k]) => q.items.forEach(x => { if (x.c === c) { const p = by[key(x)] || (by[key(x)] = {w: x.w, a: 0}); p.a += x.a * k; } }));
    const top = Object.keys(by).sort((p, q) => by[q].a - by[p].a)[0], at = now ? l : v.old.l;
    add(Math.abs(d), [c, top], {icon: U.iconOf({c}), hue: v.hueCat(c), a: [money(Math.abs(d)), (d < 0 ? ' less on ' : ' more on ') + catName(c)], b: [(by[top].a >= Math.abs(d) * .6 && by[top].w ? 'Mostly ' + by[top].w + '. ' : '') + 'Compared with the same ' + U.n(same.n, 'day') + ' last time'], go: () => door({from: at.start, to: at.last, cats: [c], label: catName(c)})});
  }
  /* One purchase at least three times what is usual for its category, and well above what is usual for that place if he goes there often. */
  const usual = {}; for (const c in past) if (past[c].length > 5) usual[c] = median(past[c]);
  sum.items.forEach(x => { const u = usual[x.c], own = visits[key(x)] || []; if (!u || x.a <= 20 || x.a < u * 3 || (own.length > 3 && x.a < median(own) * 1.8)) return; add(x.a - u, [x.c, key(x)], {icon: U.iconOf(x), hue: v.hueCat(x.c), a: [U.amt(x.a), ' at ' + (x.w || catName(x.c))], b: [catName(x.c) + ' is usually about ', money(u), ' a time'], go: () => U.edit(x.id)}); });
  /* A place visited four times or more within seven days. */
  Object.values(sum.place).filter(p => p.n > 3).forEach(p => {
    const all = sum.items.filter(x => (key(x) || 'other') === p.k).reverse(); let best = []; all.forEach((x, j) => { const w = all.slice(j).filter(y => M.gap(x.d, y.d) < 7); if (w.length > best.length) best = w; }); if (best.length < 4) return;
    const a = best.reduce((n, x) => n + x.a, 0), one = best[0].d, two = best[best.length - 1].d; add(a, [p.k], {icon: U.iconOf(p), hue: v.hueCat(p.c), a: [p.w + ' ' + best.length + ' times in a week'], b: [money(a), ' in all, ' + (one === two ? 'on ' + U.date(one) : U.date(one) + ' to ' + U.date(two))], go: () => door({from: one, to: two, q: query(all), label: p.w})});
  });
  /* Many small ones: at least eight of $15 or less that add up to something. */
  const small = sum.items.filter(x => x.a <= 15), cents = M.r2(small.reduce((a, x) => a + x.a, 0));
  if (small.length > 7 && cents >= 40 && cents >= sum.out * .15) add(cents, ['small'], {icon: 'list', hue: 'h5', a: [small.length + ' purchases of $15 or less'], b: [money(cents), ' together, ' + Math.round(cents / sum.out * 100) + '% of the total'], go: () => door({from: l.start, to: l.last, cats: Object.keys(sum.cat), q: '<=15', label: '$15 or less'})});
  /* Days that cost nothing at all. Today is not over yet, so it does not count. */
  const over = pic.days.filter(d => d.d < v.t && !d.gap), free = over.filter(d => !d.v && !d.fixed);
  if (free.length > 1) add(free.length * median(Object.values(sum.day)), ['free'], {icon: 'calendar', hue: 'h0', a: [free.length + ' days with nothing spent'], b: ['Out of ' + over.length + (l.now ? ' so far' : '')], go: () => { scrollTo({top: 0, behavior: U.calm() ? 'auto' : 'smooth'}); setTimeout(() => pic.wave(free), 350); }});
  /* A bill that is not what it was last time. It comes back, so it counts for a year. */
  for (const w in bills) { const [x, y] = bills[w].sort((a, b) => a.d < b.d ? 1 : -1), d = y ? M.r2(x.a - y.a) : 0; if (x.d >= l.start && Math.abs(d) >= Math.max(1, y ? y.a * .02 : 0)) add(Math.abs(d) * 12, [w], {icon: U.iconOf(x), hue: 'h4', a: [x.w + (d > 0 ? ' went up by ' : ' went down by '), U.amt(Math.abs(d))], b: [U.amt(y.a), ' before, ', U.amt(x.a), ' now'], go: () => door({from: y.d, to: x.d, q: query(bills[w]), label: x.w})}); }

  const seen = {}; return out.sort((a, b) => b.worth - a.worth).filter(o => { if (o.about.some(k => seen[k])) return false; o.about.forEach(k => { seen[k] = 1; }); return true; }).slice(0, 3);
}
function stood(v, pic) {
  if (!v.sum.n) return null; const l = findings(v, pic);
  return U.card('What stood out', null, l.length ? h('div', l.map(o => h('button.row.in-find', {type: 'button', onclick: o.go}, U.tile(o.icon, o.hue), h('span.rt', h('b', o.a), h('small', o.b)), U.icon('chev', 'in-chev')))) : h('div.row.in-find', U.tile('check', 'h0'), h('span.rt', h('b', {text: 'Nothing unusual ' + (v.l.now ? 'this ' : 'in this ') + lapWord(v)}))));
}

/* ---------- places ---------- */
function spots(v) {
  const l = Object.values(v.sum.place).sort((a, b) => b.a - a.a).slice(0, 5); if (l.length < 3) return null;
  return U.card('Top places', null, h('div.in-track', {style: `--w:${Math.max(...l.map(p => U.cash(p.a, 2).length))}ch`}, l.map(p => U.row({tap: () => door({from: v.l.start, to: v.l.last, q: query(v.sum.items.filter(x => (M.placeKey(x.w) || 'other') === p.k)), label: p.w || 'Other'}), icon: U.iconOf(p), hue: v.hueCat(p.c), a: p.w || 'No name', b: times(p.n), more: U.bar(p.a / l[0].a), v: U.amt(p.a, {places: 2})}))));
}

/* ---------- the last pay periods side by side ---------- */
function compare(v) {
  const list = v.sums.slice(0, 6).filter(q => q.l.whole || q.run.length).reverse(), part = list.filter(q => !q.l.whole || q.open && !q.l.now), done = list.filter(q => !q.l.now && !part.includes(q)), plan = v.plan;
  if (list.length < 2) return U.card('Side by side', null, h('p.say', {text: 'Your first comparison comes on ' + U.long(v.l.end) + ', when this ' + lapWord(v) + ' is complete.'}));
  /* While a pay period is running, the darker part of each older bar is what was spent by the same day. */
  const top = Math.max(1, plan, ...list.map(q => q.spent)), by = v.l.now && v.n < v.l.days ? v.n : 0, early = q => by && !q.l.now && !part.includes(q) ? climb(q.run, q.l.start, Math.min(by, q.l.days)).pop() : 0, over = q => plan ? Math.max(0, M.r2(q.spent - plan)) : 0, good = done.filter(q => !over(q)).length;
  const say = !plan || !done.length ? null : done.length === 1 ? (over(done[0]) ? ['Last time it went ', money(over(done[0])), ' over the plan.'] : 'Last time it stayed within the plan.') : good && good < done.length ? good + ' of the last ' + done.length + ' stayed within the plan.' : 'The last ' + done.length + (good ? ' stayed within' : ' went over') + ' the plan.';
  const share = (a, q) => `height:${f(a / q.spent * 100)}%`, bar = q => h('button.in-col', {type: 'button', 'aria-pressed': String(q === v.me), 'aria-label': span(q.l, v) + ', ' + U.cash(q.spent, 0) + (q.l.now ? ' so far' : over(q) ? ', ' + U.cash(over(q), 0) + ' over the plan' : '') + '. Show it', onclick: () => { scrollTo({top: 0}); openLap(q.l); }},
    money(q.spent), h('span.in-rod' + (part.includes(q) ? '.part' : ''), {style: `--v:${f(q.spent / top)}`}, early(q) > 0 && h('i.by', {style: share(early(q), q)}), over(q) > 0 && h('i.over', {style: share(over(q), q)})), h('small', {text: v.real ? U.date(q.l.start) : M.dt(q.l.start).toLocaleDateString('en-US', {month: 'short'})}));
  return U.card('Side by side', null, say && h('p.say', say), h('div.in-bars', h('div.in-six', list.map(bar), plan > 0 && h('i.in-plan', {style: `--v:${f(plan / top)}`})), h('div.in-lines', plan > 0 && h('span', h('i.even'), 'Plan ', money(plan)), by && list.some(early) ? h('span', h('i.by'), 'By day ' + by) : null, part.length > 0 && h('span', h('i.part'), 'Partly written down'))));
}

/* ---------- in, out and kept ---------- */
function kept(v) {
  const l = v.sums.slice(0, 6).filter(q => q.l.whole && (q.all.in || q.all.out)), top = Math.max(1, ...l.map(q => Math.max(q.all.in, q.all.out))); if (!l.length) return null;
  if (!l.some(q => q.all.in)) return U.card('In, out and kept', null, h('p.say', {text: 'No pay is written down yet. Once it is, you see here what you kept each time.'}));
  return U.card('In, out and kept', null, h('div.in-track.in-flows', {style: '--w:5.4em'}, l.map(q => { const a = q.all.in, b = q.all.out, k = M.r2(a - b); return U.row({flat: true, tap: () => door({from: q.l.start, to: q.l.last, label: span(q.l, v)}), a: span(q.l, v), b: [a ? money(a) : 'Nothing', ' in, ', money(b), ' out' + (q.l.now || q.open ? ' so far' : '')],
    more: h('span.in-flow', {style: `--in:${f(a / top)};--out:${f(b / top)}`}, h('i.kept'), h('i.out'), k < 0 && h('i.over')), v: a ? h('span.in-v', money(Math.abs(k), k < 0 ? 'warn' : ''), h('small.mut', {text: k < 0 ? 'more out' : q.l.now || q.open ? 'left so far' : 'kept'})) : null}); })));
}

/* ---------- something that comes back every month but is not a bill yet ---------- */
function offer(v) {
  const no = S.ui.notBills || {}, r = v.l.now && M.repeats(v.D, v.t).find(r => r.every === 'month' && !no[M.placeKey(r.w)]); if (!r) return null;
  const never = () => { S.setUI({notBills: Object.assign({}, no, {[M.placeKey(r.w)]: 1})}); U.draw(false); U.toast('Okay, not a bill', {undo: () => { S.setUI({notBills: no}); U.draw(false); }}); };
  return U.card('Looks like a bill', null, h('p.say', h('b', {text: r.w}), ' took ', U.amt(r.a), ' ' + times(r.n).toLowerCase() + ', a month apart, the last on ' + U.long(r.last) + '. As a bill it is set aside before you spend.'),
    h('div.in-pair', U.btn('slim', 'Add to bills', () => U.bill(null, {name: r.w, amt: r.a, day: +r.last.slice(8), ac: r.ac}), 'plus'), U.link('Not a bill', never)));
}

/* ---------- the page ---------- */
/* After a step the stand and everything below it glide to their new place instead of jumping there. */
const glide = (list, by) => { if (Math.abs(by) > 1 && !U.calm()) list.forEach(e => e.animate([{transform: `translateY(${by}px)`}, {transform: 'none'}], {duration: 420, easing: 'cubic-bezier(.22,.8,.24,1)'})); };
const ASIDE = 344;      // how wide the words are when they stand beside the picture

U.screens.insights = {
  leave() { if (!st.door) st.start = null; st.door = false; },
  render(main, {enter, D, t}) {
    const mine = main.querySelector('.in-page'), controls = () => [...main.querySelectorAll('button,input')], focus = mine ? controls().indexOf(doc.activeElement) : -1, was = mine && st.step ? {room: st.room, under: st.under} : null;
    const v = read(D, t), wide = U.wide(), W = main.clientWidth - (wide ? 56 : 0), beside = wide && W > 860, pic = picture(v, beside ? W - ASIDE - 24 : W, enter || !!was && !U.calm()), sum = total(v), words = h('div.in-words', sum, parts(v)), run = pace(v), cards = [where(v), stood(v, pic), spots(v), compare(v)], flows = kept(v), bill = offer(v), put = (to, l) => to.append(...l.filter(Boolean));
    const page = h('div.page.stack.in-page' + (enter ? '.enter' : ''), h('div.title.in-title', h('h1', {text: 'Insights'}), pill(v)), h('div.in-hero', beside ? {class: 'in-hero beside', style: `--aside:${ASIDE}px`} : null, h('div', pic.line, pic.view), words));
    main.replaceChildren(page); if (run) (beside ? words : page).append(run);
    if (wide) { const a = h('div.in-stack'), b = h('div.in-stack'); page.append(h('div.in-cols', a, b)); [...cards, bill].forEach(c => put(a.offsetHeight <= b.offsetHeight ? a : b, [c])); put(page, [flows]); } else put(page, [...cards, flows, bill]);      // each card goes to the shorter column

    const big = sum.querySelector('.big'); if (big && !beside) sum.style.marginTop = -Math.max(0, pic.free(big.getBoundingClientRect().right - pic.svg.getBoundingClientRect().left + 10) - 6) + 'px';
    if (big && st.out != null) { big.dataset.v = st.out; U.count(big, v.sum.out); }
    Object.assign(st, {step: false, out: v.sum.out, room: pic.room, under: words.getBoundingClientRect().top + scrollY, width: main.clientWidth});
    if (was) { glide([pic.stage], was.room - pic.room); if (!beside) glide([words, ...[...page.children].slice(2)], was.under - st.under); }
    if (focus >= 0) { const l = controls(); (l[focus] && !l[focus].disabled ? l[focus] : l[1]).focus({preventScroll: true}); }
    U.lid(100, span(v.l, v), h('small', money(v.sum.out), ' spent'));
  }
};
/* The picture is drawn for one width, so it is drawn again when the window gets another one. */
addEventListener('resize', () => { if (U.view === 'insights' && S.D && Math.abs(doc.getElementById('main').clientWidth - st.width) > 1) U.draw(false); });
})(window);
/* version 20261229b */
