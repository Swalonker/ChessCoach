// The Analysis board (Train menu): play the moves of both sides. The page names
// the opening, lists the book moves from here, runs Stockfish on the position
// and has the coach say what to do next: the course note when one of the
// courses goes through the position, otherwise the engine's move in words.
//
// Data: courses/openings.json, built by tools/build_board.mjs (opening names
// from the Lichess list, the course moves and plans). app.js hands in what the
// page needs (see showBoard).

import * as core from "./core.js?v=2026123131m";
import { Chess } from "./chess.js?v=2026123131m";
import { Position } from "./position.js?v=2026123131m";
import { british } from "./pieces.js?v=2026123131m";
import { ideas } from "./advice.js?v=2026123131m";
import { faceImg } from "./coaches.js?v=2026123131m";
import { pick as bookPick, bookOf } from "./principles.js?v=2026123131m";
import { START, fenFrom, read } from "./pasted.js?v=2026123131m";

const V = "2026123131m";
const KEY = "chess-coach.board";             // { moves: [uci...], at, flipped, opening, start, title, game }
const QUICK = 60000, DEEP = 600000;          // engine nodes: a first look, then a longer one
const LINES = 3;                             // engine moves shown
const BOOK = 4;                              // book moves the picked opening looks through
const FORK = 5, LOW = 3;                     // rows of the move tree's fork (LOW: in a low window); more sit behind "+N more"
const ROW = 26, GAP = 4;                     // a fork row and the space between two, in px (as in style.css)
const WIDE = 9;                              // book moves in the fork once "+N more" is open
const GUIDE = "#84a9c8";                     // arrows of the opening picked in the list

// The openings in the Analysis board's picker: label, side, main line (SAN), and
// the Lichess names that belong to it ("*x" = contains x, else starts with x).
const OPENINGS = [
  { id: "italian", label: "Italian Game", side: "w", line: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6", names: ["Italian Game"] },
  { id: "ruy", label: "Ruy Lopez", side: "w", line: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3", names: ["Ruy Lopez"] },
  { id: "scotch", label: "Scotch Game", side: "w", line: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4", names: ["Scotch Game"] },
  { id: "evans", label: "Evans Gambit", side: "w", line: "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O", names: ["Italian Game: Evans Gambit"] },
  { id: "vienna", label: "Vienna Game", side: "w", line: "e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4 O-O", names: ["Vienna Game"] },
  { id: "kings-gambit", label: "King's Gambit", side: "w", line: "e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6 d4 d6 Nd3 Nxe4", names: ["King's Gambit"] },
  { id: "london", label: "London System", side: "w", line: "d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3", names: ["*London System"] },
  { id: "queens-gambit", label: "Queen's Gambit", side: "w", line: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6", names: ["Queen's Gambit"] },
  { id: "catalan", label: "Catalan Opening", side: "w", line: "d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6 Qxc4 b5", names: ["Catalan Opening"] },
  { id: "english", label: "English Opening", side: "w", line: "c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6 Nf3 Nc6 O-O Be7", names: ["English Opening"] },
  { id: "reti", label: "Réti Opening", side: "w", line: "Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7 O-O O-O b3 c5", names: ["Réti Opening", "Zukertort Opening", "English Opening: Agincourt Defense"] },
  { id: "najdorf", label: "Sicilian Najdorf", side: "b", line: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O", names: ["Sicilian Defense: Najdorf"] },
  { id: "dragon", label: "Sicilian Dragon", side: "b", line: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7", names: ["Sicilian Defense: Dragon Variation"] },
  { id: "accelerated-dragon", label: "Accelerated Dragon", side: "b", line: "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 d6 f3 Bd7", names: ["Sicilian Defense: Accelerated Dragon", "Sicilian Defense: Dragon Variation, Accelerated Dragon"] },
  { id: "french", label: "French Defence", side: "b", line: "e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5", names: ["French Defense"] },
  { id: "caro", label: "Caro-Kann Defence", side: "b", line: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7", names: ["Caro-Kann Defense"] },
  { id: "scandinavian", label: "Scandinavian Defence", side: "b", line: "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5", names: ["Scandinavian Defense"] },
  { id: "petrov", label: "Petrov's Defence", side: "b", line: "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7", names: ["Petrov's Defense", "Russian Game"] },
  { id: "two-knights", label: "Two Knights Defence", side: "b", line: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6", names: ["Italian Game: Two Knights Defense"] },
  { id: "pirc", label: "Pirc Defence", side: "b", line: "e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6", names: ["Pirc Defense"] },
  { id: "alekhine", label: "Alekhine Defence", side: "b", line: "e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7", names: ["Alekhine Defense"] },
  { id: "qgd", label: "Queen's Gambit Declined", side: "b", line: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6", names: ["Queen's Gambit Declined"] },
  { id: "slav", label: "Slav Defence", side: "b", line: "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O", names: ["Slav Defense"] },
  { id: "nimzo", label: "Nimzo-Indian Defence", side: "b", line: "d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O", names: ["Nimzo-Indian Defense"] },
  { id: "queens-indian", label: "Queen's Indian Defence", side: "b", line: "d4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb4+ Bd2 Be7", names: ["Queen's Indian Defense"] },
  { id: "kid", label: "King's Indian Defence", side: "b", line: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7", names: ["King's Indian Defense"] },
  { id: "grunfeld", label: "Grünfeld Defence", side: "b", line: "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5", names: ["Grünfeld Defense"] },
  { id: "benoni", label: "Benoni Defence", side: "b", line: "d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7", names: ["Benoni Defense"] },
  { id: "dutch", label: "Dutch Defence", side: "b", line: "d4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6", names: ["Dutch Defense"] },
];

const fits = (name, pats) => Boolean(name) && pats.some((p) => (p.startsWith("*") ? name.includes(p.slice(1)) : name.startsWith(p)));
const picked = () => OPENINGS.find((o) => o.id === b.opening) || null;
const lines = new Map();
// The picked opening's main line as moves: [{uci, san}].
function lineOf(o) {
  if (!lines.has(o.id)) {
    const board = new Position();
    lines.set(o.id, o.line.split(" ").map((san) => { const m = board.move(san); return { uci: m.from + m.to + (m.promotion || ""), san: m.san }; }));
  }
  return lines.get(o.id);
}

let app = null;       // what the page needs from app.js, see showBoard
let data = null;      // Promise of courses/openings.json
let engine = null;    // a Stockfish of its own, so the page never waits behind game analysis
let b = null;         // { moves: [{uci, san, fen}], at, flipped, opening, start: where the moves begin, game: the moves of a pasted one, title }
let seen = 0;         // which position the engine is busy with
let result = null;    // { fen, lines, deep } for the position on the board
let loaded = null;    // the data once it is in, for words() (which must not wait for it)

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const bold = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const squares = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);
const fenAt = (k) => (k > 0 ? b.moves[k - 1].fen : b.start);
const fenNow = () => fenAt(b.at);
const here = () => Boolean(document.getElementById("an-board"));

// The same hash as tools/build_board.mjs: keep the two equal.
function hash(text) {
  let x = 0x811c9dc5, y = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    x = Math.imul(x ^ c, 0x01000193) >>> 0;
    y = Math.imul(y ^ c, 0x5bd1e995) >>> 0;
    y ^= y >>> 13;
  }
  return x.toString(36) + "." + (y >>> 8).toString(36);
}
export const keyOf = (fen) => hash(fen.split(" ").slice(0, 3).join(" "));

function loadData() {
  if (!data) data = fetch(new URL(`./courses/openings.json?v=${V}`, import.meta.url))
    .then((res) => { if (!res.ok) throw new Error(`openings: ${res.status}`); return res.json(); })
    .then((d) => { loaded = d; return d; })
    .catch((err) => { data = null; throw err; });
  return data;
}

// ------------------------------------------------------------ the moves
// The board as it was left, or (`given`) the moves another page hands in.
function restore(given) {
  let saved = given || {};
  if (!given) try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { /* start fresh */ }
  const text = (part) => (typeof saved[part] === "string" ? saved[part] : ""), start = fenFrom(text("start")) || START;
  const played = (list) => {
    const board = new Position(start), moves = [];
    for (const uci of Array.isArray(list) ? list : []) {
      let m = null;
      try { m = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch (err) { break; }
      if (!m) break;
      moves.push({ uci, san: m.san, fen: board.fen() });
    }
    return moves;
  };
  const out = { moves: played(saved.moves), at: 0, flipped: Boolean(saved.flipped), opening: text("opening"), start, title: text("title"), game: played(saved.game) };
  out.at = Math.max(0, Math.min(out.moves.length, Number.isInteger(saved.at) ? saved.at : out.moves.length));
  return out;
}
/** Puts { moves, flipped } on the board before it is shown: a game another page wants looked at. */
export function setMoves(given) {
  b = restore(given);
  save();
}
function save() {
  const { at, flipped, opening, start, title, game } = b, list = (moves) => moves.map((m) => m.uci);
  try {
    localStorage.setItem(KEY, JSON.stringify({ moves: list(b.moves), at, flipped, opening,
      ...(start !== START && { start }), ...(title && { title }), ...(game.length && { game: list(game) }) }));
  } catch (err) { /* a convenience */ }
}

function play(uci) {
  const fen = fenNow();
  if (b.moves[b.at] && b.moves[b.at].uci === uci) { b.at += 1; return true; }
  const board = new Position(fen);
  let m = null;
  try { m = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || "q" }); } catch (err) { return false; }
  if (!m) return false;
  b.moves = b.moves.slice(0, b.at);
  b.moves.push({ uci: m.from + m.to + (m.promotion || ""), san: m.san, fen: board.fen() });
  b.at += 1;
  rejoin();
  return true;
}
// Back on the path of a pasted game, the rest of it lies ahead again, whatever you have tried from there. Moves that go on
// behind its end stay.
function rejoin() {
  const same = (upTo) => b.game.slice(0, upTo).every((m, i) => b.moves[i] && b.moves[i].uci === m.uci);
  if (b.at <= b.game.length && same(b.at) && !same(b.game.length)) b.moves = b.game;
}

// ------------------------------------------------------------ the page
// A window too low for five rows and the whole board: three rows. (On a phone beside the list of openings, on a computer it always is.)
let measured = 0;
function measure() {
  measured = window.innerWidth;
  const wide = measured >= 960;
  low = wide ? window.innerHeight < 960 : measured < 700 && window.innerHeight < measured + 382;
  return low ? (wide ? "laptop" : "low") : "";
}
// Again when a tablet is turned or the window pulled. The address bar of a phone, which slides away while you scroll, is no new size.
window.addEventListener("resize", () => {
  if (!here() || (window.innerWidth === measured && measured < 960)) return;
  const before = low, room = measure(), page = document.getElementById("an-board");
  page.classList.toggle("laptop", room === "laptop");
  page.classList.toggle("low", room === "low");
  if (low !== before) tree();
});
/** deps: { view, setNav, Board, toast, track, newTag, MINE, THEIRS, openCourse(id), yours(names), waitChip(text), gameByLink(link, say, then) } */
export function showBoard(deps) {
  app = deps;
  if (!b) b = restore();
  app.setNav("board");
  document.getElementById("app").dataset.view = "puzzle";
  app.track("view-board");
  const room = measure();
  const option = (o) => `<option value="${o.id}"${o.id === b.opening ? " selected" : ""}>${esc(o.label)}</option>`;
  app.view.innerHTML = `<div class="puzzle analysis-board ${room}" id="an-board"><div class="stage">
    <div class="an-top"><select class="an-pick" id="an-opening" aria-label="Opening">
      <option value="">Free play</option>
      <optgroup label="White">${OPENINGS.filter((o) => o.side === "w").map(option).join("")}</optgroup>
      <optgroup label="Black">${OPENINGS.filter((o) => o.side === "b").map(option).join("")}</optgroup>
    </select><span class="an-io"><button class="an-paste" id="an-paste">Paste${app.newTag("board-paste")}</button><button class="an-paste" id="an-share">Share${app.newTag("board-share")}</button></span></div>
    <div class="an-tree" id="an-tree"></div>
    <div class="board-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    </div><div class="side"><div class="scroll">
    <div class="card prompt">
      <p class="eyebrow" id="an-eco"></p>
      <h2 id="an-name"></h2>
      <p class="an-variation" id="an-variation"></p>
      <div class="course-coach" id="an-coach" hidden>
        <div class="course-who"><span class="q-face course-face">${faceImg()}</span><p class="course-move" id="an-to-move"></p></div>
        <div class="walk-say an-say" id="an-say"></div>
        <div class="an-champ" id="an-champ" hidden></div>
        <div class="an-course" id="an-course"></div>
      </div>
    </div>
    <div class="card an-card">
      <p class="eyebrow">Stockfish</p>
      <div class="an-lines" id="an-lines"></div>
    </div>
    </div><div class="dock"><div><div class="pair an-dock">
      <button class="btn quiet" id="an-back" data-key="-1" aria-label="Back">&#8249;</button>
      <button class="btn quiet" id="an-next" data-key="1" aria-label="Forward">&#8250;</button>
      <button class="btn quiet" id="an-flip">Flip</button>
      <button class="btn quiet" id="an-reset">Reset</button>
    </div></div></div></div></div>`;
  app.Board.mount({ fen: fenNow(), legal: [], flipped: b.flipped, last: null, interactive: false, onMove: moved });
  document.getElementById("an-back").onclick = () => go(b.at - 1);
  document.getElementById("an-next").onclick = () => go(b.at + 1);
  document.getElementById("an-flip").onclick = () => {
    b.flipped = !b.flipped;
    save();
    app.Board.mount({ fen: fenNow(), legal: [], flipped: b.flipped, last: null, interactive: false, onMove: moved });
    draw();
  };
  document.getElementById("an-reset").onclick = () => {
    const { moves, at, start, title, game } = b, back = gone;
    if (moves.length || start !== START) { clear(); gone = { moves, at, start, title, game }; return go(0); }
    if (back) { Object.assign(b, back); go(back.at); }
  };
  document.getElementById("an-opening").onchange = (e) => pickOpening(e.target.value);
  document.getElementById("an-paste").onclick = fromClipboard;
  document.getElementById("an-share").onclick = share;
  const pick = (e) => {
    const btn = e.target.closest("[data-uci]");
    if (btn && play(btn.dataset.uci)) { save(); draw(); }
  };
  document.getElementById("an-tree").onclick = (e) => {
    const node = e.target.closest("[data-at]");
    if (node) return go(Number(node.dataset.at));
    if (e.target.closest("[data-more]")) { treeOpen = fenNow(); return tree(); }
    if (e.target.closest("[data-less]")) { treeOpen = ""; return tree(); }
    if (e.target.closest("[data-fold]")) {
      treeFolded = !treeFolded;
      try { localStorage.setItem(FOLD_KEY, treeFolded ? "1" : ""); } catch (err) { /* this visit only */ }
      treeAt = "";
      return tree();
    }
    pick(e);
  };
  document.getElementById("an-lines").onclick = pick;
  document.getElementById("an-course").onclick = (e) => {
    const btn = e.target.closest("[data-course]");
    if (btn) app.openCourse(btn.dataset.course);
  };
  draw();
  loadData().then(() => { if (here()) { app.Board.mark(arrows(), fenNow()); words(); } }, () => {});
}

// An opening from the list: the board turns to its side and its moves show as arrows.
// A game already in that opening stays; anything else starts again from move 1.
function pickOpening(id) {
  b.opening = id;
  const o = picked();
  if (o) {
    const stay = b.at > 0 && (guide(loaded, fenNow()) || []).length > 0;
    if (!stay) clear();
    b.flipped = o.side === "b";
    app.track("board-opening");
  }
  save();
  app.Board.mount({ fen: fenNow(), legal: [], flipped: b.flipped, last: null, interactive: false, onMove: moved });
  draw();
}

// The picked opening's moves from here: the main line while you follow it, then
// the book and course moves that keep the game inside the opening. null = none picked.
function guide(d, fen) {
  const o = picked();
  if (!o) return null;
  const line = lineOf(o);
  const played = b.moves.slice(0, b.at).map((m) => m.uci);
  if (b.start === START && played.length < line.length && played.every((u, i) => u === line[i].uci)) return [line[played.length].uci];
  if (!d) return [];
  const open = opening(d);
  if (!open || !fits(open.name, o.names)) return [];
  return bookMoves(d, fen, open).filter((m) => !m.full || fits(m.full, o.names)).slice(0, 3).map((m) => m.uci);
}

// ------------------------------------------------------------ a game or a position from elsewhere
// Puts a pasted text on the board and returns "", or what is the matter with it. `link`: where it was fetched from.
async function put(text, say = app.waitChip, link = null) {
  const got = read(text);
  if (got.link) return app.gameByLink(got.link, say, (pgn) => put(pgn, say, got.link));
  if (got.wrong) return got.wrong;
  if (link && link.game && !got.finished) return "That game is still being played.";
  if (!here()) return "";
  b = restore({ ...got, game: got.moves, at: link && link.at !== undefined ? link.at : got.at });
  // Below sits whoever the link or the game says, or you in a game of yours; in a position or a puzzle the side to move.
  const side = (link && link.side) || got.side, [you] = got.moves.length ? app.yours([got.white, got.black]) : [];
  const turned = /[?&](?:color=(black|white)|flip=(true|false))\b/i.exec(text), toMove = (link && /^puzzle/.test(link.path) ? fenNow() : b.start).split(" ")[1];
  const flipped = b.flipped = side ? side === "Black" : you ? you === got.black : turned ? /black|true/i.test(turned[0]) : toMove === "b";
  gone = null;
  save();
  app.track("board-paste");
  document.getElementById("an-opening").value = "";
  app.Board.mount({ fen: fenNow(), legal: [], flipped, last: null, interactive: false, onMove: moved });
  draw();
  if (got.games > 1) app.toast(`The first of ${got.games} games${got.title ? `: ${got.title}` : ""}.`);
  else if (got.title && document.getElementById("an-name").getBoundingClientRect().bottom > innerHeight - 80) app.toast(got.title);      // the heading is out of sight
  return "";
}

/** A text from elsewhere, for the board that is shown. */
export async function paste(text) {
  const wrong = await put(text);
  if (wrong) app.toast(wrong, true);
}
// Ctrl+V on the page, where nothing is being written.
document.addEventListener("paste", (e) => {
  if (!here() || document.querySelector("dialog, :is(input, textarea):focus")) return;
  const text = e.clipboardData && e.clipboardData.getData("text");
  if (text) { e.preventDefault(); paste(text); }
});

// The button takes what was copied. When the browser does not hand that over, or there is nothing in it for a board, a window asks.
async function fromClipboard() {
  let text = "";
  try { text = await navigator.clipboard.readText(); } catch (err) { /* it may not be read here */ }
  const wrong = text && await put(text);
  if (!text || wrong) ask(wrong);
}
function ask(wrong) {
  const box = document.createElement("dialog");
  if (!here()) return;
  if (!box.showModal) return app.toast(wrong || "Copy a game or a position first.", true);       // Safari before 15.4
  box.className = "card window";
  box.setAttribute("aria-labelledby", "an-ask");
  box.innerHTML = `<form method="dialog"><h2 id="an-ask">Paste a game or a position</h2>
    <textarea rows="5" spellcheck="false" aria-label="A game or a position" placeholder="PGN, FEN or a link from Lichess or Chess.com"></textarea>
    <p class="muted" role="status"></p>
    <button class="btn">Put it on the board</button><button class="btn quiet" type="button">Cancel</button></form>`;
  const field = box.querySelector("textarea"), note = box.querySelector("p"), [button, cancel] = box.querySelectorAll(".btn");
  const say = (line) => { note.textContent = line || ""; };
  const load = async () => {
    button.disabled = true;
    const bad = await put(field.value, say);
    button.disabled = false;
    if (bad) say(bad); else box.close();
  };
  say(wrong);
  box.querySelector("form").onsubmit = (e) => { e.preventDefault(); load(); };
  field.onpaste = () => setTimeout(load);                      // once it is in the field
  box.onclick = (e) => { if (e.target === box || e.target === cancel) box.close(); };
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
}

// ------------------------------------------------------------ from the board to someone else
// The moves on the board as a game for any other board (PGN), from wherever they started.
function pgnNow() {
  const [, turn, , , , full] = b.start.split(" "), black = turn === "b", first = Number(full) || 1;
  const moves = b.moves.map((m, i) => {
    const ply = i + (black ? 1 : 0), no = first + Math.floor(ply / 2);
    return (ply % 2 === 0 ? `${no}. ` : i === 0 ? `${no}... ` : "") + m.san;
  }).join(" ");
  return `${b.start === START ? "" : `[SetUp "1"]\n[FEN "${b.start}"]\n\n`}${moves} *`;
}
// A link that opens the position on this board for whoever gets it, seen from the same side (app.js reads it).
const linkNow = () => `${location.origin}/analysis?fen=${fenNow().replace(/ /g, "_")}&color=${b.flipped ? "black" : "white"}`;

// Into the clipboard, by the old way where the new one is refused.
async function copy(text, done) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (err) {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.cssText = "position: fixed; top: 0; left: 0; opacity: 0;";
    (document.querySelector("dialog[open]") || document.body).append(field);
    field.select();
    try { ok = document.execCommand("copy"); } catch (e) { /* not here */ }
    field.remove();
  }
  app.toast(ok ? done : "That could not be copied here.", !ok);
}
// The Share button: a link to the position, which a phone hands to its own share sheet, or the position and the moves
// as other chess sites read them.
function share() {
  const box = document.createElement("dialog"), link = linkNow();
  if (!here()) return;
  app.track("board-share");
  if (!box.showModal) return copy(link, "Link copied");                   // Safari before 15.4: the link, without the choice
  const ways = { link: [link, "Link copied"], fen: [fenNow(), "Position copied"], pgn: [pgnNow(), "Moves copied"] };
  box.className = "card window an-out";
  box.setAttribute("aria-labelledby", "an-out-name");
  box.innerHTML = `<form method="dialog"><h2 id="an-out-name">Share</h2>
    <button class="btn" type="button" data-give="link">Link to this position</button>
    <button class="btn quiet" type="button" data-give="fen">Copy the position <small>FEN</small></button>
    ${b.moves.length ? `<button class="btn quiet" type="button" data-give="pgn">Copy the moves <small>PGN</small></button>` : ""}
    <button class="btn quiet" type="button" data-give="">Cancel</button></form>`;
  box.onclick = async (e) => {
    const chosen = e.target.closest("[data-give]"), [text, done] = (chosen && ways[chosen.dataset.give]) || [];
    if (e.target !== box && !chosen) return;
    box.close();
    if (!text) return;
    // A phone passes a link on through its own share sheet. Closing that sheet is an answer too.
    if (chosen.dataset.give === "link" && navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try { return await navigator.share({ url: text }); } catch (err) { if (err.name === "AbortError") return; }
    }
    copy(text, done);
  };
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
}

let gone = null;      // what Reset took off the board: its button brings it back until you play a move

function clear() {
  Object.assign(b, { moves: [], at: 0, start: START, title: "", game: [] });
  gone = null;
}

function go(at) {
  b.at = Math.max(0, Math.min(b.moves.length, at));
  rejoin();
  save();
  draw();
}

function moved(uci) {
  if (!play(uci)) return draw();
  save();
  draw();
}

// Everything on the page for the position at b.at.
function draw() {
  if (!here()) return;
  const fen = fenNow();
  const last = b.at ? b.moves[b.at - 1] : null;
  result = result && result.fen === fen ? result : null;
  app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: last ? squares(last.uci) : null });
  app.Board.mark(arrows(), fen);
  document.getElementById("an-back").disabled = b.at === 0;
  document.getElementById("an-next").disabled = b.at >= b.moves.length;
  const empty = !b.moves.length && b.start === START;
  if (!empty) gone = null;
  const reset = document.getElementById("an-reset");
  reset.disabled = empty && !gone;
  reset.textContent = gone ? "Undo" : "Reset";
  words();
  analyse(fen);
}

// The move tree above the board: the moves played so far as a trunk, then a fork
// with every book move from here (each opens the next fork). Out of book the
// fork holds Stockfish's moves, so the tree never ends.
let treeOpen = "";    // the position whose "+N more" was opened
let treeAt = "";      // the position the tree last scrolled to
let low = false;      // a low window (measure)
// The tree folds away to its trunk and back, and "+N more" closes again
// (Sebastian, 2026-12-21: "it can pop back, it can collapse as well").
const FOLD_KEY = "chess-coach.board-tree-folded";
let treeFolded = false;
try { treeFolded = localStorage.getItem(FOLD_KEY) === "1"; } catch (err) { /* open then */ }
function tree(open, over) {
  const el = document.getElementById("an-tree");
  if (!el) return;
  const fen = fenNow(), d = loaded;
  if (open === undefined) { open = d ? opening(d) : null; over = new Chess(fen).isGameOver(); }
  const trunk = [`<button class="an-node root${b.at ? "" : " current"}" data-at="0" aria-label="Start"></button>`];
  b.moves.slice(0, b.at).forEach((m, i) => {
    const white = m.fen.split(" ")[1] === "b";
    const n = Number(m.fen.split(" ")[5]) - (white ? 0 : 1);
    trunk.push(`<button class="an-node${i + 1 === b.at ? " current" : ""}" data-at="${i + 1}">${esc(white ? `${n}.${m.san}` : i ? m.san : `${n}...${m.san}`)}</button>`);
  });
  let opts = d && !over ? bookMoves(d, fen, open, WIDE) : [];
  const ahead = b.moves[b.at];
  if (ahead && !opts.some((m) => m.uci === ahead.uci)) opts.push({ uci: ahead.uci, san: ahead.san, name: "" });
  if (!opts.length && !over && result && result.fen === fen) {
    opts = result.lines.map((l) => ({ uci: l.pv[0], san: core.sanOf(fen, l.pv[0]), name: evalText(l), engine: true }));
  }
  if (treeFolded) opts = [];
  const guided = guide(d, fen) || [], most = low ? LOW : FORK;
  const wide = treeOpen === fen && opts.length > most;
  const extra = treeOpen === fen || opts.length <= most ? 0 : opts.length - (most - 1);
  if (extra) {
    // The picked opening's move and the move you played before stay in sight.
    const keep = (m) => guided.includes(m.uci) || (ahead && ahead.uci === m.uci);
    opts = [...opts.filter(keep), ...opts.filter((m) => !keep(m))].slice(0, most - 1);
  }
  const rows = opts.length + (extra ? 1 : 0);
  const height = rows * ROW + Math.max(0, rows - 1) * GAP;
  const y = (i) => i * (ROW + GAP) + ROW / 2;
  const twigs = Array.from({ length: rows }, (_, i) => `<path d="M0 ${height / 2}C11 ${height / 2} 11 ${y(i)} 22 ${y(i)}"/>`).join("");
  const fork = rows ? `<svg class="an-twigs" width="22" height="${height}" viewBox="0 0 22 ${height}" preserveAspectRatio="none" aria-hidden="true">${twigs}</svg>
    <div class="an-fork">${opts.map((m) => `<button class="an-opt${guided.includes(m.uci) ? " guide" : ""}${m.engine ? " engine" : ""}${ahead && ahead.uci === m.uci ? " ahead" : ""}" data-uci="${m.uci}"><b>${esc(numbered(fen, m.san))}</b>${m.name ? `<span>${esc(british(m.name))}</span>` : ""}</button>`).join("")}${extra ? `<button class="an-opt more" data-more="1"><span>+${extra} more</span></button>` : ""}</div>` : "";
  const less = wide ? `<button class="an-opt more an-less" data-less="1"><span>Show less</span></button>` : "";
  el.classList.toggle("folded", treeFolded);
  document.getElementById("an-board").classList.toggle("folded", treeFolded);
  el.innerHTML = `<button class="an-fold" data-fold="1" aria-expanded="${!treeFolded}" aria-label="${treeFolded ? "Show the next moves" : "Hide the next moves"}">${treeFolded ? "▸" : "▾"}</button>
    <div class="an-trunk">${trunk.join("")}</div>${fork}${less}`;
  const mark = fen + (rows ? "+" : "");      // again once the engine's moves come in
  if (treeAt !== mark) { treeAt = mark; el.scrollLeft = el.scrollWidth; }
}

// ------------------------------------------------------------ opening and coach
// The latest named position up to b.at: { eco, name, at } or null.
function opening(d) {
  for (let k = b.at; k >= 0; k--) {
    const p = d.p[keyOf(fenAt(k))];
    if (Array.isArray(p)) return { eco: p[1], name: p[2], at: k };
  }
  return null;
}
const weightOf = (p) => (Array.isArray(p) ? p[0] : p || 0);

// Book moves from here, most played first: [{uci, san, name}].
function bookMoves(d, fen, current, max = BOOK) {
  const out = [], notes = d.m[keyOf(fen)] || [];
  for (const uci of core.legalMoves(fen)) {
    const m = new Position(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const p = d.p[keyOf(m.after)];
    const inCourse = notes.some((x) => x[0] === uci);
    const w = weightOf(p) + (inCourse ? 1 : 0);
    if (!w) continue;
    let name = Array.isArray(p) ? p[2] : "";
    // Only the part that is new: "English Attack", not "Sicilian Defense: Najdorf Variation, English Attack".
    if (name && current && name === current.name) name = "";
    else if (name && current && name.startsWith(current.name + ", ")) name = name.slice(current.name.length + 2);
    else if (name && current && name.split(":")[0] === current.name.split(":")[0]) name = name.split(":").slice(1).join(":").trim();
    out.push({ uci, san: m.san, name, full: Array.isArray(p) ? p[2] : "", w });
  }
  return out.sort((x, y) => y.w - x.w).slice(0, max);
}

// The note the course has on the move just played, and on the course move from here.
function courseSays(d, fen) {
  const last = b.at ? b.moves[b.at - 1] : null;
  const before = fenAt(b.at - 1);
  const lastNote = last ? (d.m[keyOf(before)] || []).find((x) => x[0] === last.uci && x[1]) : null;
  const next = (d.m[keyOf(fen)] || []).find((x) => x[1]) || null;
  const plan = d.plan[keyOf(fen)] || null;
  return { lastNote, next, plan };
}

// Opening advice when nothing sharper is on: what still needs doing.
function principle(fen) {
  const board = new Position(fen);
  const me = board.turn(), back = me === "w" ? "1" : "8";
  if (board.moveNumber() > 14) return "";
  const home = ["b", "g"].filter((f) => { const p = board.get(f + back); return p && p.type === "n" && p.color === me; }).length
    + ["c", "f"].filter((f) => { const p = board.get(f + back); return p && p.type === "b" && p.color === me; }).length;
  const king = board.get("e" + back);
  const rights = fen.split(" ")[2];
  const canCastle = me === "w" ? /[KQ]/.test(rights) : /[kq]/.test(rights);
  const centre = ["d", "e"].some((f) => { const p = board.get(f + back.replace("1", "2").replace("8", "7")); return !p || p.type !== "p"; });
  if (!centre) return "Put a pawn in the centre first.";
  if (home >= 3) return "Bring out your knights and bishops before you move any piece twice.";
  if (king && king.type === "k" && king.color === me && canCastle && home <= 2 && board.moveNumber() >= 5) return "Castle soon: your king is safer on the side, and your rooks connect.";
  if (home) return `Finish your development: ${home === 1 ? "one minor piece is" : `${home} minor pieces are`} still at home.`;
  return "";
}

// What the chess books say about the engine's move (principles.js). Only a
// principle that Stockfish's first choice follows is shown, and not the same
// one again a few moves later.
const bookSaid = [];
function fromBook(fen, lines) {
  const sign = fen.split(" ")[1] === "w" ? 1 : -1;      // the board's engine scores for White
  let fit = [];
  try {
    fit = bookPick(fen, fen.split(" ")[1], { max: 8,
      lines: lines.map((l) => ({ cp: l.mate == null ? l.cp * sign : null, mate: l.mate == null ? null : l.mate * sign, pv: l.pv })) });
  } catch (err) { return null; }
  const key = keyOf(fen);
  const recent = bookSaid.filter((x) => x.key !== key).slice(-6).map((x) => x.id);
  const rule = fit.find((p) => p.best && !recent.includes(p.id));
  const had = bookSaid.findIndex((x) => x.key === key);
  if (had >= 0) bookSaid.splice(had, 1);
  if (rule) bookSaid.push({ key, id: rule.id });
  return rule || null;
}

// What a quiet move does, when advice.js ideas() finds nothing sharper.
const PIECE = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
function plainWhy(fen, uci) {
  const board = new Position(fen);
  const me = board.turn();
  let m = null;
  try { m = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch (err) { return ""; }
  if (!m) return "";
  if (m.san.startsWith("O-O")) return "Your king goes to safety and a rook comes towards the centre.";
  const reach = (at, sq) => core.legalMoves(at).filter((x) => x.startsWith(sq)).length;
  const home = me === "w" ? "1" : "8";
  if ((m.piece === "n" || m.piece === "b") && m.from[1] === home) return `Your ${PIECE[m.piece]} comes into the game.`;
  if (m.piece === "p") {
    const ahead = Number(m.to[1]) + (me === "w" ? 1 : -1), f = "abcdefgh".indexOf(m.to[0]);
    const eyes = [f - 1, f + 1].filter((x) => x >= 0 && x < 8).map((x) => "abcdefgh"[x] + ahead);
    return ahead >= 1 && ahead <= 8 ? `The pawn takes control of ${eyes.join(" and ")}.` : "";
  }
  // It was attacked where it stood.
  const start = new Position(fen);
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
  const hitters = start.attackers(m.from, me === "w" ? "b" : "w").map((sq) => ({ sq, p: start.get(sq) }));
  const guarded = start.attackers(m.from, me).length > 0;
  const threat = hitters.sort((x, y) => VAL[x.p.type] - VAL[y.p.type])[0];
  if (threat && (!guarded || VAL[threat.p.type] < VAL[m.piece])) {
    return `Your ${PIECE[m.piece]} on ${m.from} was attacked by the ${PIECE[threat.p.type]} on ${threat.sq}, so it moves to ${m.to}${m.captured ? ` and takes the ${PIECE[m.captured]}` : ""}.`;
  }
  const before = reach(fen, m.from), after = reach(board.fen().replace(/ [wb] /, ` ${me} `), m.to);
  return after > before ? `Your ${PIECE[m.piece]} gets more room: ${after} squares from ${m.to}.` : `Your ${PIECE[m.piece]} finds a better square on ${m.to}.`;
}

// Why the engine's first line is good, in words: what it wins or stops (`decides`), else what the move itself does.
function whyBest(fen, line) {
  const best = line.pv[0], san = core.sanOf(fen, best), idea = core.ideaOf({ fen, best: san, tag: "" }, line.pv.slice(0, core.lineFrom(fen, line).length));
  const decides = /^(Checkmate|Win|Promote|Defence)/.test(idea.title);
  const why = san.endsWith("#") ? "is checkmate." : decides ? idea.short : ideas(fen, best, fen.split(" ")[1]).words || plainWhy(fen, best);
  // "**Nxc7+** is a fork": the move stands there once.
  return { decides, words: `**${numbered(fen, san)}** ${why.startsWith(`**${san}** `) ? why.slice(san.length + 5) : why}`.trim() };
}

// Something urgent on the board for the side to move: a mate threat or a loose piece.
function danger(fen) {
  return core.observations(fen).find((t) => /threatens checkmate|^Your \w+ on \*\*\w+\*\* is attacked/.test(t)) || "";
}

// "3...Bf5": a move with its number, played from `fen`.
const numbered = (fen, san) => `${fen.split(" ")[5]}${fen.split(" ")[1] === "w" ? "." : "..."}${san}`;
const sideName = (fen) => (fen.split(" ")[1] === "w" ? "White" : "Black");

function words() {
  if (!here()) return;
  const fen = fenNow();
  const board = new Chess(fen);
  const nameEl = document.getElementById("an-name"), varEl = document.getElementById("an-variation");
  const ecoEl = document.getElementById("an-eco"), coach = document.getElementById("an-coach");
  const say = document.getElementById("an-say"), courseEl = document.getElementById("an-course");
  const toMove = document.getElementById("an-to-move");
  const score = result && result.lines.length ? ` · ${evalText(result.lines[0])}` : "";
  const d = loaded;
  const open = d ? opening(d) : null;
  const own = b.start !== START;           // a position of your own, out of the middle of a game
  if (!b.at && (b.title || !own)) { nameEl.textContent = b.title || "Starting position"; varEl.textContent = ""; }
  else if (open) {
    const [family, ...rest] = british(open.name).split(":");
    nameEl.textContent = family.trim();
    varEl.textContent = rest.join(":").trim();
  } else { nameEl.textContent = own ? "Your position" : d ? "Unnamed opening" : ""; varEl.textContent = ""; }
  const inBook = (own ? !open : !b.at) || (d && (weightOf(d.p[keyOf(fen)]) || (d.m[keyOf(fen)] || []).length || d.plan[keyOf(fen)]));
  const guided = guide(d, fen);
  const left = guided && !guided.length && b.at > 0;
  ecoEl.textContent = [open && open.eco, d && !inBook ? "Out of book" : left ? `Left the ${picked().label}` : ""].filter(Boolean).join(" · ") || "\u00a0";

  // The game is over.
  const over = board.isCheckmate() ? `Checkmate. ${board.turn() === "w" ? "Black" : "White"} wins.`
    : board.isStalemate() ? "Stalemate. It is a draw."
    : board.isInsufficientMaterial() ? "Only kings and too little to mate. It is a draw."
    : board.isThreefoldRepetition() ? "The same position a third time. It is a draw." : "";
  toMove.textContent = over ? "" : `${sideName(fen)} to move${score}`;

  tree(open, Boolean(over));

  const said = [];
  let course = null, champ = null;      // champ: the author of a book principle, who says it himself
  if (over) said.push(over);
  else if (guided && guided.length) {
    // The picked opening's move, and why it is played.
    const c = d ? courseSays(d, fen) : {};
    if (c.lastNote) said.push(`**${numbered(fenAt(b.at - 1), b.moves[b.at - 1].san)}** ${c.lastNote[1]}`);
    const uci = guided[0];
    const note = d && (d.m[keyOf(fen)] || []).find((x) => x[0] === uci && x[1]);
    said.push(`**${numbered(fen, core.sanOf(fen, uci))}** ${note ? note[1] : ideas(fen, uci, board.turn()).words || plainWhy(fen, uci)}`.trim());
    if (note) course = d.courses[note[2]];
  } else if (d) {
    const c = courseSays(d, fen);
    if (c.lastNote) said.push(`**${numbered(fenAt(b.at - 1), b.moves[b.at - 1].san)}** ${c.lastNote[1]}`);
    if (c.next) {
      said.push(`**${numbered(fen, core.sanOf(fen, c.next[0]))}** ${c.next[1]}`);
      course = d.courses[c.next[2]];
    } else if (c.plan) {
      said.push(`**Plan.** ${c.plan[0]}`);
      course = d.courses[c.plan[1]];
    }
  }
  if (!over && !(guided && guided.length) && !(said.length && course)) {
    const best = result && result.lines[0], why = best && whyBest(fen, best), urgent = danger(fen);
    if (urgent && !(why && why.decides)) said.push(urgent);
    if (best) {
      said.push(why.words);
      const rule = fromBook(fen, result.lines);
      if (rule && bookOf(rule)) champ = { ...bookOf(rule), text: rule.text };
    } else if (!said.length) {
      const tip = own ? "" : principle(fen);
      if (tip) said.push(tip);
    }
  }
  say.innerHTML = said.map((t) => `<p>${bold(t)}</p>`).join("");
  const champEl = document.getElementById("an-champ");
  champEl.hidden = !champ;
  champEl.innerHTML = champ ? `<div class="course-who"><span class="q-face course-face"><img src="${esc(champ.face)}?v=${V}" alt=""></span><p class="course-move">${esc(champ.name)}</p></div>
    <div class="walk-say an-say"><p>${esc(champ.text)}</p></div>` : "";
  courseEl.innerHTML = course ? `<button class="aid-pill" data-course="${esc(course[0])}">${esc(course[1])} &#8250;</button>` : "";
  coach.hidden = !said.length;
  linesList();
}

// ------------------------------------------------------------ the engine
function evalText(line) {
  if (line.mate !== null && line.mate !== undefined) return `${line.mate > 0 ? "" : "-"}M${Math.abs(line.mate)}`;
  const v = line.cp / 100;
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}`;
}

function sequence(fen, pv, max = 6) {
  const board = new Position(fen);
  const out = [];
  for (const uci of pv.slice(0, max)) {
    let m = null;
    try { m = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch (err) { break; }
    if (!m) break;
    const n = board.moveNumber() - (m.color === "b" ? 1 : 0);
    out.push(m.color === "w" ? `${n}.${m.san}` : out.length ? m.san : `${n}...${m.san}`);
  }
  return out.join(" ");
}

function linesList() {
  const el = document.getElementById("an-lines");
  if (!el) return;
  const fen = fenNow();
  const board = new Chess(fen);
  if (board.isGameOver()) { el.innerHTML = `<p class="muted">&ndash;</p>`; return; }
  if (!result) { el.innerHTML = `<p class="muted an-wait">&hellip;</p>`; return; }
  el.innerHTML = result.lines.map((l) => `<button class="an-line" data-uci="${l.pv[0]}">
      <span class="an-eval${l.cp > 0 ? " up" : l.cp < 0 ? " down" : ""}">${evalText(l)}</span>
      <span class="an-pv">${esc(sequence(fen, l.pv))}</span></button>`).join("");
}

function arrows() {
  const fen = fenNow();
  const guided = guide(loaded, fen);
  if (guided && guided.length) return guided.map((uci, i) => ({ uci, color: GUIDE, opacity: i ? 0.5 : 0.9 }));
  if (!result || result.fen !== fen) return [];
  return result.lines.slice(0, 2).map((l, i) => ({ uci: l.pv[0], color: i ? app.THEIRS : app.MINE, opacity: i ? 0.55 : 0.85 }));
}

async function analyse(fen) {
  const board = new Chess(fen);
  const mine = ++seen;
  if (board.isGameOver()) return;
  if (result && result.fen === fen && result.deep) return;
  if (!engine) engine = new core.Engine();
  engine.halt();
  const legal = board.moves().length;
  for (const nodes of [QUICK, DEEP]) {
    let lines;
    try { lines = await engine.lines(fen, nodes, Math.min(LINES, legal), () => mine !== seen || !here()); } catch (err) { return; }
    if (mine !== seen || !here()) return;
    if (!lines.length) return;
    result = { fen, lines, deep: nodes === DEEP };
    if (fenNow() !== fen) return;
    app.Board.mark(arrows(), fen);
    words();
  }
}
