self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let m = {}; try { m = e.data.json(); } catch { /* sem corpo */ }
  e.waitUntil(self.registration.showNotification(m.titulo || 'Tem dose?', { body: m.corpo || 'Toque para ver.', icon: '/icone-192.png', tag: 'tem-dose', renotify: true }));
});
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.openWindow('/')); });
