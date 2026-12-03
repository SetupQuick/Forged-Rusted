// Offline režim: všechny soubory hry se uloží do telefonu.
// Při každé změně hry zvyš číslo verze, aby si telefon stáhl novou verzi.
const CACHE = 'zimni-chata-v3';
const FILES = [
  './', 'index.html', 'style.css', 'game.js', 'config.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];
// Fotky z config.js se také uloží, aby hra fungovala bez internetu.
try {
  importScripts('config.js');
  const D = self.DAREK || {};
  (D.album || []).forEach(a => a && a.fotka && FILES.push(a.fotka));
  [D.fotkaKrabicka, D.fotkaObraz, D.fotkaKonec].forEach(f => f && FILES.push(f));
} catch (e) { /* bez fotek */ }
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Nejdřív z telefonu (rychlé a funguje offline), na pozadí stáhni případnou novější verzi.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(res => {
      if (res && res.ok) cache.put(e.request, res.clone());
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
