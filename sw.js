
const CACHE = 'dcr-gym-v67';
const ASSETS = ['./index.html', './fitbit-overlay.js', './manifest.json', './Resources/icon-192.png', './Resources/icon-512.png', './Resources/apple-touch-icon.png', './Resources/icon-maskable-192.png', './Resources/icon-maskable-512.png', './Resources/favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  // Do NOT skipWaiting unconditionally — the app shows an "update ready" chip
  // and the user restarts on THEIR terms (mid-workout reloads are banned).
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => /^dcr-gym-v[0-9]+$/.test(k) && k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

// ── Fetch strategy — true OTA ─────────────────────────────────────────────────
// Navigations: network-first. Every launch with signal gets the newest build;
// cache is the offline fallback only.
// Same-origin assets: stale-while-revalidate. Served instantly from cache,
// refreshed in the background.
// Preview builds (/preview/) are never cached and never replace the real app.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // Preview builds live under /preview/. Straight to network, never cached,
  // so a test build can never replace the app on this phone.
  if (url.origin === self.location.origin && /\/preview\//.test(url.pathname)) return;

  const isNav = e.request.mode === 'navigate' || url.pathname.endsWith('/index.html');
  if (isNav) {
    e.respondWith(
      fetch(e.request)
        .then(r => {
          // Only the app's own page becomes the offline copy (not privacy.html or any other page).
          if (r && r.ok && /\/(index\.html)?$/.test(url.pathname)) {
            const copy = r.clone();
            caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {});
          }
          return r;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(e.request).then(cached => {
        const refetch = fetch(e.request).then(net => {
          if (net && net.ok) {
            const copy = net.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
          }
          return net;
        }).catch(() => cached);
        return cached || refetch;
      })
    );
    return;
  }
  // Cross-origin (fonts, GIS, Health API): straight to network.
});

// ── Update handshake — the app's update chip triggers the swap ───────────────
self.addEventListener('message', e => {
  const msg = e.data || {};
  const type = typeof msg === 'string' ? msg : msg.type;

  if (type === 'SKIP_WAITING') { self.skipWaiting(); return; }

  // Rest-timer notification — fires if the phone is locked / app backgrounded
  if (type === 'SCHEDULE_NOTIFICATION') {
    if (self.__restTimer) {
      clearTimeout(self.__restTimer);
      self.__restTimer = null;
    }
    if (self.__resolveRestTimer) {
      self.__resolveRestTimer();
      self.__resolveRestTimer = null;
    }

    const delay = Math.max(0, msg.delay || 0);
    const promise = new Promise(resolve => {
      self.__resolveRestTimer = resolve;
      self.__restTimer = setTimeout(() => {
        self.__restTimer = null;
        self.__resolveRestTimer = null;
        self.registration.showNotification('Rest complete', {
          body: 'Rest over — next set is waiting.',
          icon: './Resources/icon-192.png',
          badge: './Resources/icon-192.png',
          vibrate: [300, 100, 300, 100, 300, 100, 400],
          tag: 'dcr-rest',
          renotify: true,
          requireInteraction: true,
          silent: false,
        }).then(resolve).catch(resolve);
      }, delay);
    });
    e.waitUntil(promise);
  }

  if (type === 'CANCEL_NOTIFICATION') {
    if (self.__restTimer) {
      clearTimeout(self.__restTimer);
      self.__restTimer = null;
    }
    if (self.__resolveRestTimer) {
      self.__resolveRestTimer();
      self.__resolveRestTimer = null;
    }
    e.waitUntil(
      self.registration.getNotifications({ tag: 'dcr-rest' })
        .then(ns => ns.forEach(n => n.close()))
        .catch(() => {})
    );
  }
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) { if ('focus' in c) return c.focus(); }
      return self.clients.openWindow('./index.html');
    })
  );
});
