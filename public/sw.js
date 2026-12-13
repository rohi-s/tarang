// Offline cache for Tarang (registered only in production builds). Adapted from Violin Sheet.
// - The page: network first, falling back to the cached copy, so the installed app opens offline.
// - App files and packs (same origin): stale-while-revalidate.
// - Paintings and photos from Wikimedia: cached as you see them, capped so the cache can't grow forever.
// - Audio streams (range requests) and API calls are not cached here; the app keeps its own small
//   daily copy of the Wikipedia feeds in localStorage.

const CACHE = "tarang-v1";
const MEDIA = "tarang-media-v1";
const MEDIA_MAX = 300;
// Every hashed JS/CSS file, filled in at build time by vite.config.js; empty in dev.
const BUILD_ASSETS = [];
const scoped = (p) => new URL(p, self.registration.scope).href;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then(async (c) => {
        await c.addAll(["./", "manifest.webmanifest"].map(scoped)).catch(() => {});
        await Promise.all([...BUILD_ASSETS, "packs/chess.json", "packs/listen.json"].map(scoped)
          .map((u) => c.match(u).then((hit) => hit || c.add(u)).catch(() => {})));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== MEDIA).map((k) => caches.delete(k))))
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
        .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); } return res; })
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
        const res = await fetch(req);
        if (res.ok || res.type === "opaque") { c.put(req, res.clone()).then(trimMedia); }
        return res;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req)
        .then((res) => { if (res.ok) c.put(req, res.clone()); return res; })
        .catch(() => hit || Response.error());
      return hit || net;
    })
  );
});
