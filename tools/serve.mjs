// Serves a folder the way GitHub Pages does: /courses gives courses.html, an address without a
// page gives 404.html with status 404, text is compressed, and a browser may keep a file for ten minutes.
//
//   node tools/serve.mjs [folder] [port]        (default: the site itself on 8080)
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".woff2": "font/woff2", ".wasm": "application/wasm", ".mp3": "audio/mpeg", ".mp4": "video/mp4" };
const TEXT = /\.(html|js|css|json|webmanifest|xml|txt|svg|wasm)$/;

/** Resolves to the server once it listens; port 0 takes a free one (server.address().port). */
export function serve(folder, port = 0) {
  const root = resolve(folder), kept = new Map();
  const is = (file, what) => { try { return statSync(file)[what](); } catch (err) { return false; } };
  const server = createServer((req, res) => {
    const at = new URL(req.url, "http://localhost"), path = normalize(decodeURIComponent(at.pathname)), full = join(root, path);
    let file = path.endsWith("/") ? join(full, "index.html") : [full, `${full}.html`].find((f) => is(f, "isFile")), status = 200;
    if (!file && is(full, "isDirectory")) { res.writeHead(301, { location: `${at.pathname}/${at.search}` }); return res.end(); }
    if (!file || !is(file, "isFile")) { file = join(root, "404.html"); status = 404; }
    const { ino, mtimeMs } = statSync(file), key = `${ino} ${mtimeMs}`;
    if (!kept.has(key)) {
      const body = readFileSync(file);
      kept.set(key, { body, small: TEXT.test(file) ? gzipSync(body) : null, etag: `"${createHash("sha256").update(body).digest("hex").slice(0, 16)}"` });
    }
    const { body, small, etag } = kept.get(key), packed = small && /gzip/.test(req.headers["accept-encoding"] || "");
    const head = { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "max-age=600", etag };
    if (status === 200 && req.headers["if-none-match"] === etag) { res.writeHead(304, head); return res.end(); }
    if (packed) head["content-encoding"] = "gzip";
    head["content-length"] = (packed ? small : body).length;
    res.writeHead(status, head);
    res.end(req.method === "HEAD" ? undefined : packed ? small : body);
  });
  return new Promise((done) => server.listen(port, () => done(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve(process.argv[2] || fileURLToPath(new URL("..", import.meta.url)), Number(process.argv[3] || 8080));
  console.log(`http://localhost:${server.address().port}`);
}
