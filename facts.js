// What is true on the board: who can take what and come out ahead, what a move attacks,
// and whether a fork or a pin really works. Every sentence the coach makes up about a
// position (core.js, advice.js) asks here, so that he never calls a protected piece loose
// or an even trade a tactic. tools/check_words.mjs tries them on thousands of positions.
//
// Boards are Positions (position.js). A gain is counted in points: pawn 1, knight and
// bishop 3, rook 5, queen 9.

import { Position } from "./position.js?v=2026123131m";

export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const WORTH = { ...VALUE, k: 100 };              // for comparing two pieces: the king is worth most
const FILES = "abcdefgh";
const LINES = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
LINES.q = LINES.b.concat(LINES.r);
const other = (colour) => (colour === "w" ? "b" : "w");

/** The places of a FEN without the pieces on some squares. */
function cleared(places, squares) {
  const grid = places.split("/").map((row) => row.replace(/\d/g, (n) => ".".repeat(n)).split(""));
  for (const square of squares) grid[8 - Number(square[1])][FILES.indexOf(square[0])] = ".";
  return grid.map((row) => row.join("").replace(/\.+/g, (gap) => gap.length)).join("/");
}

/** The pieces that give check to the side to move. */
const checkers = (board) => (board.inCheck() ? board.attackers(board.pieces(board.turn()).find((p) => p.type === "k").square, other(board.turn())) : []);

/**
 * The same board with the other side to move: what could they do if you did nothing? In check you
 * cannot do nothing, and until it is answered you take nothing back: so the pieces that give the
 * check are left out, except the one on `keep`.
 */
export function passed(board, keep = "") {
  const parts = board.fen().split(" "), out = checkers(board).filter((square) => square !== keep);
  if (out.length) parts[0] = cleared(parts[0], out);
  parts[1] = other(parts[1]);
  parts[3] = "-";
  return new Position(parts.join(" "));
}

/** The pieces that can really take on `square` now (a pinned one cannot), cheapest first: [{square, type}]. */
export function takers(board, square) {
  const target = board.get(square);
  if (!target || target.color === board.turn()) return [];
  return board.attackers(square).filter((from) => board.can(from, square))
    .map((from) => ({ square: from, type: board.get(from).type }))
    .sort((a, b) => WORTH[a.type] - WORTH[b.type]);
}

/** What the side to move wins when `from` takes on `square` and both sides go on taking there as long as it pays. */
export function gainOf(board, from, square) {
  if (!board.can(from, square)) return 0;
  const next = new Position(board.fen());
  const made = next.move({ from, to: square, promotion: "q" });
  return VALUE[made.captured || "k"] + (made.promotion ? 8 : 0) - exchange(next, square);
}

/** The best way to take on `square`: with the cheapest piece, or with the king where nothing takes back. {by, gain} */
function capture(board, square) {
  const all = takers(board, square), last = all[all.length - 1];
  const ways = [all[0], all.length > 1 && last.type === "k" && last].filter(Boolean).map((by) => ({ by, gain: gainOf(board, by.square, square) }));
  return ways.sort((a, b) => b.gain - a.gain)[0] || { by: null, gain: 0 };
}

/** What the side to move wins by taking on `square`, or 0 when it is better left alone. */
export const exchange = (board, square) => Math.max(0, capture(board, square).gain);

/**
 * How the piece on `square` can be won, now or if it were the other side's turn: null, or
 * {gain, by: {square, type}, why}. `why` is "loose" (nothing takes back), "cheap" (a cheaper
 * piece attacks it) or "more" (more attackers than defenders).
 */
export function risk(board, square, boards = theirTurns(board, board.get(square).color)) {
  const { type } = board.get(square);
  let best = null;
  for (const { theirs, only } of boards) {
    const { by, gain } = !only ? capture(theirs, square)
      : { by: { square: only, type: theirs.get(only).type }, gain: theirs.can(only, square) ? gainOf(theirs, only, square) : 0 };
    if (gain < 1 || (best && gain <= best.gain)) continue;
    const next = new Position(theirs.fen());
    next.move({ from: by.square, to: square, promotion: "q" });
    best = { gain, by, why: !takers(next, square).length ? "loose" : VALUE[by.type] < VALUE[type] ? "cheap" : "more" };
  }
  return best;
}

/** The boards on which the other side could take something of `colour`. In check there is one more for each piece that gives it. */
function theirTurns(board, colour) {
  if (board.turn() !== colour) return [{ theirs: board }];
  return [{ theirs: passed(board) }, ...checkers(board).map((only) => ({ theirs: passed(board, only), only }))];
}

/** The pieces of `colour` that can be won, most valuable first: [{square, type, gain, by, why}], see risk(). */
export function atRisk(board, colour) {
  const boards = theirTurns(board, colour);
  return board.pieces(colour).filter((p) => p.type !== "k")
    .map(({ square, type }) => ({ square, type, ...risk(board, square, boards) })).filter((p) => p.gain)
    .sort((a, b) => VALUE[b.type] - VALUE[a.type]);
}

/** The capture on `to` that `from` threatens, as it is written down ("Qxd8"), or "" when it wins nothing. `anyway`: say it all the same. */
export function threat(board, from, to, anyway = false) {
  const turned = passed(board, from);
  if (!turned.can(from, to) || !(anyway || gainOf(turned, from, to) > 0)) return "";
  return turned.move({ from, to, promotion: "q" }).san;
}

/** Does the piece on `square` stay there? Not when it can be won, nor when a piece of its own worth can trade itself for it. */
function stays(board, square) {
  const worth = WORTH[board.get(square).type];
  return !takers(board, square).some((t) => WORTH[t.type] <= worth || gainOf(board, t.square, square) > 0);
}

/** The pieces of the other side that the piece on `square` attacks, the pawns left out. */
function eyed(board, square) {
  const { color: me } = board.get(square);
  return board.pieces(other(me)).filter((piece) => piece.type !== "p" && board.attackers(piece.square, me).includes(square));
}

/**
 * What the piece on `square`, which has just moved there, attacks and could win next:
 * [{square, type, gain}], the king (in check) and the most valuable first. No pawns.
 */
export function targets(board, square, seen = eyed(board, square)) {
  const mine = seen.length ? passed(board, square) : null;
  return seen.map(({ square: at, type }) => ({ square: at, type, gain: type === "k" ? 0 : gainOf(mine, square, at) }))
    .filter((t) => t.type === "k" || t.gain > 0)
    .sort((a, b) => WORTH[b.type] - WORTH[a.type]);
}

/**
 * The fork made by the piece that just moved to `square`: {piece, targets} or null. It attacks
 * two things it can win, and it cannot be taken itself. `sure` when the engine's line, whose
 * next move of the same side is `next`, takes one of them.
 */
export function forkBy(board, square, next = "") {
  const piece = board.get(square).type;
  if (piece === "k") return null;
  const seen = eyed(board, square);
  if (seen.length < 2 || !stays(board, square)) return null;
  const hit = targets(board, square, seen);
  return hit.length < 2 ? null : { piece, targets: hit, sure: hit.some((t) => t.square === next.slice(2, 4)) };
}

/** From `square` in one direction: the first two pieces of the other side with nothing of your own before them. */
function lined(board, square, [df, dr], me) {
  const seen = [];
  let f = FILES.indexOf(square[0]) + df, r = Number(square[1]) + dr;
  for (; f >= 0 && f < 8 && r >= 1 && r <= 8 && seen.length < 2; f += df, r += dr) {
    const piece = board.get(FILES[f] + r);
    if (piece && piece.color === me) break;
    if (piece) seen.push({ type: piece.type, square: FILES[f] + r });
  }
  return seen;
}

/** What the piece on `from` wins on `to` once the piece on `gone` has left the board. */
function gainWithout(board, gone, from, to) {
  const parts = board.fen().split(" ");
  parts[0] = cleared(parts[0], [gone]);
  return gainOf(new Position(parts.join(" ")), from, to);
}

/**
 * The pins and the skewers of the bishop, rook or queen on `square`, which has just moved
 * there or whose line was just opened: [{kind, front, back}], the pins first. A pin: the piece
 * in front cannot leave without losing the one behind it, and it cannot trade itself off.
 * A skewer: the piece in front has to go, wherever it goes, and the one behind it falls.
 */
export function linesBy(board, square) {
  const { type: mover, color: me } = board.get(square);
  const pairs = (LINES[mover] || []).map((way) => lined(board, square, way, me)).filter(([front, back]) => back && front.type !== "p");
  if (!pairs.length || !stays(board, square)) return [];
  const mine = passed(board, square), pins = [], skewers = [];
  for (const [front, back] of pairs) {
    if (WORTH[back.type] > WORTH[front.type]) {
      if (back.type === "k" || gainWithout(mine, front.square, square, back.square) > 0) pins.push({ kind: "pin", front, back });
    } else if (VALUE[back.type] >= 3 && WORTH[front.type] > WORTH[mover]) {
      const away = board.moves().filter((uci) => uci.startsWith(front.square));
      const falls = away.length && away.every((uci) => {
        const next = new Position(board.fen());
        next.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
        const at = next.get(back.square);
        return at && at.color !== me && gainOf(next, square, back.square) > 1;
      });
      if (falls) skewers.push({ kind: "skewer", front, back });
    }
  }
  return pins.concat(skewers);
}

/** Is the piece on `pinned` really held by the one on `by`: does the one on `behind` fall when it leaves the line? */
function holds(board, { by, pinned, behind }) {
  const { color } = board.get(by), mine = board.turn() === color ? board : passed(board, by);
  const free = board.turn() === color ? passed(board) : board;
  return !free.can(pinned, by) && gainWithout(mine, pinned, by, behind) > 0;
}

/**
 * What the coach game's engine sees in a position (its "insight"), counted again by the rules above: it calls a
 * piece hanging that is protected, every two pieces on a line a pin, and lets a king step along the line of a check.
 */
export function counted(insight, board) {
  const steps = (colour) => {
    const turn = board.turn() === colour ? board : passed(board), { square } = turn.pieces(colour).find((p) => p.type === "k");
    return turn.moves().filter((uci) => uci.startsWith(square) && Math.abs(uci.charCodeAt(0) - uci.charCodeAt(2)) < 2).length;
  };
  return { ...insight,
    loose: insight.loose.map((p) => ({ ...p, hanging: Boolean(risk(board, p.square)) })),
    pins: insight.pins.filter((p) => p.absolute || holds(board, p)),
    kings: insight.kings.map((k) => ({ ...k, escape_squares: steps(k.color[0]) })) };
}

/** The captures still due in a position: the best exchange of the side to move, as far as it pays, without the pieces on the squares `spare`. */
export function due(board, spare = new Set()) {
  const prizes = board.pieces(other(board.turn())).filter((p) => p.type !== "k" && !spare.has(p.square)).map((p) => ({ square: p.square, gain: exchange(board, p.square) }));
  const best = prizes.reduce((a, b) => (b.gain > a.gain ? b : a), { gain: 0 }), made = [];
  for (let now = board; best.gain > 0;) {
    const { by, gain } = capture(now, best.square);
    if (gain <= 0) break;
    now = new Position(now.fen());
    made.push(now.move({ from: by.square, to: best.square, promotion: "q" }));
  }
  return made;
}

/**
 * A line with its last exchange played out: {made, points}. `made` are the captures, [{color, type}] with the piece
 * taken, `points` is what the side to move wins (or, below 0, loses). A pawn that promotes counts as a pawn still:
 * that is technique, not a tactic.
 */
export function playedOut(fen, ucis) {
  const board = new Position(fen), me = board.turn(), queened = new Set(), made = [];
  const take = (m) => {
    if (m.captured) made.push({ color: m.color, type: queened.has(m.to) ? "p" : m.captured });
    if (queened.delete(m.from) || m.promotion) queened.add(m.to);
    else queened.delete(m.to);
  };
  for (const uci of ucis) {
    try { take(board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })); } catch (err) { break; }
  }
  if (!board.isCheckmate()) due(board, queened).forEach(take);
  return { made, points: made.reduce((sum, m) => sum + (m.color === me ? 1 : -1) * VALUE[m.type], 0) };
}

/** Only the points. */
export const swing = (fen, ucis) => playedOut(fen, ucis).points;
