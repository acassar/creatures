// Reçoit les notifications, page fermée. Aucun cache : la page vient du serveur.
self.addEventListener('push', (event) => {
  const { title, body, tag = 'creature' } = event.data.json()
  event.waitUntil(
    self.registration.showNotification(title, { body, icon: '/icone.png', tag }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((open) => (open.length ? open[0].focus() : self.clients.openWindow('/'))),
  )
})
