/* BELL2BELL service worker
   - Uygulama dosyaları: önce ağ (güncel sürüm hemen gelsin), ağ yoksa önbellek.
   - Videolar ve fontlar: önce önbellek (spor salonunda internetsiz de oynasın).
   Yeni sürüm yayınlarken VERSION'ı artır. */
const VERSION = 'b2b-1.7.1';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'manifest.webmanifest', 'fonts/fonts.css',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-96.png'];
const MEDIA = 'b2b-media-v1';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    self.skipWaiting();
    /* videoları arka planda indir (kurulumu bekletmeden) */
    try {
      const credits = await (await fetch('media/credits.json', { cache: 'reload' })).json();
      const m = await caches.open(MEDIA);
      await m.put('media/credits.json', new Response(JSON.stringify(credits), { headers: { 'content-type': 'application/json' } }));
      for (const k of Object.keys(credits)) {
        const url = `media/${k}.mp4`;
        if (!(await m.match(url))) { const r = await fetch(url); if (r.ok) await m.put(url, r); }
      }
    } catch (err) { /* çevrimdışıyken sorun değil, açıldıkça önbelleğe alınır */ }
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== MEDIA) await caches.delete(k);
    await self.clients.claim();
  })());
});

/* iOS video oynatırken Range isteği gönderir; önbellekteki tam dosyadan parça döndür */
async function rangeResponse(req, res) {
  const range = req.headers.get('range');
  if (!range) return res;
  const buf = await res.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  const size = buf.byteLength;
  let start = m && m[1] ? +m[1] : 0, end = m && m[2] ? +m[2] : size - 1;
  if (m && !m[1] && m[2]) { start = size - +m[2]; end = size - 1; }
  end = Math.min(end, size - 1);
  return new Response(buf.slice(start, end + 1), {
    status: 206, statusText: 'Partial Content',
    headers: { 'content-type': 'video/mp4', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1), 'accept-ranges': 'bytes' },
  });
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const path = url.pathname;

  if (path.includes('/media/') || path.includes('/fonts/')) {
    e.respondWith((async () => {
      const m = await caches.open(MEDIA);
      const key = new Request(url.origin + path);
      let res = await m.match(key);
      if (!res) {
        const net = await fetch(key);
        if (net.ok && net.status === 200) await m.put(key, net.clone());
        res = net;
      }
      return path.endsWith('.mp4') ? rangeResponse(req, res.clone()) : res;
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    try {
      const net = await fetch(req, { cache: 'no-cache' });
      if (net.ok) c.put(req, net.clone());
      return net;
    } catch (err) {
      return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
    }
  })());
});
