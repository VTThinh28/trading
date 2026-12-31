/* Giữ app trong máy để mở ngay và mở được khi mất mạng. Giá mới do nen.js lấy thẳng từ Binance, OKX, không đi qua đây.
   Sửa bất kỳ tệp nào trong danh sách thì phải tăng BAN, app mới lên bản mới. */
'use strict';
const BAN = 'trading-3.5';
const TEP = ['./', 'index.html', 'app.css', 'app.js', 'nen.js', 'dong-bo.js', 'cai-dat.js', 'lib/lightweight-charts-5.2.1.js',
  'lib/noble-secp256k1-3.3.0.js', 'lib/qr-0.7.3.js',
  'data/btcusdt-1d.json', 'data/1000luncusdt-1d.json', 'data/xauusd-1d.json', 'data/xauusdt-1d.json', 'manifest.webmanifest',
  'icons/btc-32.png', 'icons/btc-180.png', 'icons/btc-192.png', 'icons/btc-512.png', 'icons/btc-maskable-192.png', 'icons/btc-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(BAN).then(c => c.addAll(TEP.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('trading-') && k !== BAN).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(BAN).then(async c =>
    await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' && await c.match('index.html')) || fetch(r)));
});
