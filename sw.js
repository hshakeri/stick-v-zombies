// ============================================================================
// Keeps the game on the device, so it opens at once and without a connection.
//
//   Pages     from the network when it answers in time, else the last one seen.
//             So a new release is there on the next visit, as before.
//   Files     every script and stylesheet has its version in its address (?v=)
//             and every voice file its fingerprint: those never change, so the
//             copy on the device is used. A newer version pushes the older out.
//   The rest  the copy first, and a fresh one for next time.
//
// Registered by 3d/js/device_habits.js.
// ============================================================================
const CACHE = 'stick-vs-zombies-1';
const PATIENCE = 3500; // ms for a page before the copy is shown
const FIXED = /[?&]v=[\d.]+$|\/3d\/voice\/[\w-]+-[0-9a-f]{8}\.mp3$/;
const PAGES = ['./', './3d/'];

/** One address for a page, however it was asked for. */
const pageKey = (url) => { const u = new URL(url); return u.origin + u.pathname.replace(/index\.html$/, ''); };
const ours = (url) => new URL(url).href.startsWith(self.registration.scope);

/** The files a page names: its styles, scripts, modules and icons. */
function filesOf(html, base) {
  const all = new Set();
  for (const [, ref] of html.matchAll(/<(?:link|script)\b[^>]*?\b(?:href|src)="([^"]+)"/g)) {
    const url = new URL(ref, base);
    url.hash = '';
    if (ours(url.href) && /\.(?:js|css|svg|png|webmanifest)$/.test(url.pathname)) all.add(url.href);
  }
  return [...all];
}

async function keep(cache, url) {
  if (await cache.match(url)) return;
  const res = await fetch(url);
  if (!res.ok) return;
  await cache.put(url, res);
  if (FIXED.test(url) && url.includes('?')) await dropOlder(cache, url);
}
async function dropOlder(cache, url) {
  const path = url.split('?')[0];
  for (const req of await cache.keys()) if (req.url !== url && req.url.split('?')[0] === path) await cache.delete(req);
}

/** Stores a page and everything it names. */
async function keepPage(url, res) {
  const cache = await caches.open(CACHE);
  const key = pageKey(url);
  const html = await res.text();
  await cache.put(key, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  const todo = filesOf(html, key);
  // A few at a time: a phone's connection is busy enough at the start
  await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { try { await keep(cache, todo.shift()); } catch { /* the next visit gets it */ } } }));
}

async function openPage(request) {
  const cache = await caches.open(CACHE);
  const copy = await cache.match(pageKey(request.url));
  const fresh = fetch(request).then((res) => {
    if (res.ok) keepPage(request.url, res.clone()).catch(() => {});
    return res;
  });
  if (!copy) return fresh;
  const late = new Promise((done) => setTimeout(done, PATIENCE, copy));
  return Promise.race([fresh.catch(() => copy), late]);
}

async function openFile(request) {
  const cache = await caches.open(CACHE);
  const copy = await cache.match(request);
  if (copy && FIXED.test(request.url)) return copy;
  const fresh = fetch(request).then((res) => {
    if (res.ok && res.status === 200) {
      const own = res.clone();
      cache.put(request, own).then(() => FIXED.test(request.url) && request.url.includes('?') && dropOlder(cache, request.url)).catch(() => {});
    }
    return res;
  });
  if (!copy) return fresh;
  fresh.catch(() => {});
  return copy;
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(Promise.all(PAGES.map(async (page) => {
    const url = new URL(page, self.registration.scope).href;
    await keepPage(url, await fetch(url, { cache: 'no-cache' }));
  })));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('stick-vs-zombies-') && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !ours(request.url) || request.headers.has('range')) return;
  e.respondWith(request.mode === 'navigate' ? openPage(request) : openFile(request));
});
/** The page names more files worth having on the device: the voices. */
self.addEventListener('message', (e) => {
  const more = e.data?.keep;
  if (!Array.isArray(more)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of more) if (typeof url === 'string' && ours(url)) { try { await keep(cache, url); } catch { return; } }
    e.source?.postMessage?.({ kept: true });
  })());
});
