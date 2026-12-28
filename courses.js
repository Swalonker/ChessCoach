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

import { logAttempt } from "./traininglog.js?v=20261232g";
import { british } from "./pieces.js?v=20261232g";
import { pace } from "./adapt.js?v=20261232g";
const V = "20261232g";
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
/** Of the book chapters a lesson links to ({ "book-x:3": title }), the ones whose book is on the Books page. */
export async function onShelf(books) {
  const index = await loadIndex().catch(() => null);
  if (!index) return books;
  return Object.fromEntries(Object.entries(books).filter(([ref]) => index.some((c) => c.id === ref.split(":")[0])));
}
/** Is this book on the Books page? A book that was taken off it keeps its files, and does not open. */
export const shelved = async (id) => (await loadIndex()).some((c) => c.id === id);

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
export function learned(id, now = Date.now(), course = "") {
  const all = read();
  all[id] = { b: 1, d: now + WAIT[1] };
  write(all);
  logAttempt("learn", course ? course + "/" + id : id, true);
  return WAIT[1];
}

/** A review: clean moves the line up a box, a slip sends it back to the first. */
export function reviewed(id, clean, now = Date.now(), course = "") {
  const all = read();
  const b = clean ? Math.min(TOP, ((all[id] && all[id].b) || 0) + 1) : 1;
  // From the third box on the wait follows your own pace (adapt.js): shorter for who learns by repeating, longer for who keeps it.
  const wait = b > 2 ? Math.round(WAIT[b] * pace()) : WAIT[b];
  all[id] = { b, d: now + wait };
  write(all);
  logAttempt("course", course ? course + "/" + id : id, clean);
  return { box: b, wait };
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

/** A course as a tile of a pick page (tiles in learnpath.js). `board` = its cover as html. */
export function courseTile(course, board, sub = "") {
  const s = status(course);
  return { id: `course:${course.id}`, name: course.title, sub, pic: board,
    tag: s.due.length ? `Review ${s.due.length}` : s.learned ? (s.fresh.length ? `${s.learned}/${s.total} lines` : "✓ Done") : `${s.total} lines` };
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

/** Whether any line of any course has been learned. */
export const started = () => Object.keys(read()).length > 0;

// ------------------------------------------------------------ the daily streak
// The days on which you finished a course line (learned, reviewed or practised),
// as local dates, in localStorage chess-coach.course-streak: {days: [...], best}.
const STREAK_KEY = "chess-coach.course-streak";
const dayOf = (t) => {
  const d = new Date(t), pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const dayBefore = (t) => { const d = new Date(t); d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0); return d.getTime(); };
function readStreak() {
  try {
    const v = JSON.parse(localStorage.getItem(STREAK_KEY));
    if (v && Array.isArray(v.days)) return { days: v.days.filter((d) => typeof d === "string"), best: Number(v.best) || 0 };
  } catch (err) { /* start again */ }
  return { days: [], best: 0 };
}

/**
 * The streak now: `count` days in a row, ending today or (while today is still
 * open) yesterday; `today` = today is done; `week` = the last 7 days, oldest first.
 */
export function streak(now = Date.now()) {
  const s = readStreak(), have = new Set(s.days);
  const today = have.has(dayOf(now));
  let t = today ? now : dayBefore(now), count = 0;
  while (have.has(dayOf(t))) { count += 1; t = dayBefore(t); }
  // This week, Monday to Sunday; days still to come are marked `future`.
  const back = (new Date(now).getDay() + 6) % 7;
  let monday = now;
  for (let k = 0; k < back; k++) monday = dayBefore(monday);
  const week = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday); d.setDate(d.getDate() + i); d.setHours(12, 0, 0, 0);
    week.push({ day: dayOf(d), done: have.has(dayOf(d)), today: i === back, future: i > back, letter: "MTWTFSS"[i] });
  }
  return { count, today, best: Math.max(s.best, count), week, ever: s.days.length > 0 };
}

/** A line of course `id` finished today. Returns the streak, with `grew` = this was today's first. */
export function practised(id, now = Date.now()) {
  if (id) {
    const all = reps();
    all[id] = { n: ((all[id] && all[id].n) || 0) + 1, last: now };
    try { localStorage.setItem(REPS_KEY, JSON.stringify(all)); } catch (err) { /* a convenience only */ }
  }
  const s = readStreak(), day = dayOf(now);
  const grew = !s.days.includes(day);
  if (grew) {
    s.days = s.days.concat(day).sort().slice(-60);
    s.best = Math.max(s.best, streakCount(s.days, now));
    try { localStorage.setItem(STREAK_KEY, JSON.stringify(s)); } catch (err) { /* a convenience only */ }
  }
  return { ...streak(now), grew };
}
function streakCount(days, now) {
  const have = new Set(days);
  let t = now, count = 0;
  while (have.has(dayOf(t))) { count += 1; t = dayBefore(t); }
  return count;
}

// ------------------------------------------------------------ your repertoire
// How often you finished a line of each course: chess-coach.course-reps = {id: {n, last}}.
const REPS_KEY = "chess-coach.course-reps";
export function reps() {
  try { const v = JSON.parse(localStorage.getItem(REPS_KEY)); return v && typeof v === "object" ? v : {}; } catch (err) { return {}; }
}

// courses/book.json: the moves of each course's opening lines, {id: ["e2e4 c7c5 ...", ...]}.
let book = null;
export function loadBook() {
  if (!book) book = fetch(new URL(`./courses/book.json?v=${V}`, import.meta.url))
    .then((res) => { if (!res.ok) throw new Error(`book: ${res.status}`); return res.json(); })
    .catch((err) => { book = null; throw err; });
  return book;
}

/** The lines of a course as a tree: at[uci] is the place after that move. */
const trees = new WeakMap();
function treeOf(lines) {
  let tree = trees.get(lines);
  if (tree) return tree;
  tree = {};
  for (const line of lines) {
    let at = tree;
    for (const uci of line.split(" ")) at = at[uci] || (at[uci] = {});
  }
  trees.set(lines, tree);
  return tree;
}

/**
 * Your games against one course's lines. `games` = [{me: "w"|"b", result: "Win"|"Draw"|"Loss", moves: [uci...]}].
 * A game counts when at least two of your own moves follow a line. `depth` = plies in the line.
 */
export function used(lines, side, games) {
  const tree = treeOf(lines);
  let count = 0, points = 0, plies = 0, left = 0;
  for (const g of games) {
    if (g.me !== side) continue;
    let depth = 0, at = tree;
    while (at[g.moves[depth]]) at = at[g.moves[depth++]];
    if (depth < (side === "w" ? 3 : 4)) continue;
    count += 1;
    points += g.result === "Win" ? 1 : g.result === "Draw" ? 0.5 : 0;
    plies += depth;
    // You left the line on your own move while it still went on.
    const mine = (depth % 2 === 0) === (side === "w");
    if (mine && depth < g.moves.length && Object.keys(at).length) left += 1;
  }
  return { games: count, score: count ? Math.round((100 * points) / count) : 0,
    move: count ? Math.ceil(plies / count / 2) : 0, left };
}

// ------------------------------------------------------------ the quiz
// courses/quiz/<course id>.json: the multiple choice questions of an opening course,
// built from tools/quiz/*.txt by tools/build_quiz.mjs. A question has a position
// (`fen`, `last`), the question `q`, the answers `o` (the first one is right;
// `u` = the answer is this move, `f` = the answer is this board, `s` = what the
// coach says when this wrong answer is picked), the coach's `why`, drawings for
// the board (`draw` with the question, `after` with the answer) and the `line`
// and chapter `ch` of the course it belongs to.
//
// What you answered is kept in localStorage chess-coach.course-quiz as
// { [question id]: { r: times right in a row, t: when } }: a flat object, like the lines.
const QUIZ_KEY = "chess-coach.course-quiz";
const quizzes = new Map();
/** The questions of a course; none for a book, a tactics or an endgame course. */
export function loadQuiz(id) {
  if (/^(book|tactics|endgame)-/.test(id)) return Promise.resolve([]);
  if (!quizzes.has(id)) quizzes.set(id, fetch(new URL(`./courses/quiz/${id}.json?v=${V}`, import.meta.url))
    .then((res) => { if (!res.ok) throw new Error(`quiz ${id}: ${res.status}`); return res.json(); })
    .catch((err) => { quizzes.delete(id); throw err; }));
  return quizzes.get(id);
}
function readQuiz() {
  try { const v = JSON.parse(localStorage.getItem(QUIZ_KEY)); return v && typeof v === "object" ? v : {}; } catch (err) { return {}; }
}

/** A question answered: right adds to its row of right answers, wrong starts it again. */
export function answered(id, right, now = Date.now(), course = "") {
  const all = readQuiz();
  all[id] = { r: right ? ((all[id] && all[id].r) || 0) + 1 : 0, t: now };
  logAttempt("quiz", course ? course + "/" + id : id, right);
  try { localStorage.setItem(QUIZ_KEY, JSON.stringify(all)); } catch (err) { /* a convenience only */ }
}

/** How many of these questions you got right the last time they came up. */
export function quizRight(questions) {
  const all = readQuiz();
  return questions.filter((q) => all[q.id] && all[q.id].r > 0).length;
}

/**
 * Up to `n` questions to ask now. The questions of lines you have learned come
 * first (all of them when you have learned none); among those the ones you
 * missed, then the ones never asked in the course's order, then the rest,
 * longest ago first.
 */
export function quizPick(questions, n) {
  const all = readQuiz(), lines = read();
  const anyKnown = questions.some((q) => q.line && lines[q.line]);
  const rank = (q) => {
    const k = all[q.id];
    const far = anyKnown && q.line && !lines[q.line] ? 3 : 0;
    return far + (!k ? 1 : k.r === 0 ? 0 : 2);
  };
  return questions.map((q, i) => ({ q, i, rank: rank(q), t: all[q.id] ? all[q.id].t : 0 }))
    .sort((x, y) => x.rank - y.rank || (x.rank % 3 === 1 ? x.i - y.i : x.t - y.t))
    .slice(0, n).map((x) => x.q);
}

// ------------------------------------------------------------ moves a lesson never showed
// courses/unseen/<course id>.json, built from tools/unseen/*.txt by tools/build_unseen.mjs:
// for a line's id, the positions where the other side leaves the course with a move
// that real opponents play there. A position: `fen`, `at` (how many moves of the line
// came before), `them` ({ uci, label, say, draw }: the new move and what the coach asks),
// `hint`, `good` ([{ uci, san, why, draw }]: the moves he has words for, the first is
// the one he shows), `ok` (other moves Stockfish finds as sound) and `bad`
// ([{ uci, why, reply, draw }]: tempting and wrong, with the answer to it).
const unseens = new Map();
/** Puts them on the lines of a course as `line.test`. A lesson goes on without them when they do not load. */
export function loadUnseen(course) {
  const id = course.id;
  if (/^(book|tactics|endgame)-/.test(id)) return Promise.resolve(course);
  if (!unseens.has(id)) unseens.set(id, fetch(new URL(`./courses/unseen/${id}.json?v=${V}`, import.meta.url))
    .then((res) => { if (!res.ok) throw new Error(`unseen ${id}: ${res.status}`); return res.json(); })
    .then((all) => { for (const line of course.lines) if (all[line.id]) line.test = all[line.id]; return course; })
    .catch(() => { unseens.delete(id); return course; }));
  return unseens.get(id);
}

// ------------------------------------------------------------ the tree of replies
// Every opening line of a course laid over the others: a tree of moves that
// forks wherever the other side (or, rarely, you) has more than one move.

/**
 * The tree of a course's opening lines, or null when it never forks.
 * A node: { move, ply, up, kids, lines, mine } (the root has no move); `mine`
 * says whether the move that led here was yours.
 */
export function replyTree(course) {
  if (course.tree !== undefined) return course.tree;
  const root = { move: null, ply: 0, up: null, kids: [], lines: [], mine: false };
  let forks = 0;
  for (const line of course.lines) {
    if (line.start !== START || line.me !== course.side) continue;
    let node = root;
    root.lines.push(line);
    line.moves.forEach((move, i) => {
      let kid = node.kids.find((k) => k.move.uci === move.uci);
      if (!kid) {
        kid = { move, ply: i + 1, up: node, kids: [], lines: [], mine: (i % 2 === 0) === (course.side === "w") };
        node.kids.push(kid);
        if (node.kids.length === 2) forks += 1;
      }
      kid.lines.push(line);
      node = kid;
    });
  }
  // The other side's mistakes come after its good moves.
  (function sort(node) { node.kids.sort((x, y) => Boolean(x.move.mark) - Boolean(y.move.mark)); node.kids.forEach(sort); })(root);
  course.tree = forks ? root : null;
  return course.tree;
}

/** From `node` down the only road to the next fork (or to the end of the line). */
export function nextFork(node) {
  while (node.kids.length === 1) node = node.kids[0];
  return node;
}

/** "3...a6", the move that led to `node`. */
export const treeMove = (node) => `${Math.ceil(node.ply / 2)}${node.ply % 2 ? "." : "..."}${node.move.san}${node.move.mark || ""}`;

const opAbove = (node) => { for (let n = node.up; n && n.move; n = n.up) if (n.move.op) return n.move.op; return ""; };

/**
 * What the move that led to `node` is called, without what the position was
 * called already: "Morphy Defence" for 3...a6 in the Ruy Lopez. A chapter the
 * move stands for, or the one line it leads to, names it when the opening
 * books have no name of their own for it. "" when nothing does.
 */
export function treeName(course, node) {
  if (node.move.mark) return "";
  const op = node.move.op || "", above = opAbove(node);
  if (op && op !== above) {
    let name = op;
    if (above && (op.startsWith(above + ": ") || op.startsWith(above + ", "))) name = op.slice(above.length + 2);
    else if (above.includes(": ") && op.startsWith(above.split(": ")[0] + ": ")) name = op.slice(above.split(": ")[0].length + 2).split(", ").pop();
    return british(name);
  }
  const named = (title) => { const head = title.split(":")[0].trim(); return /\d\.|^Other |^Punish /.test(head) ? "" : head; };
  const chapters = [...new Set(node.lines.map((l) => l.chapter))];
  if (chapters.length === 1) {
    const all = course.lines.filter((l) => l.chapter === chapters[0] && l.start === START);
    if (all.length === node.lines.length) return named(course.chapters[chapters[0]].title);
  }
  return node.lines.length === 1 ? named(node.lines[0].name) : "";
}
