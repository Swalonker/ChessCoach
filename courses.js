// Courses: chapters of lines you learn once and then review on a schedule.
//
// The course files are courses/<id>.json, built from tools/courses/*.txt by
// tools/build_courses.mjs. A line is a list of moves ({ san, uci, note?, also? })
// from the starting position, or from `fen` when it has one. You play the moves
// of `as` (else the course's side); the others are played for you.
//
// What you know is kept per line in localStorage chess-coach.courses as
// { [lineId]: { b: box, d: due ms } }: a flat object, so an account merges it
// line by line. A new line starts in box 1; a clean review moves it up a box and
// waits longer, a slip sends it back to box 1.

const V = "20261213f";
const KEY = "chess-coach.courses";
const HOUR = 3600000, DAY = 24 * HOUR;
export const WAIT = [0, 4 * HOUR, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY, 90 * DAY];   // by box
const TOP = WAIT.length - 1;
export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

// The Courses page lists courses/index.json (built with the courses): one entry
// per course with its title, side, group, cover and line ids, so the page can
// show dozens of courses without loading each one.
let indexed = null;
export function loadIndex() {
  if (!indexed) {
    indexed = fetch(new URL(`./courses/index.json?v=${V}`, import.meta.url))
      .then((res) => { if (!res.ok) throw new Error(`index: ${res.status}`); return res.json(); })
      .then((list) => list.map((c) => ({ ...c, lines: c.lines.map((id) => ({ id })) })))
      .catch((err) => { indexed = null; throw err; });
  }
  return indexed;
}

const loaded = new Map();
export function loadCourse(id) {
  if (!loaded.has(id)) {
    loaded.set(id, fetch(new URL(`./courses/${id}.json?v=${V}`, import.meta.url))
      .then((res) => { if (!res.ok) throw new Error(`${id}: ${res.status}`); return res.json(); })
      .then((course) => {
        course.lines = [];
        course.chapters.forEach((chapter, c) => chapter.lines.forEach((line) => {
          line.chapter = c;
          line.me = line.as || course.side;
          line.start = line.fen || START;
          course.lines.push(line);
        }));
        return course;
      })
      .catch((err) => { loaded.delete(id); throw err; }));
  }
  return loaded.get(id);
}

// ------------------------------------------------------------ what you know
function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === "object" ? v : {}; } catch (err) { return {}; }
}
function write(all) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (err) { /* a convenience only */ }
}

/** { b, d } for a line you have learned, else null. */
export const known = (id) => read()[id] || null;

/** A line just learned: back for its first review in 4 hours. */
export function learned(id, now = Date.now()) {
  const all = read();
  all[id] = { b: 1, d: now + WAIT[1] };
  write(all);
  return WAIT[1];
}

/** A review: clean moves the line up a box, a slip sends it back to the first. */
export function reviewed(id, clean, now = Date.now()) {
  const all = read();
  const b = clean ? Math.min(TOP, ((all[id] && all[id].b) || 0) + 1) : 1;
  all[id] = { b, d: now + WAIT[b] };
  write(all);
  return { box: b, wait: WAIT[b] };
}

/** How far you are with a course. */
export function status(course, now = Date.now()) {
  const all = read();
  const fresh = [], due = [];
  let next = Infinity;
  for (const line of course.lines) {
    const k = all[line.id];
    if (!k) fresh.push(line);
    else if (k.d <= now) due.push(line);
    else next = Math.min(next, k.d);
  }
  due.sort((a, b) => all[a.id].d - all[b.id].d);
  return { total: course.lines.length, learned: course.lines.length - fresh.length, fresh, due, next };
}

/** Lines due across every course you have started, without loading any course. */
export function dueCount(now = Date.now()) {
  return Object.values(read()).filter((k) => k && k.d <= now).length;
}

/** "4 hours", "3 days", "2 weeks"... */
export function inWords(ms) {
  const h = Math.max(1, Math.round(ms / HOUR));
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"}`;
  const d = Math.round(ms / DAY);
  if (d < 14) return `${d} day${d === 1 ? "" : "s"}`;
  if (d < 60) return `${Math.round(d / 7)} weeks`;
  return `${Math.round(d / 30)} months`;
}

/** Short form for lists: "4h", "3d", "2w", "3mo". */
export function shortWait(ms) {
  const h = Math.max(1, Math.round(ms / HOUR));
  if (h < 24) return `${h}h`;
  const d = Math.round(ms / DAY);
  if (d < 14) return `${d}d`;
  if (d < 60) return `${Math.round(d / 7)}w`;
  return `${Math.round(d / 30)}mo`;
}
