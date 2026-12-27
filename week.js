// Your week: a theme for every day of the training, the parts of your game that cost you most first
// (Sebastian, 2026-12-26: "Your weekly plan, where on Monday you do this, and on Tuesday you do this. And as you keep
// doing this, the algorithm tunes your plan: it checks what works and what doesn't work").
//
// A week runs seven days from the day you begin it. What a day was, and the theme of today, stay as they are; the days to
// come are laid out anew from your newest ratings (skills.js): a part your training is lifting gives its days to the
// others, a part that does not move shares them with the one that may be behind it, and a theme you missed comes back on
// the next day. app.js trains the theme of the day (startRoutine).

import { SKILL_NAMES } from "./skilltiles.js?v=2026123131m";

const KEY = "chess-coach.week";           // { start: "2026-12-26", days: [theme or null] }: the days up to today
export const HABIT = "habit";
const DAYS = 7;
const PART = new Map(SKILL_NAMES);
// Which part of the list a day is about, the weakest being 0. The habit has a day of its own.
const ORDER = [0, 1, HABIT, 0, 2, 1, 3];
// Without games to go by: every part once, and tactics and endgames again. The puzzles of each, and a position.
const ANYONE = [["openings", "opening"], ["tactics", "fork"], ["endgames", "endgame"], ["loose", "hangingPiece"], ["plans", "plan-king"], ["tactics", "pin"], ["endgames", "pawnEndgame"]];

const pad = (n) => String(n).padStart(2, "0");
const dayOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = (day, more = 0) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d + more, 12); };
const between = (from, to) => Math.round((dateOf(to) - dateOf(from)) / 864e5);

function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.start && Array.isArray(v.days) ? v : null; } catch (err) { return null; }
}
function write(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (err) { /* this visit only */ }
}

const themeOf = (p, piece, rank) => ({ key: p.key, part: PART.get(p.key), name: piece.name === "Other openings" ? "" : piece.name, side: piece.side, set: piece.set, ids: piece.ids, courses: piece.courses, pic: piece.pic,
  rating: p.rating, lowest: rank === 0, up: (p.trend || {}).state === "better" });

/** The themes of seven days, the one that matters most first. `weak` = weakParts() of today.js, `habit` = { title, ids, pic, share } or null. */
export function themes(weak, habit) {
  if (!weak.length) return ANYONE.map(([key, set]) => ({ key, part: PART.get(key), set, ids: [], courses: [] }));
  // What training is lifting waits behind the rest.
  const lifted = (p) => ((p.trend || {}).state === "better" ? 1 : 0), list = [...weak].sort((a, b) => lifted(a) - lifted(b));
  const had = {}, lowest = weak.reduce((a, b) => (b.exact < a.exact ? b : a));
  const day = (p) => {
    const n = had[p.key] = (had[p.key] || 0) + 1, t = p.trend || {};
    // No gain after real training: every second day of it goes to the part that may be behind it.
    const other = t.state === "stuck" && n % 2 === 0 && weak.find((q) => q.key === t.instead);
    const at = other || p, pieces = at.works && at.works.length ? at.works : [at.work];
    return { ...themeOf(at, pieces[(n - 1) % pieces.length], at === lowest ? 0 : 1), ...(other ? { instead: PART.get(p.key) } : {}) };
  };
  return ORDER.map((n) => (n === HABIT ? (habit ? { key: HABIT, part: "Your habit", name: habit.title, ids: habit.ids || [], pic: habit.pic, share: habit.share, courses: [] } : day(list[2 % list.length])) : day(list[n % list.length])));
}

/**
 * Your week: { days: [{ date (a Date), state: "done" | "missed" | "today" | "next", theme (null: not planned then) }], today: its theme }.
 * `trained(day)`: was there training on that day ("2026-12-26")? `begun`: today's training is under way or done, so its theme stays.
 */
export function week({ weak, habit, trained, begun, now = new Date() }) {
  const today = dayOf(now), queue = themes(weak, habit);
  let kept = read(), at = kept ? between(kept.start, today) : -1;
  if (!(at >= 0 && at < DAYS)) { kept = { start: today, days: [] }; at = 0; }
  const same = (a, b) => a.key === b.key && a.name === b.name;
  const take = (theme) => { const i = Math.max(queue.findIndex((q) => same(q, theme)), queue.findIndex((q) => q.key === theme.key)); if (i >= 0) queue.splice(i, 1); };
  const day = (i) => dayOf(dateOf(kept.start, i));
  for (let i = 0; i < at; i++) if (kept.days[i] && trained(day(i))) take(kept.days[i]);
  // Today's theme is picked once; one from before your games were known makes room, as long as you have not begun.
  let own = kept.days[at];
  if (!own || (!begun && !trained(today) && weak.length && !own.rating && own.key !== HABIT)) {
    const last = at && kept.days[at - 1], i = Math.max(0, queue.findIndex((q) => !last || q.key !== last.key || !trained(day(at - 1))));
    own = queue.splice(i, 1)[0];
  } else take(own);
  kept.days = Array.from({ length: at }, (x, i) => kept.days[i] || null).concat([own]);
  write(kept);
  const days = kept.days.map((theme, i) => ({ date: dateOf(kept.start, i), theme, state: trained(day(i)) ? "done" : i === at ? "today" : "missed" }));
  for (let i = at + 1, before = own; i < DAYS; i++) {
    const n = Math.max(0, queue.findIndex((q) => q.key !== before.key)), [theme] = queue.splice(n, 1);
    days.push({ date: dateOf(kept.start, i), theme, state: "next" });
    before = theme;
  }
  return { days, at, today: own };
}

const ENOUGH = 10, GAMES = 8;         // skills.js trends(): from here on it can tell
/** What your training does for each part you trained: [{ key, part, tone: "up" | "flat" | "", words, share (of the way until it can tell) }]. */
export function works(skills) {
  return (skills ? skills.parts : []).filter((p) => p.trend && p.trend.done).map((p) => {
    const { state, done, games, instead } = p.trend, row = { key: p.key, part: PART.get(p.key), tone: "", share: 0 };
    if (state === "better") return { ...row, tone: "up", words: "It helps: on to the next", share: 100 };
    if (state === "stuck") return { ...row, tone: "flat", words: `No gain yet: more ${PART.get(instead).toLowerCase()}`, share: 100 };
    if (done < ENOUGH) return { ...row, words: `${done} of ${ENOUGH} exercises`, share: Math.round((50 * done) / ENOUGH) };
    return games < GAMES ? { ...row, words: `${games} of ${GAMES} games since`, share: Math.round(50 + (50 * games) / GAMES) } : { ...row, words: "No clear change yet", share: 100 };
  });
}
