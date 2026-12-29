/* The same road without 3D: a still, drawn landscape for browsers that cannot do 3D and for anyone who turns it off. Same controls as trail3d.js. */
(function (root) {
'use strict';
const NS = 'http://www.w3.org/2000/svg', f = v => v.toFixed(1), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const el = (tag, a, kids) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); (kids || []).forEach(c => n.append(c)); return n; };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v * (1 - t) + y[i] * t).toString(16).padStart(2, '0')).join(''); };
//            hour  sky top   middle    horizon   far lit   far shade near lit  near shade
const NIGHT = [[0, '#0a1a28', '#153642', '#2f5f61', '#3d6f74', '#24504f', '#21473f', '#132c27'], [6, '#172a49', '#4a5a7c', '#d3907a', '#8a7f96', '#48596e', '#3d5349', '#1b332f'], [9, '#0f2636', '#1f4854', '#477a77', '#4c8284', '#2b5b5d', '#285349', '#16322c'], [16, '#17284a', '#4d4a75', '#cf7f68', '#8d6d85', '#4a4a66', '#4b5145', '#22332d'], [19, '#0d1f33', '#24445a', '#5b7078', '#4d7480', '#2b5560', '#264c44', '#15302b'], [24, '#0a1a28', '#153642', '#2f5f61', '#3d6f74', '#24504f', '#21473f', '#132c27']];
const DAY = [[0, '#b3c4d9', '#d3dbe4', '#efe6e2', '#dfe6ec', '#a9bccb', '#dfe9de', '#b9cdbf'], [8, '#a9cbe0', '#dbe4e2', '#fbecd2', '#e8eeee', '#a5c0c9', '#dcebd9', '#b2cebb'], [12, '#94c6da', '#cbe4e4', '#f3f0df', '#e9f2f2', '#9cc2cb', '#d8ecd5', '#a9ccb4'], [17, '#a8bfd8', '#e6d3cf', '#ffd9b0', '#f3e3da', '#b0b1c1', '#e6e6cf', '#bcc4a9'], [24, '#b3c4d9', '#d3dbe4', '#efe6e2', '#dfe6ec', '#a9bccb', '#dfe9de', '#b9cdbf']];
const sky = (hour, dark) => { const T = dark ? NIGHT : DAY; let i = 0; while (i < T.length - 2 && T[i + 1][0] <= hour) i++; const a = T[i], b = T[i + 1], t = clamp((hour - a[0]) / (b[0] - a[0]), 0, 1); return a.slice(1).map((c, k) => mix(c, b[k + 1], t)); };
const moon = d => { const p = ((d.getTime() / 864e5 - 10962.7597) / 29.530588853) % 1; return p < 0 ? p + 1 : p; };      // counted from the new moon of 6 January 2000
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
/* A smooth line through the days that never rises above or dips below them. */
function curve(P) {
  const n = P.length; if (n < 2) return n ? 'M' + P[0].map(f) : ''; const dx = [], g = [], m = []; for (let i = 0; i < n - 1; i++) { dx[i] = P[i + 1][0] - P[i][0] || 1; g[i] = (P[i + 1][1] - P[i][1]) / dx[i]; }
  m[0] = g[0]; m[n - 1] = g[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = g[i - 1] * g[i] <= 0 ? 0 : 2 * g[i - 1] * g[i] / (g[i - 1] + g[i]);
  let d = 'M' + P[0].map(f); for (let i = 0; i < n - 1; i++) d += `C${f(P[i][0] + dx[i] / 3)},${f(P[i][1] + m[i] * dx[i] / 3)} ${f(P[i + 1][0] - dx[i] / 3)},${f(P[i + 1][1] - m[i + 1] * dx[i] / 3)} ${P[i + 1].map(f)}`; return d;
}
const fir = (x, y, k) => { const w = k * .2; return `M${f(x)},${f(y - k)}l${f(w * .62)},${f(k * .36)}h${f(-w * .26)}l${f(w * .62)},${f(k * .31)}h${f(-w * .3)}l${f(w * .66)},${f(k * .36)}h${f(-w * 2.68)}l${f(w * .66)},${f(-k * .36)}h${f(-w * .3)}l${f(w * .62)},${f(-k * .31)}h${f(-w * .26)}z`; };
/* One mountain: a lit side, a shaded side, and snow cut by a zigzag. */
function peak(r, x, base, w, k) {
  const top = base - k, L = [], R = [], mid = [[x, top]]; for (let i = 1; i <= 4; i++) { const q = i / 4; L.push([x - w * q * (.86 + r() * .22), top + k * q * (.9 + r() * .14)]); R.push([x + w * q * (.86 + r() * .22), top + k * q * (.9 + r() * .14)]); mid.push([x + (r() - .42) * w * .24, top + k * q]); }
  const line = P => P.map(p => p.map(f).join(',')).join('L'); L[3][1] = R[3][1] = mid[4][1] = base + 40;
  const sn = .3, zig = (P, s) => { const a = [x, top], b = P[1], e = [a[0] + (b[0] - a[0]) * sn * 2, a[1] + (b[1] - a[1]) * sn * 2], c = [x + s * w * .05, top + k * (sn + .1)]; return `M${line([a, e, [(e[0] + c[0]) / 2, e[1] - k * .05], [(e[0] + 3 * c[0]) / 4, c[1] + k * .03], [x + (mid[1][0] - x) * .6, top + k * sn * .8]])}Z`; };
  return {lit: `M${line([[x, top], ...L, ...mid.slice().reverse()])}Z`, shade: `M${line([[x, top], ...R, ...mid.slice().reverse()])}Z`, snowL: zig(L, -1), snowR: zig(R, 1)};
}

function create(box, o) {
  const svg = el('svg', {width: '100%', height: '100%', 'aria-hidden': 'true'}); box.append(svg); let W = 0, H = 0, D = null, V = null, look = {dark: o.dark, date: o.date}, at = null, raf = 0; const IN = 32;
  const X = i => IN + (W - 2 * IN) * i / D.days, Y = v => base() - clamp(v / D.max, -.04, 1.05) * H * .31, base = () => H - Math.max(H * .17, D.foot + 6), all = () => V.past.concat(V.next.slice(1)), val = i => { const A = all(), k = clamp(Math.floor(i), 0, A.length - 1), a = A[k], b = A[Math.min(A.length - 1, k + 1)]; return a + (b - a) * (i - k); };
  function draw() {
    if (!D || !W) return; const date = look.date, dark = look.dark, hour = date.getHours() + date.getMinutes() / 60, c = sky(hour, dark), r = rng(4242), uid = 'z' + (dark ? 1 : 0), n0 = V.past.length - 1, A = all().map((v, i) => [X(i), Y(v)]), past = A.slice(0, n0 + 1), next = A.slice(n0), go = dark ? '#ffb673' : '#d1502a';
    const wide = [[-10, A[0][1] - 6]].concat(A, [[W + 10, A[A.length - 1][1] + 3]]), ground = curve(wide), yAt = x => { let i = 0; while (i < wide.length - 2 && wide[i + 1][0] < x) i++; const a = wide[i], b = wide[i + 1]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1); };
    const grad = (id, stops, a) => el('linearGradient', Object.assign({id: uid + id, x1: 0, y1: 0, x2: 0, y2: 1}, a), stops.map(q => el('stop', {offset: q[0], 'stop-color': q[1], 'stop-opacity': q[2] == null ? 1 : q[2]}))), P = (d, a) => el('path', Object.assign({d}, a));
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() ? 'var(--bg)' : dark ? '#0b1411' : '#f3f6f1', G = [el('defs', {}, [grad('s', [[0, c[0]], [.4, c[1]], [.72, c[2]]]), grad('g', [[0, c[5]], [.55, c[6]], [1, c[6]]], {gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: f(H * .5), y2: f(H)}), el('linearGradient', {id: uid + 'f', x1: 0, y1: 0, x2: 0, y2: 1}, [el('stop', {offset: .74, style: `stop-color:${bg};stop-opacity:0`}), el('stop', {offset: .97, style: `stop-color:${bg}`})]), el('radialGradient', {id: uid + 'h'}, [el('stop', {offset: 0, 'stop-color': dark ? '#fff3d8' : '#fffbe9', 'stop-opacity': dark ? .3 : .95}), el('stop', {offset: 1, 'stop-color': '#fff3d8', 'stop-opacity': 0})])]), el('rect', {width: W, height: H, fill: `url(#${uid}s)`})];
    const mx = D.orb ? D.orb.x : W - Math.min(84, W * .2), my = D.orb ? D.orb.y : Math.min(126, H * .25);
    if (dark) for (let i = 0; i < W / 9; i++) { const x = r() * W, y = r() * H * .5, a = r(), b = r(); if (x > W * .66) G.push(el('circle', {cx: f(x), cy: f(y), r: f(.4 + a * .8), fill: '#fff', opacity: (.15 + b * .6).toFixed(2)})); }      // none near the amounts, a star there could pass for a decimal point
    else for (let i = 0; i < W / 9; i++) { r(); r(); r(); r(); }
    G.push(el('circle', {cx: mx, cy: my, r: 92, fill: `url(#${uid}h)`}));
    if (dark) { const p = moon(date), k = Math.cos(2 * Math.PI * p), R = 20, rx = f(Math.abs(k) * R), wax = p < .5; G.push(el('circle', {cx: mx, cy: my, r: R, fill: '#fff6df', opacity: .13}), P(`M${mx},${my - R}A${R},${R} 0 0 ${wax ? 1 : 0} ${mx},${my + R}A${rx},${R} 0 0 ${(k < 0) === wax ? 1 : 0} ${mx},${my - R}Z`, {fill: '#fff1d2'})); } else G.push(el('circle', {cx: mx, cy: my, r: 21, fill: '#fffdf2'}));
    [[W * .78, H * .64, W * .3 + 30, H * .27], [W * .5, H * .64, W * .24 + 20, H * .15], [W * 1.02, H * .65, W * .26, H * .19]].sort((a, b) => a[3] - b[3]).forEach(q => { const m = peak(r, ...q); G.push(P(m.shade, {fill: c[4]}), P(m.lit, {fill: c[3]}), P(m.snowL, {fill: '#fff', opacity: dark ? .72 : .95}), P(m.snowR, {fill: '#fff', opacity: dark ? .26 : .5})); });
    const hills = [...Array(9).keys()].map(i => [i * W / 8, H * (.655 + (r() - .5) * .05)]); G.push(P(curve(hills) + `L${W},${H}L0,${H}Z`, {fill: mix(c[4], c[6], .45)}));      // foothills, so the mountains stand on something
    let back = '', front = ''; for (let x = -4; x < W + 6; x += 6 + r() * r() * 40) if (!D.bills.some(b => Math.abs(X(b.i) - x) < 9)) back += fir(x, yAt(x) + 3, 9 + r() * r() * 18); for (let i = 0; i < W / 7; i++) { const x = r() * W, y = yAt(x) + 26 + r() * H * .2; front += fir(x, y, 12 + r() * 12); }
    G.push(P(back, {fill: mix(c[6], c[4], .3)}), P(ground + `L${W + 10},${H}L-10,${H}Z`, {fill: `url(#${uid}g)`}), P(front, {fill: mix(c[6], dark ? '#000000' : '#5d8a72', dark ? .28 : .35)}), P(ground, {fill: 'none', stroke: dark ? '#0c1714' : '#8d9a90', 'stroke-width': 9, 'stroke-linejoin': 'round'}), P(curve(next), {fill: 'none', stroke: go, 'stroke-width': 3, 'stroke-dasharray': '.1 7.5', 'stroke-linecap': 'round', opacity: .9}));
    G.push(P(curve(past), {fill: 'none', stroke: go, 'stroke-width': 9, opacity: .22, 'stroke-linecap': 'round'}), P(curve(past), {fill: 'none', stroke: go, 'stroke-width': 4, 'stroke-linecap': 'round'}));
    D.bills.forEach(b => { const x = X(b.i), y = yAt(x); G.push(P(`M${f(x)},${f(y)}v-15`, {stroke: dark ? '#cfd9d3' : '#5b6b62', 'stroke-width': 1.8, 'stroke-linecap': 'round'}), P(`M${f(x)},${f(y - 25)}l6,6-6,6-6-6z`, {fill: dark ? '#ffd98a' : '#e9a92f'})); });
    const ex = X(D.days), ey = yAt(ex); G.push(P(`M${f(ex)},${f(ey)}v-30`, {stroke: dark ? '#e8f0ea' : '#41524a', 'stroke-width': 2, 'stroke-linecap': 'round'}), P(`M${f(ex)},${f(ey - 30)}q7,-4 13,0t11,0v12q-6,4 -12,0t-12,0z`, {fill: go}));
    const i = at == null ? n0 : at, x = X(i), a = Math.atan2(Y(val(Math.min(D.days, i + .5))) - Y(val(Math.max(0, i - .5))), X(1) - X(0)) * 180 / Math.PI;
    const wheel = cx => el('circle', {cx, cy: -3.4, r: 3.3, fill: '#0d1412', stroke: '#c7d2cc', 'stroke-width': 1.1}); G.push(el('rect', {width: W, height: H, fill: `url(#${uid}f)`}), el('g', {transform: `translate(${f(x)},${f(Y(val(i)))}) rotate(${f(clamp(a, -50, 50))})`}, (dark ? [P('M14,-7L62,-15V4L14,-4Z', {fill: '#ffeebf', opacity: .2})] : []).concat([P('M-15,-4.5c0,-3.6 2.4,-4.8 6,-5.4c3,-3.6 5.6,-5 10.4,-5c4.4,0 7,2 9.4,5c3.6,.5 5,1.8 5,5.4z', {fill: dark ? '#f4f7f5' : '#1d2b27'}), P('M-6.4,-10c2.4,-2.6 4,-3.4 7.6,-3.4s5.2,1 7.2,3.4z', {fill: dark ? '#33505a' : '#9fc3cd'}), wheel(-8.4), wheel(8.6)])));
    svg.replaceChildren(...G);
  }
  const tween = to => { cancelAnimationFrame(raf); const a = V && V.past.length === to.past.length && V.next.length === to.next.length ? V : null; if (!a || o.reduce) { V = to; draw(); return; } const t0 = performance.now(), go = t => { const k = clamp((t - t0) / 650, 0, 1), q = 1 - Math.pow(1 - k, 3), l = (p, n) => p.map((v, i) => v + (n[i] - v) * q); V = k < 1 ? {past: l(a.past, to.past), next: l(a.next, to.next)} : to; draw(); if (k < 1) raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); };
  const size = () => { W = box.clientWidth; H = box.clientHeight; }; size();
  return {
    set(d) { D = {days: Math.max(1, d.days), max: Math.max(1, d.max), bills: d.bills || [], foot: d.foot || 0, orb: d.orb}; tween({past: d.past.slice(), next: d.next.slice()}); }, light(l) { Object.assign(look, l); draw(); }, scrub(i) { at = i; draw(); }, tilt() {}, play() {},
    project: i => ({x: X(i), y: Y(val(i))}), dayAt: x => clamp((x - IN) / (W - 2 * IN) * D.days, 0, D.days), resize() { size(); draw(); }, pause() {}, resume() {}, destroy() { cancelAnimationFrame(raf); svg.remove(); }, stats: () => ({flat: true})
  };
}
root.MTTrail2D = {create};
})(window);
/* version 20261229a */
