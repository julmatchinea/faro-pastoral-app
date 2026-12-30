// Solo avisos al teléfono. No guarda páginas ni datos: la App siempre trae lo último.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let x = {}; try { x = e.data.json(); } catch { /* aviso sin texto */ }
  e.waitUntil(self.registration.showNotification('Faro Pastoral', { body: x.t || 'Tienes algo nuevo', icon: 'img/icono-192.png?v=2', badge: 'img/insignia.png', tag: x.k || 'faro', renotify: true, data: x.v || 'inicio' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const v = e.notification.data;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => {
    if (l[0]) { l[0].postMessage({ ver: v }); return l[0].focus(); }
    return self.clients.openWindow('./#ver=' + v);
  }));
});
