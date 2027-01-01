// Tries the site before it goes live, the way visitors use it, and stops the publishing when something is wrong:
//
//   node tools/check_site.mjs [folder] [words]        (default: _site, everything)
//
// - every address (tools/pages.mjs) on a phone and on a computer: it opens, under its own title, without an
//   error, nothing stands out at the side, and the app draws the page that came with the address;
// - a lesson, a puzzle, a book, a game against the coach, the analysis board with its engine, the menus and
//   Back, a tab that is open while an update goes live, a second visit and one without a connection.
//
// `words` checks only what has them in its name: node tools/check_site.mjs _site /books
// Something that fails is tried once more, on its own; only what fails twice counts.
import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Chess } from "../chess.js";
import { openBrowser } from "./browser.mjs";
import { pages } from "./pages.mjs";
import { serve } from "./serve.mjs";

const folder = resolve(process.argv[2] || fileURLToPath(new URL("../_site", import.meta.url))), words = process.argv[3] || "";
const PHONE = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }, COMPUTER = { viewport: { width: 1440, height: 900 } };
const NEEDS_NET = /^\/media$/;            // shows what is live elsewhere
const DIFFERS = ".quiz-opts, .routine-say .walk-say, .streak-week, #arrows, #op-tree, #op-name";        // by chance, by the hour, by the day, drawn after a measurement, or filled when the book of openings is in
const site = await serve(folder), browser = await openBrowser({ alone: true }), at = `http://localhost:${site.address().port}`;
const same = [];                          // addresses where the app drew something else than the page that came

// ------------------------------------------------------------ what is tried
const tries = [];                         // { name, run }
// Lessons, puzzles and games ask for an account (wall.js): only `asks` sees the welcome and that question.
const visit = (name, screen, use, asks = false) => tries.push({ name, async run() {
  const context = await browser.newContext(screen), page = await context.newPage(), wrong = [];
  page.setDefaultTimeout(15000);
  if (!asks) await context.addInitScript(() => { window.e4c5NoWall = true; });
  page.on("pageerror", (err) => wrong.push(err.message));
  page.on("console", (m) => { if (m.type() === "error" && !/net::|Failed to load resource|ERR_/.test(m.text())) wrong.push(m.text()); });
  try { await use(page, context); } catch (err) { wrong.push(err.message.split("\n")[0]); } finally { await context.close(); }
  if (wrong.length) throw new Error([...new Set(wrong)].slice(0, 3).join("; "));
} });
const must = (ok, what) => { if (!ok) throw new Error(what); };
const open = async (page, path) => { const res = await page.goto(at + path); await page.waitForFunction(() => window.chessCoachStarted); return res; };
const tap = async (page, ...squares) => { for (const sq of squares) await page.locator(`#board [data-sq="${sq}"]`).click(); };

for (const { path, title } of [...pages(), { path: "/no-such-page", title: null }]) for (const [kind, screen] of [["phone", PHONE], ["computer", COMPUTER]]) {
  visit(`${path} on a ${kind}`, { ...screen, serviceWorkers: "block" }, async (page) => {
    await page.addInitScript((differs) => {
      window.plain = () => {
        const copy = document.getElementById("view").cloneNode(true);
        for (const e of copy.querySelectorAll(differs)) e.remove();
        for (const e of [copy, ...copy.querySelectorAll("*")]) { e.removeAttribute("style"); if (!e.className || e.id === "view") e.removeAttribute("class"); }
        return copy.innerHTML.replace(/\bm[0-9a-z]{1,6}head/g, "head");      // arrowheads: numbered by chance (miniBoard)
      };
      document.addEventListener("readystatechange", () => { if (document.readyState === "interactive") window.came = document.querySelector("#view > *") ? window.plain() : ""; });
    }, DIFFERS);
    const res = await open(page, path);
    must(res.status() === (title ? 200 : 404), `status ${res.status()}`);
    await page.waitForFunction(() => {          // drawn, and standing still
      const now = document.querySelector("#view > *") && document.getElementById("view").innerHTML, still = now === window.last;
      window.last = now;
      return now && still && !/^Loading/.test(document.getElementById("view").innerText);
    }, null, { polling: 150 });
    const got = await page.evaluate(() => ({ title: document.title, side: document.documentElement.scrollWidth - document.documentElement.clientWidth, text: document.getElementById("view").innerText, came: window.came, now: window.plain() }));
    must(!title || got.title === title, `title "${got.title}" instead of "${title}"`);
    must(got.side <= 0, `${got.side}px wider than the screen`);
    must(NEEDS_NET.test(path) || !/(did not|could not|couldn't) (be )?load/i.test(got.text), `says: ${got.text.slice(0, 80)}`);
    if (kind === "phone" && title && path !== "/" && !NEEDS_NET.test(path) && got.came !== got.now) same.push(path);
  });
}

visit("a lesson", PHONE, async (page) => {
  await open(page, "/courses/rep-london");
  await page.locator("#view .btn:visible").first().click();
  await page.locator(".course-board #board [data-sq]").first().waitFor();
  const line = () => page.locator("#so-far").innerText(), next = page.locator(".dock .btn:visible").last(), before = await line();
  await next.click();
  await page.waitForFunction((was) => document.getElementById("so-far").innerText !== was, before);
});
visit("who is winning", PHONE, async (page) => {
  await open(page, "/winning");
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(400);          // two fast taps count as one (app.js)
    await page.locator("[data-win-pick]").nth(i % 3).click();
    must((await page.locator("#win-say p").innerText()).length > 20, "no reason after an answer");
    await page.waitForTimeout(400);
    await page.locator('[data-win="next"]').click();
  }
  must(/of 10 right/.test(await page.locator(".win-end h2").innerText()), "no result after ten positions");
});
visit("woodpecker", PHONE, async (page) => {
  await open(page, "/woodpecker");
  await page.locator('[data-wdp-size="100"]').click();
  await page.waitForTimeout(450);            // two fast taps count as one (app.js)
  await page.locator('[data-wdp="build"]').click();
  await page.locator('[data-wdp="pass"]').click({ timeout: 30000 });
  must((await page.locator("#win-say p").innerText()).length > 15, "no answer after a missed puzzle");
  await page.locator('[data-wdp="again"]').click();
  await page.locator('[data-wdp="hint"]:enabled').waitFor();
  await page.waitForTimeout(450);
  await page.locator('[data-wdp="pass"]').click();
  await page.waitForTimeout(450);            // Next stands where "I don't see it" was
  await page.locator('[data-wdp="next"]').click();
  await page.waitForFunction(() => /2 of 15 today/.test(document.getElementById("wdp-page").innerText));
  must(/Rated \d+/.test(await page.locator("#wdp-page .win-line").innerText()), "no rating on a puzzle");
  await page.waitForTimeout(450);
  await page.locator('[data-wdp="hint"]').click();
  must(await page.locator("#arrows circle").count() === 1, "a hint does not ring the piece to move");
  await page.locator('[data-wdp="back"]').click();
  await page.waitForFunction(() => /2 of 15 today/.test(document.getElementById("wdp-page").innerText));
});
visit("home slides to the study session and the woodpecker", PHONE, async (page) => {
  await page.goto(at + "/about.html");       // a page without the app, to put a game in
  await page.evaluate(async () => {            // the slide is for a home page with games
    const db = indexedDB.open("chess-coach", 1);
    db.onupgradeneeded = () => { db.result.createObjectStore("games", { keyPath: "id" }); db.result.createObjectStore("meta"); };
    await new Promise((done) => { db.onsuccess = done; });
    const tx = db.result.transaction("games", "readwrite");
    tx.objectStore("games").put({ id: "g1", key: "g1", date: "2026-12-10", when: Date.parse("2026-12-10"), opponent: "foe", colour: "White", result: "Loss", opening: "Italian Game", time_control: "300+0", kinds: 3, mistakes: [],
      pgn: '[Site "https://lichess.org/abcdefgh"]\n[Date "2026.12.10"]\n[White "me"]\n[Black "foe"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. d3 Qxg5 0-1' });
    await new Promise((done) => { tx.oncomplete = done; });
  });
  await open(page, "/");
  await page.waitForFunction(() => document.querySelectorAll(".hw-row").length === 7);
  await page.waitForFunction(() => document.querySelectorAll(".hs-step").length >= 6);
  await page.locator(".hs-arrow.on").click();
  await page.waitForFunction(() => /Woodpecker/.test(document.querySelector(".hs-arrow.on").getAttribute("aria-label")));
  await page.waitForTimeout(450);
  await page.locator(".hs-arrow.on").click();
  await page.waitForFunction(() => document.querySelector(".hs-arrow.on").hidden && !document.querySelector(".hs-arrow.back").hidden);
  must(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "the home page stands out at the side");
  await page.waitForTimeout(450);
  await page.locator("[data-hw]").click();
  await page.waitForFunction(() => document.getElementById("wdp-page"));
});
visit("opening drill", PHONE, async (page) => {
  await open(page, "/drill");
  await page.locator("#drl-page #board [data-sq]").first().waitFor();
  must(/Italian/.test(await page.locator("#drl-name").innerText()), "the drill does not start with the Italian");
  await page.waitForTimeout(700);
  await tap(page, "d2", "d4");               // not the line's move: it goes back
  await page.waitForTimeout(400);
  must(await page.locator('#board [data-sq="d2"] .piece').count() === 1, "a wrong move stayed on the board");
  await tap(page, "e2", "e4");
  await page.waitForFunction(() => document.querySelector('#board [data-sq="e5"] .piece'));
  must((await page.locator("#drl-say p").innerText()).length > 20, "no reason after the right move");
});
visit("a puzzle", PHONE, async (page) => {
  let pack = [];
  page.on("response", async (res) => { if (/\/puzzles\/fork-\d\d\.json/.test(res.url())) pack = await res.json(); });
  await open(page, "/puzzles/fork");
  const [, rated, played] = await page.waitForFunction(() => /rated (\d+)[^]*played (\S+)\./.exec(document.getElementById("view").innerText)).then((found) => found.jsonValue());
  const [mine] = pack.map((line) => line.split("|")).filter((puzzle) => puzzle[3] === rated).map(([, fen, line]) => {
    const [first, answer] = line.split(" ");
    return new Chess(fen).move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] }).san === played && answer;
  }).filter(Boolean);
  must(mine, `the puzzle rated ${rated} after ${played} is not in its file`);
  await tap(page, mine.slice(0, 2), mine.slice(2, 4));
  await page.waitForFunction(() => /\bRight\b/.test(document.getElementById("note").innerText) || document.querySelector(".verdict.success"));
});
visit("a book", PHONE, async (page) => {
  await open(page, "/books/book-capablanca");
  await page.locator("#view .btn:visible").first().click();
  await page.locator(".book-page, .book-desk, .reader, #board").first().waitFor();
});
visit("a game against the coach", PHONE, async (page) => {
  await open(page, "/coach");
  await page.locator("#view button:visible", { hasText: "Play" }).first().click();
  const says = (words) => page.waitForFunction((words) => ((document.getElementById("note") || {}).innerText || "").includes(words), words, { timeout: 30000 });
  await says("Your move");
  await tap(page, "e2", "e4");
  await says("Capablanca played");
  await says("Your move");
  await page.locator("#coach-hint").click();
  await page.waitForFunction(() => document.querySelectorAll("#aids .aid-pieces circle").length >= 2, null, { timeout: 30000 });
  must(/best moves? (are|is)|Only one move/.test(await page.locator("#note").innerText()), "the hint does not say what the circles are");
});
visit("the analysis board", COMPUTER, async (page) => {
  await open(page, "/analysis");
  await page.waitForFunction(() => /[+-]\d+\.\d/.test(document.getElementById("view").innerText), null, { timeout: 40000 });
});
visit("the menus and Back", PHONE, async (page) => {
  await open(page, "/");
  const go = async (tab, view, path) => { await page.locator(tab).click(); await page.locator(`#nav [data-view="${view}"]`).click(); await page.waitForURL(at + path); await page.waitForFunction((v) => document.getElementById("app").dataset.view === v && document.querySelector("#view > *"), view === "board" ? "puzzle" : view); };
  await go("#learn-tab", "openings", "/openings");
  await go("#learn-tab", "books", "/books");
  await go("#train-tab", "puzzles", "/puzzles");
  await page.goBack();
  await page.waitForFunction(() => location.pathname === "/books" && document.getElementById("app").dataset.view === "books");
});
visit("an open tab when an update goes live", { ...PHONE, serviceWorkers: "block" }, async (page) => {
  await page.addInitScript(() => { const now = Date.now; let later = 0; Date.now = () => now() + later; window.passed = (ms) => { later += ms; }; });
  // The update: the home page asks for another app file from now on.
  let live = false;
  await page.route((url) => url.pathname === "/", async (route) => {
    if (!live) return route.fallback();
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replaceAll("build/app-", "build/app-new-") });
  });
  await open(page, "/courses/rep-london");
  await page.locator("#view .btn:visible").first().click();
  await page.locator(".course-board #board [data-sq]").first().waitFor();
  live = true;
  await page.evaluate(() => { window.before = true; window.passed(10 * 60000); });
  await Promise.all([page.waitForResponse(`${at}/`), page.locator("#home-button").click()]);
  await page.waitForFunction(() => document.getElementById("app").dataset.view === "home");
  must(await page.evaluate(() => window.before), "the update came in the middle of a lesson");
  await page.locator("#learn-tab").click();
  await page.locator('#nav [data-view="openings"]').click();
  await page.waitForFunction(() => !window.before && window.chessCoachStarted && document.getElementById("app").dataset.view === "openings");
});
visit("the way onto the home screen", { ...PHONE, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1" }, async (page) => {
  await open(page, "/");
  await page.locator("#options-button").click();
  await page.locator('.set-menu [data-section="about"]').click();
  await page.locator("#set-install").click();
  await page.locator(".install-steps", { hasText: "Add to Home Screen" }).waitFor();
  await page.waitForTimeout(450);          // "Got it" can stand where the option stood: a tap within 400 ms there counts as a double tap (app.js)
  await page.locator(".install-steps .btn").click();
  // The dialog's close event comes a moment after the tap, and only then is it removed.
  await page.locator(".install-steps").waitFor({ state: "detached", timeout: 3000 }).catch(() => {});
  must(!(await page.locator(".install-steps").count()), "the steps do not close");
  const app = await page.evaluate(async () => {
    const manifest = await (await fetch(document.querySelector("link[rel=manifest]").href)).json();
    const files = [...manifest.icons, ...manifest.screenshots].map((i) => i.src);
    return Promise.all(files.map(async (src) => [src, (await fetch(src)).ok]));
  });
  for (const [src, there] of app) must(there, `the manifest names ${src}, which is not there`);
});
visit("the welcome and the question for an account", PHONE, async (page) => {
  await open(page, "/courses/rep-london");
  await page.locator(".welcome [data-form='']").click();
  const start = page.locator("#view [data-learn]").first(), wall = page.locator("dialog.wall");
  // The first lesson is free; the next one asks.
  await start.click();
  await page.locator(".course-board #board").waitFor();
  await page.waitForTimeout(300);
  must(!(await wall.count()), "the first lesson asks for an account");
  await page.evaluate(() => localStorage.setItem("e4c5.tried", JSON.stringify({ lesson: ["another one"], page: Array.from({ length: 9 }, (_, i) => String(i)) })));
  await open(page, "/courses/rep-london");
  await start.click();
  await wall.locator("#acct-username").waitFor();
  await wall.locator("#wall-back").click();
  await start.waitFor();
  must(!(await wall.count()) && new URL(page.url()).pathname === "/courses/rep-london", "Back does not lead to the course");
  await open(page, "/");
  await page.waitForTimeout(300);
  must(!(await page.locator(".welcome").count()), "the welcome comes twice");
  await open(page, "/books/book-capablanca");
  const turn = page.locator('.book-page.on [data-flip="1"]');
  await turn.click();
  must(!(await wall.count()), "the last free page asks for an account");
  await turn.click();
  await wall.locator("#acct-email").waitFor();
  // Someone with an account on this device goes on, also when the account does not answer.
  await page.evaluate(() => localStorage.setItem("e4c5.auth", "{}"));
  await wall.locator("#wall-back").click();
  await turn.click();
  await page.waitForTimeout(300);
  must(!(await wall.count()), "someone with an account is asked for one");
}, true);
visit("the tour", PHONE, async (page) => {
  await open(page, "/settings/about");
  await page.locator("#set-tour").click();
  const seen = [];
  for (let i = 0; i < 8; i++) {
    if (i) { await page.waitForTimeout(450); await page.locator('[data-tour="next"]').click(); }
    await page.waitForTimeout(450);
    const now = await page.evaluate(() => ({ path: location.pathname, ring: !document.querySelector(".tour-ring").hidden,
      free: document.querySelector(".tour-ring").getBoundingClientRect().bottom <= document.querySelector(".tour-card").getBoundingClientRect().top }));
    must(now.ring && now.free, `step ${i + 1} covers what it is about, or has no ring`);
    seen.push(now.path);
  }
  must(seen.join(" ") === "/ /openings /puzzles /road /scout /profile /media /", `went to ${seen.join(" ")}`);
  await page.locator('[data-start="road"]').click();
  await page.waitForFunction(() => location.pathname === "/road" && !document.querySelector("dialog"));
});
visit("a second visit, and one without a connection", PHONE, async (page, context) => {
  await open(page, "/courses/rep-london");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(async () => (await (await caches.open("e4c5-pages")).match("/")) && navigator.serviceWorker.controller);
  await open(page, "/courses/rep-london");
  await page.waitForTimeout(500);
  await context.setOffline(true);
  for (const path of ["/", "/courses/rep-london", "/analysis"]) {
    await open(page, path);
    must(await page.evaluate(() => document.querySelector("#view > *") && !/could not|did not/.test(document.getElementById("view").innerText)), `${path} does not open without a connection`);
  }
});

// ------------------------------------------------------------ trying it
const list = tries.filter((t) => t.name.includes(words)), start = Date.now(), again = [], failed = [];
let next = 0;
await Promise.all(Array.from({ length: 2 * availableParallelism() }, async () => { while (next < list.length) { const t = list[next++]; try { await t.run(); } catch (err) { again.push(t); } } }));
for (const t of again) try { await t.run(); } catch (err) { failed.push(`${t.name}: ${err.message}`); }
await browser.close();
site.close();

console.log(`${list.length} things tried in ${Math.round((Date.now() - start) / 1000)} s${again.length ? `, ${again.length} of them twice` : ""}, ${failed.length} wrong`);
const changed = [...new Set(same)].sort();
if (changed.length) console.log(`The app draws something else than the page that came with the address (it works, but a visitor sees it change): ${changed.join(", ")}`);
for (const line of failed) console.log(process.env.GITHUB_ACTIONS ? `::error::${line}` : `!! ${line}`);
process.exit(failed.length ? 1 : 0);
