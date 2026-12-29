/* Money Trail: the maths. Balances, paydays, bills, pace, reading typed text, and merging two copies.
   Nothing here touches the page, so every rule can be tested on its own. This file holds no personal data. */
(function (root) {
'use strict';
const M = {};

/* ---------- days: plain 'YYYY-MM-DD' text, always the phone's own calendar ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const dt = s => { const p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2], 12); };   // noon, so clock changes never move a day
const today = () => ymd(new Date());
const addD = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return ymd(d); };
const gap = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const inMonth = (y, m, day) => ymd(new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()), 12)); // the 31st becomes the 30th or 28th
const r2 = n => Math.round((n + Number.EPSILON * Math.sign(n)) * 100) / 100;
const num = v => { let s = String(v).replace(/[^0-9.,\-]/g, ''); if (/,\d{1,2}$/.test(s) && !/\./.test(s) || /^-?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(/,(\d{1,2})$/, '.$1'); const n = parseFloat(s.replace(/,/g, '')); return isFinite(n) ? r2(n) : null; };
Object.assign(M, {ymd, dt, today, addD, gap, r2, num, inMonth});

const CATS = M.CATS = {groceries:'Groceries', transport:'Transport', personal:'Personal care', health:'Health', eating:'Eating out', dinners:'Dinners', fun:'Going out', clothes:'Clothes', shopping:'Shopping', bills:'Bills', housing:'Rent', cash:'e-Transfer or cash', fees:'Fees', other:'Other'};
M.FIXED = {bills:1, housing:1};          // not everyday spending: left out of daily averages

/* ---------- the data file ---------- */
/* Same shape and same rules as every earlier version, so old and new copies can share one data.json. */
M.clean = function (o) {
  if (!o || typeof o !== 'object') return null;
  if (!o.items && o.months && typeof o.months === 'object') {      // a backup from the first version: one box per month
    const it = {}; Object.values(o.months).forEach(m => { const src = m && typeof m.items === 'object' && m.items ? m.items : m; if (src && typeof src === 'object') Object.assign(it, src); });
    o = {settings: o.settings, items: it, gone: o.gone, su: o.su};
  }
  if (!o.settings || !Array.isArray(o.settings.accounts) || !o.items || typeof o.items !== 'object') return null;
  const it = {};
  Object.keys(o.items).forEach(k => { const x = o.items[k]; if (k !== '__proto__' && x && typeof x === 'object' && /^\d{4}-\d\d-\d\d$/.test(x.d) && x.a !== null && x.a !== '' && isFinite(x.a) && /^[\w-]{1,60}$/.test(k)) { x.a = +x.a; it[k] = x; } });
  o.items = it; o.gone = o.gone && typeof o.gone === 'object' ? o.gone : {}; o.su = +o.su || 0;
  const s = o.settings; s.accounts = s.accounts.filter(a => a && a.id); s.bills = Array.isArray(s.bills) ? s.bills.filter(Boolean) : []; s.pots = s.pots && typeof s.pots === 'object' ? s.pots : {};
  return o;
};
M.list = function (D) {                    // newest first; the id is attached without being saved
  return Object.keys(D.items).map(k => { const x = D.items[k]; if (x.id !== k) Object.defineProperty(x, 'id', {value: k, enumerable: false, configurable: true, writable: true}); return x; })
    .sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : (b.t || 0) - (a.t || 0) || (a.id < b.id ? 1 : -1));
};
M.acct = (D, id) => D.settings.accounts.find(a => a.id === id) || null;
M.an = (D, id) => { const a = M.acct(D, id); return a ? a.name : ''; };

/* ---------- balances ---------- */
/* A balance is the last figure he typed plus every entry made after it. For a card the figure is what is owed. */
const sign = (x, id) => x.x ? (x.ac === id ? -1 : x.o === id ? 1 : 0) * (x.f === 'in' ? -1 : 1) : x.ac === id ? (x.f === 'in' ? 1 : -1) : 0;
const later = (x, a) => x.d > (a.balAt || '') || (x.d === a.balAt && (x.t || 0) > (a.balT || 0));
M.counts = (x, a) => !!a && later(x, a);
M.bal = function (D, id) {
  const a = M.acct(D, id); if (!a) return 0; let v = +a.bal || 0; const card = a.type === 'credit';
  for (const k in D.items) { const x = D.items[k], s = sign(x, id); if (s && later(x, a)) v += (card ? -s : s) * x.a; }
  return r2(v);
};
/* What each account touched by an entry would hold once it is saved. `old` is the entry being changed, if any. */
M.after = function (D, x, old) {
  const T = {settings: D.settings, items: Object.assign({}, D.items)}; if (old) delete T.items[old.id];
  return [...new Set([x.ac, x.x ? x.o : null])].filter(id => M.acct(D, id)).map(id => { const a = M.acct(D, id); delete T.items._; const before = M.bal(D, id), counts = later(x, a); T.items._ = x; const now = M.bal(T, id); return {id, name: a.name, card: a.type === 'credit', lim: a.lim || 0, before, now, counts}; });
};
/* Where a balance comes from: the figure he typed, the day, and how many entries moved it since. */
M.basis = function (D, id) { const a = M.acct(D, id); if (!a) return null; let n = 0; for (const k in D.items) if (sign(D.items[k], id) && later(D.items[k], a)) n++; return {typed: +a.bal || 0, at: a.balAt || null, n}; };
/* What a set of accounts held at the end of each day. Today is known, so earlier days are today minus what happened since. */
M.series = function (D, ids, from, to) {
  const net = {}; let v = 0; ids.forEach(id => { v += M.bal(D, id); });
  for (const k in D.items) { const x = D.items[k]; let s = 0; ids.forEach(id => { s += sign(x, id); }); if (s) net[x.d] = (net[x.d] || 0) + s * x.a; }
  Object.keys(net).forEach(d => { if (d > to) v -= net[d]; });
  const out = []; for (let d = to, g = 0; d >= from && g < 4000; d = addD(d, -1), g++) { out.push({d, v: r2(v)}); v -= net[d] || 0; }
  return out.reverse();
};

/* ---------- paydays ---------- */
const step = (n, every, day, dir) => { if (every === '2w' || every === 'week') return addD(n, dir * (every === 'week' ? 7 : 14)); const d = dt(n); return inMonth(d.getFullYear(), d.getMonth() + dir, day); };
M.nextPay = function (D, t) {
  const p = D.settings.pay || {}; let n = p.next; if (!n || !/^\d{4}-\d\d-\d\d$/.test(n)) return null;
  const day = +n.slice(8); let g = 0; const on = D.settings.payOn || {}; while ((n <= t || on[n] <= t) && g++ < 600) n = step(n, p.every, day, 1);
  return n;
};
/* One lap: from the last payday (or the day the accounts were set up) to the next one. Without a payday it is the calendar month. */
M.cycle = function (D, t) {
  const p = D.settings.pay || {}; let end = M.nextPay(D, t), start, real = !!end, on = D.settings.payOn || {}, nom;
  if (end) { const day = +p.next.slice(8); let g = 0; start = step(end, p.every, day, -1); while (start > t && !(on[start] <= t) && g++ < 600) start = step(start, p.every, day, -1); nom = start; start = on[nom] || nom; } else { const d = dt(t); start = inMonth(d.getFullYear(), d.getMonth(), 1); end = inMonth(d.getFullYear(), d.getMonth() + 1, 1); }
  const pay = start, f = D.settings.pots && D.settings.pots.from; if (f && f > start && f <= t) start = f;
  return {start, end, pay, nom: nom || pay, real, days: Math.max(1, gap(start, end)), day: Math.max(0, gap(start, t)), left: Math.max(1, gap(t, end))};
};

/* A fair part of an account for each day that is left. What went out today still counts in today's part, the same way the big number on Home does it. */
M.daily = function (L, ac, left, c, t) {
  const gone = L.reduce((n, x) => n + (x.d === t && x.ac === ac && M.spent(x) ? x.a : 0), 0), share = (left + gone) / c.left, over = c.left > 1 && gone > share + .004;
  return {v: Math.max(0, over ? left / (c.left - 1) : c.left > 1 ? share : left), over};
};
M.isPay = x => /^(my )?pay(che(ck|que)|roll)?$/i.test((x.w || '').trim());
M.payIn = l => l.find(M.isPay) || l[0] || null;
/* Payday as an event: open from the day pay is due until he says it landed (or ten days pass). */
M.payday = function (D, t) {
  const p = D.settings.pay || {}, c = M.cycle(D, t); if (!c.real) return null; const from = (D.settings.pots || {}).from || '', seen = D.settings.paySeen || '';
  const near = p.amt > 0 ? M.payIn(M.list(D).filter(x => x.f === 'in' && !x.x && !(x.pay && x.pay !== c.nom) && x.ac === (((D.settings.pots || {}).split || [])[0] || {}).ac && x.d >= addD(c.pay, -4) && x.d <= t && (x.a >= p.amt * .5 || M.isPay(x)))) : null;
  return {last: c.pay, next: c.end, days: gap(t, c.end), amt: +p.amt || 0, landed: near, open: seen < c.pay && from <= c.pay && gap(c.pay, t) <= 10 && ((D.settings.pots || {}).split || []).length > 1};
};
/* The entries that fill every account on payday: pay lands in the first account, then one move for each line of the split. */
M.fill = function (D, amt, t, now, landed) {
  const L = M.split(D, amt); if (!L.length) return []; const home = L[0].ac, out = []; let n = 0; const e = o => out.push(Object.assign({d: t, t: now + n, u: now + n++}, o));
  if (!landed) e({a: r2(amt), w: 'Pay', c: 'income', f: 'in', x: false, ac: home});
  L.forEach(s => { if (s.ac !== home && s.got > 0) e({a: s.got, w: 'Transfer to ' + M.an(D, s.ac), c: 'move', f: 'out', x: true, ac: home, o: s.ac}); }); return out;
};

/* ---------- spending accounts ---------- */
M.pots = function (D, t) {
  const P = D.settings.pots || {}, g = P.groups || {}, first = P.first && P.firstUntil && t < P.firstUntil;
  const all = Object.keys(g), order = (P.order || all).filter(k => g[k]);
  return order.map((k, i) => { const x = g[k]; return {id: k, i, name: x.name || k, ac: x.ac, cats: x.cats || [], what: x.what || '', items: x.items || [], rule: x.rule || '', carry: !!x.carry,
    plan: +((first ? P.first : P.monthly || {})[k]) || 0, monthly: +((P.monthly || {})[k]) || 0, left: M.bal(D, x.ac)}; });
};
M.potFor = (D, cat) => { const g = (D.settings.pots || {}).groups || {}; return Object.keys(g).find(k => (g[k].cats || []).includes(cat)) || null; };
const spent = x => x.f !== 'in' && !x.x;   // moving money between his own accounts is never spending
M.spent = spent;

/* His usual pace in each everyday account, in dollars a day. This lap counts most; the six weeks before it steady the number. */
M.rate = function (D, pot, c, t) {
  let now = 0, before = 0, last = ''; const from = addD(c.start, -42);
  for (const k in D.items) { const x = D.items[k]; if (x.d <= t && x.d > last && !x.x) last = x.d; if (!spent(x) || x.d > t || x.d < from || (pot.loose && M.FIXED[x.c]) || (pot.plan && x.a > Math.max(60, pot.plan * .3))) continue; /* one unusual purchase does not change his usual pace */ if (x.d >= c.start) { if (x.ac === pot.ac) now += x.a; } else if (pot.cats.includes(x.c)) before += x.a; }
  const seen = last < c.start ? 0 : gap(c.start, last) + 1, first = Object.values(D.items).reduce((m, x) => x.d < m ? x.d : m, t), old = Math.max(0, Math.min(42, gap(first > from ? first : from, c.start)));
  const usual = old >= 7 ? before / old : null, w = usual == null ? 0 : 7;
  return seen + w ? r2((now + (usual || 0) * w) / (seen + w)) : 0;
};
/* What an account should still hold tonight if it were used evenly until payday, and how far off he is. */
M.pace = function (D, pot, c, t) {
  if (pot.carry || !pot.plan) return null; const full = Math.max(...M.series(D, [pot.ac], c.start, t).map(q => q.v), 0), base = full > pot.plan * .3 ? Math.min(full, pot.plan * 1.5) : pot.plan, want = r2(base * (c.left - 1) / c.days), diff = r2(pot.left - want);
  return {want, diff, base: r2(base), state: Math.abs(diff) <= base * .03 ? 'on' : diff > 0 ? 'ahead' : 'behind'};
};
/* The picture on Home: the money that has to last until payday, what was left of it each day so far, and where the usual pace leads.
   Accounts that build up (Wardrobe, Wishlist) are left out: counting them would make every day look richer than it is. Without a plan it is every bank account. */
M.trail = function (D, t) {
  const c = M.cycle(D, t), n = c.left, P = M.pots(D, t).filter(p => M.acct(D, p.ac)), day = P.filter(p => !p.carry);
  const run = day.length ? day : P.length ? P : D.settings.accounts.filter(a => a.type === 'bank').map((a, i) => ({id: a.id, i, name: a.name, ac: a.id, cats: Object.keys(CATS), plan: 0, monthly: 0, left: M.bal(D, a.id), loose: true}));
  P.concat(run.filter(p => p.loose)).forEach(p => { p.rate = p.carry ? 0 : M.rate(D, p, c, t); p.perDay = p.carry ? null : r2(Math.max(0, p.left) / n); const lasts = p.rate > 0 ? Math.floor(Math.max(0, p.left) / p.rate) : Infinity; p.lasts = lasts; p.out = !p.carry && p.left > 0 && lasts < n ? addD(t, lasts) : null; p.pace = M.pace(D, p, c, t); });
  const one = {}, uniq = run.filter(p => one[p.ac] ? false : (one[p.ac] = true)), past = M.series(D, Object.keys(one), c.start, t).map(q => q.v), next = [];
  for (let j = 0; j <= n; j++) next.push(r2(uniq.reduce((s, p) => s + p.left - Math.min(Math.max(0, p.left), p.rate * j), 0)));
  const free = r2(uniq.reduce((s, p) => s + p.left, 0)), have = Math.max(0, free), plan = day.reduce((s, p) => s + p.plan, 0), rate = r2(uniq.reduce((s, p) => s + p.rate, 0));
  const now = r2(Object.values(D.items).reduce((s, x) => s + (x.d === t && spent(x) && one[x.ac] ? x.a : 0), 0)), share = r2((have + now) / n);
  return {c, pots: P, run, past, next, plan, rate, free, kept: r2(P.filter(p => p.carry).reduce((s, p) => s + p.left, 0)), left: r2(P.reduce((s, p) => s + p.left, 0)), spentToday: now, share, leftToday: r2(share - now), tomorrow: n > 1 ? r2(have / (n - 1)) : null, perDay: r2(have / n), dayPots: day.map(p => p.name), end: next[n], max: Math.max(plan, ...past, 1)};
};

/* ---------- bills ---------- */
/* Bills still to come between two days. A bill counts as paid when an entry from the same account, for about the same amount, sits within 4 days of it. */
/* An entry made with Paid knows its bill and the day it stands for, whatever becomes of its date, amount or account. */
const sameBill = (x, b) => (x.w || '').trim().toLowerCase() === (b.name || '').trim().toLowerCase() || Math.abs(x.a - b.amt) <= b.amt * .02 + .005;      // a number that was given away again does not make a new bill paid
M.paidBy = (l, b, d) => l.find(x => { if (x.bill !== b.id || !sameBill(x, b)) return false; const e = x.due || x.d, n = Math.abs(gap(e, d)); return n <= 4 || n <= 14 && e.slice(0, 7) === d.slice(0, 7); });
/* One payment written down twice: a bill marked Paid (or a pay shared out) that also came in from the bank mail or from a second device that was offline.
   x knows its bill or its payday, y is the other one. Only he can say whether it was really one payment. */
M.twice = function (D, t) {
  const L = M.list(D), out = [], used = {}, bill = w => D.settings.bills.some(b => M.placeKey(b.name) === M.placeKey(w)), same = (a, b) => M.placeKey(a) === M.placeKey(b);
  L.filter(x => (x.bill || x.pay) && !x.x).forEach(x => { if (used[x.id]) return; const day = x.due || x.pay, y = L.find(q => q.id !== x.id && !used[q.id] && !q.own && !q.x && q.f === x.f && q.ac === x.ac && gap(q.d, t) <= 21 && q.d <= t
      && (q.bill ? q.bill === x.bill && q.due === x.due : !x.bill || same(q.w, x.w) || !bill(q.w)) && (!q.pay || q.pay === x.pay) && !((q.bill || q.pay) && (q.t || 0) < (x.t || 0))
      && Math.abs(q.a - x.a) <= (x.bill ? x.a * .02 : 0) + .005 && Math.min(Math.abs(gap(q.d, day)), Math.abs(gap(q.d, x.d))) <= 4); if (y) { used[x.id] = used[y.id] = 1; out.push({x, y}); } });
  return out;
};
M.due = function (D, from, to) {
  const used = {}, out = [], all = M.list(D).filter(spent), skip = D.settings.billDone || {}, want = [];
  D.settings.bills.forEach(b => { if (!(b.day >= 1)) return; const d = dt(from), y = d.getFullYear(), m = d.getMonth(); for (let i = -1; i < 26; i++) { const s = inMonth(y, m + i, b.day); if (s > to) break; if (s < from || (b.from && s < b.from)) continue; want.push({b, d: s}); } });
  all.forEach(x => { if (x.bill && D.settings.bills.some(b => b.id === x.bill)) used[x.id] = 1; });
  want.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0).forEach(w => {
    if (M.paidBy(all, w.b, w.d)) return;
    if (skip[w.b.id] && skip[w.b.id] >= w.d) return;
    const hit = all.filter(x => !used[x.id] && (x.ac === w.b.ac || x.w === w.b.name) && Math.abs(x.a - w.b.amt) <= Math.max(.02, w.b.amt * .02) && Math.abs(gap(x.due || x.d, w.d)) <= 4).sort((a, b) => Math.abs(gap(a.due || a.d, w.d)) - Math.abs(gap(b.due || b.d, w.d)))[0];
    if (hit) { used[hit.id] = 1; return; } out.push(w);
  });
  return out;
};
/* Bills whose day has passed since the balance was last typed, with nothing recorded for them. They make the balance look too high. */
M.missed = function (D, t) { const y = addD(t, -1), w = M.due(D, addD(t, -40), y); return w.filter(x => { const a = M.acct(D, x.b.ac); return a && a.balAt && x.d > a.balAt; }); };
M.billEntry = (D, w, now) => ({id: 'due-' + w.b.id + '-' + w.d, a: w.b.amt, w: w.b.name, c: /\brent\b/i.test(w.b.name) && !/advantage|builder|report/i.test(w.b.name) ? 'housing' : 'bills', f: 'out', x: false, ac: w.b.ac, d: w.d, t: now, u: now, bill: w.b.id, due: w.d});
/* The bills account day by day until payday, and the lowest it gets. */
M.look = function (D, t) { const c = M.billCheck(D, t); let v = c.have, low = {v, d: t}; const steps = [{d: t, v}]; if (c.ac) c.list.filter(x => x.b.ac === c.ac.id).forEach(x => { v = r2(v - x.b.amt); steps.push({d: x.d, v, b: x.b}); if (v < low.v) low = {v, d: x.d}; }); return Object.assign(c, {steps, low}); };
M.billCheck = function (D, t) { const c = M.cycle(D, t), to = addD(c.end, -1), list = M.due(D, t, to), ac = D.settings.accounts[0], need = r2(list.reduce((s, x) => s + (ac && x.b.ac === ac.id ? x.b.amt : 0), 0)), have = ac ? M.bal(D, ac.id) : 0; return {list, need, have, spare: r2(have - need), ac, to}; };

/* The one thing worth saying on Home. The first that is true wins. */
M.status = function (D, t, T) {
  T = T || M.trail(D, t); const L = M.look(D, t), hit = L.steps.find(x => x.b && x.v < 0), pay = M.payday(D, t), old = M.fresh(D, t), c = T.c;
  if (hit) return {k: 'bills', short: r2(-L.spare), b: hit.b, d: hit.d};
  if (pay && pay.open) return {k: 'pay', amt: pay.landed ? pay.landed.a : pay.amt, landed: !!pay.landed};
  const below = T.pots.concat(T.run).find(p => p.left < 0); if (below) return {k: 'below', p: below, by: -below.left};
  const used = T.run.find(p => p.left < 1); if (used) return {k: 'used', p: used};
  const dry = T.run.filter(p => p.out && gap(p.out, c.end) > 1).sort((a, b) => a.out < b.out ? -1 : 1)[0]; if (dry) return {k: 'runs', p: dry, d: dry.out, short: gap(dry.out, c.end), need: dry.perDay};
  if (old.days >= 3) return {k: 'quiet', d: old.entry, days: old.days};
  return {k: c.left === 1 ? 'last' : T.end >= Math.max(20, T.max * .03) ? 'good' : 'even', end: T.end};
};

/* ---------- payday split ---------- */
M.split = function (D, amt, empty) {
  const sp = (D.settings.pots || {}).split || []; let rest = amt;
  return sp.map((s, i) => { const last = i === sp.length - 1, have = empty && s.topup ? 0 : M.bal(D, s.ac); let want = +s.amt || 0, kind = i === 0 ? 'first' : last ? 'rest' : 'builds', full = false;
    if (s.until) { kind = 'until'; full = have >= s.until; want = full ? 0 : Math.min(want, r2(s.until - have)); }
    else if (s.topup) { kind = 'topup'; want = Math.max(0, r2(want - have)); full = !want; }
    const got = last ? Math.max(0, rest) : Math.max(0, Math.min(rest, want)); rest = r2(rest - got);
    return {name: s.name, ac: s.ac, got: r2(got), want, have, full, kind, amt: +s.amt || 0, until: s.until || null, short: !last && got < want}; });
};

const saves = (D, L) => r2(L.reduce((s, x) => s + ((M.acct(D, x.ac) || {}).type === 'save' ? x.got : 0), 0));
/* What this pay puts into savings, and how much of that is only there because he did not spend everything. */
M.saved = (D, amt) => { const a = saves(D, M.split(D, amt)), b = saves(D, M.split(D, amt, true)); return {now: a, extra: r2(a - b)}; };
/* Savings goals with the payday they are reached, after the bills that leave the same account. */
M.goals = function (D, t) {
  const p = D.settings.pay || {}, tg = (D.settings.pots || {}).targets || {}, L = M.split(D, +p.amt || 0), next = M.nextPay(D, t), per = p.every === '2w' ? 14 / 30.44 : p.every === 'week' ? 7 / 30.44 : 1;
  return D.settings.accounts.filter(a => a.type === 'save').map(a => { const v = M.bal(D, a.id), goal = +tg[a.id] || 0, s = L.find(x => x.ac === a.id), out = D.settings.bills.reduce((n, b) => n + (b.ac === a.id ? +b.amt || 0 : 0), 0) * per, put = s ? (s.kind === 'until' && !s.full ? Math.min(s.amt, Math.max(s.got, s.short ? 0 : s.amt)) : s.got) : 0, net = r2(put - out); let when = null, n = 0;
    if (goal && v < goal && net > 0 && next) { n = Math.ceil((goal - v) / net - 1e-9); when = next; for (let i = 1; i < n && i < 600; i++) when = step(when, p.every, +p.next.slice(8), 1); }
    return {a, v, goal, net, n, when, done: goal > 0 && v >= goal, part: goal ? Math.max(0, Math.min(1, v / goal)) : null}; });
};

/* ---------- looking back ---------- */
/* The last day anything was written down, so the page can say how old its numbers are. */
M.fresh = function (D, t) { let e = '', b = ''; for (const k in D.items) if (D.items[k].d > e && D.items[k].d <= t) e = D.items[k].d; D.settings.accounts.forEach(a => { if ((a.balAt || '') > b) b = a.balAt; }); return {entry: e || null, bal: b || null, days: e ? gap(e, t) : null}; };
/* Something that really repeats: the same place, about the same amount, and an even gap between every charge. */
M.repeats = function (D, t) {
  const by = {}; M.list(D).forEach(x => { if (!spent(x) || gap(x.d, t) > 400) return; const k = M.placeKey(x.w); if (k) (by[k] = by[k] || []).push(x); });
  return Object.values(by).map(l => { const a = l[0].a, near = l.filter(x => Math.abs(x.a - a) <= Math.max(1, a * .05)); if (near.length < 2 || near.length !== l.length) return null; const g = near.slice(1).map((x, i) => gap(x.d, near[i].d)), W = [['week', 6, 8], ['2 weeks', 13, 15], ['month', 26, 35], ['year', 355, 375]].find(w => g.every(n => n >= w[1] && n <= w[2])); if (!W || (W[0] !== 'year' && W[0] !== 'month' && near.length < 3)) return null;
    if (D.settings.bills.some(b => Math.abs(b.amt - a) <= Math.max(.02, a * .02))) return null; return {w: l[0].w, a, every: W[0], n: near.length, last: l[0].d, ac: l[0].ac}; }).filter(x => x && gap(x.last, t) <= (x.every === 'year' ? 380 : 45)).sort((a, b) => b.a - a.a);
};
M.months = D => { const s = {}; for (const k in D.items) s[D.items[k].d.slice(0, 7)] = 1; return Object.keys(s).sort(); };
M.month = function (D, m, t, everyday) {
  const y = +m.slice(0, 4), mo = +m.slice(5) - 1, len = new Date(y, mo + 1, 0).getDate(), o = {m, len, in: 0, out: 0, fixed: 0, n: 0, cat: {}, day: Array(len + 1).fill(0), dayCat: Array.from({length: len + 1}, () => ({})), place: {}, saved: 0, upto: t && t.slice(0, 7) === m ? +t.slice(8) : len, items: []};
  const save = {}; D.settings.accounts.forEach(a => { if (a.type === 'save') save[a.id] = 1; });
  M.list(D).forEach(x => { if (x.d.slice(0, 7) !== m) return; if (x.x) { if (save[x.o] && !save[x.ac]) o.saved += x.a; else if (save[x.ac] && !save[x.o]) o.saved -= x.a; return; }
    if (x.f === 'in') { o.in += x.a; return; } const fixed = !!M.FIXED[x.c]; if (fixed) o.fixed += x.a; if (everyday && fixed) return; const d = +x.d.slice(8); o.items.push(x); o.out += x.a; o.n++; o.cat[x.c] = (o.cat[x.c] || 0) + x.a; if (d <= len) { o.day[d] += x.a; o.dayCat[d][x.c] = (o.dayCat[d][x.c] || 0) + x.a; }
    const key = M.placeKey(x.w) || 'other', p = o.place[key] || (o.place[key] = {w: x.w, a: 0, n: 0, c: x.c}); p.a += x.a; p.n++; });
  o.run = []; let s = 0; for (let d = 1; d <= len; d++) { s += o.day[d]; o.run.push(r2(s)); }
  o.out = r2(o.out); o.in = r2(o.in); o.fixed = r2(o.fixed); o.saved = r2(o.saved);
  return o;
};

/* Pay periods, newest first: payday to the day before the next one. Without a payday they are calendar months. */
M.laps = function (D, t, n) {
  const p = D.settings.pay || {}, c = M.cycle(D, t), day = c.real ? +p.next.slice(8) : 1, ev = c.real ? p.every : 'month'; let first = t, s = c.pay, e = c.end, q = c.nom; const on = D.settings.payOn || {}; for (const k in D.items) if (D.items[k].d < first) first = D.items[k].d;
  const out = []; while (out.length < (n || 24) && (e > first || !out.length)) { out.push({start: s, end: e, last: addD(e, -1), days: gap(s, e), now: !out.length, whole: first <= s}); e = s; q = step(q, ev, day, -1); s = on[q] || q; } return out;
};
/* Everything between two days, both included. o.everyday leaves out rent and bills; o.ac keeps one account. */
M.sum = function (D, from, to, o) {
  o = o || {}; const r = {from, to, out: 0, in: 0, n: 0, fixed: 0, cat: {}, day: {}, place: {}, items: []};
  M.list(D).forEach(x => { if (x.d < from || x.d > to || x.x || (o.ac && x.ac !== o.ac)) return; if (x.f === 'in') { r.in += x.a; return; } const fixed = !!M.FIXED[x.c]; if (fixed) r.fixed += x.a; if (o.everyday && fixed) return; r.items.push(x); r.out += x.a; r.n++; r.cat[x.c] = r2((r.cat[x.c] || 0) + x.a); r.day[x.d] = r2((r.day[x.d] || 0) + x.a);
    const k = M.placeKey(x.w) || 'other', p = r.place[k] || (r.place[k] = {k, w: x.w, a: 0, n: 0, c: x.c}); p.a = r2(p.a + x.a); p.n++; });
  r.out = r2(r.out); r.in = r2(r.in); r.fixed = r2(r.fixed); return r;
};
/* A comparison is only fair when the earlier stretch was recorded from its first day. */
M.fair = function (D, from) { let first = '9999'; for (const k in D.items) if (D.items[k].d < first) first = D.items[k].d; return first <= from; };
/* His history with one place, newest first. */
M.place = function (D, w) { const k = M.placeKey(w), l = M.list(D).filter(x => !x.x && x.f !== 'in' && M.placeKey(x.w) === k), a = l.slice(0, 9).map(x => x.a).sort((p, q) => p - q); return {k, n: l.length, total: r2(l.reduce((s, x) => s + x.a, 0)), usual: a.length ? a[a.length >> 1] : 0, visits: l}; };
/* 'Wait 72 hours before buying anything over $100', read from the account's own rule. */
M.waitRule = rule => { const m = /wait (\d+) (hour|day)s?\b.*?(?:over|above|more than) \$?([\d,]+)/i.exec(rule || ''); return m ? {hours: +m[1] * (/^d/i.test(m[2]) ? 24 : 1), over: +m[3].replace(/,/g, '')} : null; };

/* ---------- two copies into one ---------- */
/* Two devices changed the plan while they were apart: both sets of changes are kept. `b` is the last version they had in common.
   Where both changed the very same thing the later one (h) wins; changing something counts for more than deleting it. */
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v), exact = v => JSON.stringify(v, (k, x) => { if (!plain(x)) return x; const r = {}; Object.keys(x).sort().forEach(q => { r[q] = x[q]; }); return r; });
const keyed = l => { if (!Array.isArray(l)) return null; const m = new Map(); for (const x of l) { const k = plain(x) ? x.id : x; if (k == null || typeof k === 'object' || m.has(k)) return null; m.set(k, x); } return m; };
const rows = l => { if (!Array.isArray(l) || !l.every(plain)) return null; const m = new Map(l.map(x => [x.ac + '|' + x.name, x])); return m.size === l.length ? m : null; };
M.blend = function (h, l, b) {
  const sh = exact(h), sl = exact(l), sb = exact(b); if (sh === sl || sl === sb) return h; if (sh === sb) return l;
  const each = (H, L, B, keys) => { const out = new Map(); keys.forEach(k => { const inH = H.has(k), inL = L.has(k), was = B.has(k) ? exact(B.get(k)) : null; if (inH && inL) out.set(k, M.blend(H.get(k), L.get(k), B.get(k))); else if (inH ? exact(H.get(k)) !== was : exact(L.get(k)) !== was) out.set(k, inH ? H.get(k) : L.get(k)); }); return out; };
  if (plain(h) && plain(l)) { const m = o => new Map(Object.entries(plain(o) ? o : {})), o = {}; each(m(h), m(l), m(b), new Set([...Object.keys(h), ...Object.keys(l)])).forEach((v, k) => { o[k] = v; }); return o; }
  let H = keyed(h), L = keyed(l), B = keyed(b || []);
  if (H && L && B) {
    const order = (x, y) => [...x.keys()].filter(k => y.has(k)).join('\n'), moved = order(H, B) === order(B, H) && order(L, B) !== order(B, L), keys = [...(moved ? L : H).keys()], more = [...(moved ? H : L).keys()];
    more.forEach((k, i) => { if (keys.includes(k)) return; const p = i ? keys.indexOf(more[i - 1]) : -1; keys.splice(p < 0 ? keys.length : p + 1, 0, k); }); return [...each(H, L, B, keys).values()];
  }
  H = rows(h); L = rows(l); B = rows(b); const names = m => [...m.keys()].sort().join('\n');            // lists without ids are blended only when nothing was added, renamed or removed
  if (H && L && B && names(H) === names(B) && names(L) === names(B)) return [...each(H, L, B, [...H.keys()]).values()]; return h;
};
/* Two versions of the money become one. The newest change to each entry wins, a deletion is a change too, and the order in which they meet makes no difference.
   `base` = the version both have in common. It tells who changed the plan; if both did, their changes are blended. Without it the newest plan wins.
   Each plan carries `via`: the ids of the versions it grew from, its own id last. */
M.merge = function (a, b, base) {
  if (!a) return b; if (!b) return a;
  /* Changed since the common version? Time stamps alone cannot tell, because clocks differ: a plan that still carries the common version's own id but says something else was changed later, by a program that knows nothing about ids. An older plan that turns up late does not count. */
  const own = s => (s.settings.via || []).slice(-1)[0], new1 = x => !!base && exact(x.settings) !== exact(base.settings) && (x.su >= base.su || (!!own(x) && own(x) === own(base))), an = new1(a), bn = new1(b);
  const hi = (an !== bn ? an : a.su > b.su || (a.su === b.su && exact(a.settings) >= exact(b.settings))) ? a : b, lo = hi === a ? b : a, o = {settings: hi.settings, su: Math.max(a.su, b.su), items: {}, gone: {}}, extra = {};
  [a, b].forEach(s => { Object.keys(s).forEach(k => { if (!(k in o)) extra[k] = k in extra && s !== hi ? extra[k] : s[k]; }); Object.keys(s.gone).forEach(k => { o.gone[k] = Math.max(o.gone[k] || 0, +s.gone[k] || 0); }); });
  const alike = (x, y) => { let n = 0; for (const k in x) { if (x[k] !== y[k]) return false; n++; } for (const k in y) n--; return !n; };
  [a, b].forEach(s => { Object.keys(s.items).forEach(k => { const x = s.items[k], u = x.u || 0, y = o.items[k], v = y ? y.u || 0 : -1; if (o.gone[k] && o.gone[k] >= u) return; if (u > v || (u === v && x !== y && !alike(x, y) && exact(x) > exact(y))) o.items[k] = x; }); });
  const bare = s => exact(Object.assign({}, s, {via: undefined})), via = s => s.settings.via || []; let trail = via(hi).slice(-23);
  if (an && bn) { const s = M.blend(hi.settings, lo.settings, base.settings); if (bare(s) !== bare(hi.settings)) { o.settings = s; trail = [...new Set([...via(lo).slice(-11), ...via(hi).slice(-12)])]; } }
  /* A balance he typed goes by the moment he typed it, whichever device has the newer plan. */
  const at = x => Math.max(x.balU || 0, x.balT || 0), F = ['bal', 'balAt', 'balT', 'balU'], accounts = o.settings.accounts.map(x => { let n = x; [hi, lo].forEach(s => { const y = s.settings.accounts.find(z => z.id === x.id); if (y && at(y) > at(n)) n = y; }); if (n === x) return x; const r = Object.assign({}, x); F.forEach(f => { if (n[f] === undefined) delete r[f]; else r[f] = n[f]; }); return r; });
  if (accounts.some((x, i) => x !== o.settings.accounts[i])) o.settings = Object.assign({}, o.settings, {accounts});
  if (o.settings !== hi.settings) {                             // neither of the two, so a new version; its id comes from what is in it, so every device makes the same one
    const t = bare(o.settings); let p = 7, q = 11; for (let i = 0; i < t.length; i++) { const z = t.charCodeAt(i); p = Math.imul(p ^ z, 2654435761); q = Math.imul(q ^ z, 1597334677); } o.su++; o.settings = Object.assign({}, o.settings, {via: [...trail, 'm' + (p >>> 0).toString(36) + (q >>> 0).toString(36)]});
  }
  return Object.assign(extra, o);
};
/* The same money always gives the same text, whatever order it was typed in. */
M.canon = o => JSON.stringify(o, (k, v) => { if (v && typeof v === 'object' && !Array.isArray(v)) { const r = {}; Object.keys(v).sort().forEach(q => { if (q !== 'id' || !v.d) r[q] = v[q]; }); return r; } return v; });

/* ---------- names and guesses ---------- */
const ETR = /^\s*(interac\s+)?e-?(transfer|tfr)\b[\s:,-]*(sent|received|request(ed)?|autodeposit|deposit)?[\s:,-]*(to|from)?\s+/i;
M.placeKey = function (w) { let p = String(w || '').replace(ETR, '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^\p{L}&'\- ]+/gu, ' ').replace(/\s+/g, ' ').trim().split(' '); while (p.length > 1 && /^(sq|tst|the|sp|pos|-)$/.test(p[0])) p.shift(); return p.slice(0, p.length > 2 && /^(the|of|and|&|de|la|du)$/.test(p[1]) ? 3 : 2).join(' '); };
const RULES = [
  ['fees', /\b(nsf|overdraft|service charge|monthly fee|account fee|annual fee|interest charge|purchase interest|cash advance fee|foreign exchange fee|late fee|plan fee)\b/],
  ['transport', /(\bev\b|charg(?:er|ing)\b|chargepoint|chargehub|supercharger|tesla|flo\b|electrify|on the run)/],
  ['cash', /(e-?transfer|e-?tfr|interac|\batm\b|withdrawal|cash advance|\bw\/d\b)/],
  ['eating', /(uber ?eats|ubereats|doordash|skip ?the|skipthedishes|tim hortons|\btims\b|\btimmies\b|mcdonald|\bmcd|starbucks|\bsbux\b|restaurant|pizza|subway|a&w|wendy|popeyes|\bkfc\b|sushi|cafe|café|coffee|\bchai\b|\btea\b|\bbar\b|\bpub\b|grill|burger|shawarma|donair|chipotle|harvey|dairy queen|taco|\bpho\b|ramen|bakery|sweets|chatime|second cup|(?:five|5) guys|7.?eleven|7.?11\b|circle k|swiss chalet|the keg|kitchen|diner|bistro|eatery|poutine|wings|noodle|donut|nayax|vending|snack|lunch|breakfast|takeout|dhaba|tandoori|curry|biryani|momo)/],
  ['dinners', /\bdinner|supper|date night\b/],
  ['bills', /(netflix|spotify|disney|crave|apple\.com\/bill|applecare|itunes|google one|youtube|icloud|prime video|amazon prime|primevideo|chatgpt|openai|grok|claude|anthropic|adobe|canva|capcut|snapchat|patreon|goodlife|fit4less|planet fitness|anytime fitness|\bgym\b|membership|subscription|audible|dropbox|microsoft|notion)/],
  ['transport', /(uber|lyft|presto|\bttc\b|translink|compass|\bstm\b|go transit|via rail|petro|\besso\b|\bshell\b|ultramar|husky|chevron|pioneer|\bgas\b|\bfuel\b|parking|impark|paybyphone|easypark|green p|407 etr|car ?wash|air canada|westjet|flair air|porter air|\btaxi\b|\bcab\b|\bbus\b)/],
  ['groceries', /(loblaws|no ?frills|sobeys|\bmetro\b|freshco|costco|superstore|save.on|safeway|farm boy|food basics|t&t|instacart|\biga\b|\bmaxi\b|provigo|walmart|grocer|supermarket|fortinos|zehrs|longo|whole foods|giant tiger|voila|fruiticana|sabzi|thrifty|buy.low|urban fare)/],
  ['health', /(pharma|shoppers drug|rexall|dental|dentist|clinic|physio|optical|medical|doctor|jean coutu|london drugs|massage|protein|vitamin)/],
  ['personal', /(hair|barber|beard|salon|\bspa\b|nails|skincare|shampoo|toiletr|laundry|dry clean|bath & body)/],
  ['bills', /(rogers|\bbell\b|telus|\bfido\b|koodo|freedom mobile|virgin plus|public mobile|chatr|hydro|enbridge|fortis|insurance|\bicbc\b|internet|videotron|\bshaw\b|utilities|property tax|\bcra\b|student loan|nslsc|borrowell)/],
  ['housing', /(\brent\b|mortgage|landlord|condo fee|strata)/],
  ['fun', /(cineplex|movie|lcbo|beer store|\bsaq\b|liquor|steam|playstation|xbox|nintendo|ticket|stubhub|casino|bet365|draftkings|fanduel|\bolg\b|bclc|cannabis|vape|bowling|arcade|\bclub\b|lounge|concert|\bgame\b|drinks|hookah|sheesha)/],
  ['clothes', /(winners|h&m|zara|aritzia|nike|sport chek|marshalls|uniqlo|lululemon|old navy|gap\b|adidas|foot locker|urban outfitters|garage|dynamite|simons|levi|tommy|ralph lauren|hugo boss|guess|roots|banana republic|american eagle|abercrombie|hollister|jd sports|mr\.? porter|ssense|shein|shoes|shirt|pants|trousers|jacket|jeans|suit\b|perfume|cologne)/],
  ['shopping', /(amazon|amzn|best buy|ikea|canadian tire|dollarama|sephora|apple store|ebay|etsy|temu|homesense|home depot|hudson|indigo|staples|aliexpress|paypal|memory express|gadget|cable|headphones)/]
];
const NICK = {tims: 'Tim Hortons', timmies: 'Tim Hortons', 'tim hortons': 'Tim Hortons', mcd: "McDonald's", mcds: "McDonald's", mcdonalds: "McDonald's", "mcdonald's": "McDonald's", sbux: 'Starbucks', dd: 'DoorDash', doordash: 'DoorDash', ubereats: 'Uber Eats', 'uber eats': 'Uber Eats', skip: 'SkipTheDishes', amzn: 'Amazon', 'a&w': 'A&W', kfc: 'KFC', 'h&m': 'H&M', 't&t': 'T&T', ikea: 'IKEA', 'save on': 'Save-On-Foods', 'save on foods': 'Save-On-Foods', '7-eleven': '7-Eleven', '7 eleven': '7-Eleven', '7eleven': '7-Eleven', '7/11': '7-Eleven'};
M.titleCase = s => s.replace(/(^|[\s\-(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
/* What he filed this place under last time wins; then the words in its name. */
M.guess = function (D, w) {
  const k = M.placeKey(w), g = D.settings.rules || {}; let c = null, how = 'none', kind = null;
  if (k) { const h = M.list(D).filter(x => M.placeKey(x.w) === k && !x.x).slice(0, 3); if (h.length) { if (h[0].f === 'in' && h.every(x => x.f === 'in')) kind = 'in'; const o = h.find(x => x.f !== 'in' && CATS[x.c]); if (o) { c = o.c; how = 'history'; } } }
  if (!c && k && g[k] && CATS[g[k]]) { c = g[k]; how = 'rule'; }
  if (!c) { const l = String(w).toLowerCase().replace(/[*#_]+/g, ' ').replace(/\s+/g, ' '), r = RULES.find(q => q[1].test(l)); if (r) { c = r[0]; how = 'name'; } }
  return {c: c || 'other', how, kind, ac: M.acFor(D, c || 'other', k)};
};
M.acFor = function (D, cat, key) {
  const pot = M.potFor(D, cat), A = D.settings.accounts, from = (D.settings.pots || {}).from || ''; if (pot) return D.settings.pots.groups[pot].ac;
  if (key) { const h = M.list(D).find(x => x.d >= from && M.placeKey(x.w) === key && !x.x && M.acct(D, x.ac)); if (h) return h.ac; }
  return A[0] ? A[0].id : null;
};
/* One-tap repeats: places he goes often, lately, and at about this time of day. */
M.often = function (D, now, n) {
  const t = ymd(now), hr = now.getHours(), by = {}; M.list(D).forEach(x => { if (!spent(x) || M.FIXED[x.c] || x.c === 'fees' || x.c === 'cash') return; const g = gap(x.d, t); if (g < 0 || g > 75) return; const k = M.placeKey(x.w); if (!k) return; const h = x.t ? new Date(x.t).getHours() : 12, near = Math.min(Math.abs(h - hr), 24 - Math.abs(h - hr)), p = by[k] || (by[k] = {k, w: x.w, c: x.c, s: 0, n: 0, amts: []}); p.s += Math.exp(-g / 30) * (near <= 2 ? 1.5 : 1); p.n++; p.amts.push(x.a); });
  return Object.values(by).filter(p => p.n > 1).sort((a, b) => b.s - a.s).slice(0, n || 8).map(p => { const a = p.amts.slice(0, 7).sort((x, y) => x - y), same = p.amts[0] === p.amts[1]; return {w: p.w, c: p.c, n: p.n, a: same ? p.amts[0] : a[a.length >> 1], ac: M.acFor(D, p.c, p.k)}; });
};
M.names = function (D, q, n) { const l = q.trim().toLowerCase(); if (!l) return []; const by = {}; M.list(D).forEach(x => { if (x.x) return; const w = x.w || '', k = w.toLowerCase(); if (!k.includes(l)) return; const p = by[k] || (by[k] = {w, n: 0, s: k.startsWith(l) ? 100 : 0}); p.n++; }); return Object.values(by).sort((a, b) => b.s + b.n - a.s - a.n).slice(0, n || 4).map(p => p.w); };

/* ---------- reading typed text: "14 tims", "doordash 32.50 yesterday", "moved 100 to savings", "+1615 pay" ---------- */
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], DOW = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const past = (m, d, t) => { const y = +t.slice(0, 4); let s = inMonth(y, m, d); if (s > t) s = inMonth(y - 1, m, d); return s; };
function readDay(s, t) {                    // -> [day, text without it]
  const cut = m => (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); let m;
  if ((m = s.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/))) return [m[0] > t ? t : m[0], cut(m)];
  if ((m = s.match(/\b(today|tonight|this morning|just now|now)\b/i))) return [t, cut(m)];
  if ((m = s.match(/\b(day before yesterday)\b/i))) return [addD(t, -2), cut(m)];
  if ((m = s.match(/\b(yesterday|yday|last night)\b/i))) return [addD(t, -1), cut(m)];
  if ((m = s.match(/\b(\d{1,2}|a|two|three) (day|week)s? ago\b/i))) { const n = {a: 1, two: 2, three: 3}[m[1].toLowerCase()] || +m[1]; return [addD(t, -n * (/week/i.test(m[2]) ? 7 : 1)), cut(m)]; }
  { const q = s.match(/^(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]* (\d{1,2})\b(?!\.\d)/i); if (q && +q[1] >= 1 && +q[1] <= 31) { const mo = MON.indexOf(q[2].slice(0, 3).toLowerCase()), y = +t.slice(0, 4); if (inMonth(y, mo, +q[3]) > t && inMonth(y, mo, +q[1]) <= t) return [inMonth(y, mo, +q[1]), s.slice(q[1].length).replace(/^ [a-z]+ /i, '')]; } }
  if ((m = s.match(/\b(?:on )?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.? (\d{1,2})(?:st|nd|rd|th)?\b(?!\.\d)/i)) && +m[2] >= 1 && +m[2] <= 31) return [past(MON.indexOf(m[1].slice(0, 3).toLowerCase()), +m[2], t), cut(m)];
  if ((m = s.match(/(?<![\d.,])\b(?:on )?(?:the )?(\d{1,2})(?:st|nd|rd|th)? (jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i)) && +m[1] >= 1 && +m[1] <= 31) return [past(MON.indexOf(m[2].slice(0, 3).toLowerCase()), +m[1], t), cut(m)];
  if ((m = s.match(/\bon the (\d{1,2})(?:st|nd|rd|th)?\b/i)) && +m[1] >= 1 && +m[1] <= 31) { const d = dt(t); let q = inMonth(d.getFullYear(), d.getMonth(), +m[1]); if (q > t) q = inMonth(d.getFullYear(), d.getMonth() - 1, +m[1]); return [q, cut(m)]; }
  if ((m = s.match(/(?:\b(?:on|last) (sun|mon|tue|wed|thu|fri|sat)[a-z]*\b|\b(sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)(?:day|nesday|sday|rsday|urday)?$|^(sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)(?:day|nesday|sday|rsday|urday)?(?= \$?\d))/i))) { const w = DOW.indexOf((m[1] || m[2] || m[3]).slice(0, 3).toLowerCase()), now = dt(t).getDay(); let b = (now - w + 7) % 7; if (!b && /last/i.test(m[0])) b = 7; return [addD(t, -b), cut(m)]; }
  if ((m = s.match(/\b(\d{1,2})\/(\d{1,2})\b(?!\/)/)) && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31) return [past(+m[1] - 1, +m[2], t), cut(m)];
  return [null, s];
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function readAcct(D, s, lead) {              // an account named after "from", "to", "with"...
  const A = D.settings.accounts, tries = []; A.forEach(a => { const n = a.name.toLowerCase(), f = n.split(/[\s&]+/)[0]; tries.push([n, a.id]); if (f.length > 2 && A.filter(b => b.name.toLowerCase().split(/[\s&]+/)[0] === f).length === 1) tries.push([f, a.id]); if (a.type === 'credit') tries.push(['card', a.id], ['credit card', a.id], ['credit', a.id]); });
  tries.sort((a, b) => b[0].length - a[0].length);
  for (const [n, id] of tries) { const m = s.match(new RegExp('\\b(?:' + lead + ') (?:my |the )?' + esc(n) + '(?: account)?(?=$|[\\s,.])', 'i')); if (m) return [id, (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim()]; }
  return [null, s];
}
const cents = s => String(s || '').replace(/(^|[^\d.,])(\d{1,3}(?:\.\d{3})+|\d+),(\d\d)(?!\d|[.,]\d)/g, (m, p, a, c) => p + a.replace(/\./g, '') + '.' + c).replace(/(^|[^\d.\p{L}])\.(?=\d)/gu, '$10.');
M.parse = function (D, text, t) {
  let s = cents(text).replace(/[‘’]/g, "'").replace(/[\u2212\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim(); if (!s) return null;
  let day, f = 'out', x = false, ac = null, o = null; const held = [];
  const hold = re => { s = s.replace(re, m => { held.push(m); return '\u0001' + String.fromCharCode(65 + held.length - 1) + '\u0001'; }); }; hold(/\b7[- \/]?(eleven|11)\b/i); hold(/\b5 guys\b/i); hold(/\bcar2go\b|\b407 etr\b|\bfit4less\b|\bbet365\b/i);
  [day, s] = readDay(s, t);
  if (/^\+/.test(s)) { f = 'in'; s = s.slice(1).trim(); }
  const N = [...s.matchAll(/(-?)(\$ ?)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?![\d\p{L}])( ?(?:\$|(?:bucks|dollars|cad)\b))?/giu)].filter(m => !/[\p{L}\d]/u.test(s[m.index - 1] || ''));
  if (!N.length) return {ok: false, a: null, w: M.titleCase(s.replace(/\u0001(.)\u0001/g, (_, c) => held[c.charCodeAt(0) - 65])), d: day || t, dated: !!day};
  const m = N.find(q => q[2] || q[5]) || N.find(q => q[4]) || (N.length > 1 && N[0].index > 0 ? N[N.length - 1] : N[0]), a = num(m[3] + (m[4] || ''));
  s = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
  if (/\b(moved?|transfer(?:r?ed)?|put|top(?:ped)? up|paid off|pay off)\b/i.test(s) || /^(?:to|from) /i.test(s)) { let q, to, fr; [to, q] = readAcct(D, s, 'to|into|in|up|off'); [fr, q] = readAcct(D, q, 'from'); if (to) { x = true; f = 'out'; o = to; ac = fr && fr !== to ? fr : (D.settings.accounts.find(z => z.id !== to) || {}).id || null; s = ''; } }
  if (!x) {
    const inn = /\b(sent me|gave me|got paid|paid me|pay ?che(?:ck|que)|pay ?day|salary|commission|bonus|income|refund(?:ed)?|deposit(?:ed)?|received|recieved|got|came in|cash ?back|tax return)\b/i; if (inn.test(s) || /^pay$/i.test(s)) f = 'in';
    [ac, s] = readAcct(D, s, 'from|with|on|using|via|into|to'); if (/\be-?transfer from \S/i.test(s)) f = 'in'; s = s.replace(/^(?:i )?(?:just )?(?:spent|paid|bought|buy|got|received|recieved)\b ?/i, '').replace(/^(?:for|at|on|in|from|to|a|an|the) (?=\S)/i, '').replace(/ (?:for|at|on|in|from|to|with)$/i, '').replace(/^(?:for|at|on|in|from|to) (?=\S)/i, '');
  }
  s = s.replace(/\u0001(.)\u0001/g, (_, c) => held[c.charCodeAt(0) - 65]).replace(/^(?:sq|tst|sp|pos) ?\*+ ?/i, '').replace(/(\p{L}{2,}) ?\*+ ?\S.*$/u, '$1').replace(/ #\d+$/, '').replace(/^[\s,.;:*-]+|[\s,;:*-]+$/g, '');
  let w = NICK[s.toLowerCase()] || ''; if (!w && s) { const l = s.toLowerCase(), known = M.list(D).find(q => !q.x && (q.w || '').toLowerCase() === l) || (l.length > 2 ? M.list(D).find(q => !q.x && (q.w || '').toLowerCase().startsWith(l)) : null); w = known ? known.w : /^[A-Za-z]{2,3}$/.test(s) && !/[aeiouy]/i.test(s) ? s.toUpperCase() : s === l || s === s.toUpperCase() ? M.titleCase(l) : s; }
  const g = M.guess(D, w); if (!x && f === 'out' && g.kind === 'in') f = 'in'; const c = x ? 'move' : f === 'in' ? 'income' : g.c;
  if (!ac) ac = f === 'in' ? (D.settings.accounts[0] || {}).id || null : g.ac;
  return {ok: a > 0, a, w: w || (x ? 'Transfer to ' + M.an(D, o) : f === 'in' ? 'Money in' : CATS[c]), c, f, x, ac, ...(o ? {o} : {}), d: day || t, dated: !!day, how: g.how};
};
M.parseMany = function (D, text, t) {
  const out = []; let day = null;
  cents(text).split('\n').forEach(raw => {
    let line = raw.trim(), own = null; if (!line) return; const h = line.match(/^([^:]{3,24}):\s*(.*)$/), head = readDay(h ? h[1] : line, t);
    if (head[0] && !head[1].replace(/[\s,.-]/g, '')) { day = head[0]; if (!h || !h[2]) return; line = h[2]; }
    line.split(/;|,(?!\d{3}(?:\D|$))| and (?=\$?\d)|(?<=(?<!\bfor )(?<![\d.])\$?\d+(?:\.\d\d)?) and (?=.*\d)/i).map(q => q.trim()).filter(Boolean).forEach(q => { const p = M.parse(D, q, t); if (!p) return; if (p.dated) own = p.d; else p.d = own || day || p.d; p.line = q; out.push(p); });
  }); return out;
};

/* ---------- reading a bank page, the text of a screenshot, or a CSV file ---------- */
const NOISE = /^(purchase|pre-?authori[sz]ed.*|pending|posted|completed|processing|interac purchase|debit|credit|visa|mastercard|contactless.*|activity|transactions?|recent( activity| transactions)?|all accounts?|view (all|more)|see (all|more)|show more|search|filter|details|balance|available.*|statement.*|current balance.*|home|move|menu|more|back|done|today's date|cad|description|date|amount|withdrawals?|deposits?|card purchase|in[- ]store|online|\d{1,2}:\d\d( ?[ap]m)?|[·•.,\-–—|>]+)$/i;
const DAYS = /^(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*,? )/i;
const readDate = function (s, t) {          // a line or cell that is only a date
  let q = s.trim().replace(/^(20\d\d-\d\d-\d\d)[T ]\d\d:\d\d.*$/, '$1').replace(DAYS, '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim(), m; if (!q) return null;
  if ((m = q.match(/^(20\d\d)[-\/.](\d{1,2})[-\/.](\d{1,2})$/))) return ok(+m[1], +m[2], +m[3]); if ((m = q.match(/^(20\d\d)(\d\d)(\d\d)$/))) return ok(+m[1], +m[2], +m[3]);
  if ((m = q.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](20\d\d|\d\d)$/))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return +m[1] > 12 || readDate.dayFirst ? ok(y, +m[2], +m[1]) : ok(y, +m[1], +m[2]); }
  if ((m = q.match(/^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?(?: (20\d\d))?$/i)) || (m = q.match(/^(\d{1,2})(?:st|nd|rd|th)?[ -]([a-z]{3,9})\.?(?:[ -](20\d\d|\d\d))?$/i))) { const w = isNaN(+m[1]) ? [m[1], +m[2]] : [m[2], +m[1]], mo = MON.indexOf(w[0].slice(0, 3).toLowerCase()); if (mo < 0) return null; if (m[3]) return ok(+m[3] < 100 ? 2000 + +m[3] : +m[3], mo + 1, w[1]); return w[1] >= 1 && w[1] <= 31 ? past(mo, w[1], t) : null; }
  if (/^(today|yesterday)$/i.test(q)) return /^t/i.test(q) ? t : addD(t, -1); return null;
  function ok(y, mo, d) { return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y > 1999 ? inMonth(y, mo - 1, d) : null; }
};
M.readDate = readDate;
const AMT = /^([+\-−–]?) ?(?:CA)?\$? ?([+\-−–]?)((?:\d{1,3}(?:[, ]\d{3})+|\d+)[.,]\d\d)(-?) ?(?:CAD|CA\$|\$)?(?: ?(CR|DR))?$/i;
const readAmt = s => { const m = s.trim().replace(/^\((.*)\)$/, '-$1').match(AMT); if (!m) return null; const v = num(m[3].replace(/ /g, '')); if (v == null) return null; const neg = /[\-−–]/.test(m[1] + m[2] + m[4]) || /DR/i.test(m[5] || ''), pos = /\+/.test(m[1] + m[2]) || /CR/i.test(m[5] || ''); return {v: Math.abs(v), s: neg ? -1 : pos ? 1 : 0}; };
const INN = /\b(payroll|salary|direct deposit|deposit|e-?transfer (from|received|in)|received|refund|cash ?back|interest (paid|earned)|gst|tax refund|commission|bonus)\b/i, MOVE = /\b(transfer (to|from|in|out)|tfr[- ]?(to|fr)|internet transfer|credit card payment|card payment|payment.{0,12}thank you|internal transfer|between accounts)\b/i;
const BRAND = [[/^uber ?\*? ?eats|ubereats/i, 'Uber Eats'], [/^uber\b/i, 'Uber'], [/^lyft\b/i, 'Lyft'], [/^tim hortons|^tims\b/i, 'Tim Hortons'], [/^mcdonald/i, "McDonald's"], [/^starbucks/i, 'Starbucks'], [/^(amzn|amazon)(?!.*prime)/i, 'Amazon'], [/^amazon.*prime|^prime ?video/i, 'Amazon Prime'], [/^doordash|^dd ?\*/i, 'DoorDash'], [/^skip ?the ?dishes/i, 'SkipTheDishes'], [/^costco gas/i, 'Costco Gas'], [/^costco/i, 'Costco'], [/^wal-?mart/i, 'Walmart'], [/^7.?eleven/i, '7-Eleven'], [/^shell\b/i, 'Shell'], [/^esso\b/i, 'Esso'], [/^petro.?can/i, 'Petro-Canada'], [/^chevron/i, 'Chevron'], [/^dollarama/i, 'Dollarama'], [/^canadian tire/i, 'Canadian Tire'], [/^shoppers drug/i, 'Shoppers Drug Mart'], [/^real cdn|^superstore/i, 'Superstore'], [/^apple\.com/i, 'Apple'], [/^netflix/i, 'Netflix'], [/^spotify/i, 'Spotify'], [/^nayax/i, 'Nayax'], [/^payroll/i, 'Pay']];
const nameOf = (D, raw) => { let w = String(raw || '').replace(/\s+/g, ' ').trim().replace(ETR, '').replace(/^(contactless\s+)?(interac|pos|visa debit|debit|point of sale)( retail)? purchase\s*(-\s*)?(\d+\s*)?(-\s*)?/i, '').replace(/^(?:sq|tst|sp|pos) ?\*+ ?/i, '').replace(/(\p{L}{2,}) ?\*+ ?\S.*$/u, '$1').replace(/\s+#?\d{3,}.*$/, '').replace(/ #\d+$/, '').trim() || 'Purchase'; const b = BRAND.find(q => q[0].test(w)); if (b) w = b[1]; const l = w.toLowerCase(), k = M.placeKey(w), h = M.list(D).find(x => !x.x && k && (M.placeKey(x.w) === k || (k.length > 4 && M.placeKey(x.w).startsWith(k + ' ')))); return NICK[l] || (h ? h.w : w === w.toUpperCase() || w === l ? M.titleCase(l) : w); };
function cells(line, sep) { const out = []; let c = '', q = false; for (let i = 0; i < line.length; i++) { const ch = line[i]; if (q) { if (ch === '"') { if (line[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (ch === sep) { out.push(c.trim()); c = ''; } else c += ch; } out.push(c.trim()); return out; }
const isNum = c => /^\(?[+\-\u2212\u2013]? ?\$? ?[+\-\u2212\u2013]?\d[\d, \u00a0]*([.,]\d{1,2})?[)\-\u2212\u2013]?$/.test(c) && !/^\d{7,}$/.test(c);
function table(text) {                      // rows of a CSV, or null when it is not one
  const L = text.split(/\r?\n/).filter(l => l.trim()); let best = null; for (const sep of ['\t', ';', '|', ',']) { if (sep === ',' && /(?:^|\n)[^"\n]*[a-z]{3,9}\.? \d{1,2}, 20\d\d/i.test(text)) continue; const R = L.map(l => cells(l, sep)), n = R.filter(r => r.length >= 3 && r.some(c => readDate(c, '2100-01-01')) && r.some(isNum)).length; if (n && (!best || n > best.n)) best = {n, R}; }
  if (!best || best.n < Math.max(1, L.length * .4)) return null; const first = best.R.findIndex(r => r.some(c => readDate(c, '2100-01-01'))); return {head: first > 0 ? best.R[first - 1].map(c => c.toLowerCase()) : null, rows: best.R.slice(first).filter(r => r.some(c => readDate(c, '2100-01-01')))};
}
/* Returns possible entries, newest wording kept simple. Nothing is saved here: he ticks what is right. */
M.readBank = function (D, text, t) {
  const out = [], T = table(text), add = (d, name, v, s) => { const inn = s > 0 || (s === 0 && INN.test(name)), move = MOVE.test(name), w = nameOf(D, name), g = M.guess(D, w); if (v > 0) out.push({ok: true, a: v, w, d: d > t ? t : d, f: inn ? 'in' : 'out', x: false, move, c: inn ? 'income' : g.c, ac: inn ? (D.settings.accounts[0] || {}).id || null : g.ac, how: g.how, line: name, dated: true}); };
  if (T) {
    const n = Math.max(...T.rows.map(r => r.length)), col = i => T.rows.map(r => r[i] || ''), H = T.head || [], dates = [], nums = [];
    readDate.dayFirst = false; for (let i = 0; i < n; i++) if (col(i).filter(c => { const m = c.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-]\d{2,4}$/); return m && +m[1] > 12; }).length) readDate.dayFirst = true;
    if (!readDate.dayFirst) { const all = () => T.rows.map(r => r.map(c => /^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$/.test(c) ? readDate(c, t) : null).find(Boolean)).filter(Boolean), late = all().some(d => d > t); if (late) { readDate.dayFirst = true; if (all().some(d => d > t)) readDate.dayFirst = false; } }
    for (let i = 0; i < n; i++) { const c = col(i), full = c.filter(Boolean); if (full.length && full.filter(q => readDate(q, t)).length >= full.length * .6) dates.push(i); else if (full.length && full.filter(isNum).length >= full.length * .85 && !/bal|card|account|cheque|check|ref|solde/.test(H[i] || '')) nums.push(i); }
    const cents = nums.filter(i => col(i).some(c => /\.\d/.test(c))); if (cents.length && cents.length < nums.length) nums.splice(0, nums.length, ...cents);
    const di = dates[0], hit = re => nums.find(i => re.test(H[i] || '')); const gapAt = !T.head && nums.length ? nums[0] - 1 : -1; let deb = hit(/debit|withdraw|money out|paid out|retrait/), cre = hit(/credit|deposit|money in|paid in|d[ée]p[oô]t/), one = hit(/amount|montant|cad|value/);
    if (gapAt > 1 && col(gapAt).every(c => !c) && col(nums[0]).every(c => !/^[-(]/.test(c)) && nums.length > 1) { cre = nums[0]; deb = gapAt; } else if (deb == null && cre == null && one == null) { const pair = nums.length > 1 && T.rows.every(r => !(r[nums[0]] && r[nums[1]] && num(r[nums[0]]) && num(r[nums[1]]))); if (pair) { deb = nums[0]; cre = nums[1]; } else one = nums[0]; }
    const words = []; for (let i = 0; i < n; i++) if (!dates.includes(i) && !nums.includes(i) && !/bal|card|account|cheque|check|ref|status|type|categ/.test(H[i] || '') && col(i).some(c => /[a-z]{2}/i.test(c))) words.push(i); const named = words.filter(i => /desc|merchant|payee|name|details|memo/.test(H[i] || '')), W = named.length ? named : words.slice(0, 2);
    const word = Array.from({length: n}, (_, i) => i).find(i => { const c = col(i).filter(Boolean); return c.length && c.every(q => /^(debit|credit|dr|cr)$/i.test(q)); }), neg = one != null ? col(one).filter(c => /^[-(\u2212\u2013]|\d-$/.test(c)).length : 0, flip = one != null && (neg >= T.rows.length / 2 || col(one).some(c => /^\+/.test(c))) ? 1 : -1;
    T.rows.forEach(r => { const d = readDate(r[di] || '', t); if (!d) return; const name = W.map(i => r[i]).filter(Boolean).join(' '); if (deb != null || cre != null) { const a = num(r[deb] || ''), b = num(r[cre] || ''); if (a) add(d, name, Math.abs(a), -1); else if (b) add(d, name, Math.abs(b), 1); } else { const raw = (r[one] || '').replace(/[\u2212\u2013]/g, '-').replace(/^\((.*)\)$/, '-$1').replace(/^(.*\d)-$/, '-$1'), v = num(raw); if (v) add(d, name, Math.abs(v), word != null && r[word] ? (/^c/i.test(r[word]) ? 1 : -1) : v * flip > 0 ? 1 : -1); } });
    readDate.dayFirst = false; return out;
  }
  let day = t, names = [], amts = []; const seen = [], L = String(text || '').replace(/\u00a0/g, ' ').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const tailDate = s => { const m = s.match(/^(.*?)[\s·•,|-]+((?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*,? )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2}(?:,? 20\d\d)?|20\d\d-\d\d-\d\d|today|yesterday)$/i), d = m && readDate(m[2], t); return d ? [m[1].trim(), d] : [s, null]; };
  /* Apple's text reader sometimes gives a wide list as all the names and then all the amounts. As many of one as of the other belong together in order. Two and two is more often a name with its category, and an amount with the balance. */
  const flush = () => { const N = names, A = amts; names = []; amts = []; if (!N.length || !A.length) { names = N; return; } if (N.length === A.length && (A.length > 2 || A.length === 2 && A.every(q => q.s < 0))) N.forEach((q, i) => add(q.d || q.day, q.w, A[i].v, A[i].s)); else { add(N[0].d || A[0].day, N[0].w, A[0].v, A[0].s); if (N.length > 1 && A.length > 2) out.lost = (out.lost || 0) + A.length - 1; } };
  L.forEach(l => { const d = readDate(l, t); if (d) { if (amts.length) flush(); day = d; seen.push(d); return; } const only = readAmt(l); if (only) { if (names.length) amts.push(Object.assign(only, {day})); return; } if (NOISE.test(l)) return; if (amts.length) flush();
    const m = l.match(/^(.*?\S)\s+([+\-−–]? ?(?:CA)?\$? ?[+\-−–]?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d\d-?(?: ?(?:CAD|CR|DR))?)$/i); if (m) { const two = m[1].match(/^(.*?\S)\s+([+\-\u2212\u2013]? ?\$? ?[+\-\u2212\u2013]?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d\d)$/); if (two) { m[1] = two[1]; m[2] = two[2]; } const a = readAmt(m[2]), hd = m[1].match(/^((?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*,? )?(?:[a-z]{3,9}\.? \d{1,2}(?:,? 20\d\d)?|\d{1,2}[ -][a-z]{3}(?:[ -]20\d\d)?|20\d\d-\d\d-\d\d|\d{1,2}\/\d{1,2}\/\d{2,4}))\s+(.*)$/i), dd = hd && readDate(hd[1], t), td = tailDate(dd ? hd[2] : m[1]); if (a) { add(dd || td[1] || day, td[0], a.v, a.s); names = []; return; } }
    const td = tailDate(l); if (!/[a-z]{2}/i.test(td[0])) return; if (names.length && td[1] && !names[names.length - 1].d && !td[0]) names[names.length - 1].d = td[1]; else { if (names.length && td[1] && !names[0].d) names[0].d = td[1]; names.push({w: td[0], d: td[1], day}); } }); flush();
  if (L.length && !readDate(L[0], t) && readDate(L[L.length - 1], t) && seen.length === out.length) out.forEach((x, i) => { x.d = seen[i] > t ? t : seen[i]; });
  return out;
};
/* One box for everything: his own short lines, or a paste from the bank. Things already written down come back marked. */
M.readAny = function (D, text, t) {
  const raw = String(text || '').replace(/\u00a0/g, ' '), typed = M.parseMany(D, raw, t), lines = raw.split('\n').filter(l => l.trim()).length, bank = lines > 1 || /[,;\t|].*[,;\t|]/.test(raw) ? M.readBank(D, raw, t) : [], good = typed.filter(x => x.ok).length, isBank = bank.length > 0 && (table(raw) !== null || bank.length > good || (typed.length > good && bank.length >= good && typed.every(x => !x.ok || x.d === t || bank.some(b => b.d === x.d && Math.abs(b.a - x.a) < .005))) || /\$\s?\d+\.\d\d\s*$/m.test(raw) && /^\s*[-+−]?\s?\$?\d+[.,]\d\d\s*(cad)?\s*$/im.test(raw)), L = isBank ? bank : typed, used = {}, all = M.list(D);
  const near = (q, x) => Math.min(...[q.d, q.due, q.pay].filter(Boolean).map(d => Math.abs(gap(d, x.d)))); [0, 1, 4].forEach(w => L.forEach(x => { if (!x.ok || x.dup) return; const hit = all.filter(q => !used[q.id] && Math.abs(q.a - x.a) < .005 && (q.f === 'in') === (x.f === 'in') && (isBank ? near(q, x) <= w : q.d === x.d && M.placeKey(q.w) === M.placeKey(x.w))).sort((a, b) => near(a, x) - near(b, x))[0]; if (hit) { used[hit.id] = 1; x.dup = hit; } }));
  return {bank: isBank, list: L, lost: isBank && bank.lost || 0};
};

/* ---------- search ---------- */
M.find = function (D, o) {
  const q = (o.q || '').trim().toLowerCase(), parts = q ? q.split(/\s+/) : [], A = {}; D.settings.accounts.forEach(a => { A[a.id] = a.name.toLowerCase(); });
  return M.list(D).filter(x => { if (o.kind === 'in' && (x.x || x.f !== 'in')) return false; if (o.kind === 'out' && !spent(x)) return false; if (o.kind === 'move' && !x.x) return false; if (o.cats && !(spent(x) && o.cats.includes(x.c))) return false; if (o.ac && x.ac !== o.ac && x.o !== o.ac) return false; if (o.from && x.d < o.from) return false; if (o.to && x.d > o.to) return false;
    if (!parts.length) return true; const hay = ((x.w || '') + ' ' + (x.x ? 'moved transfer' : x.f === 'in' ? 'income came in' : CATS[x.c] || '') + ' ' + (A[x.ac] || '') + ' ' + (A[x.o] || '') + ' ' + dt(x.d).toLocaleDateString('en-US', {month: 'long', day: 'numeric', weekday: 'long'})).toLowerCase();
    return parts.every(p => { const m = p.match(/^([<>]=?)\$?(\d+(?:\.\d+)?)$/); if (m) { const n = +m[2]; return m[1][0] === '>' ? x.a >= n : x.a <= n; } const d = p.replace(/^\$/, ''); return hay.includes(p) || (/^\d+(\.\d{0,2})?$/.test(d) && (d.includes('.') ? x.a.toFixed(2).startsWith(d) : String(Math.trunc(x.a)) === d)); }); });
};

root.MT = M; if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
/* version 20261229b */
