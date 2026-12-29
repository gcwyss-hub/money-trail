/* Money Trail: the frame every page sits in. Building blocks, words for numbers and days, pages, sheets, and messages with Undo. */
(function (root) {
'use strict';
const M = root.MT, S = root.MTStore, I = root.MTIcons, doc = document, $ = id => doc.getElementById(id), U = root.MTUI = {screens: {}, view: 'home', want: {}};
const calm = matchMedia('(prefers-reduced-motion: reduce)'); U.calm = () => calm.matches; U.wide = () => matchMedia('(min-width:980px)').matches;
U.D = () => S.D; U.today = () => M.today(); U.dark = () => { const l = doc.documentElement.dataset.look; return l ? l === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };

/* ---------- building ---------- */
/* h('div.card.big', {text, onclick, style, ...}, child, child) makes an element. Text always goes in as text, never as HTML. */
/* 'Hide amounts' works on every sentence too: while it is on, no sum of money is even put on the page. */
U.hide = t => S.ui.hush && typeof t === 'string' ? t.replace(/[\u2212+-]?\$\d[\d,]*(?:\.\d+)?k?/g, '\u2022\u2022\u2022\u2022') : t;
const put = (n, a, kids) => { for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k === 'text') n.textContent = U.hide(v); else if (k === 'value') n.value = v; else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v); else if (k === 'vars') for (const q in v) n.style.setProperty(q, v[q]); else n.setAttribute(k, v === true ? '' : U.hide(v)); } add(n, kids); return n; };
const add = (n, kids) => { for (const c of kids) if (Array.isArray(c)) add(n, c); else if (c != null && c !== false) n.append(U.hide(c)); };
const split = t => { const p = t.split('.'); return [p[0] || 'div', p.slice(1).join(' ')]; };
const h = U.h = (t, a, ...kids) => { const [tag, cls] = split(t), n = doc.createElement(tag); if (cls) n.className = cls; if (a && (a.nodeType || typeof a !== 'object' || Array.isArray(a))) { kids.unshift(a); a = null; } return put(n, a || {}, kids); };
const s = U.s = (t, a, ...kids) => { const [tag, cls] = split(t), n = doc.createElementNS('http://www.w3.org/2000/svg', tag); if (cls) n.setAttribute('class', cls); if (a && (a.nodeType || typeof a !== 'object' || Array.isArray(a))) { kids.unshift(a); a = null; } return put(n, a || {}, kids); };
U.icon = (name, cls) => s('svg.ic' + (cls ? '.' + cls : ''), {viewBox: '0 0 24 24', 'aria-hidden': 'true'}, s('path', {d: I[name] || I.other}));

/* ---------- words for numbers and days ---------- */
const N2 = new Intl.NumberFormat('en-CA', {minimumFractionDigits: 2, maximumFractionDigits: 2}), N0 = new Intl.NumberFormat('en-CA', {maximumFractionDigits: 0});
/* '$1,250.50'. places: 2 always shows cents, 0 rounds to dollars, left out drops '.00'. Minus is a real minus sign. */
U.cash = (n, places) => { n = M.r2(+n || 0); const a = Math.abs(n), p = places == null ? (a % 1 ? 2 : 0) : places, t = (p ? N2 : N0).format(p ? a : Math.round(a)); return (n < 0 && !/^0(\.00)?$/.test(t) ? '\u2212' : '') + '$' + t; };
/* An amount as an element: hidden by 'Hide amounts', cents small when big is set. o = {plus, places, big} */
U.amt = (n, o) => { o = o || {}; let t = U.cash(n, o.places); if (o.plus && n > 0) t = '+' + t; const e = h('span.amt' + (o.cls ? '.' + o.cls : '')); if (o.big) U.setBig(e, n); else e.textContent = U.hide(t); return e; };
U.setBig = (e, n) => { const t = U.cash(n, 2), i = t.lastIndexOf('.'); if (S.ui.hush) e.textContent = U.hide(t); else e.replaceChildren(t.slice(0, i), h('small', {text: t.slice(i)})); e.dataset.v = n; };
/* When the amount really changed, each digit that differs rolls to its new value; then it is plain text again. */
U.count = (e, to) => {
  const from = +e.dataset.v, a = U.cash(from || 0, 2), b = U.cash(to, 2); U.setBig(e, to); if (!isFinite(from) || a === b || S.ui.hush || U.calm() || !e.animate) return;
  const way = to > from ? 1 : -1, cut = t => { const i = t.lastIndexOf('.'); return [t.slice(0, i), t.slice(i)]; }, [A, Ac] = cut(a), [B, Bc] = cut(b); let last = null, n = 0;
  const cells = (o, w) => [...w].map((ch, i) => { const was = o[o.length - w.length + i] || ''; if (ch === was || !/\d/.test(ch)) return ch; const nw = h('i', {text: ch}), od = h('i.od', {text: /\d/.test(was) ? was : '', 'aria-hidden': 'true'}), opt = {duration: 620, delay: 26 * n++, easing: 'cubic-bezier(.2,.9,.2,1)', fill: 'backwards'}; last = nw.animate([{transform: `translateY(${way * 100}%)`}, {transform: 'none'}], opt); od.animate([{transform: 'none'}, {transform: `translateY(${way * -100}%)`}], Object.assign({}, opt, {fill: 'both'})); return h('span.dg', nw, od); });
  const top = cells(A, B), low = cells(Ac, Bc); e.replaceChildren(...top, h('small', low)); const done = () => { if (+e.dataset.v === to) U.setBig(e, to); }; if (last) last.onfinish = done; setTimeout(done, 1300);
};
/* A small tick you can feel on an iPhone. Only a real tap can give it, through a hidden switch laid over the button; elsewhere nothing changes. */
U.tick = b => { if (!('switch' in HTMLInputElement.prototype) || !matchMedia('(pointer:coarse)').matches) return b; b.append(h('label.hp', {'aria-hidden': 'true'}, h('input', {type: 'checkbox', switch: true, tabindex: -1, onclick: e => e.stopPropagation()}))); return b; };
const F = (d, o) => M.dt(d).toLocaleDateString('en-US', o);
U.date = d => F(d, {month: 'short', day: 'numeric'}).replace(' ', '\u00a0'); U.long = d => F(d, {month: 'long', day: 'numeric'}); U.week = d => F(d, {weekday: 'long'});
U.day = d => { const g = M.gap(d, M.today()); return g === 0 ? 'Today' : g === 1 ? 'Yesterday' : g === -1 ? 'Tomorrow' : F(d, d.slice(0, 4) === M.today().slice(0, 4) || Math.abs(g) < 200 ? {weekday: 'short', month: 'short', day: 'numeric'} : {month: 'short', day: 'numeric', year: 'numeric'}).replace(/ (\d)/, '\u00a0$1'); };
U.in = d => { const g = M.gap(M.today(), d); return g === 0 ? 'today' : g === 1 ? 'tomorrow' : g > 1 ? 'in ' + g + ' days' : g === -1 ? 'yesterday' : -g + ' days ago'; };
U.nth = n => n + (n % 100 > 3 && n % 100 < 21 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
U.n = (n, one, many) => N0.format(n) + ' ' + (n === 1 ? one : many || one + 's');

/* ---------- colours and icons that mean the same thing everywhere ---------- */
/* h0 to h3 are the spending accounts in his order, h4 is the bills account, h5 is everything else. Put the class on an element, then use var(--c) and var(--t). */
U.hueAc = id => { const P = M.pots(S.D, M.today()), i = P.findIndex(p => p.ac === id); return i >= 0 ? 'h' + i % 4 : S.D.settings.accounts[0] && S.D.settings.accounts[0].id === id ? 'h4' : 'h5'; };
U.hueCat = c => { const P = M.pots(S.D, M.today()), i = P.findIndex(p => p.cats.includes(c)); return i >= 0 ? 'h' + i % 4 : M.FIXED[c] || c === 'fees' ? 'h4' : 'h5'; };
U.hue = x => x.x ? 'h5' : x.f === 'in' ? 'h0' : U.hueCat(x.c);
U.iconOf = x => x.x ? 'move' : x.f === 'in' ? 'income' : I[x.c] ? x.c : 'other';
U.what = x => x.x ? M.an(S.D, x.ac) + (x.o ? ' \u2192 ' + M.an(S.D, x.o) : '') : (x.f === 'in' ? 'Came in' : M.CATS[x.c] || 'Other') + (M.an(S.D, x.ac) ? ' \u00b7 ' + M.an(S.D, x.ac) : '');
U.tile = (icon, hue) => h('span.tile.' + (hue || 'h5'), U.icon(icon));
/* One entry as a row. o.date adds the day. A tap opens it. */
U.entry = (x, o) => h('button.row', {type: 'button', onclick: () => U.edit(x.id), 'data-id': x.id}, U.tile(U.iconOf(x), U.hue(x)), h('span.rt', h('b', {text: x.w || M.CATS[x.c] || 'Entry'}), h('small', {text: (o && o.date ? U.day(x.d) + ' \u00b7 ' : '') + (o && o.short && !x.x && x.f !== 'in' && M.an(S.D, x.ac) || U.what(x))})), U.amt(x.a, {plus: x.f === 'in' && !x.x, places: 2, cls: x.x ? 'mut' : x.f === 'in' ? 'good' : ''}));
U.row = o => h((o.tap ? 'button' : 'div') + '.row' + (o.flat ? '.flat' : '') + (o.hue ? '.' + o.hue : ''), {type: o.tap ? 'button' : null, onclick: o.tap, 'aria-label': o.say}, o.icon ? U.tile(o.icon, o.hue) : o.lead, h('span.rt', h('b', {text: o.a}), o.b ? h('small', o.b) : null, o.more), o.v != null ? (typeof o.v === 'object' ? o.v : h('span.amt' + (o.cls ? '.' + o.cls : ''), {text: o.v})) : null, o.end);
U.card = (title, right, ...kids) => h('section.card', h('div.ch', h('h2', {text: title}), right != null && (right.nodeType ? right : h('span.amt.mut', {text: right}))), kids);
U.btn = (cls, text, fn, icon) => { const b = h('button.btn' + (cls ? '.' + cls : ''), {type: 'button', onclick: fn}, icon ? U.icon(icon) : null, text); return /main/.test(cls || '') ? U.tick(b) : b; };
U.link = (text, fn) => h('button.link', {type: 'button', onclick: fn, text});
U.bar = (part, hue) => h('span.bar' + (hue ? '.' + hue : ''), h('i', {vars: {'--v': Math.max(0, Math.min(1, part || 0))}}));
U.title = (text, ...right) => h('div.title', h('h1', {text}), right);

/* ---------- pages ---------- */
const main = $('main'), nav = $('nav'), NAMES = {home: ['Home', 'home'], activity: ['Activity', 'list'], insights: ['Insights', 'chart'], plan: ['Plan', 'plan']}, ORDER = Object.keys(NAMES), spot = {};
let lid, lidAt = 120, drawn = '';
function frame() {
  lid = h('button.lid.glass', {type: 'button', tabindex: -1, 'aria-hidden': 'true', onclick: () => scrollTo({top: 0, behavior: U.calm() ? 'auto' : 'smooth'})}); doc.body.insertBefore(lid, nav); doc.body.insertBefore(h('i', {id: 'cap', 'aria-hidden': 'true'}), nav);
  nav.append(h('div.brand', h('img', {src: 'icon-192.png', alt: '', width: 34, height: 34}), 'Money Trail'), h('div.tabs.glass', h('i'), ORDER.map(k => h('a', {href: '#' + k, 'data-v': k, onclick: e => { e.preventDefault(); if (U.view === k) scrollTo({top: 0, behavior: U.calm() ? 'auto' : 'smooth'}); else U.go(k); }}, U.icon(NAMES[k][1]), h('span', {text: NAMES[k][0]})))), h('button', {id: 'add', type: 'button', 'aria-label': 'Add what you spent', onclick: () => U.add()}, U.icon('plus'))); if (U.wide()) { doc.body.insertBefore(nav, main); nav.after(toast); }
  const bar = nav.querySelector('.tabs'); let g = null; const at = e => { const r = bar.getBoundingClientRect(); return Math.max(0, Math.min(3, (e.clientX - r.left - 5) / (r.width - 10) * 4 - .5)); };      // slide a finger along the bar to change page
  bar.addEventListener('pointerdown', e => { g = U.wide() || e.pointerType === 'mouse' ? null : {x: e.clientX, on: false}; });
  bar.addEventListener('pointermove', e => { if (!g) return; if (!g.on && Math.abs(e.clientX - g.x) > 10) { g.on = true; bar.classList.add('held'); try { bar.setPointerCapture(e.pointerId); } catch (x) {} } if (g.on) bar.style.setProperty('--at', at(e).toFixed(3)); });
  const up = e => { if (g && g.on) { bar.classList.remove('held'); const k = ORDER[Math.round(at(e))]; if (e.type === 'pointerup' && k !== U.view) U.go(k); else bar.style.setProperty('--at', ORDER.indexOf(U.view)); } g = null; }; bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
  doc.addEventListener('touchstart', () => {}, {passive: true});                                      // iOS shows pressed buttons only when something listens
  addEventListener('scroll', () => { doc.body.classList.toggle('down', scrollY > 40); lid.classList.toggle('on', scrollY > lidAt); const v = U.screens[U.view]; if (v && v.scroll) v.scroll(scrollY); }, {passive: true});
}
U.lid = (at, ...kids) => { lidAt = at; lid.replaceChildren(); add(lid, kids); lid.classList.toggle('on', scrollY > lidAt); };
U.go = function (view, want) {
  if (!U.screens[view]) view = 'home'; const from = U.view, same = from === view; if (!same) spot[from] = scrollY; U.want = want || {}; if (sheet.open) shut(true);
  const turn = () => { U.view = view; if (location.hash !== '#' + view) history.pushState(null, '', '#' + view); draw(true); scrollTo(0, want && want.top !== false || same ? 0 : spot[view] || 0); };
  turn(); if (!same && !U.calm() && main.animate) main.animate([{opacity: 0}, {opacity: 1}], {duration: 170, easing: 'ease-out'}); if (U.wide()) main.focus({preventScroll: true});
};
addEventListener('popstate', e => { const v = location.hash.slice(1) || 'home'; if (sheet.open) shut(true); if (U.screens[v] && v !== U.view) { spot[U.view] = scrollY; U.view = v; U.want = {}; draw(!e.hasUAVisualTransition); scrollTo(0, spot[v] || 0); } });
function draw(enter) {
  const D = S.D, v = D ? U.view : 'welcome', scr = U.screens[v]; drawn = M.today(); nav.hidden = !D; doc.documentElement.classList.toggle('hush', !!S.ui.hush); main.dataset.view = doc.body.dataset.view = v; lidAt = 90;
  if (D) { nav.querySelectorAll('.tabs a').forEach(a => { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); nav.querySelector('.tabs').style.setProperty('--at', Math.max(0, ORDER.indexOf(v)));
    const run = M.pots(D, drawn).filter(p => !p.carry), left = run.reduce((n, p) => n + p.left, 0), t = nav.querySelector('[data-v=home] span'); t.replaceChildren(h('span.nm', {text: 'Home'}), run.length ? h('span.amt', {text: U.cash(left, 0)}) : null || ''); t.className = run.length ? 'has' : ''; t.parentNode.setAttribute('aria-label', run.length ? 'Home, ' + U.hide(U.cash(left, 0)) + ' left' : 'Home'); }
  for (const k in U.screens) if (k !== v && U.screens[k].leave && U.screens[k].on) { U.screens[k].on = false; U.screens[k].leave(); } scr.on = true; scr.render(main, {enter: !!enter && !U.calm(), D, t: drawn});
}
U.draw = draw;
/* Redraw after a change, but never while a finger is down, so nothing moves under it. */
let down = 0, due = 0, wait = null; const free = () => !down || Date.now() - down > 4000;
['pointerdown', 'pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { down = n === 'pointerdown' ? Date.now() : 0; }, {capture: true, passive: true}));
U.refresh = function () { due = 1; clearTimeout(wait); const go = () => { if (!due) return; if (!free()) { wait = setTimeout(go, 150); return; } due = 0; draw(false); if (sheet.open && stack.length && !typing()) U.redraw(); }; wait = setTimeout(go, 30); };
const typing = () => { const a = doc.activeElement; return stack.length && stack[stack.length - 1].hold || (a && sheet.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)); };
setInterval(() => { if (drawn && drawn !== M.today() && doc.visibilityState === 'visible') U.refresh(); }, 30000); doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible' && drawn && drawn !== M.today()) U.refresh(); });

/* ---------- sheets ---------- */
/* U.open(make) shows a sheet. make() returns {title, body:[...], foot:[...], tall, hold, right, done}. Opening another puts it on top, with a way back. */
const sheet = $('sheet'), stack = []; let was = null;
U.open = function (make, o) { const top = stack[stack.length - 1]; if (top) top.y = body() ? body().scrollTop : 0; stack.push(Object.assign({make, y: 0}, o)); build('in'); };
U.redraw = () => { const t = stack[stack.length - 1]; if (!t) return; t.y = body() ? body().scrollTop : 0; const held = sheet.contains(doc.activeElement); build(); if (held && !sheet.contains(doc.activeElement)) $('sheet-title').focus({preventScroll: true}); };
U.back = () => { if (stack.length < 2) return shut(); const t = stack.pop(); if (t.done) t.done(); build('back'); };
U.close = () => shut(); U.sheetOpen = () => sheet.open;
/* On a phone an open sheet covers the page, so whatever moves back there can rest until it goes away. */
U.covered = () => sheet.open && !sheet.classList.contains('bye') && !U.wide(); const cover = () => doc.dispatchEvent(new Event('mt:cover'));
const body = () => sheet.querySelector('.sb');
function build(how) {
  const t = stack[stack.length - 1], v = t.make(); t.hold = !!v.hold; t.done = v.done; sheet.classList.toggle('tall', !!v.tall); sheet.classList.remove('bye'); sheet.style.setProperty('--drag', '0px');
  const b = h('div.sb' + (how && sheet.open ? '.swap' : ''), v.body), said = sheet.querySelector('.tb'); sheet.replaceChildren(h('div.grab', h('div.sh', stack.length > 1 ? h('button.round', {type: 'button', 'aria-label': 'Back', onclick: U.back}, U.icon('back')) : null, h('h2', {id: 'sheet-title', tabindex: -1, 'data-quiet': true, text: v.title}), v.right || null, h('button.round', {type: 'button', 'aria-label': 'Close', onclick: () => shut()}, U.icon('close')))), b); if (said && said.firstChild) sheet.append(said); if (v.foot) sheet.append(h('div.sf', v.foot));      // a message with its Undo outlives the redraw
  if (!sheet.open) { was = doc.activeElement; sheet.showModal(); nav.classList.toggle('away', !U.wide()); cover(); } b.scrollTop = how === 'in' ? 0 : t.y; if (how) { const f = sheet.querySelector('[data-first]') || sheet.querySelector('h2'); f.focus({preventScroll: true}); } if (v.ready) v.ready();
}
/* The page was drawn again meanwhile: the same row, or the only button that looks the same. */
const again = b => { if (b.dataset.id) return main.querySelector('[data-id="' + b.dataset.id + '"]'); const name = n => n.getAttribute('aria-label') || n.textContent, L = [...main.querySelectorAll('button')].filter(n => n.className === b.className); return L.find(n => name(n) === name(b)) || (L.length === 1 ? L[0] : null); };
function shut(now) { if (!sheet.open) return; while (stack.length) { const t = stack.pop(); if (t.done) t.done(); } nav.classList.remove('away'); const end = () => { if (stack.length) return; sheet.classList.remove('bye'); sheet.close(); sheet.replaceChildren(); sheet.style.cssText = ''; const to = was && !was.isConnected ? again(was) : was; if (to && to.isConnected) to.focus({preventScroll: true}); was = null; }; if (now) end(); else { sheet.classList.add('bye'); setTimeout(end, U.calm() ? 60 : 225); } cover(); }
sheet.addEventListener('cancel', e => { e.preventDefault(); if (stack.length > 1) U.back(); else shut(); }); sheet.addEventListener('click', e => { if (e.target !== sheet) return; const r = sheet.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) shut(); });
/* Pull it down to put it away. iOS decides on the first movement of a finger whether the page scrolls, so the choice is made right there. */
{ let g = null; const own = (n, side) => { for (; n && n !== sheet; n = n.parentElement) { if (n.matches('[data-still],input,textarea,select') || side && n.matches('.chips,[data-x]')) return true; const a = getComputedStyle(n).touchAction; if (!n.matches('.grab') && (a === 'none' || side && a === 'pan-y')) return true; } return false; };
  sheet.addEventListener('touchstart', e => { const p = e.touches[0]; g = e.touches.length === 1 && !U.wide() ? {x: p.clientX, y: p.clientY, last: p.clientY, time: e.timeStamp, v: 0, mode: ''} : null; }, {passive: true});
  sheet.addEventListener('touchmove', e => {
    if (!g) return; const p = e.touches[0], dx = p.clientX - g.x, dy = p.clientY - g.y;
    if (!g.mode) { if (Math.hypot(dx, dy) < 4 && e.target.closest('button,a,label')) return; const sb = e.target.closest('.sb'), side = Math.abs(dx) > Math.abs(dy), long = sb && sb.scrollHeight > sb.clientHeight + 1; g.mode = !e.cancelable || own(e.target, side) || long && (side || dy < 0 || sb.scrollTop > 0) ? 'page' : 'drag'; if (g.mode === 'drag') { g.y = g.last = p.clientY; sheet.style.transition = 'none'; } }
    if (g.mode !== 'drag') return; e.preventDefault(); const d = p.clientY - g.y, dt = e.timeStamp - g.time; sheet.style.setProperty('--drag', (d > 0 ? d : -Math.pow(-d, .6)).toFixed(1) + 'px'); if (dt > 0) { g.v = .6 * (p.clientY - g.last) / dt + .4 * g.v; g.last = p.clientY; g.time = e.timeStamp; }
  }, {passive: false});
  const end = e => { if (g && g.mode === 'drag') { const y = parseFloat(sheet.style.getPropertyValue('--drag')) || 0, v = e.timeStamp - g.time > 90 ? 0 : g.v; sheet.style.transition = 'transform .4s cubic-bezier(.32,.72,0,1)'; if (e.type === 'touchend' && (y > sheet.offsetHeight * .3 && v > -.15 || y > 20 && v > .45)) shut(); else sheet.style.setProperty('--drag', '0px'); } g = null; };
  sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', end); }
/* While he types, the sheet sits on top of the keyboard. It goes by the focused field, because iOS can report old sizes after the keyboard has gone. */
if (root.visualViewport) { const v = root.visualViewport, fit = () => { const f = doc.activeElement, board = innerHeight - v.height, kb = board - v.offsetTop, up = sheet.open && !U.wide() && v.scale < 1.05 && board > 90 && kb > 0 && f && sheet.contains(f) && f.matches('input,textarea'); sheet.style.bottom = up ? kb + 'px' : ''; sheet.style.maxHeight = up ? 'calc(' + v.height + 'px - var(--top) - 14px)' : ''; sheet.classList.toggle('kb', !!up); if (up && !sheet.querySelector('.ad-tray')) f.scrollIntoView({block: 'nearest'}); }; v.addEventListener('resize', fit); v.addEventListener('scroll', fit); sheet.addEventListener('focusout', () => requestAnimationFrame(fit)); }

/* Syncing that only starts again when he does something about it. A lost connection or a busy GitHub comes back by itself. */
U.stopped = () => S.state === 'fail' && ['key', 'repo', 'public', 'data'].includes(S.why);

/* ---------- messages ---------- */
const toast = $('toast'); let gone = null, note = null;
U.toast = function (text, o) {
  o = o || {}; clearTimeout(gone); const n = h('div.note', h('span', {text}), o.undo ? h('button', {type: 'button', text: o.label || 'Undo', onclick: () => { hide(); o.undo(); if (!o.label) U.toast('Undone'); }}) : null); let box = toast; if (sheet.open && !sheet.classList.contains('bye')) { box = sheet.querySelector('.tb') || sheet.insertBefore(h('div.tb', {role: 'status'}), body().nextSibling); }
  const hide = () => { clearTimeout(gone); n.classList.add('bye'); setTimeout(() => { const had = n.contains(doc.activeElement); n.remove(); if (had) (sheet.open ? $('sheet-title') : main).focus({preventScroll: true}); }, 200); }; if (note) note.remove(); note = n; box.replaceChildren(n); gone = setTimeout(hide, o.ms || (o.undo ? 7000 : 2200 + text.length * 35));
};
doc.addEventListener('keydown', e => { if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key !== 'z' || /INPUT|TEXTAREA/.test(doc.activeElement.tagName)) return; const b = note && !note.classList.contains('bye') && note.isConnected && note.querySelector('button'); if (b && b.textContent === 'Undo') { e.preventDefault(); b.click(); } });
/* What to say after a save: the name, the amount, and what is left where it came from. */
U.saved = (x, word) => { const a = M.acct(S.D, x.ac), v = a ? M.bal(S.D, a.id) : 0; return (word || 'Added') + ' ' + (x.w || 'entry') + ', ' + U.cash(x.a) + '.' + (a ? ' ' + a.name + (a.type === 'credit' ? (v > 0 ? ' owes ' + U.cash(v) : v < 0 ? ' is paid ahead by ' + U.cash(-v) : ' is paid off') : ' has ' + U.cash(v)) + '.' : ''); };
U.sure = (b, text, fn) => { if (b.dataset.sure) fn(); else { b.dataset.sure = 1; b.textContent = text; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; } }, 6000); } };

/* Every page can call these; the files that own them put the real ones in place. */
['add', 'edit', 'move', 'pot', 'account', 'bill', 'goal', 'payday', 'catchUp', 'check', 'settings', 'connect'].forEach(k => { U[k] = () => U.toast('Not ready yet'); }); U.bills = {open: () => {}, card: () => null}; U.goals = {card: () => null};

U.start = function () { frame(); const v = location.hash.slice(1); U.view = U.screens[v] && v !== 'welcome' ? v : 'home'; if (S.ui.look) doc.documentElement.dataset.look = S.ui.look; draw(true); };
})(window);
/* version 20261229b */
