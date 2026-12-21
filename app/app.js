/* Money Trail. A static page: this file holds no personal data. Everything lives on the phone, and, once sync is
   connected, in one data.json inside the owner's own private GitHub repository. */
(function(){
'use strict';
var KEY = 'moneytrail.app.v1', SKEY = 'moneytrail.sync.v1', D = null, view = 'home', shown = 8, mem = {};
var $ = function(id){ return document.getElementById(id); }, main = $('main'), sheet = $('sheet');
function get(k){ try { return localStorage.getItem(k); } catch (e) { return mem[k] || null; } }
function put(k, v){ mem[k] = v; try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function drop(k){ delete mem[k]; try { localStorage.removeItem(k); } catch (e) {} }
function h(tag, a){ var n = document.createElement(tag); Object.keys(a || {}).forEach(function(k){ var v = a[k]; if (v == null || v === false) return; if (k === 'text') n.textContent = v; else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }); [].slice.call(arguments, 2).forEach(function(c){ if (c != null && c !== false) n.append(c); }); return n; }
function money(n){ return (n < -0.004 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-CA', {minimumFractionDigits:2, maximumFractionDigits:2}); }
function r2(n){ return Math.round(n * 100) / 100; }
function pad(n){ return (n < 10 ? '0' : '') + n; }
function ymd(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function dt(s){ var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2], 12); }
function today(){ return ymd(new Date()); }
function addD(s, n){ var d = dt(s); d.setDate(d.getDate() + n); return ymd(d); }
function gap(a, b){ return Math.round((dt(b) - dt(a)) / 864e5); }
function nice(s){ return dt(s).toLocaleDateString('en-US', {month:'short', day:'numeric'}); }
function num(v){ var n = parseFloat(String(v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? r2(n) : null; }
function toast(t){ var e = $('toast'); e.textContent = t; e.className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(function(){ e.className = ''; }, 2600); }
var CATS = {groceries:'Groceries', transport:'Transport', personal:'Personal care', health:'Health', eating:'Eating out', dinners:'Dinners', fun:'Going out', clothes:'Clothes', shopping:'Shopping', bills:'Bills', housing:'Rent', cash:'e-Transfer or cash', fees:'Fees', other:'Other'};

/* ---- data ---- */
function S(){ return D.settings; }
function acct(id){ return S().accounts.filter(function(a){ return a.id === id; })[0] || null; }
function an(id){ var a = acct(id); return a ? a.name : ''; }
function list(){ return Object.keys(D.items).map(function(k){ var x = D.items[k]; x.id = k; return x; }).sort(function(a, b){ return a.d < b.d ? 1 : a.d > b.d ? -1 : (b.t || 0) - (a.t || 0); }); }
/* A balance is the last typed figure plus every entry made after it. */
function bal(id){
  var a = acct(id); if (!a) return 0; var v = +a.bal || 0, at = a.balAt || '', t0 = a.balT || 0;
  Object.keys(D.items).forEach(function(k){ var x = D.items[k]; if (!(x.d > at || (x.d === at && (x.t || 0) > t0))) return;
    var s = x.x ? (x.ac === id ? -1 : x.o === id ? 1 : 0) : x.ac === id ? (x.f === 'in' ? 1 : -1) : 0; v += (a.type === 'credit' ? -s : s) * x.a; });
  return r2(v);
}
function clean(o){
  if (!o || typeof o !== 'object' || !o.settings || !Array.isArray(o.settings.accounts) || !o.items || typeof o.items !== 'object') return null;
  var it = {}; Object.keys(o.items).forEach(function(k){ var x = o.items[k]; if (x && /^\d{4}-\d\d-\d\d$/.test(x.d) && isFinite(x.a) && /^[\w-]{1,60}$/.test(k)) it[k] = x; });
  o.items = it; o.gone = o.gone || {}; o.su = o.su || 0; o.settings.bills = o.settings.bills || []; o.settings.pots = o.settings.pots || {}; return o;
}
function save(settingsToo){ if (settingsToo) D.su = Date.now(); if (!put(KEY, JSON.stringify(D))) toast('This phone would not save that. Check storage.'); render(); queueSync(); }
function nextPay(){
  var p = S().pay || {}, n = p.next, t = today(); if (!n) return null; var day = +n.slice(8), g = 0;
  while (n <= t && g++ < 240) { if (p.every === '2w') n = addD(n, 14); else { var d = dt(n), y = d.getFullYear(), m = d.getMonth() + 1; n = ymd(new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()), 12)); } }
  return n;
}
function pots(){
  var P = S().pots, g = P.groups || {}, t = today(), np = nextPay(), first = P.first && P.firstUntil && t < P.firstUntil;
  return (P.order || Object.keys(g)).filter(function(k){ return g[k]; }).map(function(k){ var x = g[k], amt = (first ? P.first : P.monthly || {})[k] || 0; return {id:k, name:x.name, ac:x.ac, cats:x.cats || [], what:x.what || '', items:x.items || [], rule:x.rule || '', plan:amt, monthly:(P.monthly || {})[k] || 0, left:bal(x.ac)}; });
}
function due(from, to){
  var out = [], used = {}, all = list().filter(function(x){ return x.f !== 'in' && !x.x; });
  S().bills.forEach(function(b){ var d = dt(from); d.setDate(1); for (var i = 0; i < 15; i++) { var y = d.getFullYear(), m = d.getMonth() + i, last = new Date(y, m + 1, 0).getDate(), s = ymd(new Date(y, m, Math.min(b.day, last), 12)); if (s > to) break; if (s < from || (b.from && s < b.from)) continue;
    var hit = all.filter(function(x){ return !used[x.id] && x.ac === b.ac && Math.abs(x.a - b.amt) <= Math.max(.02, b.amt * .02) && gap(x.d, s) <= 4 && gap(x.d, s) >= -4; })[0]; if (hit) { used[hit.id] = 1; continue; } out.push({b:b, d:s}); } });
  return out.sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
}
function split(amt){
  var sp = S().pots.split || [], rest = amt; return sp.map(function(s, i){
    var last = i === sp.length - 1, have = bal(s.ac), want = +s.amt || 0, note = '', full = false;
    if (s.until) { full = have >= s.until; want = full ? 0 : Math.min(want, r2(s.until - have)); note = full ? 'Full, so skip it' : 'Until it reaches ' + money(s.until); }
    else if (s.topup) { var w = Math.max(0, r2(want - Math.max(0, have))); note = w ? money(have) + ' available · top up to ' + money(want) : 'Still full, so skip it'; full = !w; want = w; }
    else note = i === 0 ? 'Bills reserve' : last ? 'Remaining amount' : 'Builds up over time';
    var got = last ? Math.max(0, rest) : Math.min(rest, want); rest = r2(rest - got); return {name:s.name, ac:s.ac, got:got, short:!last && got < want, want:want, note:!last && got < want ? 'Gets ' + money(got) + ' of ' + money(want) : note};
  });
}

/* ---- drawing ---- */
function bar(p, bad){ return h('span', {class:'bar' + (bad ? ' bad' : '')}, h('i', {style:'width:' + Math.max(0, Math.min(100, p)) + '%'})); }
function row(o){ return h(o.tap ? 'button' : 'div', {class:'row', type:o.tap ? 'button' : null, onclick:o.tap}, h('span', {class:'rl'}, o.icon, h('span', {class:'rt'}, h('b', {text:o.a}), o.b ? h('small', {text:o.b}) : null), o.v != null ? h('span', {class:'am ' + (o.c || ''), text:o.v}) : null), o.bar); }
function card(title, right, cls){ return h('section', {class:'card'}, h('div', {class:'ch'}, h('h2', {text:title}), right != null ? h('span', {class:cls || '', text:right}) : null)); }
function top(title){ var np = nextPay(), n = np ? gap(today(), np) : null; return h('div', {class:'top'}, h('div', null, h('p', {class:'eyebrow', text:new Date().toLocaleDateString('en-US', {weekday:'long', month:'short', day:'numeric'})}), h('h1', {text:title})), np ? h('span', {class:'pill', text:nice(np) + ' · ' + n + 'd'}) : null); }
function txRow(x){
  var ic = x.x ? '↔' : x.f === 'in' ? '+' : String(x.w || '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '·';
  return row({icon:h('span', {class:'ic' + (x.f === 'in' ? ' in' : ''), text:ic}), a:x.w || CATS[x.c] || 'Entry', b:nice(x.d) + (x.x ? ' · ' + an(x.ac) + ' → ' + an(x.o) : an(x.ac) ? ' · ' + an(x.ac) : ''), v:(x.x ? '' : x.f === 'in' ? '+' : '−') + money(x.a), c:x.f === 'in' ? 'good' : '', tap:function(){ entry(x); }});
}
function savings(title){
  var sv = S().accounts.filter(function(a){ return a.type === 'save'; }), tot = 0, tg = S().pots.targets || {}; sv.forEach(function(a){ tot += bal(a.id); });
  var c = card(title, money(tot), 'good'); sv.forEach(function(a){ var v = bal(a.id), g = tg[a.id]; c.append(row({a:a.name, b:g ? (v >= g ? 'Goal reached' : money(g - v) + ' to reach ' + money(g)) : 'Long-term savings · no limit', v:money(v), c:v ? 'good' : '', bar:g ? bar(v / g * 100) : null, tap:function(){ account(a); }})); }); return c;
}
function home(){
  var hr = new Date().getHours(), ps = pots(), left = 0, plan = 0, t = today(), np = nextPay(), days = np ? Math.max(1, gap(t, np)) : 0; ps.forEach(function(p){ left += p.left; plan += p.plan; });
  main.append(top((hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening') + (S().name ? ', ' + S().name : '')));
  main.append(h('section', {class:'hero'}, h('p', {class:'eyebrow', text:'Spending money left'}), h('div', {class:'big', text:money(left)}), h('p', {text:'of ' + money(plan) + ' planned' + (np ? ' until ' + nice(np) : '')}), bar(plan ? left / plan * 100 : 0, left < 0), days ? h('div', {class:'two'}, h('div', null, h('small', {text:'Per day until payday'}), h('b', {text:money(Math.max(0, left) / days)})), h('div', null, h('small', {text:'Days until payday'}), h('b', {text:days + (days === 1 ? ' day' : ' days')}))) : null));
  var c = card('Your spending accounts'); ps.forEach(function(p){ c.append(row({a:p.name, b:p.what + (p.plan ? ' · ' + money(p.plan).replace('.00', '') + ' planned' : ' · ' + money(p.monthly).replace('.00', '') + ' monthly'), v:money(p.left), c:p.left < 0 ? 'bad' : '', bar:p.plan ? bar(p.left / p.plan * 100, p.left < 0) : null, tap:function(){ pot(p); }})); }); main.append(c);
  main.append(savings('Savings'));
  var m = t.slice(0, 7), inn = 0, out = 0, by = {}; list().forEach(function(x){ if (x.x || x.d.slice(0, 7) !== m) return; if (x.f === 'in') inn += x.a; else { out += x.a; by[x.c] = (by[x.c] || 0) + x.a; } });
  c = card('This month'); c.append(row({a:'Money in', v:money(inn), c:'good'}), row({a:'Money out', v:money(out)})); Object.keys(by).sort(function(a, b){ return by[b] - by[a]; }).slice(0, 4).forEach(function(k){ c.append(row({a:CATS[k] || 'Other', b:Math.round(by[k] / out * 100) + '% of money out', v:money(by[k])})); }); main.append(c);
  var ba = S().accounts[0], bs = due(t, np ? addD(np, -1) : addD(t, 30)), need = 0; bs.forEach(function(x){ if (x.b.ac === ba.id) need += x.b.amt; }); var g = r2(bal(ba.id) - need);
  c = card('Bills', money(bal(ba.id))); c.append(h('p', {class:'note' + (g < 0 ? ' err' : ''), text:g >= 0 ? money(need) + ' due before payday. Covered, with ' + money(g) + ' to spare.' : money(need) + ' due before payday. Short ' + money(-g) + '.'})); bs.forEach(function(x){ c.append(row({a:x.b.name, b:nice(x.d) + (x.b.ac !== ba.id ? ' · ' + an(x.b.ac) : ''), v:money(x.b.amt), tap:function(){ bill(x.b); }})); }); c.append(h('button', {type:'button', class:'link', text:'Update Bills balance', onclick:function(){ account(ba); }})); main.append(c);
  var cc = S().accounts.filter(function(a){ return a.type === 'credit'; }); if (cc.length) { c = card('Credit card'); cc.forEach(function(a){ var v = bal(a.id), u = a.lim ? v / a.lim * 100 : 0; c.append(row({a:a.name, b:a.lim ? Math.round(Math.max(0, u)) + '% of ' + money(a.lim) + ' used' : '', v:v > 0 ? 'Owes ' + money(v) : money(0 - v), c:v > 0 ? 'bad' : '', bar:a.lim ? bar(u, u > 30) : null, tap:function(){ account(a); }})); if (a.lim) c.append(h('p', {class:'note' + (u > 30 ? ' warn' : ''), text:money(a.lim - v) + ' available credit.'})); }); main.append(c); }
  var all = list(); c = card('Latest transactions', all.length + ' total', 'mut'); all.slice(0, shown).forEach(function(x){ c.append(txRow(x)); }); if (all.length > shown) c.append(h('button', {type:'button', class:'link', text:'Show more', onclick:function(){ shown += 25; render(true); }})); main.append(c, h('p', {class:'foot', text:'All amounts in CAD'}));
}
function nth(d){ return d + (d > 3 && d < 21 ? 'th' : ['th', 'st', 'nd', 'rd'][d % 10] || 'th'); }
function plan(){
  main.append(top('Payday plan')); var amt = (S().pay && S().pay.amt) || 0;
  main.append(h('button', {type:'button', class:'hero pay', onclick:payAmt}, h('p', {class:'eyebrow', text:'Next pay · estimate'}), h('div', {class:'big', text:money(amt)}), h('p', {text:'Tap to change the amount'})));
  var c = card('Pay allocation'), sv = 0; split(amt).forEach(function(s, i){ var a = acct(s.ac), save = a && a.type === 'save'; if (save) sv += s.got; c.append(row({icon:h('span', {class:'no', text:i + 1}), a:s.name, b:s.note, v:money(s.got), c:s.short ? 'short' : save ? 'good' : ''})); }); c.append(h('p', {class:'note' + (sv ? '' : ' warn'), text:sv ? money(sv) + ' of this pay goes to savings.' : 'Nothing left for savings at this amount.'})); main.append(c, savings('Savings goals'));
  var tot = 0, by = {}, ord = []; S().bills.forEach(function(b){ tot += b.amt; if (!by[b.ac]) { by[b.ac] = []; ord.push(b.ac); } by[b.ac].push(b); }); c = card('Bills each month', money(tot));
  ord.forEach(function(k){ var n = 0; by[k].forEach(function(b){ n += b.amt; }); c.append(h('div', {class:'grp'}, h('span', {text:'From ' + an(k)}), h('span', {text:money(n)}))); by[k].sort(function(a, b){ return a.day - b.day; }).forEach(function(b){ c.append(row({a:b.name, b:nth(b.day) + (b.from && b.from > today() ? ' · starts ' + nice(b.from) : ''), v:money(b.amt), tap:function(){ bill(b); }})); }); }); c.append(h('button', {type:'button', class:'link', text:'Add a bill', onclick:function(){ bill(null); }})); main.append(c);
  var ru = S().pots.rules || []; if (ru.length) { c = card('My rules'); ru.forEach(function(r, i){ c.append(row({icon:h('span', {class:'no', text:i + 1}), a:r})); }); main.append(c); }
  main.append(h('p', {class:'foot', text:'Planning only. No money is moved.'}));
}
function welcome(){ main.append(h('div', {class:'top'}, h('h1', {text:'Welcome'})), h('section', {class:'card'}, h('h2', {text:'Load your money'}), h('p', {class:'say', text:'Pick the Money Trail data file. It stays on this phone and is never put on the website.'}), h('button', {type:'button', class:'main', text:'Load data file', onclick:pick}), h('button', {type:'button', class:'sec', text:'Connect cloud sync', onclick:settings}))); }
function render(keep){ var y = window.scrollY; main.replaceChildren(); $('addbar').hidden = !D || view !== 'home'; document.querySelector('.tabs').hidden = !D; document.querySelectorAll('.tabs button').forEach(function(b){ if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); if (!D) welcome(); else if (view === 'plan') plan(); else home(); if (keep !== false) window.scrollTo(0, y); }

/* ---- sheets ---- */
function open(title){ var kids = [].slice.call(arguments, 1); sheet.replaceChildren(h('div', {class:'sh'}, h('h2', {text:title}), h('button', {type:'button', class:'x', 'aria-label':'Close', text:'×', onclick:close}))); kids.forEach(function(k){ if (k) sheet.append(k); }); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
function close(){ if (sheet.open) sheet.close(); }
function field(label, el){ return h('label', null, label, el); }
function amtIn(v){ return h('input', {class:'amt', inputmode:'decimal', placeholder:'0.00', autocomplete:'off', value:v == null ? null : v}); }
function sel(opts, v){ var s = h('select'); opts.forEach(function(o){ s.append(h('option', {value:o[0], text:o[1]})); }); if (v) s.value = v; return s; }
function btn(cls, text, fn){ return h('button', {type:'button', class:cls, text:text, onclick:fn}); }
function sure(b, text, fn){ if (b.dataset.sure) fn(); else { b.dataset.sure = 1; b.textContent = text; } }
function acOpts(){ return S().accounts.map(function(a){ return [a.id, a.name]; }); }
function entry(x){
  var kind = x ? (x.x ? 'move' : x.f) : 'out', cat = x && CATS[x.c] ? x.c : 'eating', a = amtIn(x ? x.a : null), w = h('input', {placeholder:'DoorDash, haircut, gas', value:x ? x.w : null, autocomplete:'off'}), d = h('input', {type:'date', value:x ? x.d : today(), max:today()}), from = sel(acOpts(), x ? x.ac : null), to = sel(acOpts(), x && x.o ? x.o : S().accounts.length > 1 ? S().accounts[1].id : null), touched = !!x, err = h('p', {class:'note err', role:'alert', hidden:true}), seg = h('div', {class:'seg'}), chips = h('div', {class:'chips'}), toL = field('To', to), catL = h('div', null, h('div', {class:'lab', text:'What for'}), chips);
  function auto(){ if (touched) return; var p = pots().filter(function(q){ return q.cats.indexOf(cat) >= 0; })[0]; from.value = kind === 'out' && p ? p.ac : S().accounts[0].id; }
  function draw(){ seg.replaceChildren(); [['out', 'Spent'], ['in', 'Came in'], ['move', 'Moved']].forEach(function(k){ seg.append(h('button', {type:'button', 'aria-pressed':String(kind === k[0]), text:k[1], onclick:function(){ kind = k[0]; auto(); draw(); }})); }); chips.replaceChildren(); Object.keys(CATS).forEach(function(k){ chips.append(h('button', {type:'button', 'aria-pressed':String(cat === k), text:CATS[k], onclick:function(){ cat = k; auto(); draw(); }})); }); toL.hidden = kind !== 'move'; catL.hidden = kind !== 'out'; fromT.nodeValue = kind === 'in' ? 'Into' : kind === 'move' ? 'From' : 'Paid from'; }
  var fromL = field('Paid from', from), fromT = fromL.firstChild; from.addEventListener('change', function(){ touched = true; });
  auto(); draw();
  open(x ? 'Edit transaction' : 'Add transaction', seg, field('Amount', a), field('Where', w), catL, fromL, toL, field('Date', d), err, btn('main', 'Save', function(){
    var v = num(a.value); if (!(v > 0)) { err.textContent = 'Type an amount first.'; err.hidden = false; a.focus(); return; } if (kind === 'move' && from.value === to.value) { err.textContent = 'Pick two different accounts.'; err.hidden = false; return; } if (!d.value) d.value = today();
    var id = x ? x.id : 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), n = {d:d.value, a:v, w:w.value.trim() || (kind === 'in' ? 'Money in' : kind === 'move' ? 'Transfer to ' + an(to.value) : CATS[cat]), c:kind === 'in' ? 'income' : kind === 'move' ? 'move' : cat, ac:from.value, f:kind === 'in' ? 'in' : 'out', x:kind === 'move', t:x ? x.t : Date.now(), u:Date.now()}; if (kind === 'move') n.o = to.value;
    D.items[id] = n; var ac = acct(n.ac), old = ac && ac.balAt && !(n.d > ac.balAt || (n.d === ac.balAt && n.t > (ac.balT || 0))); close(); save(); toast(old ? 'Saved. It is older than your last balance, so the balance stays.' : 'Saved');
  }), x ? btn('sec del', 'Delete', function(e){ sure(e.target, 'Tap again to delete', function(){ delete D.items[x.id]; D.gone[x.id] = Date.now(); close(); save(); toast('Deleted'); }); }) : null);
  if (!x) a.focus();
}
function account(a){ var i = amtIn(bal(a.id).toFixed(2)); open(a.name, field(a.type === 'credit' ? 'How much you owe now' : 'Balance now', i), btn('main', 'Save', function(){ var v = num(i.value); if (v == null) { i.focus(); return; } a.bal = v; a.balAt = today(); a.balT = Date.now(); close(); save(true); toast('Balance updated'); })); }
function pot(p){
  var a = acct(p.ac), l = h('div'), tx = list().filter(function(x){ return x.ac === p.ac && !x.x && x.f !== 'in'; }).slice(0, 12); tx.forEach(function(x){ l.append(txRow(x)); }); if (!tx.length) l.append(h('p', {class:'say', text:'Nothing spent from this account yet.'}));
  open(p.name, h('div', {class:'big', text:money(p.left)}), p.items.length ? h('p', {class:'say'}, h('b', {text:'Goes here: '}), p.items.join(', ') + '.') : null, p.rule ? h('p', {class:'say'}, h('b', {text:'Rule: '}), p.rule) : null, l, btn('sec', 'Update balance', function(){ account(a); }));
}
function bill(b){
  var n = h('input', {value:b ? b.name : null}), a = amtIn(b ? b.amt : null), d = h('input', {inputmode:'numeric', value:b ? b.day : null, placeholder:'1 to 31'}), ac = sel(acOpts(), b ? b.ac : null);
  open(b ? 'Edit bill' : 'Add a bill', field('Name', n), field('Amount', a), field('Day of the month', d), field('Paid from', ac), btn('main', 'Save', function(){ var v = num(a.value), dd = parseInt(d.value, 10); if (!n.value.trim() || !(v > 0) || !(dd >= 1 && dd <= 31)) { toast('Fill in the name, amount and day.'); return; } if (!b) { b = {id:'b' + Date.now().toString(36)}; S().bills.push(b); } b.name = n.value.trim(); b.amt = v; b.day = dd; b.ac = ac.value; close(); save(true); toast('Bill saved'); }), b ? btn('sec del', 'Remove bill', function(e){ sure(e.target, 'Tap again to remove', function(){ S().bills = S().bills.filter(function(z){ return z !== b; }); close(); save(true); toast('Bill removed'); }); }) : null);
}
function payAmt(){ var i = amtIn(S().pay && S().pay.amt); open('Next pay', field('Amount you expect', i), btn('main', 'Save', function(){ var v = num(i.value); if (!(v >= 0)) return; S().pay = S().pay || {}; S().pay.amt = v; close(); save(true); })); }

/* ---- backup and sync ---- */
function pick(){ var f = h('input', {type:'file', accept:'.json,application/json'}); f.addEventListener('change', function(){ var x = f.files[0]; if (!x) return; x.text().then(function(t){ var o = null; try { o = clean(JSON.parse(t)); } catch (e) {} if (!o) { toast('That is not a Money Trail data file.'); return; } o.su = Date.now(); D = o; close(); save(); toast('Your money is loaded'); }); }); f.click(); }
function backup(){ var a = h('a', {href:URL.createObjectURL(new Blob([JSON.stringify(D)], {type:'application/json'})), download:'money-trail-data-' + today() + '.json'}); document.body.append(a); a.click(); a.remove(); }
function conn(){ try { return JSON.parse(get(SKEY)); } catch (e) { return null; } }
var syncState = 'off', timer = null, busy = false, again = false;
function status(s){ syncState = s; $('status').className = s === 'ok' ? '' : 'warn'; $('status').lastChild.textContent = {ok:'Cloud synced', busy:'Syncing', off:'On this phone', fail:'Not synced'}[s]; }
function b64(s){ var b = new TextEncoder().encode(s), o = ''; for (var i = 0; i < b.length; i += 8192) o += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(o); }
function unb64(s){ return new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), function(c){ return c.charCodeAt(0); })); }
function api(c, path, opt){ opt = opt || {}; opt.cache = 'no-store'; opt.headers = {Authorization:'Bearer ' + c.token, Accept:'application/vnd.github+json'}; return fetch('https://api.github.com/repos/' + c.repo + path, opt); }
function merge(a, b){ if (!a) return b; if (!b) return a; var o = {settings:a.su >= b.su ? a.settings : b.settings, su:Math.max(a.su, b.su), items:{}, gone:{}}; [a, b].forEach(function(s){ Object.keys(s.gone).forEach(function(k){ o.gone[k] = Math.max(o.gone[k] || 0, s.gone[k]); }); }); [a, b].forEach(function(s){ Object.keys(s.items).forEach(function(k){ var x = s.items[k], u = x.u || 0; if (o.gone[k] && o.gone[k] >= u) return; if (!o.items[k] || u > (o.items[k].u || 0)) o.items[k] = x; }); }); return o; }
function canon(o){ return JSON.stringify(o, function(k, v){ if (v && typeof v === 'object' && !Array.isArray(v)) { var r = {}; Object.keys(v).sort().forEach(function(q){ if (q !== 'id' || !v.d) r[q] = v[q]; }); return r; } return v; }); }
function queueSync(){ if (!conn()) return; clearTimeout(timer); timer = setTimeout(sync, 900); }
async function sync(){
  var c = conn(); if (!c) { status('off'); return; } if (busy) { again = true; return; } busy = true; status('busy');
  try {
    for (var tries = 0; tries < 3; tries++) {
      var r = await api(c, '/contents/data.json'), sha = null, remote = null;
      if (r.ok) { var j = await r.json(); sha = j.sha; remote = clean(JSON.parse(unb64(j.content))); if (!remote) throw new Error('data'); } else if (r.status !== 404) throw new Error(String(r.status));
      var m = merge(D, remote); if (!m) break;
      if (canon(m) !== canon(D || {})) { D = m; put(KEY, JSON.stringify(D)); if (!sheet.open) render(); }
      if (remote && canon(m) === canon(remote)) break;
      var body = {message:'Update money data', content:b64(JSON.stringify(m))}; if (sha) body.sha = sha; var w = await api(c, '/contents/data.json', {method:'PUT', body:JSON.stringify(body)}); if (w.ok) break; if ((w.status !== 409 && w.status !== 422) || tries === 2) throw new Error(String(w.status));
    } status('ok');
  } catch (e) { status('fail'); busy = false; return e.message || 'offline'; }
  busy = false; if (again) { again = false; queueSync(); }
}
async function connect(repo, token, out){
  var c = {repo:repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), token:token.trim()}; out.hidden = false; out.className = 'note warn'; out.textContent = 'Checking…'; if (!/^[\w.-]+\/[\w.-]+$/.test(c.repo) || !c.token) { out.textContent = 'Fill in both boxes.'; return; }
  try { var r = await api(c, ''); if (!r.ok) { out.textContent = r.status === 401 ? 'GitHub did not accept that key.' : 'GitHub cannot find that repository with this key.'; return; } var j = await r.json(); if (!j.private) { out.className = 'note err'; out.textContent = 'That repository is public, so anyone could read your money. Make it private first.'; return; } } catch (e) { out.textContent = 'No connection. Try again.'; return; }
  put(SKEY, JSON.stringify(c)); var bad = await sync(); if (bad) { drop(SKEY); status('off'); out.textContent = 'Could not save there. The key needs Contents set to Read and write.'; return; } close(); render(); toast('Cloud sync is on');
}
function settings(){
  var c = conn(), out = h('p', {class:'note', hidden:true, role:'status'}), box = h('div');
  if (c) box.append(h('p', {class:'say', text:'Syncing with ' + c.repo + '.'}), btn('main', 'Sync now', function(){ close(); sync().then(function(e){ toast(e ? 'Sync did not work. Your data is still on this phone.' : 'Synced'); }); }), btn('sec del', 'Disconnect on this phone', function(e){ sure(e.target, 'Tap again to disconnect', function(){ drop(SKEY); status('off'); close(); }); }));
  else { var r = h('input', {value:/\.github\.io$/.test(location.hostname) ? location.hostname.split('.')[0] + '/money-data' : null, placeholder:'your-name/money-data', autocapitalize:'none', autocomplete:'off', spellcheck:'false'}), k = h('input', {type:'password', autocomplete:'off'}); box.append(h('p', {class:'say', text:'Optional and free. It keeps a copy in your own private GitHub repository, so every device shows the same numbers.'}), h('ol', {class:'steps'}, h('li', {text:'On GitHub, make a new private repository called money-data.'}), h('li', {text:'Make a fine-grained token for only that repository, with Contents set to Read and write.'}), h('li', {text:'Paste both here.'})), field('Repository', r), field('Token', k), out, btn('main', 'Connect', function(){ connect(r.value, k.value, out); })); }
  open('Data and sync', box, btn('sec', 'Load data file', pick), D ? btn('sec', 'Save a backup', backup) : null);
}

document.querySelectorAll('.tabs button').forEach(function(b){ b.addEventListener('click', function(){ view = b.dataset.view; render(false); window.scrollTo(0, 0); }); });
$('add').addEventListener('click', function(){ entry(null); }); $('status').addEventListener('click', settings);
sheet.addEventListener('click', function(e){ if (e.target === sheet) close(); });
document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible' && !sheet.open) { render(); sync(); } });
try { D = clean(JSON.parse(get(KEY))); } catch (e) { D = null; }
status(conn() ? 'busy' : 'off'); render(false); sync();
setInterval(function(){ if (document.visibilityState === 'visible' && !sheet.open && conn()) sync(); }, 45000);
window.addEventListener('online', function(){ sync(); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function(){});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function(){});
})();
