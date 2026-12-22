// BazarHisab service worker — শুধু পুশ নোটিফিকেশনের জন্য
var PUSH_URL = 'https://bazar-push.ifranulrahmanshanto111.workers.dev';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  e.waitUntil((async function () {
    var body = 'আপনার একটি রিমাইন্ডার আছে', tag = 'bh-rem';
    try {
      var sub = await self.registration.pushManager.getSubscription();
      if (sub) {
        var ctl = new AbortController();
        var timer = setTimeout(function () { ctl.abort(); }, 2500);
        var r = await fetch(PUSH_URL + '/peek', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }), signal: ctl.signal });
        clearTimeout(timer);
        var j = await r.json();
        if (j && j.items && j.items.length) {
          body = j.items.map(function (i) { return i.text; }).join('\n');
          tag = 'bh-' + j.items[0].id;
        }
      }
    } catch (err) { /* ফেল করলেও সাধারণ বার্তা দেখাবে */ }
    await self.registration.showNotification('🔔 BazarHisab', {
      body: body, tag: tag, renotify: true, requireInteraction: true, vibrate: [600, 200, 600, 200, 600, 200, 900], silent: false,
      icon: 'icon-192.png', badge: 'icon-192.png', data: { url: './' }
    });
  })());
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil((async function () {
    var list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (var i = 0; i < list.length; i++) { if ('focus' in list[i]) return list[i].focus(); }
    return self.clients.openWindow('./');
  })());
});
