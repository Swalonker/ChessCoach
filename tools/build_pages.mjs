// Makes the small page behind every address (courses.html, books/book-lasker.html, ...),
// 404.html, sitemap.xml and robots.txt, from the list in tools/pages.mjs.
//
//   node tools/build_pages.mjs        (tools/build_courses.mjs runs it too)
//
// The site is one page, index.html, that shows every address itself. But a link that is
// shared, and a search engine, ask for the address and read what the server sends: so each
// address has a small page with its own title, line and picture. Its script then fetches
// index.html and goes on as that page, at the same address. There are no version labels in
// the small pages, so a new version of the site leaves them alone.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { drawing, pages } from "./pages.mjs";

const SITE = "https://e4c5.org";
const root = fileURLToPath(new URL("..", import.meta.url));
const read = (file) => readFileSync(root + file, "utf8");
const safe = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const MARK = "<!-- Made by tools/build_pages.mjs -->";
const BLOCK = /<!--page-->[^]*?<!--\/page-->/;

const list = pages(), byPath = new Map(list.map((p) => [p.path, p]));
const fileOf = (page) => (page.path === "/" ? "index.html" : `${page.path.slice(1)}.html`);

function picture(name) {
  const file = [name, "home"].map((n) => `share/${n}.jpg`).find((f) => existsSync(root + f));
  return `${SITE}/${file}?v=${createHash("sha256").update(readFileSync(root + file)).digest("hex").slice(0, 8)}`;
}

// What a search engine and a shared link show. The app keeps this block when it takes over.
function head(page) {
  const at = SITE + page.path, tag = (property, content) => `\n  <meta property="og:${property}" content="${safe(content)}">`;
  return `<!--page-->
  <title>${safe(page.title)}</title>
  <meta name="description" content="${safe(page.about)}">
  <link rel="canonical" href="${at}">${page.hidden ? `\n  <meta name="robots" content="noindex">` : ""}${tag("site_name", "e4c5")}${tag("type", "website")}${tag("url", at)}${tag("title", page.name)}${tag("description", page.about)}${tag("image", picture(page.picture || "home"))}${tag("image:width", "1200")}${tag("image:height", "630")}${tag("image:alt", page.facts ? `${page.name}. ${page.facts.replace(/\.$/, "")}.` : page.name)}
  <meta name="twitter:card" content="summary_large_image">
  <!--/page-->`;
}

const links = (some) => `<ul>${some.map((p) => `<li><a href="${p.path}">${safe(p.path === "/" ? "e4c5" : p.name)}</a></li>`).join("")}</ul>`;
const shown = list.filter((p) => !p.hidden);
const main = shown.filter((p) => !p.path.slice(1).includes("/"));
// For a reader without scripts: the page's name, its line and what is below it.
function words(page) {
  const below = page.path === "/" ? main.slice(1) : shown.filter((p) => p.path.startsWith(`${page.path}/`));
  return `<noscript>
    <h1>${safe(page.name)}</h1>
    <p>${safe(page.about)}</p>
    ${page.chapters ? `<ol>${page.chapters.map((c) => `<li>${safe(c)}</li>`).join("")}</ol>\n    ` : ""}${links([...below, ...(page.path === "/" ? [] : main)])}
  </noscript>`;
}

const small = (block, body) => `<!DOCTYPE html>
${MARK}
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${block}
  <meta name="theme-color" content="#17130f">
  <link rel="icon" type="image/png" href="/favicon.png">
  <style>html { background: #17130f; color: #efe6d5; } a { color: #cfa85a; }</style>
  <script>
    // Goes on as index.html, which shows this address, and keeps the title and picture above.
    (function () {
      var page = document.currentScript.parentNode.innerHTML.match(/<!--page-->[^]*<!--\\/page-->/)[0];
      fetch("/", { cache: "no-cache" }).then(function (res) { return res.ok ? res.text() : Promise.reject(res.status); }).then(function (html) {
        // A page written this way would show without its style sheet first: it stays dark until that is there.
        var dark = '<style id="dark">html { background: #17130f; } body { visibility: hidden; }</style>', seen = "document.getElementById('dark')?.remove()";
        document.open();
        document.write(html.replace(/<!--page-->[^]*<!--\\/page-->/, function () { return page; })
          .replace(/(<link rel="stylesheet") (href="style)/, function (all, link, href) { return dark + "\\n  " + link + ' onload="' + seen + '" onerror="' + seen + '" ' + href; }));
        document.close();
      }).catch(function () {
        try { sessionStorage.setItem("e4c5.path", location.pathname + location.search + location.hash); } catch (err) { /* home then */ }
        location.replace("/");
      });
    })();
  </script>
</head>
<body>${body ? `\n  ${body}\n` : ""}</body>
</html>
`;

const made = new Set();
function write(file, text) {
  made.add(file);
  mkdirSync(dirname(root + file), { recursive: true });
  if (!existsSync(root + file) || read(file) !== text) writeFileSync(root + file, text);
}
for (const page of list) if (page.path !== "/") write(fileOf(page), small(head(page), words(page)));
// An address without a page of its own: index.html finds out what it is.
write("404.html", small(`<!--page-->\n  <title>e4c5</title>\n  <meta name="robots" content="noindex">\n  <!--/page-->`, ""));

for (const [file, page] of [["index.html", byPath.get("/")], ["about.html", list.about]]) {
  const text = read(file);
  if (!BLOCK.test(text)) throw new Error(`${file} has no <!--page--> block`);
  write(file, text.replace(BLOCK, () => head(page)).replace(/<!--words-->[^]*?<!--\/words-->/, () => `<!--words-->${words(page)}<!--/words-->`));
}
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...shown.map((p) => p.path), "/about"].map((path) => `  <url><loc>${SITE}${path}</loc></url>`).join("\n")}
</urlset>
`);
write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

// A page whose course or theme is gone.
for (const dir of ["", "middlegame/", "courses/", "books/", "puzzles/"]) for (const name of readdirSync(root + dir)) {
  if (name.endsWith(".html") && !made.has(dir + name) && read(dir + name).includes(MARK)) { rmSync(root + dir + name); console.log(`gone: ${dir}${name}`); }
}
const pictures = [...list, list.about].filter((p) => p.picture), drawn = existsSync(`${root}share/drawn.json`) ? JSON.parse(read("share/drawn.json")) : {};
const redraw = pictures.filter((p, i) => pictures.findIndex((q) => q.picture === p.picture) === i && drawn[p.picture] !== drawing(p)).map((p) => p.picture);
if (redraw.length) console.log(`pictures to draw (node tools/share_pictures.mjs, then this again): ${redraw.join(" ")}`);
for (const name of readdirSync(`${root}share`)) if (name.endsWith(".jpg") && !pictures.some((p) => `${p.picture}.jpg` === name)) console.log(`no page uses share/${name}`);
console.log(`${list.length} pages, ${shown.length} in the sitemap`);
