// The moves of a game that deserve a sign of their own: a brilliant move ("!!") and a tricky one ("!?").
//
// Brilliant: you give up a piece, or a rook for a knight or bishop, and it is a good move (best or close to it). Stockfish says how good
// the move is, the board says that something is really given: they can take it, and what you take back does not make up for it.
//
// Tricky: a sound move that leaves something to take, they take it, and that is their mistake: a trap that worked.
//
// Both are read from what the engine saw in the game (`looks`, one evaluation per position, see lookAtGame in core.js),
// so they need no search of their own. core.js has the moves looked at a second time before it believes them.

import { Position } from "./position.js?v=2026123131m";
import { VALUE, exchange, passed } from "./facts.js?v=2026123131m";

const GIVEN = 2;              // points: a knight for a pawn, a rook for a bishop
const SOUND = 5, FAIR = 5;    // winning chances a brilliant and a tricky move may give up (the Excellent and Good badges)
const FELL = 10;              // and what the answer to a trap costs at least (a mistake)
const EVEN = 40;              // a sacrifice that leaves you worse is not brilliant
const WON = 95;               // from here on nearly every move wins: only the engine's own choice or a mate counts
const AHEAD = 9;              // with a rook more than they have it takes no courage

/** Counts up when the rules above change, so that games marked by older rules are looked at again. */
export const GEM_RULES = 2;

const other = (colour) => (colour === "w" ? "b" : "w");
const points = (board, colour) => board.pieces(colour).reduce((sum, p) => sum + VALUE[p.type], 0);

/** What `from` wins by taking on `to`, once the other side has taken back the best thing it can, there or elsewhere. */
function profit(board, from, to) {
  if (!board.can(from, to)) return 0;
  const them = board.turn(), next = new Position(board.fen()), made = next.move({ from, to, promotion: "q" });
  if (!made.captured || next.isCheckmate()) return made.captured ? 100 : 0;
  const back = next.pieces(them).reduce((most, p) => (p.type === "k" ? most : Math.max(most, exchange(next, p.square))), 0);
  return VALUE[made.captured] + (made.promotion ? 8 : 0) - back;
}

/** The piece (no pawn) that the side to move wins most with: {from, to, gain}, or null. */
function onOffer(board) {
  let best = null;
  for (const p of board.pieces(other(board.turn()))) {
    if (p.type === "k" || p.type === "p") continue;
    for (const from of board.attackers(p.square)) {
      const gain = profit(board, from, p.square);
      if (gain > (best ? best.gain : 0)) best = { from, to: p.square, gain };
    }
  }
  return best;
}

/** What a move gives away for good: {from, to, gain}, their way to take it. Null when nothing is, or nothing could be saved. */
function gives(ply) {
  const start = new Position(ply.before), after = new Position(ply.after), prey = start.get(ply.uci.slice(2, 4));
  const took = (prey ? VALUE[prey.type] : 0) + (ply.uci[4] ? VALUE[ply.uci[4]] - 1 : 0);
  const offer = onOffer(after);
  if (!offer || offer.gain - took < GIVEN) return null;
  // A piece that is lost whatever you do is no sacrifice.
  const saves = start.moves().some((uci) => {
    if (uci === ply.uci) return false;
    const board = new Position(ply.before), made = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }), left = onOffer(board);
    return !left || left.gain - (made.captured ? VALUE[made.captured] : 0) < GIVEN;
  });
  return saves ? offer : null;
}

/**
 * The brilliant and the tricky moves of a game, of both sides: [{ply, kind, take}]. `ply` counts from 0, `take` is the move that
 * takes what was offered. `loss(i)`: the winning chances that move i gave up; `chances(i)`: those of the side that
 * played move i, after it; `best(i)`: it was the engine's own choice.
 */
export function gemsIn(plies, { loss, chances, best }) {
  const gems = [];
  plies.forEach((p, i) => {
    const lost = loss(i), now = chances(i), me = p.before.split(" ")[1];
    if (lost > FAIR || now < EVEN) return;
    if (lost <= SOUND && (now < WON || best(i))) {
      const start = new Position(p.before), take = points(start, me) - points(start, other(me)) < AHEAD && gives(p);
      if (take) return gems.push({ ply: i, kind: "brilliant", take: take.from + take.to });
    }
    const reply = plies[i + 1], then = plies[i + 2];
    if (!reply || loss(i + 1) < FELL || (then && loss(i + 2) >= FELL)) return;
    const [from, to] = [reply.uci.slice(0, 2), reply.uci.slice(2, 4)], after = new Position(p.after);
    if (!after.get(to) || profit(after, from, to) < 1) return;
    // The bait has to be new: what could be taken a move earlier already was simply left standing.
    const start = new Position(p.before), was = start.get(to);
    if (was && was.color === me && !start.inCheck() && profit(passed(start), from, to) >= 1) return;
    gems.push({ ply: i, kind: "tricky", take: from + to });
  });
  return gems;
}

/** The two signs, as they stand in a list of games, on the board and in a review. */
export const GEMS = {
  brilliant: { name: "Brilliant", mark: "!!", colour: "#1fa8b8" },
  tricky: { name: "Tricky", mark: "!?", colour: "#a779d6" },
};

/**
 * Has the engine look a second time at the moves that would get a sign: a quick look can take a plain blunder for a sacrifice.
 * `look(places)` looks at those positions with a budget of at least `budget` and replaces what `looks` has of them.
 */
export async function confirmGems(plies, looks, find, budget, look) {
  for (let round = 0; round < 3; round++) {
    const doubts = new Set();
    for (const { ply, kind } of find()) for (const k of kind === "tricky" ? [ply, ply + 1, ply + 2] : [ply, ply + 1]) {
      if (looks[k] && looks[k].pv.length && looks[k].budget < budget) doubts.add(k);
    }
    if (!doubts.size) return;
    await look([...doubts].sort((a, b) => a - b));
  }
}

const NAMES = { n: "knight", b: "bishop", r: "rook", q: "queen" };
const standing = (cp, mine) => (cp >= 9000 ? "it ends in mate" : cp >= 80 ? `${mine ? "you are" : "they are"} ${cp >= 300 ? "winning" : "better"}` : "the game stays level");

/** Why a move has its sign, in a sentence. `m` is its record in the review, `next` that of the answer, `mine` whether you played it. */
export function gemSays(m, next, mine) {
  const board = new Position(m.fen_before);
  board.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] });
  const prey = board.get(m.take.slice(2, 4)), san = board.move({ from: m.take.slice(0, 2), to: m.take.slice(2, 4), promotion: "q" }).san;
  const piece = prey.type === "p" ? "pawn" : NAMES[prey.type];
  if (m.gem === "tricky") return `A trap: **${san}** takes the ${piece}, and that is ${mine ? "their" : "your"} ${next.class}.`;
  return `${mine ? "You give" : "They give"} up the ${piece}: **${san}** takes it, and ${standing(m.eval_after, mine)}.`;
}
