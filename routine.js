// Two sittings from the same steps, each with a day of its own:
//   the daily routine   (Onward on the home page) short, a warm-up before a game: one opening line from your courses, a few of
//                       your own mistakes, one middlegame and one endgame line, a few puzzles, a quiz, a section of your book
//   the study session   (`deep`, its own slide on the home page) about 45 minutes. It begins with the book, then a lesson of
//                       several lines from one opening course, your own mistakes, middlegame and endgame lines, puzzles and a
//                       quiz. Every step has its minutes (MINUTES) and goes on with new material until they are used.
// (Sebastian, 2026-12-30: "you'll dedicate this hour to getting better ... then you start studying", "45 minutes, 40 minutes";
// 2026-12-31: Onward stays "the quick warm-up thing, but have another slide where it goes to some deep thing".)
//
// It adapts as you go, without saying so. A stage played clean and quick makes
// the next one harder; a stage with real trouble takes two steps back. The
// puzzles climb until you are clearly challenged, then one easy puzzle closes
// the run so you leave on a win. The game is set from how you just did, and the
// coach's words follow your form, from a nudge towards the idea when a move takes
// long to "Today it's all you, boss." on a day above expectations.
//
// Between the puzzles and the game comes a quiz of eight questions of every kind (dailyquiz.js). With these
// the day is done: the game is there for who has time. A routine you leave half way goes on where it was, the same
// day, and any step can be taken out of turn (the tiles of its page, routineview.js).
//
// app.js hands in the board pages (see startRoutine there): a course line runs in
// coursesview.js (routineLine), a puzzle in the tactics runner, the game in Coach.

import { logAttempt } from "./traininglog.js?v=20261233w";
import { START as FIRST, loadIndex, loadCourse, known, practised } from "./courses.js?v=20261233w";
import { Position } from "./position.js?v=20261233w";
import * as adapt from "./adapt.js?v=20261233w";
import { gateTo } from "./bookquiz.js?v=20261233w";

const KEY = "chess-coach.routine";
export const LEVELS = 12;                              // puzzle packs: 600 + 200 per level
const MIN_PUZZLES = 2, MAX_PUZZLES = 6, DEEP_MIN = 3, DEEP_MAX = 14;
export const levelRating = (n) => 600 + 200 * (clamp(n, 1, LEVELS) - 1);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const dayOf = (t = Date.now()) => {
  const d = new Date(t), pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// ------------------------------------------------------------ saved state
function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === "object" ? v : {}; } catch (err) { return {}; }
}
function write(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (err) { /* a convenience only */ }
}
/** Whether the training was done on a day ("2026-12-26"): kept for the last four weeks. */
export const trainedOn = (day) => { const { days, day: last } = read(); return last === day || (days || []).includes(day); };
/** Whether today's routine is done. */
export const doneToday = () => read().day === dayOf();
// The numbers are kept with a day, so a new step gets the next one; ORDER says where it comes.
export const STAGES = ["Opening", "Middlegame", "Endgame", "Puzzles", "Quiz", "Game", "Your games", "Book"];
const PUZZLES = 3, QUIZ = 4;
export const GAME = 5, OWN = 6, BOOK = 7;
// The book closes the training: one section of the book you are in, as long as a book has sections you did not read.
// It can be skipped, and the day is done without it. The game stays what it was: for who has time.
const ORDER = [0, OWN, 1, 2, 3, 4, BOOK, GAME], DEEP_ORDER = [BOOK, 0, OWN, 1, 2, 3, 4, GAME], OWN_PUZZLES = 3, OWN_DAY = 5, OWN_MOST = 10, MOST_LINES = 8;

// ------------------------------------------------------------ the minutes of a step in a study session
// What a step gets of the session. The game is extra, for who has time.
export const MINUTES = { [BOOK]: 8, 0: 10, [OWN]: 6, 1: 6, 2: 5, 3: 6, 4: 4 };
/** Questions of the quiz in a session of this length. */
export const QUIZ_SIZE = 12;
const MIN = 60000, IDLE = 8 * MIN;                     // one position never counts for more: you were away
/**
 * The minutes per step of a day: the opening, the middlegame and the endgame share theirs by how far each is behind
 * (`rounds` and `light` of adapt.js shares()), the rest is fixed. { step: minutes }
 */
export function minutesFor({ rounds = [1, 1, 1], light = [] } = {}, steps = DEEP_ORDER) {
  const weight = [0, 1, 2].map((i) => MINUTES[i] * (1 + 0.4 * ((rounds[i] || 1) - 1)) * (light[i] ? 0.6 : 1));
  const all = MINUTES[0] + MINUTES[1] + MINUTES[2], sum = weight[0] + weight[1] + weight[2];
  const out = { ...MINUTES };
  [0, 1].forEach((i) => { out[i] = Math.max(3, Math.round((all * weight[i]) / sum)); });
  out[2] = Math.max(3, all - out[0] - out[1]);
  // Without a book to read or mistakes of your own, their minutes go to the opening lesson and the puzzles.
  for (const i of [BOOK, OWN]) if (!steps.includes(i)) { out[0] += out[i] / 2; out[PUZZLES] += out[i] / 2; out[i] = 0; }
  return out;
}
/** The minutes of today's study session (the day's own once it has begun), and their sum without a book that is not there. */
export function minutesToday(shares) {
  const s = todays(true), steps = stepsNow(true).filter((i) => i !== GAME), mins = (s && s.mins) || minutesFor(shares, steps);
  return { mins, total: steps.reduce((n, i) => n + (mins[i] || 0), 0) };
}

// Today's routine, kept at every step: { day, s (its state) }. s.did = { step: the picture it left }. `deep`: the study
// session of today, here and in everything below; it is kept apart, so that one never ticks off a step of the other.
const RUN = (deep) => (deep ? "study" : "run");
function todays(deep) {
  const run = read()[RUN(deep)];
  if (!run || run.day !== dayOf() || !run.s) return null;
  // Begun before the steps kept their pictures: only how many there were is known.
  if (!run.s.did) run.s.did = Object.fromEntries(Array.from({ length: run.s.stage || 0 }, (x, i) => [i, {}]));
  return run.s;
}
// Your own mistakes are a step only for who has some: s.own, null until the day has begun.
const has = (s, i) => (i === BOOK ? Boolean(s.did[BOOK] || bookKept()) : i !== OWN || Boolean(s.own && s.own.length));
const complete = (s) => STAGES.every((name, i) => i === GAME || i === BOOK || s.did[i] || !has(s, i));
let mine = false;
/** app.js says whether there are own mistakes to practise, before a day has begun. */
export const ownMistakes = (some) => { mine = some; };
/** The steps of today, in order. */
export const stepsNow = (deep) => { const s = todays(deep); return (deep ? DEEP_ORDER : ORDER).filter((i) => (s ? has(s, i) : i === BOOK ? Boolean(bookKept()) : i !== OWN || mine)); };
/** Whether today's section of the book was skipped: it stays among the steps, but nothing leads to it any more. */
export const bookSkipped = (deep) => { const s = todays(deep); return Boolean(s && s.bookSkip); };
/** How many steps of today's unfinished routine are done; 0 when there is none to go on with. */
export const halfWay = (deep) => { const s = todays(deep); return s && !complete(s) ? Object.keys(s.did).length : 0; };
/** The lines of today per stage, once the day has begun: [opening, middlegame, endgame], else null. */
export const roundsToday = () => { const s = todays(); return s && s.rounds ? s.rounds : null; };
/** What today's steps left: { step: { fen, side, last, arrow, name, word } }. */
export const didToday = (deep) => { const s = todays(deep); return s ? s.did : {}; };
export function startOver(deep) { const { [RUN(deep)]: gone, ...rest } = read(); write(rest); }

/** The steps as a bar over the board: done, now, still to come. `h`: the hooks of a step. */
export const routineStrip = (h) => `<div class="routine-strip"><b>${h.stages[h.stage]}</b><ol aria-label="Step ${h.stage + 1} of ${h.stages.length}">${h.stages.map((name, i) =>
  `<li class="${i === h.stage ? "now" : h.ticks && h.ticks[i] ? "done" : ""}" title="${name}"></li>`).join("")}</ol></div>`;

/** Whether you are still learning the names of the squares: what you said, else null (then the quiz goes by your rating). */
export const learnsSquares = () => { const { squares } = read(); return typeof squares === "boolean" ? squares : null; };
export const setLearnsSquares = (on) => write({ ...read(), squares: Boolean(on) });

/** The level to start from: last time's, one step easier, else from your rating. */
export function startLevel(rating) {
  const s = read();
  if (s.level) return clamp(Math.round(s.level) - 1, 1, LEVELS - 2);
  const r = Number(rating) || 1000;
  return clamp(Math.round((r - 600) / 200) + 1, 1, LEVELS - 2);
}

// ------------------------------------------------------------ grading
// How a stage went. `r` = { slips, revealed, hints, slow, moves }.
//   easy    clean, no hint, never slow   -> one step up
//   ok      clean but slow or nudged     -> stay (challenged)
//   hard    one slip                     -> stay (challenged)
//   fail    the move shown or 2+ slips   -> two steps back
export function grade(r) {
  if (r.revealed || r.slips >= 2) return "fail";
  if (r.slips === 1) return "hard";
  if (r.hints || r.slow) return "ok";
  return "easy";
}
const STEP = { easy: 1, ok: 0, hard: 0, fail: -2 };
const POINTS = { easy: 2, ok: 1, hard: 0, fail: -2 };

// ------------------------------------------------------------ the coach's words
const SAY = {
  easy: ["Clean.", "Sharp.", "That was quick.", "You saw that straight away.", "Smooth.", "No hesitation. Good."],
  ok: ["Took a moment, but you found it.", "Patience paid off.", "You got there.", "Good. Worth the think."],
  hard: ["One wobble, then you had it.", "Close. You got there.", "Shaky start, good finish."],
  fail: ["That one was tough. On to the next.", "Hard one. Have a look at the idea and move on.", "Don't worry about that one."],
  roll: ["You're on fire today.", "Keep this up.", "Three in a row. Nice.", "This is going well."],
  back: ["Nice. That's more like it.", "Back on track."],
};
const START = {
  morning: ["Morning. Let's warm up.", "Morning. Coffee, then chess."],
  day: ["Right, let's get to work.", "Good to see you. Let's play some chess."],
  evening: ["Evening. One good session before bed.", "Evening. Let's get some moves in."],
};
// Before the game, by how the day went.
const BEFORE_GAME = {
  boss: ["Today it's all you, boss."],
  good: ["Good session. Now show it in a game.", "You're sharp today. Let's see it in a game."],
  mixed: ["Some tough ones in there. A game will settle it.", "Mixed bag. Let's play and find your rhythm."],
  low: ["Not your sharpest day, and that's fine. Let's just play.", "Tough one today. A relaxed game to finish."],
};
const AFTER_QUIZ = {
  all: ["Every single one.", "All of them. Impressive."],
  good: ["Good. That's today's work.", "Well done. That's it for today."],
  low: ["Tricky ones today. You'll see them again.", "Not an easy set. The ones you missed come back."],
};
const AFTER_GAME = {
  win: { boss: "Today it's all you, boss.", good: "Well played. That's the way.", mixed: "A win. That's how you finish a session.", low: "See? A win to end on." },
  draw: { boss: "A draw against a strong one. Solid.", good: "Hard fought. A fair result.", mixed: "Half a point. Not bad at all.", low: "A draw. You kept it together." },
  loss: { boss: "Even bosses lose one. Great session though.", good: "That one got away. The work today was good.", mixed: "Not this time. Same time tomorrow?", low: "Rough day. Tomorrow's a new one." },
};

/** A greeting for the start page. */
export function greeting(now = new Date()) {
  const h = now.getHours();
  return pick(h < 12 ? START.morning : h < 18 ? START.day : START.evening);
}

// Nudges when a move takes long: the idea, never the move.
const IDEA = [
  [/fork/i, "Is there a square where one piece hits two things?"],
  [/pin/i, "Look along the lines towards their king and queen."],
  [/skewer/i, "What's standing behind their king or queen?"],
  [/discover/i, "What happens if one of your pieces gets out of the way?"],
  [/back rank/i, "Look at the king's escape squares. Does it have any?"],
  [/mat(e|ing)/i, "Count the squares around the king. Which ones are covered?"],
  [/lure/i, "Could a sacrifice drag the king somewhere worse?"],
  [/defender|deflect/i, "Which of their pieces is doing an important job?"],
  [/promot|race/i, "Count the moves to the queening square, for both sides."],
  [/opposition|zugzwang/i, "Who wants to be on move here?"],
];
const OPENING_IDEA = ["You've seen this line. What came next?", "Think about what this opening wants: pieces out, the centre covered.",
  "Which piece isn't doing anything yet?"];
const GENERIC_IDEA = ["Checks, captures, threats. Start with the forcing moves.", "What did their last move leave undefended?",
  "Look at every check first."];
/** The coach's nudge for a position: `theme` = the chapter or the puzzle's themes. */
export function ideaFor(theme, opening = false) {
  if (opening) return pick(OPENING_IDEA);
  const hit = IDEA.find(([re]) => re.test(theme || ""));
  return hit ? hit[1] : pick(GENERIC_IDEA);
}
export const RING_LINE = "This piece.";

// ------------------------------------------------------------ today's opening
function remember(id) {
  const v = read();
  v.seen = v.seen || {};
  v.seen[id] = Date.now();
  // Keep the newest 120.
  const ids = Object.keys(v.seen).sort((a, b) => v.seen[b] - v.seen[a]).slice(0, 120);
  v.seen = Object.fromEntries(ids.map((k) => [k, v.seen[k]]));
  write(v);
}

// `stay`: the course of the line you just had. A lesson stays in one opening: its next new line, else one that is due.
async function pickOpening(road, stay) {
  let index = [];
  try { index = await loadIndex(); } catch (err) { return null; }
  const here = stay && index.find((c) => c.id === stay);
  if (here) {
    const t = Date.now(), seen = read().seen || {}, free = here.lines.filter((l) => !(seen[l.id] > t - 3 * 864e5));
    const line = free.find((l) => !known(l.id)) || free.filter((l) => known(l.id).d <= t).sort((a, b) => known(a.id).d - known(b.id).d)[0] || free[0];
    if (line) return { course: here.id, line: line.id };
  }
  // Openings only: a book is read in its own order, and endings have their own stage.
  const now = Date.now(), recent = read().seen || {}, lately = (id) => recent[id] > now - 3 * 864e5;
  let openings = index.filter((c) => c.group !== "tactics" && c.group !== "book" && !c.endgames);
  // On a day about an opening it is that one, as long as it has a line you did not just see.
  const about = openings.filter((c) => ((road && road.about) || []).includes(c.id) && c.lines.some((l) => !lately(l.id)));
  if (about.length) openings = about.slice(0, 1);
  // The openings of your road come first among the new ones, one at a time.
  const train = road || null;
  const onRoad = train ? openings.filter((c) => (train.courses || []).includes(c.id)) : [];
  // Lines due for review come first (one of the most overdue); otherwise a line you
  // know or a new line, picked at random, skipping what the routine showed lately.
  const started = openings.filter((c) => c.lines.some((l) => known(l.id)));
  const due = [], learned = [];
  for (const c of started) for (const l of c.lines) {
    const k = known(l.id);
    if (!k || lately(l.id)) continue;
    (k.d <= now ? due : learned).push({ c, id: l.id, d: k.d });
  }
  due.sort((a, b) => a.d - b.d);
  // New lines: the next line to learn in each course you started, plus the first
  // lines of the repertoires you have not started (fewer once you have started some).
  const fresh = [];
  for (const c of started) {
    const l = c.lines.find((x) => !known(x.id) && !lately(x.id));
    if (l) fresh.push({ c, id: l.id });
  }
  // The answer to what your opponents play most is the first new line.
  const met = ((train && train.lines) || []).map(({ course, id, games, score }) => ({ c: openings.find((c) => c.id === course), id, met: { games, score } })).find((x) => x.c && !known(x.id) && !lately(x.id));
  if (met) fresh.splice(0, fresh.length, met);
  const ahead = !met && onRoad.find((c) => !started.includes(c));
  if (ahead) {
    const l = ahead.lines.find((x) => !lately(x.id));
    if (l) fresh.push({ c: ahead, id: l.id });
  } else if (started.length < 2 && !met) {
    for (const c of openings) {
      if (started.includes(c) || c.group !== "repertoire") continue;
      const l = c.lines.find((x) => !lately(x.id));
      if (l) fresh.push({ c, id: l.id });
    }
  }
  // Someone brand new begins with the first line of the first course.
  const first = !started.length && !met && !ahead && !Object.keys(recent).length && openings.find((c) => c.id === "e4-starter");
  if (first) return { course: first.id, line: first.lines[0].id };
  let choice = due.length ? pick(due.slice(0, 3)) : null;
  if (!choice) {
    const kinds = [learned, fresh].filter((k) => k.length);
    choice = kinds.length ? pick(pick(kinds)) : null;
  }
  if (!choice) {
    // Everything was shown lately: any line at all.
    const all = openings.flatMap((c) => c.lines.map((l) => ({ c, id: l.id })));
    choice = all.length ? pick(all) : null;
  }
  if (!choice) return null;
  return { course: choice.c.id, line: choice.id, met: choice.met || null };
}
/** Today's opening, picked once so that the page can show it before you start: { course, line, met ({ games, score } of yours against it, when it answers what your opponents play) }, or null without a connection. */
export async function todaysOpening(road, stay) {
  const kept = read().next, today = dayOf(), about = ((road && road.about) || []).join();
  const choice = kept && kept.day === today && (kept.about || "") === about ? kept : await pickOpening(road, stay);
  if (!choice) return null;
  try {
    const course = await loadCourse(choice.course), line = course.lines.find((l) => l.id === choice.line) || course.lines[0];
    if (choice !== kept) write({ ...read(), next: { day: today, course: course.id, line: line.id, met: choice.met, about } });
    return { course, line, met: choice.met || null };
  } catch (err) { return null; }
}
/** A line as a picture: an opening where it ends, a tactic (`from` its start) at your first move. */
export function linePicture({ course, line }, name) {
  const board = new Position(line.fen || FIRST), end = !line.fen;
  let shown = null;
  for (const { uci } of line.moves) {
    if (!end && board.turn() === line.me) { shown = { fen: board.fen(), last: [], arrow: uci }; break; }
    board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    if (end) shown = { fen: board.fen(), last: [uci.slice(0, 2), uci.slice(2, 4)] };
  }
  return { ...shown, side: line.me, name: name || course.title };
}

// ------------------------------------------------------------ today's section of a book
// The book you are in is read on until it is finished: the one the routine opened last, else one you began
// yourself, else the first on the shelf. Of that book it is the section you are at when you did not read it
// to its end, else the first one after it that you did not, else the first of the book.
const stored = (key) => { try { return localStorage.getItem(key); } catch (err) { return null; } };
const sectionsRead = (id) => { try { const list = JSON.parse(stored(`chess-coach.book.${id}.read`) || "[]"); return Array.isArray(list) ? list : []; } catch (err) { return []; } };
const bookKept = () => { const { book } = read(); return book && book.day === dayOf() ? book : null; };
async function pickBook() {
  let index = [];
  try { index = await loadIndex(); } catch (err) { return null; }
  const books = index.filter((c) => c.group === "book"), last = (read().book || {}).course;
  const began = (c) => sectionsRead(c.id).length > 0 || Number(stored(`chess-coach.book.${c.id}`)) > 0;
  const rank = (c) => (c.id === last ? 0 : began(c) ? 1 : 2);
  for (const entry of books.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i).map((x) => x.c)) {
    let course = null;
    try { course = await loadCourse(entry.id); } catch (err) { continue; }
    const done = new Set(sectionsRead(course.id)), n = course.chapters.length, at = clamp(Number(stored(`chess-coach.book.${course.id}`)) || 0, 0, n - 1);
    const open = [...Array(n).keys()].filter((i) => !done.has(i));
    if (!open.length) continue;
    const section = open.find((i) => i >= at) ?? open[0];
    // A chapter that is read, with its quiz still to do: the quiz is today's part of the book.
    const gate = gateTo(course, section);
    if (gate) return { course: course.id, section: gate.to, quiz: true, title: course.title, name: `${gate.name} · Quiz`, cover: entry.cover || FIRST, left: open.length };
    return { course: course.id, section, title: course.title, name: course.chapters[section].title, cover: entry.cover || FIRST, left: open.length };
  }
  return null;
}
/** Today's section of a book, picked once a day: { course, section, title, name (of the section), cover, left }, or null when every book is read (or without a connection). */
export async function todaysBook(deep) {
  const kept = bookKept();
  if (kept && !kept.quiz && !sectionsRead(kept.course).includes(kept.section)) return kept;
  const s = todays(deep);
  if (kept && s && s.did[BOOK]) return kept;           // read today: the step shows what was read
  const choice = await pickBook();
  if (choice) write({ ...read(), book: { day: dayOf(), ...choice } });
  else if (kept) { const { book, ...rest } = read(); write({ ...rest, book: { course: book.course } }); }
  return choice ? bookKept() : null;
}
/** Today's section of the book is left out, from the routine's page: kept with the day. */
export function skipBook() { const s = todays(); if (s) { s.bookSkip = true; write({ ...read(), run: { day: dayOf(), s } }); } }
export const bookPicture = (book) => ({ fen: book.cover, side: "w", last: [], name: book.title, word: book.name });

// ------------------------------------------------------------ one session
/**
 * A routine in progress. `deps` from app.js:
 *   deep                            the study session instead of the daily routine
 *   runLine(course, line, hooks)    a course line on the board (coursesview.routineLine)
 *   runPuzzle(puzzle, hooks)        one puzzle in the tactics runner
 *   runGame(elo, hooks)             a game against the coach
 *   runQuiz(options, over)          the mixed quiz; false when it cannot be made
 *   runBook(book, hooks)            optional: a section of a book in the reader (todaysBook); hooks.done() once it is read, hooks.skip(), hooks.next()
 *   over()                          nothing left to do: back to the routine's page
 *   puzzles(level, n)               the n-th puzzle, of a pack level ({ id, fen, moves, rating, themes, before })
 *   own()                           ids of your own mistakes to practise, the one that matters most first
 *   ownDay()                        today is about your habit: more of them
 *   ownPuzzle(id)                   one of them as a puzzle, or null when it is gone
 *   ownTried(id, clean)             how it went
 *   ownAsk()                        the question that belongs to your habit, or ""
 *   weak()                          ids of the courses that teach your weakest parts
 *   rating()                        your rating as far as known
 *   road()                          optional: what your Road to 2000 teaches now, { courses, chapters, lines } (road.js), or null
 *   shares()                        optional: the lines of today per stage and which stage gets a short look (adapt.js shares())
 *   again(raw)                      a puzzle that returns (what puzzles() gave as `raw`), as the boards want it
 *
 * What you miss comes back (adapt.js): a puzzle, a tactics line or one of your own mistakes the next day, then after a few
 * days, then after a week; how many of a day's puzzles are such ones goes by your pace.
 */
export function createRoutine(deps) {
  const deep = Boolean(deps.deep), order = deep ? DEEP_ORDER : ORDER;
  const s = {
    level: startLevel(deps.rating()), start: 0, results: [], puzzles: 0, challenged: 0, closing: false,
    form: 0, peak: 0, streak: 0, lastGrade: null, did: {},
  };
  s.start = s.level;
  s.peak = s.level;
  Object.assign(s, todays(deep));
  const ownLeast = deps.ownDay && deps.ownDay() ? OWN_DAY : OWN_PUZZLES;
  if (!s.own) {      // a day begun without it stays as it was
    // The ones you missed and that are back today come first; one that waits for its day stays out.
    const back = adapt.due("own").map((x) => x.id).filter((id) => deps.ownPuzzle(id));
    s.own = Object.keys(s.did).length ? [] : [...new Set([...back, ...deps.own().filter((id) => !adapt.waits(id))])].slice(0, deep ? OWN_MOST : ownLeast);
  }
  // How much of today each stage gets: kept with the day, so that it does not change half way.
  if (!s.rounds) Object.assign(s, { rounds: [1, 1, 1], light: [], lines: {}, ...((deps.shares && deps.shares()) || {}) });
  // The minutes of each step of a study session, kept with the day too, and what was used of them.
  if (deep && !s.mins) s.mins = minutesFor(s, DEEP_ORDER.filter((i) => has(s, i)));
  if (!s.spent) s.spent = {};
  adapt.pace(deps.rating());
  const passed = new Set();       // steps that could not load: not asked for again

  // The clock of a step runs while a position of it is on the board.
  let clock = null;
  const begin = (stage) => { clock = { stage, at: Date.now() }; };
  const spend = () => { if (clock) s.spent[clock.stage] = (s.spent[clock.stage] || 0) + Math.min(Date.now() - clock.at, IDLE); clock = null; };
  const left = (stage) => ((s.mins || {})[stage] || 0) * MIN - (s.spent[stage] || 0);
  // Minutes that the steps before the puzzles did not need (no mistakes of your own, a course at its end) go to the puzzles.
  const spare = () => Math.min(6 * MIN, [0, OWN, 1, 2].reduce((n, i) => n + (s.did[i] || !has(s, i) ? Math.max(0, left(i)) : 0), 0));

  const keepRun = () => write({ ...read(), [RUN(deep)]: { day: dayOf(), s } });

  // After every stage: grade, move the level, and the coach's line.
  function score(kind, r, rating, stage) {
    const g = grade(r);
    if (stage <= 2) adapt.graded(stage, g);
    s.results.push({ kind, grade: g, rating, slips: r.slips, revealed: Boolean(r.revealed) });
    logAttempt("routine", kind, g !== "fail");
    s.form += POINTS[g];
    const was = s.lastGrade;
    s.lastGrade = g;
    s.streak = g === "easy" ? s.streak + 1 : 0;
    if (g === "easy") s.peak = Math.max(s.peak, s.level);
    s.level = clamp(s.level + STEP[g], 1, LEVELS);
    if (s.streak >= 3 && s.streak % 3 === 0) return pick(SAY.roll);
    if ((was === "fail" || was === "hard") && g === "easy") return pick(SAY.back);
    return pick(SAY[g]);
  }

  // How the day went, for the coach's words and the game's strength.
  function mood() {
    const graded = s.results.filter((x) => x.kind !== "game");
    if (!graded.length) return "mixed";
    const fails = graded.filter((x) => x.grade === "fail").length;
    const clean = graded.filter((x) => x.grade === "easy" || x.grade === "ok").length;
    // Above expectations: nothing went wrong and you climbed well past where you started.
    if (!fails && clean === graded.length && s.peak >= s.start + 3) return "boss";
    if (s.form >= graded.length) return "good";
    if (fails >= 2 && s.form < 0) return "low";
    return "mixed";
  }

  // The game's strength from today's results: what you solved, up or down by how it went.
  function gameElo() {
    const shift = { easy: 150, ok: 0, hard: -100, fail: -250 };
    const rated = s.results.filter((x) => x.rating);
    const perf = rated.length ? rated.reduce((n, x) => n + x.rating + shift[x.grade], 0) / rated.length : levelRating(s.level);
    // Puzzle ratings run above playing strength.
    return clamp(Math.round((perf - 150) / 50) * 50, 600, 2200);
  }

  // ---- picking what comes next
  // A tactics line near the level, one you have not had lately.
  async function tacticsLine(kind) {
    let index = [];
    try { index = await loadIndex(); } catch (err) { return null; }
    const ids = index.filter((c) => c.group === "tactics" && (c.kind || "").startsWith(kind)).map((c) => c.id);
    if (!ids.length) return null;
    const courses = await Promise.all(ids.map((id) => loadCourse(id)));
    const recent = read().seen || {}, now = Date.now();
    const target = levelRating(s.level);
    const all = courses.flatMap((course) => course.lines.map((line) => ({ course, line })));
    // A line you missed and that is back today comes before anything new.
    const back = adapt.due("line").map((d) => all.find((x) => x.line.id === d.id)).find((x) => x && !(s.had || []).includes(x.line.id));
    if (back) return back;
    const fresh = all.filter((x) => !(recent[x.line.id] > now - 14 * 864e5) && !adapt.waits(x.line.id));
    // What your road teaches up to your stage counts as nearer (by about 200 points), and so do
    // the courses for your weakest parts.
    const train = (deps.road && deps.road()) || null;
    const taught = new Set(((train && train.chapters) || []).map(([course, chapter]) => `${course}|${chapter}`));
    const weak = new Set(deps.weak ? deps.weak() : []);
    const onRoad = (x) => weak.has(x.course.id) || taught.has(`${x.course.id}|${(x.course.chapters[x.line.chapter] || {}).title}`);
    const pool = (fresh.length ? fresh : all).map((x) => ({ ...x, off: Math.abs((x.line.rating || 1200) - target) - (onRoad(x) ? 200 : 0) }));
    pool.sort((a, b) => a.off - b.off);
    const near = pool.filter((x) => x.off <= pool[0].off + 120).slice(0, 4);
    return pick(near);
  }

  // ---- the stages
  function strip(stage) {
    const steps = order.filter((i) => has(s, i));
    return { stage: steps.indexOf(stage), stages: steps.map((i) => STAGES[i]), ticks: steps.map((i) => Boolean(s.did[i])) };
  }
  const hooksFor = (stage, theme, opening = false) => ({
    ...strip(stage), label: "",
    hint: () => ideaFor(theme, opening),
    ring: RING_LINE,
    patient: opening ? 14000 : 60000,       // first nudge after this long on one move
    ringAfter: opening ? 32000 : 100000,    // then a ring on the piece to move
    slowAfter: opening ? 12000 : 30000,     // a move this slow is not "easy"
    // In a fine run, the coach holds back: no nudges while you're flying.
    quiet: () => s.streak >= 3,
  });

  // A step is done: its picture is kept, and with the last one the day is done.
  function finished(stage, picture) {
    s.did[stage] = picture;
    keepRun();
    if (stage !== GAME && complete(s)) dayDone();
  }
  const open = () => order.find((i) => i !== GAME && has(s, i) && !s.did[i] && !passed.has(i) && !(i === BOOK && (s.bookSkip || !deps.runBook))) ?? -1;

  // The step to do: the first that is open, or the one that was asked for.
  async function next(asked) {
    const stage = typeof asked === "number" ? asked : open();
    if (stage < 0) { if (!(deep ? complete(s) : doneToday()) && Object.keys(s.did).length >= 3) dayDone(); return deps.over(); }
    if (stage === GAME) return game();
    if (stage === PUZZLES) {
      if (s.did[stage] || !s.puzzles) { Object.assign(s, { puzzles: 0, solved: 0, challenged: 0, closing: false, closingTries: 0 }); s.spent[stage] = 0; }
      return nextPuzzle();
    }
    if (stage === QUIZ) return quiz();
    if (stage === BOOK) return book();
    if (stage === OWN) { if (s.did[stage]) { Object.assign(s, { ownAt: 0, ownRight: 0 }); s.spent[stage] = 0; } return nextOwn(); }
    // A stage that is behind gets more than one line, in a study session line after line until its minutes are used; one you open again gets one.
    const opening = stage === 0, round = s.did[stage] ? 0 : (s.lines[stage] || 0) + 1;
    const found = opening ? await todaysOpening(deps.road && deps.road(), deep && round > 1 ? s.course : null) : await tacticsLine(STAGES[stage]);
    if (!found) { if (round > 1 && s.lineLast) { finished(stage, s.lineLast); return next(); } passed.add(stage); return next(); }
    const { course, line } = found, chapter = course.chapters[line.chapter].title;
    remember(line.id);
    s.had = [...(s.had || []), line.id].slice(-12);
    // In the game at the end you play this line yourself; the coach answers with its moves.
    if (opening) {
      s.course = course.id;
      s.opening = line.fen ? null : { moves: line.moves.map((m) => m.uci), me: line.me };
    }
    // An opening you are doing well in gets a short look: once from memory, without the lesson around it.
    let more = false;
    begin(stage);
    return deps.runLine(course, line, { ...hooksFor(stage, opening ? "" : chapter, opening), teach: opening && !s.light[0],
      done: (r) => {
        const words = score(STAGES[stage].toLowerCase(), r, opening ? 0 : line.rating, stage);
        if (opening) { const { next: used, ...rest } = read(); write(rest); }
        else adapt.tried(line.id, "line", grade(r));
        spend();
        more = round > 0 && (deep ? round < MOST_LINES && left(stage) > MIN : round < (s.rounds[stage] || 1));
        s.lineLast = { ...linePicture(found, opening ? "" : chapter), ...(deep && round > 1 ? { word: `${round} lines` } : {}) };
        if (more) { s.lines[stage] = round; keepRun(); } else finished(stage, s.lineLast);
        return words;
      },
      next: () => (more ? next(stage) : next()) });
  }

  // Your own mistakes: the ones of the habit that costs you most, on the board where they happened.
  async function nextOwn() {
    keepRun();
    const n = s.ownAt || 0, id = deep && n >= ownLeast && left(OWN) <= 0 ? null : s.own[n];
    if (!id) {
      if (s.ownLast) finished(OWN, { ...s.ownLast, word: `${s.ownRight || 0} of ${n}` });
      else passed.add(OWN);
      return next();
    }
    const puzzle = deps.ownPuzzle(id);
    if (!puzzle) { s.own.splice(n, 1); return nextOwn(); }
    const hooks = hooksFor(OWN, "");
    begin(OWN);
    return deps.runPuzzle(puzzle, { ...hooks, label: `Your game${puzzle.against ? ` against ${puzzle.against}` : ""}`, first: n === 0, n, hint: () => deps.ownAsk() || hooks.hint(),
      done: (r) => {
        const clean = !r.slips && !r.revealed;
        spend();
        s.ownAt = n + 1;
        if (clean) s.ownRight = (s.ownRight || 0) + 1;
        s.ownLast = { fen: puzzle.fen, side: puzzle.me, last: [], arrow: puzzle.solution[0] };
        deps.ownTried(id, clean);
        adapt.tried(id, "own", grade(r));
        return score("own", r);
      },
      next: nextOwn });
  }

  // Puzzles climb until you are clearly challenged (two stages that were not easy in this part, or the most there
  // are), in a study session until their minutes are used; then one easy puzzle to close.
  async function nextPuzzle() {
    keepRun();
    const enough = deep ? s.puzzles >= DEEP_MAX || (s.puzzles >= DEEP_MIN && left(PUZZLES) + spare() <= 0) : s.puzzles >= MAX_PUZZLES || (s.puzzles >= MIN_PUZZLES && s.challenged >= 2);
    if (enough && !s.closing) {
      s.closing = true;
      s.level = clamp(Math.min(s.level, s.peak) - 3, 1, LEVELS);
    } else if (s.closing && (s.closingTries >= 2 || s.results[s.results.length - 1].grade !== "fail")) {
      return puzzlesDone();
    }
    if (s.closing) s.closingTries = (s.closingTries || 0) + 1;
    let puzzle = null;
    // A puzzle you missed and that is back today comes in between the new ones, never first and never as the easy one at the end.
    const back = !s.closing && s.puzzles > 0 && deps.again && (s.returned || 0) < adapt.returning(deps.rating()) ? adapt.due("puzzle").find((x) => x.p && !(s.had || []).includes(x.id)) : null;
    if (back) { try { puzzle = deps.again(back.p); } catch (err) { puzzle = null; } }
    const again = Boolean(puzzle);
    if (again) s.returned = (s.returned || 0) + 1;
    else { try { puzzle = await deps.puzzles(s.level, s.closing ? -1 : s.puzzles); } catch (err) { puzzle = null; } }
    if (!puzzle) return puzzlesDone();
    remember(puzzle.id);
    s.had = [...(s.had || []), puzzle.id].slice(-12);
    const n = s.puzzles;
    s.puzzles += 1;
    const theme = (puzzle.themes || []).join(" ");
    begin(PUZZLES);
    return deps.runPuzzle(puzzle, { ...hooksFor(PUZZLES, theme), label: `Puzzle ${n + 1}`, first: n === 0, n,
      done: (r) => {
        // A puzzle that came back says nothing about the level of the new ones.
        spend();
        const level = s.level, line = score("puzzle", r, puzzle.rating);
        if (again) s.level = level;
        if (again || (puzzle.raw && !(s.closing && grade(r) === "easy"))) adapt.tried(puzzle.id, "puzzle", grade(r), puzzle.raw || back.p);
        if (!r.slips && !r.revealed) s.solved = (s.solved || 0) + 1;
        s.last = { fen: puzzle.fen, side: puzzle.me, last: [], arrow: puzzle.solution[0] };
        if (!s.closing && !again && grade(r) !== "easy") s.challenged += 1;
        return line;
      },
      next: nextPuzzle });
  }

  // Without a single puzzle (no connection) the step stays open for later.
  function puzzlesDone() {
    if (s.puzzles && s.last) finished(PUZZLES, { ...s.last, word: `${s.solved || 0} of ${s.puzzles}` });
    else passed.add(PUZZLES);
    return next();
  }

  // The quiz: a bit of everything, at your level. `more`: other steps are still open.
  async function quiz() {
    const asked = await deps.runQuiz({ ...hooksFor(QUIZ, ""), level: s.level, course: s.course, ...(deep ? { size: QUIZ_SIZE } : {}) }, ({ right, total }) => {
      finished(QUIZ, { word: `${right} of ${total}` });
      const kind = right === total ? "all" : right >= total * 0.6 ? "good" : "low", more = open() >= 0;
      return { say: more && kind === "good" ? "Good set." : pick(AFTER_QUIZ[kind]), more };
    });
    if (!asked) { passed.add(QUIZ); next(); }
  }

  // The book: one section, read or listened to. Skipped, it is not asked for again today.
  async function book() {
    const found = deps.runBook ? await todaysBook(deep) : null;
    if (!found) { passed.add(BOOK); return next(); }
    return deps.runBook(found, { ...strip(BOOK),
      done: () => { if (!s.did[BOOK]) logAttempt("routine", "book", true); delete s.bookSkip; finished(BOOK, bookPicture(found)); },
      skip: () => { s.bookSkip = true; keepRun(); return next(); },
      next: () => next() });
  }

  function dayDone() {
    const had = read();
    write({ ...had, days: [...new Set([...(had.days || []), dayOf()])].slice(-28), ...(deep ? {} : { day: dayOf() }), level: clamp(Math.round((s.level + s.peak) / 2), 1, LEVELS), last: { mood: mood(), elo: gameElo(), at: Date.now() } });
    practised("");
  }

  function game() {
    const m = mood();
    deps.runGame(gameElo(), { ...hooksFor(GAME, ""), start: s.opening || null, say: pick(BEFORE_GAME[m]),
      over: (score, fen, side) => {
        const result = score === 1 ? "win" : score === 0.5 ? "draw" : "loss";
        finished(GAME, { fen, side, last: [], word: { win: "Won", draw: "Draw", loss: "Lost" }[result] });
        return AFTER_GAME[result][m];
      } });
  }

  return { state: s, next, game, mood, gameElo };
}
