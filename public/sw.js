/* Tukoor Tukur service worker — shows news notifications. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let d = {}
  try {
    d = event.data ? event.data.json() : {}
  } catch (_) {
    d = { title: event.data ? event.data.text() : 'Tukoor Tukur' }
  }
  const title = d.title || 'Tukoor Tukur'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: d.body || '',
      icon: d.icon || '/icon-192.png',
      badge: '/icon-192.png',
      image: d.image || undefined,
      tag: d.tag || undefined,
      renotify: Boolean(d.tag),
      data: { url: d.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url === url && 'focus' in c) return c.focus()
      }
      return self.clients.openWindow(url)
    }),
  )
})
