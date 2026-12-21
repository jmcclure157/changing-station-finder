/* changy. service worker: keeps the app shell on the phone so it opens offline.
 * Built by the `serviceWorker` plugin in vite.config.ts, which fills in VERSION and PRECACHE.
 *
 * - Only same-origin GET requests are handled. Everything else (Supabase, Overpass, Photon, Nominatim,
 *   Cloudflare Turnstile, map tiles, fonts) goes straight to the network and is never cached.
 * - Page loads are network-first, so a new deploy shows up on the next visit; the cached page is only
 *   used when the network is down.
 * - A new version takes over right away (skipWaiting + clients.claim) and deletes the old caches.
 */
const VERSION = __VERSION__
const PRECACHE = __PRECACHE__
const CACHE = `changy-shell-${VERSION}`
const NEVER_CACHE = /(^|\.)supabase\.co$|overpass|photon\.komoot\.io|nominatim|challenges\.cloudflare\.com|tile|openfreemap|fonts\.(googleapis|gstatic)\.com/

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('changy-shell-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin || NEVER_CACHE.test(url.hostname)) return

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() =>
        caches.open(CACHE).then((cache) => cache.match('./index.html')).then((res) => res || Response.error()),
      ),
    )
    return
  }

  // Built files have content hashes in their names, so a cached copy is always the right one.
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(req, { ignoreSearch: true, ignoreVary: true })).then((hit) => hit || fetch(req)),
  )
})
