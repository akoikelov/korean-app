/* Офлайн-режим: все файлы приложения сохраняются на телефоне */
const CACHE = 'kstar-v4';
const FILES = ['./', './index.html', './manifest.webmanifest', './css/style.css',
  './js/audio-index.js', './js/hangul.js', './js/data.js', './js/avatar.js', './js/bunny.js', './js/music.js', './js/app.js', './js/levels-data.js', './js/levels.js',
  './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Записи audio/*.m4a кэшируются по мере прослушивания
// Сначала сеть (чтобы сразу видеть обновления), без интернета — сохранённая копия
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(resp => {
    if (resp && resp.ok) { const copy = resp.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return resp;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
