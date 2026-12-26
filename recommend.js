// What to work on next, from your rating and your own games.
//
// Two things decide it. Your rating says which courses fit your level.
// Your games say where your own points go: the weak spot that costs you most.
// The picks are courses and books the site has, with a reason each.

import { Position } from "./position.js?v=20261230e";
import { onLichess } from "./sites.js?v=20261230e";

// The courses that fit each rating, best first. The ratings are Chess.com's.
const BANDS = [
  { upTo: 1000, courses: ["tactics-mates", "e4-starter", "endgame-essentials", "tactics-double"] },
  { upTo: 1400, courses: ["tactics-double", "tactics-king", "tactics-lure", "endgame-pawns", "book-capablanca"] },
  { upTo: 1800, courses: ["book-capablanca", "tactics-surprise", "tactics-king", "endgame-rooks", "endgame-pieces", "book-nimzowitsch"] },
  { upTo: Infinity, courses: ["endgame-five-pawns", "book-nimzowitsch", "endgame-rooks", "book-lasker"] },
];

// Where a band ends in the numbers of `site`: Lichess's are higher for the same player (sites.js), so there it is 1400, 1700 and 1950.
const edge = (band, site) => (site === "lichess" && Number.isFinite(band.upTo) ? Math.round(onLichess(band.upTo, "chesscom") / 50) * 50 : band.upTo);

/** The band of a rating on `site`. */
export const bandOf = (rating, site = "") => (rating ? BANDS.findIndex((b) => rating < edge(b, site)) : 1);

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
  [/Najdorf/, "rep-open-sicilian", "rep-najdorf"],
  [/Sicilian/, "rep-open-sicilian", "sicilian-dragon"],
  [/Ruy Lopez/, "rep-ruy", "rep-e5"],
  [/King's Gambit/, "rep-kings-gambit", "rep-e5"],
  [/Italian|Petrov/, "rep-e4", "rep-e5"],
  [/Scotch/, "rep-scotch", "rep-e5"],
  [/Vienna/, "rep-vienna", "rep-e5"],
  [/French/, "rep-e4", "rep-french"],
  [/Caro-Kann/, "rep-e4", "rep-caro"],
  [/Scandinavian/, "rep-e4", "rep-scandi"],
  [/King's Indian/, "rep-d4", "rep-kid"],
  [/London|Queen's pawn/, "rep-london", "rep-qgd"],
  [/Slav/, "rep-d4", "rep-slav"],
  [/Catalan/, "rep-catalan", "rep-qgd"],
  [/Gr.nfeld/, "rep-d4", "rep-grunfeld"],
  [/Dutch/, "rep-d4", "rep-dutch"],
  [/Queen's Gambit|Nimzo/, "rep-d4", "rep-qgd"],
  [/English/, "rep-english", null],
];

/** The course for an opening you play: {id} or null. */
export function openingCourse(name, colour) {
  const hit = OPENINGS.find(([re]) => re.test(name));
  const id = hit && (colour === "White" ? hit[1] : hit[2]);
  return id ? { id } : null;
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
 *   rating   yours, in the numbers of `site`
 *   focus    the part of your game that needs you most: { why, ids of courses, best first } or null
 *   next     what the changes in your games ask for (skillsview.js forHome): { first: { why, ids } (another approach for a part
 *            that stays weak), also: { why, ids } (what follows from how you play now), skip: [weak spots that can wait],
 *            not: [course ids that did not help] }
 * The first pick trains your weak spot, the next fits your rating, then the
 * opening you lose most in; the band's other courses fill what is left.
 */
export function picks({ rating, site = "", top, worst, finished = new Set(), has = () => true, size = 3, planned = [], focus = null, next = null }) {
  const band = bandOf(rating, site), out = [];
  const not = new Set((next && next.not) || []);
  const add = (id, why, tag) => {
    if (!id || not.has(id) || out.length >= size || finished.has(id) || !has(id) || out.some((p) => p.id === id)) return false;
    out.push({ id, why, tag });
    return true;
  };
  // Today's steps of "Your plan" (the account's SQL plan, stats_plan) come first.
  for (const p of planned) add(p.id, "Your plan", "plan");
  if (next && next.first) next.first.ids.some((id) => add(id, next.first.why, "anew"));
  if (top && !(next && next.skip.includes(top.key))) {
    if (top.key === "opening" && worst) {
      const c = openingCourse(worst.name, worst.colour);
      if (c) add(c.id, top.name, "weak");
    }
    forWeakSpot(top.key, band).some((id) => add(id, top.name, "weak"));
  }
  if (next && next.also) next.also.ids.some((id) => add(id, next.also.why, "level"));
  // The part of your game with the lowest rating (skills.js) comes before what fits your rating as a whole.
  if (focus) { let n = 0; for (const id of focus.ids) if (n < 2 && add(id, focus.why, "level")) n += 1; }
  const level = rating ? `At ${Math.round(rating / 50) * 50}` : "At your level";
  BANDS[band].courses.some((id) => add(id, level, "level"));
  if (worst) {
    const c = openingCourse(worst.name, worst.colour);
    if (c) add(c.id, "Costs you most", "opening");
  }
  for (const id of BANDS[band].courses) add(id, level, "level");
  return out;
}
