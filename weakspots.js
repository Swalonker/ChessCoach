// Weak spots: your mistakes sorted into categories you can practise, ranked by
// the winning chances each one costs you, with puzzles and a short plan for each.
//
// Every mistake goes into exactly one category. Mates come first, then pieces
// you left hanging, then the kind of tactic the better move was (taking back, a
// capture that wins, a fork, a pin), and quiet mistakes by phase of the game.

import { moveTheme } from "./advice.js?v=2026123131m";
import { drillIds } from "./strategy.js?v=2026123131m";
import { gainOf } from "./facts.js?v=2026123131m";
import { Position } from "./position.js?v=2026123131m";

// theme: the Lichess puzzle theme to practise; habit: one line to use in your own games.
export const CATEGORIES = {
  missedMate: { name: "Missed mates", icon: "♚", theme: "mateIn2", themeName: "Mate in 2",
    what: "You had a checkmate and played something else.",
    habit: "Every move, look at every check you have first. Mates hide behind checks." },
  allowedMate: { name: "Mate threats you missed", icon: "⚠", theme: "defensiveMove", themeName: "Defensive move",
    what: "Your move let your opponent mate you.",
    habit: "Before you move, ask what their last move threatens, and look at every check they could give." },
  hanging: { name: "Hanging pieces", icon: "♞", theme: "hangingPiece", themeName: "Hanging piece",
    what: "Your move left a piece loose or walked into losing material.",
    habit: "Blunder check: before you let go of the piece, see what your move leaves undefended." },
  free: { name: "Captures you did not make", icon: "♟", theme: "hangingPiece", themeName: "Hanging piece",
    what: "One capture would have won a piece or a pawn, and you did not make it.",
    habit: "After each of their moves, look for anything of theirs that you can take for less than it is worth." },
  takeback: { name: "Not taking back", icon: "⇄", theme: "hangingPiece", themeName: "Hanging piece",
    what: "They took something of yours, and you did not take back.",
    habit: "When they take something, look first at every way to take back." },
  fork: { name: "Missed forks", icon: "♘", theme: "fork", themeName: "Fork",
    what: "One move could have attacked two things at once.",
    habit: "Look at where your knights and queen can attack two pieces, or a piece and the king." },
  pin: { name: "Missed pins and skewers", icon: "♗", theme: "pin", themeName: "Pin",
    what: "Two enemy pieces stood on one line and you did not use it.",
    habit: "When two of their pieces share a line, file or diagonal, look for a bishop, rook or queen to hit it." },
  tactic: { name: "Other missed tactics", icon: "✦", theme: "discoveredAttack", themeName: "Discovered attack",
    what: "A check, capture or threat would have won something, and you missed it.",
    habit: "Checks, captures, threats: list all three for yourself before every move." },
  opening: { name: "Opening slips", icon: "♙", theme: "opening", themeName: "Opening",
    what: "In the first ten moves your position got worse, though nothing was lost at once.",
    habit: "Develop knights and bishops, castle, and do not move one piece twice without a reason." },
  middlegame: { name: "Quiet middlegame moves", icon: "♜", theme: "quietMove", themeName: "Quiet move",
    what: "Nothing was won or lost at once, but the move made your position worse.",
    habit: "When nothing is forcing, find your worst piece and improve it." },
  endgame: { name: "Endgame technique", icon: "♔", theme: "endgame", themeName: "Endgame",
    what: "In the endgame, the move made winning harder or losing easier.",
    habit: "In the endgame, bring your king forward and push your passed pawns." },
};

const PHASES = ["Opening", "Middlegame", "Endgame"];

const cache = new Map();
/** The category key of one mistake. */
export function categoryOf(m, me) {
  if (m.tag === "Missed mate") return "missedMate";
  if (m.tag === "Allowed mate") return "allowedMate";
  if (m.tag === "Lost material") return "hanging";
  if (m.tag !== "Missed tactic") return m.phase === "Opening" ? "opening" : m.phase === "Endgame" ? "endgame" : "middlegame";
  const key = m.id + me;
  if (cache.has(key)) return cache.get(key);
  let cat = "tactic";
  try {
    const best = new Position(m.fen).move(m.best);
    const gain = best.captured ? gainOf(new Position(m.fen), best.from, best.to) : 0;
    if (gain > 0 && /x/.test(m.last_san || "") && (m.last_move || "").slice(2, 4) === best.to) cat = "takeback";
    else if (gain >= 3) cat = "free";
    else {
      const { theme } = moveTheme(m.fen, m.best, me, m.phase, m.last_move || "") || {};
      cat = theme === "fork" || theme === "pin" ? theme : gain > 0 ? "free" : theme === "defend" ? "hanging" : "tactic";
    }
  } catch (err) { /* a position that cannot be read: a tactic all the same */ }
  cache.set(key, cat);
  return cat;
}

/**
 * Your weak spots, worst first, or null without mistakes.
 * {cats: [{key, ...CATEGORIES[key], own, count, lost, share, perGame, ids, trend}], phases, games, mistakes}
 * own: the mistakes of this category.
 * trend: "better" | "worse" | "same" | null (needs 8 dated games).
 */
export function weakSpots(games) {
  const rows = games.flatMap((g) => g.mistakes.filter((m) => !m.lichess)
    .map((m) => ({ m, g, cat: categoryOf(m, g.colour === "White" ? "w" : "b") })));
  const total = rows.reduce((s, r) => s + r.m.drop, 0);
  if (!rows.length || !total) return null;

  // Recent games against older ones, to see whether a weak spot is shrinking.
  const dated = games.filter((g) => g.date).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const half = dated.length >= 8 ? Math.floor(dated.length / 2) : 0;
  const recent = new Set(half ? dated.slice(half).map((g) => g.key || g.id) : []);
  const older = half ? half : 0, newer = half ? dated.length - half : 0;

  const cats = Object.keys(CATEGORIES).map((key) => {
    const own = rows.filter((r) => r.cat === key);
    const lost = own.reduce((s, r) => s + r.m.drop, 0);
    let trend = null;
    if (half && own.length >= 3) {
      const inNew = own.filter((r) => recent.has(r.g.key || r.g.id) && r.g.date).length;
      const inOld = own.filter((r) => !recent.has(r.g.key || r.g.id) && r.g.date).length;
      const a = inOld / older, b = inNew / newer;
      trend = b < a * 0.75 ? "better" : b > a * 1.25 ? "worse" : "same";
    }
    return { key, ...CATEGORIES[key], own: own.map((r) => r.m), count: own.length, lost,
      share: Math.round((100 * lost) / total), perGame: own.length / Math.max(1, games.length),
      ids: drillIds(own.map((r) => r.m), 10), trend,
      phases: PHASES.map((p) => own.filter((r) => r.m.phase === p).length) };
  }).filter((c) => c.count).sort((a, b) => b.lost - a.lost);

  const phases = PHASES.map((p) => {
    const own = rows.filter((r) => r.m.phase === p);
    return { name: p, count: own.length, share: Math.round((100 * own.reduce((s, r) => s + r.m.drop, 0)) / total) };
  });
  return { cats, phases, games: games.length, mistakes: rows.length };
}

// ----------------------------------------------------------- the week plan
// A seven-day plan on your top three weak spots: three days on the worst, two
// on each of the next. The plan starts the first time you open it and runs
// for a week, then starts again (load new games to see the bars move).
const PLAN_KEY = "chess-coach.weakplan";
const DAY = 24 * 60 * 60 * 1000;

function planStart() {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAN_KEY));
    if (saved && Date.now() - saved.start < 7 * DAY) return saved.start;
  } catch (err) { /* start again */ }
  const start = new Date(); start.setHours(0, 0, 0, 0);
  try { localStorage.setItem(PLAN_KEY, JSON.stringify({ start: start.getTime() })); } catch (err) { /* a convenience only */ }
  return start.getTime();
}

/** {days: [{from, to, cat}], today: day number 1..7, focus: cat} for the top weak spots. */
export function weekPlan(spots) {
  const top = spots.cats.filter((c) => c.ids.length || c.theme).slice(0, 3);
  if (!top.length) return null;
  const spans = top.length === 1 ? [[1, 7]] : top.length === 2 ? [[1, 4], [5, 7]] : [[1, 3], [4, 5], [6, 7]];
  const days = top.map((cat, i) => ({ from: spans[i][0], to: spans[i][1], cat }));
  const today = Math.min(7, Math.floor((Date.now() - planStart()) / DAY) + 1);
  const focus = days.find((d) => today >= d.from && today <= d.to).cat;
  return { days, today, focus };
}
