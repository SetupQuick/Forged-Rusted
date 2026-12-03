// Offline režim: celá hra se uloží do telefonu a běží i bez internetu.
// Při každé úpravě hry zvyš číslo verze, aby si telefon stáhl novou verzi.
const CACHE = 'zimni-chata-3d-v4';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/main.js', 'js/build.js', 'js/tex.js',
  'vendor/three.module.min.js', 'vendor/addons/geometries/RoundedBoxGeometry.js',
  'vendor/addons/loaders/GLTFLoader.js', 'vendor/addons/utils/BufferGeometryUtils.js', 'vendor/addons/environments/RoomEnvironment.js',
  'assets/tex/floor.jpg', 'assets/tex/floor_bump.jpg', 'assets/tex/floor_roughness.jpg',
  'assets/tex/brick.jpg', 'assets/tex/brick_bump.jpg', 'assets/tex/brick_roughness.jpg',
  'assets/models/GlamVelvetSofa.glb', 'assets/models/ChairDamaskPurplegold.glb',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(res => { if (res && res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
