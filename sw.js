// e4c5's service worker: a second visit opens from this phone's own copy.
//
// The code is in files named after their contents (build/app-1a2b3c4d.js), so a file here is right for as
// long as a page asks for it. BUILD lists those of this version; tools/build_site.mjs fills it in. The ones
// that changed since the last visit are fetched behind the page, so the next page opens at once, also
// without a connection.
//
// Everything else that is kept (pictures, courses, puzzles, the engines) is asked for with "?v=<label>".
// The label is new as soon as one of those files changed. files.json says which: a copy whose contents are
// still those of today stays, and only what changed is fetched again.
//
// Pages (e4c5.org, /courses, ...) come from the network, so an update shows at once. The saved home page
// steps in when there is no connection, or one that does not answer. Sound and video are left alone,
// because the browser asks for them in pieces.

const ASSETS = "e4c5-assets";
const PAGES = "e4c5-pages";
const BUILD = [];
const LIST = "/build/list";        // in ASSETS: what BUILD was in the version before
const PATIENCE = 3000;             // how long a page may take before the saved one shows

// All the work is done while the worker before this one still answers: a page waits for "activate".
self.addEventListener("install", (event) => event.waitUntil(bring().then(tidy).catch(() => {}).then(() => self.skipWaiting())));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function bring() {
  if (!BUILD.length) return;
  const cache = await caches.open(ASSETS);
  const fetched = async (file, how) => { const res = await fetch(file, how).catch(() => null); return res && res.ok ? res : null; };
  await Promise.all(BUILD.map(async (file) => {
    if (await cache.match(`/${file}`)) return;
    const res = await fetched(`/${file}`);
    if (res) await cache.put(`/${file}`, res);
  }));
  const home = await fetched("/", { cache: "no-cache" });
  if (home) await (await caches.open(PAGES)).put("/", home);
}

// The files of the version before stay for a tab that is still open; older ones go, and so does the
// code of the time before build/ was there (app.js?v=...).
async function tidy() {
  const cache = await caches.open(ASSETS);
  const before = await cache.match(LIST).then((res) => (res ? res.json() : []));
  const keep = new Set([LIST, ...[...BUILD, ...before].map((file) => `/${file}`)]);
  await Promise.all((await cache.keys()).map((req) => {
    const { pathname } = new URL(req.url);
    const old = pathname.startsWith("/build/") ? !keep.has(pathname) : BUILD.length && /^\/([\w-]+\.js|style\.css|fonts\/fonts\.css)$/.test(pathname);
    return old && cache.delete(req);
  }));
  await cache.put(LIST, new Response(JSON.stringify(BUILD)));
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") return event.respondWith(page(event, url));
  const kept = url.searchParams.has("v") || /^\/build\/.+\.(js|css)$/.test(url.pathname);
  if (!kept || req.headers.has("range") || /\.(mp3|mp4|webm|ogg)$/.test(url.pathname)) return;
  event.respondWith(asset(event, url));
});

// The addresses that the app shows itself (PATHS in app.js). Each has a page of its own, made for a first visit
// (tools/build_site.mjs); someone who has been here gets the home page, and the app opens the address.
const PLACES = /^\/(improve|recap|road|puzzles|woodpecker|drill|winning|squares|routine|openings|courses|middlegame|books|videos|endgames|analysis|coach|story|scout|warmup|strategy|stats|profile|media|account|settings)(\/[a-z0-9-]*)?$/;

async function page(event, { pathname, search }) {
  const req = event.request, cache = await caches.open(PAGES);
  const home = pathname === "/" || PLACES.test(pathname);
  // What stands behind the "?" is for the app (a shared game, for example) and can be longer than a server takes.
  const fresh = fetch(home && pathname + search !== "/" ? new Request("/", { cache: req.cache }) : req).then((res) => {
    if (home && res.ok) event.waitUntil(cache.put("/", res.clone()));
    return res;
  });
  if (!home) return fresh.catch(async (err) => { const saved = await cache.match("/"); if (saved) return saved; throw err; });
  event.waitUntil(fresh.catch(() => {}));
  const saved = async () => (await cache.match("/")) || fresh;
  return Promise.race([fresh, new Promise((resolve) => setTimeout(resolve, PATIENCE)).then(saved)]).catch(saved);
}

async function asset(event, url) {
  const req = event.request, cache = await caches.open(ASSETS);
  const saved = await cache.match(req);
  if (saved) return saved;
  const older = url.search && await cache.match(req, { ignoreSearch: true });
  const res = older && await unchanged(older, url) ? older : await fetch(req);
  if (res.ok && res.type === "basic") {
    // One version of each file.
    const copy = res.clone();
    event.waitUntil(cache.delete(req, { ignoreSearch: true }).then(() => cache.put(req, copy)).catch(() => {}));
  }
  return res;
}

// Has the site still the same file as this copy? files.json has a mark for each: the start of the SHA-256 of its contents.
async function unchanged(copy, url) {
  const label = url.searchParams.get("v");
  if (!/^[0-9a-f]{8}$/.test(label)) return false;
  try {
    const mark = (await marks(label))[decodeURIComponent(url.pathname.slice(1))];
    if (!mark) return false;
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", await copy.clone().arrayBuffer()));
    return [...hash.slice(0, 4)].map((n) => n.toString(16).padStart(2, "0")).join("") === mark;
  } catch (err) { return false; }
}
const known = new Map();           // label -> the marks of the files under that label
function marks(label) {
  if (!known.has(label)) known.set(label, (async () => {
    const cache = await caches.open(ASSETS), address = `/files.json?v=${label}`;
    const saved = await cache.match(address);
    if (saved) return (await saved.json()).files;
    const res = await fetch(address), text = res.ok ? await res.text() : "{}", list = JSON.parse(text);
    if (list.label !== label) return {};         // the site is a version further already
    await cache.delete("/files.json", { ignoreSearch: true });
    await cache.put(address, new Response(text, { headers: { "Content-Type": "application/json" } }));
    return list.files;
  })());
  known.get(label).catch(() => known.delete(label));
  return known.get(label);
}
