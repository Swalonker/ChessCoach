// Your own puzzles: a stretch of moves from a game you played, picked by you,
// played back as a puzzle (you find your moves, your opponent's replies are
// the ones from the game). Also the list of finished games against the coach
// they are picked from.
//
// Both lists live in localStorage and follow your account like every other
// chess-coach.* key (lists are joined by id when two devices changed them).

const GAMES_KEY = "chess-coach.coach-games";
const PUZZLES_KEY = "chess-coach.my-puzzles";
const MAX_GAMES = 40, MAX_PUZZLES = 200;
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

function read(key) {
  try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : []; } catch (err) { return []; }
}
function write(key, list) {
  try { localStorage.setItem(key, JSON.stringify(list)); } catch (err) { /* a convenience only */ }
}
const newId = (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ------------------------------------------------------------ coach games
const validGame = (g) => g && typeof g === "object" && typeof g.id === "string" && typeof g.moves === "string"
  && (g.me === "w" || g.me === "b");

/** Finished games against the coach, newest first. */
export function coachGames() {
  return read(GAMES_KEY).filter(validGame).sort((a, b) => (b.at || 0) - (a.at || 0));
}

/** Keeps a finished game: moves in UCI, your colour, the level, the result (1, 0.5, 0). */
export function saveCoachGame({ me, elo, score, moves, who = "" }) {
  const list = moves.filter((m) => UCI.test(m));
  if (list.length < 2) return null;
  const game = { id: newId("cg"), at: Date.now(), me, elo: Math.round(elo) || 0, score, who, moves: list.join(" ") };
  write(GAMES_KEY, [game, ...coachGames()].slice(0, MAX_GAMES));
  return game;
}

export const gameMoves = (game) => game.moves.split(" ").filter((m) => UCI.test(m));

// ------------------------------------------------------------ puzzles
const validPuzzle = (p) => p && typeof p === "object" && typeof p.id === "string" && !p.gone
  && typeof p.fen === "string" && Array.isArray(p.sol) && p.sol.length > 0 && p.sol.every((m) => UCI.test(m));

/** Your puzzles, newest first. */
export function myPuzzles() {
  return read(PUZZLES_KEY).filter(validPuzzle).sort((a, b) => (b.at || 0) - (a.at || 0));
}

/**
 * The stretch of a game that a pick covers. `plies` are the game's moves
 * ({ uci, san, before }), `me` is "w" or "b", `from` and `to` are 1-based
 * move indexes as tapped. The stretch starts and ends with a move of yours:
 * a start on your opponent's move moves on to your reply, an end on your
 * opponent's move steps back to yours. Returns { from, to } or null.
 */
export function snapRange(plies, me, from, to) {
  const mine = (i) => i >= 1 && i <= plies.length && plies[i - 1].before.split(" ")[1] === me;
  let a = Math.max(1, Math.min(from, to)), b = Math.min(plies.length, Math.max(from, to));
  if (!mine(a)) a += 1;
  if (!mine(a)) return null;
  if (!mine(b)) b -= 1;
  if (b < a) b = a;
  return { from: a, to: b };
}

/** Saves the stretch as a puzzle. `source` says where it is from, in a few words. */
export function savePuzzle(plies, me, range, source, game = null) {
  const first = plies[range.from - 1], prev = plies[range.from - 2];
  const puzzle = {
    id: newId("mp"), at: Date.now(), fen: first.before, me,
    sol: plies.slice(range.from - 1, range.to).map((p) => p.uci),
    last: prev ? prev.uci : null, lastSan: prev ? prev.san : "",
    move: Number(first.before.split(" ")[5]) || 1, source: String(source || "").slice(0, 80),
    game: game || null, solved: 0,
  };
  write(PUZZLES_KEY, [puzzle, ...read(PUZZLES_KEY)].slice(0, MAX_PUZZLES));
  return puzzle;
}

/** A puzzle already saved for exactly this stretch, if any. */
export function findPuzzle(fen, sol) {
  return myPuzzles().find((p) => p.fen === fen && p.sol.join(" ") === sol.join(" ")) || null;
}

/** Removed puzzles leave a marker, so another device does not bring them back. */
export function removePuzzle(id) {
  write(PUZZLES_KEY, read(PUZZLES_KEY).map((p) => (p && p.id === id ? { id, gone: 1, at: p.at } : p)));
}

export function puzzleSolved(id, clean) {
  write(PUZZLES_KEY, read(PUZZLES_KEY).map((p) => (p && p.id === id && !p.gone
    ? { ...p, solved: (p.solved || 0) + 1, clean: Boolean(clean), last_at: Date.now() } : p)));
}

/** How many of your own moves a puzzle asks for. */
export const puzzleLength = (p) => Math.ceil(p.sol.length / 2);
