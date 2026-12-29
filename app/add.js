/* Money Trail: adding, changing and looking at one entry.
   One tall sheet where nothing jumps. From the top: Spent / Came in / Moved, the amount, what it does to the account, his usual places,
   the ticket (where, what for, from, day), Save, and a tray. The tray holds the number pad or a picker; the iPhone keyboard slides over it. */
(function (root) {
'use strict';
const M = root.MT, S = root.MTStore, U = root.MTUI, h = U.h, doc = document, sheet = doc.getElementById('sheet');
const KINDS = {out: 'Spent', in: 'Came in', move: 'Moved'}, WHERE = {out: 'Where', in: 'From whom', move: 'Note'}, FROM = {out: 'From', in: 'Into', move: 'From'};
const LONGEST = 8, MOST = 999999.99;                                 // digits and dollars: as much as fits on one line
const toDigits = a => a > 0 ? String(Math.round(Math.min(a, MOST) * 100)) : '', toDollars = digits => +digits / 100 || 0;

/* ---------- motion ---------- */
const GLIDE = 'cubic-bezier(.22,.9,.28,1)', SPRING = 'cubic-bezier(.3,1.5,.5,1)';
const play = (e, frames, ms, easing) => U.calm() ? null : e.animate(frames, {duration: ms, easing: easing || GLIDE});
/* Change the layout, then let these parts travel from where they were to where they are now. */
function glide(parts, change) {
  const was = parts.map(e => e.getBoundingClientRect()); change();
  parts.forEach((e, i) => {
    const r = e.getBoundingClientRect(), x = was[i].left - r.left, y = was[i].top - r.top;
    if ((x || y) && r.width && was[i].width) play(e, [{transform: `translate(${x}px,${y}px)`}, {transform: 'none'}], 280);
  });
}
const arrive = e => play(e, [{opacity: .2, transform: 'translateY(5px)'}, {opacity: 1, transform: 'none'}], 240);
function say(e, text) { if (e.textContent === text) return; const had = e.textContent; e.textContent = text; if (had) arrive(e); }

/* ---------- what the sheet knows ---------- */
/* p: whatever is known already, in the shape of an entry. old: the entry being changed, with its id.
   st.by says what he picked himself; guesses leave that alone. st.given: the amount was filled in for him, so the next digit starts a new one. */
function begin(p, old) {
  const D = S.D, kind = p.x ? 'move' : p.f === 'in' ? 'in' : 'out', back = p.x && p.f === 'in';      // some old moves are written the other way round
  const st = {kind, old, digits: toDigits(p.a), given: p.a > 0, w: p.w || '', c: p.c, ac: back ? p.o : p.ac, to: back ? p.ac : p.o, d: p.d || M.today(), wait: p.wait};
  /* In an old entry a category nobody chose may still improve with a better name, and the account follows its category unless he once chose another. */
  const usual = old && kind === 'out' && p.ac === M.acFor(D, p.c, M.placeKey(p.w));
  st.by = {kind: !!old, c: kind === 'out' && !!p.c && !(old && p.c === 'other'), ac: old ? !usual : !!st.ac, to: !!st.to || !!old && kind === 'move'};
  if (st.w === plainName(st)) st.w = '';
  think(st); if (old) st.was = JSON.stringify(entry(st)); return st;
}
/* What an entry is called when he does not name it. */
const plainName = st => st.kind === 'move' ? 'Transfer to ' + (M.an(S.D, st.to) || 'somewhere else') : st.kind === 'in' ? 'Money in' : M.CATS[st.c] || M.CATS.other;
/* Guess everything he has not picked himself. */
function think(st) {
  const D = S.D, by = st.by, all = D.settings.accounts, key = M.placeKey(st.w), besides = id => (all.find(a => a.id !== id) || {}).id;
  if (st.kind === 'out') {
    const pot = by.ac && !key && M.pots(D, M.today()).find(p => p.ac === st.ac);                      // opened from an account: start with something it pays for
    if (!by.c) st.c = st.old && M.placeKey(st.old.w) === key ? st.old.c : pot && pot.cats[0] || M.guess(D, st.w).c;
    if (!by.ac) st.ac = M.acFor(D, st.c, key);
  } else if (st.kind === 'in') {
    const last = !by.ac && key && M.list(D).find(x => x.f === 'in' && !x.x && M.acct(D, x.ac) && M.placeKey(x.w) === key);
    if (!by.ac) st.ac = last ? last.ac : (all[0] || {}).id;
  } else {                                                                                            // the way he moved money last time is the best guess for next time
    const last = M.list(D).find(x => x.x && x.f !== 'in' && x.ac !== x.o && M.acct(D, x.ac) && M.acct(D, x.o) && (!by.ac || x.ac === st.ac) && (!by.to || x.o === st.to));
    if (!by.ac) st.ac = last ? last.ac : besides(by.to ? st.to : null);
    if (!by.to) st.to = last ? last.o : besides(st.ac);
  }
}
function entry(st) {
  const move = st.kind === 'move', x = {a: toDollars(st.digits), w: st.w.trim() || plainName(st), c: move ? 'move' : st.kind === 'in' ? 'income' : st.c, d: st.d,
    f: st.kind === 'in' ? 'in' : 'out', x: move, ac: st.ac, t: st.old ? st.old.t : Date.now()};
  if (move && !st.ac) { x.f = 'in'; x.ac = st.to; } else if (move && st.to) x.o = st.to;              // an old move from somewhere he does not track stays that way
  return x;
}

/* ---------- what it does to the money: two short lines and a bar ---------- */
/* A line is a list of words, {n: amount} and {name}. Only a name may be cut short when there is no room. */
const cash = (n, places) => ({n, places}), flat = line => line.map(p => p.name || (p.n != null ? U.cash(p.n, p.places) : p)).join('');
function facts(q, typed) {
  const name = {name: q.name}, was = cash(Math.max(0, q.before)), now = cash(q.now), same = q.now === q.before;
  if (q.card) return q.now <= 0 ? [name, ' owes ', ...(q.before > 0 ? [was, ', then nothing'] : ['nothing'])] : same ? [name, ' owes ', now] : [name, ' owes ', was, ', then ', now];
  return same ? [name, typed && !q.counts ? ' stays at ' : ' has ', now] : [name, ' ', cash(q.before), ' to ', now];
}
/* What the new figure means: is there enough for the bills, how much a day, what is left on the card. */
function meaning(q, x, old) {
  const D = S.D, t = M.today(), c = M.cycle(D, t), until = U.date(c.end), pot = M.pots(D, t).find(p => p.ac === q.id), home = D.settings.accounts[0].id, out = x.f !== 'in' && x.ac === q.id;
  if (q.card) { const free = M.r2(q.lim - q.now); return !q.lim ? {} : free < 0 ? {warn: [cash(-free), ' over its limit']} : {b: [cash(free), ' left on the card']}; }
  if (q.id === home) {
    const T = {settings: D.settings, items: Object.assign({}, D.items)}; if (old) delete T.items[old.id]; if (x.a) T.items._ = x;
    const k = M.billCheck(T, t); if (!k.list.some(w => w.b.ac === home)) return {};
    return k.spare < 0 ? {warn: [cash(-k.spare), ' short for bills before ' + until]} : {b: [cash(k.spare), ' to spare after bills']};
  }
  if (pot && pot.carry) { const rule = out && x.a > 0 && M.waitRule(pot.rule); return {b: [rule && x.a > rule.over ? `Your rule: wait ${rule.hours} hours over $${rule.over}` : 'What you leave here stays for later']}; }
  if (pot && c.real) { const L = M.list(D).filter(z => !old || z.id !== old.id), even = M.daily(x.a ? L.concat([x]) : L, q.id, q.now, c, t), day = even.v; return {b: c.left === 1 ? ['for today, payday is tomorrow'] : [day > 0 && day < 1 ? 'less than $1' : cash(day, 0), even.over ? ' a day from tomorrow' : ' a day until ' + until]}; }
  return out && (M.acct(D, q.id) || {}).type === 'save' ? {b: ['This comes out of your savings']} : {};
}
function effect(st) {
  const D = S.D, x = entry(st), old = st.old, after = M.after(D, x, old), here = after[0], there = after[1], bars = after.map(bar), c = M.cycle(D, M.today());
  if (!here) return {a: ['No account yet'], b: [], bars};
  if (x.a && after.every(q => !q.counts && q.now === q.before)) return {a: ['Already inside the balance you typed,'], b: ['so it stays the same'], bars, quiet: true};
  const name = {name: here.name}, line = facts(here, x.a), second = there && facts(there, x.a);
  if (here.now < 0 && !here.card) {
    const a = here.before < 0 ? [name, ' is ', cash(-here.now), ' below zero'] : [cash(-here.now), ' more than ', name, ' has'];
    return {a, b: second || (here.before === here.now ? [] : ['It has ', cash(here.before), c.real ? ' until ' + U.date(c.end) : '']), bars, warn: true};
  }
  const m = meaning(here, x, old); if (m.warn) return {a: m.warn, b: line, bars, warn: true};
  const from = old && !old.x && old.f !== 'in' && !after.some(q => q.id === old.ac) && M.acct(D, old.ac);
  return {a: line, b: second || (from && M.counts(old, from) ? [cash(old.a), ' goes back to ', {name: from.name}] : m.b || []), bars};
}
/* How full the account is, before and after: of its plan, of the card's limit, or else of the larger of the two. */
function bar(q) {
  const pot = M.pots(S.D, M.today()).find(p => p.ac === q.id), room = q.card ? q.lim : Math.max(pot && !pot.carry ? pot.plan : 0, q.before, q.now);
  const part = v => room > 0 ? Math.max(0, Math.min(1, (q.card ? q.lim - v : v) / room)) : 0;
  return {hue: U.hueAc(q.id), was: part(q.before), now: part(q.now), warn: q.card ? q.now > q.lim : q.now < 0, none: q.card && !q.lim};
}

/* ---------- the amount ---------- */
/* Every digit keeps its own element, so it can travel from the small cents into the big dollars as more digits push in. */
function numerals() {
  const box = h('span.ad-num.big'), shown = new Map(); let round = 0;
  /* '768' becomes $ 7 . 6 8, each with a key that stays with it. Zeros he did not type are ghosts. */
  function glyphs(digits) {
    const all = digits.padStart(3, '0'), ghosts = all.length - digits.length, out = [{key: '$', ch: '$', ghost: !digits}];
    [...all].forEach((ch, i) => {
      const left = all.length - i, cents = left <= 2;
      if (left === 2) out.push({key: '.', ch: '.', ghost: !digits, cents});
      if (i && !cents && (left - 2) % 3 === 0) out.push({key: ',' + left, ch: ','});
      out.push({key: i < ghosts ? 'zero' + left : round + ':' + (i - ghosts), ch, cents, ghost: i < ghosts});
    });
    return out;
  }
  function set(digits, anew) {
    if (anew) round++;
    const next = glyphs(digits), stays = new Set(next.map(g => g.key + g.ch)), frame = box.getBoundingClientRect(), was = new Map(), leaving = [];
    shown.forEach((e, key) => was.set(key, e.getBoundingClientRect()));
    shown.forEach((e, key) => {
      e.getAnimations().forEach(a => a.cancel()); if (stays.has(key + e.textContent)) return;
      const r = was.get(key); shown.delete(key); was.delete(key); if (U.calm()) return;
      e.classList.add('ad-gone'); e.style.left = r.left - frame.left + 'px'; e.style.top = r.top - frame.top + 'px'; leaving.push(e);
    });
    next.forEach(g => { const e = shown.get(g.key) || h('span', {text: g.ch}); e.className = 'ad-g' + (g.cents ? ' ad-cents' : '') + (g.ghost ? ' ad-ghost' : ''); shown.set(g.key, e); });
    const row = next.map(g => shown.get(g.key)), first = !box.firstChild; box.replaceChildren(...row, ...leaving); fit(row, frame.width);
    if (first || U.calm()) return;
    let n = 0;
    next.forEach(g => {
      const e = shown.get(g.key), r = was.get(g.key), q = e.getBoundingClientRect();
      if (!r) e.animate([{transform: 'translateY(55%) scale(.6)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 300, easing: SPRING, delay: 22 * n++, fill: 'backwards'});
      else if (r.left !== q.left || r.top !== q.top) play(e, [{transform: `translate(${r.left - q.left}px,${r.top - q.top}px) scale(${r.height / q.height})`}, {transform: 'none'}], 300, SPRING);
    });
    leaving.forEach(e => { play(e, [{opacity: 1, transform: 'none'}, {opacity: 0, transform: `translateY(${digits ? -35 : 45}%) scale(.8)`}], 170, 'ease-out').onfinish = () => e.remove(); });
  }
  /* A long amount shrinks until it fits on the line. */
  function fit(row, room) {
    box.style.setProperty('--fit', 1); const wide = row[row.length - 1].getBoundingClientRect().right - row[0].getBoundingClientRect().left;
    if (room && wide > room) box.style.setProperty('--fit', room / wide);
  }
  return {el: box, set};
}

/* ---------- what goes in the tray ---------- */
/* The number pad answers the moment a finger lands. A click without a finger (a keyboard, VoiceOver) counts too, but a tap never counts twice. */
function pad(press, clear) {
  const tapped = new Set(); let holding = 0, forget = 0;
  function down(e) {
    const b = e.target.closest('.ad-key'); if (!b || e.button) return;
    clearTimeout(forget); clearTimeout(holding); tapped.add(b); press(b.dataset.k); if (b.dataset.k === 'del') holding = setTimeout(clear, 450);
    play(b.firstChild, [{opacity: 1, transform: 'scale(.94)'}, {opacity: 1, transform: 'none', offset: .3}, {opacity: 0, transform: 'none'}], 460, 'ease-out');
    play(b.lastChild, [{transform: 'none'}, {transform: 'scale(.84)', offset: .22}, {transform: 'none'}], 320);
  }
  const up = () => { clearTimeout(holding); clearTimeout(forget); forget = setTimeout(() => tapped.clear(), 400); };
  const click = e => { const b = e.target.closest('.ad-key'); if (b && !tapped.delete(b)) press(b.dataset.k); };
  const key = (k, name) => h('button.ad-key', {type: 'button', 'data-k': k, 'aria-label': name}, h('i'), k === 'del' ? U.icon('back2') : h('span', {text: k}));
  return h('div.ad-pad', {role: 'group', 'aria-label': 'Number pad', onpointerdown: down, onpointerup: up, onpointercancel: up, onpointerleave: up, onclick: click, onmousedown: e => e.preventDefault()},
    [...'123456789'].map(k => key(k)), key('00', 'Double zero'), key('0'), key('del', 'Delete'));
}
/* Categories stand under the account that pays for them, in that account's colour. */
function categories(now, pick) {
  const D = S.D, P = M.pots(D, M.today()), home = D.settings.accounts[0] || {}, rest = Object.keys(M.CATS).filter(c => !P.some(p => p.cats.includes(c)));
  const groups = P.map((p, i) => ({name: p.name, hue: 'h' + i % 4, cats: p.cats.filter(c => M.CATS[c])}));
  groups.push(P.length ? {name: home.name, hue: 'h4', cats: rest} : {name: 'What was it for?', hue: 'h5', cats: rest});
  const cols = Math.max(3, Math.min(6, Math.floor((U.wide() ? 560 : innerWidth) / (5.2 * parseFloat(getComputedStyle(doc.documentElement).fontSize)))));
  const tile = c => h('button.ad-tile', {type: 'button', 'aria-pressed': String(c === now), 'data-v': c, onclick: () => pick(c)}, U.icon(c), h('span', {text: M.CATS[c]}));
  return h('div.ad-pick.ad-cats', {role: 'group', 'aria-label': 'What was it for?', vars: {'--cols': cols}},
    groups.filter(g => g.cats.length).map(g => h('section.' + g.hue, {vars: {'--n': Math.min(cols, g.cats.length)}}, h('h3', {text: g.name}), h('div', g.cats.map(tile)))));
}
function accounts(name, now, pick) {
  return h('div.ad-pick.ad-accs', {role: 'group', 'aria-label': name}, S.D.settings.accounts.map(a => h('button.ad-acc.' + U.hueAc(a.id),
    {type: 'button', 'aria-pressed': String(a.id === now), 'data-v': a.id, onclick: () => pick(a.id)}, h('b', {text: a.name}), h('small', a.type === 'credit' ? 'owes ' : null, U.amt(M.bal(S.D, a.id))))));
}
/* pick changes the day; leave goes back to the number pad. The date field stays open until he is done with it. */
function days(now, pick, leave) {
  const t = M.today(), as = (d, o) => M.dt(d).toLocaleDateString('en-US', o), near = [0, -1].map(n => M.addD(t, n)), week = [-2, -3, -4, -5, -6].map(n => M.addD(t, n));
  const day = (d, big, small) => h('button.ad-day', {type: 'button', 'aria-pressed': String(d === now), 'data-v': d, 'aria-label': U.day(d), onclick: () => { pick(d); leave(); }}, h('b', {text: big}), h('small', {text: small}));
  const other = e => { const d = e.target.value; if (/^\d{4}-\d\d-\d\d$/.test(d) && d <= t) pick(d); else e.target.value = now; };
  return h('div.ad-pick.ad-days', {role: 'group', 'aria-label': 'Day'},
    h('div.ad-near', near.map(d => day(d, U.day(d), as(d, {weekday: 'short', month: 'short', day: 'numeric'})))),
    h('div.ad-week', week.map(d => day(d, as(d, {day: 'numeric'}), as(d, {weekday: 'short'})))),
    h('label.ad-date' + (now < week[4] ? '.ad-on' : ''), h('span', {text: 'Another day'}), h('input', {type: 'date', max: t, value: now, onchange: other, onblur: leave})));
}

/* ---------- names and habits ---------- */
/* One place keeps one name: a known place is spelled as before, "tims" becomes Tim Hortons, and anything else gets its capitals.
   Reading the name against an empty file tells a nickname from ordinary words. old: the name before, so he can still change only its capitals. */
function tidy(text, old) {
  const w = text.replace(/\s+/g, ' ').trim(), l = w.toLowerCase(); if (!w || old && old.toLowerCase() === l) return w;
  const known = M.list(S.D).find(x => !x.x && (x.w || '').toLowerCase() === l); if (known) return known.w;
  const p = M.parse({settings: {accounts: []}, items: {}}, '1 ' + w, M.today()), full = p && p.ok && !p.x && p.w !== M.CATS[p.c] && p.w !== 'Money in' ? p.w : '', words = l.split(' ');
  if (full && (full.toLowerCase() === l || !full.toLowerCase().split(' ').some(q => words.includes(q)))) return full;
  return w === l ? M.titleCase(w) : w;
}
/* The newest entry of each kind of income, and of each way he moves money. */
function newest(match, key) { const seen = {}; M.list(S.D).forEach(x => { if (match(x) && !seen[key(x)]) seen[key(x)] = x; }); return Object.values(seen).slice(0, 6); }
const usualIncome = () => newest(x => x.f === 'in' && !x.x && M.placeKey(x.w), x => M.placeKey(x.w));
const usualMoves = () => newest(x => x.x && x.f !== 'in' && M.acct(S.D, x.ac) && M.acct(S.D, x.o), x => x.ac + ' ' + x.o);
/* The categories he uses most, with the guess in front. */
function usualCategories(first) {
  const n = {}; M.list(S.D).slice(0, 200).forEach(x => { if (M.spent(x)) n[x.c] = (n[x.c] || 0) + 1; });
  return Object.keys(M.CATS).filter(c => c === first || !M.FIXED[c] && c !== 'fees').sort((a, b) => (b === first) - (a === first) || (n[b] || 0) - (n[a] || 0));
}

/* ---------- the sheet ---------- */
let current = null;                                                   // the sheet he is filling in, for the two listeners below
function editor(st, start) {
  const wide = U.wide(), home = () => wide ? {out: 'c', in: 'ac', move: 'to'}[st.kind] : 'pad';       // what the tray shows when he is not picking anything
  let panel = '', before = null, nagging = 0, speaking = 0;

  /* ---- the parts, from the top ---- */
  const kinds = h('div.seg.ad-kinds', {role: 'group', 'aria-label': 'What happened'}, h('i'), Object.keys(KINDS).filter(k => k !== 'move' || st.kind === k || S.D.settings.accounts.length > 1)
    .map(k => h('button', {type: 'button', 'data-k': k, text: KINDS[k], onclick: () => { st.kind = k; st.by.kind = true; think(st); turn(home()); show(); }})));
  const number = wide ? null : numerals(), field = wide ? h('input', {inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00', 'aria-label': 'Amount', maxlength: 80, 'data-first': !start || start === 'pad',
    oninput: () => typeAmount(), onblur: () => { field.value = plainAmount(); show(); }}) : null;
  const amount = wide ? h('label.ad-amount.ad-field.big', '$', h('span', field)) : h('button.ad-amount', {type: 'button', onclick: () => { where.blur(); turn('pad'); show(); }}, number.el);
  const bars = h('div.ad-bars', {'aria-hidden': 'true'}), a = h('p.ad-a'), b = h('p.ad-b'), words = h('div.ad-words', a, b), chips = h('div.chips.ad-chips', {role: 'group'});
  const tile = h('span.ad-kind'), where = h('input.ad-where', {type: 'text', autocomplete: 'off', autocapitalize: 'words', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', maxlength: 80, value: st.w,
    'data-first': start === 'w', oninput: () => { read(where.value); show(); }, onfocus: () => show(), onblur: () => { settle(); show(); }});
  const wipe = h('button.ad-wipe', {type: 'button', 'aria-label': 'Clear', onclick: () => { where.value = ''; read(''); where.focus(); show(); }}, U.icon('close'));
  const cell = (k, name) => h('button.ad-cell', {type: 'button', 'data-k': k, onclick: e => { where.blur(); turn(panel === k ? home() : k, !e.detail); show(); }}, h('small', {text: name}), h('b'));
  const cells = {c: cell('c', 'For'), ac: cell('ac', 'From'), to: cell('to', 'To'), d: cell('d', 'Day')}, ticket = h('div.ad-ticket', h('label.ad-line', tile, where, wipe), h('div.ad-cells', Object.values(cells)));
  /* Tapping a chip or a cell must not close the iPhone keyboard first: the row would change under his finger. */
  const stay = e => { if (!e.target.closest('input,label')) e.preventDefault(); };
  const save = h('button.btn.ad-save', {type: 'button', onclick: () => keep()}), park = h('button.btn.ad-park', {type: 'button', onclick: () => wait()}), act = h('div.ad-act', {onmousedown: stay}, park, save);
  const tray = h('div.ad-tray', {'data-still': true}), lift = h('div.ad-lift'), voice = h('p.sr', {role: 'status'}), top = h('div.ad-box', h('div.ad-top', {onmousedown: stay}, amount, bars, words, chips, ticket, voice));
  const typing = () => doc.activeElement === where;

  /* ---- the tray ---- */
  const panes = {
    pad: () => pad(press, clear),
    c: () => categories(st.c, c => { st.c = c; st.by.c = true; think(st); picked('c'); }),
    ac: () => accounts(FROM[st.kind], st.ac, id => { choose('ac', id); picked('ac'); }),
    to: () => accounts('To', st.to, id => { choose('to', id); picked('to'); }),
    d: () => days(st.d, d => { st.d = d; show(); }, () => picked('d'))
  };
  function turn(name, focus) {
    if (panel === name) return; panel = name; const pane = panes[name](); tray.replaceChildren(pane);
    play(pane, [{opacity: 0, transform: name === home() ? 'scale(.97)' : 'translateY(22px)'}, {opacity: 1, transform: 'none'}], 260);
    if (focus) (pane.querySelector('[aria-pressed=true]') || pane.querySelector('button')).focus();
  }
  /* Back to the number pad. Whoever got here with a keyboard goes back to the cell he came from. */
  function picked(k) { const keys = tray.contains(doc.activeElement) && panel !== home(); turn(home()); if (keys) cells[k].focus(); show(); }
  /* Picking the account that is already on the other side swaps the two, so a move never ends where it started. */
  function choose(side, id) {
    const other = side === 'ac' ? 'to' : 'ac'; if (st.kind === 'move' && st[other] === id) { st[other] = st[side]; st.by[other] = true; }
    st[side] = id; st.by[side] = true; think(st);
  }

  /* ---- typing the amount ---- */
  function press(k) {
    if (typing()) where.blur(); hush(); const digits = (k === 'del' ? st.digits.slice(0, -1) : (st.given ? '' : st.digits) + k).replace(/^0+/, ''), anew = st.given && k !== 'del';
    if (digits.length > LONGEST) return shake(3); Object.assign(st, {digits, given: false, chip: false}); show(anew);
  }
  function clear() { hush(); Object.assign(st, {digits: '', given: false, chip: false}); show(true); }
  const plainAmount = () => st.digits ? U.cash(toDollars(st.digits), 2).slice(1) : '';
  /* On the Mac it is a normal field: 14.20. A letter means he is writing a sentence, so it carries on in Where. */
  function typeAmount() {
    const text = field.value; hush();
    if (/[a-z+]/i.test(text)) { field.value = ''; st.digits = ''; where.value = text; where.focus(); where.setSelectionRange(text.length, text.length); read(text); }
    else Object.assign(st, {digits: toDigits(M.num(text) || 0), given: false, chip: false});
    show();
  }

  /* ---- typing in Where. With no amount yet a whole sentence works: "14 tims yesterday" ---- */
  const SENTENCE = ['kind', 'digits', 'given', 'chip', 'd', 'c', 'ac', 'to'];
  function read(text) {
    const p = before || !st.digits || st.chip ? M.parse(S.D, text, M.today()) : null; hush();
    if (before) { SENTENCE.forEach(k => { st[k] = before[k]; }); st.by = Object.assign({}, before.by); }        // start again from what was there before the sentence
    if (!p || !p.ok) { before = null; st.w = text; if (!st.by.kind) st.kind = text.trim() && M.guess(S.D, text).kind === 'in' ? 'in' : 'out'; think(st); return; }
    if (!before) before = Object.assign({}, st, {by: Object.assign({}, st.by)});
    if (p.x || !st.by.kind) st.kind = p.x ? 'move' : p.f;
    Object.assign(st, {digits: toDigits(p.a), given: true, chip: false, w: p.w}); if (p.dated) st.d = p.d;
    if (p.x) { st.ac = p.ac; st.to = p.o; st.by.ac = st.by.to = true; }
    else if (st.kind === p.f && !st.by.ac) {                                                          // an account he named himself, "with card", stays
      const usual = p.f === 'in' ? (S.D.settings.accounts[0] || {}).id : M.acFor(S.D, p.c, M.placeKey(p.w)); if (p.ac !== usual) { st.ac = p.ac; st.by.ac = true; }
    }
    think(st); if (st.w === plainName(st)) st.w = ''; turn(home());
  }
  /* When he is done typing, the field shows the clean name instead of the sentence. */
  function settle() { if (!before) st.w = tidy(where.value, st.old && st.old.w); before = null; where.value = st.w; think(st); }

  /* ---- the chips: whole purchases while there is no amount, then only places, then whatever fits the letters he types ---- */
  const whole = () => !st.old && (!st.digits || st.chip);
  function take(w, amt) {                                              // a known place, with its usual amount if he has not typed one
    const all = whole() && amt > 0; if (all) Object.assign(st, {digits: toDigits(amt), given: true, chip: true});
    st.w = where.value = w; before = null; think(st); where.blur(); hush(); show(all);
  }
  function offers() {
    const D = S.D, q = typing() ? (before ? st.w : where.value.trim()) : '', key = M.placeKey(st.w), known = w => !!key && M.placeKey(w) === key;
    if (st.kind === 'move') return usualMoves().map(x => ({key: x.ac + ' ' + x.o, icon: 'move', hue: U.hueAc(x.o), text: M.an(D, x.ac) + ' to ' + M.an(D, x.o), a: x.a, on: x.ac === st.ac && x.o === st.to,
      go: () => { st.ac = x.ac; st.to = x.o; st.by.ac = st.by.to = true; take(st.w, x.a); }}));
    if (q) {
      const full = tidy(q), names = M.names(D, q, 8); if (!names.length && full.toLowerCase() !== q.toLowerCase()) names.push(full);
      if (names.length || st.kind === 'in') return names.map(w => { const c = st.kind === 'in' ? 'income' : M.guess(D, w).c; return {key: 'name ' + w, icon: c, hue: c === 'income' ? 'h0' : U.hueCat(c), text: w, on: w.toLowerCase() === q.toLowerCase(), go: () => take(w)}; });
      return usualCategories(M.guess(D, q).c).map(c => ({key: 'for ' + c, icon: c, hue: U.hueCat(c), text: M.CATS[c], on: c === st.c, go: () => { st.c = c; st.by.c = true; think(st); show(); }}));   // a new place: he only has to say what it is
    }
    if (st.kind === 'in') return usualIncome().map(x => ({key: 'in ' + x.w, icon: 'income', hue: 'h0', text: x.w, a: x.a, on: known(x.w), go: () => take(x.w, x.a)}));
    return M.often(D, new Date(), 8).map(p => ({key: 'often ' + p.w, icon: p.c, hue: U.hueCat(p.c), text: p.w, a: p.a, on: known(p.w), go: () => { st.by.c = false; take(p.w, p.a); }}));
  }

  /* ---- everything on screen ---- */
  function show(anew) { const x = entry(st), fx = effect(st); showKind(); showAmount(x, anew); showEffect(fx); showTicket(x); showChips(); showSave(x); speak(x, fx); }
  function showKind() {
    const all = [...kinds.querySelectorAll('button')], at = all.findIndex(n => n.dataset.k === st.kind);
    all.forEach((n, i) => n.setAttribute('aria-pressed', String(i === at))); kinds.style.setProperty('--at', at); kinds.style.setProperty('--n', all.length);
  }
  function showAmount(x, anew) {
    if (!wide) { number.set(st.digits, anew); amount.setAttribute('aria-label', 'Amount ' + U.cash(x.a, 2)); return; }
    if (toDigits(M.num(field.value) || 0) !== st.digits) field.value = plainAmount();                 // leave "14.2" alone while he is typing it
    const text = field.value || '0.00'; field.parentNode.dataset.v = text; amount.style.setProperty('--fit', Math.min(1, 9 / text.length));
  }
  function showEffect(fx) {
    if (!nagging) { line(a, fx.a); line(b, fx.b); words.className = 'ad-words' + (fx.warn ? ' ad-warn' : fx.quiet ? ' ad-quiet' : ''); }
    while (bars.children.length > fx.bars.length) bars.lastChild.remove(); while (bars.children.length < fx.bars.length) bars.append(h('span', h('i'), h('i')));
    fx.bars.forEach((q, i) => { const e = bars.children[i]; e.className = 'ad-bar ' + q.hue + (q.warn ? ' ad-warn' : '') + (q.none ? ' ad-none' : ''); e.style.setProperty('--hi', Math.max(q.was, q.now)); e.style.setProperty('--lo', q.warn ? 0 : Math.min(q.was, q.now)); });
    top.className = 'ad-box ' + (fx.bars[0] ? fx.bars[0].hue : 'h5');
  }
  /* The numbers in a line just change. The line itself only moves when it says something else. */
  function line(e, parts) {
    const text = flat(parts), shape = text.replace(/[\d,.]+/g, ''); if (e.dataset.v === text) return; const had = e.dataset.shape; e.dataset.v = text; e.dataset.shape = shape;
    e.replaceChildren(...parts.map(p => p.n != null ? U.amt(p.n, {places: p.places}) : h('span', {class: p.name ? 'ad-name' : null, text: p.name || p}))); if (had != null && had !== shape) arrive(e);
  }
  function showTicket(x) {
    const icon = U.iconOf(x), hue = U.hue(x), had = tile.dataset.v, D = S.D;
    if (had !== icon + hue) { tile.dataset.v = icon + hue; tile.replaceChildren(U.tile(icon, hue)); if (had) play(tile, [{transform: 'scale(.6)', opacity: .3}, {transform: 'none', opacity: 1}], 320, SPRING); }
    where.placeholder = st.kind === 'out' && !st.digits && !st.old ? 'Where, or \u201c14 tims yesterday\u201d' : WHERE[st.kind]; where.setAttribute('aria-label', WHERE[st.kind]); wipe.hidden = !where.value;
    const now = {c: M.CATS[st.c] || 'Other', ac: M.an(D, st.ac) || 'Somewhere else', to: M.an(D, st.to) || 'Somewhere else', d: U.day(st.d)}, hues = {c: U.hueCat(st.c), ac: U.hueAc(st.ac), to: U.hueAc(st.to), d: ''};
    for (const k in cells) { const e = cells[k]; say(e.lastChild, now[k]); e.className = 'ad-cell ' + hues[k]; e.setAttribute('aria-expanded', String(panel === k && k !== home())); }
    cells.c.hidden = st.kind !== 'out'; cells.to.hidden = st.kind !== 'move'; cells.ac.firstChild.textContent = FROM[st.kind];
    tray.querySelectorAll('[data-v]').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.v === st[panel])));
  }
  function showChips() {
    const list = offers(), key = list.map(c => c.key).join('|'), kids = [...chips.children], amounts = String(whole()), had = chips.dataset.whole;
    const change = () => kids.forEach((e, i) => { e.setAttribute('aria-pressed', String(!!list[i].on)); const n = e.querySelector('.amt'); if (n) n.classList.toggle('ad-off', amounts !== 'true'); });
    chips.dataset.whole = amounts;
    if (chips.dataset.v === key) { if (had !== amounts) glide(kids, change); else change(); return; }
    chips.dataset.v = key; chips.scrollLeft = 0; chips.setAttribute('aria-label', key.startsWith('for ') ? 'What was it for?' : 'Your usual ones');
    chips.replaceChildren(...list.map(c => h('button.chip.ad-chip.' + c.hue, {type: 'button', 'aria-pressed': String(!!c.on), onclick: () => c.go()}, U.icon(c.icon), h('span', {text: c.text}), c.a ? U.amt(c.a, {cls: 'mut' + (amounts === 'true' ? '' : '.ad-off')}) : null)));
    if (had) play(chips, [{opacity: 0}, {opacity: 1}], 200);
  }
  function showSave(x) {
    save.textContent = st.old ? 'Save changes' : x.a ? 'Save ' + U.cash(x.a, 2) : 'Save'; save.classList.toggle('main', x.a > 0);
    const w = waiting(); park.hidden = !w; if (w) park.replaceChildren(U.icon('wait'), 'Wait ' + w.hours + ' hours');
  }
  /* VoiceOver hears the outcome once he pauses, not after every digit. */
  function speak(x, fx) { clearTimeout(speaking); speaking = setTimeout(() => { const text = (x.a ? U.cash(x.a, 2) + '. ' : '') + U.hide(flat(fx.a)) + ' ' + U.hide(flat(fx.b)); if (!nagging && voice.textContent !== text) voice.textContent = text; }, 800); }

  /* ---- saying no, kindly ---- */
  function shake(px) { play(amount, [0, -px, px, -px * .6, px * .4, 0].map(n => ({transform: `translateX(${n}px)`})), 340, 'ease-in-out'); }
  function hush() { clearTimeout(nagging); nagging = 0; }
  function nag(text) { hush(); line(a, [text]); line(b, []); words.className = 'ad-words ad-warn'; voice.textContent = text; shake(7); nagging = setTimeout(() => { nagging = 0; show(); }, 2600); }

  /* ---- saving ---- */
  function finished() {
    settle(); if (!st.digits) { turn(home()); if (wide) field.focus(); return nag('Type the amount first'); }
    if (st.kind === 'move' && st.ac === st.to) return nag('Pick two different accounts'); return entry(st);
  }
  function keep() {
    const x = finished(); if (!x) return; if (st.old) return change(st, x);
    const r = S.put([x], st.wait ? s => { if (Array.isArray(s.waits)) s.waits = s.waits.filter(q => q.id !== st.wait); } : null); U.close(); U.toast(U.saved(x), {undo: r.undo});
  }
  /* His own rule ("wait 72 hours over $100") gets its own button. The purchase then waits on Home instead of being saved. */
  function waiting() {
    const pot = st.kind === 'out' && !st.old && !st.wait && M.pots(S.D, M.today()).find(p => p.ac === st.ac), rule = pot && M.waitRule(pot.rule); return rule && toDollars(st.digits) > rule.over ? rule : null;
  }
  function wait() {
    const rule = waiting(), x = finished(); if (!x || !rule) return; const at = Date.now(), until = U.day(M.ymd(new Date(at + rule.hours * 36e5)));
    const r = S.set(s => { if (!Array.isArray(s.waits)) s.waits = []; s.waits.push({id: S.newId(), w: x.w, a: x.a, c: x.c, ac: x.ac, at, hours: rule.hours}); }); U.close(); U.toast(x.w + ', ' + U.cash(x.a) + ', waits until ' + until + '.', {undo: r.undo});
  }

  /* ---- a real keyboard works too ---- */
  function key(e) {
    const at = e.target, text = at.tagName === 'INPUT'; if (e.metaKey || e.ctrlKey || e.altKey || at.type === 'date') return;
    if (e.key === 'Enter' && at === where && !wide) { e.preventDefault(); where.blur(); }
    else if (e.key === 'Enter' && at.tagName !== 'BUTTON') { e.preventDefault(); keep(); }
    else if (e.key === 'Escape' && panel !== home()) { e.preventDefault(); picked(panel); }
    else if (!wide && !text && /^(\d|Backspace)$/.test(e.key)) { e.preventDefault(); turn('pad'); press(e.key === 'Backspace' ? 'del' : e.key); }
  }
  /* The iPhone keyboard covers the tray and the sheet stays where it is. Only if the keyboard is taller than the tray does the rest move up, to sit just above it. */
  function keyboard() {
    if (wide) return; sheet.style.bottom = sheet.style.maxHeight = ''; const v = root.visualViewport, up = innerHeight - v.height - v.offsetTop, under = sheet.offsetHeight - act.offsetTop - act.offsetHeight - lift.offsetHeight;
    const need = up > 90 ? Math.max(0, Math.round(up + 10 - under)) : 0;
    if (need !== lift.offsetHeight) glide([amount, bars, words, chips, ticket, act], () => { lift.style.height = need + 'px'; }); if (need && typing()) ticket.scrollIntoView({block: 'nearest'});
  }

  turn(!start || start === 'w' || start === 'pad' ? home() : start); show();
  return {title: st.old ? 'Change this entry' : 'Add an entry', right: kinds, tall: true, hold: true, body: [top], foot: [act, tray, lift],
    ready() { doc.getElementById('sheet-title').classList.add('sr'); current = {key, keyboard}; show(); if (wide && doc.activeElement === field) field.select(); },
    done() { current = null; clearTimeout(speaking); hush(); }};
}
doc.addEventListener('keydown', e => { if (current && (sheet.contains(e.target) || e.target === doc.body)) current.key(e); });
if (root.visualViewport) ['resize', 'scroll'].forEach(n => root.visualViewport.addEventListener(n, () => { if (current) current.keyboard(); }));

/* ---------- changing an entry ---------- */
function change(st, x) {
  if (JSON.stringify(x) === st.was) return U.back(); const next = Object.assign({}, st.old, x); if (!x.o) delete next.o;
  /* A corrected category is remembered for that place, for at most 400 places. What he filed there last still wins, so only promise what will really happen. */
  const place = st.w.trim() && x.f === 'out' && !x.x && x.c !== st.old.c ? M.placeKey(x.w) : '', knew = place && M.guess(S.D, x.w).c === x.c;
  const r = S.put([next], place ? s => { if (!s.rules || typeof s.rules !== 'object') s.rules = {}; if (place in s.rules || Object.keys(s.rules).length < 400) s.rules[place] = x.c; } : null);
  U.back(); tell(place && !knew && M.guess(S.D, x.w).c === x.c ? 'Saved. ' + x.w + ' goes under ' + M.CATS[x.c] + ' from now on.' : U.saved(x, 'Saved'), r.undo);
}
/* The page underneath is drawn again after every change, so its message comes a moment later. */
const tell = (text, undo) => setTimeout(() => U.toast(text, {undo}), 60);
const fix = (id, part) => { const x = S.D.items[id]; if (x) { const st = begin(x, Object.assign({}, x, {id})); U.open(() => editor(st, part)); } };

/* ---------- one entry as a page ---------- */
function page(id) {
  const D = S.D, x = D.items[id]; if (!x) return {title: 'This one is gone', body: [h('p.say', {text: 'It was deleted, maybe on your other device.'})]};
  const kind = x.x ? 'move' : x.f === 'in' ? 'in' : 'out', back = kind === 'move' && x.f === 'in', from = back ? x.o : x.ac, to = back ? x.ac : x.o, name = x.w || plainName({kind, to, c: x.c});
  const row = (label, value, part, hue) => h('button.ad-row' + (hue ? '.' + hue : ''), {type: 'button', onclick: () => fix(id, part)}, h('span', {text: label}), h('b', hue ? h('i') : null, value), U.icon('chev'));
  const act = (icon, text, fn, cls) => h('button.ad-do' + (cls || ''), {type: 'button', onclick: fn}, U.icon(icon), h('span', {text}));
  const again = () => U.add({a: x.a, w: x.w, c: x.c, f: kind === 'in' ? 'in' : 'out', x: kind === 'move', ac: from, o: to}), paid = () => U.add({f: 'in', a: x.a, ac: x.ac, w: 'Paid back for ' + name});
  const drop = () => { const r = S.del([id]); U.back(); tell('Deleted ' + name + ', ' + U.cash(x.a) + '.', r.undo); };
  return {title: name, body: [h('div.ad-page',
    h('button.ad-hero', {type: 'button', 'aria-label': 'Amount ' + U.cash(x.a, 2) + '. Change it', onclick: () => fix(id, 'pad')}, U.tile(U.iconOf(x), U.hue(x)), U.amt(x.a, {big: true, cls: 'big'})),
    h('div.ad-rows', row(WHERE[kind], name, 'w'), kind === 'out' ? row('For', M.CATS[x.c] || 'Other', 'c') : null, row(FROM[kind], M.an(D, from) || 'Somewhere else', 'ac', U.hueAc(from)),
      kind === 'move' ? row('To', M.an(D, to) || 'Somewhere else', 'to', U.hueAc(to)) : null, row('Day', U.day(x.d), 'd')),
    kind === 'out' ? visits(x, id) : null)],
  foot: [h('div.ad-dos', act('repeat', 'Add again', again), kind === 'out' ? act('income', 'Someone paid me back', paid) : null, act('trash', 'Delete', drop, '.bad'))]};
}
/* You and this place: the last twelve visits with this one solid, and three figures. For an older entry the twelve around it. */
function visits(x, id) {
  const D = S.D, t = M.today(), p = M.place(D, x.w); if (!p.k || p.n < 2) return null;
  const at = p.visits.findIndex(v => v.id === id), first = at < 12 ? 0 : at - 6, some = p.visits.slice(first, first + 12).reverse(), all = some.map(v => v.a), top = Math.max(...all, p.usual);
  const lap = M.sum(D, M.laps(D, t, 1)[0].start, t).place[p.k], off = M.r2(x.a - p.usual), usual = Math.abs(off) <= Math.max(.5, p.usual * .1);
  const verdict = usual ? 'About what you usually pay' : U.cash(Math.abs(off)) + (off > 0 ? ' more' : ' less') + ' than usual', figure = (v, label) => h('div', U.amt(v), h('small', {text: label}));
  return h('section.ad-place.' + U.hue(x), h('h3', {text: 'You and this place'}), h('p.amt', {text: verdict}),
    h('div.ad-visits', {role: 'img', 'aria-label': `${some.length} visits, from ${U.cash(Math.min(...all))} to ${U.cash(Math.max(...all))}. This one: ${verdict.toLowerCase()}.`, vars: {'--usual': p.usual / top}},
      some.map(v => h('i' + (v.id === id ? '.ad-this' : ''), {vars: {'--v': v.a / top}}))),
    h('div.ad-figs', figure(lap ? lap.a : 0, 'this pay period'), figure(p.total, 'in all, ' + U.n(p.n, 'visit')), figure(p.usual, 'usually')));
}

/* ---------- hold the plus: his four likeliest repeats fan out above it ---------- */
/* Slide onto one and let go to save it, or let go anywhere else to leave it. A plain tap still opens the sheet, and a finger that moves first is only scrolling. */
function holdToRepeat(plus) {
  let timer = 0, from = null, fan = null, on = null, held = false;
  function open() {
    const list = M.often(S.D, new Date(), 4), r = plus.getBoundingClientRect(); if (!list.length) return; held = true; plus.setPointerCapture(from.pointerId); plus.classList.add('ad-held');
    const pills = list.map((p, i) => { const hue = U.hueCat(p.c), e = h('div.ad-again.' + hue, {vars: {'--i': i}}, U.tile(p.c, hue), h('b', {text: p.w}), U.amt(p.a)); e.repeat = p; return e; }).reverse();
    fan = h('div.ad-fan', {'aria-hidden': 'true'}, h('div', {style: `right:${innerWidth - r.right}px;bottom:${innerHeight - r.top + 14}px`}, h('p', {text: 'Slide to one and let go'}), pills)); doc.body.append(fan);
  }
  function close() {
    clearTimeout(timer); from = null; if (!fan) return; const f = fan; fan = on = null; plus.classList.remove('ad-held'); f.classList.add('ad-bye');
    setTimeout(() => f.remove(), U.calm() ? 0 : 200); setTimeout(() => { held = false; }, 400);
  }
  /* A finger hides what it points at, so a pill counts from its left edge to the edge of the screen. */
  function aim(e) {
    const hit = [...fan.querySelectorAll('.ad-again')].find(b => { const r = b.getBoundingClientRect(); return e.clientX > r.left - 12 && e.clientY > r.top - 4 && e.clientY < r.bottom + 5; }) || null;
    if (hit === on) return; if (on) on.classList.remove('ad-on'); on = hit; if (on) on.classList.add('ad-on'); fan.classList.toggle('ad-aim', !!on);
  }
  function save(p) { const x = {a: p.a, w: p.w, c: p.c, d: M.today(), f: 'out', x: false, ac: p.ac, t: Date.now()}, r = S.put([x]); U.toast(U.saved(x), {undo: r.undo}); }
  plus.classList.add('ad-plus');
  plus.addEventListener('pointerdown', e => { if (e.button || U.wide() || !S.D) return; from = e; clearTimeout(timer); timer = setTimeout(open, 260); });
  plus.addEventListener('pointermove', e => { if (fan) aim(e); else if (from && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 10) close(); });
  plus.addEventListener('pointerup', () => { const p = on && on.repeat; close(); if (p) save(p); });
  plus.addEventListener('pointercancel', close); plus.addEventListener('contextmenu', e => e.preventDefault());
  plus.addEventListener('touchmove', e => { if (fan) e.preventDefault(); }, {passive: false});         // the page must not scroll along
  plus.addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); } }, true);
}
doc.addEventListener('DOMContentLoaded', () => holdToRepeat(doc.getElementById('add')));

/* ---------- for every page ---------- */
/* U.add({a, w, c, ac, d, f, x, o}) opens the sheet with anything already known filled in. wait: the id in settings.waits that this purchase settles. */
U.add = p => { if (S.D) { const st = begin(p || {}); U.open(() => editor(st)); } };
U.move = p => { p = p || {}; U.add({x: true, a: p.a, ac: p.from, o: p.to}); };
U.edit = id => { if (S.D && S.D.items[id]) U.open(() => page(id)); else U.toast('That entry is gone'); };
})(window);
/* version 20261229a */
