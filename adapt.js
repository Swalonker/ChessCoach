// How the training fits itself to you (Sebastian, 2026-12-27: "I have to repeat the same thing over and over a little bit ...
// but it could be that a lot of other people will study better if they just get something new and new. So make it based
// on your elo ... base it on the mistakes you make in which part. So if I'm doing really good in my opening, then the
// section for opening goes a little bit down").
//
// Three things, all kept in one place and none of them said out loud:
//   your pace     how long a position waits before it comes back. It starts from your rating (lower: sooner and more often)
//                 and then follows you: a returning position you solve at once stretches the waits, one you miss shortens them.
//   what returns  a position you missed comes back the next day, then after a few days, then after a week; one solved clean
//                 and quick leaves, unless your pace says that you learn by repeating.
//   the shares    how much of a day goes to the opening, the middlegame and the endgame: by your ratings in each part and by
//                 the slips you make in that part of the training itself.
//
// routine.js asks and tells; week.js lays out the days with need(); courses.js stretches the waits of its lines with pace().

const KEY = "chess-coach.adapt";        // { pace, rating, back: { id: { k, n, due, p } }, parts: { stage: "efho…" } }
const DAYS = [1, 3, 7, 16];             // the waits of a position on its way out, in days
const MOST = 80, LAST = 12;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pad = (n) => String(n).padStart(2, "0");
const dayOf = (t = Date.now(), more = 0) => { const d = new Date(t); d.setDate(d.getDate() + more); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === "object" ? v : {}; } catch (err) { return {}; }
}
function write(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (err) { /* this visit only */ }
}

/** Where your pace starts: under 1000 things come back soonest, from 1800 on the latest. */
export const paceFor = (rating) => { const r = Number(rating) || 1200; return r < 1000 ? 0.7 : r < 1400 ? 0.85 : r < 1800 ? 1 : 1.3; };
/** Your pace: 1 is the usual wait, less is sooner. `rating` is kept for the pages that do not know it. */
export function pace(rating) {
  const v = read();
  if (rating && v.rating !== rating) write({ ...v, rating });
  return typeof v.pace === "number" ? v.pace : paceFor(rating || v.rating);
}
const MOVE = { easy: 1.12, ok: 1.04, hard: 0.94, fail: 0.85 };

/**
 * A position was tried: `grade` as routine.js grades ("easy" clean and quick, "ok" clean but slow or helped, "hard" one slip,
 * "fail"). `kind`: "puzzle" (with `data`, the puzzle itself), "line" or "own". Says in how many days it returns, 0 when it does not.
 */
export function tried(id, kind, grade, data = null, now = Date.now()) {
  const v = read(), back = v.back || {}, was = back[id], mine = pace();
  let step = -1, speed = mine;
  if (was) {
    // A position that came back tells how you learn.
    speed = clamp(mine * MOVE[grade], 0.5, 2);
    step = grade === "fail" ? 0 : was.n + { hard: 0, ok: 1, easy: 2 }[grade];
  } else step = { fail: 0, hard: 1, ok: 2, easy: mine < 1 ? 3 : DAYS.length }[grade];
  delete back[id];
  let days = 0;
  if (step < DAYS.length) {
    days = step === 0 ? 1 : Math.max(2, Math.round(DAYS[step] * speed));
    back[id] = { k: kind, n: step, due: dayOf(now, days), ...(data ? { p: data } : {}) };
  }
  // The ones that return soonest stay when there are too many.
  const ids = Object.keys(back).sort((a, b) => (back[a].due < back[b].due ? -1 : 1)).slice(0, MOST);
  write({ ...v, ...(was ? { pace: Math.round(speed * 100) / 100 } : {}), back: Object.fromEntries(ids.map((k) => [k, back[k]])) });
  return days;
}

/** What is back today of a kind, the longest overdue first: [{ id, n, due, p }]. */
export function due(kind, now = Date.now()) {
  const back = read().back || {}, today = dayOf(now);
  return Object.entries(back).filter(([, x]) => x.k === kind && x.due <= today).map(([id, x]) => ({ id, ...x })).sort((a, b) => (a.due < b.due ? -1 : 1));
}
/** Whether a position is waiting for a later day. */
export const waits = (id, now = Date.now()) => { const x = (read().back || {})[id]; return Boolean(x && x.due > dayOf(now)); };
/** How many of a day's puzzles may be ones that return. */
export const returning = (rating) => { const p = pace(rating); return p < 0.8 ? 3 : p < 1.15 ? 2 : 1; };

// ------------------------------------------------------------ the shares of a day
const LETTER = { easy: "e", ok: "o", hard: "h", fail: "f" }, COST = { e: 0, o: 0.3, h: 0.7, f: 1 };
/** A step of the training went like this (stage: 0 opening, 1 middlegame, 2 endgame). */
export function graded(stage, grade) {
  const v = read(), parts = v.parts || {};
  write({ ...v, parts: { ...parts, [stage]: ((parts[stage] || "") + LETTER[grade]).slice(-LAST) } });
}
/** How much trouble a stage gave you lately in the training, 0 to 1; null before four tries. */
export function trouble(stage) {
  const had = (read().parts || {})[stage] || "";
  return had.length < 4 ? null : [...had].reduce((n, c) => n + COST[c], 0) / had.length;
}

const STAGE = { openings: 0, tactics: 1, loose: 1, plans: 1, endgames: 2 };
/** The stage a part of your game is trained in. */
export const stageOf = (key) => STAGE[key];
/**
 * How much each stage asks for: above 0 it is behind the rest of your game, below 0 ahead. `parts`: [{ key, exact }] of
 * skills.js (may be empty: then only the training speaks). A hundred points behind count 1, and so does trouble in two
 * of three tries.
 */
export function need(parts = []) {
  const known = parts.filter((p) => typeof p.exact === "number"), mean = known.length ? known.reduce((n, p) => n + p.exact, 0) / known.length : 0;
  return [0, 1, 2].map((stage) => {
    const mine = known.filter((p) => STAGE[p.key] === stage), t = trouble(stage);
    const gap = mine.length ? (mean - mine.reduce((n, p) => n + p.exact, 0) / mine.length) / 100 : 0;
    return gap + (t === null ? 0 : (t - 0.35) * 3);
  });
}
/**
 * The lines of a day per stage, and which stage only gets a short look: { rounds: [opening, middlegame, endgame], light: [..] }.
 * Every stage keeps one line; the one that is most behind gets a second, and a third when another is well ahead.
 */
export function shares(parts) {
  const n = need(parts), rounds = [1, 1, 1], top = n.indexOf(Math.max(...n)), light = n.map((x, i) => i !== top && x <= -0.75);
  if (n[top] >= 0.75) rounds[top] = n[top] >= 2 && light.some(Boolean) ? 3 : 2;
  return { rounds, light, need: n };
}
