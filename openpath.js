// Openings (Learn menu): one way to learn an opening, from picking it on a board
// to the lines that turn up in your own games (Sebastian, 2026-12-23: "a whole
// system where you can learn openings ... an analysis board at the beginning. You
// can choose which opening you want to learn"). An opening opens on its lines, under a
// menu without numbers (Sebastian, 2026-12-25: "if you click on the Ruy Lopez, then it should
// go to that one already", "just make them options you go to"):
//
//   Ideas            the main line with the coach's why, where your pieces go
//                    (your setup, and where masters put each piece), the pawn
//                    structures, the plan of every chapter as a picture, and
//                    the other side's mistakes
//   Courses          every line and variation, chapter by chapter, as on the course's page
//   Drill            the Opening drill (opendrill.js) on this opening's variations
//   Master games     three classic games in the opening: watch one, or guess the moves
//   Your games       where each of your games left the book, and the book's move there;
//                    under them your lines: the ones that turned up in your games
//   Play             a game against a bot that answers with the book's moves
//
// The moves, notes and plans are the opening courses' (courses/<id>.json): an
// opening here is a course, or the part of one whose lines start with `key`.
// Learning a line runs the course's own lesson, so what you learn counts there
// too. The master games and the squares counted in them are in
// courses/masters.json (tools/build_masters.mjs). The page's shell is learnpath.js.

import * as core from "./core.js?v=20261232u";
import { Chess } from "./chess.js?v=20261232u";
import { loadIndex, loadCourse, courseTile, status, known, shortWait, START } from "./courses.js?v=20261232u";
import { PIECES, miniArrow, british } from "./pieces.js?v=20261232u";
import * as path from "./learnpath.js?v=20261232u";
import { OPENINGS } from "./openingsdata.js?v=20261232u";
import { loadBook, namedAt, bookMoves, treeHtml } from "./movetree.js?v=20261232u";

const V = "20261232u";
const AREA = "openings";
const PLIES = 40;        // how far into a game the book is followed, and how long the bot keeps to it
// The book's move (and your ideas), the other side's move, your move off the book, a square that matters.
const BOOK = "#4a8fd6", THEIR = "#e8913a", SLIP = "#d1524b", SPOT = "#e0b93a", STOPPED = "#a89c8a";
const PIECE_NAMES = { N: "Knights", B: "Bishops", R: "Rooks", Q: "Queen", K: "King" };
const PIECE_SIGNS = { N: "♞", B: "♝", R: "♜", Q: "♛", K: "♚" };

const STEPS = [["ideas", "Ideas"], ["lines", "Courses"], ["drill", "Drill"], ["masters", "Master games"], ["games", "Your games"], ["play", "Play"]];
// What the first moves are called, where no opening of the page has started yet.
const FIRST_NAMES = { "e4": "King's Pawn", "d4": "Queen's Pawn", "c4": "English Opening", "Nf3": "Réti Opening", "e4 e5": "Open Game", "e4 e5 Nf3": "King's Knight Opening",
  "e4 e5 Nf3 Nc6": "King's Knight Opening", "e4 c5": "Sicilian Defence", "e4 e6": "French Defence", "e4 c6": "Caro-Kann", "e4 d5": "Scandinavian",
  "d4 d5": "Queen's Pawn Game", "d4 Nf6": "Indian Defence", "d4 Nf6 c4": "Indian Defence", "d4 Nf6 c4 e6": "Indian Defence" };

let app = null;        // what app.js hands in (openingDeps there)
let masters = null;    // Promise of courses/masters.json
const built = new Map();   // opening id -> Promise of its book (see book())
let pick = null;       // the pick board: { moves: [{uci, san, fen}], flipped }
let named = null;      // the book of named positions (movetree.js) once it is in: the fork of the pick board's tree
let treeWide = "";     // the position whose "+N more" is open
const FOLD_KEY = "chess-coach.open-tree-folded";
let treeFolded = false;
try { treeFolded = localStorage.getItem(FOLD_KEY) === "1"; } catch (err) { /* open then */ }
let cur = null;        // the open opening: { o, bk, at, data (its masters.json entry), games }
let seq = 0;           // which screen is showing, so a slow load does not draw over the next one

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const rich = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const squares = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);
const spot = (fen) => fen.split(" ").slice(0, 3).join(" ");     // a position, however it was reached
const byId = (id) => OPENINGS.find((o) => o.id === id) || null;
const moveNo = (ply, san) => `${Math.floor(ply / 2) + 1}${ply % 2 ? "..." : "."}${san}`;
const sideName = (s) => (s === "w" ? "White" : "Black");
const the = (o) => (/^\d/.test(o.name) ? o.name : `the ${o.name}`);
const step = (board, uci) => board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
// A move as a game writes it; chess.js reads the unusual ways to write one.
const say = (board, san) => {
  try { return board.move(san); } catch (err) {
    const m = new Chess(board.fen()).move(san);
    return board.move({ from: m.from, to: m.to, promotion: m.promotion });
  }
};
const top = () => window.scrollTo(0, 0);

// A small still board with arrows ([[uci, color]]) and ringed squares ([[square, color]]) on it.
function pic(fen, side, last, arrows = [], rings = []) {
  const flipped = side === "b";
  const ring = ([sq, color]) => {
    const f = "abcdefgh".indexOf(sq[0]), r = Number(sq[1]);
    return `<circle cx="${(flipped ? 7 - f : f) + 0.5}" cy="${(flipped ? r - 1 : 8 - r) + 0.5}" r="0.4" fill="none" stroke="${color}" stroke-width="0.11" opacity="0.95"/>`;
  };
  const over = arrows.map(([uci, color]) => miniArrow(uci, color, flipped)).join("") + rings.map(ring).join("");
  return app.stillBoard(fen, side, last || []) + (over ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${over}</svg>` : "");
}

function loadMasters() {
  if (!masters) masters = fetch(new URL(`./courses/masters.json?v=${V}`, import.meta.url))
    .then((res) => { if (!res.ok) throw new Error(`masters: ${res.status}`); return res.json(); })
    .catch(() => { masters = null; return {}; });
  return masters;
}

// The moves of `sans` from the first position: [{uci, san, fen}].
function played(sans) {
  const board = core.quickBoard(), out = [];
  for (const san of sans.split(" ").filter(Boolean)) {
    const m = say(board, san);
    out.push({ uci: m.from + m.to + (m.promotion || ""), san: m.san, fen: board.fen() });
  }
  return out;
}
const ways = new Map();
const waysOf = (o) => { if (!ways.has(o.id)) ways.set(o.id, o.line.map(played)); return ways.get(o.id); };
// An opening's picture: the position after its moves, the last of them an arrow.
function cover(o) {
  const w = waysOf(o)[0], m = w[w.length - 1];
  const mine = (w.length % 2 === 1) === (o.side === "w");
  return pic(m.fen, o.side, squares(m.uci), [[m.uci, mine ? BOOK : THEIR]]);
}
const written = (list) => list.map((m, i) => (i % 2 ? m.san : `${i / 2 + 1}.${m.san}`)).join(" ");

// ------------------------------------------------------------ an opening's book
const FENS = new WeakMap();
// The positions of a course line: fens[i] is the one before its move i.
function fensOf(line) {
  if (!FENS.has(line)) {
    const board = core.quickBoard(), fens = [board.fen()];
    for (const m of line.moves) { step(board, m.uci); fens.push(board.fen()); }
    FENS.set(line, fens);
  }
  return FENS.get(line);
}
const ucisOf = (line) => line.moves.map((m) => m.uci).join(" ");

// { o, course, lines, pos, through, main, firstUci, firstSan }: `pos` = Map(position ->
// Map(uci -> { uci, san, note, mark, lines })), the moves the book has in every
// position its lines go through; `through` = Map(position -> the lines that reach
// it). A position reached by another move order still counts.
function book(o) {
  if (!built.has(o.id)) built.set(o.id, loadCourse(o.course).then((course) => {
    const lines = course.lines.filter((l) => l.start === START && l.me === o.side && l.moves.length && ucisOf(l).startsWith(o.key));
    if (!lines.length) throw new Error(`${o.id}: no lines`);
    const pos = new Map(), through = new Map();
    for (const line of lines) {
      const fens = fensOf(line);
      line.moves.forEach((m, i) => {
        const at = spot(fens[i]);
        if (!pos.has(at)) pos.set(at, new Map());
        const here = pos.get(at);
        if (!here.has(m.uci)) here.set(m.uci, { uci: m.uci, san: m.san, note: m.note || "", mark: m.mark || "", lines: [] });
        const e = here.get(m.uci);
        if (!e.note && m.note) e.note = m.note;
        e.lines.push(line);
      });
      for (const fen of fens) {
        const at = spot(fen);
        if (!through.has(at)) through.set(at, []);
        through.get(at).push(line);
      }
    }
    const want = o.main ? played(o.main).map((m) => m.uci).join(" ") : "";
    const main = (want && lines.find((l) => ucisOf(l).startsWith(want))) || lines[0];
    return { o, course, lines, pos, through, main,
      firstUci: new Set(lines.map((l) => l.moves[0].uci)), firstSan: new Set(lines.map((l) => l.moves[0].san)) };
  }).catch((err) => { built.delete(o.id); throw err; }));
  return built.get(o.id);
}

// The first moves of a loaded game as its PGN writes them (no board needed).
const SANS = new Map();
function firstSans(g) {
  if (SANS.has(g.id)) return SANS.get(g.id);
  const text = String(g.pgn || "").slice(0, 6000).replace(/^\s*\[.*\]\s*$/gm, " ").replace(/\{[^}]*(\}|$)/g, " ").replace(/\([^)]*(\)|$)/g, " ");
  const out = [];
  for (const word of text.split(/\s+/)) {
    const t = word.replace(/^\d+\.+/, "").replace(/[!?]+$/, "");
    if (!t || t[0] === "$" || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) continue;
    out.push(t);
    if (out.length >= PLIES) break;
  }
  SANS.set(g.id, out);
  return out;
}

/**
 * Where a game left the book. g = { me, pgn } or { me, ucis }. Returns null when
 * the game is not this opening (fewer than `enter` of its moves are in the book),
 * else { kind: "you" | "they" | "end", ply (the moves that were book), before (the
 * position there), played, san, book: [the book's moves there], lines (the book
 * lines the game was in), moves (the game's moves up to and with that one) }.
 */
function leftAt(bk, g, enter = bk.o.enter) {
  if (g.me !== bk.o.side) return null;
  const moves = g.ucis || firstSans(g);
  if (!moves.length || (enter > 0 && !(g.ucis ? bk.firstUci : bk.firstSan).has(moves[0]))) return null;
  const board = core.quickBoard(), fens = [board.fen()], ucis = [], sans = [];
  let last = 0;
  for (let k = 0; k < moves.length && k < PLIES; k++) {
    let m = null;
    try { m = g.ucis ? step(board, moves[k]) : say(board, moves[k]); } catch (err) { m = null; }
    if (!m) break;
    ucis.push(m.from + m.to + (m.promotion || ""));
    sans.push(m.san);
    fens.push(board.fen());
    if (bk.through.has(spot(fens[k + 1]))) last = k + 1;
    else if (k + 1 - last >= 6) break;        // long out of the book: it will not come back
  }
  if (last < enter) return null;
  const before = fens[last], here = bk.pos.get(spot(before)), lines = bk.through.get(spot(before)) || [];
  if (last >= ucis.length || !here) return { kind: "end", ply: last, before, played: "", san: "", book: [], lines, moves: ucis.slice(0, last) };
  const mine = (last % 2 === 0) === (g.me === "w");
  const all = [...here.values()], good = all.filter((e) => !e.mark), theBook = good.length ? good : all;
  return { kind: mine ? "you" : "they", ply: last, before, played: ucis[last], san: sans[last], book: theBook,
    lines: mine ? theBook[0].lines : lines, moves: ucis.slice(0, last + 1) };
}

// Your games in this opening, the newest first: the games you loaded and the games
// you played against the coach and the bots. Each one is looked at once.
const LEFT = new Map();
function myGames(bk) {
  const out = [];
  for (const g of app.games()) {
    const key = `${bk.o.id}|${g.id}`;
    // A game started from this page counts however early it left the book.
    if (!LEFT.has(key)) LEFT.set(key, leftAt(bk, g, g.bot && g.who === bk.o.name ? 0 : bk.o.enter));
    const left = LEFT.get(key);
    if (left) out.push({ ...g, left });
  }
  return out.sort((a, b) => (b.when || 0) - (a.when || 0));
}

// ------------------------------------------------------------ the pick page
// The bar: everything, what is yours, and the openings by how the game starts. `moves` = what the board shows,
// `courses` = the courses that hold several of its openings, or one shorter: they stand after its openings.
// The icon is the middle of the board (c3 to f6) with those pawns on it, from your side.
const middle = (pawns, flipped = false) => `<span class="mini-middle">${pawns.map(([sq, ch]) => {
  const f = "cdef".indexOf(sq[0]), r = Number(sq[1]) - 3;
  return `<i style="left:${25 * (flipped ? 3 - f : f)}%;top:${25 * (flipped ? r : 3 - r)}%">${PIECES[ch]}</i>`;
}).join("")}</span>`;
const KINDS = [
  { id: "all", name: "All", icon: middle([["e4", "P"], ["d4", "P"], ["e5", "p"], ["d5", "p"]]) },
  { id: "yours", name: "Yours", icon: "K" },
  { id: "e4", name: "1.e4", icon: middle([["e4", "P"]]), title: "You play 1.e4", side: "w", moves: "e4", courses: ["rep-e4", "e4-starter"] },
  { id: "d4", name: "1.d4, 1.c4", icon: middle([["d4", "P"], ["c4", "P"]]), title: "You play 1.d4 or 1.c4", side: "w", moves: "", courses: ["rep-d4"] },
  { id: "vs-e4", name: "Against 1.e4", icon: middle([["e4", "P"]], true), title: "Against 1.e4", side: "b", moves: "e4", courses: [] },
  { id: "vs-d4", name: "Against 1.d4", icon: middle([["d4", "P"]], true), title: "Against 1.d4", side: "b", moves: "d4", courses: ["rep-qgd"] },
];
const inKind = (kind, o) => o.side === kind.side && (o.line[0].split(" ")[0] === "e4") === (kind.id === "e4" || kind.id === "vs-e4");
// Your games that start like an opening, or like a kind: the first moves of one of its ways in.
const beginsLike = (g, w) => (g.ucis ? w.every((m, i) => g.ucis[i] === m.uci) : ((sans) => w.every((m, i) => sans[i] === m.san))(firstSans(g)));
const gamesOf = (o, games) => games.filter((g) => g.me === o.side && waysOf(o).some((w) => beginsLike(g, w)));
const firstOf = (g) => (g.ucis ? { e2e4: "e4", d2d4: "d4", c2c4: "c4" }[g.ucis[0]] : firstSans(g)[0]);
const gamesIn = (kind, games) => games.filter((g) => g.me === kind.side && (kind.id === "d4" ? ["d4", "c4"] : [kind.id.replace("vs-", "")]).includes(firstOf(g)));
const FEW = 3;           // rows of your repertoire above all the openings
const pickFen = () => (pick.moves.length ? pick.moves[pick.moves.length - 1].fen : START);
// The positions an opening's moves make, in whatever order they are played (Sebastian, 2026-12-29: "I play knight
// to f3, and then the opponent plays e5, and then I play e4. Then we go into the Ruy Lopez ... the order doesn't
// have to be per se exactly"): `on` = on the way there, `ends` = there, with how many moves it took.
const REACH = new Map();
function reachOf(o) {
  if (REACH.has(o.id)) return REACH.get(o.id);
  const on = new Set(), ends = new Map();
  for (const w of waysOf(o)) {
    const sides = [w.filter((m, i) => i % 2 === 0), w.filter((m, i) => i % 2 === 1)], seen = new Set();
    ends.set(spot(w[w.length - 1].fen), w.length);
    const walk = (fen, used) => {
      const n = used[0].length + used[1].length, key = used.map((u) => u.join(",")).join("|");
      if (n === w.length || seen.has(key)) return;
      seen.add(key);
      on.add(spot(fen));
      sides[n % 2].forEach((m, i) => {
        if (used[n % 2].includes(i)) return;
        const board = core.quickBoard(fen);
        let ok = null;
        try { ok = step(board, m.uci); } catch (err) { ok = null; }
        if (ok) walk(board.fen(), n % 2 ? [used[0], [...used[1], i].sort()] : [[...used[0], i].sort(), used[1]]);
      });
    };
    walk(START, [[], []]);
  }
  REACH.set(o.id, { on, ends });
  return REACH.get(o.id);
}
// How an opening stands to the moves on the pick board: "in" (they went through its position),
// "to" (they still lead there), "" (they left it).
function standing(o) {
  const { on, ends } = reachOf(o);
  if (pick.moves.some((m) => ends.has(spot(m.fen)))) return "in";
  return on.has(spot(pickFen())) ? "to" : "";
}
// How many moves make the opening the pick board is in (the longest of its ways the moves went through).
const depthOf = (o) => Math.max(0, ...pick.moves.map((m) => reachOf(o).ends.get(spot(m.fen)) || 0));
function mountPick() {
  app.Board.mount({ fen: pickFen(), legal: [], flipped: pick.flipped, last: null, interactive: false, onMove: pickMoved });
}

/** deps: openingDeps() in app.js. `id` opens that opening (and `at` one of its steps), else the page to pick one. */
export async function showOpenings(deps, id, at) {
  app = deps;
  const o = id ? byId(id) : null;
  if (o) return showOpening(o, at);
  const me = ++seq;
  cur = null;
  if (!pick) pick = { moves: [], flipped: false };
  app.setNav("openings");
  app.track("view-openings");
  app.loading();
  // The courses, and what you learned and played of them. Without the first the openings are there all the same.
  let courses = [], yours = null;
  try { courses = await loadIndex(); } catch (err) { courses = []; }
  if (courses.length && (app.games().length || courses.some((c) => status(c).learned))) { try { yours = await app.repertoire(); } catch (err) { yours = null; } }
  // How well you know the openings you started.
  const levels = new Map();
  await Promise.all(OPENINGS.filter((o) => { const c = courses.find((x) => x.id === o.course); return c && status(c).learned; })
    .map((o) => book(o).then((bk) => { const lv = levelOf(bk); if (lv.n || lv.rungs[0].have) levels.set(o.id, lv); }).catch(() => {})));
  if (me !== seq || !here()) return;
  drawOpenings(courses, yours, levels);
}

function drawOpenings(courses, yours, levels = new Map()) {
  // The openings you started come first, the one you touched last in front.
  const when = new Map(path.started(AREA).map((p) => [p.id, p.t]));
  const course = (cid) => courses.find((c) => c.id === cid);
  const learned = (c) => (c && status(c).learned ? courseTile(c, "").tag : "");
  const games = app.games();
  const tile = (x) => ({ id: x.id, name: x.name, sub: written(waysOf(x)[0]), pic: cover(x), tag: [x.key ? "" : learned(course(x.course)), path.resultWords(gamesOf(x, games)), levels.has(x.id) ? `<span class="lvl">${pips(levels.get(x.id).n)}<b>${levels.get(x.id).name}</b></span>` : ""].filter(Boolean).join("<br>") });
  // A course with several openings in it, next to them.
  const whole = (c) => courseTile(c, app.stillBoard(c.cover, c.side), "Full repertoire");
  const tilesOf = (kind) => [...OPENINGS.filter((x) => inKind(kind, x)).sort((a, b) => (when.get(b.id) || 0) - (when.get(a.id) || 0)).map(tile),
    ...kind.courses.map(course).filter(Boolean).map(whole)];
  const own = yours && (yours.rows.length || yours.style) ? yours : null;
  const kinds = KINDS.filter((k) => k.id !== "yours" || own).map((k) => ({ ...k, tiles: k.side ? tilesOf(k) : [] }));
  const count = (k) => (k.id === "all" ? kinds.reduce((n, x) => n + x.tiles.length, 0) : k.id === "yours" ? own.rows.length || "" : k.tiles.length);
  const bar = kinds.map((k) => ({ id: k.id, name: k.name, icon: k.icon, n: String(count(k)) }));
  const group = (k) => `<h3 class="section">${k.title}</h3>${path.tiles(k.tiles)}`;
  const mine = (few) => (!own || !own.rows.length ? "" : `<h3 class="section">Your repertoire</h3><div class="card my-rep">${own.rows.slice(0, few || own.rows.length).join("")}</div>
    ${few && own.rows.length > few ? `<button class="btn quiet" id="op-mine">All ${own.rows.length}</button>` : ""}`);
  // Your results in a kind, and your latest games in it: where the opening was over.
  const results = (kind) => {
    const list = gamesIn(kind, games), last = list.filter((g) => !g.bot).sort((a, b) => (b.when || 0) - (a.when || 0)).slice(0, 4);
    if (!list.length) return "";
    return `<h3 class="section">In your games</h3>${path.resultBar(list)}${last.length ? `<div class="line-tiles end-games">${last.map((g) => {
      const moves = played(firstSans(g).slice(0, 16).join(" ")), m = moves[moves.length - 1];
      return `<button class="line-tile" data-game="${esc(g.id)}">${m ? pic(m.fen, g.me, squares(m.uci)) : ""}<span class="line-name">${esc(g.title)}</span>
        <span class="count ${{ Win: "won", Draw: "drawn", Loss: "lost" }[g.result] || ""}">${esc(g.result)}</span></button>`;
    }).join("")}</div>` : ""}`;
  };
  const open = (cid) => { top(); app.openCourse(cid); };
  const draw = (id) => {
    const kind = kinds.find((k) => k.id === id) || kinds[0];
    app.view.innerHTML = `${path.bar(bar, kind.id, true)}<div class="path-pick with-board open-pick">
    <div class="path-pick-board">
      <div class="open-pick-head"><h2>Openings${app.newTag("openings-bar")}</h2><p class="open-pick-name" id="op-name"></p>
        <button class="chip open-flip" id="op-flip" aria-label="Flip the board">⇅</button></div>
      <div class="an-tree open-tree${treeFolded ? " folded" : ""}" id="op-tree"></div>
      <div class="board-wrap">
        <div id="board"></div>
        <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
      </div>
      <div class="open-go" id="op-go"></div>
    </div>
    <div class="open-lists" id="op-lists">
      ${kind.id === "all" ? mine(FEW) + kinds.filter((k) => k.side).map(group).join("")
        : kind.id === "yours" ? `${own.streak}${mine()}${own.style ? `<h3 class="section">For your style</h3>${own.style}` : ""}` : group(kind) + results(kind)}
    </div>
  </div>`;
    mountPick();
    const lists = document.getElementById("op-lists");
    path.wirePick(lists, (pid) => { if (pid.startsWith("course:")) return open(pid.slice(7)); top(); showOpening(byId(pid)); });
    for (const b of lists.querySelectorAll("[data-open]")) b.onclick = () => open(b.dataset.open);
    for (const b of lists.querySelectorAll("[data-game]")) b.onclick = () => { top(); app.review(b.dataset.game, 1); };
    const more = document.getElementById("op-mine");
    if (more) more.onclick = () => { top(); to("yours"); };
    path.wireBar(app.view, to);
    document.getElementById("op-flip").onclick = () => { pick.flipped = !pick.flipped; mountPick(); drawPick(); };
    document.getElementById("op-tree").onclick = (e) => {
      const node = e.target.closest("[data-at]"), opt = e.target.closest("[data-uci]");
      if (node) { pick.moves = pick.moves.slice(0, Number(node.dataset.at)); return drawPick(); }
      if (opt) return pickMoved(opt.dataset.uci);
      if (e.target.closest("[data-more]")) { treeWide = pickFen(); return drawPick(); }
      if (e.target.closest("[data-less]")) { treeWide = ""; return drawPick(); }
      if (e.target.closest("[data-fold]")) {
        treeFolded = !treeFolded;
        try { localStorage.setItem(FOLD_KEY, treeFolded ? "1" : ""); } catch (err) { /* this visit only */ }
        drawPick();
      }
    };
    document.getElementById("op-go").onclick = (e) => {
      const b = e.target.closest("[data-open]"), d = e.target.closest("[data-drill]");
      if (b) { top(); showOpening(byId(b.dataset.open)); }
      else if (d) { top(); const o = byId(d.dataset.drill); app.drill(o ? o.id : "", o ? o.side : ""); }
    };
    drawPick();
    // The fork of the tree: every book move from here, once the book is in.
    if (!named) loadBook().then((d) => { named = d; drawPick(); }, () => {});
  };
  // A kind puts its first move on the board, from the side you play it.
  const to = (id) => {
    const kind = KINDS.find((k) => k.id === path.kindAt(AREA, id));
    pick = { moves: played(kind.moves || ""), flipped: kind.side === "b" };
    draw(id);
  };
  draw(path.kindAt(AREA));
}

function pickMoved(uci) {
  const board = core.quickBoard(pickFen());
  let m = null;
  try { m = step(board, uci); } catch (err) { m = null; }
  if (m) pick.moves.push({ uci: m.from + m.to + (m.promotion || ""), san: m.san, fen: board.fen() });
  drawPick();
}

function drawPick() {
  const box = document.getElementById("op-tree");
  if (!box) return;
  const fen = pickFen(), n = pick.moves.length, last = n ? pick.moves[n - 1] : null;
  const stand = OPENINGS.map((o) => [o, standing(o)]);
  // Blue arrows: the moves from here that lead to an opening of the page, in whatever order its moves come.
  const next = new Map(), toward = stand.filter(([, s]) => s === "to").map(([o]) => o), legal = core.legalMoves(fen);
  if (toward.length) for (const uci of legal) {
    const board = core.quickBoard(fen);
    step(board, uci);
    const at = spot(board.fen()), o = toward.find((x) => reachOf(x).on.has(at) || reachOf(x).ends.has(at));
    if (o) next.set(uci, o);
  }
  app.Board.show({ fen, legal, interactive: true, last: last ? squares(last.uci) : null,
    arrows: [...next.keys()].slice(0, 6).map((uci) => ({ uci, color: BOOK, opacity: 0.8 })) });
  // Its name: the opening of the page the moves are deepest in, else what the first moves are called.
  const inside = stand.filter(([, s]) => s === "in").map(([o]) => o).sort((a, b) => depthOf(b) - depthOf(a));
  const deepest = inside[0], said = pick.moves.map((m) => m.san);
  let name = deepest && depthOf(deepest) > 2 ? deepest.name : "";
  // Else the position's own name, however it was reached (1.Nf3 e5 2.e4 is the King's Knight Opening, not the Réti).
  const current = named ? namedAt(named, [START, ...pick.moves.map((m) => m.fen)]) : null;
  if (!name && current && current.at === n) name = british(current.name.split(":")[0]);
  for (let k = n; k > 0 && !name; k--) name = FIRST_NAMES[said.slice(0, k).join(" ")] || "";
  document.getElementById("op-name").textContent = name || (deepest ? deepest.name : "");
  // The tree: the moves so far, then the book's moves from here (the ones toward an opening of the page marked).
  let opts = [];
  if (named) {
    opts = bookMoves(named, fen, current, 9).map((m) => ({ ...m, guide: next.has(m.uci) }));
  }
  for (const [uci, o] of next) if (!opts.some((m) => m.uci === uci)) opts.push({ uci, san: core.sanOf(fen, uci), name: named ? "" : o.name, guide: true });
  box.classList.toggle("folded", treeFolded);
  box.innerHTML = treeHtml({ fen, moves: pick.moves, at: n, opts, most: window.innerWidth < 700 || window.innerHeight <= 500 ? 3 : 5, wide: treeWide === fen, folded: treeFolded }).html;
  box.scrollLeft = box.scrollWidth;
  const drill = inside[0];
  document.getElementById("op-go").innerHTML = inside.map((o, i) =>
    `<button class="btn${i ? " secondary" : ""}" data-open="${o.id}">Learn ${esc(the(o))} <span class="open-as">as ${sideName(o.side)}</span> &#8250;</button>`).join("")
    + `<button class="btn secondary open-drill" data-drill="${drill ? drill.id : ""}">Drill ${drill ? esc(the(drill)) : "your openings"}${app.newTag("openings-drill")} &#8250;</button>`;
  for (const b of document.querySelectorAll("#op-lists [data-path-pick]")) {
    // A whole repertoire stands where its nearest opening stands.
    const cid = b.dataset.pathPick.startsWith("course:") && b.dataset.pathPick.slice(7).replace("e4-starter", "rep-e4");
    const at = cid ? stand.filter(([o]) => o.course === cid).map(([, x]) => x) : [(stand.find(([o]) => o.id === b.dataset.pathPick) || [])[1]];
    const s = at.find((x) => x);
    b.classList.toggle("off", n > 0 && !s);
  }
}

// ------------------------------------------------------------ how well you know it
// Sebastian, 2026-12-29: "certain tiers of how well you know a certain opening" ... "beginner, intermediate,
// club player, tournament player, master"; "when you reach club player, I want you to be able to unlock
// master games". A level is earned with the opening's lessons (courses.js keeps a box per line: a lesson
// got right a week after the last time is in box 5, a month after in box 7). The "Punish their mistakes"
// lessons count from Tournament player on.
const LEVELS = ["Beginner", "Intermediate", "Club player", "Tournament player", "Master"];
const CLUB = 2;       // the master games open here
// { n: 0 to 4, name, rungs: [{ name, words, have, need, got }] (the four steps above Beginner) }
function levelOf(bk) {
  const chapter = (l) => (bk.course.chapters[l.chapter] || {}).title || "";
  const main = bk.lines.filter((l) => !/^Punish/.test(chapter(l)));
  const base = main.length ? main : bk.lines;
  const box = (l) => (known(l.id) || {}).b || 0;
  const count = (list, b) => list.filter((l) => box(l) >= b).length;
  const third = Math.ceil(base.length / 3);
  const rungs = [
    { words: `${third} lesson${third === 1 ? "" : "s"} learned`, have: Math.min(third, count(base, 1)), need: third },
    { words: base.length === bk.lines.length ? "Every lesson learned" : `All ${base.length} main lessons learned`, have: count(base, 1), need: base.length },
    { words: "Every lesson right a week later", have: count(bk.lines, 5), need: bk.lines.length },
    { words: "Every lesson right a month later", have: count(bk.lines, 7), need: bk.lines.length },
  ];
  let n = 0;
  while (n < rungs.length && rungs[n].have >= rungs[n].need) n += 1;
  rungs.forEach((r, i) => { r.name = LEVELS[i + 1]; r.got = i < n; });
  return { n, name: LEVELS[n], rungs };
}
const pips = (n) => `<span class="lvl-pips" aria-hidden="true">${LEVELS.map((x, i) => `<i${i <= n ? ' class="on"' : ""}></i>`).join("")}</span>`;
const levelChip = (lv) => `<button class="lvl" id="op-level" aria-expanded="false">${pips(lv.n)}<b>${lv.name}</b></button>`;
// The five levels as a ladder, the top one first; what the next one takes is a bar.
function ladder(lv) {
  const rows = [{ name: LEVELS[0], words: "", got: true }, ...lv.rungs].map((r, i) => {
    const next = i === lv.n + 1;
    return `<li class="${r.got ? "got" : ""}${i === lv.n ? " here" : ""}${next ? " next" : ""}">
      ${pips(i)}<span class="lvl-row"><b>${r.name}</b>${r.words ? `<small>${r.words}${i === CLUB ? " · opens the master games" : ""}</small>` : ""}
      ${next ? `<span class="lvl-bar"><i style="width:${Math.round((100 * r.have) / r.need)}%"></i></span>` : ""}</span>
      <span class="lvl-mark">${r.got ? "✓" : next ? `${r.have}/${r.need}` : ""}</span></li>`;
  });
  return `<ol class="card lvl-ladder" id="op-ladder">${rows.reverse().join("")}</ol>`;
}

// ------------------------------------------------------------ one opening
const here = () => document.querySelector('#nav [data-view="openings"].current');
async function showOpening(o, at) {
  const mine = ++seq;
  app.setNav("openings", { sub: o.id, name: o.name });
  app.track("opening-path");
  const open = STEPS.some(([s]) => s === at) ? at : "lines";
  app.loading();
  let bk, all;
  try { [bk, all] = await Promise.all([book(o), loadMasters(), app.courseReady()]); } catch (err) {
    if (mine === seq && here()) { app.toast("That opening could not load. Check your connection and try again.", true); showOpenings(app); }
    return;
  }
  if (mine !== seq || !here()) return;     // you went elsewhere meanwhile
  cur = { o, bk, at: open, data: all[o.id] || { games: [], heat: null, n: 0 }, games: myGames(bk) };
  drawOpening();
}

// The picture of each step.
function stepList() {
  const { o, bk, data, games } = cur;
  const main = bk.main, fens = fensOf(main), at = (k) => Math.min(main.moves.length, k);
  const move = (k) => { const m = main.moves[k - 1]; return pic(fens[k], o.side, squares(m.uci), [[m.uci, (k % 2 === 1) === (o.side === "w") ? BOOK : THEIR]]); };
  const g = data.games[0], off = games.find((x) => x.left.kind !== "end");
  const pics = {
    ideas: move(at(o.side === "w" ? 9 : 10)),
    masters: g ? pic(core.fenAfter(START, movesOf(g).slice(0, 36)), o.side) : pic(fens[at(16)], o.side),
    play: cover(o),
    drill: move(at(o.side === "w" ? 5 : 6)),
    games: off ? leftPic(off.left, o.side) : pic(fens[at(8)], o.side),
    lines: move(at(o.side === "w" ? 13 : 14)),
  };
  return STEPS.map(([id, name]) => ({ id, name, pic: pics[id] }));
}

function drawOpening() {
  const { o } = cur;
  app.view.innerHTML = path.shell({ back: "Openings", pic: cover(o), eyebrow: `You are ${sideName(o.side)}`, title: o.name, steps: stepList(), at: cur.at });
  app.view.querySelector(".path").classList.add("open-path", "seeing", "menu");
  document.getElementById("app").dataset.layout = "theme";      // on a phone this head takes the place of the tabs
  path.wireShell(app.view, openStep, () => { top(); showOpenings(app); });
  const lv = levelOf(cur.bk), chip = document.createElement("span");
  chip.innerHTML = levelChip(lv);
  app.view.querySelector(".path-name").append(chip.firstChild);
  document.getElementById("op-level").onclick = (e) => {
    const old = document.getElementById("op-ladder"), body = document.getElementById("path-body");
    if (old) old.remove(); else body.insertAdjacentHTML("afterbegin", ladder(levelOf(cur.bk)));
    e.currentTarget.setAttribute("aria-expanded", String(!old));
  };
  drawStep();
}
function openStep(id) {
  cur.at = id;
  path.drawSteps(app.view, stepList(), id, openStep);
  drawStep();
}
function drawStep() {
  const body = document.getElementById("path-body");
  if (!body) return;
  path.stepAt(AREA, cur.o.id, cur.at);
  ({ ideas: stepIdeas, masters: stepMasters, play: stepPlay, games: stepGames, lines: stepLines, drill: stepDrill })[cur.at](body);
}

// A course lesson on these lines, then back to a step of the opening.
function learn(o, bk, lines, back) {
  app.track("opening-learn");
  top();
  app.learn(bk.course.id, lines.map((l) => l.id), { label: `Back to ${the(o)}`, nav: "openings", go: () => { top(); showOpening(o, back); } });
}
// New, Due, or learned and when it comes back.
function lineState(line) {
  const k = known(line.id), now = Date.now();
  if (!k) return `<span class="count new">New</span>`;
  if (k.d <= now) return `<span class="count">Due</span>`;
  return `<span class="count done">✓ ${shortWait(k.d - now)}</span>`;
}
// How many moves `line` shares with another line of the opening: its own first move comes after them.
function sharedWith(bk, line) {
  let u = 0;
  for (const other of bk.lines) {
    if (other === line) continue;
    let k = 0;
    while (k < line.moves.length && k < other.moves.length && line.moves[k].uci === other.moves[k].uci) k += 1;
    u = Math.max(u, k);
  }
  return Math.min(u, line.moves.length - 1);
}
// A line's picture: the move that makes it its own line, the other side's in orange and your answer in blue.
function ownPic(bk, line) {
  const side = bk.o.side, fens = fensOf(line), u = sharedWith(bk, line), m = line.moves[u], next = line.moves[u + 1];
  const mine = (u % 2 === 0) === (side === "w");
  if (mine || !next) return pic(fens[u + 1], side, squares(m.uci), [[m.uci, mine ? BOOK : THEIR]]);
  return pic(fens[u + 2], side, squares(next.uci), [[m.uci, THEIR], [next.uci, BOOK]]);
}

// ------------------------------------------------------------ 1 Ideas
// Only the pawns of a position: the structure.
function pawnsOnly(fen) {
  return fen.split(" ")[0].split("/").map((row) => {
    let out = "", gap = 0;
    for (const ch of row) {
      if (ch === "P" || ch === "p") { out += (gap || "") + ch; gap = 0; }
      else gap += /\d/.test(ch) ? Number(ch) : 1;
    }
    return out + (gap || "");
  }).join("/") + " w - - 0 1";
}
// The pawn structure each chapter ends in (the same one is shown once).
function structures(bk) {
  const seen = new Set(), out = [];
  for (const line of bk.lines) {
    const ch = bk.course.chapters[line.chapter];
    if (ch.punish || out.some((s) => s.chapter === line.chapter)) continue;
    const fens = fensOf(line), fen = pawnsOnly(fens[fens.length - 1]);
    if (seen.has(fen)) continue;
    seen.add(fen);
    out.push({ chapter: line.chapter, fen, title: ch.title });
  }
  return out.slice(0, 6);
}

// Your pieces' way from their first squares to where the line puts them: an arrow
// for each knight, bishop and the queen, a ring where the king and a rook end up
// (their ways cross on the back rank). { arrows: [[uci, color]], rings: [[square, color]] }
function setupMarks(line, plies, side) {
  const board = core.quickBoard(), from = {};
  for (const f of "abcdefgh") { from[f + "1"] = f + "1"; from[f + "8"] = f + "8"; }
  for (const m of line.moves.slice(0, plies)) {
    const mv = step(board, m.uci);
    delete from[mv.to];
    if (from[mv.from]) { from[mv.to] = from[mv.from]; delete from[mv.from]; }
    if (mv.san.startsWith("O-O")) {
      const r = mv.to[1], [a, b] = mv.to[0] === "g" ? ["h" + r, "f" + r] : ["a" + r, "d" + r];
      if (from[a]) { from[b] = from[a]; delete from[a]; }
    }
  }
  const home = side === "w" ? "1" : "8", arrows = [], rings = [];
  for (const [now, first] of Object.entries(from)) {
    if (first[1] !== home || now === first) continue;
    const piece = board.get(now);
    if (piece && (piece.type === "k" || piece.type === "r")) rings.push([now, BOOK]); else arrows.push([first + now, BOOK]);
  }
  return { arrows, rings };
}

// Where masters put one kind of piece: `cells` = 64 digits (a1 ... h8), 0 to 9. The
// squares are tinted by how often, and the piece itself stands on the busiest ones.
function heatBoard(cells, piece, side) {
  const rows = [];
  let tint = "";
  for (let r = 7; r >= 0; r--) {
    let row = "", gap = 0;
    for (let f = 0; f < 8; f++) {
      const v = Number(cells[r * 8 + f]) || 0;
      if (v) tint += `<rect x="${side === "b" ? 7 - f : f}" y="${side === "b" ? r : 7 - r}" width="1" height="1" fill="#e0483a" opacity="${(0.1 + v * 0.05).toFixed(2)}"/>`;
      if (v >= 5) { row += (gap || "") + (side === "w" ? piece : piece.toLowerCase()); gap = 0; } else gap += 1;
    }
    rows.push(row + (gap || ""));
  }
  return `${app.stillBoard(rows.join("/") + " w - - 0 1", side)}<svg class="mini-arrows open-heat" viewBox="0 0 8 8" preserveAspectRatio="none">${tint}</svg>`;
}

// The course's drawings ("w:g5f6" an idea of White's, "xb:c8f5" one that is stopped,
// "s:e4" a square that matters) as { arrows: [[uci, color]], rings: [[square, color]] }.
function marks(draw, side) {
  const arrows = [], rings = [];
  for (const d of draw || []) {
    const [kind, v] = String(d).split(":");
    if (!v) continue;
    if (kind === "s") rings.push([v, SPOT]);
    else arrows.push([v, kind[0] === "x" ? STOPPED : kind.slice(-1) === side ? BOOK : SLIP]);
  }
  return { arrows, rings };
}
// The same drawings on a board that plays itself: thin idea lines beside the move's own arrow.
function frameMarks(frame, draw, side, moved) {
  const m = marks(draw, side);
  if (!m.arrows.length && !m.rings.length) return frame;
  frame.arrows = [...(moved ? [moved] : []), ...m.arrows.map(([uci, color]) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), color, thin: true }))];
  frame.rings = m.rings.map(([square, color]) => ({ square, color }));
  return frame;
}

// A line as frames for a board that plays itself: every move with the coach's why.
function lineFrames(line, side, idea = "") {
  const fens = fensOf(line), frames = [{ fen: fens[0], label: "Start", caption: idea }];
  line.moves.forEach((m, i) => {
    const mine = (i % 2 === 0) === (side === "w");
    frames.push(frameMarks({ fen: fens[i + 1], last: squares(m.uci), label: i % 2 ? m.san : `${i / 2 + 1}.${m.san}`,
      caption: `**${moveNo(i, m.san)}** ${m.note || ""}` }, m.draw, side,
      { from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), color: mine ? BOOK : THEIR, label: String(i + 1) }));
  });
  return frames;
}
// A line's plan as frames: the position the line ends in, then the plan's moves one
// by one (each from its own position: the other side's moves in between are left out).
function planFrames(line, side) {
  const plan = line.plan, steps = (plan && plan.steps) || [];
  if (!steps.length) return null;
  const fens = fensOf(line);
  const frames = [frameMarks({ fen: fens[fens.length - 1], label: "Plan", caption: plan.text || "" }, plan.draw, side, null)];
  for (const s of steps) {
    let after = "";
    try { after = core.fenAfter(s.fen, [s.uci]); } catch (err) { after = ""; }
    if (!after) continue;
    frames.push(frameMarks({ fen: after, last: squares(s.uci), label: s.san, caption: `**${s.san}** ${s.why || ""}` }, s.draw, side,
      { from: s.uci.slice(0, 2), to: s.uci.slice(2, 4), color: BOOK }));
  }
  return frames.length > 1 ? frames : null;
}
// A board that plays itself, in this page's colours. It keeps room for its longest
// words (the coach's why under the buttons), so nothing below it jumps while it plays.
function playBoard(el, side, frames) {
  app.miniBoard(el, { orientation: side, frames, ink: { best: BOOK, reply: THEIR } });
  const cap = el.querySelector(".mini-caption");
  if (cap) {
    // All of them at once, out of sight and as wide as the real one: measured in one go.
    const all = document.createElement("div");
    all.style.cssText = "height: 0; overflow: hidden; visibility: hidden";
    all.innerHTML = frames.map((f) => `<p class="${cap.className}">${rich(f.caption || "")}</p>`).join("");
    el.append(all);
    const h = Math.max(0, ...[...all.children].map((p) => p.offsetHeight)), tall = el.offsetHeight - cap.offsetHeight + h;
    all.remove();
    if (h) el.style.minHeight = `${tall}px`;
  }
}

// How many moves the lines share from the first one (not the whole of the shortest).
function sharedPlies(lines) {
  const a = lines[0];
  let n = a.moves.length - 1;
  for (const b of lines) {
    let k = 0;
    while (k < n && k < b.moves.length && b.moves[k].uci === a.moves[k].uci) k += 1;
    n = Math.min(n, k);
  }
  return Math.max(0, n);
}

function stepIdeas(body) {
  const { o, bk, data } = cur, main = bk.main, fens = fensOf(main);
  const plies = Math.min(main.moves.length, 20), heat = data.heat || null;
  const chapters = [...new Set(bk.lines.map((l) => l.chapter))];
  const plans = chapters.filter((c) => !bk.course.chapters[c].punish);
  const slips = bk.lines.filter((l) => bk.course.chapters[l.chapter].punish).slice(0, 6);
  const structs = structures(bk);
  body.innerHTML = `<div class="open-ideas">
    <div class="card open-card">
      <h3 class="section">The main line</h3>
      <div class="lesson-board open-play" id="op-main"></div>
    </div>
    <div class="card open-card">
      <h3 class="section">Where your pieces go</h3>
      <div class="open-big" id="op-setup"></div>
      <div class="open-chips" id="op-pieces" role="group" aria-label="Pieces">
        <button class="aid-pill on" data-piece="">Setup</button>
        ${heat ? Object.keys(PIECE_NAMES).map((k) => `<button class="aid-pill" data-piece="${k}"><span class="open-sign" aria-hidden="true">${PIECE_SIGNS[k]}</span> ${PIECE_NAMES[k]}</button>`).join("") : ""}
      </div>
      <p class="muted open-from" id="op-from"></p>
    </div>
    ${structs.length ? `<div class="card open-card">
      <h3 class="section">Pawn structures</h3>
      <div class="open-structs">${structs.map((s) => `<figure><span class="open-pawns">${app.stillBoard(s.fen, o.side)}</span><figcaption>${esc(s.title)}</figcaption></figure>`).join("")}</div>
    </div>` : ""}
    <div class="card open-card chapters open-plans">
      <h3 class="section">Plans</h3>
      ${plans.map((c, i) => {
        const ch = bk.course.chapters[c], lines = bk.lines.filter((l) => l.chapter === c), first = lines[0];
        const k = sharedPlies(lines), m = k ? first.moves[k - 1] : null;
        return `<details class="chapter open-plan" data-ch="${c}"${i === 0 ? " open" : ""}>
          <summary><span class="chapter-no">${i + 1}</span>
            <span class="chapter-pic">${pic(fensOf(first)[k], o.side, m ? squares(m.uci) : null, m ? [[m.uci, (k % 2 === 1) === (o.side === "w") ? BOOK : THEIR]] : [])}</span>
            <span class="chapter-name"><b>${esc(ch.title)}</b></span><span class="chapter-chev" aria-hidden="true">›</span></summary>
          <div class="open-plan-body"></div>
        </details>`; }).join("")}
    </div>
    ${slips.length ? `<div class="card open-card">
      <h3 class="section">Punish their mistakes</h3>
      <div class="line-tiles open-lines">${slips.map((l, i) => `<button class="line-tile" data-slip="${i}">
        <span class="tree-board">${ownPic(bk, l)}</span><b class="line-name">${esc(l.name)}</b>${lineState(l)}</button>`).join("")}</div>
    </div>` : ""}
  </div>`;
  playBoard(document.getElementById("op-main"), o.side, lineFrames(main, o.side,
    (bk.course.chapters[main.chapter].about || "").replace(/([a-z0-9]\.) (?=[A-Z])/g, "$1\n").split("\n").slice(0, 2).join(" ")));
  const setup = document.getElementById("op-setup"), from = document.getElementById("op-from");
  const drawSetup = (piece) => {
    const m = piece ? null : setupMarks(main, plies, o.side);
    setup.innerHTML = piece ? heatBoard(heat[piece], piece, o.side) : pic(fens[plies], o.side, null, m.arrows, m.rings);
    from.textContent = piece ? `${Number(data.n).toLocaleString("en")} master games, moves 12 to 30` : "";
  };
  drawSetup("");
  document.getElementById("op-pieces").onclick = (e) => {
    const b = e.target.closest("[data-piece]");
    if (!b) return;
    for (const x of document.querySelectorAll("#op-pieces [data-piece]")) x.classList.toggle("on", x === b);
    drawSetup(b.dataset.piece);
  };
  // A chapter's plan is drawn when the chapter opens: what the coach says about it,
  // then up to three of its lines, each the position it ends in with the plan drawn on it.
  const fill = (det) => {
    const box = det.querySelector(".open-plan-body");
    if (box.dataset.done) return;
    box.dataset.done = "1";
    const c = Number(det.dataset.ch), ch = bk.course.chapters[c];
    const lines = bk.lines.filter((l) => l.chapter === c && l.plan && (l.plan.text || (l.plan.steps || []).length)).slice(0, 3);
    const moving = lines.find((l) => planFrames(l, o.side)) || null;
    box.innerHTML = `${ch.about ? `<p class="walk-say open-say">${esc(ch.about)}</p>` : ""}${lines.map((l) => {
      if (l === moving) return `<div class="open-plan-line"><b>${esc(l.name)}</b><div class="lesson-board open-play"></div></div>`;
      const f = fensOf(l), m = marks(l.plan.draw, o.side);
      return `<div class="open-plan-row"><span class="tree-board">${pic(f[f.length - 1], o.side, null, m.arrows, m.rings)}</span>
        <span class="tree-text"><b>${esc(l.name)}</b><span class="tree-why">${esc(l.plan.text || "")}</span></span></div>`; }).join("")}`;
    if (moving) playBoard(box.querySelector(".lesson-board"), o.side, planFrames(moving, o.side));
  };
  for (const det of body.querySelectorAll(".open-plan")) {
    if (det.open) fill(det);
    det.addEventListener("toggle", () => { if (det.open) fill(det); });
  }
  for (const b of body.querySelectorAll("[data-slip]")) b.onclick = () => learn(o, bk, [slips[Number(b.dataset.slip)]], "ideas");
  path.stepDone(AREA, o.id, "ideas");
}

// ------------------------------------------------------------ 2 Master games
const SEEN_KEY = "chess-coach.openings-masters";     // { "<opening>:<n>": the best share of moves found, or 0 for watched }
function seenGames() { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch (err) { return {}; } }
function sawGame(key, found) {
  const all = seenGames();
  all[key] = Math.max(all[key] || 0, found);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(all)); } catch (err) { /* this visit only */ }
}
const resultOf = (g) => (g.res === "1-0" ? "1–0" : g.res === "0-1" ? "0–1" : "½–½");
const movesOf = (g) => g.list || (g.list = String(g.moves).split(" ").filter(Boolean));

function stepMasters(body) {
  const { o, data } = cur, seen = seenGames();
  if (!data.games.length) { body.innerHTML = `<div class="card"><p class="muted">No games here yet.</p></div>`; return; }
  const lv = levelOf(cur.bk), club = lv.rungs[CLUB - 1], shut = lv.n < CLUB;
  body.innerHTML = `${shut ? `<div class="card lvl-lock"><h3>Master games open at Club player</h3>
      <div class="lvl-lock-row">${pips(CLUB)}<span class="lvl-bar"><i style="width:${Math.round((100 * club.have) / club.need)}%"></i></span><b>${club.have}/${club.need}</b></div>
      <button class="btn" id="op-to-lines">Courses &#8250;</button></div>` : ""}<div class="open-games${shut ? " shut" : ""}">${data.games.map((g, i) => {
    const s = seen[`${o.id}:${i}`], list = movesOf(g), n = Math.min(list.length, 36);
    return `<button class="tree-opt open-game" data-game="${i}">
      <span class="tree-board">${pic(core.fenAfter(START, list.slice(0, n)), o.side, squares(list[n - 1]))}</span>
      <span class="tree-text"><b class="tree-move">${esc(g.w)} – ${esc(g.b)}</b>
        <span class="tree-why">${esc(g.at)}</span>
        <span class="tree-why">${resultOf(g)} · ${Math.ceil(list.length / 2)} moves</span>
        ${s !== undefined ? `<span class="count done">✓${s ? ` ${s}% found` : ""}</span>` : `<span class="count">${shut ? "🔒" : "Watch ›"}</span>`}</span>
    </button>`; }).join("")}</div>`;
  if (shut) {
    for (const b of body.querySelectorAll("[data-game]")) b.disabled = true;
    document.getElementById("op-to-lines").onclick = () => openStep("lines");
    return;
  }
  for (const b of body.querySelectorAll("[data-game]")) b.onclick = () => { top(); showMaster(Number(b.dataset.game)); };
}

// One master game on the big board. Watch it, or guess the moves of the side you
// are learning: a right guess plays on, a second miss shows the move.
function showMaster(n) {
  const mine = ++seq;
  const { o, bk, data } = cur, g = data.games[n], list = movesOf(g), hero = o.side === "w" ? g.w : g.b;
  const frames = [{ fen: START }];
  { const board = core.quickBoard();
    for (const uci of list) { const m = step(board, uci); frames.push({ fen: board.fen(), uci, san: m.san }); } }
  // The book's note on a move, where the game is in the book; and how far it follows the book.
  const noteAt = (k) => { const e = k > 0 ? (bk.pos.get(spot(frames[k - 1].fen)) || new Map()).get(list[k - 1]) : null; return e || null; };
  let bookEnd = 0;
  for (let k = 1; k <= list.length && k <= PLIES; k++) if (bk.through.has(spot(frames[k].fen))) bookEnd = k;
  // Guessing starts after the opening: those moves are played for you.
  const guessFrom = Math.max(bookEnd, Math.min(16, list.length - 10));
  const s = { at: 0, guess: false, found: 0, asked: 0, tries: 0, timer: null };
  const mineAt = (k) => (k % 2 === 0) === (o.side === "w");
  app.setNav("openings", { deep: true, tries: ["openings", o.id] });
  document.getElementById("app").dataset.view = "puzzle";
  document.getElementById("app").dataset.layout = "theme";      // no tabs on a phone, as on the page it came from
  app.view.innerHTML = `<div class="puzzle open-master"><div class="stage">
    <p class="category">${esc(o.name)} · ${esc(g.wn)} – ${esc(g.bn)}</p>
    <div class="board-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    <p class="board-note" id="note"></p>
    <p class="walk-say open-say" id="om-say" hidden></p>
    </div><div class="side"><div class="scroll">
    <div class="card prompt">
      <p class="eyebrow">${esc(g.at)}${g.ev ? ` · ${esc(g.ev)}` : ""}</p>
      <h2>${esc(g.w)} – ${esc(g.b)} <span class="open-res" id="om-res"></span></h2>
      <div class="open-moves" id="om-moves"></div>
    </div>
    </div><div class="dock"><div><div class="pair open-dock" id="om-dock">
      <button class="btn quiet" id="om-back" data-key="-1" aria-label="Back one move">&#8249;</button>
      <button class="btn quiet" id="om-next" data-key="1" aria-label="Forward one move">&#8250;</button>
      <button class="btn quiet" id="om-play" aria-label="Play">▶</button>
      <button class="btn" id="om-mode">Guess</button>
      <button class="btn quiet" id="om-out">Games</button>
    </div></div></div></div></div>`;
  app.Board.mount({ fen: START, legal: [], flipped: o.side === "b", last: null, interactive: false, onMove: guessed });
  const live = () => mine === seq && Boolean(document.getElementById("om-moves"));
  const stop = () => { clearTimeout(s.timer); s.timer = null; const b = document.getElementById("om-play"); if (b) b.textContent = "▶"; };
  const note = (t) => { const el = document.getElementById("note"); if (el) el.textContent = t; };
  function draw(arrows = []) {
    if (!live()) return;
    const f = frames[s.at], end = s.at >= list.length;
    const asking = s.guess && !end && mineAt(s.at);
    app.Board.show({ fen: f.fen, legal: asking ? core.legalMoves(f.fen) : [], interactive: asking, last: s.at ? squares(f.uci) : null, arrows });
    document.getElementById("om-res").textContent = end ? resultOf(g) : "";
    // The coach's why of the move just played, while the game is in the book.
    const e = noteAt(s.at), say = document.getElementById("om-say");
    say.hidden = !(e && e.note);
    if (e && e.note) say.innerHTML = rich(`**${moveNo(s.at - 1, f.san)}** ${e.note}`);
    const box = document.getElementById("om-moves");
    box.innerHTML = frames.slice(1, s.guess ? s.at + 1 : undefined).map((m, i) =>
      `${i % 2 === 0 ? `<i>${i / 2 + 1}.</i>` : ""}<button class="chip${i + 1 === s.at ? " on" : ""}${noteAt(i + 1) ? " book" : ""}" data-at="${i + 1}">${esc(m.san)}</button>`).join("");
    const on = box.querySelector(".on");
    if (on) box.scrollTop = on.offsetTop - (box.clientHeight - on.offsetHeight) / 2;       // the list scrolls, the page does not
    document.getElementById("om-back").disabled = s.at === 0;
    document.getElementById("om-next").disabled = end;
    if (end) { note(s.guess && s.asked ? `${s.found} of ${s.asked} moves found` : ""); over(); }
    else if (asking) note(`What did ${hero} play?`);
    else note("");
  }
  function over() {
    stop();
    sawGame(`${o.id}:${n}`, s.guess && s.asked ? Math.round((100 * s.found) / s.asked) : 0);
    path.stepDone(AREA, o.id, "masters");
  }
  function go(at) { s.at = Math.max(0, Math.min(list.length, at)); s.tries = 0; draw(); }
  // While you guess, the other side's move comes by itself after yours.
  function reply() {
    if (!live() || !s.guess || s.at >= list.length || mineAt(s.at)) return;
    clearTimeout(s.timer);
    s.timer = setTimeout(() => { s.timer = null; if (live() && s.guess) go(s.at + 1); }, 700);
  }
  function guessed(uci) {
    if (!live() || !s.guess || s.at >= list.length) return;
    const right = list[s.at];
    if (uci.slice(0, 4) === right.slice(0, 4)) {
      if (s.tries === 0) s.found += 1;
      s.asked += 1;
      app.Board.react("good");
      go(s.at + 1);
      return reply();
    }
    s.tries += 1;
    app.Board.react("bad");
    if (s.tries < 2) { draw(); return note("Not that one. One more try."); }
    s.asked += 1;
    const at = s.at;
    draw([{ uci: right, color: BOOK, opacity: 0.9 }]);
    note(`${hero} played ${moveNo(at, frames[at + 1].san)}`);
    clearTimeout(s.timer);
    s.timer = setTimeout(() => { s.timer = null; if (live() && s.guess && s.at === at) { go(at + 1); reply(); } }, 1500);
  }
  function play() {
    if (s.timer) return stop();
    if (s.at >= list.length) s.at = 0;
    document.getElementById("om-play").textContent = "❚❚";
    const tick = () => {
      if (!live()) return;
      if (s.at >= list.length) return stop();
      go(s.at + 1);
      if (s.at >= list.length) return stop();
      s.timer = setTimeout(tick, noteAt(s.at) && noteAt(s.at).note ? 2600 : 1300);
    };
    s.timer = setTimeout(tick, 300);
  }
  document.getElementById("om-back").onclick = () => { stop(); go(s.at - 1); };
  document.getElementById("om-next").onclick = () => {
    stop();
    if (s.guess && s.at < list.length && mineAt(s.at)) { s.asked += 1; go(s.at + 1); reply(); } else go(s.at + 1);
  };
  document.getElementById("om-play").onclick = play;
  document.getElementById("om-out").onclick = () => { stop(); top(); showOpening(o, "masters"); };
  document.getElementById("om-moves").onclick = (e) => { const b = e.target.closest("[data-at]"); if (b) { stop(); go(Number(b.dataset.at)); reply(); } };
  // On a computer the coach speaks beside the board, over the moves. A tablet can be turned while a game is on it.
  const wide = window.matchMedia("(min-width: 960px)"), words = document.getElementById("om-say"), above = words.previousElementSibling;
  const seat = () => {
    if (!words.isConnected) return wide.removeEventListener("change", seat);
    if (wide.matches) document.getElementById("om-moves").before(words); else above.after(words);
  };
  wide.addEventListener("change", seat);
  seat();
  // Guess: the opening is played for you, then you find the moves of the side you are learning. Watch: back to the start.
  document.getElementById("om-mode").onclick = (e) => {
    stop();
    s.guess = !s.guess;
    e.currentTarget.textContent = s.guess ? "Watch" : "Guess";
    e.currentTarget.classList.toggle("quiet", s.guess);
    document.getElementById("om-play").hidden = s.guess;
    document.getElementById("om-dock").classList.toggle("guessing", s.guess);
    s.found = 0; s.asked = 0;
    go(s.guess ? guessFrom : 0);
    reply();
  };
  app.track("opening-master");
  draw();
}

// ------------------------------------------------------------ Play
// The bot's book: in every position of the opening's lines, the other side's moves,
// as often as lines go through them (a marked mistake comes up half as often).
function sparBook(bk) {
  const out = {};
  for (const line of bk.lines) {
    const fens = fensOf(line);
    line.moves.forEach((m, i) => {
      if ((i % 2 === 0) === (bk.o.side === "w")) return;
      const at = fens[i].split(" ").slice(0, 4).join(" ");
      const e = out[at] || (out[at] = {});
      e[m.uci] = (e[m.uci] || 0) + (m.mark ? 0.5 : 1);
    });
  }
  return out;
}
function startGame(o, bk) {
  app.track("opening-play");
  top();
  app.play({ me: o.side, moves: [], book: sparBook(bk), plies: PLIES, course: true, nav: "openings", title: o.name,
    home: { label: "Your games", go: () => { top(); showOpening(o, "games"); } },
    after: (el, game) => afterGame(el, o, bk, game) });
}
// On the screen that ends such a game: where it left the book.
function afterGame(el, o, bk, game) {
  path.stepDone(AREA, o.id, "play");
  const left = leftAt(bk, { me: o.side, ucis: game.moves }, 0);
  if (!left) return;
  const line = left.lines[0];
  el.innerHTML = `<div class="card open-left">
      <div class="open-left-row"><span class="tree-board">${leftPic(left, o.side)}</span><span class="tree-text">${leftText(left)}</span></div>
      ${line && left.kind !== "they" ? `<button class="btn secondary" id="op-after">${left.kind === "you" ? "Learn this line" : "Play this line from memory"}</button>` : ""}
    </div>`;
  const b = el.querySelector("#op-after");
  if (b) b.onclick = () => learn(o, bk, [line], "games");
}
function stepPlay(body) {
  const { o, bk, games } = cur;
  const bot = games.filter((g) => g.bot);
  const w = bot.filter((g) => g.result === "Win").length, d = bot.filter((g) => g.result === "Draw").length, l = bot.length - w - d;
  body.innerHTML = `<div class="card open-card open-play-card">
      <div class="open-big">${cover(o)}</div>
      <button class="btn" id="op-play">Play ${esc(the(o))}</button>
      ${bot.length ? `<div class="open-record"><span class="wdl"><i class="w" style="flex:${w}"></i><i class="d" style="flex:${d}"></i><i class="l" style="flex:${l}"></i></span>
        <span class="muted">${bot.length} game${bot.length === 1 ? "" : "s"} · ${w} won${d ? ` · ${d} drawn` : ""} · ${l} lost</span></div>` : ""}
    </div>`;
  document.getElementById("op-play").onclick = () => startGame(o, bk);
}

// ------------------------------------------------------------ Drill
// The Opening drill on this opening: its variations one after another, and only the line's move plays.
function stepDrill(body) {
  const { o, bk } = cur;
  const lines = bk.lines.slice(0, 4);
  body.innerHTML = `<div class="card open-card open-play-card">
      <div class="line-tiles open-drill-lines">${lines.map((l) => `<span class="line-tile"><span class="tree-board">${ownPic(bk, l)}</span><b class="line-name">${esc(l.name || "")}</b></span>`).join("")}</div>
      <button class="btn" id="op-drill">Drill ${esc(the(o))}</button>
      <p class="muted open-drill-n">${bk.lines.length} variation${bk.lines.length === 1 ? "" : "s"}</p>
    </div>`;
  document.getElementById("op-drill").onclick = () => { top(); app.drill(o.id, o.side); };
}

// ------------------------------------------------------------ Your games
// The picture of where a game left the book: your move in red and the book's in
// blue, or the other side's new move in orange.
function leftPic(left, side) {
  if (left.kind === "you") return pic(left.before, side, null, [[left.played, SLIP], ...left.book.slice(0, 1).map((e) => [e.uci, BOOK])]);
  if (left.kind === "they") return pic(core.fenAfter(left.before, [left.played]), side, squares(left.played), [[left.played, THEIR]]);
  const end = left.moves[left.moves.length - 1];
  return pic(left.before, side, end ? squares(end) : null);
}
// The same in words: your move and the book's with its why, their new move, or how far the book went.
function leftText(left) {
  const dot = (color) => `<span class="open-dot" style="background:${color}"></span>`;
  if (left.kind === "you") {
    const e = left.book[0];
    return `<b class="tree-move">${dot(SLIP)}You: ${esc(moveNo(left.ply, left.san))}</b>
      <b class="tree-move">${dot(BOOK)}Book: ${esc(moveNo(left.ply, e.san))}</b>
      ${e.note ? `<span class="tree-why">${esc(e.note)}</span>` : ""}`;
  }
  if (left.kind === "they") return `<b class="tree-move">${dot(THEIR)}They: ${esc(moveNo(left.ply, left.san))}</b><span class="tree-why">Not in the book</span>`;
  return `<b class="tree-move">${dot("var(--good)")}Book to move ${Math.max(1, Math.ceil(left.ply / 2))}</b>`;
}
// Games that left the book by the same move from the same position: one card. The way out met most
// comes first, and in each the newest game.
function waysOut(games) {
  const out = new Map();
  for (const g of games) {
    const key = [g.left.kind, spot(g.left.before), g.left.played].join("|");
    if (!out.has(key)) out.set(key, []);
    out.get(key).push(g);
  }
  return [...out.values()].sort((a, b) => b.length - a.length);
}

function stepGames(body) {
  const { o, bk, games } = cur;
  if (!games.length) {
    const all = app.games().length;        // you have games, and this opening is in none of them
    body.innerHTML = `<div class="card open-card open-play-card">
        <div class="open-big">${cover(o)}</div>
        ${all ? `<p class="open-none">Not in your ${all === 1 ? "game" : `${all} games`} yet</p>` : ""}
        <button class="btn" id="op-play">Play ${esc(the(o))}</button>
        ${all ? "" : `<button class="btn secondary" id="op-load">Load your games</button>`}
      </div>`;
    document.getElementById("op-play").onclick = () => startGame(o, bk);
    if (!all) document.getElementById("op-load").onclick = () => { top(); app.load(); };
    return;
  }
  const count = (k) => games.filter((g) => g.left.kind === k).length;
  const bar = (k, label, color) => `<div class="open-tally"><b>${count(k)}</b><span>${label}</span><span class="spar-share"><i style="width:${Math.round((100 * count(k)) / games.length)}%;background:${color}"></i></span></div>`;
  const shown = waysOut(games).slice(0, 24);
  body.innerHTML = `<div class="card open-card open-tallies">
      ${bar("you", "You left the book first", SLIP)}${bar("they", "They left it first", THEIR)}${bar("end", "Book to its last move", "var(--good)")}
    </div>
    <div class="open-games">${shown.map((same, i) => {
      const g = same[0];
      const go = g.left.kind === "you" ? "Learn this line" : g.left.kind === "they" ? "Analyse" : "Play this line from memory";
      return `<button class="tree-opt open-game" data-mine="${i}">
        <span class="tree-board">${leftPic(g.left, o.side)}</span>
        <span class="tree-text">${leftText(g.left)}
          <span class="muted open-who">${same.length > 1 ? `${same.length} games, last ` : ""}${esc(g.title)}${g.result ? ` · ${esc(g.result)}` : ""}</span>
          <span class="count">${go} ›</span></span>
      </button>`; }).join("")}</div>
    <h3 class="section">Your lines</h3>${yourLines()}`;
  for (const b of body.querySelectorAll("[data-mine]")) b.onclick = () => {
    const left = shown[Number(b.dataset.mine)][0].left;
    path.stepDone(AREA, o.id, "games");
    if (left.kind === "they" || !left.lines[0]) { top(); return app.analyse(left.moves, o.side === "b"); }
    learn(o, bk, [left.lines[0]], "games");
  };
  wireLines(body);
}

// Under them your lines: the ones your games went into, those you do not know yet
// first, then the ones met most.
function metLines() {
  const met = new Map();
  for (const g of cur.games) {
    const line = g.left.lines[0];
    if (!line) continue;
    const e = met.get(line.id) || { line, n: 0, left: null };
    e.n += 1;
    if (g.left.kind === "you" && !e.left) e.left = g.left;
    met.set(line.id, e);
  }
  return [...met.values()].sort((a, b) => Boolean(known(a.line.id)) - Boolean(known(b.line.id)) || b.n - a.n);
}
function yourLines() {
  const { o, bk } = cur;
  // Where you left the line: the book's move there in blue. Else the move that makes it its own line.
  const picture = (e) => (e.left ? pic(core.fenAfter(e.left.before, [e.left.book[0].uci]), o.side, squares(e.left.book[0].uci), [[e.left.book[0].uci, BOOK]]) : ownPic(bk, e.line));
  return `<div class="line-tiles open-lines">${metLines().map((e) => `<button class="line-tile" data-line="${esc(e.line.id)}">
      <span class="tree-board">${picture(e)}</span>
      <b class="line-name">${esc(e.line.name)}</b>
      <span class="muted open-met">In ${e.n} of your games</span>
      ${lineState(e.line)}
    </button>`).join("")}</div>`;
}
function wireLines(body) {
  const { o, bk } = cur;
  for (const b of body.querySelectorAll("[data-line]")) b.onclick = () => learn(o, bk, bk.lines.filter((l) => l.id === b.dataset.line), "games");
}

// ------------------------------------------------------------ Courses
function stepLines(body) {
  const { o, bk } = cur;
  app.course(body, bk.course, bk.lines, { label: `Back to ${the(o)}`, nav: "openings", go: () => { path.stepDone(AREA, o.id, "lines"); top(); showOpening(o, "lines"); } });
}
