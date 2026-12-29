/* Money Trail: opens without a connection, and never mixes an old file with a new one.
   All files of one version are fetched and checked first; until every one of them has arrived, the version he already has keeps running.
   Only the app's own files are kept here, never any money data. */
'use strict';
const V = '20261228c', BOX = 'money-trail-app-' + V, FILES = ['./', 'style.css', 'home.css', 'add.css', 'activity.css', 'insights.css', 'plan.css', 'bills.css', 'settings.css', 'core.js', 'store.js', 'icons.js', 'trail2d.js', 'trail3d.js', 'ui.js', 'home.js', 'add.js', 'activity.js', 'insights.js', 'plan.js', 'bills.js', 'settings.js', 'start.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const names = await caches.keys(), box = await caches.open(BOX);
  try {
    await Promise.all(FILES.map(async f => {
      const r = await fetch(new Request(f, {cache: 'reload'})); if (!r.ok) throw new Error(f + ' ' + r.status);
      if (!/\.(png|svg|webmanifest)$/.test(f) && !(await r.clone().text()).includes('version ' + V)) throw new Error(f + ' is still the old one');      // GitHub hands out old files for up to ten minutes
      await box.put(f, r);
    }));
  } catch (x) { if (!names.includes(BOX)) await caches.delete(BOX); throw x; }
  if (names.includes('money-trail-app-2')) await self.skipWaiting();                    // the first app always loaded fresh files, so the page on screen is already this one
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('money-trail-app-') && n !== BOX).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'use the new version') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), home = new URL(self.registration.scope); if (q.method !== 'GET' || u.origin !== home.origin || !u.pathname.startsWith(home.pathname)) return;
  e.respondWith(caches.open(BOX).then(b => b.match(q.mode === 'navigate' ? home.href : u.origin + u.pathname)).then(r => r || fetch(q)));
});
