/* Money Trail: Activity. Everything he wrote down: a search that answers with a total, the last 14 days, and the list by day. */
(function (root) {
'use strict';
const M = root.MT, S = root.MTStore, U = root.MTUI, h = U.h, doc = document;
const STEP = 60, SPAN = 14;                                 // rows drawn at a time, days in the picture
const EASE = 'cubic-bezier(.22,.8,.24,1)';
const DID = {out: 'spent', in: 'came in', move: 'moved'}, FLOW = {in: 'Came in', move: 'Moved'};
const kind = x => x.x ? 'move' : x.f === 'in' ? 'in' : 'out';
const topOf = e => e.getBoundingClientRect().top;

/* What he is looking at: the typed text, one chip, and a lens (a filter from another page, or a day tapped in the picture: own).
   It stays while the app is open, so a look at another page does not lose his search. */
const ALL = {q: '', pick: '', lens: null}, ask = Object.assign({}, ALL);
const plain = () => !ask.q.trim() && !ask.pick && !ask.lens;

/* ---------- names for days and pay periods ---------- */
const year = (d, t) => d.slice(0, 4) === t.slice(0, 4) || M.gap(d, t) < 200 ? '' : ', ' + d.slice(0, 4);
const dateOf = (d, t) => U.date(d) + year(d, t);
function dayName(d, t) {
  const g = M.gap(d, t);
  return g === 0 ? 'Today' : g === 1 ? 'Yesterday' : g === -1 ? 'Tomorrow' : U.week(d) + ', ' + dateOf(d, t);
}
/* Without a payday the periods are calendar months, so the name of the month is enough. */
function lapName(l, t) {
  if (l.now) return 'Since ' + U.date(l.start);
  return (l.pay ? U.date(l.start) + ' to ' + U.date(l.last) : U.long(l.start).split(' ')[0]) + year(l.last, t);
}

/* ---------- search ---------- */
/* M.find writes out the date of every entry again for every letter, which takes over 100 ms with three years of entries. So M.find
   does the filters, and the typed words follow its rules here, against a text that is made once for each entry. */
const MONTHS = Array.from({length: 12}, (_, i) => U.long(M.inMonth(2026, i, 1)).split(' ')[0].toLowerCase());
const WEEK = Array.from({length: 7}, (_, i) => U.week(M.addD('2026-03-01', i)).toLowerCase());        // that day was a Sunday
const bare = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'");      // 'cafe' finds 'Café'
let texts = new WeakMap(), textsFor = null;
function textOf(x) {
  let s = texts.get(x);
  if (s == null) {
    const what = x.x ? 'moved transfer' : x.f === 'in' ? 'income came in' : M.CATS[x.c] || '';
    const day = WEEK[M.dt(x.d).getDay()] + ', ' + MONTHS[x.d.slice(5, 7) - 1] + ' ' + +x.d.slice(8);
    texts.set(x, s = bare([x.w || '', what, M.an(S.D, x.ac), M.an(S.D, x.o), day].join(' ')));
  }
  return s;
}
const monthNo = w => w.length > 2 ? MONTHS.findIndex(m => m.startsWith(w)) + 1 : 0;

/* One typed word as a test: '>50', '$20', '7.68', '2025', 'today', or letters to look for. */
function test(w, t) {
  if (w === 'today' || w === 'yesterday') { const d = w === 'today' ? t : M.addD(t, -1); return x => x.d === d; }
  const m = /^([<>])=?\$?(\d+(?:\.\d+)?)$/.exec(w);
  if (m) return m[1] === '>' ? x => x.a >= +m[2] : x => x.a <= +m[2];
  const n = w.replace(/^\$/, ''), amount = /^\d+(\.\d{0,2})?$/.test(n), whole = !n.includes('.'), yr = /^20\d\d$/.test(w);
  return x => textOf(x).includes(w) || amount && (whole ? String(Math.trunc(x.a)) === n : x.a.toFixed(2).startsWith(n)) || yr && x.d.startsWith(w);
}
/* Everyday words become signs: 'over 50', 'under $20', '1,200'. And 'dec 5' is that day, not every entry in December with a 5 in it. */
function read(text, t) {
  const words = bare(text).replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\b(over|above|more than|under|below|less than) \$?(?=\d)/g, (_, w) => /^[oam]/.test(w) ? '>' : '<')
    .replace(/([<>]=?) +(?=\$?\d)/g, '$1').replace(/[<>]=?\$?$/, '').split(/\s+/).filter(Boolean);
  const tests = [];
  for (let i = 0; i < words.length; i++) {
    const a = words[i], b = words[i + 1] || '', m = monthNo(a) || monthNo(b), day = /^(\d{1,2})(?:st|nd|rd|th)?$/.exec(monthNo(a) ? b : a);
    if (m && day) { i++; tests.push(x => +x.d.slice(5, 7) === m && (x.d.slice(8).startsWith(day[1]) || String(+x.d.slice(8)).startsWith(day[1]))); }
    else tests.push(test(a, t));
  }
  return {words, tests};
}
function find(D, t, a) {
  if (textsFor !== D.su) { texts = new WeakMap(); textsFor = D.su; }                                   // account names may have changed
  const l = a.lens || {}, flow = a.pick in FLOW, {tests} = read(a.q, t);
  const list = M.find(D, {cats: l.cats, from: l.from, to: l.to, ac: flow ? l.ac : a.pick || l.ac, kind: flow ? a.pick : l.kind});
  return tests.length ? list.filter(x => tests.every(f => f(x))) : list;
}
/* The typed words as one pattern, for marking them in the rows. Single letters would only make the rows restless. */
function pattern(q, t) {
  const words = read(q, t).words.filter(w => w.length > 1 && !/^[<>]/.test(w));
  return words.length ? new RegExp(words.map(w => w.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')).join('|'), 'g') : null;
}
/* Spending comes first. Only when nothing was spent does the answer turn to what came in, or moved.
   'Usually' follows the rule of M.place, so this page and the page of one entry say the same. */
function answerTo(list) {
  const k = ['out', 'in', 'move'].find(q => list.some(x => kind(x) === q)) || 'out', its = list.filter(x => kind(x) === k);
  const last = its.slice(0, 9).map(x => x.a).sort((a, b) => a - b);
  return {k, n: its.length, sum: M.r2(its.reduce((s, x) => s + x.a, 0)), usual: k === 'out' && its.length > 2 ? last[last.length >> 1] : 0};
}
/* Days and pay periods in one pass. Their sums follow the answer: spent, came in, or moved. */
function group(D, t, list, k) {
  const pay = M.cycle(D, t).real, laps = M.laps(D, t, 600), out = [];
  laps.forEach(l => Object.assign(l, {pay, sum: 0, fixed: 0, by: {}}));
  let day = null, i = 0;
  list.forEach(x => {
    if (!day || day.d !== x.d) {
      while (i < laps.length - 1 && x.d < laps[i].start) i++;
      out.push(day = {d: x.d, lap: laps[i], sum: 0, items: []});
    }
    day.items.push(x);
    if (kind(x) !== k) return;
    const l = day.lap; day.sum += x.a; l.sum += x.a; l.by[x.ac] = (l.by[x.ac] || 0) + x.a;
    if (M.FIXED[x.c]) l.fixed += x.a;
  });
  return out;
}

/* ---------- the page ---------- */
const el = {};
let seen = null, stale = true;                              // the last U.want that was read; chips, picture and bills need drawing again
let days = [], at = 0, shown = 0, tight = false;            // all days of the list, how many are drawn, how many rows that is, rows without day headings
let answer = null, marks = null, stuck;                     // the answer, the typed letters as a pattern, the day whose heading stands at the top

function build() {
  el.lid = doc.querySelector('.lid');
  el.field = h('input.in.ac-field', {type: 'search', placeholder: 'Place, amount, day or month', 'aria-label': 'Search everything you wrote down', enterkeyhint: 'search',
    autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', oninput: () => change({q: el.field.value}, true), onkeydown: keyInField});
  el.clear = h('button.ac-clear', {type: 'button', 'aria-label': 'Clear the search', onclick: () => { change({q: ''}); el.field.focus(); }}, U.icon('close'));
  el.answer = h('p.ac-answer', {role: 'status', 'aria-atomic': 'true'});
  el.chips = h('div.chips.ac-chips', {role: 'group', 'aria-label': 'Show'});
  el.picture = h('div.ac-picture'); el.bills = h('div.ac-bills'); el.card = h('section.card.ac-card', el.picture, el.bills);
  el.list = h('div.ac-list', {onkeydown: keyInList}); el.end = h('p.foot.ac-end');
  el.page = h('div.page.ac-page', U.title('Activity'),
    h('div.ac-side', h('div.ac-find', U.icon('search'), el.field, h('kbd.ac-key', {'aria-hidden': 'true', text: '/'}), el.clear), el.answer, el.chips, el.card),
    h('div.ac-main', el.list, el.end));
  el.near = new IntersectionObserver(e => { if (e[e.length - 1].isIntersecting && at < days.length) more(STEP); }, {rootMargin: '2000px 0px'});
  el.list.addEventListener('touchmove', () => { if (doc.activeElement === el.field) el.field.blur(); }, {passive: true});       // scrolling puts the keyboard away
  swipes(el.list); doc.addEventListener('keydown', slash);
}

/* He asked for something else. */
function change(o, typing) {
  Object.assign(ask, o); if (el.field.value !== ask.q) el.field.value = ask.q;
  shown = 0; el.page.classList.remove('enter'); show(S.D, U.today());
  if (!typing && !U.calm()) el.list.animate([{opacity: 0, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}], {duration: 240, easing: EASE});
  if (topOf(el.list) < 0) scrollTo(0, 0);
}
function show(D, t) {
  const far = shown ? days[at - 1].d : '', rows = Math.max(STEP, shown), list = find(D, t, ask), none = !Object.keys(D.items).length;
  answer = answerTo(list); days = group(D, t, list, answer.k); marks = pattern(ask.q, t);
  /* Mostly one match a day: then the date moves into the row, and three times as many fit. This is decided for each question, so that deleting an entry never changes it. */
  if (!shown) tight = !plain() && list.length < days.length * 1.6;
  if (stale) { drawChips(D, t); drawPicture(D, t); drawBills(D, t); stale = false; }
  const own = !ask.q.trim() && !ask.pick && ask.lens && ask.lens.own;                                  // the picture stays for a day picked in it, so he can go on to the next
  el.picture.hidden = !(plain() || own) || !el.picture.firstChild; el.bills.hidden = !plain() || !el.bills.firstChild; el.card.hidden = el.picture.hidden && el.bills.hidden;
  el.page.classList.toggle('ac-new', none); el.clear.hidden = !ask.q;
  drawAnswer(D, t, list); pressChips(); nameDay(); unslip();
  at = shown = 0; stuck = undefined; el.list.replaceChildren(); el.end.textContent = '';
  if (list.length) more(rows, far); else el.list.append(none ? first() : nothing(D, t));
  scroll();
}
function drawAnswer(D, t, list) {
  const a = answer, old = list[list.length - 1], times = a.n === 1 ? 'once' : a.n === 2 ? 'twice' : U.n(a.n, 'time'); let say = [];
  if (!old) say = [h('span.sr', {text: 'Nothing found'})];                                             // the list says it in full
  else if (plain()) say = [U.n(list.length, 'entry', 'entries') + ' since ' + dateOf(old.d, t)];
  else say = [h('b', U.amt(a.sum, {big: true, cls: 'big'}), ' ' + DID[a.k]), ' ', h('span', h('span', {text: times}), a.usual ? [' ', h('span', 'usually ', U.amt(a.usual, {places: 2}))] : null)];
  el.answer.replaceChildren(...say);
}

/* ---------- chips ---------- */
/* The accounts he spends from in his own order, then the one that pays the bills. Without a plan, every account but savings. */
function chipIds(D, t) {
  const A = D.settings.accounts, pots = M.pots(D, t).map(p => p.ac).filter(id => M.acct(D, id));
  return A.length > 1 ? [...new Set(pots.length ? [...pots, A[0].id] : A.filter(a => a.type !== 'save').map(a => a.id))] : [];
}
function chip(text, o) {
  return h('button.chip' + (o.hue ? '.' + o.hue : ''), {type: 'button', 'data-k': o.key, 'data-x': o.extra, 'aria-label': o.say, onclick: o.tap || (() => choose(o.key))},
    o.icon ? U.icon(o.icon) : o.dot ? h('i.ac-dot') : null, h('span', {text}), o.cross ? U.icon('close') : null);
}
/* The chips stay the same elements while he types and taps, so the row keeps its place and a press fades in. */
function drawChips(D, t) {
  const ids = chipIds(D, t), items = Object.values(D.items), flows = Object.keys(FLOW).filter(k => items.some(x => kind(x) === k));
  const now = JSON.stringify([ids.map(id => [M.an(D, id), U.hueAc(id)]), flows]); if (el.chips.dataset.now === now) return; el.chips.dataset.now = now;
  el.chips.replaceChildren(chip('All', {key: '', hue: 'ac-all'}), ...ids.map(id => chip(M.an(D, id), {key: id, hue: U.hueAc(id), dot: true})),
    ...flows.map(k => chip(FLOW[k], {key: k, icon: k === 'in' ? 'income' : 'move', hue: k === 'in' ? 'ac-came' : 'h5'})));
}
/* Which one is pressed, and the chips that come and go: the lens, and 'this much and up' for a typed amount. */
function pressChips() {
  const l = ask.lens, n = /^\s*\$?(\d+(?:\.\d+)?)\s*$/.exec(ask.q), extra = [];
  if (l) extra.push(chip(l.label, {extra: 'lens', hue: l.hue, dot: !!l.hue, cross: true, say: l.label + '. Take this filter off', tap: () => { change({lens: null}); el.chips.firstChild.focus({preventScroll: true}); }}));
  if (n) extra.push(chip('$' + n[1] + ' and up', {extra: 'more', tap: () => change({q: '>' + n[1]})}), chip('$' + n[1] + ' and under', {extra: 'less', tap: () => change({q: '<' + n[1]})}));
  el.chips.querySelectorAll('[data-x]').forEach(c => c.remove()); el.chips.prepend(...extra); if (extra.length) el.chips.scrollLeft = 0;
  for (const c of el.chips.children) { const k = c.dataset.k; if (k != null) c.setAttribute('aria-pressed', k ? ask.pick === k : !ask.pick && !l); else if (c.dataset.x === 'lens') c.setAttribute('aria-pressed', true); }
}
/* A chip and a lens work together, unless both name an account or a direction: then the newer one counts. */
function choose(key) {
  const l = ask.lens, clash = l && key && (key in FLOW ? l.kind || l.cats : l.ac);
  change({pick: key === ask.pick ? '' : key, lens: !key || clash ? null : l}); bringIn();
}
/* A chip that is half out of sight comes in. */
function bringIn() {
  const c = el.chips, b = c.querySelector('[aria-pressed=true]'), r = b.getBoundingClientRect(), box = c.getBoundingClientRect();
  if (r.left < box.left + 12 || r.right > box.right - 12) c.scrollTo({left: c.scrollLeft + r.left - box.left - (box.width - r.width) / 2, behavior: U.calm() ? 'auto' : 'smooth'});
}

/* ---------- the last 14 days ---------- */
let bars = [], over = -1;                                   // the days in the picture, and the one under his finger or the mouse
/* Rent and bills are left out: one rent day would press all the other bars flat. */
function drawPicture(D, t) {
  const from = M.addD(t, 1 - SPAN), sum = M.sum(D, from, t, {everyday: true}), f = M.fresh(D, t);
  bars = []; el.picture.replaceChildren();
  if (sum.out) {
    const by = {}; sum.items.forEach(x => { const o = by[x.d] || (by[x.d] = {}); o[x.ac] = (o[x.ac] || 0) + x.a; });
    bars = Array.from({length: SPAN}, (_, i) => { const d = M.addD(from, i), o = by[d] || {}; return {d, v: sum.day[d] || 0, ac: Object.keys(o).sort((a, b) => o[b] - o[a])[0], name: dayName(d, t)}; });
    /* The average covers the days he was writing things down, so a week without entries does not make him look thrifty. */
    const all = M.list(D), first = all[all.length - 1].d, n = M.gap(first > from ? first : from, f.entry) + 1, avg = n > 2 ? M.r2(sum.out / n) : 0;
    const most = bars.reduce((a, b) => b.v > a.v ? b : a);
    el.head = h('div.ch', h('h2'), h('span.amt'));
    el.plot = h('div.ac-days', {role: 'slider', tabindex: 0, 'aria-valuemin': 0, 'aria-valuemax': SPAN - 1, onkeydown: keyInPicture,
      'aria-label': `Spent each day for ${SPAN} days.${avg ? ` ${U.cash(avg, 0)} a day on average.` : ''} Most on ${most.name}, ${U.cash(most.v)}. Left and right pick a day.`},
      bars.map((b, i) => h('span.ac-col' + (i === SPAN - 1 ? '.ac-today' : ''), h('i' + (b.v ? '.ac-bar.' + U.hueAc(b.ac) : '.ac-zero'), {vars: {'--v': b.v / most.v, '--i': i}}), h('span', {text: U.week(b.d)[0]}))),
      avg ? h('i.ac-line', {vars: {'--v': avg / most.v}}) : null);
    touchPicture(el.plot);
    el.picture.append(el.head, h('div.ac-plot', el.plot, avg ? h('span.ac-avg', {vars: {'--v': avg / most.v}}, U.amt(avg, {places: 0}), 'a day') : null));
    if (sum.fixed) el.picture.append(h('p.say', {text: 'Rent and bills are left out here.'}));
  }
  if (f.days > 2) el.picture.append(h('p.say.ac-gap', 'Nothing written down since ' + dayName(f.entry, t) + '.', U.link('Catch up', () => U.catchUp())));
}
const picked = () => ask.lens && ask.lens.own ? bars.findIndex(b => b.d === ask.lens.from) : -1;
function pickDay(i) { const b = bars[i]; change({lens: i === picked() ? null : {from: b.d, to: b.d, label: b.name, own: true}}); }
/* While he slides along the bars, the heading names the day. The day he picked stays lit. */
function nameDay() {
  if (!bars.length) return;
  const i = over >= 0 ? over : picked(), b = bars[i], o = bars[over];
  el.head.firstChild.textContent = o ? o.name : `Last ${SPAN} days`; el.head.lastChild.textContent = o ? U.hide(U.cash(o.v, 2)) : ''; el.head.classList.toggle('ac-named', !!o);
  el.plot.classList.toggle('ac-dim', !!b); el.plot.querySelectorAll('.ac-col').forEach((c, q) => c.classList.toggle('ac-on', q === i));
  el.plot.setAttribute('aria-valuenow', i < 0 ? SPAN - 1 : i); el.plot.setAttribute('aria-valuetext', b ? b.name + ', ' + U.hide(U.cash(b.v)) + (b.ac ? ', mostly ' + M.an(S.D, b.ac) : '') : 'No day picked');
}
function keyInPicture(e) {
  const now = picked(), step = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1}[e.key];
  if (step) { e.preventDefault(); const i = now < 0 ? SPAN - 1 : Math.max(0, Math.min(SPAN - 1, now + step)); if (i !== now) pickDay(i); }
  else if (e.key === 'Escape' && now >= 0) { e.preventDefault(); pickDay(now); }
}
/* One wide surface instead of 14 thin buttons: put a finger anywhere, slide to the right day, let go. Moving up or down still scrolls the page. */
function touchPicture(plot) {
  const to = i => { if (i !== over) { over = i; nameDay(); } };
  const day = e => { const a = plot.firstChild.getBoundingClientRect().left, z = plot.children[SPAN - 1].getBoundingClientRect().right; return Math.max(0, Math.min(SPAN - 1, Math.floor((e.clientX - a) / (z - a) * SPAN))); };
  plot.addEventListener('pointerdown', e => { if (e.isPrimary && !e.button) { if (e.pointerType !== 'mouse') plot.setPointerCapture(e.pointerId); to(day(e)); } });
  plot.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) to(day(e)); });
  plot.addEventListener('pointerup', e => { if (over < 0 || e.button) return; const i = over; if (e.pointerType !== 'mouse') over = -1; pickDay(i); });
  plot.addEventListener('pointerleave', () => to(-1)); plot.addEventListener('pointercancel', () => to(-1));
}

/* ---------- bills still to come, folded into one row ---------- */
function drawBills(D, t) {
  const l = M.billCheck(D, t).list, next = l[0]; el.bills.replaceChildren(); if (!next) return;
  el.bills.append(U.row({tap: () => U.bills.open(), icon: 'bills', hue: 'h4', a: U.n(l.length, 'bill') + (M.cycle(D, t).real ? ' before payday' : ' left this month'),
    b: 'Next: ' + next.b.name + ', ' + U.in(next.d), v: U.cash(M.r2(l.reduce((s, w) => s + w.b.amt, 0)), 2), end: U.icon('chev', 'ac-chev')}));
}

/* ---------- the list ---------- */
/* One button for each entry, kept between redraws: focus stays where it was, and only entries that changed are made again. */
const rows = new Map();
function rowOf(x, t) {
  const key = [x.u, S.D.su, tight && t].join(); let r = rows.get(x.id);
  if (!r || r.key !== key) {
    const row = U.entry(x), cat = x.x || x.f === 'in' ? FLOW[kind(x)] : M.CATS[x.c] || 'Other', ac = x.x ? U.what(x) : M.an(S.D, x.ac);
    row.querySelector('small').replaceChildren(...[tight && h('span.ac-when', {text: U.day(x.d)}), h('span.ac-cat' + (x.x ? '.ac-moved' : ''), {text: cat}), ac && h('span', {text: ac})].filter(Boolean));
    if (r) { r.key = key; r.row.className = row.className; r.row.removeAttribute('style'); r.row.replaceChildren(...row.childNodes); } else rows.set(x.id, r = {key, row});
    if (Date.now() - x.u < 3000) { r.row.classList.add('ac-fresh'); setTimeout(() => r.row.classList.remove('ac-fresh'), 1800); }     // just added or changed: a tint that fades
  }
  if (marks || r.lit) { r.lit = !!marks; tint(r.row); }
  return r.row;
}
/* The letters he typed stand out in the rows, so he sees why each one was found. */
function tint(row) {
  row.querySelectorAll('b,small span,.amt').forEach(e => {
    const full = e.textContent, text = bare(full), out = []; let from = 0;
    if (marks && text.length === full.length) for (const m of text.matchAll(marks)) {                  // a few accents change the length, then the place would be wrong
      if (m.index > 2 && e.classList.contains('amt')) break;                                           // an amount is found by how it begins
      const to = m.index + m[0].length; out.push(full.slice(from, m.index), h('i.ac-hit', {text: full.slice(m.index, to)})); from = to;
    }
    if (out.length) e.replaceChildren(...out, full.slice(from)); else if (e.firstElementChild) e.textContent = full;
  });
}
const total = n => n ? U.amt(n, {places: 2}) : null;
/* A pay period: its name, its total, and a thin line that shows which accounts the money left from. */
function lapBox(l, t) {
  const by = Object.keys(l.by).sort((a, b) => l.by[b] - l.by[a]), split = answer.k === 'out' && by.length > 1;
  const box = h('section.ac-lap', {'data-d': 'lap ' + l.start}, h('h2', h('span', {text: lapName(l, t)}), total(l.sum)),
    split ? h('div.ac-split', {'aria-hidden': 'true'}, by.map(ac => h('i.' + U.hueAc(ac), {vars: {'--w': l.by[ac] / l.sum}}))) : null,
    plain() && l.fixed ? h('p.ac-fixed', U.amt(l.fixed, {places: 2}), ' went to rent and bills') : null, tight ? h('div.ac-rows') : null);
  box.lap = l; return box;
}
function dayBox(g, t) {
  return h('section.ac-day', {'data-d': g.d, vars: {'--n': g.items.length}}, h('h3', h('span', {text: dayName(g.d, t)}), total(g.sum)), h('div.ac-rows', g.items.map(x => rowOf(x, t))));
}
/* Draws whole days until n more rows are there, and at least down to the day 'far'. */
function more(n, far) {
  const t = U.today(), stop = shown + n; let box = el.list.lastElementChild;
  while (at < days.length && (shown < stop || far && days[at].d >= far)) {
    const g = days[at++]; if (!box || box.lap !== g.lap) el.list.append(box = lapBox(g.lap, t));
    if (tight) box.lastElementChild.append(...g.items.map(x => rowOf(x, t))); else box.append(dayBox(g, t));
    shown += g.items.length;
  }
  if (at === days.length) el.end.textContent = 'That is everything, back to ' + dateOf(days[at - 1].d, t) + '.';
  el.near.unobserve(el.end); el.near.observe(el.end);                                                  // asks again, for when the end is still near after this step
}

/* ---------- nothing to show ---------- */
const empty = (title, text, ...kids) => h('div.ac-empty', h('h2', {text: title}), text ? h('p', {text}) : null, h('div.ac-go', kids));
function first() {
  const ghost = ['eating', 'transport', 'groceries'].map((c, i) => h('div.ac-ghost', U.tile(c, 'h' + [1, 0, 0][i]), h('i'), h('i')));
  return h('div.ac-first', h('div.ac-rows', {'aria-hidden': 'true'}, ghost), empty('Nothing written down yet', 'Add what you buy and it shows up here, day by day.', U.btn('main', 'Add the first one', () => U.add(), 'plus')));
}
/* Says it kindly, then offers the next best thing: the same search everywhere, a name that looks like it, or everything. */
function nothing(D, t) {
  const q = ask.q.trim(), l = ask.lens, all = U.link('Show everything', () => change(ALL));
  if (!q && l && l.own) return empty('Nothing written down ' + (/,/.test(l.label) ? 'on ' + l.label : l.label.toLowerCase()), '', U.btn('slim', 'Add something', () => U.add({d: l.from})), all);
  if (!q) return empty(ask.pick in FLOW || !ask.pick ? 'Nothing here yet' : 'Nothing from ' + M.an(D, ask.pick) + ' yet', l ? l.label : '', U.btn('slim', 'Show everything', () => change(ALL)));
  const title = 'Nothing for \u201c' + q + '\u201d', n = ask.pick || l ? find(D, t, {q}).length : 0, like = n ? '' : closest(D, t, q);
  if (n) return empty(title, `Not with this filter, but there ${n === 1 ? 'is 1' : 'are ' + n} without it.`, U.btn('slim', n === 1 ? 'Show it' : 'Show them', () => change({pick: '', lens: null})), all);
  if (like) return empty(title, 'Did you mean ' + like + '?', U.btn('slim', 'Show ' + like, () => change({q: like})), all);
  return empty(title, 'Try a place, an amount like 20, a day like Dec 5, or >50 for the big ones.', U.btn('slim', 'Show everything', () => change(ALL)));
}
/* The name that is at most one or two letters away from what he typed, taken from entries that pass the other filters, so it always finds something. */
function closest(D, t, q) {
  q = bare(q); if (q.length < 3 || /\d/.test(q)) return '';
  const names = new Set(find(D, t, {q: '', pick: ask.pick, lens: ask.lens}).flatMap(x => [x.w, kind(x) === 'out' && M.CATS[x.c], M.an(D, x.ac)]).filter(Boolean));
  let best = '', low = q.length > 5 ? 3 : 2;
  names.forEach(n => [n, ...n.split(/\s+/)].forEach(w => { const d = apart(q, bare(w).slice(0, q.length + 1)); if (d < low) { low = d; best = n; } }));
  return best;
}
/* How many letters have to be added, dropped or swapped to turn one word into the other. */
function apart(a, b) {
  let row = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
  return row[b.length];
}

/* ---------- after a change he stays at the same entry, and what moved glides to its new place ---------- */
const boxesNow = () => { const all = [...el.list.querySelectorAll(tight ? '.ac-lap' : '.ac-lap,.ac-day')]; return all.filter(b => { const r = b.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }); };
function places() {
  const tops = new Map();
  boxesNow().forEach(b => { tops.set(b.dataset.d, topOf(b)); b.querySelectorAll(':scope>.ac-rows>.row').forEach(r => { const y = topOf(r); if (y > el.lid.offsetHeight && y < innerHeight) tops.set(r, y); }); });
  return {tops, inside: !!stuck};
}
function settle({tops, inside}) {
  const keep = inside && [...tops.keys()].find(k => k.isConnected); if (keep) scrollBy(0, topOf(keep) - tops.get(keep));
  if (U.calm()) return;
  const moves = [];
  boxesNow().forEach(b => {
    const by = tops.has(b.dataset.d) ? tops.get(b.dataset.d) - topOf(b) : 0, lap = b.classList.contains('ac-lap');
    if (by && !lap) moves.push([b, by]);
    b.querySelectorAll(':scope>.ac-rows>.row').forEach(r => { const y = topOf(r); if (y < innerHeight) moves.push([r, tops.has(r) ? tops.get(r) - y - (lap ? 0 : by) : null]); });
    if (lap && by) moves.push([b.firstChild, by]);
  });
  moves.forEach(([e, by]) => {
    if (by == null) e.animate([{opacity: 0}, {opacity: 1}], {duration: 320, easing: 'ease-out'});
    else if (Math.abs(by) > 1) e.animate([{transform: `translateY(${by}px)`}, {transform: 'none'}], {duration: 340, easing: EASE});
  });
}

/* ---------- swipe a row to the left to delete it ---------- */
/* 'touch-action: pan-y' lets the browser tell a swipe from a scroll. A move that starts up or down never swipes, and should the page
   scroll after all, pointercancel puts the row back. */
const OPEN = 84, FULL = .5;                                 // how far a row stays open, and the part of its width after which letting go deletes
let slip = null;                                            // the row that is being swiped or stands open
function pull(x) {
  slip.x = x; slip.row.style.transform = `translateX(${x}px)`; slip.bin.style.transform = `translateX(calc(100% + ${Math.min(0, x)}px))`;
  slip.bin.classList.toggle('ac-sure', -x > slip.wide * FULL);
}
function grab(row) {
  const x = S.D.items[row.dataset.id], box = row.parentNode; box.querySelectorAll('.ac-bin').forEach(b => b.remove());
  const bin = h('button.ac-bin', {type: 'button', 'aria-label': 'Delete ' + (x.w || 'this entry') + ', ' + U.cash(x.a), style: `top:${row.offsetTop}px;height:${row.offsetHeight}px`, onclick: bye}, h('span', U.icon('trash'), 'Delete'));
  box.append(bin); slip = {row, bin, x: 0, wide: box.offsetWidth};
}
/* Lets the row glide open or shut. */
function rest(x) {
  const s = slip; [s.row, s.bin].forEach(e => e.classList.add('ac-glide')); pull(x); if (x) return;
  slip = null; setTimeout(() => { s.bin.remove(); if (!slip || slip.row !== s.row) tidy(s.row); }, 330);
}
const tidy = row => { row.classList.remove('ac-glide'); row.style.transform = ''; };
function unslip() { if (slip) { slip.bin.remove(); tidy(slip.row); slip = null; } }
function bye() {
  const s = slip, id = s.row.dataset.id, x = S.D.items[id]; slip = null; if (!x) return;
  [s.row, s.bin].forEach(e => e.classList.add('ac-glide')); s.row.style.transform = 'translateX(-100%)'; s.bin.style.transform = 'none';
  setTimeout(() => { const {undo} = S.del([id]); U.toast(U.saved(x, 'Deleted'), {undo}); }, U.calm() ? 0 : 200);
}
function swipes(list) {
  let f = null, quiet = false;                              // the finger, and whether the tap that ends here should do nothing
  list.addEventListener('pointerdown', e => {
    const row = e.target.closest('.row'); quiet = false;
    if (slip && slip.row !== row) { if (!slip.bin.contains(e.target)) { rest(0); quiet = true; } return; }                          // a tap beside an open row only closes it
    if (row && e.isPrimary && e.pointerType !== 'mouse') f = {row, x: e.clientX, y: e.clientY, from: slip ? slip.x : 0, way: []};
  });
  list.addEventListener('pointermove', e => {
    if (!f) return;
    if (!f.on) {
      const dx = e.clientX - f.x, dy = e.clientY - f.y; if (Math.hypot(dx, dy) < 9) return;
      if (Math.abs(dx) < 1.4 * Math.abs(dy) || dx > 0 && !f.from) { f = null; return; }
      if (!slip) grab(f.row); f.on = slip.held = true; f.x = e.clientX; [slip.row, slip.bin].forEach(q => q.classList.remove('ac-glide'));
    }
    const x = f.from + e.clientX - f.x; pull(x > 0 ? x / 5 : x); f.way.push([e.timeStamp, e.clientX]); if (f.way.length > 5) f.way.shift();
  });
  const lift = e => {
    const g = f; f = null; if (!g || !slip) return; const up = e.type === 'pointerup';
    if (!g.on) { if (up) { quiet = true; rest(0); } return; }
    const a = g.way[0], b = g.way[g.way.length - 1], speed = e.timeStamp - b[0] > 90 ? 0 : (b[1] - a[1]) / Math.max(1, b[0] - a[0]), far = -slip.x; quiet = true; slip.held = false;
    if (up && far > slip.wide * FULL) bye(); else rest(up && (speed < -.25 || far > OPEN / 2 && speed < .25) ? -OPEN : 0);
  };
  list.addEventListener('pointerup', lift); list.addEventListener('pointercancel', lift);
  list.addEventListener('click', e => { if (quiet && e.detail) { e.stopPropagation(); e.preventDefault(); } quiet = false; }, true);
  doc.addEventListener('pointerdown', e => { if (slip && !list.contains(e.target)) rest(0); }, {capture: true, passive: true});
}

/* ---------- keys ---------- */
const goTo = row => { if (row) row.focus(); return !!row; };
function keyInField(e) {
  if (e.key === 'Enter' && !U.wide()) el.field.blur();                                                 // puts the keyboard of the phone away
  else if ((e.key === 'Enter' || e.key === 'ArrowDown') && goTo(el.list.querySelector('.row'))) e.preventDefault();
  else if (e.key === 'Escape') { e.preventDefault(); if (ask.q) change({q: ''}); else el.field.blur(); }
}
function keyInList(e) {
  const step = {ArrowDown: 1, ArrowUp: -1}[e.key]; if (!step) return;
  const all = [...el.list.querySelectorAll('.row')], i = all.indexOf(e.target); if (i < 0) return;
  e.preventDefault(); if (i + step < 0) el.field.focus(); else goTo(all[i + step]);
}
function slash(e) {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || !el.page.isConnected || U.sheetOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  e.preventDefault(); scrollTo(0, 0); el.field.focus(); el.field.select();
}

/* ---------- while scrolling ---------- */
/* The heading that stands at the top gets the glass. The bar above it names the pay period, or repeats the question with its answer. */
function scroll() {
  if (slip && !slip.held) rest(0);
  el.page.classList.toggle('ac-down', scrollY > 60);
  const now = lastAbove(el.list.getElementsByClassName(tight ? 'ac-lap' : 'ac-day'), el.lid.offsetHeight); if (now === stuck) return;
  if (stuck) stuck.classList.remove('ac-stuck'); if (now) now.classList.add('ac-stuck'); stuck = now;
  const l = now && (now.lap || now.parentNode.lap), q = ask.q.trim(); let name = 'Activity', sum = 0;
  if (!plain()) { name = q ? '\u201c' + q + '\u201d' : ask.pick ? FLOW[ask.pick] || M.an(S.D, ask.pick) : ask.lens.label; sum = answer.sum; } else if (l) { name = lapName(l, U.today()); sum = l.sum; }
  U.lid(60, h('span.ac-name', {text: name}), sum ? h('small.amt', {text: U.cash(sum, 2)}) : null);
}
/* The last box that starts above a line. They stand in order, so every look rules out half of them. */
function lastAbove(boxes, line) {
  let a = 0, b = boxes.length;
  while (a < b) { const m = (a + b) >> 1; if (topOf(boxes[m]) <= line) a = m + 1; else b = m; }
  return boxes[a - 1] || null;
}

/* ---------- opening the page ---------- */
const FILTERS = ['cats', 'ac', 'kind', 'from', 'to'];
/* U.want opens the page already filtered. An account or a direction alone presses its own chip; anything more becomes a lens. */
function arrive(D, w, t) {
  const set = FILTERS.filter(k => w[k]);
  if (!set.length && !w.q) {                                                                           // back by the tab: his own search is still there, a filter from another page is not
    if (ask.lens && !ask.lens.own) { ask.lens = null; shown = 0; queueMicrotask(() => scrollTo(0, 0)); }
    return;
  }
  const only = set.length === 1 ? w[set[0]] : '', pick = set[0] === 'ac' && chipIds(D, t).includes(only) || set[0] === 'kind' && only in FLOW ? only : ''; shown = 0;
  Object.assign(ask, {q: w.q || '', pick, lens: pick || !set.length ? null : {cats: w.cats, ac: w.ac, kind: w.kind, from: w.from, to: w.to, label: w.label || describe(D, w, t), hue: w.ac ? U.hueAc(w.ac) : w.cats ? U.hueCat(w.cats[0]) : ''}});
}
/* Words for a filter that came without its own. */
function describe(D, w, t) {
  const what = [w.cats && w.cats.map(c => M.CATS[c] || c).join(', '), w.ac && M.an(D, w.ac), w.kind && (FLOW[w.kind] || 'Spent')].filter(Boolean).join(', ');
  const open = !w.to || w.to >= t, when = !w.from ? w.to ? 'Until ' + dateOf(w.to, t) : '' : w.from === w.to ? dayName(w.from, t) : open ? 'Since ' + dateOf(w.from, t) : U.date(w.from) + ' to ' + dateOf(w.to, t);
  return what && when ? what + ', ' + when.replace(/^(Until|Since)/, s => s.toLowerCase()) : what || when;
}
U.screens.activity = {
  render(main, o) {
    if (!el.page) build(); stale = true;
    if (U.want !== seen) { seen = U.want; arrive(o.D, U.want, o.t); }
    if (el.field.value !== ask.q) el.field.value = ask.q;                                              // only when it differs, or the cursor would jump while he types
    const stay = el.page.isConnected && !o.enter && shown > 0, was = stay && places(), had = stay && el.list.contains(doc.activeElement) && doc.activeElement;
    el.page.classList.toggle('enter', o.enter); if (!el.page.isConnected) main.replaceChildren(el.page);
    show(o.D, o.t); if (stay) settle(was); if (had && had.isConnected) had.focus({preventScroll: true});
  }, scroll
};
})(window);
/* version 20261228c */
