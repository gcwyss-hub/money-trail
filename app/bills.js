/* Money Trail: bills. The question is "are my bills covered until payday?", and the answer comes first on the card and on the sheet.
   For other pages: U.bills.card(), U.bills.missedCard(), U.bills.open('list' or 'calendar'), U.bill(bill or null, {name, amt, day, ac}). */
(function (root) {
'use strict';
const M = root.MT, S = root.MTStore, U = root.MTUI, I = root.MTIcons, h = U.h, s = U.s;

/* ---------- a picture for every bill ---------- */
/* Drawn like the icons in icons.js: 24 px grid, round ends. A name that file already has wins. */
const MORE = {
  gym: 'M6.6 7.2v9.6M17.4 7.2v9.6M3.6 9.7v4.6M20.4 9.7v4.6M6.6 12h10.8',
  phone: 'M8.6 3.6h6.8a1.9 1.9 0 0 1 1.9 1.9v13a1.9 1.9 0 0 1-1.9 1.9H8.6a1.9 1.9 0 0 1-1.9-1.9v-13a1.9 1.9 0 0 1 1.9-1.9ZM10.8 17.3h2.4',
  music: 'M9.2 17.2V6.4l9.4-2.1v10.8M9.2 9.8l9.4-2.1M6.8 19.6a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8ZM16.2 17.5a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z',
  film: 'M4.8 5h14.4a1.6 1.6 0 0 1 1.6 1.6v8.6a1.6 1.6 0 0 1-1.6 1.6H4.8a1.6 1.6 0 0 1-1.6-1.6V6.6A1.6 1.6 0 0 1 4.8 5ZM10.4 8.5v4.8l4-2.4-4-2.4ZM8.4 19.8h7.2',
  shield: 'M12 3.8l6.8 2.5v5.1c0 4.3-2.8 7.2-6.8 8.7-4-1.5-6.8-4.4-6.8-8.7V6.3L12 3.8ZM9.1 11.9l2.1 2.1 3.8-4',
  bolt: 'M13 3.6 6 13.2h5.2l-.7 7.2 7.5-10h-5.4L13 3.6Z',
  flame: 'M12.2 3.6c.3 3.3 5 5 5 9.9a5.2 5.2 0 0 1-10.4.1c0-2 .9-3.4 2.1-4.4.1 1.5.7 2.3 1.5 2.6-.4-3.1.2-6 1.8-8.2Z',
  drop: 'M12 3.8c3.3 3.9 5.7 6.8 5.7 10a5.7 5.7 0 0 1-11.4 0c0-3.2 2.4-6.1 5.7-10ZM9.3 14.2a2.7 2.7 0 0 0 2.4 2.5',
  wifi: 'M4 9.8a11.5 11.5 0 0 1 16 0M6.9 13a7.3 7.3 0 0 1 10.2 0M9.7 16.1a3.3 3.3 0 0 1 4.6 0M12 19.2v.01',
  bank: 'M4 10h16l-8-5.5L4 10ZM6 10v7.5M10 10v7.5M14 10v7.5M18 10v7.5M4 19.5h16',
  game: 'M8 8h8a4.6 4.6 0 0 1 4.5 3.7l.7 3.9a2.3 2.3 0 0 1-4.1 1.9L15.7 16H8.3l-1.4 1.5a2.3 2.3 0 0 1-4.1-1.9l.7-3.9A4.6 4.6 0 0 1 8 8ZM8.4 10.7v2.6M7.1 12h2.6M15.2 10.9v.01M16.8 12.9v.01',
  book: 'M12 6.7c-1.8-1.3-4.2-1.7-7.6-1.6v12.5c3.4-.1 5.8.3 7.6 1.6 1.8-1.3 4.2-1.7 7.6-1.6V5.1c-3.4-.1-5.8.3-7.6 1.6ZM12 6.7v12.5',
  laptop: 'M5.9 5.6h12.2a1.3 1.3 0 0 1 1.3 1.3v8.3H4.6V6.9a1.3 1.3 0 0 1 1.3-1.3ZM2.8 18.4h18.4',
  hop: 'M4.6 15.8c1.3-5 4.3-7.6 7.9-7.6 2.5 0 4.5 1.3 6 3.7M18.9 7.6v4.5h-4.5M11.9 17.4v.01'
};
for (const k in MORE) if (!I[k]) I[k] = MORE[k];
/* The first line that matches wins, so insurance comes before the car it covers. */
const FIT = [
  ['shield', /insur|\bicbc\b|applecare|warranty|coverage|protection/], ['housing', /\brent\b|mortgage|condo|strata|landlord|apartment/],
  ['gym', /\bgym\b|fitness|goodlife|fit4less|yoga|pilates|crossfit|workout/], ['music', /spotify|music|tidal|deezer|soundcloud|sirius/],
  ['cloud', /cloud|google one|dropbox|onedrive|backup/], ['film', /netflix|disney|crave|prime|youtube|hulu|\bhbo\b|\btv\b|film|movie|cinema|stream/],
  ['wifi', /internet|wi-?fi|broadband|fib(?:re|er)|videotron|\bshaw\b/], ['phone', /phone|mobile|\bcell\b|rogers|\bbell\b|telus|fido|koodo|freedom|virgin|chatr/],
  ['bolt', /hydro|electric|power|energy|utilit/], ['flame', /\bgas\b|enbridge|fortis|heating/], ['drop', /water|sewer/],
  ['transport', /\bcar\b|\bauto\b|lease|parking|transit|tesla|\bev\b|vehicle|presto|compass|charging/], ['dinners', /meal|food|grocer|hellofresh|lunch|dinner/],
  ['spark', /claude|chatgpt|openai|gemini|copilot|grok|anthropic|\bai\b/], ['bank', /loan|nslsc|line of credit|\bdebt\b|\btax|\bcra\b|invest/],
  ['card', /credit|\bcard\b|visa|mastercard|amex/], ['health', /health|dental|doctor|therapy|pharma|medic|physio/],
  ['game', /xbox|playstation|nintendo|steam|gam(?:e|ing)\b/], ['book', /\bnews|\btimes\b|audible|kindle|\bbooks?\b|school|tuition|course|college|university/],
  ['laptop', /adobe|canva|capcut|microsoft|office|notion|software|domain|hosting|\bapps?\b/]
];
/* The drawing that fits the name, or its first letter. */
function glyph(b) {
  const l = String(b.name || '').toLowerCase(), k = FIT.find(q => q[1].test(l));
  return k ? U.icon(k[0]) : h('span.bl-abc', {'aria-hidden': 'true', text: (l.match(/[\p{L}\p{N}]/u) || ['?'])[0].toUpperCase()});
}
const tile = (b, hue) => h('span.tile' + (hue ? '.' + hue : ''), glyph(b));

/* ---------- words and small helpers ---------- */
const clip = (t, n) => t.length > n ? t.slice(0, n - 1).trimEnd() + '\u2026' : t, cap = t => t[0].toUpperCase() + t.slice(1);
const nameOf = b => b.name || 'Bill', brief = b => clip(nameOf(b), 30), keyOf = x => x.b.id + ' ' + x.d;
const full = d => M.dt(d).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'}), soon = d => cap(U.in(d)) + ', ' + U.date(d);
const total = l => M.r2(l.reduce((n, x) => n + (+x.b.amt || 0), 0)), billOf = (D, id) => D.settings.bills.find(b => b.id === id);
const down = n => U.amt(Math.floor(n + 1e-9), {places: 0}), up = n => U.amt(Math.ceil(n - 1e-9), {places: 0});       // never promise a dollar that is not there
const firstOf = (y, m) => M.ymd(new Date(y, m, 1, 12)), lastOf = (y, m) => M.ymd(new Date(y, m + 1, 0, 12)), yearOf = d => +d.slice(0, 4), monthOf = d => +d.slice(5, 7) - 1;
const monthName = d => M.dt(d).toLocaleDateString('en-US', yearOf(d) === yearOf(U.today()) || M.gap(U.today(), d) < 200 ? {month: 'long'} : {month: 'long', year: 'numeric'});
/* 'Hide amounts' covers what is on the page; words set as an attribute for a screen reader have to be covered here. */
const hush = U.hide || (t => t), felt = U.tick || (b => b);
/* A change redraws the open sheet a moment later and would wipe the message off it, so the message waits for that. */
const tell = r => setTimeout(() => U.toast(r.text, {undo: r.undo}), 70);

/* ---------- the answer ---------- */
/* Without a payday the next 30 days are the stretch worth checking. */
const ahead = (D, t) => M.cycle(D, t).real ? D : Object.assign({}, D, {settings: Object.assign({}, D.settings, {pay: {every: 'month', next: M.addD(t, 31)}})});
/* Takes an account through its bills by date: null when it can pay them all, otherwise how much is missing, the first bill that fails, how many do, and how many are fine. */
function missing(list, have) {
  let v = have, x = null, n = 0;
  list.forEach(q => { v = M.r2(v - q.b.amt); if (v < 0) { x = x || q; n++; } });
  return v < 0 ? {by: -v, x, n, fine: list.length - n} : null;
}
/* Everything the card, the picture and the sheet say, worked out once so they always agree. */
function answer(D, t) {
  const E = ahead(D, t), L = M.look(E, t), end = M.cycle(E, t).end, real = E === D, ac = L.ac, hues = {}, hue = id => hues[id] || (hues[id] = U.hueAc(id));
  const by = new Map(ac ? [[ac.id, []]] : []), gaps = [];
  L.list.forEach(x => { x.k = 'due'; if (!by.has(x.b.ac)) by.set(x.b.ac, []); by.get(x.b.ac).push(x); });
  by.forEach((list, id) => {
    const a = M.acct(D, id); if (!a) return; const v = M.bal(D, id), q = missing(list, a.type === 'credit' ? (a.lim ? a.lim - v : Infinity) : v);
    if (q) gaps.push(Object.assign(q, {a, own: a === ac})); if (a.type !== 'credit') { let left = v; list.forEach(x => { left = x.left = M.r2(left - x.b.amt); }); }
  });
  /* Bills whose day has passed with nothing written down: if they went through, the balance is lower than it looks. */
  const old = M.missed(D, t), late = ac ? total(old.filter(x => x.b.ac === ac.id)) : 0;
  /* On payday itself the money is still on its way. When it is needed, what the split will leave in the bills account counts, or every payday would start with an alarm. */
  const P = M.payday(D, t), part = ac && P && P.open && !P.landed ? M.split(D, P.amt).find(q => q.ac === ac.id) : null;
  const waits = !!part && (gaps.some(q => q.own) || L.spare < late) && !missing(by.get(ac.id), M.r2(L.have + part.got)), pay = waits ? part.got : 0;
  if (pay) by.get(ac.id).forEach(x => { x.left = M.r2(x.left + pay); });
  const bad = gaps.find(q => !(waits && q.own)) || null, spare = M.r2(L.spare + pay);
  return {D, t, L, ac, hue, end, real, pay, waits, bad, old, late, spare, n: L.list.length, days: Math.max(1, M.gap(t, end)), when: real ? 'before ' + U.date(end) : 'in the next 30 days',
    kind: bad ? 'no' : late && spare < late ? 'maybe' : 'yes'};
}
/* The answer in one sentence, in three parts: what is true, how much, and what older bills nobody answered for would change. */
function sentence(A) {
  const {L, ac, bad, when, n, old, spare, late} = A, x = L.list[0];
  const went = old.length === 1 ? [brief(old[0].b), ' went through on ', U.date(old[0].d)] : ['the ' + old.length + ' older bills went through'];
  if (bad && !bad.x) return [[bad.a.name, ' is ', U.amt(bad.by), ' below zero']];
  if (bad && bad.a.type === 'credit') return [[bad.a.name, ' has no room for ', brief(bad.x.b), ' on ', U.date(bad.x.d)], [up(bad.by), ' over its limit by then']];
  if (bad) return [['Short ', up(bad.by), ' for ', bad.n > 1 ? bad.n + ' bills, starting with ' : '', brief(bad.x.b), ' on ', U.date(bad.x.d)], bad.own ? bad.fine ? [bad.fine > 1 ? 'The ' + bad.fine + ' before it are covered' : 'The one before it is covered'] : null : ['It is paid from ', bad.a.name]];
  if (A.kind === 'maybe') return [['Covered, unless ', went], [down(spare), A.waits ? ' to spare with your pay, short ' : ' to spare now, short ', up(late - spare), ' if so']];
  const or = late ? [', or ', down(spare - late), ' if ', went] : null;
  if (A.waits) return [['Covered once your pay lands'], [down(spare), ' to spare ', when], or];
  if (!n) return [['No bills left ', when], ac ? [down(L.have), ' in ', ac.name] : null, or];
  return [n === 1 ? [brief(x.b), ' on ', U.date(x.d), ' is covered'] : [n === 2 ? 'Both' : 'All ' + n, ' bills ', when, ' are covered'], [spare < 1 ? 'Nothing' : down(spare), ' to spare'], or];
}
const mark = A => h('span.bl-mark.' + ({no: 'bad', maybe: 'warn'}[A.kind] || 'good'), U.icon({no: 'warn', maybe: 'wait'}[A.kind] || 'check'));
/* The way out when money is short. The smallest savings account that is big enough is filled in; he can still pick another. */
function cover(A) {
  if (!A.bad) return null; const {a, by} = A.bad;
  const from = A.D.settings.accounts.filter(q => q.id !== a.id && q.type !== 'credit').map(q => ({id: q.id, v: M.bal(A.D, q.id), save: q.type === 'save' ? 1 : 0})).filter(q => q.v >= by).sort((p, q) => q.save - p.save || p.v - q.v)[0];
  return U.btn('main.bl-cover', h('span', a.type === 'credit' ? 'Pay ' : 'Move ', U.amt(by), ' to ', clip(a.name, 20)), () => U.move({to: a.id, from: from ? from.id : undefined, a: by}), 'move');
}

/* ---------- what became of a bill ---------- */
/* Every bill between two days with its state: due, ask (its day has passed and nothing is written down), old (the same, but the balance typed since then already counts it), paid (x.e is the entry) or skip.
   M.due says which ones are open. The entry behind the others is found by the same rule, or by its name when another amount was paid. */
function between(D, t, from, to) {
  const open = new Set(M.due(D, from, to).map(keyOf)), done = D.settings.billDone || {}, used = new Set(), out = [];
  const near = M.list(D).filter(x => M.spent(x) && (x.bill || x.d >= M.addD(from, -4) && x.d <= M.addD(to, 4)));
  for (let y = yearOf(from), m = monthOf(from); firstOf(y, m) <= to; m++) D.settings.bills.forEach(b => {
    if (!(b.day >= 1)) return; const d = M.inMonth(y, m, b.day); if (d >= from && d <= to && !(b.from && d < b.from)) out.push({b, d});
  });
  out.sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : 0).forEach(x => {
    const {b, d} = x, a = M.acct(D, b.ac), far = e => Math.abs(M.gap(e.due || e.d, d));
    if (open.has(keyOf(x))) { x.k = d >= t ? 'due' : a && a.balAt && d > a.balAt ? 'ask' : 'old'; return; }
    x.e = M.paidBy(near, b, d) || near.filter(e => !used.has(e.id) && !(e.bill && billOf(D, e.bill)) && (e.ac === b.ac || e.w === b.name) && far(e) <= 4 && (Math.abs(e.a - b.amt) <= Math.max(.02, b.amt * .02) || e.w === b.name)).sort((p, q) => far(p) - far(q))[0];
    if (x.e) used.add(x.e.id); x.k = x.e ? 'paid' : done[b.id] === d ? 'skip' : 'old';
  });
  return out;
}

/* ---------- the runway ---------- */
/* The bills account as a flight of steps from today to payday: one column is one day, a bill is a step down, and each bill stands on its day as a dot.
   It is drawn in real pixels, so it measures itself first, and draws again when its width changes. */
let serial = 0;
function runway(A, big, onDay, fresh) {
  const {L, t, end, pay, ac, hue, days: n} = A, start = L.have, id = 'bl-g' + ++serial;
  const days = Array.from({length: n}, (_, i) => ({d: M.addD(t, i), v: 0, list: []}));
  L.list.forEach(x => days[M.gap(t, x.d)].list.push(x));
  let k = 0, v = start; days.forEach(q => { while (k < L.steps.length && L.steps[k].d <= q.d) v = L.steps[k++].v; q.v = M.r2(v + pay); });
  const low = days.reduce((a, q) => q.v < a.v ? q : a), falls = low.v < M.r2(start + pay);
  const finding = (ac ? ac.name : 'Account') + ' from today to ' + (A.real ? 'payday, ' : '') + U.date(end) + ': ' + U.cash(start) + ' now' + (falls ? ', lowest ' + U.cash(low.v) + ' on ' + U.date(low.d) : ', and no bill leaves it') + '.';
  const sky = h('div.bl-sky'), axis = h('div.bl-axis');
  const el = h('div.bl-run.' + (ac ? hue(ac.id) : 'h4') + (big ? '.bl-large' : ''), Object.assign({'aria-label': hush(finding)}, big ? {role: 'slider', tabindex: 0, 'aria-valuemin': 0, 'aria-valuemax': n - 1, 'aria-valuenow': 0} : {role: 'img'}), sky, axis);
  const dx = big ? 11 : 7, dy = big ? 8 : 5, r = big ? 3.6 : 2.8, pitch = r * 2 + 1.6;                      // how deep the steps are, and the size of a dot
  let W = 0, X = null, Y = null, at = -1, pill = null, pin = null;

  function draw() {
    W = sky.clientWidth; if (!W) return; const H = sky.clientHeight, lo = Math.min(0, start, low.v), hi = Math.max(start, start + pay, -lo * 2, 1);
    const top = big ? 44 : 30, bot = H - (lo < 0 ? 12 : 1), x0 = 14, x1 = W - (big ? 36 : 30);
    X = i => x0 + (x1 - x0) * i / n; Y = q => top + (hi - q) / (hi - lo) * (bot - top); const zero = Y(0);
    const seg = [{x: -4, v: start}]; days.forEach((q, i) => { if (q.v !== seg[seg.length - 1].v) seg.push({x: X(i), v: q.v}); });
    let front = `M-4 ${zero}`, treads = '', sides = '', pit = '', line = '', under = '';
    const trace = (below, d) => { if (below) under += d; else line += d; };
    seg.forEach((q, i) => {
      const nx = seg[i + 1], e = nx ? nx.x : W + 4, y = Y(q.v), g = Math.min(y, zero), neg = q.v < 0;                    // g: never below the ground
      front += `V${g}H${e}`; trace(neg, `M${q.x} ${y}H${e}`);
      if (q.v > 0) treads += `M${q.x} ${g}H${e}l${dx} ${-dy}H${q.x + dx}Z`; if (neg) pit += `M${q.x} ${zero}H${e}V${y}H${q.x}Z`;
      if (!nx) return; const y2 = Y(nx.v);
      if (q.v > 0 && nx.v < q.v) sides += `M${e} ${g}l${dx} ${-dy}V${Math.min(y2, zero) - dy}l${-dx} ${dy}Z`;
      if (neg === nx.v < 0) trace(neg, `V${y2}`); else { trace(neg, `V${zero}`); trace(!neg, `M${e} ${zero}V${y2}`); }        // through zero: each side in its own colour
    });
    const pile = q => Math.min(q.list.length, Math.max(3, Math.floor((Y(q.v) - 10) / pitch)));
    const dots = days.map((q, i) => q.list.slice(0, pile(q)).map((x, j) => s('circle.bl-dot.' + hue(x.b.ac), {cx: X(i + .5) + dx * .4, cy: Y(q.v) - dy * .4 - r - 1 - j * pitch, r, 'data-i': i})));
    const size = big ? 1.15 : .95, foot = Math.min(Y(days[n - 1].v), zero) - dy * .4, pole = X(n) + dx * .4;
    sky.replaceChildren(s('svg', {width: W, height: H, 'aria-hidden': 'true'},
      s('defs', null, s('linearGradient', {id, x1: 0, y1: Math.min(Y(hi), zero), x2: 0, y2: bot, gradientUnits: 'userSpaceOnUse'}, s('stop.bl-g0', {offset: 0}), s('stop.bl-g1', {offset: 1})),
        s('pattern', {id: id + 'h', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)'}, s('rect.bl-h0', {width: 7, height: 7}), s('rect.bl-h1', {width: 2.4, height: 7}))),
      s('path', {d: front + `V${zero}Z`, fill: `url(#${id})`}), s('path.bl-treads', {d: treads}), s('path.bl-sides', {d: sides}),
      lo < 0 ? [s('path', {d: pit, fill: `url(#${id}h)`}), s('path.bl-zero', {d: `M0 ${zero}H${W}`})] : null, s('path.bl-line', {d: line}), s('path.bl-under', {d: under}),
      A.real ? s('g.bl-flag', {transform: `translate(${pole - 6.2 * size} ${foot - 20.4 * size}) scale(${size})`}, s('path', {d: I.flag})) : null, dots));
    /* The first free height above a stretch of the picture, clear of steps, dots and flag. */
    const air = (l, w) => Math.min(...days.filter((q, i) => X(i + 1) + dx > l && X(i) < l + w).map(q => Math.min(Y(q.v) - pile(q) * pitch, zero)), A.real && l + w > pole - 8 ? foot - 16 * size : zero) - dy - 4;
    label('bl-now' + (start < 0 && !pay ? '.bad' : ''), [big ? U.amt(M.r2(start + pay)) : down(start + pay), pay ? h('small', {text: ' with your pay'}) : big ? h('small', {text: ' now'}) : null], X(0) + 2, 0, (k, l, w) => Math.max(k, air(l, w)));
    /* The lowest point is named in the ground under it when there is room. */
    if (falls) {
      const y = Y(low.v), neg = low.v < 0;
      label('bl-low' + (neg ? '.bad' : ''), [neg ? 'Short ' : 'Lowest ', big ? U.amt(Math.abs(low.v)) : neg ? up(-low.v) : down(low.v), h('small', {text: ' on ' + U.date(low.d)})], X(M.gap(t, low.d) + .5), .5, (k, l, w) => !neg && zero - y > k + 5 ? y + k + 3 : air(l, w));
    }
    if (fresh && !U.calm()) dots.flat().forEach((c, i) => c.animate([{transform: 'translateY(-14px)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 420, delay: 240 + Math.min(i * 40, 300), easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards'})); fresh = false;
    if (big) { pin = h('i.bl-pin'); pill = h('div.bl-pill', {'aria-hidden': 'true'}); sky.append(pin, pill); if (at >= 0) pick(at); }
    scale();
  }
  /* A small label standing on y, kept inside the picture. lean: 0 starts at x, .5 is centred on it. */
  function label(cls, kids, x, lean, y) {
    const e = h('span.' + cls, kids); sky.append(e); const w = e.offsetWidth, k = e.offsetHeight;
    const l = Math.max(10, Math.min(W - w - 10, x - w * lean)); e.style.left = l + 'px'; e.style.top = y(k, l, w) - k + 'px';
  }
  /* The days below the picture: today, payday, and every day with a bill as long as the numbers do not touch. */
  function scale() {
    if (!big) { axis.replaceChildren(h('span', {text: 'Today'}), h('span', {text: (A.real ? 'Payday, ' : '') + U.date(end)})); return; }
    const used = [], put = (text, x, cls, i) => {
      const e = h('span' + (cls ? '.' + cls : ''), {text, 'data-i': i}); axis.append(e); const w = e.offsetWidth, l = Math.max(10, Math.min(W - w - 10, x - w / 2));
      if (used.some(u => l < u[1] + 5 && l + w > u[0] - 5)) e.remove(); else { e.style.left = l + 'px'; used.push([l, l + w]); }
    };
    axis.replaceChildren(); put('Today', X(.5), '', 0); put(A.real ? 'Payday' : U.date(end), X(n) + 8, 'go'); days.forEach((q, i) => { if (i && q.list.length) put(String(+q.d.slice(8)), X(i + .5), '', i); });
  }
  /* A finger, a mouse or the arrow keys are on day i: the pill says what is left, and the bills of that day light up. -1 lets go. */
  function pick(i) {
    const q = days[i], come = at < 0; at = i; el.classList.toggle('held', i >= 0); el.querySelectorAll('.lit').forEach(e => e.classList.remove('lit')); if (onDay) onDay(q ? q.d : null); if (!q) return;
    const names = q.list.map(x => brief(x.b)), x = X(i + .5), left = U.cash(Math.abs(q.v), 2), word = q.v < 0 ? ' short' : ' left';
    pill.classList.toggle('bad', q.v < 0); pill.replaceChildren(h('b', U.date(q.d), ', ', h('span.amt', {text: left}), word), h('small', {text: !names.length ? 'No bill' : names.length > 2 ? names.slice(0, 2).join(', ') + ' and ' + (names.length - 2) + ' more' : names.join(' and ')}));
    const l = Math.max(8, Math.min(W - pill.offsetWidth - 8, x - pill.offsetWidth / 2));
    [pill, pin].forEach(e => { if (come) e.style.transition = 'none'; }); pill.style.transform = `translateX(${l}px)`; pin.style.transform = `translate(${x}px,${Y(q.v)}px)`; pin.style.setProperty('--up', Y(q.v) - pill.offsetHeight + 'px'); if (come) { pin.getBoundingClientRect(); [pill, pin].forEach(e => { e.style.transition = ''; }); }
    el.querySelectorAll(`[data-i="${i}"]`).forEach(e => e.classList.add('lit')); el.setAttribute('aria-valuenow', i); el.setAttribute('aria-valuetext', hush(full(q.d) + ', ' + left + word + (names.length ? '. ' + names.join(', ') : '')));
  }
  if (big) {
    const dayAt = e => Math.max(0, Math.min(n - 1, Math.floor((e.clientX - sky.getBoundingClientRect().left - X(0)) / (X(n) - X(0)) * n))), go = e => { const i = dayAt(e); if (i !== at) pick(i); };
    let g = null, rest = 0; const leave = ms => { clearTimeout(rest); rest = setTimeout(() => pick(-1), ms); };
    el.addEventListener('pointerdown', e => { clearTimeout(rest); g = {x: e.clientX, y: e.clientY, on: e.pointerType === 'mouse'}; go(e); });
    el.addEventListener('pointermove', e => {
      if (!g) { if (e.pointerType === 'mouse') { clearTimeout(rest); go(e); } return; }
      if (!g.on) { const a = Math.abs(e.clientX - g.x), b = Math.abs(e.clientY - g.y); if (Math.max(a, b) < 6) return; if (b > a) { g = null; pick(-1); return; } g.on = true; el.setPointerCapture(e.pointerId); }     // up and down is scrolling, not reading
      go(e);
    });
    el.addEventListener('pointerup', () => { if (g) leave(1600); g = null; }); el.addEventListener('pointercancel', () => { g = null; pick(-1); }); el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !g) leave(150); });
    el.addEventListener('keydown', e => { const to = {ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: n - 1}[e.key]; if (to == null) return; e.preventDefault(); clearTimeout(rest); pick(Math.max(0, Math.min(n - 1, to))); });
    el.addEventListener('blur', () => pick(-1));
  }
  new ResizeObserver((_, o) => { if (el.isConnected) draw(); else o.disconnect(); }).observe(sky);
  return el;
}

/* ---------- writing things down ---------- */
/* A bill counts as settled up to a day. The day only moves forward, so ticking off an old one never brings a later one back. */
const settle = (q, b, d) => { q.billDone = Object.assign({}, q.billDone); if (!(q.billDone[b.id] >= d)) q.billDone[b.id] = d; };
/* The entry is dated on the bill's own day. An unusual amount (amt) is not recognised as this bill later, so it is ticked off as well; keep makes it the new usual amount. */
function pay(list, amt, keep) {
  const D = U.D(), t = U.today(), now = S.now(), open = x => x.k === 'old' ? !M.paidBy(M.list(D), x.b, x.d) : M.due(D, M.addD(x.d, -8), M.addD(x.d, 8)).some(w => w.b.id === x.b.id && w.d === x.d); list = list.filter(open); if (!list.length) return {text: 'That is already written down.'};
  const out = list.map((x, i) => Object.assign(M.billEntry(D, x, now + i), x.d > t ? {d: t} : null, amt == null ? null : {a: amt}));
  const r = S.put(out, keep ? q => { const b = q.bills.find(z => z.id === list[0].b.id); if (b) b.amt = amt; } : null);
  return {undo: r.undo, text: out.length === 1 ? U.saved(out[0], 'Paid') : out.length + ' bills written down, ' + U.cash(M.r2(out.reduce((n, x) => n + x.a, 0))) + '.'};
}
const skip = x => ({undo: S.set(q => settle(q, x.b, x.d)).undo, text: brief(x.b) + ' is skipped for ' + U.date(x.d) + '.'});
const restore = x => ({undo: S.set(q => { q.billDone = Object.assign({}, q.billDone, {[x.b.id]: M.addD(x.d, -1)}); }).undo, text: brief(x.b) + ' is back on ' + U.date(x.d) + '.'});

/* The small sheet for one bill on one day. */
function act(x) {
  U.open(() => {
    const D = U.D(), t = U.today(), b = billOf(D, x.b.id) || x.b, a = M.acct(D, b.ac), from = a ? (a.type === 'credit' ? 'On ' : 'From ') + a.name : '', done = r => { U.back(); tell(r); };
    const line = (icon, text, tap, on) => U.row({flat: true, icon, a: text, tap, end: on ? U.icon('chev') : null}), change = line('edit', 'Change the bill', () => edit(b, null, 2), true);
    const head = (n, ...say) => h('div.bl-one', tile(b, U.hueAc(b.ac)), U.amt(n, {big: true, cls: 'big'}), say.map(q => q ? h('p.say', q) : null));
    if (x.k === 'paid') return {title: nameOf(b), body: [head(x.e.a, 'Paid on ' + full(x.e.d), from), h('div.bl-acts', line('list', 'See the entry', () => U.edit(x.e.id), true), change)]};
    if (x.k === 'skip') return {title: nameOf(b), body: [head(b.amt, 'Skipped on ' + full(x.d), from), h('div.bl-acts', line('undo', 'Put it back', () => done(restore(x))), change)]};
    /* Skipping settles everything up to its day, so a later one can only be skipped after the ones before it. */
    const before = between(D, t, M.addD(t, -40), M.addD(x.d, -1)).find(q => q.b.id === b.id && (q.k === 'due' || q.k === 'ask')), past = x.d < t;
    const more = x.k === 'old' && a && a.balAt ? 'Nothing is written down for it. The balance you typed on ' + U.date(a.balAt) + ' already counts it.' : x.left == null || !a ? from : x.left < 0 ? [a.name + ' is ', U.amt(-x.left), ' short for it'] : ['Leaves ', U.amt(x.left), ' in ' + a.name];
    return {title: nameOf(b), body: [head(b.amt, full(x.d) + ', ' + U.in(x.d), more, before ? 'The one on ' + U.date(before.d) + ' comes first. Once that is paid or skipped, this one can be skipped too.' : null)], foot: [
      U.btn('main', 'Paid', () => done(pay([x])), 'check'),
      h('div.bl-acts', before ? null : [line('cash', 'Paid a different amount', () => other(x), true), line('hop', past ? 'It did not go through' : 'Skip this one', () => done(skip(x)))], change)]};
  });
}
/* Paid, but not the usual amount. */
function other(x) {
  let keep = false, typed = U.cash(x.b.amt).slice(1);
  U.open(() => {
    const field = h('input', {inputmode: 'decimal', enterkeyhint: 'done', autocomplete: 'off', 'aria-label': 'Amount paid', 'data-first': !S.ui.hush, value: typed, oninput: () => { typed = field.value; fit(); wrong.hidden = true; }, onkeydown: e => { if (e.key === 'Enter') save(); }});
    const slot = h('span.bl-fit', field), fit = () => { slot.dataset.v = field.value || '0'; }, wrong = h('p.err.bl-mid', {hidden: true, role: 'alert', text: 'Type what you paid.'});
    const box = h('button.chip', {type: 'button', 'aria-pressed': 'false', onclick: () => { keep = !keep; box.setAttribute('aria-pressed', keep); }}, U.icon('repeat'), 'Use this amount from now on');
    const save = () => { const v = M.num(field.value); if (!(v > 0)) { wrong.hidden = false; field.focus(); return; } const r = v === x.b.amt ? pay([x]) : pay([x], v, keep); U.back(); U.back(); tell(r); }; fit();
    return {title: 'What did you pay?', hold: true, body: [h('label.bl-money.big', '$', slot), h('p.say.bl-mid', nameOf(x.b) + ' is usually ', U.amt(x.b.amt), '.'), h('div.bl-mid', box), wrong], foot: [U.btn('main', 'Paid', save, 'check')], ready: () => field.setSelectionRange(0, 99)};
  });
}

/* ---------- did these go through? ---------- */
/* The answer is saved first and the page redraws itself. Copies of the answered rows then slide away where they stood, and everything below glides up into the gap. */
function leave(rows, yes, group, all, keyboard) {
  const sheet = group.closest('dialog'), box = sheet || document.getElementById('main'), calm = U.calm(), whole = rows.length === group.querySelectorAll('.bl-ask').length && !group.querySelector('.link') || all, gone = whole ? group : rows[0];
  /* What comes after it, level by level: the way down from the page, and its followers counted from the end, because the redraw makes them all anew. */
  const levels = []; for (let n = gone; n !== box; n = n.parentElement) { const path = [], after = []; for (let p = n.parentElement; p !== box; p = p.parentElement) path.unshift([...p.parentElement.children].indexOf(p)); for (let e = n.parentElement.lastElementChild; e !== n; e = e.previousElementSibling) after.push(e.getBoundingClientRect().top); levels.push({path, after}); }
  const host = sheet || document.body, bottom = group.getBoundingClientRect().bottom, zero = sheet ? sheet.getBoundingClientRect() : {left: -scrollX, top: -scrollY}, r = gone.getBoundingClientRect(), index = [...group.querySelectorAll('.bl-ask')].indexOf(rows[0]);
  const ghost = calm ? null : h('div.bl-ghost', {inert: true, 'aria-hidden': 'true', style: `left:${r.left - zero.left}px;top:${r.top - zero.top}px;width:${r.width}px;height:${r.height}px`}, gone.cloneNode(true));
  const seen = new MutationObserver(() => {
    seen.disconnect(); if (keyboard) { const b = box.querySelectorAll('.bl-ask .bl-yes'), next = b[Math.min(index, b.length - 1)] || box.querySelector('h2'); if (next) next.focus({preventScroll: true}); } if (calm) return;
    const out = whole ? [...ghost.querySelectorAll('.bl-ask')] : [ghost.firstChild], step = Math.min(50, 300 / out.length), wait = step * (out.length - 1); host.append(ghost);
    out.forEach((e, i) => { if (yes) { const m = e.querySelector('.tile'); m.className = 'tile bl-ok'; m.replaceChildren(U.icon('check')); } e.animate([{transform: 'none', opacity: 1}, {transform: `translateX(${yes ? 44 : -44}px)`, opacity: 0}], {duration: 220, delay: i * step, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'forwards'}); });
    ghost.animate([{opacity: 1}, {opacity: 0}], {duration: 120, delay: wait + 110, fill: 'forwards'}).onfinish = () => ghost.remove();
    const glide = (e, by) => e.animate([{transform: `translateY(${by}px)`}, {transform: 'none'}], {duration: 400, delay: 110 + wait, easing: 'cubic-bezier(.25,1,.35,1)', fill: 'backwards'});
    levels.forEach(({path, after}) => { const p = path.reduce((e, i) => e && e.children[i], box); if (!p) return; let e = p.lastElementChild; after.forEach(y => { if (!e || e === ghost) return; const by = y - e.getBoundingClientRect().top; if (Math.abs(by) > 1) glide(e, by); e = e.previousElementSibling; }); });
    /* The card is already shorter, so a copy of its floor stays under the rows until they have arrived. */
    const now = !whole && box.querySelector('.card.bl-miss'); if (now) { const floor = h('i.bl-floor'); now.append(floor); glide(floor, bottom - now.getBoundingClientRect().bottom).onfinish = () => floor.remove(); }
  });
  seen.observe(box, {childList: true}); setTimeout(() => seen.disconnect(), 5000);
}
/* The questions, for the card on Home and for the big sheet. After weeks away there can be many, so a long list starts folded. */
let unfolded = false;
function asks(l, hue, level) {
  const some = unfolded || l.length < 9 ? l : l.slice(0, 6);
  const reply = (list, yes) => e => { const group = e.currentTarget.closest('.bl-miss'); leave([...group.querySelectorAll('.bl-ask')].filter(r => list.some(x => r.dataset.k === keyOf(x))), yes, group, list === l, e.detail === 0); tell(yes ? pay(list) : skip(list[0])); };
  return [h(level + '.bl-title', {text: l.length > 1 ? 'Did these go through?' : 'Did this go through?'}), h('p.say', {text: l.length > 1 ? 'Yes writes them down, No skips them.' : 'Yes writes it down, No skips it.'}),
    some.map(x => h('div.row.bl-ask.' + hue(x.b.ac), {'data-k': keyOf(x)}, tile(x.b), h('span.rt', h('b', {text: nameOf(x.b)}), h('small', U.amt(x.b.amt), ' on ' + U.date(x.d))),
      h('button.bl-no', {type: 'button', 'aria-label': 'No, skip ' + nameOf(x.b), onclick: reply([x], false), text: 'No'}), felt(h('button.bl-yes', {type: 'button', 'aria-label': 'Yes, ' + nameOf(x.b) + ' went through', onclick: reply([x], true)}, 'Yes')))),
    some !== l ? U.link('Show ' + (l.length - some.length) + ' more', () => { unfolded = true; U.refresh(); }) : null, l.length > 1 ? felt(U.btn('bl-all', 'Yes to all ' + l.length, reply(l, true), 'check')) : null];
}

/* ---------- rows ---------- */
/* One bill on one day. What it leaves behind is only known until payday, so later ones show nothing there.
   above: what already stands over the row, 'account' or 'day', so it is not said twice. */
function line(A, x, above) {
  const a = M.acct(A.D, x.b.ac), name = !a ? 'no account' : (a.type === 'credit' ? 'on ' : 'from ') + a.name, own = a === A.ac, left = x.left == null ? null : x.left < 0 ? h('small.bad', 'short ', up(-x.left)) : h('small', 'leaves ', down(x.left));
  const state = {paid: () => 'Paid on ' + U.date(x.e.d), skip: () => 'Skipped', ask: () => 'Nothing written down yet', old: () => 'Nothing written down'}[x.k];
  const when = state ? state() : above === 'day' ? cap(name) : x.d > A.end ? U.day(x.d) : soon(x.d), note = above || own ? left : h('small', {text: name});
  return h('button.row.bl-row.' + A.hue(x.b.ac) + '.' + x.k, {type: 'button', 'data-d': x.d, onclick: () => act(x)}, tile(x.b), h('span.bl-in', h('span', h('b', {text: nameOf(x.b)}), U.amt(x.k === 'paid' ? x.e.a : x.b.amt)), h('span' + (note === left ? '' : '.bl-cut'), h('small', {text: when}), note)));
}

/* ---------- the card on Home ---------- */
function card() {
  const D = U.D(), t = U.today(); if (!D.settings.bills.length) return h('section.card.bl-card', invite(D, t, 'h2'));
  const A = answer(D, t), [what, how] = sentence(A), all = A.L.list, fails = A.bad && A.bad.x, next = fails && all.indexOf(fails) > 3 ? all.slice(0, 3).concat(fails) : all.slice(0, 4), more = A.n - next.length;       // the bill that fails is always among them
  return h('section.card.bl-card', h('h2.bl-head', h('button', {type: 'button', onclick: () => open()}, mark(A), h('span', h('b', what), how ? h('small', how) : null), U.icon('chev'))),
    A.ac ? runway(A) : null, cover(A), next.map(x => line(A, x)), more > 0 ? U.link(more + ' more ' + (A.real ? 'before payday' : 'after that'), () => open('list')) : null);
}
function missedCard() {
  const D = U.D(), l = M.missed(D, U.today()), hues = {}; if (!l.length) return null;
  return h('section.card.bl-miss', asks(l, id => hues[id] || (hues[id] = U.hueAc(id)), 'h2'));
}
/* Nothing here yet: say what it would do for him, and offer what already repeats in his entries. */
function invite(D, t, level) {
  return [h('div.bl-keys', {'aria-hidden': 'true'}, ['housing', 'phone', 'music'].map((k, i) => h('i.bl-key.h4', {vars: {'--z': [9, 5, 3][i] + 'px'}}, h('span', U.icon(k))))),
    h(level + '.bl-title', {text: 'Are your bills covered?'}), h('p.say', {text: 'Add them once, and this answers it every day: what is due before payday, and what is left after it.'}), hints(D, t), U.btn(level === 'h2' ? '' : 'main', 'Add a bill', () => edit(), 'plus')];
}
function hints(D, t) {
  const l = M.repeats(D, t).filter(x => x.every === 'month').slice(0, 4); if (!l.length) return null;
  return h('div.bl-hints', h('p.bl-sub', {text: 'These come back every month'}), l.map(x => U.row({lead: tile({name: x.w}, U.hueAc(x.ac)), a: x.w, b: ['Around the ' + U.nth(+x.last.slice(8))], v: U.cash(x.a), say: hush('Add ' + x.w + ', ' + U.cash(x.a) + ' a month'), tap: () => edit(null, {name: x.w, amt: x.a, day: +x.last.slice(8), ac: x.ac}), end: U.icon('plus', 'bl-plus')})));
}

/* ---------- the big sheet ---------- */
let month = '', day = '';                                        // the month and the day he is looking at in the calendar
function open(as) {
  if (as) S.setUI({bills: as}); month = day = '';
  let fresh = true;                                               // only the first time, not after every change
  U.open(() => {
    const D = U.D(), t = U.today(), right = h('button.round', {type: 'button', 'aria-label': 'Add a bill', onclick: () => edit()}, U.icon('plus')); if (!D.settings.bills.length) return {title: 'Bills', body: invite(D, t, 'h3')};
    const A = answer(D, t), [what, how, or] = sentence(A), cal = S.ui.bills === 'calendar', view = h('div.bl-view', cal ? calendar(A) : list(A));
    const light = d => view.querySelectorAll('[data-d]').forEach(e => e.classList.toggle('lit', e.dataset.d === d)), pickView = k => () => { S.setUI({bills: k}); U.redraw(); };
    const body = [h('div.bl-top', mark(A), h('div', h('p.bl-what', what), how ? h('p.say', how, or) : null)), A.ac ? runway(A, true, light, fresh) : null, cover(A),
      h('div.seg', {role: 'group', 'aria-label': 'Show as'}, [['list', 'List'], ['calendar', 'Calendar']].map(([k, n]) => h('button', {type: 'button', 'aria-pressed': String((k === 'calendar') === cal), onclick: pickView(k), text: n}))), view]; fresh = false;
    return {title: 'Bills', tall: true, right, body};
  });
}

/* ---------- as a list ---------- */
function list(A) {
  const {D, t, end, L} = A, y = yearOf(end), m = monthOf(end), rest = lastOf(y, m), all = between(D, t, end, lastOf(y, m + 1)).filter(x => x.k === 'due');
  const parts = [[A.real ? 'Before payday' : 'In the next 30 days', L.list], [(end.slice(8) === '01' ? '' : 'Later in ') + monthName(end), all.filter(x => x.d <= rest)], [monthName(firstOf(y, m + 1)), all.filter(x => x.d > rest)]];
  return [A.old.length ? h('section.bl-miss', asks(A.old, A.hue, 'h3')) : null, parts.filter(([, l], i) => !i || l.length).map(([name, l]) => part(A, name, l)), yearly(A), hints(D, t)];
}
/* One stretch of time, split by the account that pays when there is more than one. */
function part(A, name, l) {
  const ids = [...new Set((A.ac ? [A.ac.id] : []).concat(l.map(x => x.b.ac)))].map(id => [id, l.filter(x => x.b.ac === id)]).filter(q => q[1].length);
  return h('section.bl-part', h('div.bl-sum', h('h3', {text: name}), l.length ? U.amt(total(l)) : null), l.length ? ids.map(([id, q]) => [ids.length > 1 ? h('p.bl-sub.' + A.hue(id), h('i'), h('span', {text: M.an(A.D, id) || 'No account'}), U.amt(total(q))) : null, q.map(x => line(A, x, 'account'))]) : h('p.say', {text: 'Nothing is due.'}));
}
/* What all of them cost in a full month and a year, and which account carries it. */
function yearly(A) {
  const by = {}; A.D.settings.bills.forEach(b => { by[b.ac] = M.r2((by[b.ac] || 0) + (+b.amt || 0)); }); const l = Object.entries(by).sort((a, b) => b[1] - a[1]), sum = M.r2(l.reduce((n, q) => n + q[1], 0));
  return h('section.bl-part.bl-year', h('div.bl-sum', h('h3', {text: 'A full month'}), U.amt(sum)), h('div.bl-split', {'aria-hidden': 'true'}, l.map(([id, v]) => h('i.' + A.hue(id), {style: 'flex-grow:' + v}))), h('ul', l.map(([id, v]) => h('li.' + A.hue(id), h('i'), h('span', {text: M.an(A.D, id) || 'No account'}), U.amt(v)))), h('p.say', U.amt(M.r2(sum * 12), {places: 0}), ' in a year.'));
}

/* ---------- as a calendar ---------- */
/* A month as a tray of keys. The more a day costs the higher its key stands; what is paid lies flat with a tick. */
function calendar(A) {
  const {D, t, L} = A, first = M.months(D)[0] || t.slice(0, 7), lowest = [first, M.addD(t, -366).slice(0, 7)].sort()[1], highest = M.addD(t, 366).slice(0, 7);
  if (!month) month = (L.list[0] ? L.list[0].d : t).slice(0, 7);
  const box = h('div.bl-cal'), shift = by => { const q = M.dt(month + '-01'); return M.ymd(new Date(q.getFullYear(), q.getMonth() + by, 1, 12)).slice(0, 7); }, can = by => by < 0 ? month > lowest : month < highest;

  /* Everything one month shows; also used for the neighbour that follows a finger. */
  function build(ym) {
    const y = +ym.slice(0, 4), m = +ym.slice(5) - 1, from = firstOf(y, m), to = lastOf(y, m), all = between(D, t, from, to), by = {}, pays = {};
    all.forEach(x => { const own = L.list.find(q => q.d === x.d && q.b === x.b); (by[x.d] = by[x.d] || []).push(own || x); });
    if (A.real) for (let d = from; d <= to;) { const c = M.cycle(D, d); if (c.pay >= from) pays[c.pay] = 1; d = c.end; }
    const top = Math.max(1, ...Object.values(by).map(total)), days = +to.slice(8), start = M.dt(from).getDay();
    const best = all.find(x => x.k === 'ask' || x.k === 'due') || all[0], on = day.slice(0, 7) === ym ? day : best ? best.d : t.slice(0, 7) === ym ? t : from;
    const cells = Array.from({length: days}, (_, i) => { const d = ym + '-' + String(i + 1).padStart(2, '0'); return cell(d, by[d] || [], top, pays[d], d === on, i ? null : start + 1); });
    return {y, m, all, by, pays, on, el: h('div.bl-days', {role: 'group', 'aria-label': M.dt(from).toLocaleDateString('en-US', {month: 'long', year: 'numeric'})}, cells)};
  }
  function cell(d, l, top, isPay, on, col) {
    const open = l.filter(x => x.k === 'due' || x.k === 'ask'), ask = l.some(x => x.k === 'ask'), done = l.length > 0 && !open.length, lift = open.length ? 3 + 5 * Math.sqrt(total(open) / top) : isPay ? 3 : 0;
    const word = {due: 'due', ask: 'nothing written down yet', old: 'nothing written down', paid: 'paid', skip: 'skipped'}, say = full(d) + (d === t ? ', today' : '') + (isPay ? ', payday' : '') + (l.length ? '. ' + l.map(x => nameOf(x.b) + ', ' + U.cash(x.b.amt) + ', ' + word[x.k]).join('. ') : '');
    const pics = l.length > 2 ? [glyph(l[0].b), h('small', {text: '+' + (l.length - 1)})] : l.map(x => glyph(x.b));
    return h('button.bl-day' + (l.length ? '.' + A.hue(l[0].b.ac) + '.has' : '') + (done ? '.done' : '') + (isPay ? '.pay' : '') + (d === t ? '.now' : '') + (d < t ? '.past' : ''), {type: 'button', 'data-d': d, 'aria-label': hush(say), 'aria-pressed': String(on), tabindex: on ? 0 : -1, style: `--z:${lift.toFixed(1)}px` + (col ? ';grid-column:' + col : ''), onclick: () => choose(d)},
      h('span', h('b', {text: String(+d.slice(8))}), h('span.bl-pics' + (l.length === 2 ? '.two' : ''), pics), isPay ? U.icon('flag', 'bl-pay') : null, ask ? h('i.bl-badge.warn', {text: '?'}) : done && l.some(x => x.k === 'paid') ? h('i.bl-badge.good', U.icon('check')) : null));
  }
  let cur = null;
  const title = h('h3'), sub = h('p.say'), stage = h('div.bl-stage'), panel = h('div.bl-due', {'aria-live': 'polite'});
  const arrow = by => h('button.round', {type: 'button', 'aria-label': by < 0 ? 'Month before' : 'Next month', onclick: () => turn(by)}, U.icon(by < 0 ? 'back' : 'chev')), prev = arrow(-1), next = arrow(1);
  function show(o) {
    cur = o; stage.replaceChildren(o.el); title.textContent = o.el.getAttribute('aria-label'); sub.replaceChildren(...(o.all.length ? [U.n(o.all.length, 'bill') + ', ', U.amt(total(o.all))] : ['No bills'])); prev.disabled = !can(-1); next.disabled = !can(1); fill();
  }
  function fill() {
    const d = cur.on, l = cur.by[d] || []; panel.replaceChildren(h('div.bl-sum', h('h3', {text: full(d)}), l.length > 1 ? U.amt(total(l)) : h('small.mut', {text: cap(U.in(d))})),
      cur.pays[d] ? U.row({lead: h('span.tile.bl-go', U.icon('flag')), a: 'Payday', b: d < t ? 'Your pay was planned for this day' : 'Your next pay is planned for this day', v: +D.settings.pay.amt > 0 ? U.amt(+D.settings.pay.amt) : null}) : '', ...l.map(x => line(A, x, 'day')), l.length || cur.pays[d] ? '' : h('p.say', {text: 'Nothing is due.'}));
  }
  function choose(d) { day = cur.on = d; stage.querySelectorAll('.bl-day').forEach(e => { const on = e.dataset.d === d; e.setAttribute('aria-pressed', on); e.tabIndex = on ? 0 : -1; }); fill(); panel.scrollIntoView({block: 'nearest', behavior: U.calm() ? 'auto' : 'smooth'}); }
  /* The next month comes in from its side. When a finger already pulled it, it only finishes the way. */
  function turn(by, from, ready) {
    if (!can(by)) return; const old = cur.el, w = stage.offsetWidth + 16; month = shift(by); day = ''; const o = ready || build(month); show(o); if (U.calm()) return;
    const x = from || 0, opt = {duration: from ? 280 : 340, easing: 'cubic-bezier(.22,.8,.24,1)'}; old.classList.add('bl-old'); stage.append(old); old.animate([{transform: `translateX(${x}px)`}, {transform: `translateX(${-by * w}px)`}], opt).onfinish = () => old.remove(); o.el.animate([{transform: `translateX(${x + by * w}px)`}, {transform: 'none'}], opt);
  }
  let g = null;
  stage.addEventListener('pointerdown', e => { if (e.isPrimary) g = {x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, on: false}; });
  stage.addEventListener('pointermove', e => {
    if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.on) { if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return; if (Math.abs(dy) > Math.abs(dx)) { g = null; return; } g.on = true; g.x = e.clientX; stage.setPointerCapture(e.pointerId); return; }
    const by = dx < 0 ? 1 : -1, w = stage.offsetWidth + 16; g.dx = can(by) ? dx : dx * .25;                                       // at the last month it only gives a little
    if (g.by !== by) { if (g.side) g.side.el.remove(); g.by = by; g.side = can(by) ? build(shift(by)) : null; if (g.side) { g.side.el.classList.add('bl-old'); stage.append(g.side.el); } }
    cur.el.style.transform = `translateX(${g.dx}px)`; if (g.side) g.side.el.style.transform = `translateX(${g.dx + by * w}px)`;
  });
  const drop = e => {
    const q = g; g = null; if (!q || !q.on) return; const w = stage.offsetWidth, fast = Math.abs(q.dx) / Math.max(1, e.timeStamp - q.t) > .4; cur.el.style.transform = ''; if (q.side) { q.side.el.remove(); q.side.el.style.transform = ''; q.side.el.classList.remove('bl-old'); }
    if (q.side && e.type === 'pointerup' && (Math.abs(q.dx) > w * .3 || fast && Math.abs(q.dx) > 24)) turn(q.by, q.dx, q.side); else if (q.dx && !U.calm()) cur.el.animate([{transform: `translateX(${q.dx}px)`}, {transform: 'none'}], {duration: 300, easing: 'cubic-bezier(.22,.8,.24,1)'});
  };
  stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);
  stage.addEventListener('keydown', e => {
    const by = {ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7}[e.key]; if (!by) return; e.preventDefault(); const d = M.addD(cur.on, by), way = d.slice(0, 7) > month ? 1 : d.slice(0, 7) < month ? -1 : 0;
    if (way && !can(way)) return; if (way) turn(way); choose(d); const b = stage.querySelector(`[data-d="${d}"]`); if (b) b.focus();
  });
  box.append(h('div.bl-month', prev, h('div', title, sub), next), h('div.bl-week', {'aria-hidden': 'true'}, [...'SMTWTFS'].map(c => h('span', {text: c}))), stage, panel); show(build(month));
  return box;
}

/* ---------- a bill as one sentence ---------- */
/* depth: how many sheets to close after saving, 2 when the small sheet for this bill is underneath. */
function edit(b, pre, depth) {
  const D = U.D(), t = U.today(), accounts = D.settings.accounts, v = {name: '', amt: null, day: null, ac: accounts[0] ? accounts[0].id : ''}; let part = '';
  Object.keys(v).forEach(k => { const q = (b || pre || {})[k]; if (q != null) v[k] = q; });
  const draft = () => Object.assign({id: 'draft'}, b, v), leaveAll = r => { for (let i = 0; i < (depth || 1); i++) U.back(); tell(r); };
  /* What is still missing, in the order he reads it. */
  const lack = () => !v.name.trim() ? 'name' : !(v.amt > 0) ? 'amt' : !v.day ? 'day' : !M.acct(D, v.ac) ? 'ac' : '';
  /* The first day it is due from today on, or from the day it starts. */
  const nextDay = () => { const from = b && b.from > t ? b.from : t; for (let i = 0; i < 2; i++) { const d = M.inMonth(yearOf(from), monthOf(from) + i, v.day); if (d >= from) return d; } };

  U.open(() => {
    const fitted = (o, empty) => { const i = h('input', o), w = h('span.bl-fit', i), fit = () => { w.dataset.v = i.value || empty; }; i.placeholder = empty; i.addEventListener('input', fit); fit(); return [w, i]; };
    const [nameBox, name] = fitted({value: v.name, maxlength: 60, autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'next', 'aria-label': 'Name of the bill', 'data-first': !b && !v.name}, 'what');
    const [amtBox, amt] = fitted({value: v.amt == null ? '' : U.cash(v.amt).slice(1), inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'next', 'aria-label': 'Amount in dollars'}, '0');
    const dayTok = h('button.bl-tok', {type: 'button', onclick: () => turnTo(part === 'day' ? '' : 'day')}), acTok = h('button.bl-tok', {type: 'button', onclick: () => turnTo(part === 'ac' ? '' : 'ac')});
    const nameTok = h('label.bl-tok', nameBox), amtTok = h('label.bl-tok', '$', amtBox), write = h('div.bl-write', h('span', {text: 'Pay'}), nameTok, amtTok, h('span', {text: 'on the'}), dayTok, h('span', {text: 'from'}), acTok);
    const slot = h('div.bl-slot'), facts = h('div.bl-facts', {'aria-live': 'polite'}), word = h('span'), main = U.btn('main', word, () => { const q = lack(); if (q) turnTo(q); else save(); });

    function paint() {
      const a = M.acct(D, v.ac), q = lack(); write.className = 'bl-write ' + (a ? U.hueAc(a.id) : 'h5'); word.textContent = q ? 'Next' : b ? 'Save' : 'Add this bill';
      dayTok.textContent = v.day ? U.nth(v.day) : 'day'; dayTok.setAttribute('aria-label', v.day ? 'On the ' + U.nth(v.day) + ', change the day' : 'Choose the day'); acTok.replaceChildren(h('span', {text: a ? a.name : 'account'})); acTok.setAttribute('aria-label', a ? 'From ' + a.name + ', change the account' : 'Choose the account');
      [[nameTok, v.name.trim()], [amtTok, v.amt > 0], [dayTok, v.day], [acTok, a]].forEach(([e, ok]) => e.classList.toggle('none', !ok)); [[dayTok, 'day'], [acTok, 'ac']].forEach(([e, k]) => { e.setAttribute('aria-expanded', part === k); });
      const when = v.day && nextDay(), l = []; if (when) l.push(h('p.bl-next', (b && b.from > t ? 'Starts on ' : 'Next on ') + full(when), v.amt > 0 ? ['. ', U.amt(M.r2(v.amt * 12)), ' a year.'] : '.')); if (v.day > 28) l.push(h('p.say', {text: 'In shorter months it goes out on the last day.'}));
      if (!q) { const bills = D.settings.bills, A = answer(Object.assign({}, D, {settings: Object.assign({}, D.settings, {bills: b ? bills.map(z => z.id === b.id ? draft() : z) : bills.concat(draft())})}), t), [what, how] = sentence(A); l.push(h('p.bl-then', mark(A), h('span', what, how ? [', ', how] : null, '.'))); }
      facts.replaceChildren(...l);
    }
    /* Each part opens its own way of changing it, right under the sentence. */
    function turnTo(k) {
      part = k === 'day' || k === 'ac' ? k : ''; slot.replaceChildren(...(part === 'day' ? [days()] : part === 'ac' ? [from()] : [])); paint(); if (k === 'name') name.focus(); else if (k === 'amt') amt.focus(); else if (part) { document.activeElement.blur(); const on = slot.querySelector('[aria-pressed=true],[aria-checked=true]') || slot.querySelector('button'); if (on) on.focus({preventScroll: true}); slot.scrollIntoView({block: 'nearest'}); }
    }
    const days = () => h('div.bl-pick', {role: 'group', 'aria-label': 'Day of the month'}, Array.from({length: 31}, (_, i) => h('button', {type: 'button', 'aria-pressed': String(v.day === i + 1), 'aria-label': 'The ' + U.nth(i + 1), onclick: () => { v.day = i + 1; turnTo(''); dayTok.focus({preventScroll: true}); }}, h('span', {text: String(i + 1)}))));
    const from = () => h('div.bl-from', {role: 'radiogroup', 'aria-label': 'Account that pays'}, accounts.map(a => { const n = M.bal(D, a.id); return h('button.' + U.hueAc(a.id), {type: 'button', role: 'radio', 'aria-checked': String(a.id === v.ac), onclick: () => { v.ac = a.id; turnTo(''); acTok.focus({preventScroll: true}); }}, h('i'), h('b', {text: a.name}), h('span' + (n < 0 ? '.bad' : ''), U.amt(n), a.type === 'credit' ? ' owed' : null), U.icon('check')); }));
    name.addEventListener('input', () => { v.name = name.value; paint(); }); amt.addEventListener('input', () => { const n = M.num(amt.value); v.amt = n > 0 ? n : null; paint(); });
    [name, amt].forEach(i => { i.addEventListener('focus', () => { if (part) turnTo(''); if (i === amt) i.setSelectionRange(0, 99); }); i.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (i === name && !(v.amt > 0)) amt.focus(); else main.click(); }); });

    function save() {
      v.name = v.name.trim(); let r; if (!b) r = S.set(q => { q.bills.push(Object.assign({id: 'b' + Date.now().toString(36)}, v)); });
      else {
        /* A new amount, day or account must not bring back a question that is already settled, or a bill that is already paid. */
        const moved = v.amt !== b.amt || v.day !== b.day || v.ac !== b.ac, all = moved ? between(D, t, M.addD(t, -40), M.addD(t, 4)).filter(x => x.b.id === b.id) : [], last = all.filter(x => x.k === 'paid' || x.k === 'skip').pop(), asked = all.some(x => x.k === 'ask');
        r = S.set(q => { const z = q.bills.find(x => x.id === b.id); if (!z) return; Object.keys(v).forEach(k => { if (b[k] !== v[k]) z[k] = v[k]; }); if (last) settle(q, b, last.d); if (moved && !asked) settle(q, b, M.addD(t, -1)); });
      }
      leaveAll({undo: r.undo, text: v.name + (b ? ' is changed: ' : ' is added: ') + U.cash(v.amt) + ' on the ' + U.nth(v.day) + '.'});
    }
    const remove = () => leaveAll({undo: S.set(q => { q.bills = q.bills.filter(x => x.id !== b.id); }).undo, text: brief(b) + ' is removed.'}); paint();
    return {title: b ? 'Change the bill' : 'Add a bill', hold: true, body: [write, slot, facts], foot: [main, b ? U.btn('del', 'Remove this bill', remove, 'trash') : null]};
  });
}

U.bills = {card, open, missedCard};
U.bill = (b, pre) => edit(b, pre);
})(window);
/* version 20261229b */
