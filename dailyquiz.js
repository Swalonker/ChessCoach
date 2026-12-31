// The quiz of the daily routine (Sebastian, 2026-12-25: "some mix of some of these multiple choice
// questions ... just like a general mix based on where you are, based on your elo"): eight questions of
// every kind the site has, one after another on the same board.
//
//   squares   which square is this, tap a square, play the move you read (only for who still learns them)
//   opening   why a move of your openings is played (courses/quiz/<course>.json)
//   idea      a puzzle of your level: which tactic wins here
//   plan      a crowded position a step above your level: what is the idea here (a tactic or a plan), then the moves
//   ending    what an ending is worth, or where the piece belongs (courses/quiz/endings.json, tools/build_daily.mjs)
//   winning   who stands better (winning.js)
//   book      a question or a move from a section of a book you have read (bookquiz.js)
//
// The part of your game with the lowest rating gets the questions that are left over. What you miss
// comes back on another day until you have it.
//
// routine.js starts it as its stage before the game. app.js passes `deps`: { view, Board, setNav, track, strip,
// face, buzz, legalMoves, fenAfter, sanOf, pack(theme, level), ready(puzzle),
// words(fen, uci, me) }.

import { loadCourse, loadIndex, loadQuiz, known, quizPick, answered, START } from "./courses.js?v=20261234c";
import { boardRow, stillBoard } from "./pieces.js?v=20261234c";
import { logAttempt } from "./traininglog.js?v=20261234c";
import { marks } from "./tacticread.js?v=20261234c";
import { ALL, askSquare, markSquare, squaresKnown } from "./squaresview.js?v=20261234c";
import { CHOICES, marksOf, remember, winningQuestions } from "./winning.js?v=20261234c";
import { Position } from "./position.js?v=20261234c";
import { planOf } from "./planskinds.js?v=20261234c";
import { readQuestion as bookAbout } from "./bookquiz.js?v=20261234c";

const V = "20261234c";
const KEY = "chess-coach.daily-quiz";    // { missed: [{ q (the question), t }], seen: { id: when } }
export const SIZE = 8;
const KEEP = 20, SEEN = 200, BACK = 2;   // missed questions kept, questions remembered, missed ones asked again per day
const RIGHT = "#3fa765", WRONG = "#d1524b", HERE = "#e0b93a";
const EMPTY = "8/8/8/8/8/8/8/8 w - - 0 1";
const NAME = { squares: "Squares", opening: "Opening", idea: "Tactic", plan: "Idea", loose: "Loose piece", ending: "Endgame", winning: "Who is winning", book: "Book" };
// Which questions train each part of the game (skills.js).
const PART = { openings: "opening", loose: "idea", tactics: "idea", plans: "plan", endgames: "ending" };

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
function shuffled(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const ends = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);
const turnOf = (fen) => fen.split(" ")[1];
const sideName = (c) => (c === "w" ? "White" : "Black");
const cap = (t) => t.replace(/^./, (c) => c.toUpperCase());

function read() {
  let v = {};
  try { v = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { /* the first quiz */ }
  return { missed: Array.isArray(v.missed) ? v.missed : [], seen: v.seen || {} };
}
function keep(v) {
  const seen = Object.entries(v.seen).sort((a, b) => b[1] - a[1]).slice(0, SEEN);
  try { localStorage.setItem(KEY, JSON.stringify({ missed: v.missed.slice(-KEEP), seen: Object.fromEntries(seen) })); } catch (err) { /* this visit only */ }
}
const day = (t) => new Date(t).toDateString();

// ------------------------------------------------------------ the questions
// A question is plain data, so that a missed one can be kept:
//   { id, kind, say, fen, side, last, arrows, lane, blind (no letters and numbers at the edge),
//     options: [{ t (words) or f (a board), s (said when picked) }], right (index)
//     or tap: [squares] or play: uci,
//     yes, no (the coach's words after it), then: { fen, last, arrows, lane, film: [{ fen, last, arrows }] } }

// What a square's name tells: the file by the piece that starts there, the rank by the pawns.
const FILE = { a: "the a-file is the left edge from White's side", b: "the b-file is where a knight starts, on the queen's side", c: "the c-file is where a bishop starts, next to the queen",
  d: "the d-file is where the queens start", e: "the e-file is where the kings start", f: "the f-file is where a bishop starts, next to the king",
  g: "the g-file is where a knight starts, on the king's side", h: "the h-file is the right edge from White's side" };
const RANK = { 1: "row 1 has White's pieces", 2: "row 2 has White's pawns", 3: "row 3 is one step in front of White's pawns", 4: "row 4 is as far as White's pawns go on their first move",
  5: "row 5 is as far as Black's pawns go on their first move", 6: "row 6 is one step in front of Black's pawns", 7: "row 7 has Black's pawns", 8: "row 8 has Black's pieces" };
const PIECE = { N: "N is the knight", B: "B is the bishop", R: "R is the rook", Q: "Q is the queen", K: "K is the king" };
const laneOf = (sq) => ALL.filter((s) => s !== sq && (s[0] === sq[0] || s[1] === sq[1]));
const squareWords = (sq) => `${cap(FILE[sq[0]])}, and ${RANK[sq[1]]}.`;

function nameQuestion(side) {
  const sq = askSquare(side), f = "abcdefgh", at = f.indexOf(sq[0]), rank = Number(sq[1]);
  // The names people mix it up with: a file or a rank beside it, and the square counted from the other side.
  const near = [f[at - 1] + rank, f[at + 1] + rank, sq[0] + (rank - 1), sq[0] + (rank + 1), f[7 - at] + rank, sq[0] + (9 - rank)].filter((s) => ALL.includes(s) && s !== sq);
  return { id: `sq-name-${sq}${side}`, kind: "squares", square: sq, say: "Which square is this?", fen: EMPTY, side, blind: true, last: [sq],
    options: [{ t: sq }, ...shuffled([...new Set(near)]).slice(0, 3).map((t) => ({ t }))], right: 0, short: 4, quick: true,
    yes: squareWords(sq), no: squareWords(sq), then: { fen: EMPTY, last: [sq], lane: laneOf(sq) } };
}
function tapQuestion(side) {
  const sq = askSquare(side);
  return { id: `sq-tap-${sq}${side}`, kind: "squares", square: sq, say: `Tap ${sq}.`, fen: EMPTY, side, blind: true, tap: [sq], quick: true,
    yes: squareWords(sq), no: squareWords(sq), then: { fen: EMPTY, last: [sq], lane: laneOf(sq) } };
}
// A move of an opening by its name, to play on the board.
async function readQuestion(app, courses) {
  const course = await loadCourse(pick(courses)), lines = course.lines.filter((l) => !l.fen && l.moves.length > 8), line = pick(lines);
  const plies = line.moves.map((m, i) => i).filter((i) => i >= 4 && i < 16);
  const n = pick(plies), before = line.moves.slice(0, n).map((m) => m.uci), uci = line.moves[n].uci;
  const fen = app.fenAfter(START, before), san = app.sanOf(fen, uci), to = uci.slice(2, 4), castles = san.startsWith("O-O");
  const words = castles ? `${san.startsWith("O-O-O") ? "O-O-O is castling long" : "O-O is castling short"}: the king goes two squares and the rook jumps over it.`
    : `${PIECE[san[0]] || "No letter in front means a pawn"}. ${san.includes("x") ? "The x means it takes. " : ""}${cap(FILE[to[0]])}, and ${RANK[to[1]]}.`;
  return { id: `sq-play-${course.id}-${line.id}-${n}`, kind: "squares", square: castles ? "" : to, say: `Play ${san} for ${sideName(turnOf(fen))}.`, fen, side: course.side, last: ends(before[n - 1]),
    blind: true, play: uci, quick: true, yes: words, no: words,
    then: { fen: app.fenAfter(fen, [uci]), last: ends(uci), arrows: [{ uci, color: RIGHT }] } };
}

async function openingQuestion(app, courses) {
  const id = pick(courses), course = await loadCourse(id), q = pick(quizPick(await loadQuiz(id), 3));
  if (!q) return null;
  const side = course.side || "w", move = q.o[0].u;
  return { id: q.id, kind: "opening", course: id, title: course.title, say: q.q, fen: q.fen || "", side, last: ends(q.last), arrows: marks(q.draw, side),
    options: q.o.map(({ t, f, s }) => ({ t, f, s })), right: 0, yes: q.why, no: q.why,
    then: q.fen ? { fen: move ? app.fenAfter(q.fen, [move]) : q.fen, last: ends(move || q.last), arrows: marks(q.after || q.draw, side) } : null };
}

// The tactics to tell apart. A puzzle is asked only when it is about one of them.
const IDEAS = { fork: "A fork", pin: "A pin", skewer: "A skewer", discoveredAttack: "Discovered attack", mate: "Checkmate", trappedPiece: "Trapping a piece", promotion: "A pawn queens", deflection: "Luring a defender" };
const WHY = { fork: "One piece attacks two things at once, and only one can be saved.", pin: "A piece cannot move away, because something worth more stands behind it.",
  skewer: "The piece in front has to move, and the one behind it falls.", discoveredAttack: "One piece steps aside, and the piece behind it attacks.", mate: "The king is caught, whatever they play.",
  trappedPiece: "A piece has run out of safe squares.", promotion: "The pawn runs to the last row. It becomes a queen, or it costs them a piece.", deflection: "The piece that guards has to leave its post." };
// Themes that come close to one of these: with them a second answer could be right as well.
const BLUR = /^(attraction|capturingDefender|clearance|interference|xRayAttack|discoveredCheck|doubleCheck|intermezzo|sacrifice|underPromotion)$/;
const ideasIn = (p) => Object.keys(IDEAS).filter((k) => (k === "mate" ? p.themes.some((t) => /^mate/.test(t)) : p.themes.includes(k)));

// The solution as a film: every move with its arrow, then played.
function filmOf(app, p) {
  const film = [];
  let fen = p.fen;
  for (const uci of p.solution) {
    film.push({ fen, last: film.length ? film[film.length - 1].last : ends(p.last), arrows: [{ uci, color: turnOf(fen) === p.me ? RIGHT : WRONG }] });
    fen = app.fenAfter(fen, [uci]);
    film.push({ fen, last: ends(uci), arrows: [] });
  }
  return film;
}
// The solution as it is written: "12.Nc7+ Kd8 13.Nxa8".
function sans(app, p) {
  let fen = p.fen;
  return p.solution.map((uci, i) => {
    const san = app.sanOf(fen, uci), no = fen.split(" ")[5], white = turnOf(fen) === "w";
    fen = app.fenAfter(fen, [uci]);
    return white ? `${no}.${san}` : i ? san : `${no}...${san}`;
  }).join(" ");
}
function puzzleThen(app, p) {
  const end = p.solution.reduce((fen, uci) => app.fenAfter(fen, [uci]), p.fen);
  return { fen: end, last: ends(p.solution[p.solution.length - 1]), arrows: [], film: filmOf(app, p) };
}
async function ideaQuestion(app, level, seen) {
  // Only the mixed packs say everything a puzzle is about.
  const list = [...await app.pack("mixed", level), ...(level > 1 ? await app.pack("mixed", level - 1) : [])]
    .filter((p) => !seen[`lichess-${p.id}`] && ideasIn(p).length === 1 && !p.themes.some((t) => BLUR.test(t)));
  const keys = [...new Set(list.map((p) => ideasIn(p)[0]))];
  if (!keys.length) return null;
  const key = pick(keys), p = app.ready(pick(list.filter((x) => ideasIn(x)[0] === key)));
  const words = `${WHY[key]}\n${sans(app, p)}`, wrong = shuffled(Object.keys(IDEAS).filter((k) => k !== key)).slice(0, 3);
  return { id: `lichess-${p.id}`, kind: "idea", say: `${sideName(p.me)} to move. What wins here?`, fen: p.fen, side: p.me, last: ends(p.last),
    options: [{ t: IDEAS[key] }, ...wrong.map((k) => ({ t: IDEAS[k] }))], right: 0, short: 2, yes: words, no: `${IDEAS[key]}. ${words}`, then: puzzleThen(app, p) };
}

// What is the idea here? (Sebastian, 2026-12-29: "a situation where it's very difficult to see, but you get like an
// option list of, what is the idea here? ... can you win a piece? Can you start a pawn storm? ... a tactic idea or a
// plans idea", "and then of course show the moves after that as well".)
// A crowded position, a step above your level. Half of them are won by a tactic (the mixed packs), half by a plan
// (the plan-* packs, sorted by planskinds.js). The wrong answers are ones the solution rules out by itself: no pawn
// of yours moves in it, no rook comes to the seventh, the tactic is not among the puzzle's themes.
const DO = { fork: "Fork two pieces", pin: "Pin a piece", skewer: "Skewer two pieces", discoveredAttack: "Uncover an attack", mate: "Checkmate the king",
  trappedPiece: "Trap a piece", promotion: "Queen a pawn", deflection: "Lure a defender away",
  storm: "Storm the king with pawns", break: "Break open with a pawn", drive: "Chase a piece with a pawn", tension: "Take with the pawn", passed: "Push the passed pawn",
  file: "Take the open file", seventh: "A rook to the seventh row", outpost: "A piece to a strong square", centre: "A piece to the centre", wake: "Wake up a sleeping piece",
  trade: "Trade pieces", weak: "Win a weak pawn", king: "Bring the king to safety" };
const PLAN_WHY = { storm: "The pawn runs at their king and tears open the cover in front of him.", break: "The pawn hits their pawns, and the position opens for your pieces.",
  drive: "The pawn attacks a piece. It has to move, and you win time.", tension: "Two pawns could take each other. Now is the moment to take.",
  passed: "No pawn of theirs can stop this pawn, so every step is a threat.", file: "No pawn of yours stands on this file, so the piece looks straight into their position.",
  seventh: "On the row where their pawns start, the rook attacks them from the side.", outpost: "No pawn of theirs can chase the piece from this square any more.",
  centre: "From the centre the piece reaches both sides of the board.", wake: "A piece that did nothing at home gets a job.",
  trade: "A piece comes off for one worth the same, and what is left is better for you.", weak: "No pawn can guard that pawn, and it falls.",
  king: "The king leaves the danger before anything can hit him." };
// The sets whose name says plainly what the first move does. (Centre, wake and king are too loose a description of
// their puzzles to be the right answer; they are asked about only as answers that are wrong.)
const PLAN_SETS = ["break", "drive", "tension", "passed", "file", "seventh", "outpost", "trade", "weak"];
const CROWD = 20;         // pieces and pawns on the board: fewer, and there is little to overlook
const far = (sq, c) => (c === "w" ? Number(sq[1]) : 9 - Number(sq[1]));

// Your moves of a solution, as position.js tells them, and whether the last one mates.
function ownMoves(p) {
  const board = new Position(p.fen), mine = [];
  p.solution.forEach((uci, i) => { const m = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); if (i % 2 === 0) mine.push(m); });
  return { mine, mate: board.isCheckmate() };
}
// Is the pawn move a step of a storm: up the board, on or beside the file of their castled king, away from your own?
function storms(fen, m) {
  if (m.piece !== "p") return false;
  const board = new Position(fen), me = board.turn(), them = me === "w" ? "b" : "w";
  const king = (c) => board.pieces(c).find((x) => x.type === "k").square, theirs = king(them), own = king(me), file = (sq) => sq.charCodeAt(0);
  return far(theirs, them) <= 2 && ![100, 101].includes(file(theirs)) && Math.abs(file(m.to) - file(theirs)) <= 1 && far(m.to, me) >= 4 && Math.abs(file(own) - file(m.to)) > 2;
}
// The ideas that are certainly not in this solution.
function ruledOut(p, { mine, mate }, themes) {
  const me = p.me, any = (test) => mine.some(test), out = [];
  const pawn = any((m) => m.piece === "p"), no = (key, there) => { if (!there) out.push(key); };
  no("mate", mate);
  no("promotion", any((m) => m.promotion));
  for (const key of ["storm", "break", "drive", "tension", "passed"]) no(key, pawn);
  no("file", any((m) => "rq".includes(m.piece)));
  no("seventh", any((m) => m.piece === "r" && far(m.to, me) === 7));
  no("outpost", any((m) => "nb".includes(m.piece) && far(m.to, me) >= 4));
  no("centre", any((m) => ["d4", "e4", "d5", "e5"].includes(m.to)));
  no("wake", any((m) => m.piece !== "p" && m.piece !== "k" && far(m.from, me) === 1));
  no("trade", any((m) => m.captured && m.captured !== "p"));
  no("weak", any((m) => m.captured === "p"));
  no("king", any((m) => m.piece === "k"));
  // The tactics only where the puzzle says what it is about.
  if (themes) for (const key of ["fork", "pin", "skewer", "discoveredAttack", "trappedPiece", "deflection"]) no(key, themes.includes(key) || themes.some((t) => BLUR.test(t)));
  return out;
}
const crowded = (p) => p.fen.split(" ")[0].replace(/[^a-z]/gi, "").length >= CROWD;

async function planQuestion(app, level, seen) {
  const hard = Math.min(level + 1, 12), fresh = (list) => list.filter((p) => !seen[`lichess-${p.id}`]);
  const ways = shuffled(["tactic", "plan"]);
  for (const way of ways) {
    let key = "", raw = null;
    if (way === "tactic") {
      const list = fresh(await app.pack("mixed", hard)).filter((p) => crowded(p) && ideasIn(p).length === 1 && !p.themes.some((t) => BLUR.test(t) || /ndgame$/.test(t)));
      key = list.length ? pick([...new Set(list.map((p) => ideasIn(p)[0]))]) : "";
      raw = key ? pick(list.filter((p) => ideasIn(p)[0] === key)) : null;
    } else {
      for (const set of shuffled(PLAN_SETS)) {
        const list = fresh(await app.pack(`plan-${set}`, hard).catch(() => [])).filter(crowded);
        if (list.length) { raw = pick(list); key = set; break; }
      }
    }
    if (!raw) continue;
    const p = app.ready(raw), own = ownMoves(p), first = own.mine[0];
    let squares = [];
    if (way === "plan") {
      // The sorting is asked again, so that the answer and the lit squares are the ones of this very move.
      const kind = planOf({ fen: p.fen, best: first.san });
      if (kind.id !== key) continue;
      squares = kind.squares;
      if (["break", "drive"].includes(key) && storms(p.fen, first)) key = "storm";
    }
    const out = ruledOut(p, own, way === "tactic" ? p.themes : null).filter((k) => k !== key);
    // A tactic and a plan among the wrong answers where both can be had, so that the kind of idea is part of the question.
    const pool = shuffled(out.filter((k) => k !== "promotion")), tactic = way === "tactic" && pool.find((k) => IDEAS[k]), quiet = way === "tactic" && pool.find((k) => !IDEAS[k]);
    const wrong = [...new Set([tactic, quiet, ...pool].filter(Boolean))].slice(0, 3);
    if (wrong.length < 3) continue;
    const why = way === "tactic" ? WHY[key] : PLAN_WHY[key], words = `${why}\n${sans(app, p)}`, then = puzzleThen(app, p);
    if (squares.length) then.film[0].lane = squares;
    return { id: `lichess-${p.id}`, kind: "plan", say: `${sideName(p.me)} to move. What is the idea here?`, fen: p.fen, side: p.me, last: ends(p.last),
      options: [{ t: DO[key] }, ...wrong.map((k) => ({ t: DO[k] }))], right: 0, short: 2, yes: words, no: `${DO[key]}. ${words}`, then };
  }
  return null;
}

let endings = null;
async function endingQuestion(rating, seen) {
  endings = endings || fetch(new URL(`./courses/quiz/endings.json?v=${V}`, import.meta.url)).then((res) => { if (!res.ok) throw new Error(`endings: ${res.status}`); return res.json(); }).catch((err) => { endings = null; throw err; });
  const all = await endings, levels = rating < 1200 ? [1] : rating < 1600 ? [1, 2] : [2, 3], fit = all.filter((e) => levels.includes(e.level));
  // One you have not had, else the one longest ago.
  const fresh = fit.filter((e) => !seen[`end-${e.id}`]);
  const e = fresh.length ? pick(fresh) : fit.sort((a, b) => seen[`end-${a.id}`] - seen[`end-${b.id}`])[0];
  const { ask, me } = e, tap = ask.tap ? ask.tap.split(" ") : null;
  const lane = ask.lane ? laneSquares(ask.lane) : null;
  return { id: `end-${e.id}`, kind: "ending", say: e.say, fen: e.fen, side: me, arrows: marks(e.draw, me), lane: Array.isArray(e.lane) ? e.lane : e.lane ? laneSquares(e.lane) : null,
    ...(tap ? { tap } : { options: ask.pick.map((t) => ({ t })), right: ask.right }), yes: ask.yes, no: tap ? ask.yes : ask.no,
    then: { fen: e.fen, arrows: marks(ask.draw || e.draw, me).concat((tap || []).map((square) => ({ square, color: RIGHT }))), lane } };
}
// "b1-b8": the squares between two on a line.
function laneSquares(text) {
  if (Array.isArray(text)) return text;
  return text.split(" ").flatMap((part) => {
    const [a, b] = part.split("-");
    if (!b) return [a];
    const f = a.charCodeAt(0), r = Number(a[1]), df = Math.sign(b.charCodeAt(0) - f), dr = Math.sign(Number(b[1]) - r), out = [];
    for (let k = 0; k < 8; k++) { const sq = String.fromCharCode(f + k * df) + (r + k * dr); out.push(sq); if (sq === b) break; }
    return out;
  });
}

// Who stands better: winning.js has the positions, the words and the marks. One you missed or had there counts here too.
async function winningQuestion(rating, seen) {
  const [p] = await winningQuestions({ rating, count: 1, skip: Object.keys(seen).filter((id) => id.startsWith("win-")).map((id) => id.slice(4)) });
  if (!p) return null;
  const last = ends(p.last), { arrows, lane } = marksOf(p);
  return { id: `win-${p.id}`, position: p.id, kind: "winning", say: `You're ${sideName(p.me)}, and it is ${turnOf(p.fen) === p.me ? "your" : "their"} move. Who is winning?`, fen: p.fen, side: p.me, last,
    options: CHOICES.map((t) => ({ t })), right: p.answer, short: 3, yes: p.text, no: `${CHOICES[p.answer]}. ${p.text}`, then: { fen: p.fen, last, arrows, lane } };
}

// ------------------------------------------------------------ the mix
/** Whether the names of the squares belong in the quiz, for who has not said so: under about 1400, until you know them. */
export const squaresByLevel = (rating) => !rating || rating < 1400;

// The openings to ask about: the ones you started, with the one of today; without any, a first one for White.
async function yourOpenings(today) {
  const all = await loadIndex().catch(() => []), asks = all.filter((c) => c.group === "repertoire" || c.id === "e4-starter");
  const mine = asks.filter((c) => c.lines.some((l) => known(l.id))).map((c) => c.id);
  if (today && asks.some((c) => c.id === today)) mine.push(today);
  return mine.length ? [...new Set(mine)] : ["e4-starter"];
}

// The sections you read to their end, by book.
function sectionsRead() {
  const out = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const m = (localStorage.key(i) || "").match(/^chess-coach\.book\.(.+)\.read$/);
      const list = m ? JSON.parse(localStorage.getItem(m[0]) || "[]") : null;
      if (Array.isArray(list) && list.length) out[m[1]] = list;
    }
  } catch (err) { /* none */ }
  return out;
}
async function bookQuestion(seen) {
  const read = sectionsRead();
  for (const id of shuffled(Object.keys(read))) {
    const q = bookAbout(await loadCourse(id), read[id], seen);
    if (q) return q;
  }
  return null;
}

export const ideaForTest = planQuestion;
export async function makeQuiz(app, { rating, level, weakest, course, squares, size = SIZE }) {
  const kept = read(), courses = await yourOpenings(course), plan = [];
    if (squares) plan.push(...(squaresKnown() ? [pick(["name", "tap", "read"])] : ["name", "tap", "read"]));
  const names = plan.length;
  plan.push("opening", "idea", "plan", "ending", "winning");
  if (Object.keys(sectionsRead()).length) plan.push("book");
  const most = PART[weakest] || "idea", more = [most, "plan", "opening"];
  while (plan.length < size) plan.push(more[(plan.length - names - 5) % more.length]);

  // What you missed on another day takes the place of a question of its kind.
  const again = kept.missed.filter((m) => day(m.t) !== day(Date.now()) && (squares || m.q.kind !== "squares")).slice(0, BACK).map((m) => m.q);
  const side = () => (squaresKnown() && Math.random() < 0.5 ? "b" : "w"), used = new Set(again.map((q) => q.id));
  const make = { name: () => nameQuestion(side()), tap: () => tapQuestion(side()), read: () => readQuestion(app, courses), opening: () => openingQuestion(app, courses), idea: () => ideaQuestion(app, level, kept.seen),
    plan: () => planQuestion(app, level, kept.seen), ending: () => endingQuestion(rating || 1000, kept.seen), book: () => bookQuestion(kept.seen), winning: () => winningQuestion(rating || 1000, kept.seen) };
  const kindOf = (step) => (NAME[step] ? step : "squares");
  const list = [];
  for (const step of plan) {
    const old = again.findIndex((q) => q.kind === kindOf(step));
    if (old >= 0) { list.push(again.splice(old, 1)[0]); continue; }
    let q = null;
    for (const way of [step, step, "idea", "ending", "opening"]) {
      try { q = await make[way](); } catch (err) { q = null; }
      if (q && !used.has(q.id)) break;
      q = null;
    }
    if (q) { used.add(q.id); list.push(q); if (q.kind === "ending" || q.kind === "winning") kept.seen[q.id] = Date.now(); }
  }
  // The squares come in between the others; the rest in any order, no kind twice in a row where it can be helped.
  const quick = list.filter((q) => q.kind === "squares"), rest = shuffled(list.filter((q) => q.kind !== "squares")), out = [];
  while (rest.length || quick.length) {
    const wants = quick.length && (out.length % 3 === 0 || !rest.length);
    if (wants) { out.push(quick.shift()); continue; }
    const before = out.length ? out[out.length - 1].kind : "", at = rest.findIndex((q) => q.kind !== before);
    out.push(rest.splice(Math.max(0, at), 1)[0]);
  }
  return out;
}

/** What an answer leaves behind: missed ones are kept for another day, a right one is done with. */
function record(q, right) {
  const v = read();
  v.seen[q.id] = Date.now();
  v.missed = v.missed.filter((m) => m.q.id !== q.id);
  if (!right) v.missed.push({ q, t: Date.now() });
  keep(v);
  if (q.kind === "opening") answered(q.id, right, undefined, q.course);
  else logAttempt("quiz", `daily-${q.kind}/${q.id}`, right);
}

// ------------------------------------------------------------ the page
let now = null;      // { app, list, at, right, missed, timer, over }

/**
 * Runs the quiz. `next({ right, total, missed })` ends it and gives { say, buttons: [{ name, quiet, go }] } for its last page.
 * False when there is nothing to ask (no connection).
 */
export async function runQuiz(app, options, next, still = () => true) {
  const list = await makeQuiz(app, options);
  if (!still()) return true;
  if (list.length < 3) return false;
  page(app, list, next, "daily-quiz");
  return true;
}
/**
 * The same page for questions that are there already: the quiz at the end of a book's chapter
 * (bookquiz.js). What you miss comes once more at the end, and counts as missed.
 */
export function runList(app, list, next) {
  page(app, list.slice(), next, "book-quiz", true);
}
function page(app, list, next, name, again = false) {
  if (now) clearTimeout(now.timer);
  now = { app, list, total: list.length, again, at: 0, right: 0, missed: [], timer: 0, over: next };
  if (app.nav) app.nav(); else app.setNav(null);       // a book's quiz stays below its book
  document.getElementById("app").dataset.view = "puzzle";
  app.track(name);
  app.view.innerHTML = `<div class="puzzle course-board quiz-board routine-board dq"><div class="stage">
    ${app.strip}
    <p class="category" id="dq-label"></p>
    <div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>
    <p class="board-note" id="note"></p>
    </div><div class="side"><div class="scroll"><div id="quiz-box"></div></div><div class="dock"><div id="dock"></div></div></div></div>`;
  ask(now);
}
const here = (r) => now === r && document.querySelector(".dq #quiz-box");

function ask(r) {
  const { app } = r, q = r.list[r.at], page = document.querySelector(".dq"), wrap = page.querySelector(".board-wrap"), box = document.getElementById("quiz-box");
  const since = Date.now();
  window.scrollTo(0, 0);
  document.getElementById("dock").innerHTML = "";
  document.getElementById("dq-label").textContent = `${q.back ? "Once more" : `${r.at + 1} of ${r.total}`} · ${q.title || NAME[q.kind]}`;
  page.classList.toggle("dq-tap", !q.options);
  page.classList.toggle("dq-blind", Boolean(q.blind));
  page.dataset.kind = q.kind;
  wrap.hidden = !q.fen;
  let open = true;
  if (q.fen) {
    const legal = q.play ? app.legalMoves(q.fen) : [];
    app.Board.mount({ fen: q.fen, legal, flipped: q.side === "b", last: q.last, interactive: Boolean(q.play), onMove: (uci) => settle(uci === q.play || (q.also || []).includes(uci), uci) });
    app.Board.show({ fen: q.fen, legal, interactive: Boolean(q.play), last: q.last, arrows: q.arrows || [], lane: q.lane });
    if (q.tap) document.getElementById("board").addEventListener("pointerdown", (event) => {
      const sq = event.isPrimary && !event.button && event.target.closest("[data-sq]");
      if (open && sq) settle(q.tap.includes(sq.dataset.sq), sq.dataset.sq);
    });
  }
  const boards = q.options && Boolean(q.options[0].f);
  box.innerHTML = `<div class="card quiz-card">
    <div class="course-coach quiz-why quiz-ask"><div class="course-who">${app.face}</div><p class="walk-say">${esc(q.say)}</p></div>
    ${q.options ? `<div class="quiz-opts${boards ? " boards" : ""}${q.short ? ` short of-${q.short}` : ""}">${(q.kind === "ending" || q.kind === "winning" ? q.options.map((x, i) => i) : shuffled(q.options.map((x, i) => i))).map((i) =>
      `<button class="quiz-opt" data-o="${i}">${boards ? stillBoard(q.options[i].f, q.side) : `<span>${esc(q.options[i].t)}</span>`}</button>`).join("")}</div>` : ""}</div>`;
  const opts = box.querySelector(".quiz-opts");
  if (opts) opts.onclick = (event) => {
    const b = event.target.closest(".quiz-opt");
    if (!b || !open) return;
    const i = Number(b.dataset.o), right = i === q.right;
    opts.classList.add("done");
    for (const el of opts.children) { el.disabled = true; if (Number(el.dataset.o) === q.right) el.classList.add("right"); }
    if (!right) b.classList.add("wrong");
    settle(right, "", q.options[i]);
  };

  // Answered: `given` is the square or the move, `option` the answer that was picked.
  function settle(right, given, option) {
    open = false;
    if (q.back) { /* asked a second time: it was counted the first time */ } else if (right) r.right += 1; else r.missed.push(q);
    if (!q.back) record(q, right);
    if (!right && r.again && !q.back) r.list.push({ ...q, back: true });
    if (q.square) markSquare(q.square, q.side, !right ? "missed" : Date.now() - since > (q.play ? 9000 : 5000) ? "slow" : "quick");
    if (q.kind === "winning") remember(q.position, right);
    page.classList.remove("dq-blind");
    if (q.then) {
      const { fen, last, arrows = [], lane, film } = q.then;
      const slip = !right && given ? (q.play ? [] : [{ square: given, color: WRONG }]) : [];
      const show = (f) => app.Board.show({ fen: f.fen, legal: [], interactive: false, last: f.last || null, arrows: (f.arrows || []).concat(slip), lane: f.lane });
      if (film) play(r, q, film, (f) => { slip.length = f === film[0] ? slip.length : 0; show(f); });
      else if (q.play && !right) {
        // The move you were to find, from the position it is played in.
        app.Board.show({ fen: q.fen, legal: [], interactive: false, last: q.last, arrows: [] });
        app.Board.show({ fen: q.fen, legal: [], interactive: false, last: q.last, arrows });
      } else show({ fen, last, arrows: arrows.concat(q.tap && right ? [{ square: given, color: RIGHT }] : []), lane });
    }
    app.Board.react(right ? "good" : "bad");
    if (right && q.tap) app.buzz("move");
    const why = box.querySelector(".quiz-why");
    why.querySelector(".walk-say").innerHTML = `<b class="dq-verdict">${right ? "Right" : "Not quite"}</b> ${esc(right ? q.yes : `${option && option.s ? `${option.s}\n` : ""}${q.no}`)}`;
    why.classList.toggle("missed", !right);
    why.classList.remove("quiz-ask");
    const on = () => { if (now !== r) return; clearTimeout(r.timer); r.at += 1; if (r.at < r.list.length) ask(r); else finish(r); };
    // A square you know needs no reading: on by itself.
    if (right && q.quick) { r.timer = setTimeout(() => { if (here(r)) on(); }, 900); return; }
    document.getElementById("dock").innerHTML = `<div><button class="btn" id="dq-next">Next</button></div>`;
    document.getElementById("dq-next").onclick = on;
  }
}

// The solution plays by itself, a move at a time, and stands still at its end.
function play(r, q, film, show) {
  const at = r.at;
  let k = 0;
  const step = () => {
    if (!here(r) || r.at !== at) return;
    show(film[k]);
    k += 1;
    if (k < film.length) r.timer = setTimeout(step, k % 2 ? 1100 : 500);
  };
  step();
}

// A question you missed, as it looks with its answer.
function picture(q) {
  const t = q.then || {}, film = t.film && t.film[0], at = film || (q.play ? { ...t, fen: q.fen, last: q.last } : t);
  const right = q.options && q.options[q.right];
  const word = q.title ? q.title : q.kind === "squares" ? (q.play ? q.say.replace(/^Play (\S+) for.*/, "$1") : q.square) : right && right.t ? right.t : q.tap ? q.tap[0] : q.say;
  return { fen: at.fen || (right && right.f) || q.fen || EMPTY, side: q.side, last: at.last || [], marks: (at.arrows || []).filter((m) => m.uci || m.square), word: esc(word) };
}
function finish(r) {
  const { app } = r, page = document.querySelector(".dq"), end = r.over({ right: r.right, total: r.total, missed: r.missed });
  page.classList.add("dq-over");
  document.getElementById("dq-label").textContent = "";
  page.querySelector(".board-wrap").hidden = true;
  document.getElementById("quiz-box").innerHTML = `<div class="card dq-result">
    <div class="course-coach routine-say"><div class="course-who">${app.face}</div><p class="walk-say">${esc(end.say)}</p></div>
    <h2>${r.right} of ${r.total} right</h2>
    ${boardRow(r.missed.map(picture))}</div>`;
  document.getElementById("dock").innerHTML = `<div class="pair">${end.buttons.map((b, i) => `<button class="btn${b.quiet ? " quiet" : ""}" data-end="${i}">${esc(b.name)}</button>`).join("")}</div>`;
  for (const b of document.querySelectorAll("#dock [data-end]")) b.onclick = () => { if (now !== r) return; now = null; window.scrollTo(0, 0); end.buttons[Number(b.dataset.end)].go(); };
  window.scrollTo(0, 0);
}
