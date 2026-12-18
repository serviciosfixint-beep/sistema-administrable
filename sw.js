/* ============================================================
   sw.js — Service Worker (PWA)
   · App shell y librerías: caché inmediata + actualización en 2º plano
   · API de Apps Script: siempre a la red (nunca se cachea)
   · Imágenes de Drive: caché primero
   Sube VERSION cada vez que publiques cambios del frontend.
   ============================================================ */
const VERSION = 'sa-1.3.1';
const CACHE_APP = VERSION + '-app';
const CACHE_IMG = 'sa-img-v1';

const SHELL = [
  './', './index.html', './manifest.json', './css/app.css',
  './js/config.js', './js/api.js', './js/ui.js', './js/app.js',
  './js/modulos/dashboard.js', './js/modulos/tareas.js', './js/modulos/insumos.js', './js/modulos/equipos.js', './js/modulos/usuarios.js', './js/modulos/configuracion.js', './js/modulos/perfil.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'
];

const CDN = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

// cache: 'reload' → descarga directa del servidor, sin usar la caché HTTP del navegador
// (GitHub Pages envía max-age=600 y, sin esto, la versión nueva podía instalar archivos viejos)
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_APP).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_APP && k !== CACHE_IMG).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

function esImagenDrive(url) {
  return (url.hostname === 'drive.google.com' && url.pathname.indexOf('/thumbnail') === 0) || url.hostname.endsWith('googleusercontent.com') && url.pathname.indexOf('/macros/') < 0 && /\.(png|jpe?g|webp)|=w\d+/i.test(url.href);
}

async function staleWhileRevalidate(req, cacheName, mismoOrigen) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req, { ignoreSearch: false });
  // Archivos propios: revalidar contra el servidor (no-cache) para no quedar 10 min atrasados
  const red = fetch(mismoOrigen ? new Request(req, { cache: 'no-cache' }) : req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
    return res;
  }).catch(() => cached);
  return cached || red;
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')) {
      cache.put(req, res.clone());
      recortar(cacheName, 300);
    }
    return res;
  } catch (e) {
    return new Response('', { status: 504 });
  }
}

async function recortar(nombre, max) {
  const cache = await caches.open(nombre);
  const keys = await cache.keys();
  if (keys.length > max) for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // API de Apps Script: red directa
  if (url.hostname === 'script.google.com' || url.pathname.indexOf('/macros/') >= 0) return;

  // Imágenes de Drive
  if (esImagenDrive(url)) { e.respondWith(cacheFirst(req, CACHE_IMG)); return; }

  // Navegación: index desde caché (carga instantánea), actualiza en segundo plano
  if (req.mode === 'navigate' && url.origin === self.location.origin) {
    e.respondWith(staleWhileRevalidate(new Request('./index.html'), CACHE_APP, true));
    return;
  }

  if (url.origin === self.location.origin || CDN.indexOf(url.hostname) >= 0) {
    e.respondWith(staleWhileRevalidate(req, CACHE_APP, url.origin === self.location.origin));
  }
});
