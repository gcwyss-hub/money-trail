/* Money Trail: settings, syncing, the first page, catching up after quiet days, the balance check, and one account. */
(function (root) {
'use strict';
const M = root.MT, S = root.MTStore, U = root.MTUI, h = U.h, s = U.s, doc = document;

/* ---------- small pieces ---------- */
const HERE = /iPhone|iPod/.test(navigator.userAgent) ? 'phone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Macintosh/.test(navigator.userAgent) ? 'Mac' : 'device';
Object.assign(root.MTIcons, {person: 'M12 11.6a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4ZM4.8 19.8c.6-3.5 3.4-5.5 7.2-5.5s6.6 2 7.2 5.5', photo: 'M4 5.6h16v12.8H4V5.6ZM4.2 16.2l4.6-4.8 3.6 3.7 2.3-2.2 5 4.7M15.4 9.2v.01', file: 'M6.4 3.8h7.2l4 4v12.4H6.4V3.8ZM13.4 4v4.2h4M9.4 12.2h5.2M9.4 15.6h5.2'});
const acct = id => M.acct(S.D, id), isCard = a => !!a && a.type === 'credit', first = () => S.D.settings.accounts[0] || {id: null, name: ''};
const clock = ms => new Date(ms).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'});
const ago = ms => { const m = Math.floor((Date.now() - ms) / 6e4); return m < 1 ? 'just now' : m < 60 ? U.n(m, 'minute') + ' ago' : 'at ' + clock(ms); };
/* Colours are looked up once for each name, because every lookup adds up the balances of all accounts again. */
const memo = f => { const m = new Map(); return k => { if (!m.has(k)) m.set(k, f(k)); return m.get(k); }; };
const iconFor = a => { const p = M.pots(S.D, U.today()).find(q => q.ac === a.id); return isCard(a) ? 'card' : a.type === 'save' ? 'peak' : p && p.cats[0] ? p.cats[0] : a === first() ? 'bills' : 'cash'; };
const chev = () => U.icon('chev', 'st-chev');
const group = (title, ...rows) => h('section.st-group', title ? h('h3', {text: title}) : null, h('div.st-rows', rows));
/* A row with a name of its own (k), so that a redraw can give it the focus back. */
const row = (k, o) => { const n = U.row(o); n.dataset.k = k; return n; };
const toggle = (k, o, on, tap) => { const n = row(k, Object.assign({}, o, {tap, end: h('i.st-sw')})); n.setAttribute('role', 'switch'); n.setAttribute('aria-checked', String(!!on)); return n; };
const choice = (label, list, now, fn) => h('div.seg', {role: 'group', 'aria-label': label}, list.map(([id, text]) => h('button', {type: 'button', 'data-k': label + id, 'aria-pressed': String(id === now), onclick: () => fn(id), text})));
/* Redrawing a sheet replaces everything in it. What had the focus is found again by its data-k, so keys and VoiceOver stay where they were. */
const steady = make => () => {
  const a = doc.activeElement, k = a && a.dataset && a.dataset.k, v = make(), then = v.ready;
  v.ready = () => { if (then) then(); const n = k && [...doc.querySelectorAll('#sheet [data-k]')].find(e => e.dataset.k === k); if (n) n.focus({preventScroll: true}); };
  return v;
};
/* Saving redraws an open sheet 30 ms later, and that would wipe a message shown at once. */
const tell = (text, o) => setTimeout(() => U.toast(text, o), U.sheetOpen() ? 70 : 0);
/* A field for dollars: the phone's number keys, and a button for 'below zero', which those keys do not have. */
function money(o) {
  const read = () => M.num(f.value.replace(/[\u2212\u2013]/g, '-'));
  const f = h('input.amt', {type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', placeholder: o.hint || '0.00', value: o.value == null ? '' : o.value, 'aria-label': o.label, 'data-k': o.k, 'data-first': o.first, oninput: () => o.input(read(), f.value), onkeydown: e => { if (e.key === 'Enter' && o.enter) { e.preventDefault(); o.enter(); } }});
  const turn = () => { f.value = /^[-\u2212]/.test(f.value) ? f.value.slice(1) : '-' + f.value; f.focus(); o.input(read(), f.value); };
  return h('div.in.st-money', h('span', {text: '$', 'aria-hidden': 'true'}), f, o.minus ? h('button.st-sign', {type: 'button', 'aria-label': 'Switch between above and below zero', onclick: turn, text: '\u00b1'}) : null);
}
const labelled = (text, el) => h('label.field', h('span', {text}), el);

/* ---------- files ---------- */
/* The iPhone share sheet, so it can go to Files or AirDrop. A Mac simply downloads it. Resolves to true when it was kept. */
async function saveFile(text, name) {
  const f = new File([text], name, {type: 'application/json'});
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({files: [f]})) { try { await navigator.share({files: [f]}); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = h('a', {href: URL.createObjectURL(f), download: name, hidden: true}); doc.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
/* The field stays on the page until a file is chosen, because Safari forgets a loose one while the picker is open. */
function pick(accept, fn) { const i = h('input', {type: 'file', accept, hidden: true, onchange: () => { i.remove(); if (i.files[0]) fn(i.files[0]); }}); doc.querySelectorAll('body>input[type=file]').forEach(n => n.remove()); doc.body.append(i); i.click(); }
/* Banks still use an older encoding, which would turn an accent into rubbish. */
const fileText = async f => { const b = await f.arrayBuffer(); try { return new TextDecoder('utf-8', {fatal: true}).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); } };

/* ---------- typed balances ---------- */
/* Saves what the bank says and hands back a way to take it back. */
const typeBalance = (id, v, gap) => S.balance(id, v, gap).undo;
function checked(a) {
  const b = M.basis(S.D, a.id), g = b.at ? M.gap(b.at, U.today()) : 0; if (!b.at) return 'Never checked';
  return 'Checked ' + (g === 0 ? (a.balT ? 'today at ' + clock(a.balT) : 'today') : g === 1 ? 'yesterday' : U.date(b.at)) + (b.n ? `, ${b.n} new` : '');
}
/* 'What does your bank say?' for one account. st = {text, spend} belongs to the caller, so what he typed survives a redraw. */
function bankSays(a, st, after) {
  const now = M.bal(S.D, a.id), owed = isCard(a), everyday = owed || M.pots(S.D, U.today()).some(p => p.ac === a.id), word = h('div.st-gap', {role: 'status'});
  const read = () => M.num(st.text.replace(/[\u2212\u2013]/g, '-')), missing = v => M.r2(owed ? v - now : now - v), spend = () => st.spend == null ? everyday : st.spend;
  const save = () => {
    const v = read(); if (v == null && st.text.trim()) return; const real = v == null ? now : v, gone = missing(real), count = gone > 0 && spend();
    const undo = typeBalance(a.id, real, count ? {a: gone, w: 'Not written down', c: 'other', ac: a.id, f: 'out', x: false} : null); st.text = ''; st.spend = null; after(real, count ? gone : 0, undo);
  };
  const ok = U.btn('slim', 'Same', save); ok.dataset.k = 'ok' + a.id;
  const show = () => {
    const v = read(), gone = v == null ? 0 : missing(v), odd = v == null && !!st.text.trim(); ok.textContent = gone ? 'Save' : 'Same'; ok.classList.toggle('main', !!gone); ok.disabled = odd;
    word.replaceChildren(...(odd ? [h('p.say', {text: 'Type a number, like 264.35.'})] : !gone ? [] : [
      h('p.say', h('b', U.amt(Math.abs(gone), {places: 2}), (gone > 0) === owed ? ' more' : ' less'), ' than your entries say.' + (gone > 0 ? '' : ' Only the balance changes.')),
      gone > 0 ? toggle('spend' + a.id, {a: 'Count it as spending', b: 'Adds \u201cNot written down\u201d to today'}, spend(), e => { st.spend = !spend(); e.currentTarget.setAttribute('aria-checked', String(st.spend)); }) : null].filter(Boolean)));
  };
  show();
  return h('div.st-says', h('div.st-ask', money({k: 'says' + a.id, value: st.text, hint: S.ui.hush ? '' : U.cash(now, 2).replace('$', ''), label: 'What the bank says for ' + a.name, minus: !owed, input: (v, text) => { st.text = text; show(); }, enter: save}), ok), word);
}

/* ---------- the balance check ---------- */
U.check = function () {
  const st = {open: '', says: {}, back: {}}, HOURS = 3 * 36e5;
  const right = a => a.balAt === U.today() && a.balT > Date.now() - HOURS && !M.basis(S.D, a.id).n;      // read from the data, so it survives a trip to the bank app
  const same = list => { list.forEach(a => { const {bal, balAt, balT} = a; st.back[a.id] = () => S.set(q => { const z = q.accounts.find(y => y.id === a.id); if (z) Object.assign(z, {bal, balAt, balT}); }); });
    S.set(q => list.forEach(a => { const z = q.accounts.find(y => y.id === a.id); Object.assign(z, {bal: M.bal(S.D, a.id), balAt: U.today(), balT: S.now()}); })); st.open = ''; U.redraw(); };
  const line = a => {
    const done = right(a), open = st.open === a.id && !done, says = st.says[a.id] = st.says[a.id] || {text: '', spend: null}, back = st.back[a.id];
    return h('div.st-acct' + (done ? '.done' : ''), h('div.st-top',
      h('button.st-what', {type: 'button', 'data-k': 'w' + a.id, 'aria-expanded': String(open), 'aria-label': `${a.name}, ${isCard(a) ? 'owes ' : ''}${U.cash(M.bal(S.D, a.id), 2)}. ${checked(a)}. Type what the bank says`, onclick: () => { st.open = open ? '' : a.id; U.redraw(); const f = doc.querySelector('#sheet .st-says input'); if (f) { f.focus(); f.scrollIntoView({block: 'center'}); } }},
        U.tile(iconFor(a), U.hueAc(a.id)), h('span.rt', h('b', {text: a.name}), h('span.st-fig', isCard(a) ? h('small', {text: 'owes '}) : null, U.amt(M.bal(S.D, a.id), {places: 2})), h('small', {text: checked(a)}))),
      done ? h('button.st-same', {type: 'button', 'data-k': 's' + a.id, 'aria-pressed': 'true', 'aria-label': a.name + ' is right. Tap to take it back', disabled: !back, onclick: () => { delete st.back[a.id]; back(); U.redraw(); }}, U.icon('check'))
        : open ? null : Object.assign(U.btn('slim', 'Same', () => same([a])), {ariaLabel: a.name + ' is the same'})),
      open ? bankSays(a, says, (v, spent, undo) => { st.open = ''; st.back[a.id] = undo; U.redraw(); }) : null);
  };
  U.open(steady(() => {
    const all = S.D.settings.accounts, left = all.filter(a => !right(a)), n = all.length, some = left.length < n;
    return {title: 'Balance check', tall: true, body: [h('p.say', {text: 'Open your bank app and compare. Tap Same, or tap a figure to type the real one.'}), h('div.st-list', all.map(line))],
      foot: left.length ? [U.btn('', some ? left.length === 1 ? 'The last one is the same' : `The other ${left.length} are the same` : n === 1 ? 'It is the same' : `All ${n} are the same`, () => same(left))]
        : [h('p.st-all', U.icon('check'), h('span', h('b', {text: n === 1 ? a1(all[0]) : `All ${n} accounts are right`}), h('small', {text: 'Checked today at ' + clock(Math.max(...all.map(a => a.balT)))}))), U.btn('main', 'Done', () => U.close())]};
  }));
};
const a1 = a => a.name + ' is right';

/* ---------- one account ---------- */
/* What the account held over the last weeks, drawn as ground: flat where nothing happened, a step where money moved. */
function ground(a) {
  const t = U.today(), L = M.series(S.D, [a.id], M.addD(t, -34), t).map(q => Object.assign(q, {v: isCard(a) ? -q.v : q.v})), hiV = Math.max(...L.map(q => q.v)), loV = Math.min(...L.map(q => q.v)), top = Math.max(0, hiV), low = Math.min(0, loV); if (hiV === loV) return null;
  const y = v => 58 - 48 * (v - Math.min(0, low)) / (top - Math.min(0, low)), w = 340 / (L.length - 1); let d = `M0 ${y(L[0].v)}`; L.slice(1).forEach((q, i) => { d += `H${((i + 1) * w - 3).toFixed(1)}L${((i + 1) * w).toFixed(1)} ${y(q.v).toFixed(1)}`; });
  const hi = L.find(q => q.v === hiV), lo = L.find(q => q.v === loV), z = y(0).toFixed(1), end = L[L.length - 1];
  return h('div.st-ground', s('svg', {viewBox: '0 0 340 64', preserveAspectRatio: 'none', role: 'img', 'aria-label': `The last five weeks: highest ${U.cash(hi.v)} on ${U.date(hi.d)}, lowest ${U.cash(lo.v)} on ${U.date(lo.d)}, now ${U.cash(end.v)}.`}, s('path.st-land', {d: d + (loV < 0 ? 'V' + z : 'V64') + 'H0Z'}), loV < 0 ? s('path', {d: 'M0 ' + z + 'H340', style: 'fill:none;stroke:var(--mut);stroke-dasharray:3 4;vector-effect:non-scaling-stroke'}) : null, s('path.st-edge', {d})), h('div', {'aria-hidden': 'true'}, h('span', {text: U.date(L[0].d)}), h('span', {text: 'Today'})));
}
/* In an account's own list its name would repeat on every line. A move shows the other side, and a plus when it came in here. */
function own(x, id) {
  const n = U.entry(x, {date: true}), inn = x.x && x.o === id; n.querySelector('small').textContent = U.day(x.d) + ' \u00b7 ' + (x.x ? (inn ? 'From ' + (M.an(S.D, x.ac) || 'elsewhere') : 'To ' + (M.an(S.D, x.o) || 'elsewhere')) : x.f === 'in' ? 'Came in' : M.CATS[x.c] || 'Other');
  if (inn) n.lastChild.textContent = '+' + n.lastChild.textContent; return n;
}
U.account = function (id) {
  const says = {text: '', spend: null};
  U.open(steady(() => {
    const a = S.D && acct(id); if (!a) return {title: 'Account', body: [h('p.say', {text: 'This account is not here any more.'})]};
    const v = M.bal(S.D, id), b = M.basis(S.D, id), owed = isCard(a), lim = +a.lim || 0, all = M.find(S.D, {ac: id});
    return {title: a.name, tall: true, body: [
      h('div.st-hero.' + U.hueAc(id), h('span.eyebrow', {text: owed ? v < 0 ? 'Paid ahead' : 'You owe' : 'In it now'}), U.amt(owed ? Math.abs(v) : v, {big: true, cls: 'big'}),
        owed && lim ? h('div.st-lim', U.bar(v / lim, U.hueAc(id)), h('p.say', h('b', U.amt(Math.max(0, lim - v))), ' left of the ', U.amt(lim), ' limit')) : null,
        h('p.say', b.at ? ['You typed ', U.amt(b.typed), ` on ${U.date(b.at)}. ${b.n ? U.n(b.n, 'entry', 'entries') + ' since then.' : 'Nothing since then.'}`] : ['No balance typed yet. ' + (b.n ? U.n(b.n, 'entry', 'entries') + ' so far.' : '')]), owed ? null : ground(a)),
      owed && v > 0 ? U.btn('main', 'Pay the card', () => U.move({from: first().id, to: id, a: v})) : null,
      h('section.st-group', h('h3', {text: 'What does your bank say?'}), bankSays(a, says, (real, spent, undo) => { U.redraw(); tell(`${a.name} is ${real === v ? 'right' : 'now ' + U.cash(real)}.` + (spent ? ` ${U.cash(spent)} counted as spending.` : ''), {undo}); })),
      all.length ? h('section.st-group', h('div.ch', h('h3', {text: 'Latest'}), all.length > 6 ? U.link('See all ' + all.length, () => U.go('activity', {ac: id})) : null), h('div.st-rows', all.slice(0, 6).map(x => own(x, id)))) : null,
      group(null, row('edit', {icon: 'edit', a: owed ? 'Name and limit' : 'Name', b: owed && !lim ? 'No limit set' : null, tap: () => editAccount(id), end: chev()}))
    ].filter(Boolean)};
  }));
};
/* What still points at an account. It can only go when nothing does. */
function uses(id) {
  const q = S.D.settings, P = q.pots || {}, n = M.find(S.D, {ac: id}).length, bills = q.bills.filter(b => b.ac === id).length, out = [];
  if (n) out.push(U.n(n, 'entry', 'entries')); if (bills) out.push(U.n(bills, 'bill')); if (Object.values(P.groups || {}).some(g => g.ac === id) || (P.split || []).some(x => x.ac === id)) out.push('your payday plan'); if (first().id === id && q.pay) out.push('your pay'); return out;
}
/* The same name is also kept in the payday plan. Where it was equal it stays equal. */
function rename(q, id, name) {
  const a = q.accounts.find(z => z.id === id), old = a.name, P = q.pots || {}; a.name = name;
  Object.values(P.groups || {}).concat(P.split || [], q.goal || []).forEach(x => { if (x && x.ac === id && x.name === old) x.name = name; });
}
function editAccount(id) {
  const a = id && acct(id), st = {name: a ? a.name : '', type: a ? a.type : 'bank', bal: null, lim: a ? +a.lim || null : null}, KINDS = [['bank', 'Bank'], ['save', 'Savings'], ['credit', 'Credit card']];
  const save = () => {
    const name = st.name.trim(); if (!name) return err.replaceChildren('Give it a name first.'); if (S.D.settings.accounts.some(z => z.id !== id && z.name.toLowerCase() === name.toLowerCase())) return err.replaceChildren('There is already an account with that name.');
    const r = a ? S.set(q => { rename(q, id, name); if (isCard(a)) q.accounts.find(z => z.id === id).lim = st.lim || null; })
      : S.set(q => q.accounts.push({id: S.newId(), name, type: st.type, bal: st.bal || 0, balAt: U.today(), balT: Date.now(), lim: st.type === 'credit' ? st.lim || null : null}));
    U.back(); tell(a ? 'Saved' : 'Added ' + name, {undo: r.undo});
  };
  const err = h('p.err', {role: 'alert'});
  U.open(() => {
    const used = a ? uses(id) : [], card = st.type === 'credit';
    return {title: a ? 'Change ' + a.name : 'Add an account', hold: true, body: [
      labelled('Name', h('input.in', {type: 'text', value: st.name, maxlength: 40, autocomplete: 'off', 'data-first': true, 'data-k': 'name', placeholder: 'Like Everyday or Rainy day', oninput: e => { st.name = e.target.value; err.replaceChildren(); }, onkeydown: e => { if (e.key === 'Enter') save(); }})),
      a ? null : choice('Kind', KINDS, st.type, k => { st.type = k; U.redraw(); }),
      a ? null : labelled(card ? 'What you owe on it now' : 'What is in it now', money({label: card ? 'What you owe on it now' : 'What is in it now', value: st.bal, minus: !card, input: v => { st.bal = v; }, enter: save})),
      card ? labelled('Limit', money({label: 'Limit', value: st.lim, input: v => { st.lim = v; }, enter: save})) : null, err,
      a ? h('p.say', {text: used.length ? `It stays as long as something uses it: ${used.join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : S.D.settings.accounts.length < 2 ? 'This is your only account, so it stays.' : 'Nothing uses this account, so you can remove it.'}) : null].filter(Boolean),
    foot: [U.btn('main', a ? 'Save' : 'Add', save), a && !used.length && S.D.settings.accounts.length > 1 ? U.btn('del', 'Remove this account', () => { const r = S.set(q => { q.accounts = q.accounts.filter(z => z.id !== id); }); U.back(); U.back(); tell('Removed ' + a.name, {undo: r.undo}); }) : null].filter(Boolean)};
  });
}

/* ---------- catching up: understanding a paste ---------- */
const PAID = /payment.{0,12}thank you|(credit )?card payment|paiement.{0,12}merci/i, COMING = /deposit|received|refund|payroll|salary|cash ?back|e-?transfer from/i, FIGURE = /\b(balance|chequing|checking|savings|account|credit limit|total)\b/i;
/* The reader sorts every entry and cleans every name again for each line. Remembering both for the length of one reading makes a long paste six times faster. */
function quick(fn) {
  const {list, placeKey} = M, all = list(S.D), key = memo(placeKey); M.list = () => all; M.placeKey = key;
  try { return fn(); } finally { M.list = list; M.placeKey = placeKey; }
}
/* One bank writes a purchase as -7.68, the next as 7.68 and the payment as -210. The sign in front of shops he knows tells which it is; the other sign is money coming in. */
function fixSigns(text, L) {
  const found = [...text.matchAll(/([+\-\u2212\u2013]?) ?(?:CA)?\$? ?([+\-\u2212\u2013]?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d\d)(-?)/g)].map(m => ({v: +(m[3].replace(/,/g, '') + m[4]), sign: /\+/.test(m[1] + m[2]) ? '+' : m[1] + m[2] + m[5] ? '-' : ''})); let from = 0;
  const marks = L.map(x => { const i = found.findIndex((q, k) => k >= from && q.v === x.a); if (i < 0) return null; from = i + 1; return found[i].sign; }); if (!marks.includes('-') || !marks.includes('')) return;
  const plain = L.map((x, i) => i).filter(i => (marks[i] === '-' || marks[i] === '') && !L[i].move && !L[i].figure && !COMING.test(L[i].line)), shops = plain.filter(i => L[i].how !== 'none'), vote = shops.length ? shops : plain, out = vote.filter(i => marks[i] === '-').length > vote.length / 2 ? '-' : '';
  L.forEach((x, i) => { const m = marks[i]; if (m == null || x.move || x.figure) return; const inn = m === '+' || m !== out || (!m && COMING.test(x.line)); if (inn === (x.f === 'in')) return;
    const g = M.guess(S.D, x.w); x.f = inn ? 'in' : 'out'; x.c = inn ? 'income' : g.c; x.ac = inn ? first().id : g.ac; x.dup = null; x.turned = true; });
}
/* Reads the text and marks what is no purchase: a card being paid, a move, or the page's own balance line. */
function understand(text, t) {
  return quick(() => {
    const r = M.readAny(S.D, text, t), L = r.list, names = S.D.settings.accounts.map(a => a.name.toLowerCase()), used = new Set(L.map(x => x.dup && x.dup.id));
    L.forEach(x => {
      if (!x.ok || x.x) return; if (PAID.test(x.line)) x.move = true; if (/^(received|sent|deposit|autodeposit)$/i.test(x.w)) x.w = 'e-Transfer';
      if (r.bank && !x.move && x.how === 'none' && !COMING.test(x.line) && (FIGURE.test(x.line) || names.includes(x.line.trim().toLowerCase()))) x.figure = true;
    });
    if (r.bank) fixSigns(text, L);
    L.forEach(x => {
      if (!(x.move || x.turned) || x.dup) return;
      x.dup = M.list(S.D).find(q => !used.has(q.id) && Math.abs(q.a - x.a) < .005 && Math.abs(M.gap(q.d, x.d)) <= 4 && (x.move ? q.x : !q.x && (q.f === 'in') === (x.f === 'in'))); if (x.dup) used.add(x.dup.id);
    });
    return r;
  });
}
/* The two accounts a line like 'Transfer to Savings' is about. here = the account the page is from. */
function between(line, here) {
  const l = line.toLowerCase(), A = S.D.settings.accounts, cards = A.filter(isCard), hit = [...A].sort((a, b) => b.name.length - a.name.length).find(a => a.id !== here && l.includes(a.name.toLowerCase()));
  if (PAID.test(line)) return {ac: here && !isCard(acct(here)) ? here : first().id, o: isCard(acct(here)) ? here : hit && isCard(hit) ? hit.id : cards.length === 1 ? cards[0].id : null};
  const home = here || (hit && hit.id === first().id ? null : first().id), other = hit ? hit.id : null; return /\bfrom\b|tfr[- ]?fr/i.test(line) ? {ac: other, o: home} : {ac: home, o: other};
}

/* ---------- catching up: the sheet ---------- */
U.catchUp = function (given) {
  const t = U.today(), fresh = M.fresh(S.D, t), hueOf = memo(U.hueCat), keyOf = memo(M.placeKey);
  /* A draft from an earlier day keeps its days: its own day goes on top, today under it. */
  function draft() {
    const x = S.ui.catchUp || '', d = S.ui.catchUpDay; if (!x.trim() || !d || d >= t) return x; const on = q => U.date(q).replace('\u00a0', ' ');
    const y = x.replace(/\b(yesterday|yday|last night)\b/gi, on(M.addD(d, -1))).replace(/\b(today|tonight|this morning|just now|now)\b/gi, on(d)); return M.readAny(S.D, x, d).bank ? y : on(d) + ':\n' + y.replace(/\s*$/, '\n') + on(t) + ':\n';
  }
  const st = {text: typeof given === 'string' ? given : draft(), from: '', open: '', edit: {}, place: {}, all: false, fold: false, name: '', known: new Set()};
  let got = {bank: false, list: []}, items = [], bills = [], wait = null, rows = {}, usual = null;
  const cats = (() => { const n = {}; Object.values(S.D.items).forEach(x => { if (M.spent(x)) n[x.c] = (n[x.c] || 0) + 1; }); return Object.keys(M.CATS).sort((a, b) => (n[b] || 0) - (n[a] || 0)); })();

  /* Bills whose day has passed with nothing written down. He only has to say that they went through. */
  const due = M.missed(S.D, t).map(w => Object.assign(M.billEntry(S.D, w, 0), {ok: true, line: w.b.name, how: 'bill'}));

  /* ----- from lines to entries ----- */
  function item(x, key) {
    const e = st.edit[key] || {}, from = x.how === 'bill' ? '' : st.from, w = e.w || x.w, k = keyOf(w), paid = x.move && isCard(acct(from)) && PAID.test(x.line), kind = e.kind || (x.x || x.move ? 'move' : x.f), it = {key, line: x.line, how: x.how, a: e.a === undefined ? x.a : e.a, w, d: e.d || x.d, f: kind === 'in' ? 'in' : 'out', x: kind === 'move', kind, why: '', bill: x.bill, due: x.due};
    if (it.x) { const p = x.x ? x : between(x.line, from); it.ac = e.ac || p.ac; it.o = e.o || p.o; it.c = 'move'; if (!e.w && it.o && acct(it.o)) it.w = isCard(acct(it.o)) ? 'Credit card payment' : 'Transfer to ' + acct(it.o).name; }
    else if (kind === 'in') { it.c = 'income'; it.ac = e.ac || from || (x.f === 'in' ? x.ac : first().id); }
    else { it.c = e.c || st.place[k] || (M.CATS[x.c] ? x.c : M.guess(S.D, w).c); it.ac = e.ac || from || (it.c === x.c ? x.ac : M.acFor(S.D, it.c, k)); }
    const dup = e.d || e.a !== undefined ? null : x.dup, sound = it.a > 0 && (!it.x || (it.ac && it.o && it.ac !== it.o));
    it.why = dup ? `${keyOf(dup.w) === keyOf(it.w) ? 'Already here' : 'Looks like ' + (dup.w || 'an entry')}, ${U.date(dup.d)}` : x.figure ? 'Looks like a balance' : x.move && !paid && !e.kind ? 'A move between accounts' : ''; it.out = !!it.why; it.dup = !!dup;
    it.on = sound && (e.on === undefined ? !it.out : e.on); if (e.on && it.x && !sound) it.why = it.o ? 'Which account did it come from?' : 'Which account did it go to?'; return it;
  }
  function build() {
    const seen = {}; items = got.list.filter(x => x.ok).map(x => { const id = got.bank ? x.d + x.line + x.a : x.line, n = seen[id] = (seen[id] || 0) + 1; return item(x, id + '#' + n); });
    bills = due.filter(b => !items.some(it => !it.x && it.f === 'out' && Math.abs(it.a - b.a) <= Math.max(.02, b.a * .02) && Math.abs(M.gap(it.d, b.d)) <= 4)).map(b => { const it = item(b, 'bill' + b.w + b.d), e = st.edit[it.key]; it.on = !!(e && e.on) && it.a > 0; return it; });
  }
  /* An entry for an earlier day counts as made at noon of that day. So on the day he typed a balance in the evening, it is taken as already in that figure. */
  const entry = (it, i) => ({a: M.r2(it.a), w: it.w, c: it.c, d: it.d, f: it.f, x: it.x, ac: it.ac, t: (it.d === t ? S.now() : M.dt(it.d).getTime()) + i, ...(it.x ? {o: it.o} : {}), ...(it.bill && it.f === 'out' && !it.x ? {bill: it.bill, due: it.due} : {})});
  const ticked = () => items.concat(bills).filter(it => it.on);

  /* ----- one line of the list ----- */
  const set = (it, change, whole) => { Object.assign(st.edit[it.key] = st.edit[it.key] || {}, change); if (whole) paint(); else touch(); };
  const tick = it => { set(it, {on: !it.on}, !it.on); const now = items.concat(bills).find(q => q.key === it.key); if (!it.on && now && !now.on && st.open !== it.key) { st.open = it.key; paint(); } };
  const head = it => h('div.st-head' + (it.on ? '' : '.off'),
    h('button.st-what', {type: 'button', 'data-k': 'o' + it.key, 'aria-expanded': String(st.open === it.key), onclick: () => { st.open = st.open === it.key ? '' : it.key; paint(); const n = rows[st.open]; if (n) n.scrollIntoView({block: 'nearest', behavior: U.calm() ? 'auto' : 'smooth'}); }},
      U.tile(U.iconOf(it), it.x ? 'h5' : it.f === 'in' ? 'h0' : hueOf(it.c)), h('span.rt', h('b', {text: it.w}), h('small' + (it.why ? '.st-why' : ''), {text: it.why || (it.how === 'bill' ? `Due ${U.date(it.d)}, from ${M.an(S.D, it.ac)}` : U.what(it))})), U.amt(it.a || 0, {places: 2, plus: it.kind === 'in', cls: it.kind === 'in' ? 'good' : ''})),
    h('button.st-tick', {type: 'button', role: 'checkbox', 'data-k': 't' + it.key, 'aria-checked': String(it.on), 'aria-label': `${it.w}, ${U.cash(it.a || 0)}, ${U.day(it.d)}`, onclick: () => tick(it)}, h('i', U.icon('check'))));
  const chips = (label, list, now, fn) => h('div', h('span.st-lab', {text: label}), h('div.chips', {role: 'group', 'aria-label': label}, list.map(o => h('button.chip.' + o.hue, {type: 'button', 'aria-pressed': String(o.id === now), onclick: e => { e.currentTarget.parentNode.childNodes.forEach(n => n.setAttribute('aria-pressed', String(n === e.currentTarget))); fn(o.id); }}, o.icon ? U.icon(o.icon) : null, o.name))));
  const accounts = memo(() => S.D.settings.accounts.map(a => ({id: a.id, name: a.name, hue: U.hueAc(a.id)})));
  function editor(it) {
    return h('div.st-edit',
      choice('Kind', [['out', 'Spent'], ['in', 'Came in'], ['move', 'Moved']], it.kind, kind => set(it, {kind, on: true, c: undefined, ac: undefined, o: undefined}, true)),
      h('div.st-two', labelled('Amount', money({label: 'Amount', value: it.a == null ? '' : it.a.toFixed(2), input: a => set(it, {a})})), labelled('Day', h('input.in', {type: 'date', max: t, value: it.d, onchange: e => { if (e.target.value) set(it, {d: e.target.value > t ? t : e.target.value}, true); }}))),
      it.x ? null : labelled('Place', h('input.in', {type: 'text', value: it.w, autocomplete: 'off', oninput: e => set(it, {w: e.target.value.trim() || undefined})})),
      it.kind === 'out' ? chips('Category', cats.map(c => ({id: c, name: M.CATS[c], icon: c, hue: hueOf(c)})), it.c, c => { st.place[keyOf(it.w)] = c; set(it, {c}); }) : null,
      chips(it.x ? 'From' : it.kind === 'in' ? 'Into' : 'Paid from', accounts(), it.ac, ac => set(it, {ac})), it.x ? chips('To', accounts(), it.o, o => set(it, {o, on: true})) : null, U.btn('slim st-done', 'Done', () => { st.open = ''; paint(); }));
  }
  const line = it => { const n = h('li.st-item' + (st.open === it.key ? '.open' : '') + (st.known.has(it.key) ? '' : '.st-new'), head(it), st.open === it.key ? editor(it) : null); st.known.add(it.key); return rows[it.key] = n; };
  const total = L => { const v = sum(L); return h('span.amt', {text: v ? U.cash(v, 2) : ''}); };
  const sum = L => M.r2(L.reduce((n, it) => n + (it.on && it.kind === 'out' ? it.a : 0), 0));

  /* ----- drawing ----- */
  const list = h('div.st-found'), older = h('p.say'), intro = fresh.days > 1 ? h('p.say', {text: `Nothing written down since ${U.date(fresh.entry)}. Put it all in here, in one go.`}) : null, foot = h('div.st-foot'), strip = h('div.chips.st-strip'), hint = h('p.say.st-hint', {role: 'status'}), composer = h('div.st-box');
  const box = h('textarea', {rows: 4, 'aria-label': 'What you spent, one per line', placeholder: 'Type or paste. One per line, like\n14 tims\ndec 24: 32 doordash', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', autocomplete: 'off', 'data-first': U.wide(),
    oninput: () => { st.text = box.value; hint.replaceChildren(); grow(); help(); clearTimeout(wait); wait = setTimeout(update, 130); }, onpaste: () => setTimeout(() => took(), 0), onkeyup: () => help(), onclick: () => help(), onfocus: () => help(), onblur: () => setTimeout(help, 150), onkeydown: e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); update(); addAll(); } }});
  const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(260, box.scrollHeight) + 'px'; };
  function update() { clearTimeout(wait); got = st.text.trim() ? understand(st.text, t) : {bank: false, list: []}; if (st.text.length < 30000) S.setUI({catchUp: st.text, catchUpDay: t}); paint(); }
  /* After a paste the list matters, not the text: a long one folds away and the keys go down. */
  function took() { st.text = box.value; update(); st.fold = got.list.length > 4; if (st.fold) box.blur(); hint.replaceChildren(...(got.list.some(x => x.ok) ? [] : ['Nothing in there looks like a purchase with an amount.'])); compose(); paint(); }
  const take = (text, name) => { box.value = (box.value.trim() ? box.value.replace(/\s*$/, '\n') : '') + text.trim(); st.name = name || ''; took(); };
  async function paste() { try { const x = await navigator.clipboard.readText(); if (x.trim()) take(x); else hint.replaceChildren('Nothing is copied yet. Copy the list first, then come back.'); } catch (e) { box.focus(); hint.replaceChildren('Press and hold in the box, then choose Paste.'); } }
  const file = () => pick('.csv,.tsv,.txt,text/csv,text/plain', async f => take(await fileText(f), f.name));
  const clear = () => { const was = {text: st.text, edit: st.edit, place: st.place, name: st.name}; const put = o => { Object.assign(st, o, {fold: false, open: ''}); box.value = st.text; compose(); update(); }; put({text: '', edit: {}, place: {}, name: ''}); U.toast('Cleared', {undo: () => put(was)}); };
  function compose() {
    const n = st.text.split('\n').filter(l => l.trim()).length;
    composer.replaceChildren(st.fold ? h('div.st-folded', U.tile('paste', 'h3'), h('span.rt', h('b', {text: st.name || 'Pasted text'}), h('small', {text: U.n(n, 'line')})), U.btn('slim', 'Show', () => { st.fold = false; compose(); grow(); }), h('button.round', {type: 'button', 'aria-label': 'Start over', onclick: clear}, U.icon('close')))
      : h('div', box, h('div.st-tools', U.btn('slim st-paste', 'Paste', paste, 'paste'), U.btn('slim', 'CSV file', file, 'file'), st.text.trim() ? h('button.round', {type: 'button', 'aria-label': 'Start over', onclick: clear}, U.icon('close')) : null))); help();
  }

  /* ----- one row of help above the keys: days on an empty line, places after a number ----- */
  const here = () => { const v = box.value, p = box.selectionStart == null ? v.length : box.selectionStart, a = v.lastIndexOf('\n', p - 1) + 1, b = v.indexOf('\n', p); return {a, b: b < 0 ? v.length : b, text: v.slice(a, b < 0 ? v.length : b)}; };
  const write = (a, b, text) => { box.setRangeText(text, a, b, 'end'); box.focus(); st.text = box.value; grow(); help(); update(); };
  function help() {
    const l = here(), m = l.text.match(/^(\s*(?:[a-z]{3,9}\.? \d{1,2}:?|today:?|yesterday:?)?\s*[+$]?[\d.,]*\s*)(.*)$/i), amount = /\d\s*$/.test(m[1]), word = m[2].replace(/[\d$.]+\s*$/, '').trim(); let out = [];
    const chip = (text, fn) => h('button.chip', {type: 'button', onmousedown: e => e.preventDefault(), onclick: fn, text});
    if (!l.text.trim()) { const back = Math.max(3, Math.min(14, fresh.days || 0)); for (let i = 0; i <= back; i++) { const d = M.addD(t, -i); out.push(chip(U.day(d), () => write(l.a, l.b, U.date(d).replace('\u00a0', ' ') + ':\n'))); } }
    else if (amount || word.length > 1) { const q = word.toLowerCase(), names = q ? M.names(S.D, q, 6) : (usual = usual || M.often(S.D, new Date(), 8).map(p => p.w)); if (!(names.length === 1 && names[0].toLowerCase() === q)) out = names.map(w => chip(w, () => write(l.a, l.b, amount ? m[1].replace(/\s*$/, ' ') + w + '\n' : w + ' ' + (m[2].match(/[\d$.]+\s*$/) || [''])[0]))); }
    strip.replaceChildren(...out); strip.hidden = !out.length || st.fold || !(st.text.trim() || doc.activeElement === box); strip.setAttribute('aria-label', l.text.trim() ? 'Places' : 'Start a day');
  }

  /* ----- the whole list, and a light touch that leaves an open editor alone ----- */
  const start = () => [['card', 'h3', 'From your bank\u2019s page', 'Select the list, copy it, then tap Paste.'], ['photo', 'h2', 'From a screenshot', 'Press and hold the text in the picture, choose Select All, then Copy. Come back and tap Paste.'], ['file', 'h0', 'From a file', 'A CSV from your bank\u2019s website.']];
  function paint() {
    const a = doc.activeElement, k = a && a.dataset && a.dataset.k; build(); rows = {};
    const L = got.bank ? [...items].sort((p, q) => p.d < q.d ? 1 : p.d > q.d ? -1 : 0) : [...items].reverse(), shown = st.all ? L : L.slice(0, 150), days = [], bad = got.list.filter(x => !x.ok), out = [], n = f => items.filter(f).length, dups = n(it => it.dup), moves = n(it => it.out && !it.dup && it.x);
    shown.forEach(it => { let g = days.find(q => q.d === it.d); if (!g) days.push(g = {d: it.d, l: []}); g.l.push(it); });
    if (!st.text.trim()) out.push(h('div.st-ways', start().map(w => h('div.st-way', U.tile(w[0], w[1]), h('span', h('b', {text: w[2]}), h('small', {text: w[3]}))))));
    if (got.bank && items.length) { const A = accounts(), to = acct(st.from); out.push(h('div.st-from', chips('From which account', [{id: '', name: 'Auto', hue: 'st-auto', icon: 'spark'}].concat(A), st.from, id => { st.from = id; paint(); }), h('p.say', {text: !st.from ? 'Auto puts each one in the account for its category.' : isCard(to) ? `\u201cPayment thank you\u201d becomes a move from ${first().name} to this card.` : `Everything goes to ${to.name}.`}))); }
    if (got.lost) out.push(h('p.say.warn', {text: U.n(got.lost, 'amount') + ' in there found no name. Check the list against your bank.'}));
    if (dups || moves || got.bank) out.push(h('p.say.st-sum', h('b', {text: n(it => !it.out) + ' new'}), dups ? `, ${dups} already here` : '', moves ? `, ${U.n(moves, 'move')} left out` : ''));
    if (got.bank && n(it => it.kind === 'in') > Math.max(2, items.length / 2)) out.push(h('p.say', 'Most of these read as money that came in. ', U.link('Switch them', () => { items.forEach(it => { if (it.kind !== 'move') Object.assign(st.edit[it.key] = st.edit[it.key] || {}, {kind: it.kind === 'in' ? 'out' : 'in'}); }); paint(); })));
    out.push(older); days.forEach(g => out.push(h('section', {'data-d': g.d}, h('h3.day', h('span', {text: U.day(g.d)}), total(g.l)), h('ul.st-rows', g.l.map(line)))));
    if (L.length > shown.length) out.push(U.btn('', `Show ${L.length - shown.length} more`, () => { st.all = true; paint(); }));
    if (bills.length) out.push(h('section', h('h3.day', h('span', {text: 'Bills that were due'}), bills.length > 1 ? U.link(bills.every(b => b.on) ? 'None' : 'Tick all', () => { const on = !bills.every(b => b.on); bills.forEach(b => { st.edit[b.key] = Object.assign(st.edit[b.key] || {}, {on}); }); paint(); }) : null), h('ul.st-rows', bills.map(line)), h('p.say.st-note', {text: 'Tick the ones that went through.'})));
    if (bad.length) out.push(h('section', h('h3.day', h('span', {text: bad.length === 1 ? 'This one needs an amount' : 'These need an amount'})), h('ul.st-rows', bad.map(x => h('li', row('bad' + x.line, {icon: 'edit', a: x.line || x.w, b: 'Tap to finish it', tap: () => { st.fold = false; compose(); const i = box.value.indexOf(x.line); box.focus(); if (i >= 0) box.setSelectionRange(i + x.line.length, i + x.line.length); help(); }}))))));
    if (intro) intro.hidden = !!st.text.trim(); list.replaceChildren(...out); feet(); const f = k && [...list.querySelectorAll('[data-k]')].find(e => e.dataset.k === k); if (f) f.focus({preventScroll: true});
    list.querySelectorAll('.chip[aria-pressed=true]').forEach(c => { c.parentNode.scrollLeft = c.offsetLeft - c.parentNode.offsetLeft - 24; });
  }
  function touch() { build(); items.concat(bills).forEach(it => { const n = rows[it.key]; if (n) n.replaceChild(head(it), n.firstChild); }); list.querySelectorAll('[data-d]').forEach(g => g.querySelector('.day .amt').replaceWith(total(items.filter(it => it.d === g.dataset.d)))); feet(); }
  function feet() {
    const on = ticked(), out = sum(on), inn = M.r2(on.reduce((n, it) => n + (it.kind === 'in' ? it.a : 0), 0)), moved = M.r2(on.reduce((n, it) => n + (it.x ? it.a : 0), 0)), only = [out, inn, moved].filter(Boolean).length < 2;
    const quiet = on.filter(it => [it.ac, it.x ? it.o : null].filter(id => acct(id)).every(id => !M.counts(entry(it, 0), acct(id)))).length, parts = [[out, 'spent'], [inn, 'came in'], [moved, 'moved']].filter(p => p[0]);
    older.hidden = !quiet; older.textContent = (quiet === on.length ? quiet === 1 ? 'This is' : 'These are' : quiet + (quiet === 1 ? ' is' : ' are')) + ' older than your last typed balance. They fill in the history, and the balance stays as it is.'.replace('They fill', quiet === 1 ? 'It fills' : 'They fill');
    foot.replaceChildren(...[
      !only ? h('p.say', parts.map(([v, w], i) => [i ? ', ' : '', U.amt(v), ' ' + w])) : null,
      Object.assign(U.btn('main', on.length ? only ? [`Add ${on.length}, `, U.amt(out || inn || moved)] : `Add ${on.length}` : items.length || bills.length ? 'Tick what to add' : 'Nothing to add yet', addAll), {disabled: !on.length})].filter(Boolean));
  }
  function addAll() {
    const on = ticked(), text = st.text; if (!on.length) return; const all = sum(on), r = S.put(on.map((it, i) => entry(it, got.bank ? on.length - i : i))); clearTimeout(wait); st.text = ''; S.setUI({catchUp: ''}); U.close();
    U.toast(`Added ${on.length}${all ? ', ' + U.cash(all) : ''}.`, {undo: () => { r.undo(); S.setUI({catchUp: text}); }});
  }

  U.open(() => { box.value = st.text; return {title: 'Catch up', tall: true, hold: true, body: [intro, composer, hint, strip, list].filter(Boolean), foot: [foot], ready() { compose(); update(); if (got.bank && got.list.length > 4) { st.fold = true; compose(); } grow(); help(); }}; });
};

/* ---------- syncing, in words ---------- */
const TROUBLE = {
  key: ['The key stopped working', 'GitHub keys run out after a while. Make a new one and connect again. Nothing is lost.', true],
  repo: ['Your private copy cannot be found', `It was renamed or removed, or the key does not cover it. Everything is still on this ${HERE}.`, true],
  public: ['Other people can see that repository', 'So nothing is sent there. Make it private on GitHub and syncing goes on by itself.', false],
  data: ['The file there cannot be read', 'data.json in that repository is not a Money Trail file. Nothing was changed, here or there.', true],
  limit: ['GitHub asks to wait', 'It tries again by itself in a few minutes. If this stays, the key may not be allowed to save.', false],
  github: ['GitHub has a problem', `It tries again by itself. Everything is safe on this ${HERE}.`, false]
};
/* -> [icon, colour, what is going on, what it means, whether a new key helps] */
function syncWords() {
  if (!S.conn()) return ['cloudoff', 'st-warn', `Only on this ${HERE}`, `If the ${HERE} is lost, so is this. A private copy keeps it safe and brings it to your other devices.`, false];
  if (S.state === 'busy') return ['cloud', 'h3', 'Syncing', 'Talking to GitHub.', false];
  if (S.state === 'offline') return ['cloudoff', 'st-warn', 'No connection', `Everything is safe on this ${HERE}. It goes up by itself when you are back online.`, false];
  if (S.state === 'fail') return ['warn', 'st-warn'].concat(TROUBLE[S.why] || TROUBLE.github);
  return ['cloud', 'st-ok', 'Saved in your private copy', S.at ? 'Synced ' + ago(S.at) : 'Connected', false];
}
/* A part of the screen that follows the sync state. start.js writes that state on <html data-sync>. */
function live(make) { const n = h('div.st-live'); n.again = () => n.replaceChildren(...make().filter(Boolean)); n.again(); return n; }
new MutationObserver(() => doc.querySelectorAll('.st-live').forEach(n => n.again())).observe(doc.documentElement, {attributes: true, attributeFilter: ['data-sync']});
const state = () => { const [icon, hue, a, b] = syncWords(); return h('div.st-state', {role: 'status'}, U.tile(icon, hue), h('span', h('b', {text: a}), h('small', {text: b}))); };

/* ---------- settings ---------- */
/* The colours of the page, and of the browser around it. */
function wear(look) {
  if (look) doc.documentElement.dataset.look = look; else delete doc.documentElement.dataset.look;
  doc.querySelectorAll('meta[name=theme-color]').forEach(m => { const own = /dark/.test(m.media) ? 'dark' : 'light'; m.content = (look || own) === 'dark' ? '#0b1411' : '#f3f6f1'; });
}
if (S.ui.look) wear(S.ui.look);
const backUp = async () => { if (await saveFile(S.text(), S.name())) { S.setUI({backup: U.today()}); U.redraw(); } };
U.settings = function () {
  if (!S.D) return U.connect();
  const link = (k, o, tap) => row(k, Object.assign({}, o, {tap, end: chev(), v: o.v == null ? null : h('span.st-val', o.v)}));
  const sync = () => {
    const c = S.conn(), fix = syncWords()[4];
    if (!c) return [h('div.st-rows.st-pad', state(), U.btn('main', 'Connect a private copy', () => U.connect()))];
    return [h('div.st-rows', state(), fix ? U.btn('main', 'Connect again', () => U.connect()) : null, U.row({flat: true, a: 'Repository', v: h('span.st-val', {text: c.repo})}),
      Object.assign(row('sync', {flat: true, a: 'Sync now', tap: e => { e.currentTarget.querySelector('b').textContent = 'Syncing'; S.sync(); }}), {className: 'row flat st-go'}),
      Object.assign(row('off', {flat: true, a: 'Disconnect', tap: e => { const b = e.currentTarget.querySelector('b'); U.sure(b, 'Tap again to disconnect. Your data stays here.', () => { S.disconnect(); tell(`Disconnected. Your data is still on this ${HERE}.`); }); }}), {className: 'row flat st-go st-bad'}))];
  };
  U.open(steady(() => {
    const D = S.D, t = U.today(), f = M.fresh(D, t), copies = S.copies(), oldest = D.settings.accounts.map(a => a.balAt || '').sort()[0];
    const name = h('input', {type: 'text', value: D.settings.name || '', maxlength: 30, placeholder: 'Not set', autocomplete: 'given-name', 'data-k': 'name', 'aria-label': 'Your name', onkeydown: e => { if (e.key === 'Enter') e.target.blur(); }, onchange: e => { const v = e.target.value.trim(), r = S.set(q => { if (v) q.name = v; else delete q.name; }); tell(v ? 'Hello ' + v + '.' : 'Name removed.', {undo: r.undo}); }});
    return {title: 'Settings', tall: true, body: [
      h('section.st-group', h('h3', {text: 'Sync'}), live(sync)),
      group('Accounts', D.settings.accounts.map(a => link('a' + a.id, {icon: iconFor(a), hue: U.hueAc(a.id), a: a.name, b: isCard(a) ? 'What you owe' : null, v: U.amt(M.bal(S.D, a.id), {places: 2})}, () => U.account(a.id))), link('new', {icon: 'plus', a: 'Add an account'}, () => editAccount())),
      h('section.st-group', h('h3', {text: 'Look'}), h('div.st-rows', h('div.st-seg', choice('Look', [['', 'Same as ' + (HERE === 'phone' ? 'iPhone' : HERE)], ['light', 'Light'], ['dark', 'Dark']], S.ui.look || '', look => { S.setUI({look}); wear(look); U.refresh(); })),
        toggle('hush', {icon: 'eyeoff', hue: 'h5', a: 'Hide amounts', b: `Dots instead of dollars, on this ${HERE}`}, S.ui.hush, () => { S.setUI({hush: !S.ui.hush}); U.refresh(); }),
        toggle('flat', {icon: 'peak', hue: 'h0', a: '3D picture', b: 'The road on Home. Off is easier on the battery'}, !S.ui.flat, () => { S.setUI({flat: !S.ui.flat}); U.refresh(); }))),
      h('section.st-group', h('h3', {text: 'You'}), h('div.st-rows', h('label.row.st-name', U.tile('person', 'h1'), h('span.rt', h('b', {text: 'Your name'}), h('small', {text: 'Only for the greeting'})), name))),
      group('Your data',
        link('up', {icon: 'paste', hue: 'h1', a: 'Catch up', b: 'Put in many entries at once', v: f.entry ? U.day(f.entry) : null}, () => U.catchUp()),
        link('check', {icon: 'check', hue: 'h0', a: 'Balance check', b: 'Compare with your bank', v: oldest ? U.day(oldest) : null}, () => U.check()),
        link('save', {icon: 'share', hue: 'h3', a: 'Save a backup', b: S.ui.backup ? 'Last one ' + U.day(S.ui.backup).replace(/^[TY]/, l => l.toLowerCase()) : 'One file with everything'}, backUp),
        link('load', {icon: 'file', hue: 'h2', a: 'Load a backup', b: 'A file you saved before'}, loadFile),
        copies.length ? link('copies', {icon: 'undo', hue: 'h4', a: 'Earlier copies', b: 'From the last days you opened the app', v: String(copies.length)}, earlier) : null,
        S.broken ? link('broken', {icon: 'warn', hue: 'st-warn', a: 'Text that could not be read', b: `Found on this ${HERE} at the start. Keep it as a file`}, () => saveFile(S.broken, 'money-trail-damaged.txt')) : null),
      h('section.st-group.st-about', h('h3', {text: 'What is kept where'}), h('div.st-rows',
        U.row({icon: 'home', hue: 'h0', a: 'On this ' + HERE, b: 'Everything you write down, and a copy from each of the last three days you opened the app.'}),
        U.row({icon: 'cloud', hue: 'h3', a: 'In your private copy', b: 'The same data, in a GitHub repository that only you can open. Only if you connect it.'}),
        U.row({icon: 'close', hue: 'h5', a: 'Nowhere else', b: 'No bank login, no ads, nobody watching. Money Trail only writes things down. It can never move money.'})))
    ]};
  }));
};

/* ---------- files and earlier copies ---------- */
/* Puts another file in the place of the present data. The store makes that hold on every device, and hands back the way to undo it. */
const swap = o => { const r = S.replace(o), m = S.ui.moves; if (!m || Object.values(S.D.items).some(x => x.x && x.d === m.day && x.ac === m.from && m.list.some(q => q.ac === x.o && q.a === x.a))) return r; S.setUI({moves: null}); return {undo: () => { r.undo(); S.setUI({moves: m}); }}; };
const facts = D => ({n: Object.keys(D.items).length, last: Object.values(D.items).reduce((m, x) => x.d > m ? x.d : m, ''), ac: D.settings.accounts.length});
function preview(o, title, name) {
  U.open(() => {
    const now = S.D, a = facts(o), b = facts(now), same = (x, y) => M.canon(Object.assign({}, x, {u: 0})) === M.canon(Object.assign({}, y, {u: 0}));
    const back = Object.keys(o.items).filter(id => !now.items[id]).length, gone = Object.keys(now.items).filter(id => !o.items[id]).length, other = Object.keys(o.items).filter(id => now.items[id] && !same(o.items[id], now.items[id])).length;
    const what = [back && U.n(back, 'entry', 'entries') + (back === 1 ? ' comes' : ' come') + ' back', gone && U.n(gone, 'entry', 'entries') + (gone === 1 ? ' goes' : ' go') + ' away', other && `${other} ${other === 1 ? 'is' : 'are'} different`].filter(Boolean), line = (k, x, y) => h('tr', h('th', {scope: 'row', text: k}), h('td', {text: x}), h('td', {text: y}));
    return {title, body: [name ? h('p.say', {text: name}) : null,
      h('table.st-table', h('thead', h('tr', h('td'), h('th', {scope: 'col', text: 'This one'}), h('th', {scope: 'col', text: 'Now'}))), h('tbody', line('Entries', a.n, b.n), line('Newest', a.last ? U.date(a.last) : 'None', b.last ? U.date(b.last) : 'None'), line('Accounts', a.ac, b.ac))),
      h('p.say', {text: (what.length ? what.join(', ').replace(/^./, l => l.toUpperCase()) + '. ' : 'The entries are the same. ') + 'What you have now is kept as an earlier copy' + (S.conn() ? ', and your private copy changes too.' : '.')})].filter(Boolean),
    foot: [U.btn('main', 'Use this one', () => { const done = swap(o); U.close(); U.toast(`Loaded ${U.n(a.n, 'entry', 'entries')}.`, {undo: done.undo}); }), U.btn('', 'Keep what I have', () => U.back())]};
  });
}
const loadFile = () => pick('.json,application/json,text/plain', async f => {
  const o = S.open(await fileText(f)); if (!o) return U.toast('That is not a Money Trail file. Look for one called money-trail-data.', {ms: 7000});
  if (S.D) return preview(o, 'Load this file?', f.name); swap(o); U.go('home'); U.toast(`Loaded ${U.n(facts(o).n, 'entry', 'entries')}.`);
});
/* The copies the app made by itself, newest first. Without data there is nothing to compare with, so a tap simply opens one. */
const copyRows = () => S.copies().map((c, i) => { const o = S.open(c.data), n = facts(o || {items: {}, settings: {accounts: []}}); return o && row('copy' + i, {icon: 'undo', hue: 'h4', a: U.day(c.day), b: U.n(n.n, 'entry', 'entries') + (n.last ? ', newest ' + U.date(n.last) : ''), end: chev(), tap: () => { if (S.D) preview(o, 'Go back to ' + U.day(c.day) + '?'); else { swap(o); U.go('home'); U.toast(`Back to ${U.day(c.day)}.`); } }}); }).filter(Boolean);
const earlier = () => U.open(() => ({title: 'Earlier copies', body: [h('p.say', {text: `The app keeps one copy for each of the last three days you opened it, only on this ${HERE}.`}), h('div.st-rows', copyRows())]}));

/* ---------- connecting the private copy ---------- */
const GITHUB = 'https://github.com/';
const door = (text, href) => h('a.btn.slim', {href, target: '_blank', rel: 'noopener noreferrer'}, text, U.icon('share'));
U.connect = function () {
  const c = S.conn(), host = location.hostname.match(/^([\w-]+)\.github\.io$/i), st = {repo: c ? c.repo : host ? host[1] + '/money-data' : '', busy: false};
  /* The form on GitHub opens filled in. Two keys cannot have the same name there, so the day is part of it. */
  const KEY = GITHUB + 'settings/personal-access-tokens/new?' + new URLSearchParams({name: 'Money Trail ' + U.date(U.today()) + ' ' + U.today().slice(0, 4), description: 'Lets Money Trail read and save its one data file', expires_in: '366', contents: 'write'});
  const err = h('p.err', {role: 'alert'}), key = h('input.in', {type: 'password', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', placeholder: 'github_pat_\u2026', 'aria-label': 'The key', onkeydown: e => { if (e.key === 'Enter') join(); }});
  const name = h('input.in', {type: 'text', value: st.repo, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', placeholder: 'your-name/money-data', 'aria-label': 'Repository', onkeydown: e => { if (e.key === 'Enter') key.focus(); }});
  const go = U.btn('main', 'Connect', () => join());
  async function join() {
    if (st.busy) return; st.busy = true; go.disabled = true; go.textContent = 'Connecting'; err.replaceChildren();
    const bad = await S.connect(name.value, key.value); st.busy = false; go.disabled = false; go.textContent = 'Connect'; if (bad) { err.replaceChildren(bad); err.scrollIntoView({block: 'center'}); return; }
    key.value = ''; const n = S.D ? facts(S.D).n : 0; if (S.D) U.back(); else U.close(); tell(S.D ? `Connected. ${U.n(n, 'entry', 'entries')} in your private copy.` : 'Connected. There is nothing in it yet.');
  }
  const step = (n, title, ...kids) => h('li.st-step', h('i', {'aria-hidden': 'true', text: n}), h('div', h('h3', {text: title}), kids));
  U.open(() => ({title: c ? 'Connect again' : 'Your private copy', tall: true, hold: true, body: [
    c ? live(() => [state()]) : h('p.say', {text: 'Your data goes into a place on GitHub that only you can open. It takes about two minutes, once.'}),
    h('ol.st-steps',
      step(1, 'Make the place', h('p.say', 'The page opens filled in. Check that it says ', h('b', {text: 'Private'}), ', then tap Create repository.'), door('Open GitHub', GITHUB + 'new?' + new URLSearchParams({name: 'money-data', visibility: 'private', description: 'Money Trail data'}))),
      step(2, 'Make a key for it', h('p.say', 'Under Repository access choose ', h('b', {text: 'Only select repositories'}), ' and pick ', h('b.nowrap', {text: 'money-data'}), '. Contents is already set to Read and write. Tap Generate token and copy it.'), door('Open the key page', KEY)),
      step(3, 'Paste the key here', h('div.st-two1', labelled('Repository', name), labelled('Key', key)), err, h('p.say', {text: `The key stays on this ${HERE} and is sent only to GitHub. It is never shown again. After a year it runs out, and the app asks for a new one.`})))
  ], foot: [go]}));
};

/* ---------- the first page ---------- */
/* A small, complete file with one account: enough for the whole app to work. */
function startFresh() {
  const st = {name: '', bal: null}, err = h('p.err', {role: 'alert'});
  const go = () => { if (st.bal == null) { err.replaceChildren('How much is in it now? A rough figure is fine, you can correct it later.'); return; }
    const o = S.open(JSON.stringify({settings: {accounts: [{id: S.newId(), name: st.name.trim() || 'Everyday', type: 'bank', bal: st.bal, balAt: U.today(), balT: Date.now()}], bills: [], pots: {}}, items: {}, gone: {}, su: Date.now()}));
    S.replace(o); U.go('home'); U.toast('Ready. Tap + to write down what you spend.', {ms: 6000}); };
  U.open(() => ({title: 'Start fresh', hold: true, body: [h('p.say', {text: 'One account is enough to begin. You can add the others later.'}),
    labelled('What do you call it?', h('input.in', {type: 'text', value: st.name, placeholder: 'Everyday', maxlength: 40, autocomplete: 'off', 'data-first': true, oninput: e => { st.name = e.target.value; }})),
    labelled('How much is in it now?', money({label: 'How much is in it now', minus: true, input: v => { st.bal = v; err.replaceChildren(); }, enter: go})), err], foot: [U.btn('main', 'Start', go)]}));
}
U.screens.welcome = {render(main, o) {
  U.lid(Infinity);
  const way = (icon, hue, a, b, tap, cls) => { const n = U.row({icon, hue, a, b, tap, end: chev()}); if (cls) n.classList.add(cls); return n; };
  const broken = S.broken, waiting = S.conn() ? live(() => S.D ? [] : [state()]) : null;
  main.replaceChildren(h('div.st-first' + (o.enter ? '.st-enter' : ''),
    h('header.st-sky', landscape(), h('div.st-brand', h('img', {src: 'icon-192.png', alt: '', width: 36, height: 36}), 'Money Trail'), h('h1', {text: broken ? 'Your data could not be opened' : 'Your money, one road from payday to payday'})),
    h('div.st-doors', waiting, broken ? damaged(way) : [
      way('cloud', 'h3', 'Connect my private copy', 'I already use Money Trail', () => U.connect(), 'st-lead'),
      way('file', 'h2', 'Load a backup', 'A file you saved before', loadFile),
      way('spark', 'h4', 'Start fresh', 'One account, two questions', startFresh)],
      h('p.st-quiet', {text: `Everything stays on this ${HERE} and, if you want, in your own private copy.`}))));
}};
/* Text is there but it is no data file. Nothing is written over it until he has kept it, or says so twice. */
function damaged(way) {
  const copies = copyRows(), fresh = way('spark', 'h4', 'Start fresh', 'This writes over the damaged text', e => { const b = e.currentTarget.querySelector('b'); U.sure(b, 'Tap again to start fresh', startFresh); });
  return [h('p.st-calm', {text: `The text on this ${HERE} is damaged, so the app left it alone. Nothing has been deleted. Keep it as a file first, then open one of these.`}),
    way('down', 'h3', 'Keep the damaged text', 'Saves it as a file, exactly as it is', () => saveFile(S.broken, 'money-trail-damaged.txt'), 'st-lead'),
    copies.length ? h('div.st-copies', copies) : null, way('cloud', 'h3', S.conn() ? 'Connect again' : 'Connect my private copy', 'Brings everything back from GitHub', () => U.connect()), way('file', 'h2', 'Load a backup', 'A file you saved before', loadFile), fresh];
}

/* ---------- the landscape on the first page ---------- */
/* Drawn from the same fixed numbers every time: peaks, a lake, pines, and the road from one payday to the next with the car on it.
   1600 by 1000 units. A phone sees the middle (about 490 to 1110), a wide screen sees all of it. Colours live in settings.css. */
function landscape() {
  let seed = 20260115; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let q = Math.imul(seed ^ seed >>> 15, 1 | seed); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };
  const r = (a, b) => a + (b - a) * rnd(), f = n => n.toFixed(1), line = P => P.map(([x, y], i) => (i ? 'L' : 'M') + f(x) + ' ' + f(y)).join(''), range = (a, b, step) => Array.from({length: Math.floor((b - a) / step) + 1}, (_, i) => a + i * step);
  const road = x => 742 + 92 * Math.tanh((x - 800) / 420) + (x < 760 ? 1 : Math.max(.12, 1 - (x - 760) / 260)) * (11 * Math.sin((x - 300) / 74) + 5 * Math.sin(x / 33 + 1)), FROM = 548, NOW = 752, TO = 1046;
  const P = (cls, d) => s('path.' + cls, {d}), out = [];
  /* A smooth line through y(x): a few curves instead of hundreds of short straight pieces. */
  const curve = (y, a, b, n) => { const w = (b - a) / n, k = x => (y(x + 1) - y(x - 1)) / 2; let d = `M${f(a)} ${f(y(a))}`; for (let i = 0; i < n; i++) { const x = a + i * w, e = x + w; d += `C${f(x + w / 3)} ${f(y(x) + k(x) * w / 3)} ${f(e - w / 3)} ${f(y(e) - k(e) * w / 3)} ${f(e)} ${f(y(e))}`; } return d; };

  /* A range: every peak has a bright side towards the light and a dark side away from it, with rock and snow running down both. */
  const range2 = (cls, base, peaks, rough) => {
    const wob = range(0, 1600, 10).map(() => r(-rough, rough)), rise = ([c, w, k], x) => k * Math.pow(Math.max(0, 1 - Math.abs(x - c) / w), 1.12), most = x => Math.max(0, ...peaks.map(p => rise(p, x))), top = x => base - most(x) + (most(x) > 4 ? wob[Math.round(x / 10)] || 0 : 0);
    const crest = range(0, 1600, 10).map(x => [x, top(x)]); let dark = '', rock = '', snow = '';
    peaks.forEach(p => {
      const [c, w, k] = p, n = 11, spine = range(0, n, 1).map(i => [c + (i ? r(-9, 9) + k * .16 * Math.sin(i * .9 + c) * i / n : 0), top(c) + (base - top(c)) * i / n]), side = []; for (let x = c; x > c - w && (x === c || rise(p, x) >= most(x)); x -= 10) side.unshift([x, top(x)]);
      dark += line(side.concat(spine)) + `L${f(side[0][0] - (base - side[0][1]) * .9)} ${base}Z`;
      for (let i = 0; i < k / 5; i++) { const q = r(.06, .74), left = rnd() < .45, x = c + (left ? -1 : 1) * w * q * r(.35, 1), y = top(x) + r(3, 16) + k * .1 * rnd(), l = r(.1, .34) * k, lean = (left ? -1 : 1) * l * r(.25, .8), wd = r(2.5, 8); if (y + l > base) continue;
        const sliver = `M${f(x)} ${f(y)}L${f(x + lean * .5 + wd)} ${f(y + l * .45)}L${f(x + lean)} ${f(y + l)}L${f(x + lean * .4 - wd * .5)} ${f(y + l * .5)}Z`; if (left) snow += sliver; else rock += sliver; }
    });
    return s('g.' + cls, null, P('st-lit', line(crest) + `L1600 ${base}L0 ${base}Z`), P('st-dark', dark), P('st-rock', rock), P('st-snow', snow));
  };
  /* One pine: five or so skirts of branches, never quite even. */
  const pine = (x, y, H) => { const n = H > 34 ? 6 : H > 16 ? 4 : 2, W = H * r(.17, .23), R = [], L = []; for (let i = 1; i <= n; i++) { const yy = y - H + H * .94 * i / n, w = W * Math.pow(i / n, .85); R.push([x + w * r(.85, 1.12), yy + H * .02], [x + w * .42, yy - H * .012]); L.push([x - w * r(.85, 1.12), yy + H * .02], [x - w * .42, yy - H * .012]); } return line([[x, y - H], ...R, ...L.reverse()]) + 'Z'; };
  const wood = (n, from, to, y, lo, hi) => { let d = ''; for (let i = 0; i < n; i++) { const x = r(from, to); d += pine(x, y(x), r(lo, hi)); } return d; };

  /* sky */
  out.push(s('rect.st-air', {width: 1600, height: 1000}), s('circle.st-halo', {cx: 1052, cy: 226, r: 250}), P('st-stars', range(1, 150, 1).map(() => { const x = r(0, 1600), y = Math.pow(rnd(), 1.5) * 470, z = r(.7, 1.9), words = (x > 480 && x < 970 && y > 100 && y < 330) || (x < 610 && y > 160 && y < 440); return words || Math.hypot(x - 1052, y - 226) < 90 ? '' : `M${f(x - z)} ${f(y)}a${f(z)} ${f(z)} 0 1 0 ${f(z * 2)} 0a${f(z)} ${f(z)} 0 1 0 ${f(-z * 2)} 0Z`; }).join('')), s('circle.st-orb', {cx: 1052, cy: 226, r: 33}));
  /* mountains, mist, and the plain with its lake */
  out.push(range2('st-far', 624, [[120, 190, 96], [330, 210, 128], [560, 180, 82], [745, 170, 104], [1130, 200, 150], [1330, 240, 176], [1530, 190, 120]], 3), range2('st-near', 640, [[690, 130, 62], [905, 215, 214], [1052, 150, 142], [1215, 170, 118], [1440, 200, 96], [225, 220, 88]], 3.5), s('rect.st-mist', {y: 520, width: 1600, height: 150}));
  out.push(P('st-plain', `M0 628C300 618 620 636 900 626S1400 616 1600 630V1000H0Z`), P('st-hills', wood(120, 0, 1600, x => 640 + 5 * Math.sin(x / 60), 7, 15)));
  out.push(P('st-lake', 'M838 668C905 650 1010 652 1096 654S1290 646 1372 664C1398 676 1330 700 1262 716S1068 748 1000 738S862 716 822 694C812 684 820 674 838 668Z'), P('st-glint', range(0, 15, 1).map(i => { const w = r(8, 34) * (1 - i / 26), x = 1052 + r(-13, 13), y = 660 + i * 4.9; return `M${f(x - w)} ${f(y)}H${f(x + w)}`; }).join('')));
  out.push(P('st-shore', wood(70, 1090, 1600, x => 690 + 24 * Math.sin((x - 1090) / 160) + r(0, 26), 16, 30) + wood(26, 600, 830, x => 672 + r(0, 20), 13, 24)));

  /* the hillside that carries the road, with folds in the snow */
  const bank = x => road(x) - 17 - 13 * Math.max(0, Math.sin(x / 88 + .6)) - (x < 520 ? (520 - x) * .06 : 0);
  out.push(P('st-back', curve(bank, -20, 1620, 82) + 'V1000H-20Z'), P('st-behind', wood(17, 585, 716, x => bank(x) + 5, 26, 50) + wood(34, 800, 984, x => bank(x) + 5, 26, 54) + wood(40, 1110, 1420, x => bank(x) + 6, 28, 60) + wood(26, 40, 420, x => bank(x) + 6, 24, 56)));
  out.push(P('st-slope', curve(x => road(x) + 8, -20, 1620, 60) + 'V1000H-20Z'));
  let folds = '', lights = ''; for (let x = -80; x < 1640; x += r(12, 30)) { const y = road(x) + r(14, 66), l = r(100, 250), w = r(8, 30), lean = r(-14, 86), d = `M${f(x)} ${f(y)}C${f(x + w * .3)} ${f(y + l * .3)} ${f(x + lean + w)} ${f(y + l * .6)} ${f(x + lean + w * .5)} ${f(y + l)}C${f(x + lean - w * .7)} ${f(y + l * .7)} ${f(x - w * .5)} ${f(y + l * .34)} ${f(x)} ${f(y)}Z`; if (rnd() < .6) folds += d; else lights += d; }
  out.push(P('st-folds', folds), P('st-lights', lights));

  /* the road: what is behind him glows, what is ahead is still dots */
  const way = (a, b) => curve(road, a, b, Math.ceil((b - a) / 27)), tilt = x => Math.atan2(road(x + 8) - road(x - 8), 16) * 180 / Math.PI;
  out.push(P('st-verge', way(-20, 1620)), P('st-road', way(-20, 1620)), P('st-dots', way(NOW + 34, TO)), P('st-glow1', way(FROM, NOW)), P('st-glow2', way(FROM, NOW)), P('st-trail', way(FROM, NOW)));
  const flag = (x, y, H) => s('g', {transform: `translate(${f(x)} ${f(y)})`}, P('st-pole', `M0 0V${-H}`), P('st-flag', `M1 ${-H}c9 -5 15 4 27 -1v15c-12 5 -18 -4 -27 1Z`)), sign = x => s('g', {transform: `translate(${x} ${f(road(x) - 14)})`}, P('st-pole', 'M0 2V-17'), P('st-sign2', 'M0 -31l7.5 7.5l-7.5 7.5l-7.5 -7.5Z'));
  out.push(sign(842), sign(938), flag(FROM, road(FROM) - 12, 52));
  out.push(s('g', {transform: `translate(${TO} ${f(road(TO) - 15)})`}, flag(-31, 0, 66), s('ellipse.st-warmth', {cx: 0, cy: 4, rx: 74, ry: 24}), P('st-wall', 'M-24 0V-22L0 -40L24 -22V0Z'), P('st-roof', 'M-32 -20L0 -45L32 -20L27 -15L0 -36L-27 -15Z'), P('st-chim', 'M11 -40V-52H18V-34Z'), P('st-win', 'M-16 -17h10v9h-10ZM5 -17h11v9h-11ZM-4.5 -30h9v8h-9Z')));
  out.push(s('g.st-car', {transform: `translate(${NOW + 12} ${f(road(NOW + 12) + 1)}) rotate(${f(tilt(NOW + 12))})`}, P('st-beam', 'M24 -9L150 -20V9L24 -5Z'), s('ellipse.st-under', {cx: 0, cy: 1, rx: 32, ry: 4.5}), P('st-body', 'M-29 -4.5C-30 -9.5 -28 -12 -22 -13C-15 -18.4 -8 -20 0 -20C8 -20 13 -16.6 18 -13C25.5 -12 30 -10 29.5 -4.5Z'), P('st-glass', 'M-16 -13C-11.5 -16.6 -7 -18.2 -1 -18.2V-13ZM1.5 -18.2C7 -18 10.5 -15.6 14 -13H1.5Z'), s('circle.st-tyre', {cx: -16, cy: -3.5, r: 5.5}), s('circle.st-tyre', {cx: 16, cy: -3.5, r: 5.5}), P('st-lamp', 'M25.5 -11h3v3.6h-3Z'), P('st-tail', 'M-29.2 -11h3v3.4h-3Z')));

  /* pines in front, larger as they come closer, then everything melts into the page */
  const clear = [[FROM, 46], [NOW + 12, 40], [TO, 46]], front = (n, a, b, lo, hi, H1, H2) => { let d = ''; for (let i = 0; i < n; i++) { const x = r(a, b), y = road(x) + r(lo, hi), H = r(H1, H2); if (!clear.some(([c, w]) => Math.abs(x - c) < w && y - H < road(c) + 50)) d += pine(x, y, H); } return d; };
  out.push(P('st-front', front(16, 460, 640, 74, 150, 44, 74) + front(26, 850, 1110, 66, 140, 40, 70) + front(30, 1130, 1600, 70, 170, 44, 84) + front(24, 0, 430, 70, 180, 46, 88)), P('st-close', front(9, 470, 610, 170, 240, 74, 108) + front(12, 900, 1130, 160, 230, 70, 104) + front(16, 1140, 1600, 180, 250, 80, 116) + front(14, 0, 440, 190, 270, 80, 118)));
  out.push(s('rect.st-melt', {y: 780, width: 1600, height: 220}));
  const shade = (id, a, stops) => s('linearGradient', Object.assign({id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0}, a), stops.map(([o, cls]) => s('stop.' + cls, {offset: o})));
  const word = (x, text) => h('span.st-word', {'aria-hidden': 'true', vars: {'--x': x - 800, '--y': 1000 - f(road(x) + 20)}, text});      // real text over the picture, so it keeps its size on every screen
  return h('div.st-view', s('svg.st-scene', {viewBox: '0 0 1600 1000', preserveAspectRatio: 'xMidYMax slice', role: 'img', 'aria-label': 'A road through snowy mountains, from one payday to the next, with a car part of the way along.'}, s('defs', null,
    shade('st-g-air', {y1: 0, y2: 640}, [[0, 'st-a1'], [.55, 'st-a2'], [1, 'st-a3']]), shade('st-g-mist', {y1: 520, y2: 670}, [[0, 'st-f0'], [.75, 'st-f1'], [1, 'st-f1']]), shade('st-g-slope', {y1: 660, y2: 960}, [[0, 'st-s1'], [1, 'st-s2']]), shade('st-g-fold', {y1: 690, y2: 930}, [[0, 'st-k1'], [1, 'st-k0']]), shade('st-g-shine', {y1: 700, y2: 900}, [[0, 'st-j1'], [1, 'st-j0']]), shade('st-g-melt', {y1: 780, y2: 985}, [[0, 'st-b0'], [1, 'st-b1']]),
    s('radialGradient', {id: 'st-g-halo'}, s('stop.st-h1', {offset: .1}), s('stop.st-h0', {offset: 1})), s('linearGradient', {id: 'st-g-beam', x1: 0, x2: 1}, s('stop.st-l1', {offset: 0}), s('stop.st-l0', {offset: 1})), s('radialGradient', {id: 'st-g-warm'}, s('stop.st-w1', {offset: 0}), s('stop.st-w0', {offset: 1}))), out), word(FROM, 'Payday'), word(NOW + 12, 'Today'), word(TO, 'Payday'));
}
})(window);
/* version 20261229b */
