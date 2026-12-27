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
//
// The road is walked a day at a time: three steps a day (two stops of the road and the daily
// routine), kept here so that the home page can say how far today is without the road's page.

import { onLichess, yourRating } from "./sites.js?v=2026123131m";
import { known, practised, streak } from "./courses.js?v=2026123131m";
import { endgameProgress } from "./endgames.js?v=2026123131m";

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

// ------------------------------------------------------------ a day on the road
// roadview.js picks today's steps and keeps them in chess-coach.road-day:
//   { day, steps: [{ id, meter, base, need }], train }
// A step is done once its stop has moved on by `need` since it was picked. `meter` says what is
// counted, as a list of
//   ["path", area, ids]         steps done on the learning paths (learnpath.js)
//   ["ends", ids]               endings: 1 for the idea seen, 2 once played out
//   ["lines", ids]              lines of a course or a book that are learned
//   ["read", book, from, to]    sections of a book read to their end (coursesview.js keeps them)
//   ["puzzles", theme]          Lichess puzzles of a theme solved at the first try
// `train` is what the daily routine practises: the courses of your road's openings and the
// chapters of the tactics up to your stage, and `lines` = [{ course, id }]: the next lines against what your opponents play most.
const DAY_KEY = "chess-coach.road-day";
const json = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (err) { return {}; } };
export function dayOf(t = Date.now()) {
  const d = new Date(t), pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** The sections of a book that were read to their end. */
export const sectionsRead = (book) => { const list = json(`chess-coach.book.${book}.read`); return Array.isArray(list) ? list : []; };

/** How far the stops of a meter are, as one number that only grows. */
export function measure(meter) {
  let n = 0;
  for (const [what, a, b, c] of meter || []) {
    if (what === "path") { const all = json("chess-coach.paths"); for (const id of b) n += ((all[`${a}:${id}`] || {}).done || []).length; }
    if (what === "ends") {
      const all = json("chess-coach.paths"), played = endgameProgress();
      for (const id of a) n += played[id] && played[id].done ? 2 : ((all[`endgames:${id}`] || {}).done || []).includes("idea") ? 1 : 0;
    }
    if (what === "lines") for (const id of a) n += known(id) ? 1 : 0;
    if (what === "read") n += sectionsRead(a).filter((at) => at >= b && at < c).length;
    if (what === "puzzles") n += ((json("chess-coach.lichess-puzzles").sets || {})[a] || [0])[0] || 0;
  }
  return n;
}

/** Today's steps as they were picked, or null when today has none yet. */
export function dayPlan() {
  const v = json(DAY_KEY);
  return v.day === dayOf() && Array.isArray(v.steps) ? v : null;
}
/** Keeps today's steps ([{ id, meter, need, base (of a step that stays) }]) and what the routine practises. */
export function keepDay(steps, train) {
  const plan = { day: dayOf(), steps: steps.map((s) => ({ id: s.id, meter: s.meter, need: s.need, base: s.base ?? measure(s.meter) })), train };
  try { localStorage.setItem(DAY_KEY, JSON.stringify(plan)); } catch (err) { /* this visit only */ }
  return plan;
}
/** Keeps what the routine practises, without touching today's steps; `trained` is the day it was worked out. */
export function keepTraining(train) {
  try { localStorage.setItem(DAY_KEY, JSON.stringify({ ...json(DAY_KEY), train, trained: dayOf() })); } catch (err) { /* this visit only */ }
}
/** Whether that was worked out today. */
export const trainedToday = () => json(DAY_KEY).trained === dayOf();
/** What the daily routine practises on your road: { courses, chapters, lines }, or null before the road was opened. */
export const training = () => json(DAY_KEY).train || null;

/**
 * Today on the road: { steps: [{ id, got, need, done }], routine, done, of, streak }, with the routine as the
 * last step. `steps` is empty until the road's page has picked them. A day with a step done counts for the
 * streak, the same one as that of the courses (courses.js).
 */
export function today(routineDone) {
  const plan = dayPlan();
  const steps = (plan ? plan.steps : []).map((s) => { const got = Math.max(0, measure(s.meter) - s.base); return { id: s.id, got: Math.min(got, s.need), need: s.need, done: got >= s.need }; });
  const done = steps.filter((s) => s.done).length + (routineDone ? 1 : 0);
  if (done && !streak().today) practised("");
  return { steps, routine: Boolean(routineDone), done, of: (plan ? steps.length : 2) + 1, streak: streak() };
}
