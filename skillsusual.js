// What a move costs players of each rating in each part of the game (skills.js), counted in Lichess's open database
// (CC0, games of June 2017) with the site's own Stockfish, the way it goes through yours.
//
// A cost is points of winning chances lost by mistakes, per move played in that phase:
//   exp(COST[speed][part] + COST.slope[part] * (rating - 1500) / 100), the rating a Lichess one.
// `weight` is how much of the usual cost is added to both sides before yours is compared with it: the more a part
// swings from game to game, and the less players of one rating differ in it, the larger.
export const COST = {
  bullet: { openings: 0.877, loose: 0.417, tactics: 0.423, plans: 0.045, endgames: 1.03 },
  blitz: { openings: 0.624, loose: 0.375, tactics: 0.253, plans: -0.163, endgames: 0.983 },
  rapid: { openings: 0.654, loose: 0.838, tactics: -0.008, plans: -0.246, endgames: 0.616 },
  classical: { openings: 0.43, loose: 0.189, tactics: 1.217, plans: 0.135, endgames: 0.648 },
  slope: { openings: -0.205, loose: -0.136, tactics: -0.15, plans: -0.068, endgames: -0.072 },
  weight: { openings: 150, loose: 200, tactics: 200, plans: 200, endgames: 400 },
};
