/* Money Trail: keeping the data safe. This phone first, then one data.json in the owner's own private GitHub repository.
   This file holds no personal data and never shows the key. */
(function (root) {
'use strict';
const M = root.MT, KEY = 'moneytrail.app.v1', SKEY = 'moneytrail.sync.v1', UKEY = 'moneytrail.ui.v1', BKEY = 'moneytrail.keep.v1', LKEY = 'moneytrail.last.v1', XKEY = 'moneytrail.unreadable.v1', mem = {};
const read = k => { if (k in mem) return mem[k]; try { return localStorage.getItem(k); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); delete mem[k]; return true; } catch (e) { mem[k] = v; return false; } };      // what does not fit is kept until the app closes
const erase = k => { delete mem[k]; try { localStorage.removeItem(k); } catch (e) {} };
const json = (k, d) => { try { const v = JSON.parse(read(k)); return v == null ? d : v; } catch (e) { return d; } };
const S = {D: null, state: 'off', at: 0, why: '', on: {}}, copy = o => JSON.parse(JSON.stringify(o)), count = D => Object.keys(D.items).length;
const tell = (n, x) => { const f = S.on[n]; if (f) f(x); };
S.newId = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8).padEnd(6, '0');

/* Every change gets a time later than any time seen so far, so a phone with a slow clock can never lose its own change. */
let last = 0; const tick = () => (last = Math.max(Date.now(), last + 1)); S.now = () => Math.max(Date.now(), last + 1);
const learn = D => { const see = v => { if (v > last && v < 8e15) last = +v; }; for (const k in D.items) { see(D.items[k].u); see(D.items[k].t); } for (const k in D.gone) see(D.gone[k]); see(D.su); D.settings.accounts.forEach(a => { see(a.balT); see(a.balU); }); return D; };

/* ---------- on this phone ---------- */
S.ui = Object.assign({}, json(UKEY, {}));                       // looks and habits of this phone only; never synced
S.setUI = o => { Object.assign(S.ui, json(UKEY, {}), o); write(UKEY, JSON.stringify(S.ui)); };
S.text = () => JSON.stringify(S.D);
S.open = function (text) { let o = null; try { o = M.clean(JSON.parse(text)); } catch (e) {} return o; };
let mine = null;                                                // the text this window last read or wrote
const keep = () => { const t = S.text(); let ok = write(KEY, t); if (!ok) { erase(BKEY); ok = write(KEY, t); } mine = t; S.full = !ok; return ok; };
/* A second window of the app may have written in between: take its changes in before writing. */
function fromDisk() { const t = read(KEY); if (!t || t === mine) return false; const o = S.open(t); if (!o) return false; learn(o); const both = M.merge(S.D, o), now = M.canon(both), news = !S.D || now !== M.canon(S.D); S.D = both; if (now !== M.canon(o)) keep(); else mine = t; return news; }
/* If the saved text cannot be read, it is put aside untouched and the newest copy that can be read takes its place. Syncing brings the rest. */
S.load = function () {
  const t = read(KEY); let o = t ? S.open(t) : null; mine = t;
  if (t && !o) { if (!read(XKEY)) write(XKEY, t); erase(LKEY); const c = S.copies().find(x => S.open(x.data)); if (c) o = S.open(c.data); S.healed = c ? c.day : 'none'; }
  if (o) S.D = learn(o); return S.D;
};
Object.defineProperty(S, 'broken', {get: () => read(XKEY) || ''}); S.forget = () => erase(XKEY);      // the unreadable text, until he has kept it or lets it go
/* Copies: one for each of the last three days he opened the app, and one from just before something big. */
S.copies = () => { const l = json(BKEY, []); return Array.isArray(l) ? l.filter(x => x && x.day && x.data) : []; };
function addCopy(why) {
  if (!S.D) return; const day = M.today(), l = S.copies(); if (!why && l.some(x => !x.why && x.day === day)) return; const c = {day, at: Date.now(), n: count(S.D), data: S.text()}; if (why) c.why = why;
  const all = [c, ...l], big = all.find(x => x.why), days = all.filter(x => !x.why).slice(0, 3), out = all.filter(x => x === big || days.includes(x)); while (out.length && !write(BKEY, JSON.stringify(out))) { erase(BKEY); out.pop(); }
}
S.save = function (settingsToo) {
  if (settingsToo) { const s = S.D.settings, c = S.conn(), b = c ? notes(c) : {}, known = new Set([b.seen, b.sent].flatMap(x => (x && x.settings.via) || [])); S.D.su = tick(); s.via = [...(s.via || []).filter(v => known.has(v)).slice(-23), S.newId().slice(-6)]; } fromDisk(); if (!keep()) tell('trouble', S.conn() && S.state !== 'fail' ? 'This device is out of space. The change goes to your private copy, but keep the app open until it says synced.' : 'This device is out of space, so that is only saved while the app stays open.');
  tell('change', 'mine'); S.queue(150);
};

/* ---------- changing things. Every change hands back a way to undo it ---------- */
const strip = x => { const o = Object.assign({}, x); delete o.id; return o; };
S.put = function (list, set) {                                  // add or replace entries; list = [{id?, ...entry}]; set = a change to the plan that belongs with it
  const D = S.D, back = [], ids = []; list.forEach(x => { const id = x.id || S.newId(), old = D.items[id], n = strip(x), q = tick(); back.push([id, old ? strip(old) : null]); if (!n.t) n.t = q; n.u = q; D.items[id] = n; delete D.gone[id]; ids.push(id); });
  const sets = set ? turn(set) : null; S.save(!!set); return {ids, undo: () => { revert(back); if (sets) sets(); S.save(!!sets); }};
};
S.del = function (ids) { const D = S.D, back = []; ids.forEach(id => { if (!D.items[id]) return; back.push([id, strip(D.items[id])]); D.gone[id] = tick(); delete D.items[id]; }); S.save(); return {ids, undo: () => { revert(back); S.save(); }}; };
function revert(back) { const D = S.D; back.forEach(([id, x]) => { if (x) { delete D.gone[id]; D.items[id] = Object.assign({}, x, {u: tick()}); } else if (D.items[id]) { D.gone[id] = tick(); delete D.items[id]; } }); }
/* Undoing a change to the plan takes out only that change; anything that arrived meanwhile stays. */
function turn(change) { const was = JSON.stringify(S.D.settings); change(S.D.settings); typed(JSON.parse(was)); const made = JSON.stringify(S.D.settings); return () => { const now = S.D.settings; S.D.settings = copy(M.blend(JSON.parse(was), now, JSON.parse(made))); typed(now); }; }
function typed(old) { const o = new Map(old.accounts.map(a => [a.id, a])); S.D.settings.accounts.forEach(a => { const b = o.get(a.id) || {}; if ((a.bal == null ? null : a.bal) !== (b.bal == null ? null : b.bal) || a.balAt !== b.balAt || a.balT !== b.balT) a.balU = tick(); }); }
S.set = function (change) { const back = turn(change); S.save(true); return {undo: () => { back(); S.save(true); }}; };
S.balance = function (id, v, gapEntry) {                        // he typed what his bank app shows; the entry that closes the gap is already part of that figure
  return S.put(gapEntry ? [Object.assign({d: M.today()}, gapEntry)] : [], s => { const a = s.accounts.find(q => q.id === id); if (a) { a.bal = v; a.balAt = M.today(); a.balT = tick(); } });
};

/* ---------- files and earlier versions ---------- */
/* The money becomes exactly what is in `next`, here and on every other device. Whatever is not in it counts as deleted now. */
function become(next) {
  next = learn(copy(next)); const D = S.D; if (!D) { S.D = next; return; }
  const gone = Object.assign({}, next.gone, D.gone), bare = x => { const o = strip(x); delete o.u; return M.canon(o); }; Object.keys(D.items).forEach(k => { if (!next.items[k]) gone[k] = tick(); });
  Object.keys(next.items).forEach(k => { const x = next.items[k], y = D.items[k]; delete gone[k]; if (y && bare(x) === bare(y)) x.u = Math.max(x.u || 0, y.u || 0); else x.u = tick(); if (!x.u) delete x.u; });
  next.gone = gone; next.su = D.su; if (D.settings.via) next.settings.via = D.settings.via; else delete next.settings.via; S.D = next; typed(D.settings);
}
S.replace = function (o) { const old = S.D ? S.text() : null; if (old) addCopy('before'); become(o); S.save(true); return {undo: () => { if (old) { become(JSON.parse(old)); S.save(true); } }}; };
S.combine = function (o) { const old = S.D ? S.text() : null, n = S.D ? count(S.D) : 0; if (old) addCopy('before'); S.D = M.merge(S.D, learn(copy(o))); S.save(); return {n: count(S.D) - n, undo: () => { if (old) { become(JSON.parse(old)); S.save(true); } }}; };
S.name = () => 'money-trail-data-' + M.today() + '.json';

/* ---------- the private repository ---------- */
const enc = s => { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 8192) o += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(o); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
S.conn = () => { const c = json(SKEY, null); return c && c.repo && c.token ? c : null; };
const status = (s, why) => { S.state = s; S.why = why || ''; if (s === 'ok') S.at = Date.now(); tell('state', s); };
async function api(c, path, o) {
  o = Object.assign({cache: 'no-store', referrerPolicy: 'no-referrer', credentials: 'omit'}, o); o.headers = Object.assign({Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}, o.headers);
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000); o.signal = stop.signal; try { return await fetch('https://api.github.com/repos/' + c.repo + path, o); } finally { clearTimeout(t); }
}
const fault = (code, m) => { const e = new Error(m || code); e.code = code; return e; };
const because = n => n === 401 ? 'key' : n === 403 || n === 429 ? 'limit' : n === 404 ? 'repo' : 'github';
/* Nothing is ever written to a repository that other people can read. Checked again before the first write after half a day. */
let safe = {repo: '', at: 0};
async function guard(c, now) { if (!now && safe.repo === c.repo && Date.now() - safe.at < 432e5) return; const r = await api(c, ''); if (!r.ok) throw fault(because(r.status), String(r.status)); const j = await r.json(); if (j.private !== true) { safe.repo = ''; throw fault('public'); } safe = {repo: c.repo, at: Date.now()}; }
/* To tell his own older plan from somebody else's newer one, this device remembers the plan it last saw on GitHub and the one it last sent
   (GitHub may have saved it although the answer never arrived). Which one GitHub's plan grew from can be read from its `via`. */
const notes = c => { const b = json(LKEY, null); return b && b.repo === c.repo ? b : {repo: c.repo}; }, note = (c, k, su, settings) => { const b = notes(c); if (k === 'seen') { if (b.seen && b.seen.su > su) return; if (b.sent && b.sent.su <= su) delete b.sent; } b[k] = {su, settings}; const t = JSON.stringify(b); if (read(LKEY) !== t) write(LKEY, t); };      // written down at once, so later edits cannot slip into it
const common = (b, far) => { const via = (b.sent && b.sent.settings.via) || []; return via.length && far && (far.settings.via || []).includes(via[via.length - 1]) ? b.sent : b.seen; };
async function file(c, o) { const r = await api(c, '/contents/data.json' + (o && o.ref ? '?ref=' + o.ref : ''), o && o.tag ? {headers: {'If-None-Match': o.tag}} : {}); if (!r.ok) return {status: r.status}; const j = await r.json(); let t = j.content ? dec(j.content) : ''; if (!t && j.size) { const q = await api(c, '/git/blobs/' + j.sha, {headers: {Accept: 'application/vnd.github.raw+json'}}); if (!q.ok) throw fault(because(q.status), String(q.status)); t = await q.text(); } return {status: 200, sha: j.sha, tag: r.headers.get('ETag'), text: t}; }
let timer = null, busy = null, again = false, tag = null, tagFor = '', seen = null;
S.queue = ms => { if (!S.conn()) return; clearTimeout(timer); timer = setTimeout(S.sync, ms == null ? 150 : ms); };
/* Read, merge, write back only if something is new. If another device wrote in between, read again and retry. */
S.sync = function () { const c = S.conn(); if (!c) { status('off'); return Promise.resolve(null); } if (busy) { again = true; return busy; } clearTimeout(timer); timer = null; busy = run(c).then(x => { busy = null; if (!S.conn()) status('off'); if (again) { again = false; S.queue(0); } return x; }); return busy; };
async function run(c) {
  const slow = setTimeout(() => status('busy'), 350);
  try {
    for (let n = 0; ; n++) {
      const idle = tag && tagFor === c.repo && n === 0 && S.D && seen === M.canon(S.D), f = await file(c, idle ? {tag} : null); let far = null; if (f.status === 304) break;
      if (f.status === 200) { far = S.open(f.text); if (!far) throw fault('data'); learn(far); tag = f.tag; tagFor = c.repo; } else if (f.status !== 404) throw fault(because(f.status), String(f.status)); else await guard(c, true);
      if (fromDisk()) tell('change', 'theirs'); const both = M.merge(S.D, far, common(notes(c), far)); if (!both) break; const now = M.canon(both);            // S.D may have changed while waiting, so it is read only here
      if (!S.D || now !== M.canon(S.D)) { if (S.D && count(S.D) - count(both) > 10) addCopy('before'); S.D = both; learn(both); if (!keep()) tell('trouble', 'This device is out of space. Keep the app open until it says synced.'); tell('change', 'theirs'); }
      if (far) { note(c, 'seen', far.su, far.settings); if (now === M.canon(far)) { seen = now; break; } }
      await guard(c); const out = copy(S.D), body = {message: 'Update money data', content: enc(JSON.stringify(out))}; if (f.sha) body.sha = f.sha; note(c, 'sent', out.su, out.settings); const w = await api(c, '/contents/data.json', {method: 'PUT', body: JSON.stringify(body)}); tag = seen = null;
      if (w.ok) { note(c, 'seen', out.su, out.settings); break; } if ((w.status !== 409 && w.status !== 422) || n >= 4) throw fault(because(w.status), String(w.status)); await new Promise(z => setTimeout(z, (200 + 400 * n) * (.6 + Math.random() * .8)));
    }
    clearTimeout(slow); status('ok'); return null;
  } catch (e) { clearTimeout(slow); const why = e.code || 'offline'; status(why === 'offline' ? 'offline' : 'fail', why); return why; }
}
S.connect = async function (repo, token) {
  const c = {repo: String(repo).trim().replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/(\.git)?\/*$/, ''), token: String(token).trim()};
  if (!/^[\w.-]+\/[\w.-]+$/.test(c.repo) || !c.token) return 'Fill in both boxes.'; if (/[^\x21-\x7e]/.test(c.token)) return 'GitHub did not accept that key. Check it was copied whole.';
  try { const r = await api(c, ''); if (r.status === 401) return 'GitHub did not accept that key. Check it was copied whole.'; if (!r.ok) return 'GitHub cannot find that repository with this key. Check the name, and that the key covers this repository.'; const j = await r.json(); if (j.private !== true) return 'That repository is public, so anyone could read your money. Make it private first.'; } catch (e) { return 'No connection. Try again.'; }
  while (busy) await busy; const had = read(SKEY); write(SKEY, JSON.stringify(c)); tag = seen = null; const bad = await S.sync(); if (!bad) return '';
  if (had) write(SKEY, had); else erase(SKEY); if (S.conn()) S.queue(0); else status('off'); return bad === 'data' ? 'The data.json in that repository is not a Money Trail file, so nothing was changed.' : bad === 'offline' ? 'No connection. Try again.' : 'Could not save there. The key needs Contents set to Read and write.';
};
S.disconnect = () => { erase(SKEY); tag = seen = null; safe.repo = ''; status('off'); };
/* GitHub keeps every version ever saved: the last one of each day, newest first, and what was in it. */
S.history = async function () { const c = S.conn(); if (!c) return []; const r = await api(c, '/commits?path=data.json&per_page=100'); if (!r.ok) throw fault(because(r.status)); const by = new Map(); (await r.json()).forEach(x => { const at = Date.parse(((x.commit || {}).committer || {}).date); if (!at) return; const day = M.ymd(new Date(at)); if (!by.has(day)) by.set(day, {day, at, ref: x.sha}); }); return [...by.values()]; };
S.version = async function (ref) { const c = S.conn(); if (!c || !/^[0-9a-f]{7,64}$/.test(ref)) return null; const f = await file(c, {ref}); return f.status === 200 ? S.open(f.text) : null; };

S.start = function () {
  if (S.D) addCopy(); if (S.healed) tell('trouble', S.healed === 'none' ? 'What was saved on this device cannot be read. It is kept aside. Connect your private copy or open a backup file to get your money back.' : 'The newest save on this device could not be read, so this is the copy from ' + S.healed + '.'); status(S.conn() ? 'busy' : 'off'); S.sync();
  const shown = () => document.visibilityState === 'visible', look = () => { if (shown() && S.conn()) S.sync(); }, back = () => { if (fromDisk()) tell('change', 'theirs'); addCopy(); look(); };
  setInterval(look, 45000); root.addEventListener('online', look); root.addEventListener('pageshow', e => { if (e.persisted) back(); });
  document.addEventListener('visibilitychange', () => { if (shown()) back(); else if (timer) S.sync(); });               // leaving the app: send what is waiting right away
  root.addEventListener('storage', e => { if (e.key === KEY && e.newValue && fromDisk()) tell('change', 'theirs'); if (e.key === SKEY) { tag = seen = null; status(S.conn() ? 'busy' : 'off'); S.queue(300); } });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
};
root.MTStore = S;
})(window);
/* version 20261229b */
