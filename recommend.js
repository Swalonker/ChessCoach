// Two small helpers for what is recommended from your games: the course for an opening you play, and one mistake
// as a picture.

import { Position } from "./position.js?v=20261233b";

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
  [/Caro-Kann/, "rep-vs-caro", "rep-caro"],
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
