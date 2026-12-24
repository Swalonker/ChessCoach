// What to work on next, from your rating and your own games.
//
// Two things decide it. Your rating says what matters at your level (below 1000
// games are lost to loose pieces, then tactics, then plans, then endgames).
// Your games say where your own points go: the weak spot that costs you most.
// The picks are courses and books the site has, with a reason each.

import { Position } from "./position.js?v=20261225i";

// The ladder: what decides games at each rating, and the courses that fit, best first.
export const BANDS = [
  { upTo: 1000, name: "Loose pieces", tip: "Games are decided by pieces left unprotected: you hang them or miss free ones.", range: "under 1000",
    courses: ["tactics-mates", "e4-starter", "endgame-essentials", "tactics-double"] },
  { upTo: 1400, name: "Tactics", tip: "Games are decided by short combinations: forks, pins and attacks on the king.", range: "1000 to 1400",
    courses: ["tactics-double", "tactics-king", "tactics-lure", "endgame-pawns", "book-capablanca"] },
  { upTo: 1800, name: "Plans", tip: "Games are decided by what you do in quiet positions: where your pieces go and which pawn breaks to play.", range: "1400 to 1800",
    courses: ["book-capablanca", "tactics-surprise", "tactics-king", "endgame-rooks", "endgame-pieces", "book-nimzowitsch"] },
  { upTo: Infinity, name: "Endgames", tip: "Games are decided after the trade-offs: converting small edges and holding worse endings.", range: "1800 and up",
    courses: ["endgame-five-pawns", "book-nimzowitsch", "endgame-rooks", "book-lasker"] },
];

export const bandOf = (rating) => Math.max(0, BANDS.findIndex((b) => (rating || 1200) < b.upTo));

// The endgame course for each band.
const ENDGAMES = ["endgame-essentials", "endgame-pawns", "endgame-rooks", "endgame-five-pawns"];

// The course that trains each weak spot (weakspots.js categories), by band where it matters.
function forWeakSpot(key, band) {
  switch (key) {
    case "missedMate": return ["tactics-mates", "tactics-king"];
    case "allowedMate": return ["tactics-king", "tactics-mates"];
    case "fork": case "pin": case "tactic": case "free": case "takeback": return ["tactics-double", "tactics-lure", "tactics-surprise", "tactics-king"];
    case "hanging": return band < 2 ? ["tactics-double", "tactics-mates"] : ["book-capablanca", "tactics-double"];
    case "middlegame": return band < 2 ? ["book-capablanca", "book-nimzowitsch"] : ["book-nimzowitsch", "book-capablanca"];
    case "endgame": return [ENDGAMES[band], ...ENDGAMES];
    default: return [];
  }
}

// The opening course for an opening family of your games (strategy.js names), per colour.
const OPENINGS = [
  [/Sicilian/, "rep-open-sicilian", "sicilian-dragon"],
  [/Ruy Lopez/, "rep-ruy", "rep-e5"],
  [/Italian|Petrov|King's Gambit/, "rep-e4", "rep-e5"],
  [/French/, "rep-e4", "rep-french"],
  [/Caro-Kann/, "rep-e4", "rep-caro"],
  [/Scandinavian/, "rep-e4", "rep-scandi"],
  [/King's Indian/, "rep-d4", "rep-kid"],
  [/London|Queen's pawn/, "rep-london", "rep-qgd"],
  [/Queen's Gambit|Nimzo/, "rep-d4", "rep-qgd"],
  [/English/, "rep-english", null],
];

/** The course for an opening you play: {id} or null. */
export function openingCourse(name, colour) {
  const hit = OPENINGS.find(([re]) => re.test(name));
  const id = hit && (colour === "White" ? hit[1] : hit[2]);
  return id ? { id } : null;
}

/** Your rating from the ratings written in your latest games (the middle one of the last twenty), or null. */
export function gameRating(games) {
  const seen = [];
  const newest = games.slice().sort((a, b) => String(b.when || b.date).localeCompare(String(a.when || a.date)));
  for (const g of newest) {
    const m = new RegExp(`\\[${g.colour === "Black" ? "BlackElo" : "WhiteElo"} "(\\d+)"\\]`).exec(g.pgn || "");
    if (m && Number(m[1]) > 0) seen.push(Number(m[1]));
    if (seen.length === 20) break;
  }
  if (!seen.length) return null;
  seen.sort((a, b) => a - b);
  return seen[Math.floor(seen.length / 2)];
}

/** One mistake that shows a weak spot: the costliest one, as a picture {fen, side, uci} of the move you played. */
export function example(mistakes, colourOf) {
  const sorted = mistakes.slice().sort((a, b) => b.drop - a.drop);
  for (const m of sorted) {
    try {
      const board = new Position(m.fen);
      const side = board.turn();
      const mv = m.played && board.move(m.played);
      if (mv) return { fen: m.fen, side: colourOf ? colourOf(m) || side : side, uci: mv.from + mv.to, san: m.played, id: m.id };
    } catch (err) { /* try the next one */ }
  }
  return null;
}

/**
 * Up to `size` courses to do next, best first: [{id, why, tag}].
 *   top      your biggest weak spot (a weakspots.js category) or null
 *   worst    the opening that costs you most: {name, colour} or null
 *   finished ids of courses you have learned to the end
 *   rating   on the scale of the Road to 2000 (road.js); own: the same in the numbers of the player's site
 * The first pick trains your weak spot, the next fits your rating, then the
 * opening you lose most in; the band's other courses fill what is left.
 */
export function picks({ rating, own = rating, top, worst, finished = new Set(), has = () => true, size = 3, planned = [] }) {
  const band = bandOf(rating), out = [];
  const add = (id, why, tag) => {
    if (!id || out.length >= size || finished.has(id) || !has(id) || out.some((p) => p.id === id)) return false;
    out.push({ id, why, tag });
    return true;
  };
  // Today's steps of "Your plan" (the account's SQL plan, stats_plan) come first.
  for (const p of planned) add(p.id, "Your plan", "plan");
  if (top) {
    if (top.key === "opening" && worst) {
      const c = openingCourse(worst.name, worst.colour);
      if (c) add(c.id, top.name, "weak");
    }
    forWeakSpot(top.key, band).some((id) => add(id, top.name, "weak"));
  }
  const level = rating ? `At ${Math.round(own / 50) * 50}` : "At your level";
  BANDS[band].courses.some((id) => add(id, level, "level"));
  if (worst) {
    const c = openingCourse(worst.name, worst.colour);
    if (c) add(c.id, "Costs you most", "opening");
  }
  for (const id of BANDS[band].courses) add(id, level, "level");
  return out;
}
