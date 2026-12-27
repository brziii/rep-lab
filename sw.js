// Makes the app open without a connection, with every exercise you have looked at before.
// Raise the number when files in d/ or lib/ change.
const CACHE = 'rep-lab-1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('rep-lab-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || !(url.origin === location.origin || /(^|\.)(googleapis|gstatic)\.com$/.test(url.hostname))) return
  const big = /\/(d|lib)\//.test(url.pathname) && !url.pathname.endsWith('.json')
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const saved = await cache.match(e.request)
    if (big && saved) return saved
    try {
      const fresh = await fetch(e.request)
      if (fresh.ok || fresh.type === 'opaque') await cache.put(e.request, fresh.clone())
      return fresh
    } catch (error) {
      if (saved) return saved
      throw error
    }
  })())
})
