// Service worker: весь сайт лежит в кэше одной версией. FILES и VERSION подставляет vite.config.ts при сборке.
const FILES = __FILES__
const CACHE = 'qpl-__VERSION__'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))))
})
self.addEventListener('message', (e) => { if (e.data === 'activate') self.skipWaiting() })
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('qpl-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return
  const home = url.pathname === new URL(self.registration.scope).pathname
  e.respondWith(caches.open(CACHE).then((c) => c.match(home ? './' : e.request, { ignoreSearch: true, ignoreVary: true })).then((r) => r ?? fetch(e.request)))
})
