// Offline cache for Tarang (registered only in production builds). Adapted from Violin Sheet.
// - The page: network first, falling back to the cached copy, so the installed app opens offline.
// - Hashed build files: cache first, final. Other app files and packs: served from the cache and
//   refreshed in the background (at most every 10 min per file). Only complete downloads are stored.
// - Paintings and photos from Wikimedia: cached as you see them, capped so the cache can't grow forever.
// - Sign videos: cached as you see them (the app fetches each one whole, not as byte ranges).
// - Audio streams (range requests) and API calls are not cached here; the app keeps its own small
//   daily copy of the Wikipedia feeds in localStorage.

// v2: v1 could keep an empty copy of a file whose download was cut short; changing the name drops it.
const CACHE = "tarang-v2";
const MEDIA = "tarang-media-v2";
const MEDIA_MAX = 300;
// ASL sign videos (media/asl/<Signbank id>.mp4): kept as you see them, never change, not capped
// (at most the ~170 files in the pack, about 35 MB).
const SIGNS = "tarang-signs-v1";
// Every hashed JS/CSS file, filled in at build time by vite.config.js; empty in dev.
const BUILD_ASSETS = [];
const PIECES = ["w", "b"].flatMap((c) => ["K", "Q", "R", "B", "N", "P"].map((k) => `pieces/${c}${k}.svg`));
const REVALIDATE_MS = 10 * 60000;
const checked = new Map(); // url → when it was last refreshed from the network (while this worker runs)
const scoped = (p) => new URL(p, self.registration.scope).href;

/** Stores a response only if its whole body arrived (never an empty or cut-short copy). */
async function store(cacheName, req, res) {
  try {
    const c = await caches.open(cacheName);
    if (res.type === "opaque") return void (await c.put(req, res)); // cross-origin image: can't look inside
    const body = await res.blob();
    const len = res.headers.get("content-length");
    if (!body.size || (len && !res.headers.get("content-encoding") && +len !== body.size)) return;
    await c.put(req, new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers }));
  } catch { /* a failed or cut-short download is simply not cached */ }
}

/** Fetches on the worker's own behalf, so the page cancelling an image doesn't cut the download short. */
const fetchFresh = (req) => fetch(req.url, { mode: new URL(req.url).origin === self.location.origin ? "same-origin" : "no-cors", credentials: "same-origin" });

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then(async (c) => {
        await c.addAll(["./", "manifest.webmanifest"].map(scoped)).catch(() => {});
        await Promise.all([...BUILD_ASSETS, ...PIECES, "packs/chess.json", "packs/listen.json", "packs/asl.json", "packs/poems.json", "packs/songs.json", "packs/tales.json"].map(scoped)
          .map((u) => c.match(u).then((hit) => hit || fetch(u).then((res) => res.ok && store(CACHE, u, res))).catch(() => {})));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![CACHE, MEDIA, SIGNS].includes(k)).map((k) => caches.delete(k))))
      .then(pruneOldBuilds)
      .then(() => self.clients.claim())
  );
});

async function pruneOldBuilds() {
  if (!BUILD_ASSETS.length) return;
  const keep = new Set(BUILD_ASSETS.map(scoped));
  const c = await caches.open(CACHE);
  for (const req of await c.keys()) if (req.url.includes("/assets/") && !keep.has(req.url)) await c.delete(req);
}

async function trimMedia() {
  const c = await caches.open(MEDIA);
  const keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MEDIA_MAX))) await c.delete(k);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);

  if (req.mode === "navigate") {
    const key = scoped("./");
    e.respondWith(
      fetch(req)
        .then((res) => { if (res.ok) e.waitUntil(store(CACHE, key, res.clone())); return res; })
        .catch(async () => (await caches.match(key)) || Response.error())
    );
    return;
  }

  const isImage = req.destination === "image" && /(^|\.)wikimedia\.org$/.test(url.host);
  if (isImage) {
    e.respondWith(
      caches.open(MEDIA).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetchFresh(req);
        if (res.ok || res.type === "opaque") e.waitUntil(store(MEDIA, req, res.clone()).then(trimMedia));
        return res;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/media/asl/")) {
    e.respondWith(
      caches.open(SIGNS).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetchFresh(req);
        if (res.ok) e.waitUntil(store(SIGNS, req, res.clone()));
        return res;
      }).catch(() => Response.error()) // e.g. the page was closed mid-download
    );
    return;
  }
  // Same origin: hashed build files never change, so a cached copy is final. Everything else is
  // served from the cache and refreshed in the background, at most every 10 minutes per file.
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req);
    if (hit && (url.pathname.includes("/assets/") || Date.now() - (checked.get(url.href) || 0) < REVALIDATE_MS)) return hit;
    checked.set(url.href, Date.now());
    const net = fetchFresh(req).then((res) => { if (res.ok) e.waitUntil(store(CACHE, req, res.clone())); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => Response.error());
  })());
});
