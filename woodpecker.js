// The Woodpecker drill (e4c5.org/woodpecker, Train menu; Sebastian, 2026-12-30: "you analyze the games, then you see
// where the mistakes are mostly, and what else is possible to learn, and then based on this, you throw a bunch of
// puzzles ... and then you do the woodpecker drill on that. So I'm not talking about puzzles made from your own past games").
//
// One fixed set of Lichess puzzles (the packs of the Puzzles page). Your games only say how many of each tactic it
// holds: the kinds of mistake that cost you most (weakspots.js) get the most, and a quarter is spread over every
// tactic, so the ones that never came up in your games are learned too. The set is solved in the same order up to
// seven times; each round has half the days of the one before. No clock on a puzzle, and one wrong move is a miss.
//
// This file: the set, the rounds and the run that app.js's showTactic plays. The page is woodpeckerview.js.

import { Chess } from "./chess.js?v=20261232u";
import * as quest from "./quest.js?v=20261232u";
import { logAttempt } from "./traininglog.js?v=20261232u";

// { made, size, level, plan: [[theme, puzzles, share of them owed to your games in %]], list: ["fork-07/Ld3Ym", …],
//   rounds: [{ at, end, res: "1011…" (1 solved, 0 missed, - puzzle gone), ms: time spent solving }] }
const KEY = "chess-coach.woodpecker";
export const ROUNDS = 7, SIZES = [100, 250, 500];
const DAY = 24 * 60 * 60 * 1000;
const LONGEST = 10 * 60 * 1000;      // a puzzle left open counts as ten minutes at most
const NEW_SHARE = 0.25;              // of the set: spread over every tactic
const QUIET = 0.5;                   // a mistake that was no tactic says less about which tactic to train
const MARKS = 8;
const LOWEST = 700, HIGHEST = 2500;

export const THEMES = { fork: "Fork", pin: "Pin", skewer: "Skewer", discoveredAttack: "Discovered attack", doubleCheck: "Double check",
  hangingPiece: "Hanging piece", trappedPiece: "Trapped piece", capturingDefender: "Capture the defender", deflection: "Deflection",
  attraction: "Attraction", sacrifice: "Sacrifice", clearance: "Clearance", interference: "Interference", intermezzo: "In-between move",
  xRayAttack: "X-ray attack", defensiveMove: "Defensive move", quietMove: "Quiet move", mateIn2: "Mate in 2", mateIn3: "Mate in 3",
  backRankMate: "Back-rank mate", smotheredMate: "Smothered mate", kingsideAttack: "Kingside attack", exposedKing: "Exposed king",
  attackingF2F7: "Attack on f2 or f7", advancedPawn: "Advanced pawn", promotion: "Promotion", zugzwang: "Zugzwang" };

// A kind of mistake in your games (weakspots.js) and the tactics that train it, in parts.
const FROM = {
  missedMate: { mateIn2: 3, mateIn3: 2, backRankMate: 2, smotheredMate: 1 },
  allowedMate: { defensiveMove: 3, backRankMate: 2, mateIn2: 1 },
  hanging: { hangingPiece: 3, defensiveMove: 2, trappedPiece: 2 },
  free: { hangingPiece: 3, capturingDefender: 2, trappedPiece: 1 },
  takeback: { intermezzo: 2, hangingPiece: 2, capturingDefender: 1 },
  fork: { fork: 5, doubleCheck: 1 },
  pin: { pin: 3, skewer: 2, xRayAttack: 1 },
  tactic: { discoveredAttack: 3, deflection: 2, attraction: 2, sacrifice: 2, clearance: 1, interference: 1 },
  opening: { attackingF2F7: 2, hangingPiece: 1, fork: 1 },
  middlegame: { quietMove: 2, kingsideAttack: 2, exposedKing: 1, sacrifice: 1 },
  endgame: { advancedPawn: 2, promotion: 2, zugzwang: 1, quietMove: 1 },
};
const NO_TACTIC = new Set(["opening", "middlegame", "endgame"]);

export function read() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); return s && Array.isArray(s.list) && Array.isArray(s.rounds) ? s : null; } catch (err) { return null; }
}
function write(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (err) { /* this visit only */ }
}
export function clear() {
  try { localStorage.removeItem(KEY); } catch (err) { /* nothing kept */ }
}

// ------------------------------------------------------------ the plan
/**
 * How many puzzles of each tactic a set of `size` holds: [{ key, name, n, mine }], most first. `cats`: your weak
 * spots ({ key, lost }), or [] without games: then every tactic gets the same. `mine`: how much of n your games asked for (0 to 1).
 */
export function plan(cats, size) {
  const keys = Object.keys(THEMES), games = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const c of cats || []) {
    const parts = FROM[c.key], lost = (c.lost || 0) * (NO_TACTIC.has(c.key) ? QUIET : 1);
    if (!parts || !(lost > 0)) continue;
    const all = Object.values(parts).reduce((a, b) => a + b, 0);
    for (const [k, part] of Object.entries(parts)) games[k] += (lost * part) / all;
  }
  const total = Object.values(games).reduce((a, b) => a + b, 0), even = 1 / keys.length;
  const rows = keys.map((key) => {
    const yours = total ? ((1 - NEW_SHARE) * games[key]) / total : 0, w = total ? NEW_SHARE * even + yours : even;
    return { key, name: THEMES[key], w, mine: w ? yours / w : 0, n: Math.floor(w * size), rest: (w * size) % 1 };
  });
  // The puzzles that rounding down left over go to the largest remainders.
  let left = size - rows.reduce((a, r) => a + r.n, 0);
  for (const r of rows.slice().sort((a, b) => b.rest - a.rest)) { if (left-- <= 0) break; r.n += 1; }
  return rows.filter((r) => r.n).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map(({ key, name, n, mine }) => ({ key, name, n, mine }));
}

// ------------------------------------------------------------- the set
// A quarter a little under your level, the larger part above it, three in ten well above: easy, medium, hard.
const BANDS = [[-100, 0.25], [300, 0.3], [100, 0.45]];
const packName = (theme, n) => `${theme}-${String(n).padStart(2, "0")}`;

/**
 * Picks the puzzles and keeps the set. `level`: your puzzle rating. tell(done, of) while the packs load.
 * Resolves to the set, or null when too few puzzles could be loaded.
 */
export async function build(cats, size, level, tell = () => {}) {
  const rows = plan(cats, size), mid = Math.max(LOWEST, Math.min(HIGHEST, Math.round(level || 1200)));
  const held = (await quest.packIndex()).packs, seen = new Set(quest.seenIds()), used = new Set(), picked = [];
  let step = 0;
  for (const row of rows) {
    // A handful of a tactic comes from one pack, more of it from three.
    const bands = row.n < 6 ? [[100, 1]] : BANDS;
    let owed = row.n;
    for (const [i, [off, share]] of bands.entries()) {
      const want = i === bands.length - 1 ? owed : Math.min(owed, Math.round(row.n * share));
      owed -= want;
      let need = want;
      for (const n of quest.levelsAround(quest.packForRating(mid + off))) {
        if (need <= 0) break;
        if (!held[packName(row.key, n)]) continue;
        let pool = [];
        try { pool = (await quest.packPuzzles(row.key, n)).filter((p) => !used.has(p.id)); } catch (err) { continue; }
        const fresh = pool.filter((p) => !seen.has(p.id));
        if (fresh.length >= need) pool = fresh;
        while (need > 0 && pool.length) {
          const p = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
          used.add(p.id);
          picked.push({ ref: `${packName(row.key, n)}/${p.id}`, rating: p.rating, at: Math.random() });
          need -= 1;
        }
      }
    }
    tell(++step, rows.length);
  }
  if (picked.length < size * 0.8) return null;
  // Easier ones first, the tactics mixed: nothing says what to look for.
  picked.sort((a, b) => Math.floor(a.rating / 100) - Math.floor(b.rating / 100) || a.at - b.at);
  const count = {};
  for (const p of picked) { const k = themeOf(p.ref); count[k] = (count[k] || 0) + 1; }
  const s = { made: Date.now(), size: picked.length, level: mid, plan: rows.filter((r) => count[r.key]).map((r) => [r.key, count[r.key], Math.round(100 * r.mine)]),
    list: picked.map((p) => p.ref), rounds: [] };
  write(s);
  return s;
}

export const themeOf = (ref) => ref.slice(0, ref.lastIndexOf("-", ref.indexOf("/")));

// A puzzle of the set as showTactic plays it: the opponent's last move is played on the board first.
async function puzzleAt(s, pos) {
  const ref = s.list[pos], cut = ref.indexOf("/"), pack = ref.slice(0, cut), id = ref.slice(cut + 1);
  const all = await quest.packPuzzles(themeOf(ref), Number(pack.slice(-2)));
  const p = all.find((x) => x.id === id);
  if (!p) return null;
  const board = new Chess(p.fen), first = p.moves[0];
  const move = board.move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] });
  return { id: p.id, fen: board.fen(), me: board.turn(), solution: p.moves.slice(1), last: first, lastSan: move.san, rating: p.rating,
    lead: { frames: [{ fen: p.fen, last: null }], moves: [first] } };
}

// ----------------------------------------------------------- the rounds
const daysOf = (r) => Math.max(1, Math.ceil(((r.end || Date.now()) - r.at) / DAY));
const solvedIn = (r) => (r.res.match(/1/g) || []).length;

/** The days round `n` (2 to 7) may take: half of the round before, counted from how long the first one took. */
export function goalDays(s, n) {
  const first = s.rounds[0];
  return n < 2 || !first || !first.end ? null : Math.max(1, Math.ceil(daysOf(first) / 2 ** (n - 1)));
}

/**
 * Where you are: { round (1 to 7: the one under way, or the next), open (a round is under way), at (puzzles done
 * in it), size, over (all seven are done), day, goal, rows: [{ n, solved, played, ms, days, goal, done }] }.
 */
export function standing(s) {
  const last = s.rounds[s.rounds.length - 1], open = Boolean(last && !last.end), over = !open && s.rounds.length >= ROUNDS;
  const round = open ? s.rounds.length : Math.min(ROUNDS, s.rounds.length + 1);
  const rows = Array.from({ length: ROUNDS }, (_, i) => {
    const r = s.rounds[i], goal = goalDays(s, i + 1);
    return r ? { n: i + 1, solved: solvedIn(r), played: r.res.length, ms: r.ms || 0, days: daysOf(r), goal, done: Boolean(r.end) } : { n: i + 1, goal, done: false };
  });
  return { round, open, over, at: open ? last.res.length : 0, size: s.list.length, day: open ? daysOf(last) : 0, goal: goalDays(s, round), rows };
}

/** Starts the next round, if none is under way. */
export function startRound(s) {
  const now = standing(s);
  if (now.open || now.over) return s;
  s.rounds.push({ at: Date.now(), end: 0, res: "", ms: 0 });
  write(s);
  return s;
}

function record(s, mark, ms) {
  const r = s.rounds[s.rounds.length - 1];
  if (!r || r.end) return;
  r.res += mark;
  r.ms = (r.ms || 0) + Math.max(0, Math.min(LONGEST, Math.round(ms)));
  if (r.res.length >= s.list.length) r.end = Date.now();
  write(s);
}

/** Solved and played per tactic in round `n` (1 from the start): { fork: [solved, played] }. */
export function byTheme(s, n) {
  const r = s.rounds[n - 1], out = {};
  if (!r) return out;
  for (let i = 0; i < r.res.length; i++) {
    if (r.res[i] === "-") continue;
    const k = themeOf(s.list[i]), row = out[k] || (out[k] = [0, 0]);
    row[0] += r.res[i] === "1" ? 1 : 0;
    row[1] += 1;
  }
  return out;
}

// -------------------------------------------------------------- the run
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * The round under way as a run for showTactic (started here when none is), from the puzzle you are at; null when all
 * seven rounds are done or the puzzle could not be loaded. `home()` opens the page: at the end of a round.
 */
export async function run(home) {
  const s = read();
  if (!s || standing(s).over) return null;
  startRound(s);
  const round = s.rounds[s.rounds.length - 1];
  // The next puzzle of the set that is still in the packs.
  const following = async () => {
    while (!round.end) {
      const p = await puzzleAt(s, round.res.length);
      if (p) return p;
      record(s, "-", 0);
    }
    return null;
  };
  const first = await following();
  if (!first) return null;
  let coming = null, since = 0, timed = -1;
  const feed = {
    view: "woodpecker", slug: "", title: "Woodpecker", strict: true,
    strip: (now) => {
      const open = now.results.length <= now.pos, shown = now.results.slice(-MARKS);
      if (open && timed !== now.pos) { timed = now.pos; since = Date.now(); }
      return `<div class="run-strip">
        <button class="run-back" id="run-back">&#8249; Woodpecker</button>
        <span class="run-marks" role="img" aria-label="${now.results.filter((r) => r.clean).length} of ${now.results.length} solved">${shown.map((r) => `<i class="${r.clean ? "ok" : "no"}"></i>`).join("")}${open ? `<i class="now"></i>` : ""}</span>
        <span class="run-level">Round ${s.rounds.length} · <b>${Math.min(s.list.length, round.res.length + (open ? 1 : 0))}</b> of ${s.list.length}</span>
      </div>`;
    },
    done: (now, puzzle, clean) => {
      record(s, clean ? "1" : "0", Date.now() - since);
      logAttempt("puzzle", `woodpecker/${puzzle.id}`, clean);
      coming = following();
      coming.catch(() => {});
    },
    more: async (now) => {
      const next = await (coming || following()).catch(() => null);
      coming = null;
      if (next) now.puzzles.push(next);
      return Boolean(next);
    },
    last: () => Boolean(round.end),
    end: home,
    themes: () => [],
  };
  return { angle: "mixed", name: "Woodpecker", puzzles: [first], pos: 0, results: [], feed, back: { name: "Woodpecker", go: home } };
}

export { esc };
