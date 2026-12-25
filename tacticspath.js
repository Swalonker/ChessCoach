// Middlegame tactics as a learning path (Learn > Middlegame, /middlegame, a theme
// at /middlegame/fork). You pick a theme from its picture; then the idea on a
// small position, a famous game where it decided things, the tactics course
// lines of that theme and fresh puzzles, and last the moments in your own games
// where you missed it. The bar over the page has the kinds of tactics, the plans
// (planspath.js, /middlegame/plans) and the mixed courses, whose lines go through several tactics.
//
// A theme with `course` in tacticsdata.js is a full course instead: the theory of
// the tactic, the openings where it arises, a classic, a test, then your own games.
// Its chapters are courses/tactics/<theme>.json (tools/build_tactics.mjs), and
// tacticread.js shows them page by page.
//
// The page shell (pick tiles, numbered steps, what is done) is learnpath.js,
// shared with the openings and endgames paths. The themes and the famous games
// are in tacticsdata.js; the lines you practise are the tactics courses.

import { Position } from "./position.js?v=20261229s";
import { legalMoves } from "./core.js?v=20261229s";
import * as path from "./learnpath.js?v=20261229s";
import { loadIndex, loadCourse, courseTile, status, known, START } from "./courses.js?v=20261229s";
import { dayText, miniArrow } from "./pieces.js?v=20261229s";
import { moveTheme } from "./advice.js?v=20261229s";
import { newTag } from "./whatsnew.js?v=20261229s";
import { THEMES, GROUPS, CLASSICS } from "./tacticsdata.js?v=20261229s";
import { readChapter, marks, endOf } from "./tacticread.js?v=20261229s";

const V = "20261229s";
const VIEW = "middlegame";    // the page in the menu and in the address
const AREA = "tactics";       // the name of this path in learnpath.js
const IDEA = "#4a8fd6", THREAT = "#d1524b", SPOT = "#e0b93a", THEIRS = "#e8913a";
const FACE = `<img src="art/ai-coach.webp?v=${V}" alt="Coach">`;
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const wide = () => window.matchMedia("(min-width: 900px)").matches;

let app = null;
let courses = null;          // the tactics courses, by id
let turn = 0;                // goes up whenever the board is given something else to do
let picked = null;           // the theme on the pick page's board
let opening = "";            // what the caption under the board says before the first move
const ORDER = GROUPS.flatMap((g) => g.themes.map((id) => THEMES.find((t) => t.id === id)));      // as the pick page shows them

// ------------------------------------------------------------ the lines
function uciOf(board, san) {
  const m = board.move(san);
  return m.from + m.to + (m.promotion || "");
}
function fensOf(line) {
  if (!line.fens) {
    const board = new Position(line.start);
    line.fens = [line.start];
    for (const m of line.moves) { board.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); line.fens.push(board.fen()); }
  }
  return line.fens;
}
const mineAt = (line, k) => fensOf(line)[k].split(" ")[1] === line.me;

function demoLine(theme) {
  if (!theme.demo) return linesOf(theme)[0];
  if (!theme.demoLine) {
    const board = new Position(theme.demo.fen);
    theme.demoLine = { id: `tp-demo-${theme.id}`, name: theme.name, fen: theme.demo.fen, start: theme.demo.fen, me: theme.demo.me, as: theme.demo.me, chapter: 0,
      moves: theme.demo.moves.map(([san, note, draw, also]) => {
        const fen = board.fen();
        return { san, uci: uciOf(board, san), note, draw, also: (also || []).map((x) => uciOf(new Position(fen), x)) };
      }) };
  }
  return theme.demoLine;
}
function classicLine(theme) {
  const c = CLASSICS[theme.classic];
  if (!c) return null;
  if (!c.line) {
    const start = c.fen || START, board = new Position(start);
    c.line = { id: `tp-classic-${theme.classic}`, name: c.name, start, me: c.me, as: c.me, chapter: 0, lead: c.from, ask: c.ask,
      moves: c.moves.split(" ").map((san, k) => ({ san, uci: uciOf(board, san), note: c.notes[k] ? c.notes[k][0] : undefined, draw: c.notes[k] ? c.notes[k][1] : undefined })) };
    if (c.fen) c.line.fen = c.fen;
  }
  return c.line;
}
/** The course lines of a theme, easiest first. */
function linesOf(theme) {
  if (!theme.lines) {
    theme.lines = theme.from.flatMap(([id, title]) => {
      const course = courses[id], chapter = course && course.chapters.find((c) => c.title === title);
      return chapter ? chapter.lines.map((line) => { line.course = course; return line; }) : [];
    }).sort((a, b) => (a.rating || 0) - (b.rating || 0));
    const first = theme.from[0], course = first && courses[first[0]], chapter = course && course.chapters.find((c) => c.title === first[1]);
    theme.about = (chapter && chapter.about) || "";
  }
  return theme.lines;
}
async function load() {
  if (courses) return;
  const ids = [...new Set(THEMES.flatMap((t) => t.from.map(([id]) => id)))];
  const got = await Promise.all(ids.map((id) => loadCourse(id)));
  courses = Object.fromEntries(ids.map((id, i) => [id, got[i]]));
  for (const t of THEMES) linesOf(t);
}

// The full course of a theme that has one, and how far you are in it.
const PLACE = "chess-coach.tactic-course";   // { <theme>: { at: { <chapter>: page }, done: [chapters], open: chapter, test: { <page>: right at the first try } } }
async function loadChapters(theme) {
  if (!theme.course || theme.chapters) return;
  const got = await fetch(new URL(`./courses/tactics/${theme.id}.json?v=${V}`, import.meta.url));
  if (!got.ok) throw new Error(`${theme.id}: ${got.status}`);
  const course = await got.json();
  Object.assign(theme, { chapters: course.chapters, names: course.names || {}, books: course.books || {} });
}
function places() { try { return JSON.parse(localStorage.getItem(PLACE)) || {}; } catch (err) { return {}; } }
const placeIn = (theme) => ({ at: {}, done: [], open: null, test: {}, ...places()[theme.id] });
function keepPlace(theme, change) {
  const all = places(), now = placeIn(theme);
  change(now);
  all[theme.id] = now;
  try { localStorage.setItem(PLACE, JSON.stringify(all)); } catch (err) { /* this visit only */ }
  return now;
}

// ------------------------------------------------------------ pictures
// A small still board of a line after `k` moves, with that move's drawings, or with `draw` in their place.
function picture(line, k, draw = null) {
  const m = k ? line.moves[k - 1] : null;
  let list = marks(draw || (m && m.draw), line.me);
  if (!draw && m && !list.length) list = [{ uci: m.uci, color: mineAt(line, k - 1) ? IDEA : THEIRS }];
  return still(fensOf(line)[k], line.me, m, list);
}
// The same of a page of a course chapter, as it stands before its question is answered.
const pagePic = (chapter, page) => { const me = page.me || chapter.me; return still(endOf(page), me, page.moves && page.moves[page.moves.length - 1], marks(page.draw, me)); };
const chapterPic = (chapter) => pagePic(chapter, chapter.pages[chapter.key || 0]);
function still(fen, me, m, list) {
  const flipped = me === "b", svg = list.map((a) => {
    if (a.uci) return miniArrow(a.uci, a.color, flipped, a.dashed);
    const f = "abcdefgh".indexOf(a.square[0]), r = Number(a.square[1]);
    return `<circle cx="${(flipped ? 7 - f : f) + 0.5}" cy="${(flipped ? r - 1 : 8 - r) + 0.5}" r="0.42" fill="none" stroke="${a.color}" stroke-width="0.12"/>`;
  }).join("");
  return app.stillBoard(fen, me, m ? [m.uci.slice(0, 2), m.uci.slice(2, 4)] : []) + (svg ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${svg}</svg>` : "");
}
// The move of a line that shows its idea best: your first move with a note.
function keyPly(line) {
  const from = line.lead || 0;
  for (let k = from; k < line.moves.length; k += 1) if (mineAt(line, k) && line.moves[k].note) return k + 1;
  return Math.min(line.moves.length, from + 1);
}
const themePic = (theme) => { const line = demoLine(theme); return picture(line, keyPly(line)); };

// ------------------------------------------------------------ the board
const boardHtml = `<div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>`;
const last = (line, k) => (k ? [line.moves[k - 1].uci.slice(0, 2), line.moves[k - 1].uci.slice(2, 4)] : null);
function label(line, k) {
  const fen = fensOf(line)[k], no = Number(fen.split(" ")[5]) || 1;
  return `${no}${fen.split(" ")[1] === "w" ? "." : "..."}${line.moves[k].san}`;
}
// The words that go with the board. On a theme's page the coach says them, with the move they are
// about over his bubble; on the pick page they stand under the board.
function tell(words, move = "") {
  const el = document.getElementById("tp-cap"), over = document.getElementById("tp-move");
  if (!el) return;
  if (over) over.textContent = move;
  el.innerHTML = `${move && !over ? `<b>${esc(move)}</b> ` : ""}${esc(words)}`;
}
// The why of a move. A move without one (a forced reply) leaves the words before it to be read.
function caption(line, k) {
  const m = k ? line.moves[k - 1] : null;
  if (!m) tell(opening);
  else if (m.note) tell(m.note, label(line, k - 1));
}
function showAt(line, k, more = {}) {
  const m = k ? line.moves[k - 1] : null;
  const drawn = m ? marks(m.draw, line.me) : [];
  const arrows = m && !mineAt(line, k - 1) && !drawn.length ? [{ uci: m.uci, color: THEIRS, opacity: 0.85 }] : drawn;
  app.Board.show({ fen: fensOf(line)[k], legal: [], interactive: false, last: last(line, k), arrows, ...more });
  caption(line, k);
}

/** The line plays itself once, with its drawings and notes. Resolves true when it reached the end. */
async function watch(line, from = 0) {
  const me = (turn += 1);
  const live = () => me === turn && document.getElementById("tp-cap");
  app.Board.mount({ fen: fensOf(line)[from], legal: [], flipped: line.me === "b", last: last(line, from), interactive: false, onMove: () => {} });
  caption(line, 0);
  for (let k = from + 1; k <= line.moves.length; k += 1) {
    const prev = k > from + 1 ? line.moves[k - 2] : null;
    await wait(!prev ? 900 + 24 * opening.length : prev.note ? 1500 + 38 * prev.note.length : 900);
    if (!live()) return false;
    showAt(line, k);
  }
  return true;
}

/** You play your moves of the line on the board. Resolves with the number of wrong tries, or null when left. */
function solve(line) {
  const me = (turn += 1);
  return new Promise((done) => {
    let at = 0, tries = 0, slips = 0;
    const live = () => me === turn && document.getElementById("tp-cap");
    async function next() {
      if (!live()) return done(null);
      if (at >= line.moves.length) return done(slips);
      if (!mineAt(line, at)) {
        await wait(at ? 700 : 500);
        if (!live()) return done(null);
        at += 1;
        showAt(line, at);
        return next();
      }
      tries = 0;
      ask();
    }
    function ask() {
      const fen = fensOf(line)[at], m = line.moves[at];
      const their = at && !mineAt(line, at - 1) ? [{ uci: line.moves[at - 1].uci, color: THEIRS, opacity: 0.85 }] : [];
      const ring = tries >= 2 ? [{ square: m.uci.slice(0, 2), color: SPOT }] : [];
      app.Board.show({ fen, legal: legalMoves(fen), interactive: true, last: last(line, at), arrows: [...their, ...ring] });
      if (!tries && (!at || (at === 1 && !mineAt(line, 0)))) tell(`${line.me === "w" ? "White" : "Black"} to move.`, "Your turn");
    }
    function played(uci) {
      if (!live()) return;
      const m = line.moves[at];
      // A last move that is just as good ends the line too, on the position it makes.
      if (at === line.moves.length - 1 && (m.also || []).some((x) => x.slice(0, 4) === uci.slice(0, 4))) {
        const other = m.also.find((x) => x.slice(0, 4) === uci.slice(0, 4)), board = new Position(fensOf(line)[at]);
        const made = board.move({ from: other.slice(0, 2), to: other.slice(2, 4), promotion: other[4] });
        app.Board.show({ fen: board.fen(), legal: [], interactive: false, last: [made.from, made.to], arrows: [] });
        tell(m.note || "", label(line, at).replace(m.san, made.san));
        return done(slips);
      }
      if (uci.slice(0, 4) !== m.uci.slice(0, 4)) {
        tries += 1; slips += 1;
        app.Board.react("bad");
        tell(tries >= 2 ? "Not that one. Look at the ringed piece." : `Not that one. ${opening}`, "Your turn");
        return setTimeout(() => { if (live()) ask(); }, 500);
      }
      at += 1;
      showAt(line, at);
      next();
    }
    app.Board.mount({ fen: fensOf(line)[0], legal: [], flipped: line.me === "b", last: null, interactive: false, onMove: played });
    next();
  });
}

// ------------------------------------------------------------ your games
// Which themes a mistake of yours belongs to: the best move was that tactic.
// themesOf(mistake, "w" | "b") gives a Set of theme ids.
function attackers(board, sq, by) { try { return board.attackers(sq, by); } catch (err) { return []; } }
const between = (a, b, c) => {            // is square b on the line from a to c, strictly inside?
  const f = (s) => "abcdefgh".indexOf(s[0]), r = (s) => Number(s[1]);
  const dx = Math.sign(f(c) - f(a)), dy = Math.sign(r(c) - r(a));
  if (!(f(a) === f(c) || r(a) === r(c) || Math.abs(f(c) - f(a)) === Math.abs(r(c) - r(a)))) return false;
  for (let x = f(a) + dx, y = r(a) + dy; x !== f(c) || y !== r(c); x += dx, y += dy) if (x === f(b) && y === r(b)) return true;
  return false;
};
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const uciMove = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
// The three below follow the rules by which Lichess names the theme of a puzzle, so that this page and
// Puzzles mean the same by a word. A piece stands badly when it can be taken and nobody guards it, or
// something cheaper can take it.
function standsBadly(board, sq, owner) {
  const by = attackers(board, sq, owner === "w" ? "b" : "w");
  return by.length > 0 && (!attackers(board, sq, owner).length || by.some((x) => WORTH[board.get(x).type] < WORTH[board.get(sq).type]));
}
const worthOf = (board, colour) => board.pieces(colour).reduce((n, p) => n + (p.type === "k" ? 0 : WORTH[p.type]), 0);
// Your best move takes a piece and nobody can take back, now or a move later. When their last move took
// something on that same square (the clock in the position then stands at 0), it is only an exchange.
function hangs(after, mv, pv, me, m) {
  const them = me === "w" ? "b" : "w", ahead = (board) => worthOf(board, me) - worthOf(board, them);
  if (!mv.captured || mv.captured === "p" || attackers(after, mv.to, them).length) return false;
  if ((m.last_move || "").slice(2, 4) === mv.to && m.fen.split(" ")[4] === "0") return false;
  const board = new Position(after.fen());
  for (const u of pv.slice(1, 3)) board.move(uciMove(u));
  return ahead(board) >= ahead(after);
}
// The pawn on f2 or f7 is taken (now or with the next move) while their king stands at home beside it.
function homePawn(before, after, mv, pv, them) {
  const pawn = them === "b" ? "f7" : "f2";
  const home = (board) => { const king = board.get(them === "b" ? "e8" : "e1"), on = board.get(pawn); return Boolean(king && king.type === "k" && king.color === them && on && on.color === them); };
  if (mv.to === pawn) return home(before);
  if (!pv[2] || pv[2].slice(2, 4) !== pawn) return false;
  const board = new Position(after.fen());
  board.move(uciMove(pv[1]));
  return home(board);
}
// After your best move one of their pieces stands badly and has no good square, and your next move takes it.
function shutIn(after, reply, next, them) {
  if (!reply || !next || after.inCheck()) return false;
  const to = next.slice(2, 4), sq = reply.slice(2, 4) === to ? reply.slice(0, 2) : to, on = after.get(sq);
  if (!on || on.color !== them || "pk".includes(on.type) || !standsBadly(after, sq, them)) return false;
  const king = after.board().flat().find((p) => p && p.type === "k" && p.color === them);
  const line = attackers(after, sq, them === "w" ? "b" : "w").some((x) => between(x, sq, king.square) && "brq".includes(after.get(x).type));
  if (line) return false;                                                             // pinned to the king: another tactic
  const fen = after.fen();
  return after.moves().filter((u) => u.startsWith(sq)).every((u) => {
    const board = new Position(fen), m = board.move(uciMove(u));
    return !(m.captured && WORTH[m.captured] >= WORTH[on.type]) && standsBadly(board, m.to, them);
  });
}
export function themesOf(m, me) {
  const found = new Set();
  const them = me === "w" ? "b" : "w";
  let before, after, mv;
  try {
    before = new Position(m.fen); after = new Position(m.fen);
    mv = after.move(m.best);
  } catch (err) { return found; }
  if (!mv) return found;
  const pv = Array.isArray(m.best_pv) ? m.best_pv : [];
  if (m.tag !== "Missed tactic" && m.tag !== "Missed mate") return found;
  try { if (homePawn(before, after, mv, pv, them)) found.add("f7"); } catch (err) { /* the line stops early */ }
  if (m.tag === "Missed mate") {
    found.add("mates");
    try {
      const end = new Position(m.fen);
      for (const u of pv) end.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      if (end.isCheckmate()) {
        const king = end.board().flat().find((p) => p && p.type === "k" && p.color === them);
        const rank = king.square[1];
        if ((rank === "8" || rank === "1") && attackers(end, king.square, me).some((sq) => sq[1] === rank && "rq".includes(end.get(sq).type))) found.add("backrank");
      }
    } catch (err) { /* the line stops early: a mate all the same */ }
  }
  // Two checks at once count for a missed mate too; the rest is for what the site calls a missed tactic.
  const king = after.board().flat().find((p) => p && p.type === "k" && p.color === them);
  if (king && attackers(after, king.square, me).length >= 2) found.add("doublecheck");
  if (m.tag === "Missed mate") return found;
  try {
    const t = moveTheme(m.fen, mv.from + mv.to + (mv.promotion || ""), me, m.phase, m.last_move || "");
    if (t && t.theme === "fork") found.add("fork");
    if (t && t.theme === "pin") found.add(/skewer/.test(t.text) ? "skewer" : "pin");
  } catch (err) { /* no theme */ }
  // A piece behind the one that moved now attacks something it could not reach before:
  // the king, a piece worth more than itself, or one that nothing guards.
  for (const p of after.board().flat()) {
    if (!p || p.color !== them || WORTH[p.type] < 3) continue;
    const now = attackers(after, p.square, me), was = new Set(attackers(before, p.square, me));
    const loose = !attackers(after, p.square, them).length;
    if (now.some((sq) => sq !== mv.to && !was.has(sq) && between(sq, mv.from, p.square)
      && (p.type === "k" || loose || WORTH[p.type] > WORTH[after.get(sq).type]))) found.add("discovered");
  }
  try {
    if (hangs(after, mv, pv, me, m)) found.add("hanging");
    if (shutIn(after, pv[1], pv[2], them)) found.add("trapped");
  } catch (err) { /* the line stops early */ }
  // The best move took a piece, and the next one takes what that piece guarded.
  if (mv.captured && pv[2] && pv[2].slice(2, 4) !== mv.to) {
    const target = pv[2].slice(2, 4), on = before.get(target);
    if (on && on.color === them && WORTH[on.type] >= 3 && attackers(before, target, them).includes(mv.to)) found.add("defender");
  }
  return found;
}
const SEEN = new Map();
/** Your missed moments of every theme: { [theme id]: [{ m, g }] }, newest game first. */
function missed() {
  const games = app.games();
  const out = {};
  const sorted = games.slice().sort((a, b) => String(b.when || b.date || "").localeCompare(String(a.when || a.date || "")));
  for (const g of sorted) {
    const me = g.colour === "Black" ? "b" : "w";
    for (const m of g.mistakes || []) {
      if (m.lichess) continue;
      if (!SEEN.has(m.id)) SEEN.set(m.id, [...themesOf(m, me)]);
      for (const id of SEEN.get(m.id)) (out[id] = out[id] || []).push({ m, g, me });
    }
  }
  return out;
}
const DETECTED = new Set(["fork", "pin", "skewer", "discovered", "doublecheck", "defender", "hanging", "trapped", "f7", "backrank", "mates"]);

// ------------------------------------------------------------ the steps of a theme
function stepsOf(theme) {
  if (theme.course) {
    const names = { theory: "Theory", openings: "Openings", classic: "Classic", test: "Test", ...theme.names };
    return [...Object.entries(names).map(([id, name]) => ({ id, name })), ...(DETECTED.has(theme.id) ? [{ id: "games", name: "Your games" }] : [])];
  }
  const list = [{ id: "idea", name: "Idea" }];
  if (theme.classic) list.push({ id: "classic", name: "Classic" });
  list.push({ id: "practise", name: "Practise" });
  if (DETECTED.has(theme.id)) list.push({ id: "games", name: "Your games" });
  return list;
}
function stepPics(theme, list, mine) {
  const p = path.progress(AREA, theme.id);
  return list.map((s) => {
    let pic = "";
    const chapter = s.id !== "games" && theme.chapters && theme.chapters.find((c) => c.step === s.id);
    if (chapter) pic = chapterPic(chapter);
    else if (s.id === "idea") pic = themePic(theme);
    else if (s.id === "classic") { const line = classicLine(theme); pic = picture(line, line.lead, line.ask[1]); }
    else if (s.id === "practise") { const lines = linesOf(theme), line = lines[Math.min(1, lines.length - 1)]; pic = line ? picture(line, 1) : picture(demoLine(theme), 0, []); }
    else if (mine && mine.length) pic = minePic(mine[0]);
    else pic = app.stillBoard(START, "w");
    return { ...s, pic, done: p.done.includes(s.id) };
  });
}
// A moment of yours: the position, and the move you played in red.
function minePic({ m, me }) {
  let arrow = "";
  try {
    const b = new Position(m.fen), mv = b.move(m.played);
    arrow = `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(mv.from + mv.to, THREAT, me === "b")}</svg>`;
  } catch (err) { arrow = ""; }
  return app.stillBoard(m.fen, me) + arrow;
}
const slipTile = (x) => ({ id: x.m.id, name: `You played ${x.m.played}`, sub: `${x.g.opponent ? `vs ${x.g.opponent}` : ""}${dayText(x.g.date) ? ` · ${dayText(x.g.date)}` : ""}`, pic: minePic(x) });
const doneCount = (theme) => { const p = path.progress(AREA, theme.id); return stepsOf(theme).filter((s) => p.done.includes(s.id)).length; };
const finished = (theme) => doneCount(theme) >= stepsOf(theme).length;

// ------------------------------------------------------------ the pick page
// The bar over Middlegame: every kind of tactic, the plans, and the courses that mix the tactics.
// `plans` = the tiles of the plans (planTiles in planspath.js).
let mixed = [];              // those courses, from courses/index.json
async function loadMixed() { if (!mixed.length) mixed = (await loadIndex().catch(() => [])).filter((c) => c.group === "tactics" && c.kind !== "Endgame tactics"); }
const learnedAll = (c) => { const s = status(c); return s.learned >= s.total; };
export async function middleBar(deps, plans) {
  if (!app) app = deps;
  await loadMixed();
  const kinds = GROUPS.map((g) => ({ id: g.id, name: g.short, icon: g.icon, done: ORDER.filter((t) => g.themes.includes(t.id) && finished(t)).length, of: g.themes.length }));
  if (plans.length) kinds.push({ id: "plans", name: "Plans", icon: "PP", done: plans.filter((p) => p.done).length, of: plans.length });
  if (mixed.length) kinds.push({ id: "mixed", name: "Mixed", icon: "QR", done: mixed.filter(learnedAll).length, of: mixed.length });
  const sum = (key) => kinds.reduce((n, k) => n + k[key], 0);
  return [{ id: "all", name: "All", icon: "KQ", done: sum("done"), of: sum("of") }, ...kinds].map((k) => ({ ...k, n: `${k.done}/${k.of}` }));
}
/** The Tactics page; with `theme` (the address e4c5.org/tactics/fork) that theme's page. */
export async function showTactics(theme, deps) {
  app = deps;
  if (theme && THEMES.some((t) => t.id === theme)) return openTheme(theme);
  const me = (turn += 1);
  app.setNav(VIEW);
  app.track("view-tactics");
  app.loading();
  let plans = [], kinds;
  try {
    [plans] = await Promise.all([app.plans(deps).catch(() => []), load()]);
    kinds = await middleBar(deps, plans);
  } catch (err) {
    app.view.innerHTML = `<div class="card"><h2>The tactics did not load</h2><button class="btn" id="retry">Try again</button></div>`;
    document.getElementById("retry").onclick = () => showTactics(null, deps);
    return;
  }
  if (me !== turn || !document.querySelector(`#nav [data-view="${VIEW}"].current`)) return;
  drawPick(path.kindAt(AREA), kinds, plans, missed());
}

function drawPick(at, kinds, plans, mine) {
  const kind = (kinds.find((k) => k.id === at) || kinds[0]).id, group = GROUPS.find((g) => g.id === kind);
  const list = group ? ORDER.filter((t) => group.themes.includes(t.id)) : ORDER;
  // What the board opens on: the theme you were in, else the one you miss most, else the first course not done.
  const begun = path.started(AREA).map((p) => list.find((t) => t.id === p.id)).find((t) => t && !finished(t));
  const worst = list.filter((t) => mine[t.id] && !finished(t)).sort((a, b) => mine[b.id].length - mine[a.id].length)[0];
  const first = begun || worst || list.find((t) => t.course && !finished(t)) || list.find((t) => !finished(t)) || list[0];
  const why = begun ? "Carry on" : worst ? "Most missed in your games" : "Start here";
  // Mixed has no themes of its own: its next course is on the board.
  const course = kind === "mixed" ? mixed.find((c) => !status(c).learned || status(c).fresh.length) || mixed[0] : null;
  picked = course ? null : first.id;
  const tile = (t) => {
    const n = doneCount(t), all = stepsOf(t).length, miss = (mine[t.id] || []).length;
    return { id: t.id, name: t.name, pic: themePic(t), on: t.id === picked,
      tag: [n >= all ? "✓ Done" : n ? `${n} of ${all}` : t.course && !miss ? "Full course" : "", miss ? `Missed ${miss}×` : ""].filter(Boolean).join(" · ") };
  };
  const part = (title, tiles) => `<h3 class="section">${title}</h3>${path.tiles(tiles)}`;
  const parts = GROUPS.filter((g) => kind === "all" || g === group).map((g, i) =>
    part(`${esc(g.name)}${i ? "" : newTag("middlegame-bar")}`, g.themes.map((id) => tile(THEMES.find((t) => t.id === id)))));
  if (kind === "all" && plans.length) parts.push(part("Plans by pawn structure", plans.map((p) => ({ ...p, id: `plan-${p.id}`, sub: "" }))));
  if ((kind === "all" || kind === "mixed") && mixed.length) parts.push(part("Mixed courses", mixed.map((c) => courseTile(c, app.stillBoard(c.cover, c.side)))));
  // What you missed of a kind in your own games: each moment is a puzzle.
  const slips = group ? [...new Map(list.flatMap((t) => mine[t.id] || []).map((x) => [x.m.id, x])).values()] : [];
  if (slips.length) parts.push(part(`Missed ${slips.length}× in your games`, slips.slice(0, 4).map((x) => ({ ...slipTile(x), id: `slip:${x.m.id}` }))));
  app.view.innerHTML = `${path.bar(kinds, kind, true)}<div class="path-pick with-board tp-pick">
    <div class="path-pick-board"><div class="card tp-now">
      ${boardHtml}
      <p class="tp-cap" id="tp-cap"></p>
      <div class="tp-now-foot"><div><p class="eyebrow" id="tp-why">${esc(course ? "Start here" : why)}</p><h2 id="tp-name">${esc(course ? course.title : first.name)}</h2></div>
        <button class="btn" id="tp-go">${(course ? status(course).learned : doneCount(first)) ? "Continue" : "Start"}</button></div>
    </div></div>
    <div>${parts.join("")}</div>
  </div>`;
  path.wireBar(app.view, (id) => {
    if (id === "plans") { turn += 1; return app.openPlans("plans"); }
    drawPick(path.kindAt(AREA, id), kinds, plans, mine);
  });
  opening = course ? "" : first.say;
  document.getElementById("tp-go").onclick = () => { if (!course) return openTheme(picked); turn += 1; app.openCourse(course.id); };
  path.wirePick(app.view, (id) => {
    if (id.startsWith("plan-")) { turn += 1; return app.openPlans(id); }
    if (id.startsWith("slip:")) { turn += 1; return app.drill([id.slice(5)], kinds.find((k) => k.id === kind).name); }
    if (id.startsWith("course:")) { turn += 1; return app.openCourse(id.slice(7)); }
    if (!wide() || id === picked) return openTheme(id);
    picked = id;
    const t = THEMES.find((x) => x.id === id);
    for (const b of app.view.querySelectorAll("[data-path-pick]")) b.classList.toggle("on", b.dataset.pathPick === id);
    document.getElementById("tp-why").textContent = "";
    document.getElementById("tp-name").textContent = t.name;
    opening = t.say;
    document.getElementById("tp-go").textContent = doneCount(t) ? "Continue" : "Start";
    watch(demoLine(t));
  });
  if (!course) { watch(demoLine(first)); return; }
  turn += 1;
  app.Board.mount({ fen: course.cover, legal: [], flipped: course.side === "b", interactive: false, onMove: () => {} });
}

// ------------------------------------------------------------ the page of a theme
async function openTheme(id, at = null) {
  const theme = THEMES.find((t) => t.id === id);
  if (!theme) return showTactics(null, app);
  const me = (turn += 1);
  app.setNav(VIEW, { sub: id, name: theme.name });
  try { await Promise.all([load(), loadChapters(theme)]); } catch (err) { return showTactics(null, app); }
  if (me !== turn || !document.querySelector(`#nav [data-view="${VIEW}"].current`)) return;
  window.scrollTo(0, 0);
  const mine = missed()[id] || [];
  const list = stepsOf(theme), p = path.progress(AREA, id);
  const open = at || (list.some((s) => s.id === p.at) ? p.at : null) || (list.find((s) => !p.done.includes(s.id)) || list[0]).id;
  // `chapter`: the opening that is read, in the step of the openings.
  const draw = (step, chapter = null) => {
    path.stepAt(AREA, id, step);
    if (theme.course) keepPlace(theme, (x) => { x.open = chapter; });
    const inside = chapter && theme.chapters.find((c) => c.id === chapter);
    app.view.innerHTML = path.shell({ back: inside ? list.find((s) => s.id === "openings").name : "Tactics", pic: themePic(theme), eyebrow: inside ? theme.name : "Middlegame tactics", title: inside ? inside.name : theme.name,
      steps: stepPics(theme, list, mine), at: step });
    app.view.querySelector(".path").classList.add(...(theme.course ? ["seeing", "tp-course"] : ["tp-page"]));      // the steps in one row, so that the board is in view
    document.getElementById("app").dataset.layout = "theme";
    path.wireShell(app.view, (s) => { turn += 1; draw(s); }, () => (inside ? ctx.go("openings") : showTactics(null, app)));
    const body = document.getElementById("path-body");
    const ctx = { theme, list, mine, body, chapter: inside, go: (s, c) => { turn += 1; draw(s, c); },
      done: (s) => { path.stepDone(AREA, id, s); path.drawSteps(app.view, stepPics(theme, list, mine), step, (x) => { turn += 1; draw(x); }); },
      after: (s) => list[list.findIndex((x) => x.id === s) + 1] || null };
    ({ idea: stepIdea, classic: theme.course ? stepGame : stepClassic, practise: stepPractise, games: stepGames, theory: stepTheory, openings: stepOpenings, test: stepTest })[step](ctx);
  };
  draw(open, open === "openings" && theme.course ? placeIn(theme).open : null);
}

// The end of a step: on to the next one, or back to the themes.
function nextRow(ctx, step, quiet = false) {
  const next = ctx.after(step);
  const html = next ? path.nextButton(next.name) : `<button class="btn path-next" id="path-next">All tactics &#8250;</button>`;
  return quiet ? html.replace('class="btn ', 'class="btn quiet ') : html;
}
function wireNext(ctx, step) {
  const b = document.getElementById("path-next"), next = ctx.after(step);
  if (b) b.onclick = () => (next ? ctx.go(next.id) : showTactics(null, app));
}

// ---- A full course: the chapters of its steps, each read page by page (tacticread.js).
function read(ctx, chapter, end, more = {}) {
  const { theme, body } = ctx, head = app.view.querySelector(".path-head"), place = placeIn(theme);
  head.insertAdjacentHTML("beforeend", `<span class="tr-n"></span>`);
  app.track("tactics-course");
  readChapter(body, chapter, { Board: app.Board, face: FACE, at: place.at[chapter.id], end: { label: end.label, go: () => {
    keepPlace(theme, (x) => { x.at[chapter.id] = 0; if (!x.done.includes(chapter.id)) x.done.push(chapter.id); });
    end.go();
  } },
  title: chapter.name, eyebrow: chapter.as ? `You play ${chapter.as}` : "",
  onPage: (i) => { head.querySelector(".tr-n").textContent = `${i + 1} / ${chapter.pages.length}`; keepPlace(theme, (x) => { x.at[chapter.id] = i; }); },
  book: async (id, at, title) => { app.loading(); app.book(id, await chapterAt(id, at, title), theme.name); }, books: theme.books, ...more });
}
// A book can get new chapters after the course was written: then the title of the chapter counts, not its number.
async function chapterAt(id, at, title) {
  try {
    const { chapters } = await loadCourse(id);
    if (!title || (chapters[at] && chapters[at].title === title)) return at;
    const found = chapters.findIndex((c) => c.title === title);
    return found < 0 ? at : found;
  } catch (err) { return at; }
}
// On to the step after this one, which is done with it.
const onwards = (ctx, step) => { const next = ctx.after(step); return { label: `Next: ${next.name}`, go: () => { path.stepDone(AREA, ctx.theme.id, step); ctx.go(next.id); } }; };
const chapterOf = (ctx, step) => ctx.theme.chapters.find((c) => c.step === step);

function stepTheory(ctx) { read(ctx, chapterOf(ctx, "theory"), onwards(ctx, "theory")); }
function stepGame(ctx) { read(ctx, chapterOf(ctx, "classic"), onwards(ctx, "classic")); }

// The openings where the tactic arises: pick one, or go on to the next you have not read.
function stepOpenings(ctx) {
  const { theme, body } = ctx, all = theme.chapters.filter((c) => c.step === "openings"), place = placeIn(theme);
  if (ctx.chapter) {
    const left = all.find((c) => c !== ctx.chapter && !place.done.includes(c.id));
    const plural = ctx.list.find((s) => s.id === "openings").name;
    return read(ctx, ctx.chapter, left ? { label: `Next ${plural.toLowerCase().replace(/s$/, "")}`, go: () => ctx.go("openings", left.id) } : onwards(ctx, "openings"),
      { up: { label: plural, go: () => ctx.go("openings") } });
  }
  const tag = (c) => (place.done.includes(c.id) ? "✓ Done" : place.at[c.id] ? `${place.at[c.id] + 1} of ${c.pages.length}` : `You play ${c.as}`);
  body.innerHTML = path.tiles(all.map((c) => ({ id: c.id, name: c.name, sub: c.sub, pic: chapterPic(c), tag: tag(c) })))
    + (all.every((c) => place.done.includes(c.id)) ? nextRow(ctx, "openings") : "");
  path.wirePick(body, (id) => ctx.go("openings", id));
  wireNext(ctx, "openings");
}

// The test: a mixed round of positions; then how it went, with every position to look at again.
function stepTest(ctx) {
  const { theme, body } = ctx, chapter = chapterOf(ctx, "test"), place = placeIn(theme);
  const again = (at) => {
    if (at === 0) keepPlace(theme, (x) => { x.test = {}; });
    keepPlace(theme, (x) => { x.at.test = at; x.done = x.done.filter((c) => c !== "test"); });
    ctx.go("test");
  };
  if (!place.done.includes("test")) {
    return read(ctx, chapter, { label: "Your result", go: () => { path.stepDone(AREA, theme.id, "test"); ctx.go("test"); } },
      { onSolved: (i, first) => keepPlace(theme, (x) => { if (!(i in x.test)) x.test[i] = first; }) });
  }
  const right = chapter.pages.filter((p, k) => place.test[k]).length;
  body.innerHTML = `<div class="tr-result"><h3>${right} of ${chapter.pages.length} at the first try</h3>
      <div class="pair tp-actions"><button class="btn quiet" id="tp-fresh">New puzzles</button>${nextRow(ctx, "test")}</div></div>
    ${path.tiles(chapter.pages.map((p, k) => ({ id: String(k), name: p.head, pic: pagePic(chapter, p), tag: place.test[k] ? "✓" : "Look again" })))}
    <button class="btn quiet tp-old" id="tp-again">Take the test again</button>`;
  wireNext(ctx, "test");
  path.wirePick(body, (k) => again(Number(k)));
  document.getElementById("tp-again").onclick = () => again(0);
  document.getElementById("tp-fresh").onclick = () => { turn += 1; app.track("tactics-fresh"); app.puzzles(theme.set, theme.name); };
}

// ---- 1. The idea: it plays itself on a small position, then you play it.
async function stepIdea(ctx) {
  const { theme, body } = ctx, line = demoLine(theme);
  opening = theme.say;
  body.innerHTML = `<div class="tp-stage">
    <div class="tp-board">${boardHtml}</div>
    <div class="card tp-side">
      <div class="course-coach"><div class="course-who"><span class="q-face course-face"><img src="art/ai-coach.webp?v=20261229s" alt="Coach"></span><p class="course-move" id="tp-move"></p></div>
        <p class="walk-say" id="tp-cap"></p></div>
      <div class="tp-dock" id="tp-dock"></div>
      ${theme.about ? `<p class="muted tp-about">${esc(theme.about)}</p>` : ""}
    </div></div>`;
  const dock = (html) => { const el = document.getElementById("tp-dock"); if (el) el.innerHTML = html; return el; };
  const seen = async () => {
    dock("");
    if (!(await watch(line))) return;
    if (!dock(`<div class="pair"><button class="btn quiet" id="tp-again">Again</button><button class="btn" id="tp-try">Your turn</button></div>`)) return;
    document.getElementById("tp-again").onclick = seen;
    document.getElementById("tp-try").onclick = yours;
  };
  const yours = async () => {
    dock("");
    const slips = await solve(line);
    if (slips === null) return;
    app.track("tactics-idea");
    ctx.done("idea");
    if (!dock(`<div class="pair"><button class="btn quiet" id="tp-again">Again</button>${nextRow(ctx, "idea")}</div>`)) return;
    document.getElementById("tp-again").onclick = seen;
    wireNext(ctx, "idea");
  };
  seen();
}

// What the full-screen board needs to know about a line of this path.
function hooks(theme, { n, of, label, me, loose, next }) {
  return {
    // One row over the board on a phone; the wide screen has the names in the card beside it.
    top: `<div class="progress tp-top"><b class="cat-line">${esc(label)} · you play ${me === "w" ? "White" : "Black"}</b>${of > 1
      ? `<div class="track"><i style="width:${(100 * (n - 1)) / of}%"></i></div><span class="label">${n} of ${of}</span>` : ""}</div>`,
    eyebrow: "Tactics", label: theme.name, loose, hintButton: true,
    quiet: () => true, hint: () => "", ring: "", patient: 60000, ringAfter: 100000, slowAfter: 60000,
    done: (r) => [r.slips || r.revealed ? theme.say : "Clean.", r.told ? `${r.told.label}: ${r.told.note}` : ""].filter(Boolean).join(" "),
    next,
  };
}
// The course a loose line (a famous game) is played in.
const looseCourse = (theme, line, chapter) => ({ id: "tactics-path", title: "Tactics", group: "tactics", kind: "Middlegame tactics", side: line.me, chapters: [{ title: chapter || theme.name }], lines: [line] });

// ---- 2. A famous game, played up to its moment: you find the moves.
function stepClassic(ctx) {
  const { theme, body } = ctx, c = CLASSICS[theme.classic], line = classicLine(theme);
  const played = path.progress(AREA, theme.id).done.includes("classic");
  body.innerHTML = `<div class="tp-stage">
    <div class="tp-board tp-still">${picture(line, line.lead, line.ask[1])}</div>
    <div class="card tp-side">
      ${c.where ? `<p class="eyebrow">${esc(c.where)}</p>` : ""}
      <h2>${esc(c.name)}</h2>
      <p class="muted">${esc(c.who)}</p>
      <button class="btn" id="tp-play">${played ? "Play it again" : "Play it"}</button>
      ${played ? nextRow(ctx, "classic") : ""}
    </div></div>`;
  wireNext(ctx, "classic");
  document.getElementById("tp-play").onclick = () => {
    app.track("tactics-classic");
    const h = hooks(theme, { n: 1, of: 1, label: c.name, me: line.me, loose: true, next: () => {
      path.stepDone(AREA, theme.id, "classic");
      const next = ctx.after("classic");
      openTheme(theme.id, next ? next.id : "classic");
    } });
    app.runLine(looseCourse(theme, line, `${c.who}${c.where ? `, ${c.where}` : ""}`), line, { ...h, title: c.name });
  };
}

// ---- 3. Practise: the tactics course lines of the theme, then fresh puzzles.
function stepPractise(ctx) {
  const { theme, body } = ctx, lines = linesOf(theme);
  const puzzles = () => { turn += 1; app.track("tactics-fresh"); app.puzzles(theme.set, theme.name); };
  if (!lines.length) {
    body.innerHTML = `<div class="tp-stage"><div class="tp-board"><div class="tp-still">${picture(demoLine(theme), 0, [])}</div></div>
      <div class="card tp-side"><div class="pair tp-actions"><button class="btn" id="tp-fresh">New puzzles</button>${nextRow(ctx, "practise", true)}</div></div></div>`;
    wireNext(ctx, "practise");
    document.getElementById("tp-fresh").onclick = () => { path.stepDone(AREA, theme.id, "practise"); puzzles(); };
    return;
  }
  const now = Date.now();
  const fresh = lines.filter((l) => !known(l.id)), due = lines.filter((l) => known(l.id) && known(l.id).d <= now);
  const isDone = !fresh.length;
  const todo = fresh.length ? fresh : due.length ? due : lines;
  body.innerHTML = `<div class="pair tp-actions">
      <button class="btn" id="tp-start">${!isDone ? (fresh.length < lines.length ? "Carry on" : "Start") : due.length ? `Review ${due.length}` : "All again"}</button>
      <button class="btn quiet" id="tp-fresh">New puzzles</button></div>
    ${path.tiles(lines.map((l, i) => ({ id: l.id, name: String(i + 1), pic: picture(l, mineAt(l, 0) ? 0 : 1, []),
      tag: !known(l.id) ? "New" : known(l.id).d <= now ? "Due" : "✓" })))}
    ${isDone ? nextRow(ctx, "practise") : ""}`;
  if (isDone) ctx.done("practise");
  wireNext(ctx, "practise");
  const run = (todo, k = 0) => {
    if (k >= todo.length) return openTheme(theme.id, "practise");
    const line = todo[k];
    app.runLine(line.course, line, hooks(theme, { n: k + 1, of: todo.length, label: theme.name, me: line.me, loose: false, next: () => run(todo, k + 1) }));
  };
  document.getElementById("tp-start").onclick = () => { app.track("tactics-practise"); run(todo); };
  // A tile starts there, and Next goes on through the tiles after it; only the last one comes back
  // here (Sebastian, 2026-12-24: "When you click next make sure it goes to the next puzzle not just
  // the overview with all the puzzles").
  path.wirePick(body, (id) => run(lines, Math.max(0, lines.findIndex((l) => l.id === id))));
  document.getElementById("tp-fresh").onclick = puzzles;
}

// ---- 4. Your games: where you missed this tactic, as puzzles from your own games.
function stepGames(ctx) {
  const { theme, body, mine } = ctx;
  const games = app.games();
  if (!games.length) {
    body.innerHTML = `<div class="card"><h2>No games yet</h2><button class="btn" id="tp-import">Import games</button></div>`;
    document.getElementById("tp-import").onclick = app.importGames;
    return;
  }
  if (!mine.length) {
    ctx.done("games");
    body.innerHTML = `<div class="card"><h2>Not missed once in ${games.length} game${games.length === 1 ? "" : "s"}</h2>${nextRow(ctx, "games")}</div>`;
    wireNext(ctx, "games");
    return;
  }
  const shown = mine.slice(0, 8);
  const drill = (ids) => { app.track("tactics-mine"); path.stepDone(AREA, theme.id, "games"); app.drill(ids, `Tactics · ${theme.name}`); };
  body.innerHTML = `<div class="pair tp-actions"><button class="btn" id="tp-mine">Practise ${mine.length === 1 ? "it" : mine.length > 10 ? "10 of them" : `all ${mine.length}`}</button>${nextRow(ctx, "games", true)}</div>
    <h3 class="section">Missed ${mine.length}× in your games</h3>
    ${path.tiles(shown.map(slipTile))}`;
  wireNext(ctx, "games");
  document.getElementById("tp-mine").onclick = () => drill(mine.slice(0, 10).map((x) => x.m.id));
  path.wirePick(body, (id) => drill([id]));
}

export function leaveTactics() { turn += 1; }
