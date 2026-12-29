/* Money Trail: puts the pieces together, starts, and brings in new versions without getting in the way. */
(function (root) {
'use strict';
const S = root.MTStore, U = root.MTUI, main = document.getElementById('main'); let told = false;
S.on.change = who => U.refresh(who); S.on.trouble = t => setTimeout(() => U.toast(t, {ms: 12000}), 80);      /* after "Added", or nobody would see it */ S.on.state = s => { const stop = U.stopped(), was = document.documentElement.dataset.sync; document.documentElement.dataset.sync = stop ? 'stop' : s; if (stop && was !== 'stop' && !told) { told = true; const say = () => U.sheetOpen() ? setTimeout(say, 1000) : U.stopped() && U.toast(S.full ? 'Syncing has stopped and this device is out of space. Keep the app open and connect again.' : 'Syncing has stopped. Everything is safe on this device.', {ms: 9000, label: 'Look', undo: () => U.settings()}); setTimeout(say, 400); } const f = U.screens[U.view]; if (f && f.state) f.state(s); };
/* iPhones before iOS 17.5 do not know the colours this is painted with, so nothing could be read. */
if (!CSS.supports('color', 'light-dark(#000,#fff)')) {
  U.screens.welcome = {render: m => m.replaceChildren(U.h('p', {style: 'padding:110px 24px;font-size:1.2rem;color:CanvasText', text: 'Money Trail needs iOS 17.5 or newer. Update this iPhone in Settings, General, Software Update. Everything you wrote down is still here.'}))}; U.start(); document.documentElement.classList.add('ready'); return;
}
S.load(); U.start(); S.start();
document.documentElement.classList.add('ready'); main.dataset.ready = '1';

/* A new version waits until he leaves the app, then it takes over. Half-typed things are never lost to an update. */
const sw = navigator.serviceWorker, V = U.version = {now: '20261229b', ready: false, use: null}; if (!sw || !(location.protocol === 'https:' || location.hostname === '127.0.0.1')) return;
let reg = null, asked = false; const free = () => !document.querySelector('dialog[open]');
V.use = () => { if (reg && reg.waiting) { asked = true; reg.waiting.postMessage('use the new version'); } else location.reload(); };
const look = () => { V.ready = !!(reg && reg.waiting && sw.controller); if (V.ready && document.visibilityState === 'hidden' && free()) V.use(); const f = U.screens[U.view]; if (f && f.version) f.version(); };
sw.addEventListener('controllerchange', () => { if (asked) location.reload(); });
sw.register('sw.js', {updateViaCache: 'none'}).then(r => {
  reg = r; look(); r.addEventListener('updatefound', () => { const w = r.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') look(); }); });
  let last = Date.now(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (Date.now() - last > 6e5) { last = Date.now(); r.update().then(look, () => {}); } } else look(); });
}, () => {});
})(window);
/* version 20261229b */
