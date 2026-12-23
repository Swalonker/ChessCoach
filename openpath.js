// Openings (Learn menu): one way to learn an opening, from picking it on a board
// to the lines that turn up in your own games (Sebastian, 2026-12-23: "a whole
// system where you can learn openings ... an analysis board at the beginning. You
// can choose which opening you want to learn"). An opening has five steps:
//
//   1 Ideas          the main line with the coach's why, where your pieces go
//                    (your setup, and where masters put each piece), the pawn
//                    structures, the plan of every chapter as a picture, and
//                    the other side's mistakes
//   2 Master games   three classic games in the opening: watch one, or guess the moves
//   3 Play           a game against a bot that answers with the book's moves
//   4 Your games     where each of your games left the book, and the book's move there
//   5 Your lines     the lines that turned up in your games, to learn one by one
//
// The moves, notes and plans are the opening courses' (courses/<id>.json): an
// opening here is a course, or the part of one whose lines start with `key`.
// Learning a line runs the course's own lesson, so what you learn counts there
// too. The master games and the squares counted in them are in
// courses/masters.json (tools/build_masters.mjs). The page's shell is learnpath.js.

import * as core from "./core.js?v=20261223j";
import { Chess } from "./chess.js?v=20261223j";
import { loadCourse, known, shortWait, START } from "./courses.js?v=20261223j";
import { miniArrow } from "./coursesview.js?v=20261223j";
import * as path from "./learnpath.js?v=20261223j";

const V = new URL(import.meta.url).searchParams.get("v") || "";
const AREA = "openings";
const PLIES = 40;        // how far into a game the book is followed, and how long the bot keeps to it
// The book's move (and your ideas), the other side's move, your move off the book, a square that matters.
const BOOK = "#4a8fd6", THEIR = "#e8913a", SLIP = "#d1524b", SPOT = "#e0b93a", STOPPED = "#a89c8a";
const PIECE_NAMES = { N: "Knights", B: "Bishops", R: "Rooks", Q: "Queen", K: "King" };
const PIECE_SIGNS = { N: "♞", B: "♝", R: "♜", Q: "♛", K: "♚" };

// What you can learn. `course` = the course its moves come from, `key` = the moves
// (UCI) its lines start with ("" = the whole course), `line` = the moves that make
// it this opening (several ways in = several lines; the first is its picture),
// `enter` = how many moves of a game must be in the book before the game counts as
// this opening, `main` = the start of the line shown as its main line (else the
// course's first line).
export const OPENINGS = [
  { id: "italian", name: "Italian Game", side: "w", course: "rep-e4", key: "e2e4 e7e5", line: ["e4 e5 Nf3 Nc6 Bc4"], enter: 5 },
  { id: "ruy", name: "Ruy Lopez", side: "w", course: "rep-ruy", key: "", line: ["e4 e5 Nf3 Nc6 Bb5"], enter: 5,
    main: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3" },
  { id: "open-sicilian", name: "Open Sicilian", side: "w", course: "rep-open-sicilian", key: "", line: ["e4 c5 Nf3"], enter: 3 },
  { id: "alapin", name: "Alapin Sicilian", side: "w", course: "rep-e4", key: "e2e4 c7c5", line: ["e4 c5 c3"], enter: 3 },
  { id: "london", name: "London System", side: "w", course: "rep-london", key: "", line: ["d4 d5 Bf4", "d4 Nf6 Bf4"], enter: 3 },
  { id: "queens-gambit", name: "Queen's Gambit", side: "w", course: "rep-d4", key: "d2d4 d7d5", line: ["d4 d5 c4"], enter: 3 },
  { id: "english", name: "English Opening", side: "w", course: "rep-english", key: "", line: ["c4"], enter: 1 },
  { id: "e5", name: "1...e5", side: "b", course: "rep-e5", key: "", line: ["e4 e5"], enter: 2 },
  { id: "accelerated-dragon", name: "Accelerated Dragon", side: "b", course: "sicilian-dragon", key: "", line: ["e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6", "e4 c5"], enter: 2 },
  { id: "french", name: "French Defence", side: "b", course: "rep-french", key: "", line: ["e4 e6 d4 d5", "e4 e6"], enter: 2 },
  { id: "caro", name: "Caro-Kann", side: "b", course: "rep-caro", key: "", line: ["e4 c6 d4 d5", "e4 c6"], enter: 2 },
  { id: "scandi", name: "Scandinavian", side: "b", course: "rep-scandi", key: "", line: ["e4 d5 exd5 Qxd5", "e4 d5"], enter: 2 },
  { id: "kid", name: "King's Indian", side: "b", course: "rep-kid", key: "", line: ["d4 Nf6 c4 g6 Nc3 Bg7", "d4 Nf6 c4 g6"], enter: 4 },
  { id: "nimzo", name: "Nimzo-Indian", side: "b", course: "rep-qgd", key: "d2d4 g8f6 c2c4 e7e6 b1c3", line: ["d4 Nf6 c4 e6 Nc3 Bb4"], enter: 6 },
  { id: "qgd", name: "Queen's Gambit Declined", side: "b", course: "rep-qgd", key: "d2d4 g8f6 c2c4 e7e6 g1f3", line: ["d4 Nf6 c4 e6 Nf3 d5", "d4 d5 c4 e6"], enter: 6 },
];
const STEPS = [["ideas", "Ideas"], ["masters", "Master games"], ["play", "Play"], ["games", "Your games"], ["lines", "Your lines"]];
// What the first moves are called, where no opening of the page has started yet.
const FIRST_NAMES = { "e4": "King's Pawn", "d4": "Queen's Pawn", "c4": "English Opening", "Nf3": "Réti Opening", "e4 e5": "Open Game", "e4 e5 Nf3": "King's Knight Opening",
  "e4 e5 Nf3 Nc6": "King's Knight Opening", "e4 c5": "Sicilian Defence", "e4 e6": "French Defence", "e4 c6": "Caro-Kann", "e4 d5": "Scandinavian",
  "d4 d5": "Queen's Pawn Game", "d4 Nf6": "Indian Defence", "d4 Nf6 c4": "Indian Defence", "d4 Nf6 c4 e6": "Indian Defence" };

let app = null;        // what app.js hands in (openingDeps there)
let masters = null;    // Promise of courses/masters.json
const built = new Map();   // opening id -> Promise of its book (see book())
let pick = null;       // the pick board: { moves: [{uci, san, fen}], flipped }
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
  const board = new Chess(), out = [];
  for (const san of sans.split(" ").filter(Boolean)) {
    const m = board.move(san);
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
    const board = new Chess(), fens = [board.fen()];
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
  const board = new Chess(), fens = [board.fen()], ucis = [], sans = [];
  let last = 0;
  for (let k = 0; k < moves.length && k < PLIES; k++) {
    let m = null;
    try { m = g.ucis ? step(board, moves[k]) : board.move(moves[k]); } catch (err) { m = null; }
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
const pickFen = () => (pick.moves.length ? pick.moves[pick.moves.length - 1].fen : START);
// How an opening stands to the moves on the pick board: "in" (they are its moves),
// "to" (they still lead there), "" (they left it).
function standing(o) {
  const mine = pick.moves.map((m) => m.uci);
  let best = "";
  for (const w of waysOf(o)) {
    const n = Math.min(w.length, mine.length);
    if (!w.slice(0, n).every((m, i) => m.uci === mine[i])) continue;
    if (mine.length >= w.length) return "in";
    best = "to";
  }
  return best;
}
function mountPick() {
  app.Board.mount({ fen: pickFen(), legal: [], flipped: pick.flipped, last: null, interactive: false, onMove: pickMoved });
}

/** deps: openingDeps() in app.js. `id` opens that opening (and `at` one of its steps), else the page to pick one. */
export function showOpenings(deps, id, at) {
  app = deps;
  const o = id ? byId(id) : null;
  if (o) return showOpening(o, at);
  seq += 1;
  cur = null;
  if (!pick) pick = { moves: [], flipped: false };
  app.setNav("openings");
  app.track("view-openings");
  // The openings you started come first, the one you touched last in front.
  const when = new Map(path.started(AREA).map((p) => [p.id, p.t]));
  const tile = (x) => {
    const p = path.progress(AREA, x.id);
    return { id: x.id, name: x.name, sub: written(waysOf(x)[0]), pic: cover(x), tag: p.done.length ? `${p.done.length} of ${STEPS.length}` : "" };
  };
  const group = (title, side) => `<h3 class="section">${title}</h3>${path.tiles(OPENINGS.filter((x) => x.side === side)
    .sort((a, b) => (when.get(b.id) || 0) - (when.get(a.id) || 0)).map(tile))}`;
  app.view.innerHTML = `<div class="path-pick with-board open-pick">
    <div class="path-pick-board">
      <div class="open-pick-head"><h2>Openings${app.newTag("openings-path")}</h2><p class="open-pick-name" id="op-name"></p></div>
      <div class="board-wrap">
        <div id="board"></div>
        <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
      </div>
      <div class="open-trunk" id="op-trunk"></div>
      <div class="open-go" id="op-go"></div>
    </div>
    <div class="open-lists" id="op-lists">
      ${group("White", "w")}
      ${group("Black", "b")}
      <button class="btn quiet" id="op-courses">All opening courses</button>
    </div>
  </div>`;
  mountPick();
  path.wirePick(document.getElementById("op-lists"), (pid) => { top(); showOpening(byId(pid)); });
  document.getElementById("op-trunk").onclick = (e) => {
    const b = e.target.closest("[data-at]");
    if (b) { pick.moves = pick.moves.slice(0, Number(b.dataset.at)); drawPick(); }
    else if (e.target.closest("[data-flip]")) { pick.flipped = !pick.flipped; mountPick(); drawPick(); }
  };
  document.getElementById("op-go").onclick = (e) => {
    const b = e.target.closest("[data-open]");
    if (b) { top(); showOpening(byId(b.dataset.open)); }
  };
  document.getElementById("op-courses").onclick = () => { top(); app.courses(); };
  drawPick();
}

function pickMoved(uci) {
  const board = new Chess(pickFen());
  let m = null;
  try { m = step(board, uci); } catch (err) { m = null; }
  if (m) pick.moves.push({ uci: m.from + m.to + (m.promotion || ""), san: m.san, fen: board.fen() });
  drawPick();
}

function drawPick() {
  if (!document.getElementById("op-trunk")) return;
  const fen = pickFen(), n = pick.moves.length, last = n ? pick.moves[n - 1] : null;
  const stand = OPENINGS.map((o) => [o, standing(o)]);
  // Blue arrows: the moves from here that lead to an opening of the page.
  const next = new Set();
  for (const [o, s] of stand) {
    if (s !== "to") continue;
    for (const w of waysOf(o)) if (w.length > n && w.slice(0, n).every((m, i) => m.uci === pick.moves[i].uci)) next.add(w[n].uci);
  }
  app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: last ? squares(last.uci) : null,
    arrows: [...next].slice(0, 6).map((uci) => ({ uci, color: BOOK, opacity: 0.8 })) });
  // Its name: the opening of the page the moves are deepest in, else what the first moves are called.
  const inside = stand.filter(([, s]) => s === "in").map(([o]) => o);
  const depth = (o) => Math.max(...waysOf(o).filter((w) => w.length <= n && w.every((m, i) => m.uci === pick.moves[i].uci)).map((w) => w.length));
  const deepest = inside.slice().sort((a, b) => depth(b) - depth(a))[0], said = pick.moves.map((m) => m.san);
  let name = deepest && depth(deepest) > 2 ? deepest.name : "";
  for (let k = n; k > 0 && !name; k--) name = FIRST_NAMES[said.slice(0, k).join(" ")] || "";
  document.getElementById("op-name").textContent = name || (deepest ? deepest.name : "");
  document.getElementById("op-trunk").innerHTML = `${n ? `<button class="chip" data-at="0">Start</button>` : ""}${pick.moves.map((m, i) =>
    `<button class="chip${i === n - 1 ? " on" : ""}" data-at="${i + 1}">${esc(moveNo(i, m.san))}</button>`).join("")}
    <button class="chip open-flip" data-flip="1" aria-label="Flip the board">⇅</button>`;
  document.getElementById("op-go").innerHTML = inside.sort((a, b) => depth(b) - depth(a)).map((o, i) =>
    `<button class="btn${i ? " secondary" : ""}" data-open="${o.id}">Learn ${esc(the(o))} <span class="open-as">as ${sideName(o.side)}</span> &#8250;</button>`).join("");
  for (const b of document.querySelectorAll("#op-lists [data-path-pick]")) {
    const s = (stand.find(([o]) => o.id === b.dataset.pathPick) || [])[1];
    b.classList.toggle("on", n > 0 && Boolean(s));
    b.classList.toggle("off", n > 0 && !s);
  }
}

// ------------------------------------------------------------ one opening
async function showOpening(o, at) {
  const mine = ++seq;
  app.setNav("openings", { sub: o.id });
  app.track("opening-path");
  const p = path.progress(AREA, o.id);
  const open = STEPS.some(([s]) => s === at) ? at : STEPS.some(([s]) => s === p.at) ? p.at : "ideas";
  app.view.innerHTML = `<div class="path open-path"><p class="muted">Loading…</p></div>`;
  let bk, all;
  try { [bk, all] = await Promise.all([book(o), loadMasters()]); } catch (err) {
    if (mine === seq && app.view.querySelector(".open-path")) { app.toast("That opening could not load. Check your connection and try again."); showOpenings(app); }
    return;
  }
  if (mine !== seq || !app.view.querySelector(".open-path")) return;     // you went elsewhere meanwhile
  cur = { o, bk, at: open, data: all[o.id] || { games: [], heat: null, n: 0 }, games: myGames(bk) };
  drawOpening();
}

// The picture of each step.
function stepList() {
  const { o, bk, data, games } = cur, p = path.progress(AREA, o.id);
  const main = bk.main, fens = fensOf(main), at = (k) => Math.min(main.moves.length, k);
  const move = (k) => { const m = main.moves[k - 1]; return pic(fens[k], o.side, squares(m.uci), [[m.uci, (k % 2 === 1) === (o.side === "w") ? BOOK : THEIR]]); };
  const g = data.games[0], off = games.find((x) => x.left.kind !== "end");
  const pics = {
    ideas: move(at(o.side === "w" ? 9 : 10)),
    masters: g ? pic(core.fenAfter(START, movesOf(g).slice(0, 36)), o.side) : pic(fens[at(16)], o.side),
    play: cover(o),
    games: off ? leftPic(off.left, o.side) : pic(fens[at(8)], o.side),
    lines: move(at(o.side === "w" ? 13 : 14)),
  };
  return STEPS.map(([id, name]) => ({ id, name, pic: pics[id], done: p.done.includes(id) }));
}

function drawOpening() {
  const { o } = cur;
  app.view.innerHTML = path.shell({ back: "Openings", pic: cover(o), eyebrow: `You are ${sideName(o.side)}`, title: o.name, steps: stepList(), at: cur.at });
  app.view.querySelector(".path").classList.add("open-path");
  path.wireShell(app.view, openStep, () => { top(); showOpenings(app); });
  drawStep();
}
function openStep(id) {
  cur.at = id;
  path.drawSteps(app.view, stepList(), id, openStep);
  drawStep();
}
function finish(id) {
  path.stepDone(AREA, cur.o.id, id);
  const i = STEPS.findIndex(([s]) => s === id);
  if (STEPS[i + 1]) { top(); openStep(STEPS[i + 1][0]); }
  else path.drawSteps(app.view, stepList(), cur.at, openStep);
}
// "Next: <step>" at the end of a step's body.
function nextRow(id) {
  const i = STEPS.findIndex(([s]) => s === id);
  return STEPS[i + 1] ? path.nextButton(STEPS[i + 1][1]) : "";
}
function wireNext(id) {
  const b = document.getElementById("path-next");
  if (b) b.onclick = () => finish(id);
}
function drawStep() {
  const body = document.getElementById("path-body");
  if (!body) return;
  path.stepAt(AREA, cur.o.id, cur.at);
  ({ ideas: stepIdeas, masters: stepMasters, play: stepPlay, games: stepGames, lines: stepLines })[cur.at](body);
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
  const board = new Chess(), from = {};
  for (const f of "abcdefgh") { from[f + "1"] = f + "1"; from[f + "8"] = f + "8"; }
  for (const m of line.moves.slice(0, plies)) {
    const mv = step(board, m.uci);
    delete from[mv.to];
    if (from[mv.from]) { from[mv.to] = from[mv.from]; delete from[mv.from]; }
    if (mv.flags.includes("k") || mv.flags.includes("q")) {
      const r = mv.to[1], [a, b] = mv.flags.includes("k") ? ["h" + r, "f" + r] : ["a" + r, "d" + r];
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
function lineFrames(line, side) {
  const fens = fensOf(line), frames = [{ fen: fens[0], label: "Start", caption: "" }];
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
// A board that plays itself, in this page's colours. Its move chips stay on one row
// that follows the move, and it keeps room for its longest words (the coach's why
// under the buttons), so nothing below it jumps while it plays.
function playBoard(el, side, frames) {
  app.miniBoard(el, { orientation: side, frames, ink: { best: BOOK, reply: THEIR } });
  const controls = el.querySelector(".replay"), cap = el.querySelector(".mini-caption");
  if (cap) {
    const now = cap.innerHTML, was = cap.offsetHeight;
    let h = 0;
    for (const f of frames) { cap.innerHTML = rich(f.caption || ""); h = Math.max(h, cap.offsetHeight); }
    cap.innerHTML = now;
    if (h) el.style.minHeight = `${el.offsetHeight - was + h}px`;
  }
  if (!controls) return;
  const follow = () => {
    const row = controls.querySelector(".moves"), chip = row && row.querySelector(".chip.current");
    if (chip) row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  };
  if ("MutationObserver" in window) new MutationObserver(follow).observe(controls, { childList: true });
  follow();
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
    <div class="card open-card chapters">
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
  </div>${nextRow("ideas")}`;
  playBoard(document.getElementById("op-main"), o.side, lineFrames(main, o.side));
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
  wireNext("ideas");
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
  if (!data.games.length) { body.innerHTML = `<div class="card"><p class="muted">No games here yet.</p></div>${nextRow("masters")}`; return wireNext("masters"); }
  body.innerHTML = `<div class="open-games">${data.games.map((g, i) => {
    const s = seen[`${o.id}:${i}`], list = movesOf(g), n = Math.min(list.length, 36);
    return `<button class="tree-opt open-game" data-game="${i}">
      <span class="tree-board">${pic(core.fenAfter(START, list.slice(0, n)), o.side, squares(list[n - 1]))}</span>
      <span class="tree-text"><b class="tree-move">${esc(g.w)} – ${esc(g.b)}</b>
        <span class="tree-why">${esc(g.at)}</span>
        <span class="tree-why">${resultOf(g)} · ${Math.ceil(list.length / 2)} moves</span>
        ${s !== undefined ? `<span class="count done">✓${s ? ` ${s}% found` : ""}</span>` : `<span class="count">Watch ›</span>`}</span>
    </button>`; }).join("")}</div>${nextRow("masters")}`;
  for (const b of body.querySelectorAll("[data-game]")) b.onclick = () => { top(); showMaster(Number(b.dataset.game)); };
  wireNext("masters");
}

// One master game on the big board. Watch it, or guess the moves of the side you
// are learning: a right guess plays on, a second miss shows the move.
function showMaster(n) {
  const mine = ++seq;
  const { o, bk, data } = cur, g = data.games[n], list = movesOf(g), hero = o.side === "w" ? g.w : g.b;
  const frames = [{ fen: START }];
  { const board = new Chess();
    for (const uci of list) { const m = step(board, uci); frames.push({ fen: board.fen(), uci, san: m.san }); } }
  // The book's note on a move, where the game is in the book; and how far it follows the book.
  const noteAt = (k) => { const e = k > 0 ? (bk.pos.get(spot(frames[k - 1].fen)) || new Map()).get(list[k - 1]) : null; return e || null; };
  let bookEnd = 0;
  for (let k = 1; k <= list.length && k <= PLIES; k++) if (bk.through.has(spot(frames[k].fen))) bookEnd = k;
  // Guessing starts after the opening: those moves are played for you.
  const guessFrom = Math.max(bookEnd, Math.min(16, list.length - 10));
  const s = { at: 0, guess: false, found: 0, asked: 0, tries: 0, timer: null };
  const mineAt = (k) => (k % 2 === 0) === (o.side === "w");
  app.setNav("openings", { deep: true });
  document.getElementById("app").dataset.view = "puzzle";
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
      <button class="btn quiet" id="om-back" aria-label="Back one move">&#8249;</button>
      <button class="btn quiet" id="om-next" aria-label="Forward one move">&#8250;</button>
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

// ------------------------------------------------------------ 3 Play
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
    </div>${bot.length ? nextRow("play") : ""}`;
  document.getElementById("op-play").onclick = () => startGame(o, bk);
  wireNext("play");
}

// ------------------------------------------------------------ 4 Your games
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
function stepGames(body) {
  const { o, bk, games } = cur;
  if (!games.length) {
    body.innerHTML = `<div class="card open-card open-play-card">
        <div class="open-big">${cover(o)}</div>
        <button class="btn" id="op-play">Play ${esc(the(o))}</button>
        <button class="btn secondary" id="op-load">Load your games</button>
      </div>`;
    document.getElementById("op-play").onclick = () => startGame(o, bk);
    document.getElementById("op-load").onclick = () => { top(); app.load(); };
    return;
  }
  const count = (k) => games.filter((g) => g.left.kind === k).length;
  const bar = (k, label, color) => `<div class="open-tally"><b>${count(k)}</b><span>${label}</span><span class="spar-share"><i style="width:${Math.round((100 * count(k)) / games.length)}%;background:${color}"></i></span></div>`;
  const shown = games.slice(0, 24);
  body.innerHTML = `<div class="card open-card open-tallies">
      ${bar("you", "You left the book first", SLIP)}${bar("they", "They left it first", THEIR)}${bar("end", "Book to its last move", "var(--good)")}
    </div>
    <div class="open-games">${shown.map((g, i) => {
      const go = g.left.kind === "you" ? "Learn this line" : g.left.kind === "they" ? "Analyse" : "Play this line from memory";
      return `<button class="tree-opt open-game" data-mine="${i}">
        <span class="tree-board">${leftPic(g.left, o.side)}</span>
        <span class="tree-text">${leftText(g.left)}
          <span class="muted open-who">${esc(g.title)}${g.result ? ` · ${esc(g.result)}` : ""}</span>
          <span class="count">${go} ›</span></span>
      </button>`; }).join("")}</div>${nextRow("games")}`;
  for (const b of body.querySelectorAll("[data-mine]")) b.onclick = () => {
    const left = shown[Number(b.dataset.mine)].left;
    path.stepDone(AREA, o.id, "games");
    if (left.kind === "they" || !left.lines[0]) { top(); return app.analyse(left.moves, o.side === "b"); }
    learn(o, bk, [left.lines[0]], "games");
  };
  wireNext("games");
}

// ------------------------------------------------------------ 5 Your lines
// The lines your games went into, the ones you do not know yet first, then the
// ones met most. Without games: the first line of each chapter, to start from.
function stepLines(body) {
  const { o, bk, games } = cur;
  const met = new Map();
  for (const g of games) {
    const line = g.left.lines[0];
    if (!line) continue;
    const e = met.get(line.id) || { line, n: 0, left: null };
    e.n += 1;
    if (g.left.kind === "you" && !e.left) e.left = g.left;
    met.set(line.id, e);
  }
  let list = [...met.values()].sort((a, b) => Boolean(known(a.line.id)) - Boolean(known(b.line.id)) || b.n - a.n);
  const fromGames = list.length > 0;
  if (!fromGames) {
    const seen = new Set();
    list = bk.lines.filter((l) => !bk.course.chapters[l.chapter].punish && !seen.has(l.chapter) && seen.add(l.chapter)).slice(0, 6).map((line) => ({ line, n: 0, left: null }));
  }
  // Where you left the line: the book's move there in blue. Else the move that makes it its own line.
  const picture = (e) => (e.left ? pic(core.fenAfter(e.left.before, [e.left.book[0].uci]), o.side, squares(e.left.book[0].uci), [[e.left.book[0].uci, BOOK]]) : ownPic(bk, e.line));
  body.innerHTML = `<div class="line-tiles open-lines">${list.map((e, i) => `<button class="line-tile" data-line="${i}">
      <span class="tree-board">${picture(e)}</span>
      <b class="line-name">${esc(e.line.name)}</b>
      ${e.n ? `<span class="muted open-met">In ${e.n} of your games</span>` : ""}
      ${lineState(e.line)}
    </button>`).join("")}</div>
    ${fromGames ? "" : `<button class="btn secondary" id="op-play">Play ${esc(the(o))}</button>`}`;
  for (const b of body.querySelectorAll("[data-line]")) b.onclick = () => {
    path.stepDone(AREA, o.id, "lines");
    learn(o, bk, [list[Number(b.dataset.line)].line], "lines");
  };
  const play = document.getElementById("op-play");
  if (play) play.onclick = () => startGame(o, bk);
}
