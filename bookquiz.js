// The quiz at the end of a chapter of a book (Sebastian, 2026-12-30: "at the end of each chapter make a
// small quiz that covers all the material before you can move on to the next chapter. Add this to the
// daily routine"). Six questions from every part of the chapter: what the idea is (multiple choice) and
// moves to find on the board. They come from the questions and puzzles the book's file has for the
// chapter, also the ones the reading does not show. The page that asks them is the daily quiz's (dailyquiz.js).
//
// A chapter is a run of sections (`part:` in the book's file), or one section in a book without them.
// The next chapter opens when the quiz of the one before it is done. What was open before the quizzes
// came stays open.

import * as core from "./core.js?v=20261233n";

export const SIZE = 6, LEAST = 3;        // questions in a quiz; a chapter with fewer to ask has no quiz
const key = (id) => `chess-coach.book.${id}.quiz`;      // { open: chapter, done: { chapter: { r, n, t } } }
const ends = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);
function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** The chapters of a book: [{ k, from, to (sections), no, title, name ("Chapter 3") }]. */
export function chaptersOf(course) {
  const list = [], unit = course.unit || "Chapter";
  course.chapters.forEach((ch, i) => {
    if (ch.part) list.push({ from: i, to: i, no: ch.part.no, title: ch.part.title, of: ch.part.of, part: true });
    else if (list.length && list[list.length - 1].part) list[list.length - 1].to = i;
    else list.push({ from: i, to: i, no: String(i + 1), title: ch.title, solo: true });
  });
  list.forEach((x, k) => { x.k = k; x.name = x.solo ? `${unit} ${x.no}` : x.no ? `Chapter ${x.no}` : x.of; });
  return list;
}
export const chapterAt = (course, section) => chaptersOf(course).find((x) => section >= x.from && section <= x.to);

// What can be asked about sections `from` to `to`: { i (section), line, z, ask (multiple choice) }.
function pool(course, from, to) {
  const all = [];
  for (let i = from; i <= to; i++) for (const line of course.chapters[i].lines) for (const z of line.puzzles || []) {
    const mine = core.fensAlong(line.start, line.moves.slice(0, z.at).map((m) => m.uci))[z.at].split(" ")[1] === line.me;
    if (z.k === "play" && mine) all.push({ i, line, z, ask: false });
    else if (z.k !== "play" && z.o && z.o.length >= 2) all.push({ i, line, z, ask: true, fresh: !z.k });
  }
  return all;
}
export const hasQuiz = (course, ch) => pool(course, ch.from, ch.to).length >= LEAST;

// Six of them: from as many sections as there are, questions and moves in turn, an unseen one before a seen one.
function chosen(all, size) {
  const left = shuffled(all), out = [], per = new Map(), lines = new Set();
  let asks = 0;
  while (out.length < size && left.length) {
    const cost = (x) => (per.get(x.i) || 0) * 100 + (lines.has(x.line.id) ? 20 : 0) + ((x.ask ? asks : out.length - asks) > out.length / 2 ? 10 : 0) + (x.ask && !x.fresh ? 1 : 0);
    let best = 0;
    left.forEach((x, k) => { if (cost(x) < cost(left[best])) best = k; });
    const [x] = left.splice(best, 1);
    out.push(x);
    per.set(x.i, (per.get(x.i) || 0) + 1);
    lines.add(x.line.id);
    if (x.ask) asks += 1;
  }
  return out.sort((a, b) => a.i - b.i);
}

const numbered = (fen, m) => `${Number(fen.split(" ")[5]) || 1}${fen.split(" ")[1] === "b" ? "..." : "."}${m.san}`;

/** One of them as a question of the daily quiz's page. */
export function question(course, { line, z, ask }, title) {
  const fens = core.fensAlong(line.start, line.moves.map((m) => m.uci)), end = z.at + z.n, move = line.moves[z.at];
  const film = [];
  for (let j = z.at + 1; j <= end; j++) film.push({ fen: fens[j], last: ends(line.moves[j - 1].uci) });
  let last = end - 1;
  while (last > z.at && fens[last].split(" ")[1] !== line.me) last -= 1;
  const note = (ask ? move.note : line.moves[last].note) || "";
  const q = { kind: "book", id: `${course.id}/${line.id}.${z.at}`, course: course.id, title, fen: fens[z.at], side: line.me, last: z.at ? ends(line.moves[z.at - 1].uci) : null,
    say: z.q, then: { film }, yes: note };
  if (ask) return { ...q, options: z.o.map((o) => ({ t: o.t, ...(o.s ? { s: o.s } : {}) })), right: 0, no: note };
  return { ...q, play: move.uci, also: move.also || [], no: [`${numbered(fens[z.at], move)} was the move.`, note].filter(Boolean).join(" ") };
}

/** The quiz of a chapter. */
export function chapterQuiz(course, ch) {
  // Over the board: the section a question is about, or in a chapter of one section what is asked for.
  return chosen(pool(course, ch.from, ch.to), SIZE).map((x) => question(course, x, ch.to > ch.from ? course.chapters[x.i].title : x.ask ? "Question" : "Your move"));
}

/** One question about what was read (the daily quiz): from the sections in `read`, not one of `seen`. */
export function readQuestion(course, read, seen = {}) {
  const all = read.flatMap((i) => (course.chapters[i] ? pool(course, i, i) : [])).filter((x) => !seen[`${course.id}/${x.line.id}.${x.z.at}`]);
  if (!all.length) return null;
  const [x] = chosen(all, 1);
  return question(course, x, course.title.replace(/^\S+'s /, ""));
}

// ------------------------------------------------------------ which chapters are open
function read(course) {
  try { const v = JSON.parse(localStorage.getItem(key(course.id)) || "null"); if (v && typeof v === "object") return { open: Number(v.open) || 0, done: v.done || {} }; } catch (err) { /* none */ }
  return null;
}
function state(course) {
  const kept = read(course);
  if (kept) return kept;
  // The first time: the chapter you are in, and the last one you read a section of, stay open.
  let far = 0;
  try {
    const list = JSON.parse(localStorage.getItem(`chess-coach.book.${course.id}.read`) || "[]");
    far = Math.max(Number(localStorage.getItem(`chess-coach.book.${course.id}`)) || 0, ...(Array.isArray(list) ? list.map((n) => n + 1) : []));
  } catch (err) { far = 0; }
  const at = chapterAt(course, Math.min(far, course.chapters.length - 1)), fresh = { open: at ? at.k : 0, done: {} };
  try { localStorage.setItem(key(course.id), JSON.stringify(fresh)); } catch (err) { /* private mode */ }
  return fresh;
}
/** How the quiz of chapter k went, { r, n, t }, or null. */
export const quizDone = (course, k) => state(course).done[k] || null;
export function quizPassed(course, k, r, n) {
  const s = state(course), was = s.done[k];
  s.done[k] = { r: was ? Math.max(was.r, r) : r, n, t: Date.now() };
  try { localStorage.setItem(key(course.id), JSON.stringify(s)); } catch (err) { /* private mode */ }
}
/** The chapter whose quiz stands between you and `section`: the first one before it that is not done. Null when the way is free. */
export function gateTo(course, section) {
  const list = chaptersOf(course), want = chapterAt(course, section), s = state(course);
  if (!want) return null;
  for (let k = s.open; k < want.k; k++) if (!s.done[k] && hasQuiz(course, list[k])) return list[k];
  return null;
}
