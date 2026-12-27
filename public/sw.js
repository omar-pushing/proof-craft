self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  event.waitUntil(
    self.registration.showNotification(data.title || 'ProofCraft', {
      body: data.body || '',
      icon: '/favicon.svg',
      data: { url: data.url || '/app/today' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/app/today';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const current = list.find((c) => c.url.includes(url));
      return current ? current.focus() : clients.openWindow(url);
    })
  );
});
