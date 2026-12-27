// Your streak: the days in a row on which you trained, whatever it was (Sebastian, 2026-12-27: one general streak for
// the whole site, in place of the one of the courses and those shown on the road and the daily routine).
//
// A day counts when the training log (traininglog.js) has an entry on it: a puzzle, a course line, a quiz question, an
// ending, a step of a path, a section of a book, a stage of the routine. What the log does not hold calls trained(): a
// game against the coach, a round of the squares, a day's steps on the road. Those days are kept as local dates in
// localStorage chess-coach.course-streak: {days: [...], best}, the key of the old course streak, so the days everyone
// already had still count and the account sync carries on with it.

import { days as logged } from "./traininglog.js?v=20261231s";

const KEY = "chess-coach.course-streak";
const dayOf = (t) => {
  const d = new Date(t), pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const dayBefore = (t) => { const d = new Date(t); d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0); return d.getTime(); };
function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && Array.isArray(v.days)) return { days: v.days.filter((d) => typeof d === "string"), best: Number(v.best) || 0 };
  } catch (err) { /* start again */ }
  return { days: [], best: 0 };
}
const run = (have, t) => { let count = 0; while (have.has(dayOf(t))) { count += 1; t = dayBefore(t); } return count; };

/**
 * The streak now: `count` days in a row, ending today or (while today is still open) yesterday; `today` = today is
 * done; `best` = your longest; `week` = this week, Monday to Sunday, with the days still to come marked `future`.
 */
export function streak(now = Date.now()) {
  const s = read(), have = new Set([...s.days, ...logged(now)]);
  const today = have.has(dayOf(now)), count = run(have, today ? now : dayBefore(now));
  const back = (new Date(now).getDay() + 6) % 7;
  let monday = now;
  for (let k = 0; k < back; k++) monday = dayBefore(monday);
  const week = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday); d.setDate(d.getDate() + i); d.setHours(12, 0, 0, 0);
    week.push({ day: dayOf(d), done: have.has(dayOf(d)), today: i === back, future: i > back, letter: "MTWTFSS"[i] });
  }
  return { count, today, best: Math.max(s.best, count), week, ever: have.size > 0 };
}

/** You trained today: for what the training log does not hold. The longest streak is kept as well. */
export function trained(now = Date.now()) {
  const s = read(), day = dayOf(now), had = s.days.includes(day);
  if (!had) s.days = s.days.concat(day).sort().slice(-60);
  const best = Math.max(s.best, run(new Set([...s.days, ...logged(now)]), now));
  if (had && best === s.best) return;
  try { localStorage.setItem(KEY, JSON.stringify({ days: s.days, best })); } catch (err) { /* a convenience only */ }
}

const FLAME = `<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.6 3.2-1.2 5.1-2.8 6.9C7.6 10.7 6 12.5 6 15.2 6 18.9 8.7 22 12 22s6-3.1 6-6.8c0-2.4-1.1-4.3-2.4-5.6.1 1.5-.4 2.7-1.4 3.4.2-3.9-1-8.5-2.2-11z"/></svg>`;

/** The one place it shows, a row of the card on top of your profile: the flame with the days, this week, and your longest. */
export function streakHtml(s = streak()) {
  if (!s.ever) return "";
  return `<div class="player-streak${s.today ? " lit" : ""}">
    <div class="streak-count">${FLAME}<span><b>${s.count}</b> ${s.count === 1 ? "day" : "days"}</span></div>
    <ol class="streak-week">${s.week.map((d) => `<li class="${d.done ? "done" : ""}${d.today ? " today" : ""}${d.future ? " future" : ""}"><i></i><span>${d.letter}</span></li>`).join("")}</ol>
    ${s.best > s.count ? `<span class="streak-best">Best ${s.best}</span>` : ""}
  </div>`;
}
