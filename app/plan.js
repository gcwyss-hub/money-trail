/* Money Trail: the Plan page. His next pay shared out as a river, savings goals as mountains, the bills of a month, his own rules, and payday itself. */
(function (root) {
'use strict';
const M = root.MT, S = root.MTStore, U = root.MTUI, h = U.h, s = U.s;

/* ---------- small helpers ---------- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, q) => a + (b - a) * q, F = n => n.toFixed(1);
const ease = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); }, glide = q => 1 - Math.pow(1 - clamp(q, 0, 1), 3);
const seeded = n => () => (n = n * 16807 % 2147483647) / 2147483647;      // the same "random" picture every time
const pots = D => D.settings.pots || {}, lines = D => pots(D).split || [], pay = D => D.settings.pay || {}, groups = D => pots(D).groups || {};
const potOf = (D, ac) => Object.keys(groups(D)).find(k => groups(D)[k] && groups(D)[k].ac === ac) || null;
const nameOf = (D, ac, or) => { const k = potOf(D, ac); return (k && groups(D)[k].name) || M.an(D, ac) || or || 'Account'; };
const listed = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
const sentence = v => v.trim().replace(/\s+/g, ' ');
const billsOf = (D, ac) => M.r2(D.settings.bills.reduce((n, b) => n + (b.ac === ac ? +b.amt || 0 : 0), 0));
/* Accounts that get nothing from this pay although he planned something for them. */
const missing = (D, amt) => M.split(D, amt).filter(l => !l.got && l.want > 0).map(l => nameOf(D, l.ac, l.name));
/* Say what was saved, with a way back. An open sheet shows the old state again after Undo. */
const said = (text, r) => U.toast(text, {undo: () => { r.undo(); if (U.sheetOpen()) U.redraw(); }});

/* Calls step(0..1) on every frame, then done(). The timer finishes the job when the phone stops drawing halfway.
   Hands back a function that stops it; its .end jumps to the last step. */
function play(ms, step, done) {
  let id = 0, t0 = 0, over = false, late = 0;
  const stop = () => { over = true; cancelAnimationFrame(id); clearTimeout(late); };
  stop.end = () => { if (over) return; stop(); step(1); if (done) done(); };
  if (U.calm() || ms <= 0) { stop.end(); return stop; }
  const frame = t => { if (over) return; if (!t0) t0 = t; const q = (t - t0) / ms; if (q >= 1) { stop.end(); return; } step(q); id = requestAnimationFrame(frame); };
  id = requestAnimationFrame(frame); late = setTimeout(stop.end, ms + 700); return stop;
}
/* Draws [class, path, style] into a group. Shapes that are already there are used again, so a drawing can follow his finger. */
function sketch(g, list) {
  list.forEach(([cls, d, style], i) => { const p = g.childNodes[i] || g.appendChild(s('path')); p.setAttribute('class', cls); p.setAttribute('d', d); if (style) p.setAttribute('style', style); });
  while (g.childNodes.length > list.length) g.lastChild.remove();
}

/* ---------- the river ---------- */
/* His pay seen from above: one river that gives off one stream after another, in his order, and every stream is exactly as wide as its money.
   A lane is the whole way of one account's money, from the top of the river to the right edge. The first lane lies on the right, because it leaves first.
   Each point of a lane holds both banks: [right x, right y, left x, left y, way travelled, how far round the bend 0..1]. */
const BEND = 17, RISE = 18, LEFT = 20;
function course(top, right, lanes) {
  let xr = LEFT + lanes.reduce((n, l) => n + l.w, 0);
  /* The river winds a little, the same for every lane, so no lane gets wider or narrower than its money. */
  const sway = y => (1 - Math.exp((top - y) / 90)) * (4.5 * Math.sin(y / 62 + .4) + 2 * Math.sin(y / 29 + 2.1));
  return lanes.map((l, i) => {
    const w = l.w, xl = xr - w, cx = xr + BEND, cy = l.y - w / 2 - BEND, pts = [];
    const roll = x => ease((x - cx) / 70) * 2 * Math.sin((x - cx) / 40 + i * 1.7), fade = x => Math.max(0, 1 - Math.max(0, x - cx) / 60);
    const down = Math.max(2, Math.ceil((cy - top) / 13)), round = Math.max(6, Math.ceil((BEND + w) / 5)), flat = Math.max(2, Math.ceil((right - cx) / 14));
    for (let j = 0; j <= down; j++) { const y = mix(top, cy, j / down); pts.push([xr, y, xl, y, 0, 0]); }
    for (let j = 1; j <= round; j++) { const q = j / round, a = Math.cos(Math.PI / 2 * q), b = Math.sin(Math.PI / 2 * q); pts.push([cx - BEND * a, cy + BEND * b, cx - (BEND + w) * a, cy + (BEND + w) * b, 0, q]); }
    for (let j = 1; j <= flat; j++) { const x = mix(cx, right, j / flat); pts.push([x, l.y - w / 2, x, l.y + w / 2, 0, 1]); }
    let way = 0, was = null; xr = xl;
    pts.forEach(p => {
      p[0] += sway(p[1]) * fade(p[0]); p[2] += sway(p[3]) * fade(p[2]); p[1] += roll(p[0]); p[3] += roll(p[2]);
      const x = (p[0] + p[2]) / 2, y = (p[1] + p[3]) / 2; if (was) way += Math.hypot(x - was[0], y - was[1]); was = [x, y]; p[4] = way;
    });
    return {pts, w, way};
  });
}
/* A soft line through points, for a path that has already moved to the first one. */
function curve(P) {
  let d = ''; for (let i = 1; i < P.length - 1; i++) d += 'Q' + F(P[i][0]) + ' ' + F(P[i][1]) + ' ' + F((P[i][0] + P[i + 1][0]) / 2) + ' ' + F((P[i][1] + P[i + 1][1]) / 2);
  const e = P[P.length - 1]; return d + 'L' + F(e[0]) + ' ' + F(e[1]);
}
/* The band of a lane between two depths, in px from its right bank (the upper one once it runs flat). A depth is a number, or changes along the way.
   nose rounds off water that is still on its way. */
function band(c, a, b, pts, nose) {
  pts = pts || c.pts; if (pts.length < 2) return '';
  const side = v => pts.map(p => { const f = (typeof v === 'function' ? v(p) : v) / c.w; return [p[0] + (p[2] - p[0]) * f, p[1] + (p[3] - p[1]) * f]; }), r = side(a), l = side(b).reverse(), half = F(c.w / 2);
  return 'M' + F(r[0][0]) + ' ' + F(r[0][1]) + curve(r) + (nose ? 'A' + half + ' ' + half + ' 0 0 1 ' : 'L') + F(l[0][0]) + ' ' + F(l[0][1]) + curve(l) + 'Z';
}
/* The point of a lane after some px of its way, and the points before and behind it. */
function cutAt(P, way) {
  const i = P.findIndex(p => p[4] >= way); if (i < 1) return i ? [P, []] : [[], P];
  const a = P[i - 1], b = P[i], f = (way - a[4]) / (b[4] - a[4] || 1), m = a.map((v, j) => mix(v, b[j], f)); return [P.slice(0, i).concat([m]), [m].concat(P.slice(i))];
}
/* Where the water catches the light: short strokes, thin at both ends, always in the same places for the same account. */
function glints(c, i, pts) {
  if (c.w < 4 || !pts.length) return '';
  const rnd = seeded(97 + i * 71), n = Math.max(1, Math.round(c.w / 13)), far = pts[pts.length - 1][4]; let d = '';
  for (let r = 0; r < n; r++) for (let z = rnd() * 50; z < c.way;) {
    const len = 16 + rnd() * 30 * Math.min(1.7, .5 + c.w / 22), mid = c.w * (r + .25 + rnd() * .5) / n, P = z + len < far ? pts.filter(p => p[4] >= z && p[4] <= z + len) : [];
    if (P.length > 2) { const a = P[0][4], b = P[P.length - 1][4], thick = p => .72 * Math.sin(Math.PI * (p[4] - a) / (b - a)); d += band(c, p => mid - thick(p), p => mid + thick(p), P); }
    z += len + 34 + rnd() * 90;
  }
  return d;
}
/* A few words under the name of an account, only when there is something to say. */
function why(l) {
  if (!l.got && l.full) return l.kind === 'topup' ? 'Still full' : 'Goal reached';
  if (l.kind === 'rest') return l.got ? 'What is left over' : 'Nothing left over';
  if (!l.got) return l.want > 0 ? 'Nothing this time' : 'Nothing planned';
  if (l.short) return ['of ', U.amt(l.want), ' planned'];
  return l.kind === 'topup' ? ['Filled to ', U.amt(l.amt), ' again'] : null;
}
const poor = l => l.short || (!l.got && l.want > 0 && !l.full);

/* The drawing with its labels. o = {usual: the pay that fills the normal width, tap(line), dry: names only, and beds that wait for their water}. */
function river(D, o) {
  const plan = M.split(D, 0), hues = plan.map(l => U.hueAc(l.ac)), names = plan.map(l => nameOf(D, l.ac, l.name));
  const rows = plan.map((l, i) => {
    const sub = h('small'), amt = h('span.pl-amt'), text = h('span.pl-name', h('b', {text: names[i]}), o.dry ? null : sub);
    const box = h((o.tap ? 'button' : 'div') + '.pl-row', {type: o.tap ? 'button' : null, onclick: o.tap ? () => o.tap(l) : null}, text, amt); return {li: h('li', box), box, sub, amt};
  });
  const bed = s('g'), wet = s('g'), svg = s('svg.pl-water', {role: 'img'}, s('g', {transform: 'translate(0 ' + RISE + ')'}, bed, wet));
  const ol = h('ol.pl-rows', rows.map(q => q.li)), el = h('div.pl-river', svg, ol), r = {el, rows, L: [], amt: null, flow: plan.map(() => o.dry ? 0 : 1)};
  let now = null, lanes = [], wide = 0, tall = 0, thin = 1, base = 0, stop = () => {};
  /* For each account [water, bed] in px, one scale for all. A bed wider than its water is money he planned but does not have. */
  function widths() {
    base = clamp(wide * .235, 72, 140) * thin; const k = Math.min(base / o.usual, base * 1.25 / Math.max(1, r.amt));
    return r.L.map(l => [l.got ? Math.max(2.5, l.got * k) : .01, poor(l) ? clamp(l.want * k, 3, 60) : l.got ? 0 : 3]);
  }
  function layout() {
    const across = now.reduce((n, q) => n + q[0], 0), deep = now.map(q => Math.max(q[0], q[1]));
    ol.style.setProperty('--lab', F(LEFT + Math.max(base, across) + 18) + 'px'); rows.forEach((q, i) => q.box.style.setProperty('--w', F(deep[i]) + 'px'));
    const y = rows.map((q, i) => q.li.offsetTop + q.li.offsetHeight - 5 - deep[i] / 2);
    lanes = course(-RISE, wide + 10, now.map((q, i) => ({w: q[0], y: y[i]}))); tall = el.offsetHeight;
  }
  function land() {
    const beds = lanes.map((c, i) => { const x = Math.max(0, now[i][1] - now[i][0]) / 2; return band(c, p => -x * p[5], p => c.w + x * p[5]); }), all = beds.join('');
    sketch(bed, [['pl-far', all], ['pl-near', all]].concat(beds.map((d, i) => ['pl-bed ' + hues[i], d])));
  }
  function water() {
    const out = [], filled = lanes.map((c, i) => i).filter(i => r.L[i].got);
    filled.forEach(i => {
      const c = lanes[i], P = cutAt(c.pts, c.way * r.flow[i])[r.flow[i] < 1 ? 0 : 1 - 1], nose = r.flow[i] < 1; if (P.length < 2) return;
      const turn = P.filter(p => p[5] > 0), shade = q => p => Math.min(c.w, q * ease(p[5] * 1.4));
      out.push(['pl-body ' + hues[i], band(c, 0, c.w, P, nose)]);
      if (c.w > 12) out.push(['pl-lite', band(c, c.w * .45, c.w, P)], ['pl-lite', band(c, c.w * .74, c.w, P)]);
      [2, 4, 7].forEach(q => { if (q < c.w * .7) out.push(['pl-dark', band(c, 0, shade(q), turn)]); });
      out.push(['pl-glint', glints(c, i, P)]);
      if (nose) [6, 13, 24].forEach(q => out.push(['pl-foam', band(c, 0, c.w, cutAt(P, P[P.length - 1][4] - q - c.w * .25)[1], true)]));
    });
    /* The left bank throws its shadow on the river, never on dry land, and lets go before the last stream turns. */
    const last = filled[filled.length - 1];
    if (last != null) {
      const c = lanes[last], turns = i => lanes[i].pts.find(p => p[5] > 0)[1], end = turns(last), room = y => filled.reduce((n, i) => n + (turns(i) > y ? lanes[i].w : 0), 0), P = cutAt(c.pts, c.way * r.flow[last])[0].filter(p => !p[5]);
      [2, 5, 9].forEach(q => out.push(['pl-dark', band(c, p => c.w - Math.min(q, room(p[1]) * .5) * ease((end - p[1]) / 60), c.w, P)]));
    }
    sketch(wet, out);
  }
  const draw = () => { layout(); land(); water(); };
  function words() {
    r.L.forEach((l, i) => { const q = rows[i], t = why(l); q.sub.replaceChildren(...[].concat(t || [])); q.sub.hidden = !t; q.sub.className = poor(l) ? 'warn' : ''; q.box.classList.toggle('dry', !l.got); q.amt.replaceChildren(U.amt(l.got)); });
    const got = r.L.map((l, i) => [l.got, names[i]]).filter(q => q[0]).sort((a, b) => b[0] - a[0]);
    svg.setAttribute('aria-label', got.length ? U.hide('Your pay of ' + U.cash(r.amt) + ' drawn as a river with ' + U.n(got.length, 'stream') + '. The widest is ' + got[0][1] + ' with ' + U.cash(got[0][0]) + '.') : 'A dry river, there is no pay to share out.');
  }
  /* Shows another amount. With soft the banks move to their new place, otherwise they are there at once. */
  r.set = (amt, soft) => {
    r.amt = amt; r.L = M.split(D, amt); words(); stop(); const to = widths(), from = now;
    if (!from || !soft) { now = to; draw(); return; }
    stop = play(460, q => { const e = glide(q); now = to.map((t, i) => t.map((v, j) => mix(from[i][j], v, e))); draw(); });
  };
  /* First drawing, once the page is in place. was = the widths of the last drawing, so a change can be seen happening. */
  r.start = (amt, was) => { wide = el.clientWidth; if (was && was.length === rows.length) now = was; r.set(amt, !!now); };
  r.fit = () => { wide = el.clientWidth; if (wide && r.amt != null) { now = widths(); draw(); } };
  r.widths = () => now;
  /* The water runs in from the top, all lanes side by side, and each turns off where its account is. */
  r.run = ms => { const far = Math.max(...lanes.map(c => c.way)); stop = play(ms, q => { const z = far * (1 - Math.pow(1 - q, 2)); r.flow = lanes.map(c => Math.min(1, z / c.way)); water(); }); };
  /* Payday: one account after the other. each = ms between two of them, run = ms one stream needs. tick gets how much of every stream has arrived. */
  r.pour = (each, run, tick, done) => {
    let n = 0; const at = r.L.map(l => l.got ? each * n++ : 0), all = each * Math.max(0, n - 1) + run;
    stop = play(all, q => { r.flow = r.L.map((l, i) => ease((q * all - at[i]) / run)); water(); tick(r.flow, q); }, done); return stop;
  };
  /* Fits the drawing into the height that is there: first the air between the rows goes, then the whole river gets thinner. */
  r.squeeze = high => {
    const air = n => { ol.style.setProperty('--air', F(n) + 'px'); r.fit(); }; thin = 1; air(10);
    const over = el.offsetHeight - high; if (over > 0) { thin = clamp(1 - over / now.reduce((n, q) => n + Math.max(q[0], q[1]), 0), .45, 1); r.fit(); } else air(clamp(10 - over / rows.length, 10, 30));
  };
  /* One sweep of light over the water. */
  r.shine = () => {
    if (U.calm()) return; const i = h('i'), all = lanes.filter((c, j) => r.L[j].got).map(c => band(c, 0, c.w)).join(''), g = h('div.pl-shine', {'aria-hidden': 'true', style: 'clip-path:path("' + all + '")'}, i);
    i.addEventListener('animationend', () => g.remove()); el.append(g);
  };
  if (root.ResizeObserver) new ResizeObserver(() => { if (el.isConnected && (Math.abs(el.clientWidth - wide) > .5 || Math.abs(el.offsetHeight - tall) > 1)) r.fit(); }).observe(el);
  return r;
}

/* ---------- a ruler to try other amounts ---------- */
/* He pushes the ruler sideways, and the amount under the pin is the value. o = {value, usual, max, step, say, input(v)} */
const TICK = 9;      // px between two marks
function dial(o) {
  const n = Math.ceil(o.max / o.step), marks = []; for (let q = 0; q <= n; q += 20) marks.push(h('span.amt', {text: U.cash(q * o.step), style: 'left:' + q * TICK + 'px'}));
  const run = h('div.pl-run', {'data-still': true, tabindex: -1}, h('i'), h('div.pl-ticks', {style: 'width:' + n * TICK + 'px'}, marks), h('i'));
  const el = h('div.pl-dial', {role: 'slider', tabindex: 0, 'aria-label': o.say, 'aria-valuemin': 0, 'aria-valuemax': n * o.step, onkeydown: key}, run, h('b'));
  let v = o.value, held = false, rest = 0;
  const show = () => { el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', U.hide(U.cash(v))); }, place = () => { run.scrollLeft = v / o.step * TICK; };
  /* His usual amount is rarely a round one, so the ruler holds on to it when he comes close. */
  const near = x => { const q = clamp(Math.round(x), 0, n) * o.step; return Math.abs(q - o.usual) < o.step * .75 ? o.usual : q; };
  const to = x => { if (x === v) return; v = x; show(); o.input(v); };
  const move = k => { to(near(k > 0 ? Math.floor(v / o.step + 1e-6) + k : Math.ceil(v / o.step - 1e-6) + k)); place(); };
  /* Once it lies still, the mark he chose slides exactly under the pin. */
  const settle = () => { clearTimeout(rest); rest = setTimeout(() => { if (!held && el.isConnected) place(); }, 180); };
  run.addEventListener('scroll', () => { const x = run.scrollLeft / TICK; if (Math.abs(x - v / o.step) > .6) to(near(x)); settle(); }, {passive: true});
  run.addEventListener('touchstart', () => { held = true; }, {passive: true}); ['touchend', 'touchcancel'].forEach(k => run.addEventListener(k, () => { held = false; settle(); }, {passive: true}));
  /* A mouse cannot push a strip like a finger does, so here it drags it. */
  run.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return; const x0 = e.clientX, from = run.scrollLeft, go = m => { run.scrollLeft = from + x0 - m.clientX; };
    held = true; run.setPointerCapture(e.pointerId); run.addEventListener('pointermove', go); run.addEventListener('lostpointercapture', () => { held = false; run.removeEventListener('pointermove', go); settle(); }, {once: true});
  });
  function key(e) { const k = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10}[e.key]; if (!k) return; e.preventDefault(); move(k); }
  show(); return {el, move, start: place, set: x => { v = x; show(); place(); }};
}
/* A step that suits the size of his pay, so the whole ruler is a few swipes long. */
const stepFor = amt => amt < 800 ? 10 : amt < 6000 ? 25 : amt < 15000 ? 50 : 100;

/* ---------- the mountains ---------- */
/* A savings goal as a mountain: the ground is $0, the summit is the goal, and height is money, so half the way up is half the goal.
   In the model x runs to the right, z towards the viewer and y up (0 at the ground, 1 on the summit). Light comes from the upper left. */
const LIGHT = [-.66, .5, .56].map(v => v / Math.hypot(.66, .5, .56)), TILT = .3, TURN = Math.PI * 2;
/* Rings of points around the summit, pushed in and out by turns to make ridges and valleys. m = {x, z: where it stands, w, d, h: its size, k: points in a ring, j: rings} */
function rock(seed, m) {
  const R = seeded(seed), K = m.k, J = m.j, from = R() * 6, ang = [...Array(K)].map((_, k) => (k + (R() - .5) * .5) / K * TURN + from), rib = ang.map((_, k) => (k % 2 ? 1.15 : .84) + (R() - .5) * .16);
  const rings = [], faces = [], top = [m.x, m.h, m.z];
  for (let j = 0; j < J; j++) {
    const up = j / J;
    rings.push(ang.map((a0, k) => { const a = a0 + (R() - .5) * .14 * (1 - up), y = j ? up + (R() - .5) * .09 : 0, r = Math.pow(1 - y, 1.16) * rib[k] * (1 + (R() - .5) * .16) + (j ? 0 : .03); return [m.x + Math.cos(a) * r * m.w, y * m.h, m.z + Math.sin(a) * r * m.d]; }));
  }
  for (let k = 0; k < K; k++) {
    const q = (k + 1) % K; faces.push([rings[J - 1][k], rings[J - 1][q], top]);
    for (let j = 0; j < J - 1; j++) { const a = rings[j][k], b = rings[j][q], c = rings[j + 1][q], d = rings[j + 1][k]; if ((j + k) % 2) faces.push([a, b, c], [a, c, d]); else faces.push([a, b, d], [b, c, d]); }
  }
  return {faces, rings, ang, top, J};
}
/* Which way a face looks, turned upwards. */
function facing(a, b, c) {
  const u = [0, 1, 2].map(i => b[i] - a[i]), v = [0, 1, 2].map(i => c[i] - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = (Math.hypot(...n) || 1) * (n[1] < 0 ? -1 : 1);
  return n.map(q => q / l);
}
/* Cuts a shape where f changes sign: [the part below, the part above, the cut itself]. */
function slice(P, f) {
  const lo = [], hi = [], on = [];
  P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = f(p), b = f(q); (a < 0 ? lo : hi).push(p); if (a < 0 !== b < 0) { const m = p.map((v, j) => mix(v, q[j], a / (a - b))); lo.push(m); hi.push(m); on.push(m); } });
  return [lo, hi, on];
}
const poly = P => 'M' + P.map(p => F(p[0]) + ' ' + F(p[1])).join('L') + 'Z', soft = P => P.length < 2 ? '' : 'M' + F(P[0][0]) + ' ' + F(P[0][1]) + curve(P);
/* Faces of one kind and one shade become one shape, which keeps the picture light enough to redraw on every frame. */
function shaded(list) {
  const by = {}; list.forEach(([kind, lit, P]) => { if (P.length > 2) by[kind + lit] = ['pl-' + kind, (by[kind + lit] ? by[kind + lit][1] : '') + poly(P), '--l:' + Math.round(lit / .12) + '%']; }); return Object.values(by);
}
/* o = {seed, wide: a whole landscape instead of a small island}. set(part, n) colours it up to part (0..1) and marks the n paydays that are left. */
function peak(o) {
  const W = o.wide ? 340 : 170, H = o.wide ? 214 : 146, size = o.wide ? 112 : 84, u = size / 84, cx = W / 2, base = H * (o.wide ? .8 : .815), high = H * (o.wide ? .63 : .62), R = seeded(o.seed + 4);
  const flat = p => [cx + p[0] * size, base - p[1] * high + p[2] * size * TILT, p[1]], main = rock(o.seed, {x: .02, z: 0, w: .75, d: .68, h: 1, k: 13, j: 6});
  const near = (o.wide ? [[-1.02, -.6, .6, .46], [1.04, -.56, .62, .58], [.46, -.8, .5, .36], [-.5, -.86, .44, .3]] : [[-.52, -.42, .42, .44], [.54, -.38, .4, .52]]).map(([x, z, w, tall], i) => rock(o.seed * 3 + i * 77 + 5, {x, z, w, d: w * .85, h: tall, k: 9, j: 4}));
  /* The faces he can see, the far ones first, each with a shade from 0 to 12. */
  const shown = m => m.faces.map(f => ({n: facing(...f), z: f[0][2] + f[1][2] + f[2][2], f})).filter(q => q.n[2] * .955 + q.n[1] * .296 > 0).sort((a, b) => a.z - b.z)
    .map(q => ({f: q.f, front: q.n[2] > .3, lit: Math.min(12, Math.round(Math.pow(Math.max(0, q.n.reduce((sum, v, j) => sum + v * LIGHT[j], 0)) * 1.06, 1.35) * 12))}));
  const snow = [...Array(24)].map(() => .7 + R() * .12), snowAt = p => p[1] - snow[Math.floor((Math.atan2(p[2], p[0]) + Math.PI) * 3.8) % 24], parts = [];
  shown(main).forEach(q => { const [lo, hi] = slice(q.f, snowAt); parts.push(['rock', q.lit, lo.map(flat), q.front], ['snow', q.lit, hi.map(flat), q.front]); });
  /* The land it stands on, the shadow it throws away from the light, and a few trees for scale. */
  const foot = main.rings[0].slice().sort((a, b) => a[2] - b[2]), far = base - size * .27, field = (...y) => 'M0 ' + F(far + y[0]) + 'L' + F(W * .4) + ' ' + F(far + y[1]) + 'L' + W + ' ' + F(far + y[2]) + 'V' + H + 'H0Z';
  const rim = [...Array(20)].map((_, i) => { const a = i / 20 * TURN, r = .97 + R() * .05; return flat([Math.cos(a) * r, 0, Math.sin(a) * r * 1.14]); });
  const land = (o.wide ? [['pl-land', field(0, 0, 0)], ['pl-field', field(26, 40, 20)]] : [['pl-rim', poly(rim.map(p => [p[0], p[1] + 5 * u]))], ['pl-land', poly(rim)]]).concat([['pl-cast', poly([foot[foot.length - 1], [o.wide ? 1.2 : .95, 0, .04], foot[0]].map(flat))]]);
  const trees = [...Array(o.wide ? 15 : 9)].map(() => { const a = .24 + R() * 2.66, r = .9 + R() * .1; return [Math.cos(a) * r * (o.wide ? 1.3 : .97), Math.sin(a) * r * .98, .75 + R() * .5]; }).sort((a, b) => a[1] - b[1]).flatMap(([x, z, k]) => {
    const p = flat([x, 0, z]), half = q => 'M' + F(p[0]) + ' ' + F(p[1] - k * 8.5 * u) + 'L' + F(p[0] + q * k * 3.3 * u) + ' ' + F(p[1]) + 'H' + F(p[0]) + 'Z'; return [['pl-tree1', half(-1)], ['pl-tree2', half(1)]];
  });
  /* The trail winds up the side he looks at. onRock finds the point of the mountain in one direction at one height. */
  const order = main.ang.map((a, k) => [((a % TURN) + TURN) % TURN, k]).sort((a, b) => a[0] - b[0]);
  function onRock(a, y) {
    let i = order.findIndex(q => q[0] > a), j = 0; if (i < 0) i = 0; const p = order[(i + order.length - 1) % order.length], q = order[i], f = ((a - p[0] + TURN) % TURN) / ((q[0] - p[0] + TURN) % TURN || 1);
    const ring = n => n >= main.J ? main.top : main.rings[n][p[1]].map((v, d) => mix(v, main.rings[n][q[1]][d], f)); while (j < main.J - 1 && ring(j + 1)[1] < y) j++;
    const lo = ring(j), hi = ring(j + 1), g = clamp((y - lo[1]) / (hi[1] - lo[1] || 1), 0, 1); return lo.map((v, d) => mix(v, hi[d], g));
  }
  const trail = [...Array(121)].map((_, i) => { const y = .012 + .988 * i / 120, turn = Math.asin(.93 * Math.sin(Math.PI * ((1 - Math.pow(1 - y, 1.45)) * 4.4 + .5))) / Math.asin(.93), p = flat(onRock(Math.PI / 2 + turn * (.8 - .16 * y), y)); return [p[0], p[1], y]; });
  const at = y => { const i = clamp((y - .012) / .988, 0, 1) * 120, a = Math.floor(i); return trail[a].map((v, j) => mix(v, trail[Math.min(120, a + 1)][j], i - a)); };
  const top = flat(main.top), pole = 19 * u, wave = ['c', 4.6, -2.2, 7.6, 2.2, 13, 0, 'v', 8, 'c', -5.4, 2.2, -8.4, -2.2, -13, 0, 'z'].map(v => typeof v === 'number' ? F(v * u) + ' ' : v).join('');
  const flag = [['pl-pole', 'M' + F(top[0]) + ' ' + F(top[1] + 1) + 'v' + F(-pole)], ['pl-flag', 'M' + F(top[0] + .8) + ' ' + F(top[1] - pole + .5) + wave]];
  const G = [...Array(6)].map(() => s('g')), [ground, hills, body, wood, way, mark] = G, dots = s('g'), el = s('svg.pl-peak.h5', {viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true'}, ground, hills, body, wood, way, dots, mark);
  sketch(ground, land); sketch(wood, trees); sketch(mark, flag); sketch(hills, near.sort((a, b) => a.top[2] - b.top[2]).flatMap(m => shaded(shown(m).map(q => ['hill', q.lit, q.f.map(flat)]))));
  let drawn = -1;
  function set(part, n) {
    if (part !== drawn) sketch(body, shaded(parts.flatMap(([kind, lit, P]) => { const [lo, hi] = slice(P, p => p[2] - part); return [['rise', lit, lo], [kind, lit, hi]]; }))); drawn = part;
    const level = part > 0 && part < 1 ? parts.filter(q => q[3]).map(q => slice(q[2], p => p[2] - part)[2]).filter(q => q.length === 2).map(q => soft(q)).join('') : '', here = at(part), done = part > 0 ? soft(trail.filter(p => p[2] < part).concat([here])) : '', left = part < 1 ? soft([here].concat(trail.filter(p => p[2] > part))) : '';
    sketch(way, [['pl-level', level], ['pl-ahead', left], ['pl-walked0', done], ['pl-walked', done]]);
    const stops = n > 1 && n <= 14 ? [...Array(n - 1)].map((_, i) => at(part + (1 - part) * (i + 1) / n)) : [], dot = (cls, p, r) => s('circle.' + cls, {cx: F(p[0]), cy: F(p[1]), r: F(r * Math.sqrt(u))});
    dots.replaceChildren(...stops.map(p => dot('pl-stop', p, 1.55)), ...(part < 1 ? [dot('pl-here', here, 3.6)] : []));
  }
  return {el, set};
}
const seedOf = id => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 99991, 11) + 1;
/* How many paydays are left, for the dots on the trail. */
const togo = g => g.net > 0 && !g.done ? g.n : 0;
/* When he gets there, in words. */
function arrival(D, t, g) {
  if (g.done) return 'You are there'; if (!M.nextPay(D, t)) return 'Set your payday to see when'; if (!(g.net > 0)) return 'Not growing at this amount';
  return g.n >= 600 || M.gap(t, g.when) > 365.25 * 30 ? 'More than 30 years at this amount' : U.n(g.n, 'more payday') + ', ' + M.dt(g.when).toLocaleDateString('en-US', {month: 'long', year: 'numeric'});
}

/* ---------- the page: next pay ---------- */
let trial = null, before = null;      // the amount he is trying out, and what the river looked like, so a redraw starts from there
const rhythm = p => p.every === '2w' ? 'every two weeks' : p.every === 'week' ? 'every week' : 'every month', dayName = d => U.week(d) + ', ' + U.long(d);
/* What this pay does for savings, and who gets nothing. */
function note(D, amt) {
  const v = M.saved(D, amt), none = missing(D, amt), whole = n => U.amt(n, {places: 0});
  return [
    v.now < 1 ? h('p.say', {text: 'Nothing from this pay goes to savings.'}) : h('p.say', whole(v.now), ' of this pay goes to savings', v.extra >= 1 ? [', ', whole(v.extra), ' of it because you did not spend everything.'] : '.'),
    none.length ? h('p.say.pl-warn', U.icon('warn'), h('span', {text: 'Too small for ' + listed(none) + '. ' + (none.length > 1 ? 'They get' : 'It gets') + ' nothing this time.'})) : null
  ].filter(Boolean);
}
function editLine(D, l) { const k = potOf(D, l.ac); if (k) U.potPlan(k); else if ((M.acct(D, l.ac) || {}).type === 'save') U.goal(l.ac); else lineEdit(l.ac); }
/* A first plan when he has more than one account: the bills come first, the last savings account takes what is left, and the streams between wait for an amount. */
function firstPlan() {
  const D = U.D(), P = pots(D), rank = a => a.type === 'save' ? 1 : 0, A = D.settings.accounts.filter(a => a.type !== 'credit'), L = A.slice(0, 1).concat(A.slice(1).sort((a, b) => rank(a) - rank(b)));
  const r = S.set(x => {
    const N = x.pots = x.pots || {};
    N.split = L.map((a, i) => { const k = potOf(D, a.id), l = {ac: a.id, name: a.name, amt: i ? +(P.monthly || {})[k] || 0 : Math.ceil(billsOf(D, a.id) / 10) * 10}, goal = +(P.targets || {})[a.id]; if (k && !groups(D)[k].carry) l.topup = true; if (goal && i < L.length - 1) l.until = goal; return l; });
  });
  U.toast('Plan started. Tap an account to choose its amount', r);
}
function paySection(D, t) {
  const p = pay(D), usual = +p.amt || 0, next = M.nextPay(D, t), pd = M.payday(D, t), open = pd && pd.open, day = open ? pd.last : next, first = trial == null ? usual : trial;
  if (!usual || !next) return {el: h('section.card.pl-ask', h('h2', {text: usual ? 'When is your next payday?' : 'When do you get paid?'}), h('p.say', {text: 'With your payday and the usual amount, this page shows where every dollar of your pay goes.'}), U.btn('main', 'Set my payday', U.payEdit)), start() {}};
  const big = h('span.big.pl-big'), top = h('h2.pl-in'), low = h('div.pl-on'), notes = h('div.pl-notes'), r = lines(D).length ? river(D, {usual, tap: l => editLine(D, l)}) : null, many = D.settings.accounts.filter(a => a.type !== 'credit').length > 1;
  const edit = h('button.pl-edit', {type: 'button', onclick: U.payEdit, 'aria-label': 'Change your pay, ' + U.cash(usual) + ' ' + rhythm(p) + ', next on ' + dayName(day)});
  const back = () => { ruler.set(usual); show(usual, true); }, keep = () => { const v = trial; trial = null; said('Your usual pay is now ' + U.cash(v), S.set(x => { x.pay.amt = v; })); };
  function show(amt, soft) {
    const same = amt === usual; trial = same ? null : amt; U.setBig(big, amt);
    top.textContent = !same ? 'What if your pay were' : !open ? 'Next pay ' + U.in(next) : t === day ? 'Payday is today' : 'Your pay was due ' + U.in(day);
    if (low.dataset.same !== String(same)) {
      low.dataset.same = same; edit.hidden = !same;
      low.replaceChildren(...(same ? [h('span', {text: dayName(day) + ', ' + rhythm(p)}), U.icon('edit')] : [h('button.link', {type: 'button', onclick: back}, 'Back to ', U.amt(usual)), h('button.link', {type: 'button', onclick: keep, text: 'Make it my pay'})]));
    }
    if (r) { r.set(amt, soft); before = r.widths(); notes.replaceChildren(...note(D, amt)); }
  }
  const ruler = r && !open ? dial({value: first, usual, max: Math.max(usual * 2, 2000), step: stepFor(usual), say: 'Try another amount', input: v => show(v)}) : null, came = main => U.btn(main, 'My pay came in', U.payday);
  const el = h('section.pl-pay', h('div.pl-hero', edit, top, big, low), ruler && ruler.el, open ? h('div.pl-go', came('main')) : null, r && r.el, h('div.pl-under',
    r ? notes : h('p.say', {text: many ? 'You have more than one account. Decide once what each of them gets, and every payday is done in a minute.' : 'You have one account, so all of it stays there. With a second one, for spending or for savings, this page shows how to share your pay out.'}),
    r ? null : many ? U.btn('main', 'Share out my pay', firstPlan) : U.btn('', 'Add an account', () => U.settings()), open ? null : came('')));
  return {el, start(enter) { if (r) { r.start(first, enter ? null : before); if (enter) r.run(1000); } show(first); if (ruler) ruler.start(); }};
}

/* ---------- the page: goals, bills and rules ---------- */
/* One mountain for each goal, two next to each other; an odd one out gets the whole width. still: a picture only, not a way in. */
function hills(D, t, G, still) {
  const P = G.map((g, i) => { const wide = G.length % 2 === 1 && !i, p = peak({seed: seedOf(g.a.id), wide}); p.set(g.part, togo(g)); return Object.assign(p, {wide}); });
  const el = h('div.pl-goals', G.map((g, i) => h((still ? 'div' : 'button') + '.pl-goal' + (P[i].wide ? '.wide' : ''), still ? null : {type: 'button', onclick: () => U.goal(g.a.id)}, P[i].el, h('b', {text: g.a.name}), h('span.pl-sum', U.amt(g.v), h('small', ' of ', U.amt(g.goal))), h('small.pl-when', {text: arrival(D, t, g)}))));
  return {el, set: parts => P.forEach((p, i) => p.set(parts[i], togo(G[i])))};
}
function goalsCard(D, t) {
  const G = M.goals(D, t), aims = G.filter(g => g.goal); if (!G.length) return null;
  return U.card('Savings goals', null, aims.length ? hills(D, t, aims).el : null, G.filter(g => !g.goal).map(g => U.row({icon: 'peak', hue: 'h5', a: g.a.name, b: 'No goal yet', v: U.cash(g.v), tap: () => U.goal(g.a.id)})));
}
U.goals = {card: () => goalsCard(U.D(), U.today()), open: id => U.goal(id)};

function billsCard(D, t) {
  const by = {}, open = () => U.bills.open(); D.settings.bills.forEach(b => { if (+b.amt > 0) (by[b.ac] = by[b.ac] || []).push(b); });
  const L = Object.keys(by).map(ac => ({ac, n: by[ac].length, sum: billsOf(D, ac)})).sort((a, b) => b.sum - a.sum), soon = M.due(D, t, M.addD(t, 45));
  if (!L.length) return U.card('Bills each month', null, h('p.say', {text: 'Rent, phone, subscriptions: write them down once and see them coming.'}), U.link('Add my bills', open));
  return U.card('Bills each month', U.amt(M.r2(L.reduce((n, q) => n + q.sum, 0)), {cls: 'mut'}), L.map(q => {
    const next = soon.find(w => w.b.ac === q.ac); return U.row({icon: 'bills', hue: U.hueAc(q.ac), a: 'From ' + (M.an(D, q.ac) || 'another account'), b: U.n(q.n, 'bill') + (next ? ', next ' + (next.d === t ? 'today' : 'on ' + U.date(next.d)) : ''), v: U.cash(q.sum), tap: open});
  }));
}
const rules = D => Array.isArray(pots(D).rules) ? pots(D).rules : [];
function rulesCard(D) {
  const L = rules(D).map((text, i) => h('li', h('button', {type: 'button', onclick: () => ruleEdit(i)}, h('i', {text: i + 1, 'aria-hidden': 'true'}), h('span', {text}))));
  return U.card('My rules', null, L.length ? h('ol.pl-rules', L) : h('p.say', {text: 'What do you want to stick to? Write it down in your own words.'}), U.link('Add a rule', () => ruleEdit(-1)));
}
function ruleEdit(i) {
  const old = rules(U.D())[i] || '', change = f => S.set(x => { const P = x.pots = x.pots || {}; if (!Array.isArray(P.rules)) P.rules = []; f(P.rules); });
  const save = v => { if (!v || v === old) { U.close(); return; } const r = change(l => { if (i < 0) l.push(v); else l[i] = v; }); U.close(); U.toast(i < 0 ? 'Rule added' : 'Rule changed', r); };
  const remove = () => { const r = change(l => l.splice(i, 1)); U.close(); U.toast('Rule removed', r); };
  U.open(() => {
    const box = h('textarea.in', {rows: 4, maxlength: 240, value: old, 'data-first': true, 'aria-label': 'Your rule', placeholder: 'No new clothes before spring.', oninput: () => { ok.disabled = !sentence(box.value); }}), ok = U.btn('main', 'Save', () => save(sentence(box.value))); ok.disabled = !old;
    return {title: i < 0 ? 'New rule' : 'Rule ' + (i + 1), hold: true, body: [box], foot: [ok, i < 0 ? null : U.btn('del', 'Remove', remove)]};
  });
}

/* ---------- changing the plan ---------- */
/* A box for an amount. get() gives the number, or null while there is none. o = {first: gets the cursor, input(n), enter()} */
function money(label, v, o) {
  const get = () => { const n = M.num(i.value); return n != null && n >= 0 ? n : null; };
  const i = h('input.in', {inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', value: v == null ? '' : U.cash(v).slice(1), 'data-first': o.first, onfocus: () => i.select(), oninput: () => o.input(get()), onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); o.enter(); } }});
  return {el: h('label.field', h('span', {text: label}), h('span.pl-money', h('i', {text: '$', 'aria-hidden': 'true'}), i)), get};
}
/* Puts a new line before the last one, which takes what is left. */
const insert = (L, l) => { L.splice(Math.max(0, L.length - 1), 0, l); return l; };
/* The same data with one account getting another amount each payday, to see what would happen. */
function tried(D, ac, amt) {
  const L = lines(D).map(l => l.ac === ac ? Object.assign({}, l, {amt}) : l); if (!L.some(l => l.ac === ac)) insert(L, {ac, amt, name: M.an(D, ac)});
  return Object.assign({}, D, {settings: Object.assign({}, D.settings, {pots: Object.assign({}, pots(D), {split: L})})});
}
/* Writes the amount into the plan. extra = what a new line needs besides. */
function putLine(x, ac, amt, extra) {
  const P = x.pots = x.pots || {}, L = P.split = Array.isArray(P.split) ? P.split : [], l = L.find(q => q.ac === ac);
  if (l) l.amt = amt; else insert(L, Object.assign({ac, amt, name: (x.accounts.find(a => a.id === ac) || {}).name || ''}, extra));
}
/* What the other accounts would get instead, in one or two short sentences. */
function effects(D, ac, amt) {
  const all = +pay(D).amt || 0, now = M.split(D, all), then = M.split(tried(D, ac, amt), all), L = now.map(l => [l, then.find(q => q.ac === l.ac)]).filter(([l, q]) => q && l.ac !== ac && Math.abs(l.got - q.got) >= .01);
  return L.slice(0, 2).flatMap(([l, q]) => [nameOf(D, l.ac, l.name) + ' would get ', U.amt(q.got), ' instead of ', U.amt(l.got), '. ']).concat(L.length > 2 ? U.n(L.length - 2, 'other account') + (L.length > 3 ? ' change too.' : ' changes too.') : []);
}
const LAST = 'This account gets whatever is left over after the others.';

U.payEdit = function () {
  const D = U.D(), t = U.today(), p = pay(D), was = M.nextPay(D, t) || '', ways = [['month', 'Every month'], ['2w', 'Every two weeks'], ['week', 'Every week']]; let every = p.every === '2w' || p.every === 'week' ? p.every : 'month';
  U.open(() => {
    const amt = money('How much', +p.amt || null, {input: check, enter: save}), day = h('input.in.pl-date', {type: 'date', value: was, oninput: check}), then = h('p.say'), ok = U.btn('main', 'Save', save);
    const seg = h('div.seg', {role: 'group', 'aria-label': 'How often'}, ways.map(([k, text]) => h('button', {type: 'button', 'aria-pressed': String(every === k), text, onclick: e => { every = k; seg.childNodes.forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); check(); }})));
    function check() {
      ok.disabled = !(amt.get() > 0) || !day.value; if (!day.value) { then.textContent = 'Pick the day your next pay should land.'; return; }
      const T = Object.assign({}, D, {settings: Object.assign({}, D.settings, {pay: {next: day.value, every}})}), a = M.nextPay(T, t), b = M.nextPay(T, a), c = M.nextPay(T, b); then.textContent = 'So ' + U.long(a) + ', then ' + U.long(b) + ' and ' + U.long(c) + '.';
    }
    /* The stored day stays as it is unless he changed it: a payday on the 31st must not become the 28th for good. */
    function save() {
      if (ok.disabled) return; const v = amt.get(), d = day.value;
      const r = S.set(x => { const q = x.pay = x.pay || {}; q.amt = v; if (d !== was || every !== (q.every || 'month')) { q.next = d; q.every = every; } }); trial = null; U.close(); U.toast('Your pay is ' + U.cash(v) + ', next on ' + U.long(M.nextPay(U.D(), t)), r);
    }
    check(); return {title: 'My pay', hold: true, body: [amt.el, h('label.field', h('span', {text: 'Next payday'}), day), h('div.field', h('span', {text: 'How often'}), seg), then], foot: [ok]};
  });
};

/* What a spending account gets each payday, its name, and his rule for it. */
U.potPlan = function (id) {
  const D = U.D(), g = groups(D)[id]; if (!g) return;
  const L = lines(D), l = L.find(q => q.ac === g.ac), last = l && L.indexOf(l) === L.length - 1, now = l ? +l.amt || 0 : +(pots(D).monthly || {})[id] || 0, all = +pay(D).amt || 0, tops = l ? l.topup : !g.carry;
  function save(v, name, rule) {
    const n = name || g.name || id, r = S.set(x => {
      const P = x.pots, q = P.groups[id], old = q.name, a = x.accounts.find(z => z.id === q.ac); if (!last) { (P.monthly = P.monthly || {})[id] = v; if ((P.split || []).length) putLine(x, q.ac, v, tops ? {topup: true} : {}); }
      if (n !== old) { const k = (P.split || []).find(z => z.ac === q.ac); q.name = n; if (k) k.name = n; if (a && a.name === old) a.name = n; }      // the account had the same name, so it keeps the same name
      if (rule !== (q.rule || '')) q.rule = rule;
    });
    U.close(); U.toast(last ? n + ' is saved' : n + ' gets ' + U.cash(v) + ' each payday', r);
  }
  U.open(() => {
    const live = h('p.say'), name = h('input.in', {value: g.name || id, maxlength: 40, autocomplete: 'off', enterkeyhint: 'done'}), rule = h('textarea.in', {rows: 3, maxlength: 240, value: g.rule || '', placeholder: 'Wait 72 hours before buying anything over $100.'});
    const done = () => { if (!ok.disabled) save(amt.get(), sentence(name.value), sentence(rule.value)); }, amt = money('Each payday', now, {input: look, enter: done}), ok = U.btn('main', 'Save', done);
    function look() { const v = amt.get(); ok.disabled = v == null; live.hidden = v == null || !all || !L.length; if (!live.hidden) live.replaceChildren('On your next payday it would get ', U.amt(M.split(tried(D, g.ac, v), all).find(x => x.ac === g.ac).got), '. ', ...effects(D, g.ac, v)); }
    look(); const how = tops ? 'It is filled back up to this amount every payday. What you did not spend stays in it, so less new money is needed.' : 'This much is added every payday. What you do not spend stays and builds up.';
    return {title: g.name || id, hold: true, body: [last ? h('p.say', {text: LAST}) : [amt.el, h('p.say', {text: how}), live], h('label.field', h('span', {text: 'Name'}), name), h('label.field', h('span', {text: 'My rule for it'}), rule)], foot: [ok]};
  });
};
/* An account that is neither for spending nor for saving, in practice the one the bills leave from. */
function lineEdit(ac) {
  const D = U.D(), L = lines(D), l = L.find(q => q.ac === ac), name = nameOf(D, ac, l.name), sum = billsOf(D, ac);
  if (L.indexOf(l) === L.length - 1) { U.open(() => ({title: name, body: [h('p.say', {text: LAST})], foot: [U.btn('main', 'Close', U.close)]})); return; }
  U.open(() => {
    const more = h('p.say'), done = () => { if (ok.disabled) return; const v = amt.get(), r = S.set(x => putLine(x, ac, v)); U.close(); U.toast(name + ' gets ' + U.cash(v) + ' each payday', r); }, amt = money('Each payday', +l.amt || 0, {input: look, enter: done}), ok = U.btn('main', 'Save', done);
    function look() { const v = amt.get(); ok.disabled = v == null; more.replaceChildren(...(v == null ? [] : effects(D, ac, v))); }
    look(); return {title: name, hold: true, body: [amt.el, sum ? h('p.say', 'The bills that leave this account come to ', U.amt(sum), ' a month.') : null, more], foot: [ok]};
  });
}

/* ---------- one savings goal ---------- */
U.goal = function (id) {
  if (!M.acct(U.D(), id)) return; let trying = null;      // the amount he is trying out
  U.open(() => {
    const D = U.D(), t = U.today(), g = M.goals(D, t).find(q => q.a.id === id); if (!g) return {title: M.an(D, id), body: [h('p.say', {text: 'This is not a savings account.'})]};
    const L = lines(D), l = L.find(q => q.ac === id), last = l && L.indexOf(l) === L.length - 1, now = l ? +l.amt || 0 : 0, all = +pay(D).amt || 0, can = g.goal && !g.done && !last && L.length && all > 0, bills = D.settings.bills.filter(b => b.ac === id && +b.amt > 0);
    const hill = g.goal ? peak({seed: seedOf(id), wide: true}) : null, when = h('p.pl-arrive', {'aria-live': 'polite'}), text = h('p.say'), big = h('span.big'), use = U.btn('main', 'Use this from next payday', keep), edit = () => goalEdit(id);
    function look(v) {
      trying = v === now ? null : v; const T = trying == null ? D : tried(D, id, v), q = M.goals(T, t).find(z => z.a.id === id), k = M.split(T, all).find(z => z.ac === id), diff = g.n - q.n, both = q.net > 0 && g.net > 0;
      big.textContent = trying == null ? U.hide(U.cash(v)) : U.cash(v); use.hidden = trying == null; when.textContent = arrival(T, t, q); hill.set(q.part, togo(q));
      text.replaceChildren(...(trying == null ? ['What if it got more each payday, or less?'] : [!both ? '' : diff ? 'That is ' + U.n(Math.abs(diff), 'payday') + (diff > 0 ? ' sooner. ' : ' later. ') : 'The same payday as now. ', ...(k.short ? ['Your pay does not stretch that far, it would get ', U.amt(k.got), '. '] : []), ...effects(D, id, v)]));
    }
    function keep() { const v = trying, r = S.set(x => putLine(x, id, v, g.goal ? {until: g.goal} : {})); trying = null; said(g.a.name + ' gets ' + U.cash(v) + ' each payday', r); U.redraw(); }
    const start = trying == null ? now : trying, ruler = can ? dial({value: start, usual: now, max: Math.max(all, now), step: stepFor(all), say: 'Amount each payday', input: look}) : null, turn = (k, say, icon) => h('button.round', {type: 'button', 'aria-label': say, onclick: () => ruler.move(k)}, icon);
    if (!can && g.goal) { hill.set(g.part, togo(g)); when.textContent = arrival(D, t, g); } use.hidden = true;
    return {title: g.a.name, hold: true, body: [
      hill && h('div.pl-scene', hill.el),
      h('div.pl-have', h('button.pl-bal', {type: 'button', onclick: () => U.account(id), 'aria-label': 'In this account: ' + U.cash(g.v) + '. Open it'}, U.amt(g.v, {big: true, cls: 'big'}), U.icon('chev')),
        g.goal ? h('p.pl-togo', g.done ? 'Your goal was ' : [U.amt(M.r2(g.goal - g.v)), ' to go, the goal is '], h('button.link', {type: 'button', onclick: edit, 'aria-label': 'Change the goal of ' + U.cash(g.goal)}, U.amt(g.goal), U.icon('edit'))) : h('p.say', {text: 'No goal yet. Pick an amount and it becomes a mountain to climb.'})),
      g.goal ? when : null,
      can ? h('div.pl-try', h('div.pl-each', turn(-1, 'Less', h('i')), h('p', big, h('small', {text: 'each payday'})), turn(1, 'More', U.icon('plus'))), ruler.el, text) : null,
      last ? h('p.say', LAST + ' Next payday that is ', U.amt(M.split(D, all).find(z => z.ac === id).got), '.') : !L.length ? h('p.say', {text: 'It grows once your pay is shared out. You can set that up on the Plan page.'}) : null,
      bills.length ? h('div', h('h3.eyebrow', {text: 'Bills paid from it'}), bills.map(b => U.row({flat: true, a: b.name, b: 'On the ' + U.nth(b.day), v: U.cash(b.amt)}))) : null
    ], foot: [g.goal ? use : U.btn('main', 'Set a goal', edit)], ready() { if (can) { look(start); ruler.start(); } }};
  });
};
function goalEdit(id) {
  const D = U.D(), old = +(pots(D).targets || {})[id] || 0, L = lines(D), i = L.findIndex(q => q.ac === id), inside = i >= 0 && i < L.length - 1;      // the last line takes what is left, so it never stops at a goal
  const write = n => S.set(x => { const P = x.pots = x.pots || {}, T = P.targets = P.targets || {}, l = inside ? P.split[i] : {}; if (n) { T[id] = n; l.until = n; } else { delete T[id]; delete l.until; } });
  U.open(() => {
    const done = () => { if (ok.disabled) return; const n = amt.get(), r = n === old ? null : write(n); U.back(); if (r) said('The goal is ' + U.cash(n), r); }, amt = money('How much do you want in it', old || null, {first: true, input: n => { ok.disabled = !(n > 0); }, enter: done}), ok = U.btn('main', 'Save', done); ok.disabled = !old;
    return {title: old ? 'Change the goal' : 'Set a goal', hold: true, body: [amt.el, inside ? h('p.say', {text: 'Once it is reached, the money goes on to the next accounts.'}) : null], foot: [ok, old ? U.btn('del', 'Remove the goal', () => { const r = write(0); U.back(); said('Goal removed', r); }) : null]};
  });
}

/* ---------- payday ---------- */
/* Which payday he is sharing out, and whether the pay is already written down. More money can come between two paydays, so sharing out once more is fine.
   {home: the account pay lands in, day: the payday this one stands for, last, early, again, landed: the entry} */
function landing(D, t) {
  const L = lines(D), home = L.length ? L[0].ac : (D.settings.accounts[0] || {}).id, pd = M.payday(D, t), all = M.list(D), least = (+pay(D).amt || 0) * .5;
  const last = all.reduce((n, x) => x.x && x.ac === home && /^Transfer to /.test(x.w || '') ? Math.max(n, x.t || 0) : n, 0), fresh = M.payIn(all.filter(x => x.f === 'in' && !x.x && !x.pay && x.ac === home && x.d <= t && M.gap(x.d, t) <= 10 && (x.a >= least || M.isPay(x)) && (x.t || 0) > last));
  if (!pd) return {home, day: null, landed: fresh};
  const shared = !pd.open && (D.settings.paySeen || '') >= pd.last, early = pd.days <= (pay(D).every === 'week' ? 2 : 5) && (shared || M.gap(pd.last, t) > 10), again = shared && !early;
  return {home, last: pd.last, early, again, day: again ? null : early ? pd.next : pd.last, landed: (pd.open && pd.landed) || fresh};
}
/* Saves the whole payday as one change with one Undo: the pay, a move for every account, and the list of transfers he still has to make himself. */
function shareOut(D, t, on, amt) {
  const extra = on.early && amt < (+pay(D).amt || 0) * .5; if (extra) on = Object.assign({}, on, {day: null, early: false});
  const now = S.now(), L = M.split(D, amt), gave = M.saved(D, amt), was = M.goals(D, t), old = S.ui.moves || null;
  const list = L.length > 1 ? M.fill(D, amt, t, now, on.landed) : on.landed ? [] : [{a: amt, w: 'Pay', c: 'income', f: 'in', x: false, ac: on.home, d: t, t: now}]; if (on.landed) list.unshift(Object.assign({}, on.landed, {id: on.landed.id, a: amt})); /* Every pay carries the payday it stands for, so the next payday never takes it for its own. One that he adds on top is his own word: it is never asked about as a double. */
  const ids = {}; list.forEach(x => { if (x.f === 'in' && !x.x) { x.pay = on.day || on.last || t; if (!on.day) x.own = 1; } if (x.id || !on.day) return; const k = 'pay-' + on.day + '-' + (x.o || 'in'); ids[k] = (ids[k] || 0) + 1; x.id = k + (ids[k] > 1 ? '-' + ids[k] : ''); });
  if (extra && !on.landed) list[0].w = 'Extra pay';
  /* A second pay in the same period: transfers that are still open from the first one stay on the list. */
  const open = old && !on.day ? old.list.filter(x => !x.done).map(x => Object.assign({}, x)) : [], moves = L.filter(l => l.ac !== on.home && l.got > 0).map(l => ({ac: l.ac, name: M.an(D, l.ac) || l.name, a: l.got, done: false}));
  const r = S.put(list, on.day && on.day > (D.settings.paySeen || '') ? x => { x.paySeen = on.day; if (on.early) x.payOn = Object.assign({}, x.payOn, {[on.day]: t}); } : null); if (moves.length) S.setUI({moves: {day: t, from: on.home, list: moves.concat(open)}});
  return {was, n: moves.length ? moves.length + open.length : 0, undo: () => { r.undo(); if (moves.length) S.setUI({moves: old}); U.refresh(); },
    words: gave.extra >= 1 ? ['You left ', U.amt(gave.extra), ' unspent, so ', U.amt(gave.now), ' goes to savings instead of ', U.amt(M.r2(gave.now - gave.extra)), '.'] : gave.now > 0 ? [U.amt(gave.now), ' of it goes to savings.'] : ['Every account got its part, in your order.']};
}
/* The transfers are kept on this phone until every one is ticked. */
const moves = () => { const m = S.ui.moves; return m && Array.isArray(m.list) ? m : null; }, openMoves = () => moves() ? moves().list.filter(x => !x.done).length : 0, fromBank = m => 'from ' + (M.an(U.D(), m.from) || 'your first account');
function moveList(after) {
  const m = moves(), tick = x => e => { x.done = !x.done; S.setUI({moves: m}); e.currentTarget.setAttribute('aria-checked', String(x.done)); after(); };
  return h('ul.pl-moves', m.list.map(x => h('li', h('button.' + U.hueAc(x.ac), {type: 'button', role: 'checkbox', 'aria-checked': String(!!x.done), onclick: tick(x)}, h('i', U.icon('check')), h('span', 'Move ', U.amt(x.a), ' to ' + (M.an(U.D(), x.ac) || x.name))))));
}
function movesCard() {
  if (!openMoves()) return null; const m = moves(), copy = JSON.stringify(m), count = h('span.mut'), put = v => { S.setUI({moves: v}); U.refresh(); };
  /* After the last tick he sees that all are made, then the card leaves. */
  const say = () => { const n = openMoves(); count.textContent = n ? n + ' left' : 'All made'; if (!n) setTimeout(() => { if (openMoves()) return; card.classList.add('bye'); setTimeout(U.refresh, U.calm() ? 0 : 260); }, 700); };
  const clear = () => { put(null); U.toast('List cleared', {undo: () => put(JSON.parse(copy))}); }, card = U.card('Transfers to make', count, h('p.say', {text: 'In your bank app, ' + fromBank(m) + '. Money Trail never moves real money.'}), moveList(say), U.link('Clear this list', clear)); card.classList.add('pl-todo'); say(); return card;
}
U.payday = function () {
  const D = U.D(), t = U.today(), on = landing(D, t); if (!on.home) { U.settings(); return; }
  const usual = +pay(D).amt || 0, many = lines(D).length > 1; let amt = on.landed ? on.landed.a : on.again ? null : usual || null, saved = null, pouring = null;
  const head = () => document.getElementById('sheet-title'), takeBack = () => { const {undo} = saved; saved = null; undo(); U.close(); U.toast('Undone'); };
  /* First the question, then the sharing out, in one picture: the dry beds he sees while he checks the amount are the ones that fill. */
  function ritual() {
    const r = many ? river(D, {usual: Math.max(usual, amt || 0, 1), dry: true}) : null, top = h('div.pl-day'), foot = h('div.pl-foot'), about = h('p.say', {role: 'status'}), told = h('p.sr', {role: 'status'}), ask = h('span'), yes = U.btn('main', ask, go), sign = h('span', {text: '$'});
    const box = h('input', {inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': 'How much came in', placeholder: '0', value: amt ? U.cash(amt).slice(1) : '', 'data-first': !amt, oninput: () => { amt = M.num(box.value) || null; look(true); }, onkeydown: e => { if (e.key === 'Enter') box.blur(); }});
    const due = on.landed ? [U.amt(on.landed.a), ' came in ' + (on.landed.d === t ? 'today' : 'on ' + U.long(on.landed.d))] : on.again ? ['Your last pay was shared out on ' + U.long(on.last) + '. This is one more.'] : !on.day ? ['Today'] : [(on.early ? 'A little early, it is due on ' : on.day < t ? 'It was due on ' : '') + dayName(on.day)];
    top.append(h('p.pl-in', due), h('label.pl-cash.big', sign, box), about); foot.append(yes, U.btn('', on.landed || on.again ? 'Close' : 'Not yet', U.close));
    function look(soft) {
      const v = amt || 0, diff = M.r2(v - usual), none = many && v ? missing(D, v) : []; box.style.setProperty('--n', Math.max(4, box.value.length)); if (r) { r.set(v || usual, soft); r.el.classList.toggle('pl-dry0', !v); }
      about.replaceChildren(...(!v ? ['Type what came in.'] : !usual || on.again ? [] : diff ? [U.amt(Math.abs(diff)), (diff > 0 ? ' more' : ' less') + ' than usual. '] : ['Your usual pay. ']), ...(none.length ? [h('span.warn', {text: 'Too small for ' + listed(none) + '.'})] : []));
      yes.disabled = !v; ask.replaceChildren(...(v ? [many ? (on.again || on.landed ? 'Share out ' : 'Yes, share out ') : 'Yes, write down ', U.amt(v)] : ['Share it out']));
    }
    /* Everything is saved the moment he says yes. The picture only shows what already happened. */
    function go() {
      if (!amt) return; if (on.day && (U.D().settings.paySeen || '') >= on.day) { U.close(); return U.toast('This pay is already shared out.'); } saved = shareOut(D, t, on, amt); if (!many) { const {undo} = saved; saved = null; U.close(); U.toast(U.cash(amt) + ' came in', {undo}); return; }
      const from = sign.getBoundingClientRect(), num = h('span.big', {'aria-hidden': 'true'}), want = r.L.map(l => l.got), sb = top.parentNode.parentNode; U.setBig(num, amt); head().replaceChildren('Sharing out ', U.amt(amt)); head().focus({preventScroll: true});
      top.style.minHeight = top.offsetHeight + 'px'; top.replaceChildren(h('p.pl-in', {text: 'Still to share out'}), num); foot.replaceChildren(); const to = num.getBoundingClientRect(), more = sb.scrollHeight - sb.clientHeight;
      if (!U.calm()) num.animate([{transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px)'}, {transform: 'none'}], {duration: 460, easing: 'cubic-bezier(.22,.8,.24,1)'});
      r.el.classList.add('pl-flow'); r.rows.forEach(q => { q.amt.firstChild.textContent = U.hide(U.cash(0)); q.box.classList.add('dry'); });
      const arrive = (flow, q) => {
        let left = amt; flow.forEach((f, i) => { const v = want[i] * clamp((f - .3) / .7, 0, 1), row = r.rows[i], cents = want[i] % 1; if (!v) return; left -= v; row.box.classList.remove('dry'); row.amt.firstChild.textContent = U.hide(U.cash(cents ? v : Math.round(v), cents ? 2 : 0)); });
        U.setBig(num, Math.max(0, left)); if (more > 0) sb.scrollTop = more * ease(q);
      };
      setTimeout(() => { if (r.el.isConnected && saved) pouring = r.pour(250, 640, arrive, end); }, U.calm() ? 0 : 120);      // the page behind redraws first
    }
    function end() {
      const n = saved.n, next = n ? U.btn('main', n === 1 ? 'Make the transfer' : 'Make the ' + n + ' transfers', U.redraw) : U.btn('main', 'Done', U.close), all = h('span', 'All ', U.amt(amt), ' has a place'), why = h('p.say', saved.words); pouring = null;
      head().textContent = 'Shared out'; top.replaceChildren(h('h3.pl-all', h('i', U.icon('check')), all), why); foot.replaceChildren(h('div.pair.pl-two', U.btn('', 'Undo', takeBack), next)); told.textContent = all.textContent + '. ' + why.textContent; r.shine(); next.focus({preventScroll: true}); top.parentNode.parentNode.scrollTo({top: 0, behavior: U.calm() ? 'auto' : 'smooth'});
    }
    return {title: on.landed ? 'Share out your pay' : on.again ? 'How much came in?' : 'Did your pay land?', tall: many, hold: true, foot: [foot],
      body: [h('div.pl-ritual', {onclick: () => { if (pouring) pouring.end(); }}, top, r && h('div.pl-bleed', r.el), told)],
      ready() { if (r) { r.start(amt || 0); r.squeeze(top.parentNode.parentNode.clientHeight - top.offsetHeight - 24); } look(); }};
  }
  function transfers() {
    const text = h('p.say'), foot = h('div.pair.pl-two'), done = U.btn('main', '', U.close), m = moves(), G = M.goals(U.D(), t).map(g => [g, saved.was.find(q => q.a.id === g.a.id)]).filter(([g, q]) => g.goal && q && q.v < g.v), up = G.length ? hills(U.D(), t, G.map(q => q[0]), true) : null;
    const look = () => { const n = openMoves(); text.textContent = n ? 'Money Trail never moves real money. Make these in your bank app, ' + fromBank(m) + ', and tick them here. You can stop halfway, the list waits on the Plan page.' : 'Every transfer is made. That was payday.'; done.textContent = n ? 'Close for now' : 'Done'; }; look(); foot.append(U.btn('', 'Undo payday', takeBack), done);
    /* The goals climb from where they were to where this pay brings them. */
    const climb = q => up.set(G.map(([g, w]) => mix(w.part, g.part, ease(q))));
    return {title: 'Transfers to make', tall: true, hold: true, body: [h('div.pl-next', text, moveList(look), up && [h('h3.eyebrow', {text: 'Your savings after this payday'}), up.el])], foot: [foot], ready() { head().focus({preventScroll: true}); if (up) { climb(0); setTimeout(() => play(1100, climb), U.calm() ? 0 : 420); } }};
  }
  /* The river belongs to the moment of sharing out. Whenever the sheet is drawn again after that, it shows the transfers. */
  U.open(() => Object.assign(saved ? transfers() : ritual(), {done() { if (pouring) pouring(); if (saved) setTimeout(() => { if (saved) U.toast('Your pay is shared out', {undo: saved.undo}); }, 0); }}));
};

U.screens.plan = {
  render(main, {enter, D, t}) {
    const top = paySection(D, t), next = M.nextPay(D, t), stack = '.stack' + (enter ? '.enter' : '');
    main.replaceChildren(h('div.page', U.title('Plan'), h('div.pl-cols', h('div' + stack, movesCard(), top.el), h('div' + stack, goalsCard(D, t), billsCard(D, t), rulesCard(D)))));
    top.start(enter); U.lid(60, 'Plan', next ? h('small', {text: 'Pay ' + U.in(next)}) : null);
  },
  leave() { trial = before = null; }
};
})(window);
/* version 20261229b */
