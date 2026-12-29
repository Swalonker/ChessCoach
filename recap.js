// Your week, looked back on (Sebastian, 2026-12-27: "a recap at the end of the week that tells you what you have
// learned and how it has impacted your game ... it is a very important thing for somebody to see that it's working").
//
// A week is the one of the home page (week.js): seven days from the day you began it. This file only counts: the days
// you trained, what you trained and how much of it went right, and the games you played in those days. Whether your
// games changed since you began to train something is told by changes.js and skills.js, under their own strict
// rules; the page (recapview.js) sets the two side by side and never says that one made the other.

import { attempts } from "./traininglog.js?v=20261232j";
import { trainedOn } from "./routine.js?v=20261232j";

const WEEK = "chess-coach.week";          // week.js: { start: "2026-12-26", days }
const SEEN = "chess-coach.recap-seen";    // the start of the last finished week whose recap was opened
const DAYS = 7;

const pad = (n) => String(n).padStart(2, "0");
export const dayOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = (day, more = 0) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d + more, 12); };
const between = (from, to) => Math.round((dateOf(to) - dateOf(from)) / 864e5);

/** The first days of this week and of the one before it: { now: "2026-12-26", last: "2026-12-19" }. */
export function starts(now = new Date()) {
  const today = dayOf(now);
  let start = today;
  try {
    const kept = JSON.parse(localStorage.getItem(WEEK)), at = kept && kept.start ? between(kept.start, today) : -1;
    if (at >= 0 && at < DAYS) start = kept.start;
  } catch (err) { /* today then */ }
  return { now: start, last: dayOf(dateOf(start, -DAYS)) };
}

/** The entries of the training log in the seven days from `from`. */
const inWeek = (log, from) => {
  const a = dateOf(from).setHours(0, 0, 0, 0), b = dateOf(from, DAYS).setHours(0, 0, 0, 0);
  return { a, b, list: log.filter((e) => e.t >= a && e.t < b) };
};

/**
 * One week: { from, to (Dates), days: [{ date, state: "done" | "today" | "missed" | "next" }], active (days with training),
 * done (exercises), right, things: [{ id, done, right, kinds (of entry) }] (the most trained first), games: [those you played in it, newest first] }.
 *   thing(entry)  what an entry of the log was, as an id ("course:rep-london"), or null: not counted
 *   timeOf(game)  when a game was played, in ms
 */
export function recap({ from, games = [], log = attempts(), trained = trainedOn, thing = () => null, timeOf = () => 0, now = new Date() }) {
  const { a, b, list } = inWeek(log, from), today = dayOf(now), on = new Set(list.map((e) => dayOf(new Date(e.t))));
  const days = Array.from({ length: DAYS }, (x, i) => {
    const date = dateOf(from, i), day = dayOf(date);
    return { date, state: trained(day) || on.has(day) ? "done" : day === today ? "today" : day > today ? "next" : "missed" };
  });
  const things = new Map();
  for (const e of list) {
    const id = thing(e);
    if (!id) continue;
    const row = things.get(id) || { id, done: 0, right: 0, kinds: new Set() };
    row.kinds.add(e.k);
    row.done += 1;
    row.right += e.ok ? 1 : 0;
    things.set(id, row);
  }
  const rows = [...things.values()].sort((x, y) => y.done - x.done);
  return { from: dateOf(from), to: dateOf(from, DAYS - 1), days, active: days.filter((d) => d.state === "done").length,
    done: rows.reduce((n, r) => n + r.done, 0), right: rows.reduce((n, r) => n + r.right, 0), things: rows,
    games: games.map((g) => ({ g, t: timeOf(g) })).filter((x) => x.t >= a && x.t < b).sort((x, y) => y.t - x.t).map((x) => x.g) };
}

/** Whether the week before this one has training in it that was not looked back on yet. */
export function unseen(now = new Date(), log = attempts(), trained = trainedOn) {
  const { last } = starts(now);
  try { if (localStorage.getItem(SEEN) === last) return false; } catch (err) { return false; }
  return inWeek(log, last).list.length > 0 || Array.from({ length: DAYS }, (x, i) => dayOf(dateOf(last, i))).some(trained);
}
/** The recap of the week before this one was opened. */
export function seen(now = new Date()) {
  try { localStorage.setItem(SEEN, starts(now).last); } catch (err) { /* this visit only */ }
}
