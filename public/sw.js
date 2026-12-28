/* VNH-TMS Service Worker — Web Push Notifications (Android & iOS 16.4+ PWA) */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'VNH-TMS',
    body: 'Bạn có thông báo mới',
    url: '/dashboard',
    tag: 'vnh-tms-notif',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        url: parsed.url || payload.url,
        tag: parsed.tag || payload.tag,
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: payload.tag,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      renotify: true,
      data: { url: payload.url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || '/dashboard';
  const safePath = typeof rawUrl === 'string' && rawUrl.startsWith('/') ? rawUrl : '/dashboard';
  const targetUrl = new URL(safePath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            if ('postMessage' in client) {
              client.postMessage({ type: 'TMS_OPEN_URL', url: safePath });
            }
            if ('navigate' in client && client.url !== targetUrl) {
              return client.navigate(targetUrl).then((c) => (c ? c.focus() : undefined));
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      }),
  );
});
