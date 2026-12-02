import { strategy, cacheable } from './sw-routes.js';

const prefix = 'bhava-shell-';
const name = prefix + 'f2-v3';
const offline = '/offline';
const offlineKey = new Request(new URL(offline, self.location.origin), {
  headers: { accept: 'application/json' },
});

self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      const response = await fetch(offlineKey, { cache: 'no-store' });
      if (
        !response.ok ||
        !response.headers.get('content-type')?.includes('application/json')
      )
        throw new Error('Offline dictionary unavailable');
      const assets = await response.clone().json();
      await cache.put(offlineKey, response);
      await Promise.all(
        [...assets.styles, ...assets.fonts, ...assets.icons].map(async (path) => {
          const asset = await fetch(path);
          if (!cacheable(asset)) throw new Error('Static asset unavailable');
          await cache.put(path, asset);
        }),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);

function escapeMarkup(value) {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
}
async function fallback(request) {
  const dictionary = await (
    await (await caches.open(name)).match(offlineKey)
  ).json();
  const query = new URL(request.url).searchParams.get('lang');
  let saved;
  try {
    saved = (await self.cookieStore.get('bhava-lang'))?.value;
  } catch {}
  const language = [
    query,
    saved,
    ...self.navigator.languages.map((code) => code.split('-')[0]),
    'en',
  ].find((code) => Object.hasOwn(dictionary.copy, code));
  const c = dictionary.copy[language];
  const styles = dictionary.styles
    .map((url) => '<link rel="stylesheet" href="' + escapeMarkup(url) + '">')
    .join('');
  const html =
    '<!doctype html><html lang="' +
    language +
    '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    styles +
    '<title>' +
    escapeMarkup(c.title) +
    '</title></head><body><main class="phone-shell"><header class="tab-header"><strong class="shell-brand display">' +
    escapeMarkup(c.brand) +
    '</strong><h1>' +
    escapeMarkup(c.title) +
    '</h1></header><div class="shell-content"><section class="card"><p>' +
    escapeMarkup(c.body) +
    '</p></section><a class="button secondary" href="/">' +
    escapeMarkup(c.home) +
    '</a></div></main></body></html>';
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
self.addEventListener('fetch', (event) => {
  const req = event.request,
    mode = strategy(req, self.location.origin);
  if (mode === 'network') return;
  if (mode === 'navigation') {
    event.respondWith(fetch(req).catch(() => fallback(req)));
    return;
  }
  event.respondWith(
    (async () => {
      const cache = await caches.open(name),
        hit = await cache.match(req);
      if (hit) return hit;
      const response = await fetch(req);
      if (mode === 'static' && cacheable(response))
        await cache.put(req, response.clone());
      return response;
    })(),
  );
});
