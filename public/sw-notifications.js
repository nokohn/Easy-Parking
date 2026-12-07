/* Service Worker extension for Easy Parking PWA Push & Notification Clicks */

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var targetUrl =
    (event.notification.data && event.notification.data.url) || '/?screen=exit';
  var ticketId =
    event.notification.data && event.notification.data.ticketId
      ? event.notification.data.ticketId
      : null;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (clientList) {
        for (var i = 0; i < clientList.length; i++) {
          var client = clientList[i];
          if ('focus' in client) {
            client.postMessage({
              type: 'OPEN_EXIT_SCREEN',
              ticketId: ticketId,
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});

self.addEventListener('push', function (event) {
  if (!event.data) return;
  var payload = {};
  try {
    payload = event.data.json();
  } catch (e) {
    payload = {
      title: 'Easy Parking — ແຈ້ງເຕືອນລົດຈອດເກີນເວລາ',
      body: event.data.text(),
    };
  }

  var title =
    payload.title || 'Easy Parking — ແຈ້ງເຕືອນລົດຈອດເກີນເວລາ';
  var options = {
    body:
      payload.body ||
      'ມີລົດຈອດເກີນເວລາທີ່ກຳນົດ — ກົດເພື່ອກວດສອບທັນທີ',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag || 'overdue-parking-push',
    renotify: true,
    vibrate: [200, 100, 200],
    data: Object.assign({ url: '/?screen=exit' }, payload.data || {}),
  };

  event.waitUntil(self.registration.showNotification(title, options));
});
