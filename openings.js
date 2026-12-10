// The opening trainer: a repertoire read from your own games.
//
// Two kinds of line come out of the archive:
//   - a trouble line: the moves of a game up to an early move where the engine
//     says you lost points, ending with the better move instead;
//   - a main line: the moves you and your opponents play most often, for as
//     long as at least two games agree.
// Each line is a list of moves from the starting position. Your own moves are
// the ones to play from memory; the opponent's are played for you.
//
// How well you know each line is kept in this browser, and decides when it
// comes back: a clean run waits longer each time, a slip brings it back tomorrow.

import { Chess } from "./chess.js?v=20261210za";
import { openingOf } from "./strategy.js?v=20261210za";

const EARLY = 15;          // a mistake up to this move counts as an opening mistake
const DEPTH = 20;          // main lines are followed for at most this many half-moves
const DAY = 86400000;
const WAIT = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };       // days until a line returns, by box
const KEY = "chess-coach.openings";

const colourOf = (game) => (game.colour === "White" ? "w" : "b");
const place = (fen) => fen.split(" ").slice(0, 4).join(" ");     // a position, whatever the move counters say

function movesOf(game) {
  if (game._opening) return game._opening;
  const board = new Chess();
  let moves = [];
  try {
    board.loadPgn(game.pgn || "");
    moves = board.history({ verbose: true }).slice(0, 2 * EARLY + 2).map((m) => ({
      uci: m.from + m.to + (m.promotion || ""), san: m.san, color: m.color, before: m.before, after: m.after }));
  } catch (err) { moves = []; }
  Object.defineProperty(game, "_opening", { value: moves, enumerable: false });
  return moves;
}

function sanAt(fen, uci) {
  try {
    const board = new Chess(fen);
    const made = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return { san: made.san, after: board.fen() };
  } catch (err) { return null; }
}

const idOf = (colour, moves) => colour + ":" + moves.filter((m) => !m.demo).map((m) => m.uci).join("");

/** Every line worth training, the costly ones first. */
export function repertoire(games) {
  const lines = [];
  const trouble = new Map();            // position -> the line that fixes it

  for (const game of games) {
    const me = colourOf(game), moves = movesOf(game);
    for (const mistake of game.mistakes || []) {
      if (Number(mistake.move_no) > EARLY || !(mistake.best_pv || []).length) continue;
      const at = moves.findIndex((m) => m.color === me && place(m.before) === place(mistake.fen));
      if (at < 2) continue;                                   // nothing to rehearse before it
      const spot = place(mistake.fen);
      if (trouble.has(spot)) {
        const known = trouble.get(spot);
        known.slips += 1;
        known.cost += Number(mistake.drop) || 0;
        continue;
      }
      const better = sanAt(mistake.fen, mistake.best_pv[0]);
      if (!better) continue;
      const path = moves.slice(0, at).map((m) => ({ uci: m.uci, san: m.san, mine: m.color === me }));
      path.push({ uci: mistake.best_pv[0], san: better.san, mine: true, key: true });
      // How the engine's line goes on, shown but not asked.
      let fen = better.after;
      for (const uci of mistake.best_pv.slice(1, 3)) {
        const next = sanAt(fen, uci);
        if (!next) break;
        path.push({ uci, san: next.san, mine: (path.length % 2 === 0) === (me === "w"), demo: true });
        fen = next.after;
      }
      const line = { kind: "trouble", colour: me, name: openingOf(game).name, moves: path, key: at,
        played: mistake.played, slips: 1, cost: Number(mistake.drop) || 0, move: Number(mistake.move_no),
        opponent: game.opponent };
      line.id = idOf(me, path);
      trouble.set(spot, line);
      lines.push(line);
    }
  }

  // Main lines: walk the moves that at least two games share.
  for (const me of ["w", "b"]) {
    const mine = games.filter((g) => colourOf(g) === me && movesOf(g).length >= 6);
    const walk = (group, depth, path) => {
      const next = new Map();
      for (const game of group) {
        const m = movesOf(game)[depth];
        if (!m) continue;
        if (!next.has(m.uci)) next.set(m.uci, { move: m, games: [] });
        next.get(m.uci).games.push(game);
      }
      const shared = [...next.values()].filter((n) => n.games.length >= 2).sort((a, b) => b.games.length - a.games.length);
      const myTurn = (depth % 2 === 0) === (me === "w");
      const position = group.length && movesOf(group[0])[depth] ? place(movesOf(group[0])[depth].before) : "";
      // Stop where the usual move is a known mistake: the trouble line covers it.
      if (!shared.length || depth >= DEPTH || (myTurn && trouble.has(position))) {
        const own = path.filter((m) => m.mine).length;
        if (own >= 3) {
          const line = { kind: "main", colour: me, name: openingOf(group[0]).name, moves: path, key: -1,
            games: group.length, slips: 0, cost: 0 };
          line.id = idOf(me, path);
          lines.push(line);
        }
        return;
      }
      // Your own move: the one you play most. Your opponent's: every move met twice.
      for (const branch of (myTurn ? shared.slice(0, 1) : shared.slice(0, 3))) {
        walk(branch.games, depth + 1, path.concat({ uci: branch.move.uci, san: branch.move.san, mine: myTurn }));
      }
    };
    walk(mine, 0, []);
  }

  const seen = new Set();
  return lines.filter((line) => (seen.has(line.id) ? false : seen.add(line.id)))
    .sort((a, b) => (b.kind === "trouble") - (a.kind === "trouble") || b.cost - a.cost || (b.games || 0) - (a.games || 0));
}

// ------------------------------------------------------------ what you know
function readProgress() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { return {}; }
}

/** The lines to train now: never tried or due, trouble lines first; `limit` at most. */
export function dueLines(lines, now = Date.now(), limit = 6) {
  const progress = readProgress();
  const due = lines.filter((line) => !progress[line.id] || progress[line.id].due <= now);
  return { due: due.slice(0, limit), waiting: lines.length - due.length, total: lines.length };
}

/** Record a run through a line. A clean run moves it up a box; a slip sends it back to the first. */
export function recordLine(id, clean, now = Date.now()) {
  const progress = readProgress();
  const box = clean ? Math.min(5, ((progress[id] && progress[id].box) || 0) + 1) : 1;
  progress[id] = { box, due: now + WAIT[box] * DAY };
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch (err) { /* a convenience only */ }
  return { box, days: WAIT[box] };
}

/** The line written out, e.g. "1. e4 c6 2. d4 d5". */
export function written(moves, upTo = moves.length) {
  return moves.slice(0, upTo).map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m.san}` : m.san)).join(" ");
}
