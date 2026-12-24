// The Road to 2000: where a player stands on it.
//
// A rating is only a number on the site and at the speed it was won: 1500 in
// Lichess blitz is about 1100 in Chess.com blitz. The road counts on ONE scale,
// the rapid rating of Chess.com, and 2000 on that scale is its end. A player's
// own number is the middle one of the ratings written in their latest games, at
// the site and the speed they play most. TABLE turns it into the road's scale,
// and the road's signs back into the player's own numbers, so that a sign and
// the rating someone sees on their site always mean the same.
//
// TABLE holds the ChessGoals rating comparison (chessgoals.com/rating-comparison,
// July 2026): what about 20,000 players with an account on both sites have at
// each. Its rows stand on the Chess.com blitz rating. The ChessDojo rating
// converter (2024) agrees within 25 points for rapid. Half of all players are
// within about 100 points of these numbers, so a sign is rounded to 50.
//
// roaddata.js says what is learnt in each stage, roadview.js draws the page.

import { headersOf } from "./position.js?v=20261225i";

const TABLE = {
  "chess.com:blitz": [500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000, 2100, 2200, 2300, 2400, 2500],
  "chess.com:bullet": [550, 615, 685, 760, 840, 920, 1010, 1100, 1195, 1290, 1385, 1485, 1590, 1690, 1795, 1900, 2005, 2110, 2215, 2320, 2425],
  "chess.com:rapid": [815, 905, 995, 1085, 1170, 1255, 1340, 1420, 1500, 1580, 1655, 1730, 1800, 1870, 1935, 1995, 2055, 2110, 2165, 2215, 2260],
  "lichess:bullet": [1060, 1120, 1180, 1240, 1305, 1375, 1445, 1515, 1585, 1660, 1735, 1815, 1890, 1970, 2050, 2135, 2215, 2300, 2380, 2465, 2550],
  "lichess:blitz": [1090, 1160, 1225, 1290, 1360, 1425, 1490, 1555, 1620, 1685, 1755, 1820, 1885, 1950, 2015, 2080, 2145, 2210, 2275, 2340, 2410],
  "lichess:rapid": [1290, 1360, 1425, 1490, 1555, 1615, 1680, 1740, 1795, 1850, 1905, 1960, 2015, 2065, 2115, 2165, 2215, 2260, 2310, 2355, 2400],
  "lichess:classical": [1505, 1540, 1575, 1610, 1650, 1690, 1730, 1770, 1815, 1860, 1900, 1945, 1990, 2035, 2080, 2120, 2165, 2205, 2245, 2280, 2320],
};
const ROAD = TABLE["chess.com:rapid"];

export const SITES = [["chess.com", "Chess.com"], ["lichess", "Lichess"]];
/** The speeds a site rates, fastest first: [[id, name]]. */
export const speedsOf = (site) => (site === "lichess"
  ? [["bullet", "Bullet"], ["blitz", "Blitz"], ["rapid", "Rapid"], ["classical", "Classical"]]
  : [["bullet", "Bullet"], ["blitz", "Blitz"], ["rapid", "Rapid"]]);
export const siteName = (site) => (SITES.find(([id]) => id === site) || ["", ""])[1];
export const speedName = (speed) => ({ bullet: "Bullet", blitz: "Blitz", rapid: "Rapid", classical: "Classical", daily: "Daily" })[speed] || "";
/** "Lichess blitz", for a line of text. */
export const poolName = (pool) => `${siteName(pool.site)} ${speedName(pool.speed).toLowerCase()}`.trim();

// The comparison has no column for games by the day: they count as the slowest games of their site.
const column = (pool) => TABLE[`${pool.site}:${pool.speed}`]
  || TABLE[pool.site === "lichess" ? "lichess:classical" : "chess.com:rapid"];

// The value at x of the line through the points (xs, ys); beyond the last point the line goes on as it ended.
function along(xs, ys, x) {
  let i = 1;
  while (i < xs.length - 1 && x > xs[i]) i += 1;
  return ys[i - 1] + ((x - xs[i - 1]) / (xs[i] - xs[i - 1])) * (ys[i] - ys[i - 1]);
}
/** A rating of a site and speed on the road's scale. */
export const toRoad = (pool, rating) => Math.max(100, Math.round(along(column(pool), ROAD, rating)));
/** A rating of the road's scale as the number that site and speed show for it. */
export const fromRoad = (pool, road) => Math.max(100, Math.round(along(ROAD, column(pool), road)));

/** Where the six stages end, on the road's scale. */
export const EDGES = [1000, 1200, 1400, 1600, 1800, 2000];
/** The stage a rating of the road's scale stands in: 0 to 5. */
export const stageOf = (road) => { const i = EDGES.findIndex((edge) => road < edge); return i < 0 ? EDGES.length - 1 : i; };
/** How far through its stage a rating is: 0 to 1. */
export function within(road) {
  const i = stageOf(road), from = i ? EDGES[i - 1] : EDGES[0] - 400;
  return Math.min(1, Math.max(0, (road - from) / (EDGES[i] - from)));
}
/** The six signs in the numbers of a site and speed, each a step above the one before. */
export function signs(pool) {
  const out = [];
  for (const edge of EDGES) {
    const own = Math.round(fromRoad(pool, edge) / 50) * 50;
    out.push(out.length && own <= out[out.length - 1] ? out[out.length - 1] + 50 : own);
  }
  return out;
}

/** The four bands of the home page (recommend.js BANDS: they end at 1000, 1400 and 1800) in the numbers of a site and speed. */
export function bandRanges(pool) {
  const s = signs(pool), cut = [s[0], s[2], s[4]];
  return [`under ${cut[0]}`, `${cut[0]} to ${cut[1]}`, `${cut[1]} to ${cut[2]}`, `${cut[2]} and up`];
}

// ------------------------------------------------------------ a player's games
const DAY = /^\d+\/\d+$/;
function speedOf(site, tags, timeControl) {
  const event = site === "lichess" ? tags.Event || "" : "";
  if (/bullet/i.test(event)) return "bullet";
  if (/blitz/i.test(event)) return "blitz";
  if (/rapid/i.test(event)) return "rapid";
  if (/classical/i.test(event)) return "classical";
  if (/correspondence/i.test(event)) return "daily";
  const tc = String(timeControl || tags.TimeControl || "");
  if (DAY.test(tc)) return "daily";
  const m = /^(\d+)(?:\+(\d+))?$/.exec(tc);
  if (!m) return "";
  // How long a game lasts: its minutes and forty moves of its increment. Both sites sort their games this way.
  const long = Number(m[1]) + 40 * Number(m[2] || 0);
  if (long < 180) return "bullet";
  if (site === "lichess") return long < 480 ? "blitz" : long < 1500 ? "rapid" : "classical";
  return long < 600 ? "blitz" : "rapid";
}
const known = new Map();
/** What a saved game says about its player: { site, speed, rating }, or null (no rating in it, another site, a variant). */
export function poolOf(game) {
  const pgn = game.pgn || "";
  if (!known.has(pgn)) {
    let found = null;
    try {
      const tags = headersOf(pgn), where = `${tags.Site || ""} ${tags.Link || ""}`.toLowerCase();
      const site = where.includes("lichess") ? "lichess" : where.includes("chess.com") ? "chess.com" : "";
      const rating = Number.parseInt(tags[game.colour === "Black" ? "BlackElo" : "WhiteElo"], 10);
      const speed = site && speedOf(site, tags, game.time_control);
      const variant = tags.Variant && !/^(standard|from position)$/i.test(tags.Variant);
      if (site && speed && rating > 0 && !variant) found = { site, speed, rating };
    } catch (err) { found = null; }
    known.set(pgn, found);
  }
  return known.get(pgn);
}

const KEY = "chess-coach.road";   // { site, speed, rating }: what someone told us in place of their games
export function saved() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return v && siteName(v.site) && speedName(v.speed) && v.rating > 0 ? { site: v.site, speed: v.speed, rating: Number(v.rating) } : null;
  } catch (err) { return null; }
}
export function save(pool) {
  try {
    if (pool) localStorage.setItem(KEY, JSON.stringify({ site: pool.site, speed: pool.speed, rating: pool.rating }));
    else localStorage.removeItem(KEY);
  } catch (err) { /* this visit only */ }
}

const newest = (games) => games.slice().sort((a, b) => String(b.when || b.date).localeCompare(String(a.when || a.date)));
const middle = (list) => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)];
/**
 * The sites and speeds of a player's games, the one they play most first:
 * [{ site, speed, rating, games }]. `rating` is the middle one of their newest twenty there.
 */
export function pools(games) {
  const seen = new Map();
  newest(games).slice(0, 200).forEach((game, at) => {
    const p = poolOf(game);
    if (!p) return;
    const key = `${p.site}:${p.speed}`, pool = seen.get(key) || { site: p.site, speed: p.speed, ratings: [], recent: 0, first: at };
    if (pool.ratings.length < 20) pool.ratings.push(p.rating);
    if (at < 60) pool.recent += 1;
    seen.set(key, pool);
  });
  return [...seen.values()].sort((a, b) => b.recent - a.recent || a.first - b.first)
    .map((p) => ({ site: p.site, speed: p.speed, rating: middle(p.ratings), games: p.ratings.length }));
}

/**
 * Where a player stands: { site, speed, rating (their own number), road (the road's scale),
 * stage (0 to 5), from: "you" (they said so) or "games" }, or null when nothing is known.
 */
export function standing(games) {
  const told = saved(), pool = told || pools(games || [])[0];
  if (!pool) return null;
  const road = toRoad(pool, pool.rating);
  return { site: pool.site, speed: pool.speed, rating: pool.rating, road, stage: stageOf(road), from: told ? "you" : "games" };
}
