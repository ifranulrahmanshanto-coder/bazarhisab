// BazarHisab service worker — শুধু পুশ নোটিফিকেশনের জন্য
var PUSH_URL = 'https://bazar-push.ifranulrahmanshanto111.workers.dev';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  e.waitUntil((async function () {
    var body = 'আপনার একটি রিমাইন্ডার আছে', tag = 'bh-rem', kind = 'rem', ids = [];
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
          ids = j.items.map(function (i) { return i.id; });
          kind = j.items.some(function (i) { return i.kind === 'rem' || !i.kind; }) ? 'rem' : j.items[0].kind;
        }
      }
    } catch (err) { /* ফেল করলেও সাধারণ বার্তা দেখাবে */ }
    var title = '🔔 BazarHisab';
    var opt = { body: body, tag: tag, renotify: true, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: './', ids: ids, kind: kind } };
    if (kind === 'group') {
      // গ্রুপে কেউ কেনাকাটা/এন্ট্রি করলে: সাধারণ, আলাদা ছন্দ
      title = '👥 BazarHisab গ্রুপ';
      opt.requireInteraction = false; opt.vibrate = [250, 120, 250]; opt.silent = false;
    } else if (kind === 'soft') {
      // সবার জন্য সাধারণ ছোট বার্তা: নরম, ছোট
      title = '🛒 BazarHisab';
      opt.requireInteraction = false; opt.vibrate = [120]; opt.silent = false;
    } else {
      // রিমাইন্ডার: আগের মতোই জোরালো
      opt.requireInteraction = true; opt.vibrate = [900, 300, 900, 300, 900, 300, 900, 300, 900, 300, 1200]; opt.silent = false;
    }
    try {
      var cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      cl.forEach(function (c) { c.postMessage({ bhSound: kind }); });
    } catch (err) { /* ঠিক আছে */ }
    await self.registration.showNotification(title, opt);
  })());
});

// নোটিফিকেশন টেনে সরালে (swipe) রিমাইন্ডার বন্ধ: সার্ভারকে জানাই, খোলা অ্যাপকে জানাই, আর পরে খুললে বন্ধ দেখানোর জন্য মনে রাখি
self.addEventListener('notificationclose', function (e) {
  var d = e.notification.data || {};
  if (d.kind !== 'rem' || !d.ids || !d.ids.length) return;
  e.waitUntil((async function () {
    try {
      var sub = await self.registration.pushManager.getSubscription();
      if (sub) await fetch(PUSH_URL + '/ack', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint, ids: d.ids }) });
    } catch (err) { /* ঠিক আছে */ }
    try {
      var c = await caches.open('bh-acks');
      var old = [];
      var r0 = await c.match('acks');
      if (r0) old = await r0.json();
      var all = old.concat(d.ids).slice(-50);
      await c.put('acks', new Response(JSON.stringify(all)));
    } catch (err) { /* ঠিক আছে */ }
    try {
      var cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      cl.forEach(function (c2) { c2.postMessage({ bhAck: d.ids }); });
    } catch (err) { /* ঠিক আছে */ }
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
