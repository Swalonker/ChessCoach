// Makes the site the way visitors get it, from the files in this repository:
//
//   npm ci --prefix tools
//   node tools/build_site.mjs [folder] [address]        (default: _site, which git ignores)
//
// - every module shortened and named after its contents (build/courses-1a2b3c4d.js), so that a
//   phone downloads less and, after an update, only what changed;
// - one style sheet;
// - a complete page for every address (tools/pages.mjs): what a first visitor sees there stands in
//   it, before any code has arrived. first.js hands it over to the app;
// - sw.js with the list of those files, and files.json with a mark for the contents of all the others.
// With the address of the site that is live, the code of its last versions stays for a week: a tab
// that was open during an update may still ask for a page's code (build/files.json: since when a file is old).
//
// .github/workflows/publish.yml runs this for every push to gh-pages. The files of the repository
// also work as they are, on any server that shows a folder: that is how you try a change.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
import { openBrowser } from "./browser.mjs";
import { pages } from "./pages.mjs";
import { serve } from "./serve.mjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url))) + sep;
const out = resolve(process.argv[2] || `${root}_site`) + sep;
const read = (file) => readFileSync(root + file, "utf8");
const mark = (data) => createHash("sha256").update(data).digest("hex").slice(0, 8);
const swap = (text, what, by) => {
  if (!(typeof what === "string" ? text.includes(what) : what.test(text))) throw new Error(`not found: ${what}`);
  return text.replace(what, () => by);
};

// ------------------------------------------------------------ the folder
if (existsSync(out) && readdirSync(out).length) {
  if (!existsSync(`${out}files.json`)) throw new Error(`${out} holds something else: name an empty folder`);
  rmSync(out, { recursive: true });
}
// Not part of the site.
const LEFT_OUT = /^(\.git|\.github|\.gitignore|tools|supabase|node_modules|_site)$/;
const others = [];                 // what the app asks for with the common label (the engines and the puzzle packs have their own)
const spoken = [];                 // when each word of a book is said; made anew with every recording
(function copy(dir) {
  mkdirSync(out + dir, { recursive: true });
  for (const entry of readdirSync(root + dir, { withFileTypes: true })) {
    const file = dir + entry.name;
    if ((!dir && LEFT_OUT.test(entry.name)) || root + file + sep === out) continue;
    if (entry.isDirectory()) copy(`${file}/`);
    else {
      try { linkSync(root + file, out + file); } catch (err) { copyFileSync(root + file, out + file); }
      if (/^(art|champions|courses|engine|flags|puzzles|voice|winning)\//.test(file) && !/\.html$|^puzzles\/.*-\d\d\.json$/.test(file)) others.push(file);
      if (/^books\/audio\/.*\.json$/.test(file)) spoken.push(file);
    }
  }
})("");
// The copies are links to the files of the repository: a new text never goes into one.
function write(file, text) {
  mkdirSync(dirname(out + file), { recursive: true });
  rmSync(out + file, { force: true });
  writeFileSync(out + file, text);
}

// The files that are not code keep their names. One label stands for all of them, and the service
// worker looks up in files.json which ones really changed. A new recording of a book changes the label too.
const files = Object.fromEntries(others.sort().map((file) => [file, mark(readFileSync(root + file))]));
const label = mark(JSON.stringify(files) + spoken.sort().map((file) => mark(readFileSync(root + file))));
write("files.json", JSON.stringify({ label, files }));

// ------------------------------------------------------------ the code
const html = read("index.html");
const LABEL = /app\.js\?v=([\w.]+)"/.exec(html)[1];
const IMPORT = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)"\.\/([\w-]+)\.js(?:\?v=[\w.]*)?"/g;
// Its name -> { code, needs: what it imports, later: what it loads when it is needed, file }.
const modules = new Map(), NAMELESS = "-00000000.js";
(function find(name) {
  if (modules.has(name)) return find;
  const needs = new Set(), later = new Set(), code = read(`${name}.js`).replace(IMPORT, (all, how, other) => {
    (how.includes("(") ? later : needs).add(other);
    return `${how}"./${other}${NAMELESS}"`;
  }).replaceAll(`= "${LABEL}"`, "= globalThis.e4c5Files").replaceAll(LABEL, label);
  if (/\(\?<[=!]/.test(code)) throw new Error(`${name}.js: write that search without (?<=…) or (?<!…). An iPhone older than iOS 16.4 cannot read the file, and its page never opens there.`);
  modules.set(name, { code, needs: [...needs], later: [...later] });
  for (const other of [...needs, ...later]) find(other);
  return find;
})("first")("app");
await Promise.all([...modules].map(async ([name, m]) => {
  m.small = await transform(m.code, { format: "esm", minify: true, treeShaking: true, target: "es2022", legalComments: "none", define: { "import.meta.url": "document.baseURI" },
    sourcemap: "external", sourcefile: `/${name}.js`, sourcesContent: false });
}));
// A file is named after what is in it and in everything it can lead to, because their names are in it.
const reach = (name, seen = new Set()) => { if (!seen.has(name)) { seen.add(name); for (const other of [...modules.get(name).needs, ...modules.get(name).later]) reach(other, seen); } return seen; };
for (const [name, m] of modules) m.file = `build/${name}-${mark([...reach(name)].sort().map((other) => `${other}\n${modules.get(other).small.code}`).join("\n"))}.js`;
for (const { small, file } of modules.values()) {
  const code = small.code.replace(new RegExp(`([\\w-]+)${NAMELESS.replace(".", "\\.")}`, "g"), (all, other) => modules.get(other).file.slice("build/".length));
  write(file, `${code}//# sourceMappingURL=${file.slice("build/".length)}.map\n`);
  write(`${file}.map`, small.map);
}
// Some modules and everything they import, the deepest first.
const withNeeds = (names, seen = new Set()) => { for (const name of names) if (!seen.has(name)) { withNeeds(modules.get(name).needs, seen); seen.add(name); } return seen; };

const FONT = /(?<=fonts\/)[\w-]+\.woff2/g, kept = (font) => `${font}?v=${mark(readFileSync(`${root}fonts/${font}`))}`;
const css = await transform((read("fonts/fonts.css").replaceAll("url(", "url(../fonts/") + read("style.css")).replace(FONT, kept),
  { loader: "css", minify: true, legalComments: "none", target: ["chrome100", "firefox100", "safari15.4"] });
const sheet = `build/style-${mark(css.code)}.css`;
write(sheet, css.code);

const BUILD = [sheet, ...[...modules.values()].map((m) => m.file)];
write("sw.js", swap(read("sw.js"), "const BUILD = [];", `const BUILD = ${JSON.stringify(BUILD)};`));

if (process.argv[3]) {
  const live = async (file) => { const res = await fetch(new URL(`build/${file}`, process.argv[3])); if (!res.ok) throw new Error(`${file}: ${res.status}`); return Buffer.from(await res.arrayBuffer()); };
  const before = await live("files.json").then(JSON.parse).catch((err) => { console.log(`No code of earlier versions is kept (${err.message}).`); return {}; });
  const now = Date.now(), files = Object.fromEntries(BUILD.map((file) => [file.slice("build/".length), 0]));
  await Promise.all(Object.entries(before).map(async ([file, since]) => {
    if (file in files || !/^[\w-]+\.(js|css)$/.test(file) || (since && now - since > 7 * 24 * 3600 * 1000)) return;
    try { write(`build/${file}`, await live(file)); files[file] = since || now; } catch (err) { /* gone already */ }
  }));
  write("build/files.json", JSON.stringify(files));
}

// ------------------------------------------------------------ the pages
const preload = (names, how = "") => names.map((name) => `<link rel="modulepreload" href="${modules.get(name).file}"${how}>`);
const early = [...withNeeds(["first"])];
// index.html with the files above. For a page that comes with its contents: what the app asked for
// there (modules, and data and fonts by their address), so that all of it is on its way at once.
function shell(asked = null) {
  const rest = [...withNeeds(["app", ...(asked ? asked.modules : [])])].filter((name) => !early.includes(name) && name !== "app");
  const files = asked ? asked.files.map((file) => (file.endsWith(".woff2") ? `<link rel="preload" href="${file}" as="font" type="font/woff2" crossorigin>` : `<link rel="preload" href="${file}" as="fetch" crossorigin fetchpriority="low">`)) : [];
  let text = html.replace(/ *<link rel="modulepreload"[^>]*>\n/g, "").replace(/ *<link [^>]*href="fonts\/fonts\.css[^>]*>\n/g, "").replace(/style\.css\?v=\w+/g, sheet);
  text = swap(text, '<base href="/">', `<base href="/">\n  <script>globalThis.e4c5Files = "${label}";</script>`);
  text = swap(text, /<script type="module" src="first\.js[^>]*><\/script>/, [...preload(early.filter((name) => name !== "first"), ' fetchpriority="high"'),
    `<script type="module" src="${modules.get("first").file}" fetchpriority="high"></script>`, ...files].join("\n  "));
  text = text.replace(/(?<=href="fonts\/)[\w-]+\.woff2(?=")/g, kept);
  return swap(text, /<script type="module" src="app\.js[^>]*><\/script>/, [...preload(rest, asked ? ' fetchpriority="low"' : ""), `<script type="module" src="${modules.get("app").file}" onerror="noApp(this)"></script>`].join("\n  "));
}
const BLOCK = /<!--page-->[^]*?<!--\/page-->/, APP = /<div id="app">[^]*?<\/div>(?=\s*<div id="toast")/;
const block = (file) => BLOCK.exec(read(file))[0];
write("index.html", shell());
write("404.html", swap(shell(), BLOCK, block("404.html")));

// What a first visitor sees at an address, on a phone. The style sheet does the rest on a wide screen.
// Boards are measured: what is on these pages before the app has done that is right on a phone only.
const MEASURED = /^\/(analysis|books\/|puzzles\/)/;
const list = pages().filter((page) => page.path !== "/");
const server = await serve(out), browser = await openBrowser(), at = `http://localhost:${server.address().port}`;
let next = 0;
await Promise.all([0, 1, 2, 3].map(async () => {
  while (next < list.length) {
    const page = list[next++], file = `${page.path.slice(1)}.html`;
    write(file, swap(shell(), BLOCK, block(file)));
    const { view, asked } = await firstView(page.path).catch((err) => { throw new Error(`${page.path}: ${err.message}`); });
    write(file, swap(swap(shell(asked), BLOCK, block(file)), APP, view));
  }
}));
await browser.close();
server.close();

async function firstView(path) {
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => { window.e4c5Drawing = true; });
    // Whatever comes from elsewhere, and the engine's lines, are still on their way on this page.
    await page.route((url) => url.origin !== at || /^\/(vendor|engine)\//.test(url.pathname), () => {});
    const asked = { modules: new Set(), files: new Set() }, wrong = [], missing = [];
    page.on("pageerror", (err) => wrong.push(err.message));
    page.on("response", (res) => { if (res.status() === 404) missing.push(new URL(res.url()).pathname); });
    page.on("request", (req) => {
      const url = new URL(req.url()), file = url.pathname.slice(1), module = [...modules].find(([, m]) => m.file === file);
      if (url.origin !== at) return;
      if (module) asked.modules.add(module[0]);
      else if (/\.(json|woff2)$/.test(file) && !html.includes(`href="${file}"`)) asked.files.add(file + url.search);
    });
    await page.goto(at + path, { waitUntil: "domcontentloaded" });
    const view = await page.evaluate((measured) => new Promise((done, failed) => {
      const app = document.getElementById("app"), view = document.getElementById("view"), start = performance.now();
      let still = 0, last = "";
      const look = () => {
        const now = window.chessCoachStarted && view.childElementCount ? app.innerHTML : "";
        still = now && now === last ? still + 1 : 0;
        last = now;
        if (still < 4 && performance.now() - start < 15000) return setTimeout(look, 60);
        if (!now) return failed(new Error("nothing was drawn"));
        document.getElementById("engine").outerHTML = `<span id="engine" class="engine" hidden></span>`;
        app.removeAttribute("style");
        view.className = measured ? "ready phone-first" : "ready";
        for (const today of view.querySelectorAll(".routine-say .walk-say, .streak-week")) today.style.visibility = "hidden";     // the hour, the day of the week
        done(app.outerHTML);
      };
      look();
    }), MEASURED.test(path)).catch((err) => { throw new Error(wrong[0] || err.message); });
    if (missing.length) throw new Error(`it asks for ${missing.join(" and ")}, which is not there`);
    return { view, asked: { modules: [...asked.modules], files: [...asked.files].sort((a, b) => b.endsWith(".woff2") - a.endsWith(".woff2")) } };
  } finally { await context.close(); }
}

const size = (files) => files.reduce((sum, file) => sum + readFileSync(out + file).length, 0);
console.log(`${out}: ${modules.size} modules (${Math.round(size(BUILD) / 1000)} KB with the style sheet), ${list.length} pages, label ${label}`);
