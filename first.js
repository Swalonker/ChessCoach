// What stands on the page before the app is there: the logo and, on a first visit, the form
// for a username with a small board that plays a famous game. index.html asks for this small
// file ahead of the app, which takes seconds to arrive on a phone. The app then takes the
// same card over, with what was typed in it (keepEarly in app.js).
import { PIECES, boardRow } from "./pieces.js?v=2026123131m";

const V = "2026123131m";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Chess.com or Lichess: both names stand there and a tap switches. Radio buttons work before the app is there,
// with the arrow keys and with a screen reader. siteBox (sites.js) reads and sets it.
export const siteSwitch = (name, site) => `<div class="site-switch" role="radiogroup" aria-label="Site">${[["chesscom", "Chess.com"], ["lichess", "Lichess"]].map(([value, label]) =>
  `<label><input type="radio" name="${name}" id="${name}-${value}" value="${value}"${site === value ? " checked" : ""}><span>${label}</span></label>`).join("")}</div>`;

// The site, the name, the button and the line that says how it goes.
export function loadForm({ site = "chesscom", username = "", games = 0, puzzles = 0 } = {}) {
  return `<div class="main-load">
      ${siteSwitch("main-site", site)}
      <input type="text" id="main-user" enterkeyhint="go" value="${esc(username)}" placeholder="Your username" aria-label="Username"
             autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="120">
      <button class="btn ${puzzles ? "secondary" : ""}" id="main-load">${games ? "Load my new games" : "Load my games"}</button>
    </div>
    <div id="main-progress" hidden><div class="bar tall"><i id="main-bar" style="width:3%"></i></div></div>
    <p class="muted" id="main-status" role="status">${games ? "" : "No password needed."}</p>
    <div id="main-busy" hidden>
      ${puzzles ? `<button class="btn quiet" id="main-wait-drop">Play a drop-in run while you wait ⤓</button>` : ""}
      <button class="btn secondary" id="main-stop">Stop</button>
    </div>
    ${games ? "" : `<button class="btn secondary" id="main-file">Use a PGN file</button>`}`;
}

// The words and the form come first, so that a phone shows them without scrolling;
// on a wide screen the board stands to their left.
export const firstCard = (form) => `<div class="card hero main-card"><div class="hero-text"><p class="eyebrow">Your games become puzzles</p>
    <h2>Load your games. Practise your mistakes.</h2>
    <ol class="flow">${["Load your games", "The engine analyses them", "Your mistakes become puzzles"].map((title, i) =>
      `<li><b>${i + 1}</b><span><strong>${title}</strong></span></li>`).join("")}</ol>${form}</div>
  <div id="demo" class="demo"></div></div>`;

// Famous games that opened 1.e4 c5, the opening this site is named after: the demo board
// plays the first moves of one, once, and the next one on the next visit.
export const FAMOUS = [
  { name: "Spassky – Fischer, Reykjavik 1972 (game 11)", uci: ["e2e4", "c7c5", "g1f3", "d7d6", "d2d4", "c5d4", "f3d4", "g8f6", "b1c3", "a7a6", "c1g5", "e7e6", "f2f4", "d8b6", "d1d2", "b6b2", "d4b3", "b2a3", "g5f6", "g7f6"], san: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6", "Bg5", "e6", "f4", "Qb6", "Qd2", "Qxb2", "Nb3", "Qa3", "Bxf6", "gxf6"] },
  { name: "Karpov – Kasparov, Moscow 1985 (game 16)", uci: ["e2e4", "c7c5", "g1f3", "e7e6", "d2d4", "c5d4", "f3d4", "b8c6", "d4b5", "d7d6", "c2c4", "g8f6", "b1c3", "a7a6", "b5a3", "d6d5", "c4d5", "e6d5", "e4d5", "c6b4"], san: ["e4", "c5", "Nf3", "e6", "d4", "cxd4", "Nxd4", "Nc6", "Nb5", "d6", "c4", "Nf6", "N1c3", "a6", "Na3", "d5", "cxd5", "exd5", "exd5", "Nb4"] },
  { name: "Deep Blue – Kasparov, Philadelphia 1996 (game 1)", uci: ["e2e4", "c7c5", "c2c3", "d7d5", "e4d5", "d8d5", "d2d4", "g8f6", "g1f3", "c8g4", "f1e2", "e7e6", "h2h3", "g4h5", "e1g1", "b8c6", "c1e3", "c5d4", "c3d4", "f8b4"], san: ["e4", "c5", "c3", "d5", "exd5", "Qxd5", "d4", "Nf6", "Nf3", "Bg4", "Be2", "e6", "h3", "Bh5", "O-O", "Nc6", "Be3", "cxd4", "cxd4", "Bb4"] },
  { name: "Caruana – Carlsen, London 2018 (game 8)", uci: ["e2e4", "c7c5", "g1f3", "b8c6", "d2d4", "c5d4", "f3d4", "g8f6", "b1c3", "e7e5", "d4b5", "d7d6", "c3d5", "f6d5", "e4d5", "c6b8", "c2c4", "a7a6", "b5c3", "f8e7"], san: ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "e5", "Ndb5", "d6", "Nd5", "Nxd5", "exd5", "Nb8", "c4", "a6", "Nc3", "Be7"] },
];
export function demoBoard(el, which = 0) {
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
  const place = (piece, sq) => {
    piece.style.left = `${"abcdefgh".indexOf(sq[0]) * 12.5}%`;
    piece.style.top = `${(8 - Number(sq[1])) * 12.5}%`;
  };
  const squares = Array.from({ length: 64 }, (_, i) =>
    `<i class="${(Math.floor(i / 8) + i) % 2 ? "dark" : "light"}"></i>`).join("");
  const { name, uci: line, san } = FAMOUS[which % FAMOUS.length];
  const pairs = san.filter((m, i) => i % 2 === 0).map((m, k) =>
    `<span class="pair"><span class="no">${k + 1}.</span> <span class="mv">${m}</span> <span class="mv">${san[2 * k + 1] || ""}</span></span>`).join(" ");
  el.innerHTML = `<p class="demo-game">${name}</p><div class="demo-board">${squares}<b class="demo-from"></b><b class="demo-to"></b></div>
    <p class="demo-moves" aria-hidden="true">${pairs}</p>`;
  const boardEl = el.querySelector(".demo-board"), moves = el.querySelectorAll(".mv");
  const hiFrom = el.querySelector(".demo-from"), hiTo = el.querySelector(".demo-to");
  const pieces = {};
  START.split("/").forEach((row, r) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { file += Number(ch); continue; }
      const sq = "abcdefgh"[file] + (8 - r);
      const piece = document.createElement("div");
      piece.className = "demo-piece";
      piece.innerHTML = PIECES[ch];
      piece.dataset.p = ch;
      place(piece, sq);
      boardEl.appendChild(piece);
      pieces[sq] = piece;
      file += 1;
    }
  });
  hiFrom.style.opacity = hiTo.style.opacity = 0;
  let step = 0;

  function next() {
    if (!el.isConnected) return;                 // the page changed: stop
    if (step >= line.length) return;             // played once: the position stays, no loop
    const uci = line[step], from = uci.slice(0, 2), to = uci.slice(2, 4);
    if (pieces[to]) {
      const taken = pieces[to];
      taken.classList.add("taken");
      setTimeout(() => taken.remove(), 400);
    }
    pieces[to] = pieces[from];
    delete pieces[from];
    place(pieces[to], to);
    // Castling: the rook moves too.
    const rook = { e1g1: ["h1", "f1"], e1c1: ["a1", "d1"], e8g8: ["h8", "f8"], e8c8: ["a8", "d8"] }[uci];
    if (rook && /^[Kk]$/.test(pieces[to].dataset.p || "") && pieces[rook[0]]) {
      pieces[rook[1]] = pieces[rook[0]];
      delete pieces[rook[0]];
      place(pieces[rook[1]], rook[1]);
    }
    place(hiFrom, from); place(hiTo, to);
    hiFrom.style.opacity = hiTo.style.opacity = 1;
    moves.forEach((m, i) => { m.classList.toggle("on", i === step); m.classList.toggle("done", i < step); });
    step += 1;
    setTimeout(next, 1400);
  }

  setTimeout(next, 900);
}

// ------------------------------------------------------- before the app is there
// card: the card standing on the page. go: its button was pressed. tap: a tab or a button of
// the header was pressed. The app does both as soon as it is there (app.js). page: the whole page
// came with its address (tools/build_site.mjs) and stays until the app draws it.
// free: nobody is in the middle of something there.
// form: opens the form for an account (wall.js); asked: which form was asked for before the app was there.
export const early = { card: null, go: false, tap: null, page: false, over() {}, free() {}, form: null, asked: "" };

// The logo: a close-up of the middle of the board (c3 to f6), where 1.e4 c5 is played once when the site opens.
(function logo() {
  const el = document.querySelector(".brand-logo");
  if (!el || el.firstElementChild) return;
  const start = "rnbqkbnrpppppppp" + " ".repeat(32) + "PPPPPPPPRNBQKBNR";
  let html = "";
  for (let i = 0; i < 64; i++) {
    const row = Math.floor(i / 8), col = i % 8, ch = start[i].trim();
    const sq = "abcdefgh"[col] + (8 - row);
    const mover = sq === "e2" ? " e-pawn" : sq === "c7" ? " c-pawn" : "";
    const mark = sq === "e2" || sq === "e4" ? " e-sq" : sq === "c7" || sq === "c5" ? " c-sq" : "";
    html += `<i class="${(row + col) % 2 ? "d" : "l"}${mark}">${ch ? `<b class="pc${mover}">${PIECES[ch]}</b>` : ""}</i>`;
  }
  el.innerHTML = `<div class="logo-grid">${html}</div>`;
})();

// Opened on a course or a book: its moves and words are on the way while the app itself still loads,
// and so is the typeface that a book's pages are laid out with.
const opened = window.e4c5Routes && /^\/(?:(courses|books)(?:\/([a-z0-9-]+))?|endgames(?:\/courses)?)\/?$/.exec(location.pathname);
if (opened && !document.querySelector("#view > *")) {
  for (const file of !opened[2] ? ["index"] : /^(book|tactics|endgame)-/.test(opened[2]) ? [opened[2]] : [opened[2], `quiz/${opened[2]}`]) {
    const link = document.createElement("link");
    Object.assign(link, { rel: "preload", as: "fetch", crossOrigin: "anonymous", href: new URL(`./courses/${file}.json?v=${V}`, import.meta.url).href });
    document.head.append(link);
  }
  import("./coursesview.js?v=2026123131m").catch(() => {});
  if (opened[1] === "books" && opened[2]) for (const style of ["", "bold "]) document.fonts.load(`${style}16px "Libre Caslon Text"`).catch(() => {});
}

function rememberTaps() {
  const tapped = (event) => { early.tap = event.target.closest("#nav button, .top button") || early.tap; };
  document.addEventListener("click", tapped);
  early.over = () => document.removeEventListener("click", tapped);
}

// A page that came with its address: the app draws the same page again, now with everything connected.
// What was unfolded or filled in stays so, the page stays where it was scrolled to, and a button that
// was pressed in the meantime is pressed then. Nobody is interrupted: with a finger on the page or the
// keyboard open, the app waits until they are done.
const page = document.getElementById("view");
if (page.firstElementChild || window.e4c5Drawing) {          // e4c5Drawing: the tool that makes these pages is looking
  early.page = true;
  rememberTaps();
  const all = (what, nodes = [page]) => nodes.flatMap((node) => (node.querySelectorAll ? [...(node.matches(what) ? [node] : []), ...node.querySelectorAll(what)] : []));
  // The same button on the other page: the one with its id, or with its words in the same place.
  const twins = (button, nodes) => all("button, input, select", nodes).filter((other) => (other.id || other.textContent) === (button.id || button.textContent));
  const again = (button, nth, act, tries = 25) => {          // some pages draw a part of themselves a moment later
    const twin = twins(button)[nth];
    if (twin) act(twin);
    else if (tries) setTimeout(again, 40, button, nth, act, tries - 1);
  };
  const on = (kind, run) => page.addEventListener(kind, (event) => { if (early.page) run(event); });
  const field = () => all("input, select").find((one) => one === document.activeElement);

  let y = window.scrollY, pressed = null, place = 0, entered = false, held = false, goOn = null;
  const done = () => { if (goOn) goOn(); };
  const press = (button) => {
    for (const other of all(".pressed")) other.classList.remove("pressed");
    button.classList.add("pressed");
    pressed = button;
    place = twins(button).indexOf(button);
    done();
  };
  early.free = () => new Promise((resolve) => { if (early.page && !pressed && (held || field())) goOn = resolve; else resolve(); });
  on("click", (event) => { const button = event.target.closest("button"); if (button) press(button); });
  on("submit", (event) => event.preventDefault());
  on("change", done);
  on("keydown", (event) => {
    if (event.key !== "Enter" || !event.target.matches("input")) return;
    event.preventDefault();
    entered = true;
    press(event.target);
  });
  on("pointerdown", () => { held = true; });
  for (const kind of ["pointerup", "pointercancel"]) window.addEventListener(kind, (event) => { held = false; if (event.target !== field()) setTimeout(done, 80); });
  on("focusout", () => setTimeout(() => { if (!held && !field()) done(); }, 80));

  const scrolled = () => { y = window.scrollY; };
  window.addEventListener("scroll", scrolled, { passive: true });
  new MutationObserver((changes, watcher) => {
    watcher.disconnect();
    window.removeEventListener("scroll", scrolled);
    page.className = "";
    early.page = false;
    const before = changes.flatMap((change) => [...change.removedNodes]), folds = all("details", before), now = all("details");
    if (folds.length === now.length) folds.forEach((fold, i) => { if (now[i].open !== fold.open) now[i].open = fold.open; });
    window.scrollTo(0, y);
    // The same page a second time: it does not fade in again.
    if (page.getAnimations) for (const move of page.getAnimations({ subtree: true })) if (move.effect.getComputedTiming().endTime !== Infinity) move.finish();
    for (const old of all("input, select", before)) {
      const radio = old.type === "radio";
      if (radio ? !old.checked || old.defaultChecked
        : old.value === (old.options ? ([...old.options].find((option) => option.defaultSelected) || old.options[0]).value : old.defaultValue)) continue;
      again(old, 0, (twin) => {
        if (radio) twin.checked = true;
        else twin.value = old.value;
        for (const kind of ["input", "change"]) twin.dispatchEvent(new Event(kind, { bubbles: true }));
      });
    }
    if (pressed) setTimeout(again, 0, pressed, place, (button) => {
      if (!entered) button.click();
      else if (button.form) button.form.querySelector("[type=submit]").click();
      else button.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
  }).observe(page, { childList: true });
}

// What this browser remembers under a name of ours.
const kept = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } };

// The account's button, as the app draws it (mountAccountButton): with the name of a login that is remembered.
function accountButton() {
  const name = kept("e4c5.auth") ? (kept("e4c5.sync") || {}).username || "Account" : "";
  let button = document.getElementById("account-button");
  if (button && !name) return;               // "Log in" stands there
  if (!button) {
    button = document.createElement("button");
    button.id = "account-button";
    button.className = "options-button account-button";
    document.getElementById("options-button").before(button);
  }
  button.innerHTML = `<span class="acct-dot${name ? " on" : ""}" aria-hidden="true"></span><span class="acct-name">${esc(name || "Log in")}</span>`;
}

const atHome = window.e4c5Routes && location.pathname === "/" && !/[#&?](access_token|code|error_description|token_hash)=/.test(location.hash + location.search);

// The home page, in a browser that has never been here (nothing is saved under our name).
function newcomer() {
  try { return !Object.keys(localStorage).some((key) => key.startsWith("chess-coach.")); } catch (err) { return false; }
}

if (atHome && newcomer()) {
  const view = document.getElementById("view");
  document.getElementById("app").dataset.view = "home";
  view.innerHTML = firstCard(loadForm());
  early.card = view.firstElementChild;
  demoBoard(document.getElementById("demo"));

  // The tabs and "Log in" stand there from the start too, so that nothing moves later on.
  document.getElementById("nav").hidden = false;
  accountButton();
  rememberTaps();

  const button = document.getElementById("main-load"), user = document.getElementById("main-user");
  button.onclick = () => {
    early.go = Boolean(user.value.trim());
    button.disabled = early.go;
    document.getElementById("main-status").textContent = early.go ? "One moment…" : "Type your username first.";
    if (!early.go) user.focus();
  };
  user.onkeydown = (event) => { if (event.key === "Enter") button.click(); };
} else if (atHome) {
  // Someone who was here before: their home page comes with its tabs. The greeting of a new day has none.
  accountButton();
  page.innerHTML = '<div class="card" data-waiting><p class="muted">Loading your archive…</p></div>';
  const now = new Date(), today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  if (kept("chess-coach.daily") === today) {
    document.getElementById("app").dataset.view = "home";
    document.getElementById("nav").hidden = false;
    rememberTaps();
  }
} else if (early.page) accountButton();

// ------------------------------------------------------- the welcome
// Once per browser, for someone without an account: what this site is, and the way to an account.
(function welcome() {
  const SEEN = "e4c5.welcome", inside = window.claude && typeof window.claude.use === "function";
  if (!window.e4c5Routes || window.e4c5Drawing || window.e4c5NoWall || inside || location.pathname === "/account") return;
  if (/[#&?](access_token|code|token_hash|error_code|error_description)=/.test(location.hash + location.search)) return;       // a link from an email
  try { if (localStorage.getItem("e4c5.auth") || localStorage.getItem(SEEN)) return; } catch (err) { return; }                  // it would come back every time
  const box = document.createElement("dialog"), blue = "#5b9ae0", orange = "#e9963e";
  box.className = "card window welcome";
  box.setAttribute("aria-labelledby", "welcome-title");
  box.innerHTML = `<h2 id="welcome-title" tabindex="-1" autofocus>Welcome to e4c5</h2>
    <div class="welcome-row">${boardRow([
      { fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", side: "w", marks: [{ uci: "h5f7", color: blue }], word: "Your own mistakes as puzzles" },
      { fen: "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", side: "w", marks: [{ uci: "e2e4", color: blue }, { uci: "c7c5", color: orange }], word: "Openings, endgames and whole books" },
    ])}<figure><img src="art/champ-jose-capablanca.webp?v=${V}" width="328" height="322" alt=""><figcaption>A coach at your level</figcaption></figure></div>
    <p class="early-free">Free for early members</p>
    <button class="btn" data-form="create">Create a free account</button>
    <button class="btn secondary" data-form="">Try it first</button>
    <p class="welcome-foot"><button class="link" data-form="login">Log in</button><a class="link" href="about.html">About e4c5</a></p>`;
  box.onclick = (event) => {
    const button = event.target.closest("[data-form]"), form = button ? button.dataset.form : "";
    if (event.target !== box && !button) return;
    if (form && early.form) early.form(form);
    else early.asked = form;
    box.close();
  };
  box.onclose = () => { try { localStorage.setItem(SEEN, String(Date.now())); } catch (err) { /* asked again next time */ } box.remove(); };
  document.body.append(box);
  box.showModal();
})();
