/* Home: what there is to spend, how far it goes, and the one thing that needs him now. */
(function (root) {
'use strict';
const M = root.MT, U = root.MTUI, S = root.MTStore, h = U.h, s = U.s, doc = document;
const down = n => U.cash(Math.floor(Math.max(0, n) + 1e-9), 0);                                   // what he may spend is rounded down, never up
const about = n => n < 10 ? 'almost nothing' : 'about ' + U.cash(Math.round(n / 10) * 10, 0);     // a guess is rounded to ten dollars
const until = c => c.real ? U.long(c.end) : 'the end of ' + M.dt(M.addD(c.end, -1)).toLocaleDateString('en-US', {month: 'long'});

/* ---------- the road ---------- */
/* One canvas, made once and moved into each new drawing of the page, because starting 3D is the slow part. */
const road = {cv: null, t: null, flat: null, box: null, T: null, seen: false, played: false};
const mood = () => ({dark: U.dark(), date: new Date()});
function start() {
  if (!road.box || !road.box.isConnected) return; const flat = !!S.ui.flat || road.lost > 2;
  if (road.t && road.flat !== flat) { road.t.destroy(); road.t = null; road.cv = null; road.told = false; }
  if (!road.cv) { road.cv = h('canvas.ho-cv', {'aria-hidden': 'true'}); road.flat = flat; }
  if (road.cv.parentNode !== road.box) { road.box.prepend(road.cv); if (road.t) road.t.resize(); }
  const o = Object.assign({reduce: U.calm(), foot: foot(), orb: orb(), gone}, mood());
  if (!road.t) { try { road.t = flat || !root.MTTrail ? null : root.MTTrail.create(road.cv, o); } catch (e) { road.t = null; } if (!road.t) { road.cv.remove(); road.cv = h('div.ho-cv', {'aria-hidden': 'true'}); road.box.prepend(road.cv); road.t = root.MTTrail2D.create(road.cv, o); } }
  else road.t.light(mood());
  road.seen = true; road.due = true; run(); place();
  road.cv.classList.add('on'); if (!road.played) { road.played = true; if (!U.calm()) road.t.play(); }
}
/* An iPhone may take the 3D away while the app sleeps. Then a new picture is made, and after three times the flat road takes over. */
function gone() { road.lost = (road.lost || 0) + 1; if (road.t) road.t.destroy(); if (road.cv) road.cv.remove(); road.t = road.cv = null; road.told = false; start(); }
/* Two things the picture has to know about the page: how much of its lower edge is covered by the status line, and where the moon or sun may stand without touching the number. */
const foot = () => { const n = road.box.parentNode.querySelector('.ho-now'); return n ? n.offsetHeight + (U.wide() ? 26 : 0) + 40 : 110; };
const orb = () => { const w = road.box.clientWidth, a = road.box.getBoundingClientRect(), n = road.box.parentNode.querySelector('.ho-big'), g = road.box.parentNode.querySelector('.ho-gear').getBoundingClientRect(); const r = doc.createRange(); r.selectNodeContents(n); const right = r.getBoundingClientRect().right - a.left; return U.wide() ? {x: w * .8, y: 130} : right > w - 112 ? {x: g.left - a.left - 44, y: g.top - a.top + g.height / 2} : {x: w - 80, y: n.getBoundingClientRect().top - a.top + n.offsetHeight / 2}; };
/* Words that stand in the picture: Today under the car, Payday at the end of the road. */
function place() {
  if (!road.t || !road.box || !road.box.isConnected) return; const T = road.T, w = road.box.clientWidth, put = (n, i, dy) => { const half = n.offsetWidth / 2 + 10, x = Math.max(half, Math.min(w - half, road.t.project(i).x)), low = Math.max(...[-1, -.5, 0, .5, 1].map(q => road.t.project(road.t.dayAt(x + q * half)).y)); n.style.transform = `translate(${x.toFixed(1)}px,${(low + dy).toFixed(1)}px) translateX(-50%)`; };      // under the lowest piece of road above the word, so a steep road never runs through it
  const [now, pay] = road.box.querySelectorAll('.ho-tag'); if (!now) return; put(now, T.c.day, 17); put(pay, T.c.days, 17); pay.hidden = T.c.left < 4;
  if (!pay.hidden) { const a = now.getBoundingClientRect(), b = pay.getBoundingClientRect(); if (a.right > b.left - 8 && Math.abs(a.top - b.top) < 22) pay.hidden = true; }
}
/* The picture only runs while he can see it. New amounts wait until then too, so he sees the road move and not just the result. The first time they are drawn at once. */
function run() {
  if (!road.t || !road.box || !road.box.isConnected) return; const on = road.seen && doc.visibilityState === 'visible' && !U.covered();
  if (road.due && (on || !road.told)) { const T = road.T; road.due = false; road.told = true; road.t.set({days: T.c.days, past: T.past, next: T.next, max: T.max, bills: T.bills, foot: foot(), orb: orb()}); place(); }
  if (on) road.t.resume(); else road.t.pause();
}
doc.addEventListener('mt:cover', run);
const eye = 'IntersectionObserver' in root ? new IntersectionObserver(l => { road.seen = l[l.length - 1].isIntersecting; run(); }) : null;
doc.addEventListener('visibilitychange', () => { if (!road.t || !road.box || !road.box.isConnected) return; if (doc.visibilityState === 'visible') road.t.light(mood()); run(); });
let fit = 0; addEventListener('resize', () => { cancelAnimationFrame(fit); fit = requestAnimationFrame(() => { if (road.t && road.box && road.box.isConnected) { road.t.resize(); start(); } }); });

/* ---------- the top: number, sentence, picture ---------- */
let shown = null;                                                  // the number on screen, so a change can run from the old one to the new one
function sentence(T) {
  const c = T.c, last = c.left === 1, f = T.free;
  if (T.run.length && T.run[0].loose) return T.rate >= 1 ? 'You spend about ' + U.cash(T.rate, 0) + ' a day.' : 'Add what you spend and the road fills in.';
  if (f < 0) return 'Below zero, and ' + (c.real ? 'payday is ' : 'the next month starts ') + U.in(c.end) + '.';
  if (f < 1) return 'Nothing left to spend until ' + until(c) + '.';
  if (last) return 'Last day. ' + (c.real ? 'Payday is tomorrow.' : 'A new month starts tomorrow.');
  if (!T.spentToday) return down(T.share) + ' a day until ' + (c.real ? 'payday.' : 'the month ends.');
  if (T.leftToday >= 1) return down(T.leftToday) + ' left for today, then ' + down(T.share) + ' a day.';
  if (T.leftToday > -1) return 'That was today\u2019s share. ' + down(T.tomorrow) + ' a day from tomorrow.';
  return U.cash(-T.leftToday, 0) + ' over today\u2019s share. ' + down(T.tomorrow) + ' a day from tomorrow.';
}
/* The status line: one thing, in words, and what to do about it. */
function status(D, t, T) {
  const q = M.status(D, t, T), c = T.c, pd = c.real ? 'payday' : 'the end of the month';
  return {
    bills: () => ({cls: 'bad', icon: 'warn', text: 'Bills are ' + U.cash(q.short) + ' short. ' + q.b.name + ' on ' + U.date(q.d) + ' is the gap.', go: () => U.bills.open()}),
    pay: () => ({cls: 'go', icon: 'income', text: q.landed ? 'Share it out' : 'My pay came in. Share it out', go: () => U.payday()}),
    below: () => ({cls: 'bad', icon: 'warn', text: q.p.name + ' is ' + U.cash(q.by) + ' below zero.', go: () => U.pot(q.p.id)}),
    used: () => ({cls: 'warn', icon: 'wait', text: q.p.name + ' is used up until ' + U.date(c.end) + '.', go: () => U.pot(q.p.id)}),
    runs: () => ({cls: 'warn', icon: 'wait', text: q.d === t ? q.p.name + ' may run out today at your usual pace.' : q.p.name + ' runs out around ' + U.date(q.d) + '.' + (q.need >= 1 ? ' ' + down(q.need) + ' a day gets it to ' + pd + '.' : ''), go: () => U.pot(q.p.id)}),
    quiet: () => ({cls: 'mut', icon: 'edit', text: 'Nothing added since ' + U.date(q.d) + ', so this may be too high.', go: () => U.catchUp()}),
    last: () => ({cls: 'good', icon: 'flag', text: 'You made it. Payday tomorrow.', go: receipt}),
    even: () => ({cls: 'good', icon: 'flag', text: 'Just enough until ' + pd + ' at your usual pace.', go: receipt}),
    good: () => ({cls: 'good', icon: 'flag', text: 'On track. At your pace ' + about(q.end) + ' is left on ' + pd + '.', go: receipt})
  }[q.k]();
}
/* What a finger on the road says about one day. */
function dayWords(D, T, i) {
  const c = T.c, d = M.addD(c.start, i), past = i <= c.day, v = past ? T.past[i] : T.next[i - c.day], ids = T.run.map(p => p.ac), bill = T.due.filter(x => x.d === d);
  let line; if (past) { const l = M.list(D).filter(x => x.d === d && M.spent(x) && ids.includes(x.ac)), sum = M.r2(l.reduce((n, x) => n + x.a, 0)); line = !l.length ? 'No spending written down.' : U.cash(sum) + (l.length === 1 ? ' at ' + (l[0].w || 'one place') + '.' : ' in ' + U.n(l.length, 'purchase') + '.'); }
  else line = bill.length ? bill.map(x => x.b.name + ' ' + U.cash(x.b.amt)).join(', ') + ' leaves the bills account.' : d === c.end ? 'When your next pay lands.' : 'A guess, at your usual pace.';
  return {d, v, past, label: i === c.day ? 'Right now' : past ? U.day(d) : 'Around ' + U.day(d).replace('Tomorrow', 'tomorrow'), line};
}
const gearSay = () => 'Settings' + (U.stopped() ? '. Sync has stopped' : {ok: '. Synced', busy: '. Syncing', offline: '. No connection', fail: '. Sync is waiting'}[S.state] || '');
function hero(D, t, T, enter) {
  const c = T.c, loose = T.run.length && T.run[0].loose, st = status(D, t, T), pd = M.payday(D, t), pay = pd && pd.open ? (pd.landed ? pd.landed.a : pd.amt) : 0, main = pay || T.free;      // on payday the number is the pay itself
  const label0 = pay ? (pd.landed ? 'Your pay is in' : M.gap(c.pay, t) ? 'Payday was ' + U.day(c.pay) : 'It\u2019s payday') : loose ? 'In your account' + (T.run.length > 1 ? 's' : '') : 'To spend until ' + until(c), say0 = pay ? 'Share it out and the road starts again.' : sentence(T);
  const label = h('p.ho-lab', {text: label0}), big = h('button.big.ho-big', {type: 'button', onclick: receipt, 'aria-label': U.cash(main) + '. How this adds up'}), line = h('p.ho-line', {text: say0}); big.classList.toggle('bad', main < 0);
  const len = U.cash(main, 0).length; big.style.setProperty('--fit', len > 8 ? .72 : len > 6 ? .86 : 1); U.setBig(big, shown == null ? main : shown); if (shown != null && shown !== main) requestAnimationFrame(() => U.count(big, main)); shown = main;
  const range = h('input.sr', {type: 'range', min: 0, max: c.days, value: c.day, 'aria-valuetext': U.long(t) + ', ' + U.cash(main), 'aria-label': 'Look at another day on the road', oninput: e => scrub(+e.target.value), onblur: () => scrub(null)});
  const box = h('div.ho-pic', h('span.ho-tag', {text: 'Today'}), h('span.ho-tag', {text: c.real ? 'Payday' : U.date(c.end)}), h('i.ho-pin'));
  const el = h('section.ho-hero', {'aria-label': 'Spending money'}, box, h('div.ho-top', h('span', {text: M.dt(t).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'})}), h('button.round.glass.ho-gear', {type: 'button', 'aria-label': gearSay(), onclick: () => U.settings()}, U.icon('gear'), h('i'))), h('div.ho-say', label, big, line), range,
    h('button.ho-now.glass.' + st.cls, {type: 'button', onclick: st.go}, U.icon(st.icon), h('span', {text: st.text}), U.icon('chev')));

  /* A finger (or the mouse) on the picture drives the car to that day; letting go brings it back to today. */
  const pin = box.querySelector('.ho-pin'); let at = null, x0 = 0, y0 = 0, on = false;
  function scrub(i) {
    if (!road.t) return; if (i == null) { if (at == null) return; at = null; el.classList.remove('look'); road.t.scrub(null); label.textContent = label0; line.textContent = U.hide(say0); U.setBig(big, main); big.classList.toggle('bad', main < 0); range.value = c.day; range.setAttribute('aria-valuetext', U.hide(U.long(t) + ', ' + U.cash(main))); return; }
    i = Math.max(0, Math.min(c.days, i)); road.t.scrub(i); const p = road.t.project(i); pin.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; const k = Math.round(i); if (k === at) return; at = k; el.classList.add('look');
    const w = dayWords(D, T, k); label.textContent = w.label; line.textContent = U.hide(w.line); if (w.past) U.setBig(big, w.v); else big.textContent = U.hide(U.cash(Math.round(w.v / 10) * 10, 0)); big.classList.toggle('bad', w.v < 0); range.setAttribute('aria-valuetext', U.hide(U.long(w.d) + ', ' + (w.past ? U.cash(w.v) : about(w.v))));
  }
  const dayAt = e => road.t.dayAt(e.clientX - box.getBoundingClientRect().left);
  box.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; on = false; });
  box.addEventListener('pointermove', e => { if (!road.t) return; if (e.pointerType === 'mouse') { const r = box.getBoundingClientRect(); road.t.tilt((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); if (e.clientY - r.top > r.height * .42) scrub(dayAt(e)); else scrub(null); return; } if (!on) { if (Math.abs(e.clientX - x0) < 7 || Math.abs(e.clientX - x0) < Math.abs(e.clientY - y0)) return; on = true; try { box.setPointerCapture(e.pointerId); } catch (x) {} } const r = box.getBoundingClientRect(); road.t.tilt((e.clientX - r.left) / r.width * 1.7 - .85, 0); scrub(dayAt(e)); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => box.addEventListener(n, e => { if (n === 'pointerleave' && on) return; on = false; scrub(null); if (road.t) road.t.tilt(0, 0); }));
  return {el, box};
}

/* ---------- the accounts ---------- */
const iconFor = p => p.loose ? 'bank' : U.iconOf({c: p.cats[0]});
function lasts(p, c) {
  if (p.left < 0) return {cls: 'bad', text: U.cash(-p.left) + ' below zero'};
  if (p.left < 1) return {cls: 'warn', text: 'Used up until ' + U.date(c.end)};
  if (p.out && M.gap(p.out, c.end) > 1) return {cls: 'warn', text: p.out === U.today() ? 'May run out today' : 'Runs out around ' + U.date(p.out)};
  const q = M.daily(M.list(U.D()), p.ac, p.left, c, U.today());
  return {cls: 'mut', text: c.left === 1 ? 'Lasts until payday' : down(q.v) + ' a day ' + (q.over ? 'from tomorrow' : 'until ' + (c.real ? 'payday' : U.date(M.addD(c.end, -1))))};
}
/* How long an account lasts, on the same line of days as the road above it: solid from today to the day it runs out, dots for the days it misses. */
function span(p, c) {
  const at = c.day / c.days, end = p.left <= 0 ? at : Math.min(1, (c.day + Math.min(p.lasts, c.left)) / c.days);
  return h('span.ho-span', {vars: {'--a': at, '--z': p.out && M.gap(p.out, c.end) <= 1 ? 1 : end}}, h('i.g'), h('i.r'), h('i.m'), h('i.n'));
}
function accounts(D, T) {
  const c = T.c, hue = p => p.loose ? 'h0' : U.hueAc(p.ac);
  const runs = T.run.map(p => { const w = lasts(p, c); return h('button.ho-pot.' + hue(p), {type: 'button', onclick: () => p.loose ? U.account(p.ac) : U.pot(p.id)}, U.tile(iconFor(p), hue(p)), h('span.rt', h('b', {text: p.name}), h('small.' + w.cls, {text: w.text})), U.amt(p.left, {places: 2, cls: p.left < 0 ? 'bad' : ''}), p.loose && p.rate < 1 ? null : span(p, c)); });
  const minis = T.pots.filter(p => p.carry && !T.run.includes(p)).map(p => h('button.ho-mini.' + hue(p), {type: 'button', onclick: () => U.pot(p.id)}, h('span.ho-r', U.tile(iconFor(p), hue(p)), U.amt(p.left, {places: p.left % 1 ? 2 : 0, cls: p.left < 0 ? 'bad' : ''})), h('b', {text: p.name}), h('small', {text: p.left < 0 ? 'Below zero' : p.monthly ? '+' + U.cash(p.monthly) + ' each payday' : 'Builds up'})));
  return runs.length + minis.length ? h('div.ho-pots', {role: 'group', 'aria-label': 'Spending accounts'}, runs, minis) : null;
}

/* ---------- what needs him now ---------- */
function todo(D, t, T) {
  const out = [], old = M.fresh(D, t), now = Date.now();
  /* The bank's own day is the true one, so the entry that stays takes it over. */
  M.twice(D, t).slice(0, 2).forEach(({x, y}) => { const one = () => { const real = !y.bill && !y.pay, a = S.put([Object.assign({}, x, {id: x.id}, real ? {d: y.d, t: y.t, a: y.a} : {})]), b = S.del([y.id]); U.toast((x.w || 'It') + ' counts once now. ' + M.an(S.D, x.ac) + ' has ' + U.cash(M.bal(S.D, x.ac)) + '.', {undo: () => { b.undo(); a.undo(); }}); }, both = () => U.toast('Both stay', {undo: S.put([Object.assign({}, y, {id: y.id, own: 1})]).undo});
    out.push(h('section.card.ho-do', h('div', h('h2', {text: 'Written down twice?'}), h('p.say', {text: (x.w || 'Entry') + ', ' + U.cash(x.a) + (x.d === y.d ? ', is there twice on ' + U.date(x.d) : ', on ' + U.date(x.d < y.d ? x.d : y.d) + ' and on ' + U.date(x.d < y.d ? y.d : x.d)) + '.'})), h('div.ho-two', U.btn('main', 'It was one', one), U.btn('', 'Both are right', both)))); });
  const miss = U.bills.missedCard && U.bills.missedCard(); if (miss) out.push(miss);
  if (old.days >= 2 && Object.keys(D.items).length) out.push(h('section.card.ho-do', h('div', h('h2', {text: old.days === 2 ? 'Anything since Saturday?'.replace('Saturday', U.week(old.entry)) : 'Catch up in a minute'}), h('p.say', {text: old.days === 2 ? 'Nothing is written down for yesterday or today.' : 'Nothing is written down since ' + U.date(old.entry) + '. Type it, or paste it from your bank.'})), h('div.ho-two', U.btn('main', 'Catch up', () => U.catchUp()), U.btn('', 'Just fix balances', () => U.check()))));
  (D.settings.waits || []).filter(w => w && w.at + (w.hours || 72) * 36e5 <= now).slice(0, 2).forEach(w => out.push(h('section.card.ho-do', h('div', h('h2', {text: 'Still want it?'}), h('p.say', {text: (w.w || 'That purchase') + ', ' + U.cash(w.a) + '. You waited ' + U.n(Math.round((now - w.at) / 864e5), 'day') + '.'})), h('div.ho-two', U.btn('', 'Buy it', () => U.add({w: w.w, a: w.a, c: w.c, ac: w.ac, wait: w.id})), U.btn('', 'Let it go', () => { const r = S.set(q => { q.waits = (q.waits || []).filter(x => x.id !== w.id); }); U.toast(U.cash(w.a) + ' stays in ' + (M.an(D, w.ac) || 'your account') + '.', {undo: r.undo}); })))));
  return out;
}

/* ---------- a credit card you can almost pick up ---------- */
function plastic(D, a) {
  const owed = M.bal(D, a.id), lim = +a.lim || 0, free = lim - owed, body = h('div.ho-card', h('i.sheen'), h('span.nm', {text: a.name}), s('svg.emv', {viewBox: '0 0 44 34', 'aria-hidden': 'true'}, s('rect', {x: 1, y: 1, width: 42, height: 32, rx: 7}), s('path', {d: 'M1 12h13v10H1M43 12H30v10h13M14 12c0-5 2-7 8-7s8 2 8 7v10c0 5-2 7-8 7s-8-2-8-7z'})), h('span.ow', h('small', {text: owed > 0 ? 'You owe' : owed < 0 ? 'Paid ahead' : 'Paid off'}), U.amt(Math.abs(owed), {places: 2, cls: 'big'})));
  const el = h('button.card.ho-cc', {type: 'button', onclick: () => U.account(a.id), 'aria-label': a.name + (owed > 0 ? ', you owe ' + U.cash(owed) : owed < 0 ? ', paid ahead by ' + U.cash(-owed) : ', paid off') + (lim ? ', ' + U.cash(free) + ' of the limit free' : '')}, h('div.ho-slot', body), h('span.ho-lip', lim ? [U.bar(owed / lim, owed > lim * .8 ? 'ho-hot' : 'h5'), h('small', {text: free >= 0 ? U.cash(free) + ' of ' + U.cash(lim) + ' free' : U.cash(-free) + ' over the limit'})] : h('small', {text: 'Tap to see it or to pay it'})));
  const turn = (x, y) => { body.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg'); body.style.setProperty('--rx', (y * -7).toFixed(2) + 'deg'); body.style.setProperty('--sx', (50 + x * 60).toFixed(1) + '%'); };
  if (!U.calm()) { el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); turn((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); }); ['pointerleave', 'pointerup', 'pointercancel'].forEach(n => el.addEventListener(n, () => turn(0, 0))); card3d = el; tiltCard = turn; }
  return el;
}
let card3d = null, tiltCard = null;                                   // the card leans a little as the page scrolls past it
const lean = () => { if (!card3d || !card3d.isConnected) return; const r = card3d.getBoundingClientRect(), k = (r.top + r.height / 2) / innerHeight; if (k > -.2 && k < 1.2) tiltCard((k - .5) * .8, (k - .5) * 1.4); };

/* ---------- how the number adds up, as a till receipt ---------- */
function receipt() {
  U.open(() => { const D = U.D(), t = U.today(), T = M.trail(D, t), c = T.c, n = c.left, L = (a, b, cls) => h('p.rl' + (cls ? '.' + cls : ''), h('span', {text: a}), h('i'), h('span.amt', {text: b})), usual = M.r2(T.rate);
    const teeth = [...Array(53).keys()].map(i => (100 - i * 100 / 52).toFixed(2) + '% ' + (i % 2 ? '100%' : 'calc(100% - 8px)')).join(',');          // a torn edge
    const paper = h('div.ho-paper', {style: 'clip-path:polygon(0 0,100% 0,' + teeth + ')'}, h('p.rt', {text: 'MONEY TRAIL'}), h('p.rs', {text: M.dt(t).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'})}), h('hr'), T.run.map(p => L(p.name, U.cash(p.left, 2))), h('hr'), L('To spend', U.cash(T.free, 2), 'rb'),
      T.run[0] && T.run[0].loose ? null : [h('hr'), T.spentToday ? L('Spent today', '+ ' + U.cash(T.spentToday, 2)) : null, L(c.real ? 'Days until payday' : 'Days left', '\u00f7 ' + n), L('A day', U.cash(T.share, 2), 'rb'), T.spentToday ? L('Left for today', U.cash(T.leftToday, 2)) : null], h('hr'),
      usual ? L('You usually spend a day', U.cash(usual, 2)) : null, usual ? L('Left on ' + U.date(c.end) + ' at that pace', '~ ' + U.cash(Math.round(T.end / 10) * 10, 0)) : null,
      T.pots.some(p => p.carry) ? [h('hr'), h('p.rn', {text: 'Not counted, because it builds up:'}), T.pots.filter(p => p.carry).map(p => L(p.name, U.cash(p.left, 2)))] : null, h('p.rn.rc', {text: 'Thank you, drive safe.'}));
    return {title: 'How it adds up', body: [h('div.ho-till', paper), h('p.say', {text: 'One big purchase does not change what you \u201cusually spend\u201d. Moves between your own accounts are never counted as spending.'})], foot: [U.btn('', 'A balance looks wrong', () => U.check(), 'edit')]}; });
}

/* ---------- one spending account ---------- */
/* Its road through the pay period: solid is what happened, dots are a guess, the thin line is an even pace. */
function course(D, t, T, p) {
  const c = T.c, W = 340, H = 120, past = M.series(D, [p.ac], c.start, t).map(q => q.v), base = p.pace ? p.pace.base : Math.max(...past, p.plan, 1), top = Math.max(base, ...past, 1), X = i => +(2 + (W - 4) * i / c.days).toFixed(1), Y = v => +(8 + (H - 10) * (1 - Math.max(0, Math.min(top, v)) / top)).toFixed(1);
  let d = 'M' + X(0) + ',' + Y(past[0]); for (let i = 1; i < past.length; i++) d += 'H' + X(i) + 'V' + Y(past[i]); const x1 = X(c.day), y1 = Y(p.left), go = Math.min(p.lasts, c.left), id = 'cg' + p.i;
  return h('figure.ho-course.' + U.hueAc(p.ac), {role: 'img', 'aria-label': p.name + ' this pay period: ' + U.cash(past[0]) + ' at the start, ' + U.cash(p.left) + ' now.'}, s('svg', {viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none'}, s('defs', s('linearGradient', {id, x1: 0, y1: 0, x2: 0, y2: 1}, s('stop', {offset: 0, style: 'stop-color:var(--c);stop-opacity:.42'}), s('stop', {offset: 1, style: 'stop-color:var(--c);stop-opacity:.03'}))),
    p.pace ? s('path.ev', {d: `M${X(0)},${Y(base)}L${X(c.days)},${Y(0)}`}) : null, s('path', {d: d + `V${H}H${X(0)}Z`, style: `fill:url(#${id})`}), s('path.ln', {d}), p.carry || p.left <= 0 || !p.rate ? null : s('path.gs', {d: `M${x1},${y1}L${X(c.day + go)},${Y(p.left - p.rate * go)}`})),
    h('i.dot', {vars: {'--x': x1 / W, '--y': y1 / H}}), h('figcaption', h('span', {text: x1 / W < .2 ? '' : U.date(c.start)}), h('span', {text: 'Today', vars: {'--x': Math.max(.05, Math.min(.95, x1 / W))}}), h('span', {text: x1 / W > .8 ? '' : U.date(c.end)})));
}
U.pot = function (id) {
  U.open(() => { const D = U.D(), t = U.today(), T = M.trail(D, t), c = T.c, p = T.pots.find(x => x.id === id); if (!p) return {title: 'Account', body: [h('p.say', {text: 'This account is gone.'})]};
    const w = lasts(p, c), even = M.daily(M.list(D), p.ac, p.left, c, t), hue = U.hueAc(p.ac), l = M.list(D).filter(x => x.ac === p.ac && x.d >= c.start && x.d <= t && M.spent(x)), sum = M.r2(l.reduce((n, x) => n + x.a, 0)), pace = p.pace, wait = (D.settings.waits || []).filter(q => q.ac === p.ac);
    const say = p.carry ? (p.monthly ? U.cash(p.monthly) + ' is added every payday. What you do not use stays here.' : 'What you do not use stays here.') : p.left < 1 ? w.text + '.' : p.out && M.gap(p.out, c.end) > 1 ? w.text + ', ' + U.n(M.gap(p.out, c.end), 'day') + ' short. ' + (p.perDay >= 1 ? down(p.perDay) + ' a day gets it to payday.' : '') : down(even.v) + ' a day ' + (even.over ? 'from tomorrow' : 'until ' + until(c)) + '. You usually spend ' + U.cash(p.rate, 0) + '.';
    return {title: p.name, body: [
      h('div.ho-open.' + hue, U.amt(p.left, {big: true, cls: 'big' + (p.left < 0 ? '.bad' : '')}), h('p.say', {text: say}), pace ? h('p.ho-pace.' + (pace.state === 'behind' ? 'warn' : 'good'), U.icon(pace.state === 'behind' ? 'down' : 'check'), pace.state === 'on' ? 'Right on an even pace' : U.cash(Math.abs(pace.diff), 0) + (pace.state === 'ahead' ? ' more than an even pace would leave' : ' less than an even pace would leave')) : null),
      course(D, t, T, p), p.rule ? h('p.ho-rule.' + hue, {text: p.rule}) : null, wait.length ? U.card('Waiting', null, wait.map(q => U.row({flat: true, a: q.w || 'Something', b: 'You can decide ' + new Date(q.at + (q.hours || 72) * 36e5).toLocaleDateString('en-US', {weekday: 'long', month: 'short', day: 'numeric'}), v: U.cash(q.a)}))) : null,
      h('div.ho-list', h('div.ch', h('h2', {text: l.length ? 'Since ' + U.date(c.start) : 'Nothing written down since ' + U.date(c.start)}), l.length ? h('span.amt.mut', {text: U.cash(sum)}) : null), l.slice(0, 6).map(x => U.entry(x, {date: true})), U.link(l.length > 6 ? 'See all ' + l.length : 'See everything from here', () => { U.close(); U.go('activity', {ac: p.ac, label: p.name}); })),
      h('div.ho-more', U.row({flat: true, a: 'Balance looks wrong', b: 'Type what your bank says', tap: () => U.account(p.ac), end: U.icon('chev')}), U.row({flat: true, a: 'Plan and rule', b: p.monthly ? U.cash(p.monthly) + ' each payday' : 'No amount set', tap: () => U.potPlan && U.potPlan(p.id), end: U.icon('chev')}))],
      foot: [h('div.pair', U.btn('', 'Move money', () => U.move({to: p.ac}), 'move'), U.btn('main', 'Add here', () => U.add({ac: p.ac, c: p.cats[0]}), 'plus'))]}; });
};

/* ---------- the page ---------- */
U.screens.home = {
  render(main, {enter, D, t}) {
    const T = M.trail(D, t), c = T.c; T.due = M.due(D, t, M.addD(c.end, -1)); T.bills = T.due.map(x => ({i: M.gap(c.start, x.d)})); road.T = T; if (!T.past.length) T.past = [T.free];
    const top = hero(D, t, T, enter), need = todo(D, t, T), latest = M.list(D).filter(x => x.d <= t).slice(0, 5), cards = D.settings.accounts.filter(a => a.type === 'credit'), bills = U.bills.card(), goals = U.goals.card(); card3d = null;
    const list = h('section.card', h('div.ch', h('h2', {text: 'Latest'}), latest.length ? U.link('See all', () => U.go('activity')) : null), latest.length ? latest.map(x => U.entry(x, {date: true, short: true})) : [h('p.say', {text: 'Nothing here yet. Tap the plus and add the last thing you bought.'})]);
    const left = [accounts(D, T), need, bills], right = [goals, cards.map(a => plastic(D, a)), list];
    main.replaceChildren(h('div.ho' + (enter ? '.enter' : ''), top.el, h('div.ho-body', h('div.stack', left), h('div.stack', right)), h('p.foot', {text: 'Planning only. No money is ever moved from here.'})));
    road.box = top.box; if (eye) { eye.disconnect(); eye.observe(top.box); } if (road.t) start(); else requestAnimationFrame(() => setTimeout(start, 0)); U.lid(300, U.amt(T.free, {places: 2}), h('small', {text: c.left === 1 ? 'until tomorrow' : 'for ' + U.n(c.left, 'day')}));
  },
  scroll: lean, state() { const g = doc.querySelector('.ho-gear'); if (g) g.setAttribute('aria-label', gearSay()); },
  leave() { if (road.t) road.t.pause(); }
};
setInterval(() => { if (road.t && road.seen && doc.visibilityState === 'visible' && U.view === 'home') road.t.light(mood()); }, 6e5);   // the light follows the clock
})(window);
/* version 20261229b */
