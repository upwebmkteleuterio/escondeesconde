// Service Worker leve do HIDEFALL v2 (habilita instalação PWA no Android sem NUNCA prender HTML/JS antigo)
const CACHE_NAME = 'hidefall-shell-v2';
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

// Nunca intercepta navegação HTML nem scripts JS (sempre busca direto da rede para evitar chunks antigos após deploy)
self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;
    if (event.request.mode === 'navigate') return;
    const url = new URL(event.request.url);
    if (url.pathname.endsWith('.js') || url.pathname.endsWith('.html')) return;

    event.respondWith(
        fetch(event.request).catch(() => caches.match(event.request))
    );
});
