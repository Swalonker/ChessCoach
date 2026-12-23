// e4c5's service worker: a second visit opens from this phone's own copy.
//
// Every script, style sheet, picture and engine file is fetched with "?v=<version>"
// and never changes under that address, so once fetched it is kept and served from
// here. When a file comes in under a new version, the old one is dropped. Pages
// (e4c5.org, /courses, ...) always come from the network, and only fall back on
// the saved home page when there is no connection. Sound and video are left alone,
// because the browser asks for them in pieces.

const ASSETS = "e4c5-assets";
const PAGES = "e4c5-pages";
const BUILD = [];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") return event.respondWith(page(req));
  if (!url.searchParams.has("v") || req.headers.has("range") || /\.(mp3|mp4|webm|ogg)$/.test(url.pathname)) return;
  event.respondWith(asset(req, url));
});

// The addresses that the home page shows itself (PATHS in app.js). On a first visit each has a small page
// that fetches the home page (tools/build_pages.mjs); from here on that step is saved.
const PLACES = /^\/(puzzles|routine|courses|middlegame|books|endgames|analysis|coach|story|scout|strategy|stats|profile|media|account)(\/[a-z0-9-]*)?$/;

async function page(req) {
  const cache = await caches.open(PAGES), { pathname } = new URL(req.url);
  const home = pathname === "/" || PLACES.test(pathname);
  try {
    const res = await fetch(home && pathname !== "/" ? new Request("/", { cache: req.cache }) : req);
    if (home && res.ok) cache.put("/", res.clone());
    return res;
  } catch (err) {
    const saved = await cache.match("/");
    if (saved) return saved;
    throw err;
  }
}

async function asset(req, url) {
  const cache = await caches.open(ASSETS);
  const saved = await cache.match(req);
  if (saved) return saved;
  const res = await fetch(req);
  if (res.ok && res.type === "basic") {
    const copy = res.clone();
    // One version of each file: drop the copies saved under older versions.
    cache.keys().then((keys) => Promise.all(keys
      .filter((k) => { const u = new URL(k.url); return u.pathname === url.pathname && u.search !== url.search; })
      .map((k) => cache.delete(k)))).then(() => cache.put(req, copy)).catch(() => {});
  }
  return res;
}
