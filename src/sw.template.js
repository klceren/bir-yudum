// Bu dosya şablondur; sürüm ve dosya listesi derlemede doldurulur (vite.config.ts).
const PREFIX = 'bir-yudum-'
const CACHE = PREFIX + '__VERSION__'
const FILES = __FILES__

// Yeni sürüm kurulunca hemen devreye girmez: açık sayfa eski dosyalarını kullanıyor olabilir.
// Uygulama kapanınca kendiliğinden, arka plana geçince main.tsx'in mesajıyla etkinleşir.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'yeni-surume-gec') self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))),
      ),
  )
})

self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data.json()
  } catch {
    // iPhone her push için bildirim gösterilmesini ister; içerik okunamazsa da boş geçme.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'Kaan 😊', {
      body: message.body || 'Su vaktin geldi güzelim.',
      icon: 'icons/icon-192.png',
      lang: 'tr',
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((pages) => {
      const open = pages.find((p) => p.url.startsWith(self.registration.scope))
      return open ? open.focus() : self.clients.openWindow(self.registration.scope)
    }),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  // Kaan'ın mesajları her zaman ağdan okunur; uygulama son halini kendi saklar.
  if (url.pathname.endsWith('/messages.json')) return
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit =
        request.mode === 'navigate'
          ? await cache.match('index.html', { ignoreVary: true })
          : await cache.match(request, { ignoreSearch: true, ignoreVary: true })
      return hit || fetch(request)
    }),
  )
})
