// The Road to 2000: where a player stands on it.
//
// A rating is only a number on the site it was won on: the same player has about 340 points
// more on Lichess than on Chess.com (sites.js). The road counts in the numbers of Chess.com,
// and 2000 there is its end. Someone who plays on Lichess reads every sign in Lichess numbers
// and stands where those signs put the rating that Lichess shows them, so a sign and the
// number on their own site always mean the same. The home page's ladder (recommend.js) counts
// the same way: its four rungs end at the first, third and fifth sign.
//
// roaddata.js says what is learnt in each stage, roadview.js draws the page.

import { onLichess, yourRating } from "./sites.js?v=20261226c";

/** Where the six stages end, in the numbers of Chess.com. */
export const EDGES = [1000, 1200, 1400, 1600, 1800, 2000];
/** The six signs in the numbers of a site, rounded to 50: on Lichess 1400, 1550, 1700, 1800, 1950 and 2100. */
export const signs = (site) => EDGES.map((edge) => (site === "lichess" ? Math.round(onLichess(edge, "chesscom") / 50) * 50 : edge));
/** The stage (0 to 5) of a rating that `site` shows: the first whose sign it has not reached. */
export function stageOf(rating, site) {
  const at = signs(site).findIndex((sign) => rating < sign);
  return at < 0 ? EDGES.length - 1 : at;
}

const KEY = "chess-coach.road";   // { site, rating }: what someone told the road in place of their games
/** The rating someone typed for the road, or null. */
export function saved() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return v && (v.site === "lichess" || v.site === "chesscom") && v.rating > 0 ? { site: v.site, speed: "", rating: Number(v.rating) } : null;
  } catch (err) { return null; }
}
export function save(now) {
  try {
    if (now) localStorage.setItem(KEY, JSON.stringify({ site: now.site, rating: now.rating }));
    else localStorage.removeItem(KEY);
  } catch (err) { /* this visit only */ }
}

/**
 * Where a player stands: { site, speed, rating (the number their site shows), stage (0 to 5),
 * top (the last sign is reached), from: "you" (they said so) or "games" }, or null when nothing
 * is known. Games count as sites.js reads them: the newest rating at the site and speed played most.
 */
export function standing(games) {
  const told = saved(), now = told || yourRating(games || []);
  if (!now) return null;
  const all = signs(now.site);
  return { site: now.site, speed: now.speed || "", rating: now.rating, stage: stageOf(now.rating, now.site), top: now.rating >= all[all.length - 1], from: told ? "you" : "games" };
}
