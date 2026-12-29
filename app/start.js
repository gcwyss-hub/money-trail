/* Money Trail: puts the pieces together, starts, and brings in new versions without getting in the way. */
(function (root) {
'use strict';
const S = root.MTStore, U = root.MTUI, main = document.getElementById('main');
S.on.change = who => U.refresh(who); S.on.trouble = t => U.toast(t, {ms: 12000}); S.on.state = s => { document.documentElement.dataset.sync = s; const f = U.screens[U.view]; if (f && f.state) f.state(s); };
S.load(); U.start(); S.start();
document.documentElement.classList.add('ready'); main.dataset.ready = '1';

/* A new version waits until he leaves the app, then it takes over. Half-typed things are never lost to an update. */
const sw = navigator.serviceWorker, V = U.version = {now: '20261228d', ready: false, use: null}; if (!sw || !(location.protocol === 'https:' || location.hostname === '127.0.0.1')) return;
let reg = null, asked = false; const free = () => !document.querySelector('dialog[open]');
V.use = () => { if (reg && reg.waiting) { asked = true; reg.waiting.postMessage('use the new version'); } else location.reload(); };
const look = () => { V.ready = !!(reg && reg.waiting && sw.controller); if (V.ready && document.visibilityState === 'hidden' && free()) V.use(); const f = U.screens[U.view]; if (f && f.version) f.version(); };
sw.addEventListener('controllerchange', () => { if (asked) location.reload(); });
sw.register('sw.js', {updateViaCache: 'none'}).then(r => {
  reg = r; look(); r.addEventListener('updatefound', () => { const w = r.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') look(); }); });
  let last = Date.now(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (Date.now() - last > 6e5) { last = Date.now(); r.update().then(look, () => {}); } } else look(); });
}, () => {});
})(window);
/* version 20261228d */
