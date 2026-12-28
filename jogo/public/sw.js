// Service Worker leve do HIDEFALL (habilita instalação PWA no Android sem prender versões antigas)
const CACHE_NAME = 'hidefall-shell-v1';
const SHELL_ASSETS = [
    '/app/manifest.webmanifest',
    '/app/icons/icon-192.png',
    '/app/icons/icon-512.png',
    '/app/img/hidefall-home-bg.webp',
    '/app/img/hidefall-lobby-bg.webp',
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL_ASSETS)).catch(() => {})
    );
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
        )
    );
    self.clients.claim();
});

// Network-first: sempre busca a versão mais nova da Vercel; usa cache só se estiver offline
self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;
    event.respondWith(
        fetch(event.request).catch(() => caches.match(event.request))
    );
});
