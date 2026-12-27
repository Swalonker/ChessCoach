// Which plan a quiet slip in the middlegame was about: the kinds behind "Plans" on the page of what to
// improve (skillsview.js). Sebastian, 2026-12-25: "I think there's much more than just those four plans,
// and I'd like there to be more options."
//
// The better move tells: a rook that belonged on an open file, a pawn that should have hit their pawns, a
// knight with a square no pawn can take from it. Only what stands on the board counts, nothing is guessed,
// and the first kind that fits is the one. `squares` is where to look: they are lit on the small board.

import { Position } from "./position.js?v=2026123131m";
import { VALUE, exchange } from "./facts.js?v=2026123131m";

const FILES = "abcdefgh";
const other = (colour) => (colour === "w" ? "b" : "w");
const fileOf = (square) => FILES.indexOf(square[0]);
const rankOf = (square) => Number(square[1]);
const nameOf = (file, rank) => (file >= 0 && file < 8 && rank >= 1 && rank <= 8 ? FILES[file] + rank : "");
/** A rank as `colour` counts it: his own first rank is 1. */
const seen = (square, colour) => (colour === "w" ? rankOf(square) : 9 - rankOf(square));
const apart = (a, b) => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));
const wholeFile = (square) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => square[0] + r);

/** What there is to know about a position before a move is looked at. */
function read(board) {
  const men = { w: board.pieces("w"), b: board.pieces("b") };
  const pawns = { w: men.w.filter((p) => p.type === "p").map((p) => p.square), b: men.b.filter((p) => p.type === "p").map((p) => p.square) };
  const king = { w: men.w.find((p) => p.type === "k").square, b: men.b.find((p) => p.type === "k").square };
  return { board, men, pawns, king };
}
const onFile = (pos, colour, file) => pos.pawns[colour].filter((s) => fileOf(s) === file);
/** Does `t` stand further up the board than `s`, as `colour` goes? */
const beyond = (colour, s, t) => seen(t, colour) > seen(s, colour);
const isPassed = (pos, colour, square) => [-1, 0, 1].every((d) => onFile(pos, other(colour), fileOf(square) + d).every((t) => !beyond(colour, square, t)));
/** The squares a pawn of `colour` on `square` hits. */
const pawnHits = (square, colour) => [-1, 1].map((d) => nameOf(fileOf(square) + d, rankOf(square) + (colour === "w" ? 1 : -1))).filter(Boolean);
const guardedByPawn = (pos, colour, square) => pos.pawns[colour].some((s) => pawnHits(s, colour).includes(square));
/** Can a pawn of `colour` still come to hit `square`? */
const pawnMayHit = (pos, colour, square) => [-1, 1].some((d) => onFile(pos, colour, fileOf(square) + d).some((s) => seen(s, colour) < seen(square, colour)));
/** A pawn that no other pawn can guard any more, or that stands doubled: something to aim at. */
const isWeak = (pos, colour, square) => {
  const near = [-1, 1].flatMap((d) => onFile(pos, colour, fileOf(square) + d));
  return !near.some((s) => seen(s, colour) <= seen(square, colour)) || onFile(pos, colour, fileOf(square)).length > 1;
};
/** The squares the piece on `square` could go to if it were its turn, taking included. */
const reach = (board, square) => {
  const { color } = board.get(square), out = [];
  for (const f of FILES) for (let r = 1; r <= 8; r += 1) {
    const to = f + r, there = to !== square && (board.get(to) || {});
    if (there && there.color !== color && board.attackers(to, color).includes(square)) out.push(to);
  }
  return out;
};
const hits = (board, square, target) => board.attackers(target, board.get(square).color).includes(square);
const castled = (king, colour) => seen(king, colour) <= 2 && ![3, 4].includes(fileOf(king));

/** The kind of a slip: { id, squares }. `m` = a mistake of an archive game, tag "middlegame" (weakspots.js categoryOf).
 *  Without `played` it is the kind of the better move alone: tools/plan_kinds.mjs sorts the Lichess puzzles with it. */
export function planOf(m) {
  if (known.has(m)) return known.get(m);
  let kind = { id: "improve", squares: [] };
  try { kind = look(m); } catch (err) { /* a position that cannot be read: nothing special to say */ }
  known.set(m, kind);
  return kind;
}
const known = new WeakMap();

function look(m) {
  const pos = read(new Position(m.fen)), me = pos.board.turn(), them = other(me);
  const after = new Position(m.fen), best = after.move(m.best), then = read(after);
  const mine = m.played ? new Position(m.fen).move(m.played) : null;
  const { from, to } = best, type = best.piece, theirKing = pos.king[them], ownKing = pos.king[me];
  const say = (id, ...squares) => ({ id, squares: squares.flat().filter(Boolean) });

  if (type === "k") return say("king", to);

  // Taking: a piece for a piece is a trade, a pawn for a pawn is about the tension between them.
  if (best.captured && best.captured !== "p" && type !== "p") return say("trade", to);
  if (best.captured && type === "p") return say(best.captured === "p" ? "tension" : "trade", to);

  if (type === "p") {
    if (isPassed(pos, me, from) && seen(to, me) >= 4) return say("passed", to);
    const struck = pawnHits(to, me).filter((s) => { const p = pos.board.get(s); return p && p.color === them; });
    const piece = struck.find((s) => pos.board.get(s).type !== "p");
    if (piece) return say("drive", piece);
    const pawn = struck[0] || pos.pawns[them].find((s) => pawnHits(s, them).includes(to));
    if (pawn) return say("break", pawn);
    if (castled(theirKing, them) && Math.abs(fileOf(to) - fileOf(theirKing)) <= 1 && seen(to, me) >= 4 && apart(ownKing, to) > 2) return say("attack", theirKing);
  }

  // What was played instead: a trade that should have waited, a pawn that let go of the tension or of the king.
  if (mine && mine.captured && mine.piece !== "p" && mine.captured !== "p") return say("trade", mine.to);
  if (mine && mine.captured === "p" && mine.piece === "p") return say("tension", mine.to);
  if (mine && mine.piece === "p" && castled(ownKing, me) && Math.abs(fileOf(mine.from) - fileOf(ownKing)) <= 1 && seen(mine.from, me) <= 3) return say("king", mine.to);

  if (type === "p") {
    if (castled(ownKing, me) && apart(ownKing, from) === 1) return say("king", to);
    const stopped = stops();
    if (stopped) return say("stop", stopped);
    return seen(to, me) >= 4 ? say("space", to) : say("small", to);
  }

  const file = fileOf(to), free = (f) => !onFile(pos, me, f).length;
  if (type === "r" && seen(to, me) === 7) return say("seventh", to);
  if ("rq".includes(type) && fileOf(from) !== file && free(file)) {
    if (!onFile(pos, them, file).length) return say("file", wholeFile(to));
    if (type === "r") return say("file", wholeFile(to));
  }
  if ("nb".includes(type) && seen(to, me) >= 5 && seen(to, me) <= 6 && file >= 1 && file <= 6 && !pawnMayHit(pos, them, to)) return say("outpost", to);

  // An attack: the piece comes near the king, or hits squares beside him that it did not hit before.
  const ring = [-1, 0, 1].flatMap((df) => [-1, 0, 1].map((dr) => nameOf(fileOf(theirKing) + df, rankOf(theirKing) + dr))).filter(Boolean);
  const aims = (board, square) => ring.filter((s) => s !== square && hits(board, square, s)).length;
  if (after.inCheck() || (aims(after, to) >= 1 && aims(after, to) > aims(pos.board, from) && (apart(to, theirKing) <= 3 || type === "q" || type === "b"))) return say("attack", theirKing);

  // A weak pawn: a new piece hits one of theirs, or guards one of yours that is under fire.
  const theirs = pos.pawns[them].find((s) => isWeak(pos, them, s) && hits(after, to, s) && !hits(pos.board, from, s) && !guardedByPawn(pos, them, s));
  if (theirs) return say("weak", theirs);
  const own = pos.pawns[me].find((s) => pos.board.attackers(s, them).length && hits(after, to, s) && !hits(pos.board, from, s) && !guardedByPawn(pos, me, s));
  if (own) return say("weak", own);
  const runner = pos.pawns[them].find((s) => isPassed(pos, them, s) && seen(s, them) >= 4 && fileOf(s) === file && beyond(them, s, to));
  if (runner) return say("passed", runner);

  if (type !== "r" && ["d4", "e4", "d5", "e5"].includes(to)) return say("centre", to);

  const gone = stops();
  if (gone) return say("stop", gone);
  if (reach(after, to).length > reach(pos.board, from).length + 1 || seen(from, me) === 1) return say(type === "q" ? "queen" : type === "r" ? "rook" : "wake", from);
  return say("improve", to);

  // Their best answer to the move you played, when the better move would not have allowed it any more.
  function stops() {
    const answer = (m.refutation || [])[0];
    if (!answer || !mine || !pos.board.get(answer.slice(0, 2))) return "";
    const a = answer.slice(0, 2), b = answer.slice(2, 4), man = then.board.get(a);
    if (!man || man.color !== them) return "";
    if (!after.can(a, b)) return b;
    const landed = new Position(after.fen());
    landed.move({ from: a, to: b, promotion: "q" });
    return exchange(landed, b) > (then.board.get(b) ? VALUE[then.board.get(b).type] : 0) ? b : "";
  }
}
