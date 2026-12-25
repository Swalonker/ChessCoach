// What a move costs players of each rating in each part of the game (skills.js), counted in Lichess's open database
// (CC0, 722 games of June 2017) with the site's own Stockfish, the way it goes through yours.
//
// A cost is points of winning chances lost by mistakes, per move played in that phase while neither side is more than
// a pawn ahead:
//   exp(COST[speed][part] + COST.slope[part] * (rating - 1500) / 100), the rating a Lichess one.
// `weight` is how much of the usual cost is added to both sides before yours is compared with it: the more a part
// swings from game to game, and the less it tells players of different ratings apart, the larger.
export const COST = {
  bullet: { openings: 0.566, loose: 1.163, tactics: 0.569, plans: 0.198, endgames: 1.593 },
  blitz: { openings: 0.368, loose: 0.788, tactics: 0.418, plans: 0.046, endgames: 1.501 },
  rapid: { openings: 0.555, loose: 0.936, tactics: 0.499, plans: 0.092, endgames: 1.668 },
  classical: { openings: 0.467, loose: 0.795, tactics: 0.555, plans: 0.215, endgames: 1.446 },
  slope: { openings: -0.177, loose: -0.131, tactics: -0.098, plans: -0.073, endgames: -0.121 },
  weight: { openings: 150, loose: 440, tactics: 760, plans: 650, endgames: 620 },
};
