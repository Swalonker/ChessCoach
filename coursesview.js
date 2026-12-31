// The courses and the books: your repertoire, one course's chapters, and the board
// where you learn a line or review it from memory. The data and the review
// schedule are in courses.js.
//
// app.js hands in what these pages need (courseDeps there).

import { OPENINGS } from "./openingsdata.js?v=20261234b";
import * as core from "./core.js?v=20261234b";
import * as account from "./account.js?v=20261234b";
import * as aiCoach from "./coachaccess.js?v=20261234b";
import { BOOKS } from "./authors.js?v=20261234b";
import { faceImg } from "./coaches.js?v=20261234b";
import { PIECES, boardRow, miniArrow, stillBoard } from "./pieces.js?v=20261234b";
import { boardSay as onBoard } from "./boardsay.js?v=20261234b";
import { logAttempt } from "./traininglog.js?v=20261234b";
import { routineStrip } from "./routine.js?v=20261234b";
import { asides, follow } from "./bookfollow.js?v=20261234b";
import { bar, wireBar, kindAt } from "./learnpath.js?v=20261234b";
import * as bookEdits from "./bookedits.js?v=20261234b";
import { LEAST, chaptersOf, chapterQuiz, hasQuiz, quizDone, quizPassed, gateTo } from "./bookquiz.js?v=20261234b";
import { loadIndex, loadCourse, status, known, learned, reviewed, inWords, shortWait, streak, practised, loadBook, used, loadQuiz, loadUnseen, answered, quizRight, quizPick, replyTree, nextFork, treeMove, treeName, START } from "./courses.js?v=20261234b";

const V = "20261234b";
const NEW_PER_SESSION = 3;        // new lines in one Learn session
const REVIEW_PER_SESSION = 10;    // due lines in one Review session
const TRIES = 2;                  // wrong moves before the move is shown
const QUIZ_SIZE = 8;              // questions in one Quiz session
const CHECK_NEW = 2;              // questions after a line you just learned (one after a review)

let app = null;                   // { view, loading, setNav, newTag, Board, setNote, toast, track, autoPlay, MINE, THEIRS, stillBoard }
const newTag = (id) => app.newTag(id);
let run = null;                   // the session on the board

// Whose portrait speaks in the coach's place: a book course is taught by its author.
function teacherImg() {
  const t = run && run.course && BOOKS[run.course.teacher];
  return t ? `<img class="coach-card" src="${t.face}?v=${V}" alt="${t.name}">` : faceImg();
}
const quizzes = {};               // the questions of the courses that were opened: {course id: [question...]}
const quizReady = (id) => loadQuiz(id).then((list) => { quizzes[id] = list; return list; }).catch(() => []);

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const squares = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);
const sideName = (c) => (c === "w" ? "White" : "Black");
// The positions of a line are worked out once: a page asks for the same ones again and again.
const walked = new WeakMap();
function fenAt(line, at) {
  let w = walked.get(line);
  if (!w || w.start !== line.start || w.moves !== line.moves || w.fens.length !== line.moves.length + 1) {
    w = { start: line.start, moves: line.moves, fens: core.fensAlong(line.start, line.moves.map((m) => m.uci)) };
    walked.set(line, w);
  }
  return w.fens[Math.max(0, Math.min(at, line.moves.length))];
}
const keyAt = (line, at) => line.start + "|" + line.moves.slice(0, at).map((m) => m.uci).join(" ");
const mineAt = (line, at) => fenAt(line, at).split(" ")[1] === line.me;

function written(line, upTo, html = false) {
  const black = line.start.split(" ")[1] === "b";
  let no = Number(line.start.split(" ")[5]) || 1;
  const out = [], turns = html ? line.branches || [] : [];
  line.moves.slice(0, upTo).forEach((m, i) => {
    const white = (i % 2 === 0) !== black;
    const san = m.san + (m.mark || "");
    let move = white ? `${no}. ${san}` : i === 0 ? `${no}... ${san}` : san;
    if (!white) no += 1;
    if (html) move = turns.some((b) => b.at === i) ? `<b class="branch-move">${esc(move)}</b>` : esc(move);
    out.push(move);
  });
  return out.join(" ");
}
// The moves so far under the board, with the moves that start a variation marked.
function soFar(line, upTo) {
  const el = document.getElementById("so-far");
  if (el) el.innerHTML = written(line, upTo, true);
}

// ---- What the board shows with a move.
const IDEA = "#4a8fd6", THREAT = "#d1524b", SPOT = "#e0b93a", BRANCH = "#e8913a", TURN = "#e23b32";

// The drawings for move `at` of the line (built from its note): your ideas in
// blue, the other side's in red, stopped ideas dashed, squares that matter ringed.
function drawn(line, at) {
  const m = line.moves[at];
  return m ? marksOf(m.draw, line.me) : [];
}

// The lines a line is compared with, its opening's main line first. A course can hold several
// openings (openingsdata.js): each has its own main line, and the moves that lead to it (`from`)
// are no variation.
function family(course, line) {
  const starts = (l, ucis) => l.moves.map((m) => m.uci).join(" ").startsWith(ucis);
  const own = OPENINGS.filter((o) => o.course === course.id && starts(line, o.key)).sort((a, b) => b.key.length - a.key.length)[0];
  const list = course.lines.filter((l) => l.start === line.start && (!own || starts(l, own.key)));
  const main = own && own.main ? list.find((l) => l.moves.map((m) => m.san).join(" ").startsWith(own.main)) : null;
  return { list: main ? [main, ...list.filter((l) => l !== main)] : list, from: own && own.key ? own.key.split(" ").length : 0 };
}

// Where a line is a variation: every move at which it leaves the first line of its opening that
// came this far. The first of these leaves the main line, the next ones that variation.
function branchesOf(course, line) {
  if (line.branches) return line.branches;
  const { list, from } = family(course, line), out = [];
  let same = list;                 // the lines with the same moves up to here
  line.moves.forEach((m, i) => {
    const first = same.find((l) => l.moves.length > i);
    if (i >= from && first && first.moves[i].uci !== m.uci) out.push({ at: i, label: moveNo(first, i) });
    same = same.filter((l) => l.moves.length > i && l.moves[i].uci === m.uci);
  });
  // The main line leaves nothing, so its own move gets the circle: the one no other line has
  // (Sebastian, 2026-12-25: "you have to highlight it so that like, oh, it's this line").
  if (!out.length) {
    const shared = (l) => { let n = 0; while (n < line.moves.length && n < l.moves.length && l.moves[n].uci === line.moves[n].uci) n += 1; return n; };
    // The lines that punish a mistake of theirs hang on another line: they set nothing apart.
    const at = Math.max(0, ...list.filter((l) => l !== line && !l.moves.some((m) => m.mark)).map(shared));
    if (at > from && at < line.moves.length) out.push({ at, label: "" });
  }
  line.branches = out;
  return out;
}
const branchAt = (line, at) => (line.branches || []).find((b) => b.at === at);

// A small red circle on the square of the move that starts a variation, while that move is the
// last one on the board (Sebastian, 2026-12-25: "just a red circle around. Like okay, you have to
// pay attention"). No other circle in a lesson is red. `k` = moves on the board.
const turnRing = (uci) => ({ square: uci.slice(2, 4), color: TURN });
const branchMarks = (line, k) => (k > 0 && branchAt(line, k - 1) ? [turnRing(line.moves[k - 1].uci)] : []);
// Drawings with that circle, which takes the place of another one on its square.
const withRing = (marks, ring) => (ring.length ? [...marks.filter((m) => m.square !== ring[0].square), ...ring] : marks);

// The other side's last move as an orange arrow, so you see which piece went where
// (Sebastian, 2026-12-21). `k` = moves on the board.
const theirArrow = (line, k) => (k > 0 && !mineAt(line, k - 1) ? [{ uci: line.moves[k - 1].uci, color: BRANCH, opacity: 0.85 }] : []);

// A page of the lesson with its note: that arrow and what the coach names, two marks at most
// (Sebastian, 2026-12-24: "I think there's too many arrows now"), and the circle of a variation.
const pageMarks = (line, k) => withRing([...theirArrow(line, k), ...drawn(line, k - 1)], branchMarks(line, k));

// "instead of 6.Be2" on the move that starts a variation, "against 6.Be3" on your answer.
function branchTag(line, at) {
  const here = branchAt(line, at);
  if (here) return here.label ? `instead of ${here.label}` : "";
  const before = branchAt(line, at - 1);
  return before && before.label && mineAt(line, at) ? `against ${moveNo(line, at - 1)}` : "";
}

function stop() {
  if (run && run.current) clearTimeout(run.current.nudge);
  run = null;
}

// ------------------------------------------------------------ the lists of courses
/* The opening courses are listed on the Openings page (openpath.js), the tactics courses on Middlegame (tacticspath.js),
   the endgame courses on Endgames. deps: { view, setNav, Board, setNote, toast, track, autoPlay, MINE, THEIRS, stillBoard } */

// ---- A drop-down that remembers whether it was open.
const FOLDS_KEY = "chess-coach.course-folds";
function folds() { try { return JSON.parse(localStorage.getItem(FOLDS_KEY)) || {}; } catch (err) { return {}; } }
function fold(id, title, count, body, open = false) {
  const saved = folds()[id];
  return `<details class="fold" data-fold="${id}"${(saved === undefined ? open : saved) ? " open" : ""}>
    <summary><span class="fold-name">${title}</span>${count ? `<span class="fold-count">${count}</span>` : ""}<span class="fold-caret" aria-hidden="true">▾</span></summary>
    ${body}</details>`;
}
// ---- For your style: per colour (and per first move for Black) the repertoire
// course nearest to how you play, by the Profile's three meters.
function forYourStyle(all) {
  const me = app.style ? app.style() : null;
  if (!me) return "";
  const groups = [["w", null, "For White"], ["b", "e4", "Against 1.e4"], ["b", "d4", "Against 1.d4"]];
  const far = (c) => c.style.at.reduce((d, v, i) => d + (v - me.at[i]) ** 2, 0)
    + (me.key === "allrounder" || c.style.fits.includes(me.key) ? 0 : 400);
  const picks = groups.map(([s, against, label]) => {
    const list = all.filter((c) => c.style && c.side === s && (!against || c.against === against));
    return list.length ? { c: list.reduce((a, b) => (far(b) < far(a) ? b : a)), label } : null;
  }).filter(Boolean);
  if (!picks.length) return "";
  return `<div class="card my-rep for-style">
    <p class="eyebrow">${esc(me.name)} · like ${esc(me.gm)}</p>
    ${picks.map(({ c, label }) => {
      const s = status(c);
      return `<button class="rep-row" data-open="${c.id}">
      ${c.cover ? `<span class="rep-cover">${app.stillBoard(c.cover, c.side)}</span>` : ""}
      <span class="rep-what"><b>${esc(c.title)}</b>
        <span class="rep-num">${label}${s.learned ? ` · ${s.learned}/${s.total} lines` : ""}</span>
        ${c.feel ? `<span class="rep-num">${esc(c.feel)}</span>` : ""}
      </span>
      <span class="course-go" aria-hidden="true">›</span>
    </button>`;
    }).join("")}</div>`;
}

/**
 * Your repertoire, for the Openings page: { streak (html), rows ([html]: per opening the lines you learned and how
 * often you played it, the most used first), style (html: the courses that fit how you play) }. A row and a course of
 * your style are buttons with data-open="<course id>".
 */
export async function yourRepertoire(deps) {
  app = deps;
  const all = (await loadIndex()).filter((c) => !c.endgames && c.group !== "tactics" && c.group !== "book");
  const games = app.games ? app.games() : [];
  let lines = {};
  if (games.length) { try { lines = await loadBook(); } catch (err) { lines = {}; } }
  const found = all.map((c) => ({ c, s: status(c), u: lines[c.id] ? used(lines[c.id], c.side, games) : { games: 0 } }))
    .filter((r) => r.s.learned || r.u.games)
    .sort((x, y) => (y.u.games + y.s.learned) - (x.u.games + x.s.learned));
  const most = Math.max(1, ...found.map((r) => r.u.games));
  const parts = (list) => list.map((t) => `<span>${t}</span>`).join(" · ");
  const rows = found.map((r) => {
    const practice = [`${r.s.learned}/${r.s.total} lines`, ...(r.s.due.length ? [`<em class="rep-due">Review ${r.s.due.length}</em>`] : [])];
    const play = r.u.games ? [plural(r.u.games, "game"), `${r.u.score}% score`, `book to move ${r.u.move}`] : ["Not in your games yet"];
    return `<button class="rep-row" data-open="${r.c.id}">
      ${r.c.cover ? `<span class="rep-cover">${app.stillBoard(r.c.cover, r.c.side)}</span>` : ""}
      <span class="rep-what"><b>${esc(r.c.title)}</b>
        <span class="rep-bar learned"><i style="width:${Math.round((100 * r.s.learned) / r.s.total)}%"></i></span><span class="rep-num">${parts(practice)}</span>
        <span class="rep-bar played"><i style="width:${Math.round((100 * r.u.games) / most)}%"></i></span><span class="rep-num">${parts(play)}</span></span>
      <span class="course-go" aria-hidden="true">›</span>
    </button>`;
  });
  return { streak: rows.length ? streakCard() : "", rows, style: forYourStyle(all) };
}

// ---- The daily streak: a flame, the days in a row, and the last seven days.
const FLAME = `<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.6 3.2-1.2 5.1-2.8 6.9C7.6 10.7 6 12.5 6 15.2 6 18.9 8.7 22 12 22s6-3.1 6-6.8c0-2.4-1.1-4.3-2.4-5.6.1 1.5-.4 2.7-1.4 3.4.2-3.9-1-8.5-2.2-11z"/></svg>`;
function streakCard(s = streak()) {
  return `<div class="card course-streak${s.today ? " lit" : ""}">
    <div class="streak-count">${FLAME}<span><b>${s.count}</b> ${s.count === 1 ? "day" : "days"}</span></div>
    <ol class="streak-week">${s.week.map((d) => `<li class="${d.done ? "done" : ""}${d.today ? " today" : ""}${d.future ? " future" : ""}"><i></i><span>${d.letter}</span></li>`).join("")}</ol>
    ${s.best > s.count ? `<span class="streak-best">Best ${s.best}</span>` : ""}
  </div>`;
}

function card(course) {
  const s = status(course), book = course.group === "book";      // a book is read, not learned and reviewed like a course
  const pct = Math.round((100 * s.learned) / s.total);
  return `<div class="card course-card">
    <button class="course-top" data-open="${course.id}">
      ${BOOKS[course.teacher] ? `<span class="course-cover course-author"><img src="${BOOKS[course.teacher].face}?v=${V}" alt="${BOOKS[course.teacher].name}"></span>`
        : course.cover ? `<span class="course-cover">${app.stillBoard(course.cover, course.side)}</span>` : ""}
      <span class="course-name"><span class="eyebrow">${book ? kindOf(course) : `${kindOf(course)} · ${plural(s.total, "line")}`}</span>
        <h2>${esc(course.title)}${newTag(`course-${course.id}`)}</h2></span>
      <span class="course-go" aria-hidden="true">›</span>
    </button>
    ${book ? `<button class="btn" data-open="${course.id}">Read</button>` : `<div class="progress"><div class="track"><i style="width:${pct}%"></i></div>
      <span class="label">${s.learned} of ${s.total} learned${!s.due.length && s.next < Infinity ? ` · review in ${shortWait(s.next - Date.now())}` : ""}</span></div>
    ${buttons(course, s)}`}
  </div>`;
}

const kindOf = (course) => course.kind || ((course.chapters ? course.chapters.every((c) => c.lines.every((l) => l.fen)) : course.endgames) ? "Endgames" : `For ${sideName(course.side)}`);

function buttons(course, s) {
  const review = s.due.length ? `<button class="btn" data-review="${course.id}">Review ${s.due.length}</button>` : "";
  const learn = s.fresh.length ? `<button class="btn${review ? " secondary" : ""}" data-learn="${course.id}">${s.learned ? "Learn more" : "Start learning"}</button>` : "";
  if (review && learn) return `<div class="pair">${review}${learn}</div>`;
  return review || learn || `<button class="btn secondary" data-drill="${course.id}">Practise anyway</button>`;
}

function wire(courses, root = app.view) {
  const find = (id) => { const c = courses.find((x) => x.id === id); return c.home ? c : loadCourse(c.id); };       // the whole course, for the board (or the part on another page)
  for (const b of root.querySelectorAll("[data-open]")) b.onclick = () => { window.scrollTo(0, 0); showCourse(app, b.dataset.open); };
  for (const b of root.querySelectorAll("[data-learn]")) b.onclick = async () => { const c = await find(b.dataset.learn); startLearn(c, status(c).fresh.slice(0, NEW_PER_SESSION)); };
  for (const b of app.view.querySelectorAll("[data-review]")) b.onclick = async () => { const c = await find(b.dataset.review); startReview(c, status(c).due.slice(0, REVIEW_PER_SESSION)); };
  for (const b of app.view.querySelectorAll("[data-drill]")) b.onclick = async () => {
    const c = await find(b.dataset.drill);
    const soonest = c.lines.slice().sort((x, y) => (known(x.id) || { d: 0 }).d - (known(y.id) || { d: 0 }).d);
    startReview(c, soonest.slice(0, REVIEW_PER_SESSION), true);
  };
}

// ------------------------------------------------------------ one course
export async function showCourse(deps, id) {
  app = deps;
  stop();
  app.setNav(id.startsWith("book-") ? "books" : "courses", { sub: id });   // a book: showBook below
  const [course, questions] = await Promise.all([loadCourse(id), quizReady(id), id.startsWith("book-") && typeface(), id.startsWith("book-") && bookEdits.load(id)]);
  if (run) return;
  window.scrollTo(0, 0);   // a course opens at its top, where Learn, Review and Quiz are
  if (course.group === "book") return showBook(course, questions);
  app.nameTab(course.title);
  courseInto(app.view, course, `<p class="eyebrow">${kindOf(course)}</p>
      <h2>${esc(course.title)}${newTag("chapter-pictures")}</h2>`, `<button class="btn quiet spaced" id="all-courses">All courses</button>`);
  // Back to the page the course is listed on: Openings, Middlegame or Endgames.
  document.getElementById("all-courses").onclick = async () => {
    const entry = (await loadIndex().catch(() => [])).find((c) => c.id === course.id) || {};
    if (entry.group === "tactics" && entry.kind !== "Endgame tactics") app.tactics();
    else if (entry.endgames && entry.group !== "repertoire" && app.endgames) app.endgames();
    else app.openings();
  };
}

/**
 * A course, or the part of it with these `lines`, inside another page (Courses of an opening,
 * openpath.js). `home` = { label, go, nav }: what a lesson or a test started here returns to.
 * The chapters keep their numbers in the course, because its lines and questions name them.
 */
export function mountCourse(deps, box, course, lines, home) {
  app = deps;
  stop();
  const kept = new Set(lines);
  courseInto(box, { ...course, home, lines, tree: undefined, treeQuiz: undefined,
    chapters: course.chapters.map((ch) => ({ ...ch, lines: ch.lines.filter((l) => kept.has(l)) })) });
}

// What you learned, the buttons, the other side's replies and the chapters, drawn into `root`.
function courseInto(root, course, head = "", foot = "") {
  const s = status(course), now = Date.now();
  const pct = Math.round((100 * s.learned) / s.total);
  const state = (line) => lineState(line, now);
  const tree = replyTree(course);
  root.innerHTML = `<div class="card wide course-head">
      ${head}
      <div class="progress"><div class="track"><i style="width:${pct}%"></i></div><span class="label">${s.learned} of ${s.total} learned</span></div>
      ${buttons(course, s)}
      ${foot}
    </div>
    ${tree ? fold(`replies-${course.id}`, `${sideName(them(course))}'s replies${newTag("reply-tree")}`, 0, `<div class="card tree-head" id="tree-box"></div>`, treeOpen === course.id).replace('class="fold"', 'class="fold wide"') : ""}
    <div class="card wide chapters">${chapterRows(course, (l) => known(l.id), newTag("punish-mistakes"))}</div>`;
  // A chapter's lines are drawn when it opens: a board per line, with the move that makes it its own.
  const fill = (el) => {
    const box = el.querySelector(".line-tiles");
    if (box.childElementCount) return;
    box.innerHTML = course.chapters[Number(el.dataset.chapter)].lines.map((line) => lineTile(course, line, state(line))).join("");
    for (const row of box.querySelectorAll("[data-line]")) row.onclick = () => openLine(course, course.lines.find((l) => l.id === row.dataset.line));
  };
  const first = course.chapters.findIndex((ch) => ch.lines.some((l) => !known(l.id)));
  const last = openChapter(course.id), open = last !== null && course.chapters[last]?.lines.length ? last : Math.max(0, first);
  for (const el of root.querySelectorAll("details.chapter")) {
    el.addEventListener("toggle", () => { if (el.open) { fill(el); openChapter(course.id, Number(el.dataset.chapter)); } });
    if (Number(el.dataset.chapter) === open) { fill(el); el.open = true; }
  }
  wire([course], root);
  if (tree) {
    // Its own drop-down near the top (Sebastian, 2026-12-21), drawn when it opens.
    const box = document.getElementById("tree-box"), el = box.closest("details");
    const draw = () => { if (!box.childElementCount) treeInto(box, course); };
    el.ontoggle = () => { if (el.open) draw(); };
    if (el.open) draw();
    if (treeOpen === course.id) { treeOpen = null; el.scrollIntoView({ block: "start" }); }
  }
}

// ---- The pictures on a course page.
// The chapter you last opened in a course, so you come back to it after a lesson.
function openChapter(id, set) {
  const KEY = "chess-coach.course-open";
  try {
    const all = JSON.parse(sessionStorage.getItem(KEY) || "{}");
    if (set !== undefined) { all[id] = set; sessionStorage.setItem(KEY, JSON.stringify(all)); }
    return Number.isInteger(all[id]) ? all[id] : null;
  } catch (err) { return null; }
}

// A course's chapters as numbered drop-downs, each with its picture. The lines (lineTile) are drawn
// into .line-tiles when a chapter opens. The Story's list of an opening (app.js) has the same rows.
const oneWord = (html) => html.replace(/[^\s<>]*O-O[^\s<>]*/g, '<span class="one-word">$&</span>');   // castling never breaks at its hyphen
export function chapterRows(course, knows, punish = "") {
  let no = 0;
  return course.chapters.map((chapter, c) => {
    if (!chapter.lines.length) return "";       // not in this part of the course
    no += 1;
    const done = chapter.lines.filter(knows).length, pic = chapterPicture(chapter);
    return `<details class="chapter${done === chapter.lines.length ? " done" : ""}" data-chapter="${c}">
        <summary><span class="chapter-no">${no}</span>
          <span class="chapter-pic">${picture(pic)}</span>
          <span class="chapter-name"><b>${oneWord(esc(chapter.title))}${chapter.punish ? punish : ""}</b>
            <span class="chapter-count">${pic.moves ? `${oneWord(esc(pic.moves))} · ` : ""}${done}/${chapter.lines.length}</span></span>
          <span class="chapter-chev" aria-hidden="true">›</span></summary>
        <div class="line-tiles"></div>
      </details>`;
  }).join("");
}

// One line: its board with the move that makes it its own, its name, and what you know of it (html).
export function lineTile(course, line, state) {
  const pic = linePicture(course, line), said = [pic.theirs, pic.mine].filter(Boolean);
  const name = [...said, said.join(" ")].includes(line.name) ? "" : `<span class="line-name">${oneWord(esc(line.name))}</span>`;     // a name that is only its move stands there already
  return `<button class="line-tile" data-line="${line.id}">
        <span class="tree-board">${picture(pic)}</span>
        ${pic.theirs ? `<span class="tree-move theirs">${esc(pic.theirs)}</span>` : ""}${pic.mine ? `<span class="tree-move mine">${esc(pic.mine)}</span>` : ""}
        ${name}${state}</button>`;
}

// A small board with its arrows: { fen, side, last, arrows: [[uci, color]] }.
function picture(pic) {
  const arrows = (pic.arrows || []).map(([uci, color]) => miniArrow(uci, color, pic.side === "b")).join("");
  return stillBoard(pic.fen, pic.side, pic.last || []) + (arrows ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${arrows}</svg>` : "");
}

// A chapter's picture: the position all its lines share, with the last move that leads there.
function chapterPicture(chapter) {
  const a = chapter.lines[0];
  if (a.fen) return { fen: a.start, side: a.me };
  let n = a.moves.length - 1;
  for (const b of chapter.lines) {
    let k = 0;
    while (k < n && k < b.moves.length && b.moves[k].uci === a.moves[k].uci) k += 1;
    n = Math.min(n, k);
  }
  if (!n) return { fen: a.start, side: a.me };
  const m = a.moves[n - 1];
  return { fen: fenAt(a, n), side: a.me, last: squares(m.uci), arrows: [[m.uci, mineAt(a, n - 1) ? IDEA : BRANCH]], moves: written(a, n) };
}

// A line's picture: the move that makes it its own line (the first one no other
// line of the course shares), the other side's in orange and yours in blue. A
// line that starts from a set position (an endgame, a tactic) shows that position.
function linePicture(course, line) {
  if (line.fen) return { fen: line.start, side: line.me };
  let u = 0;
  for (const other of course.lines) {
    if (other === line || other.start !== line.start) continue;
    let k = 0;
    while (k < line.moves.length && k < other.moves.length && line.moves[k].uci === other.moves[k].uci) k += 1;
    u = Math.max(u, k);
  }
  u = Math.min(u, line.moves.length - 1);
  const m = line.moves[u], next = line.moves[u + 1];
  if (mineAt(line, u)) return { fen: fenAt(line, u + 1), side: line.me, last: squares(m.uci), arrows: [[m.uci, IDEA]], mine: moveNo(line, u) };
  if (!next) return { fen: fenAt(line, u + 1), side: line.me, last: squares(m.uci), arrows: [[m.uci, BRANCH]], theirs: moveNo(line, u) };
  return { fen: fenAt(line, u + 2), side: line.me, last: squares(next.uci), arrows: [[m.uci, BRANCH], [next.uci, IDEA]], theirs: moveNo(line, u), mine: moveNo(line, u + 1) };
}

// New, Due, or learned and when it comes back.
function lineState(line, now = Date.now()) {
  const k = known(line.id);
  if (!k) return `<span class="count new">New</span>`;
  if (k.d <= now) return `<span class="count">Due</span>`;
  return `<span class="count done">✓ ${shortWait(k.d - now)}</span>`;
}

// A line you tap: learned if it is new, else reviewed.
function openLine(course, line) {
  const k = known(line.id);
  if (!k) startLearn(course, [line]);
  else startReview(course, [line], k.d > Date.now());
}

// ------------------------------------------------------------ the other side's replies
// The course as a tree (Sebastian, 2026-12-21: "a tree where you see the possible
// options where to go from what position that black plays"). One fork at a time:
// every move the other side can play there as a small board, its move an orange
// arrow and your answer a blue one, and under it the why of both. An option with
// more forks below opens the next one; an option that is one line opens that line.
const them = (course) => (course.side === "w" ? "b" : "w");

// The moves from the first one to `node`, written out: "1. e4 e5 2. Nf3".
function treeMoves(node) {
  const line = node.lines[0];
  return line ? written(line, node.ply) : "";
}

// Your one answer to the move that led to `kid` (null when the line ends there or you have a choice).
const answerTo = (kid) => (kid.kids.length === 1 && kid.kids[0].mine !== kid.mine ? kid.kids[0] : null);

let treeOpen = null;   // the course whose replies drop-down opens on its page (after "Test me")
function showTree(course) {
  treeOpen = course.id;
  if (course.home) return course.home.go();
  return showCourse(app, course.id);
}

function treeInto(box, course, at = null) {
  const tree = replyTree(course);
  const fork = nextFork(at || tree), flipped = course.side === "b", now = Date.now();
  if (!fork.kids.length) { box.innerHTML = ""; return; }
  const yours = fork.kids[0].mine;
  // The road here, one stop per fork passed.
  const crumbs = [];
  for (let n = fork; n.up; n = n.up) if (n.up.kids.length > 1) crumbs.unshift(n);
  const option = (kid, i) => {
    const reply = answerTo(kid), fen = fenAt(kid.lines[0], kid.ply), name = treeName(course, kid);
    const below = nextFork(reply || kid), more = below.kids.length > 1;
    const arrows = miniArrow(kid.move.uci, kid.mine ? IDEA : BRANCH, flipped) + (reply ? miniArrow(reply.move.uci, IDEA, flipped) : "");
    return `<button class="tree-opt${kid.move.mark ? " slip" : ""}" data-kid="${i}">
      <span class="tree-board">${app.stillBoard(fen, course.side, squares(kid.move.uci))}<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${arrows}</svg></span>
      <span class="tree-text">
        <span class="tree-move ${kid.mine ? "mine" : "theirs"}">${esc(treeMove(kid))}${name ? `<small>${esc(name)}</small>` : ""}</span>
        ${kid.move.note ? `<span class="tree-why">${esc(kid.move.note)}</span>` : ""}
        ${reply ? `<span class="tree-move mine">${esc(treeMove(reply))}</span>${reply.move.note ? `<span class="tree-why">${esc(reply.move.note)}</span>` : ""}` : ""}
        <span class="tree-on">${more ? `<span class="count">${plural(kid.lines.length, "line")} ›</span>` : lineState(kid.lines[0], now)}</span>
      </span></button>`;
  };
  const side = sideName(them(course));
  box.innerHTML = `<h2>${yours ? "What you can play" : `What ${side} can play`}</h2>
      ${fork.ply ? `<p class="tree-sofar">${esc(treeMoves(fork))}</p>` : ""}
      ${crumbs.length ? `<div class="tree-crumbs"><button class="chip" data-crumb="-1">Start</button>${crumbs.map((n, i) =>
        `<button class="chip${i === crumbs.length - 1 ? " on" : ""}" data-crumb="${i}">${esc(treeMove(n))}</button>`).join("")}</div>` : ""}
      <div class="tree-opts">${fork.kids.map(option).join("")}</div>
      ${treeQuestions(course).length ? `<button class="btn spaced" id="tree-test">Test me</button>` : ""}`;
  const test = box.querySelector("#tree-test");
  if (test) test.onclick = () => startQuiz(course, treeQuestions(course), "replies");
  for (const b of box.querySelectorAll("[data-crumb]")) b.onclick = () => {
    const i = Number(b.dataset.crumb);
    if (i < crumbs.length - 1) treeInto(box, course, i < 0 ? tree : crumbs[i]);
  };
  for (const b of box.querySelectorAll("[data-kid]")) b.onclick = () => {
    const kid = fork.kids[Number(b.dataset.kid)], below = nextFork(answerTo(kid) || kid);
    if (below.kids.length > 1) treeInto(box, course, kid);
    else openLine(course, kid.lines[0]);
  };
}

// "Black played 3...f5. Your reply?": one question per move the other side can
// play at a fork, the wrong answers being your replies to its other moves there.
function treeQuestions(course) {
  if (course.treeQuiz) return course.treeQuiz;
  const out = [], side = sideName(them(course));
  (function walk(node) {
    const fork = nextFork(node);
    if (fork.kids.length < 2) return;
    for (const kid of fork.kids) {
      const reply = answerTo(kid);
      if (reply && !kid.mine) {
        const fen = fenAt(kid.lines[0], kid.ply), legal = new Set(core.legalMoves(fen));
        const right = new Set([reply.move.uci, ...(reply.move.also || [])]), wrong = [];
        for (const other of fork.kids) {
          const r = other === kid ? null : answerTo(other);
          if (!r || right.has(r.move.uci) || !legal.has(r.move.uci) || wrong.some((w) => w.u === r.move.uci)) continue;
          if (core.sanOf(fen, r.move.uci) !== r.move.san) continue;
          wrong.push({ t: treeMove(r), u: r.move.uci, s: `${treeMove(r)} is the reply to ${treeMove(other)}.` });
        }
        if (wrong.length) out.push({ id: `tree-${kid.lines[0].id}-${kid.ply}`, fen, last: kid.move.uci, line: kid.lines[0].id, ch: kid.lines[0].chapter,
          q: `${side} played ${treeMove(kid)}. Your reply?`, o: [{ t: treeMove(reply), u: reply.move.uci }, ...wrong.slice(0, 3)],
          why: reply.move.note || "", draw: [], after: reply.move.draw || [] });
      }
      walk(kid);
    }
  })(replyTree(course));
  course.treeQuiz = out;
  return out;
}

// ------------------------------------------------------------ a book you read
// A book course opens as a book: one chapter at a time, laid out on pages you turn, the book's text in
// order, every example a board you play through on the page (Next, or make the
// move on the board yourself), the side lines the text mentions on small boards
// of their own, now and then a multiple choice question at the end of a section,
// and at the end of the chapter puzzles you play on the board.
const bookKey = (course) => `chess-coach.book.${course.id}`;
function bookAt(course) {
  let at = 0;
  try { at = Number(localStorage.getItem(bookKey(course))) || 0; } catch (e) { /* private mode */ }
  return Math.min(Math.max(at, 0), course.chapters.length - 1);
}

// The bar over the Books page: what a book is about. A book can be about two things.
const BOOK_KINDS = [
  { id: "all", name: "All", icon: "KQ" },
  { id: "basics", name: "Basics", icon: "P", books: ["book-every-move", "book-capablanca"] },
  { id: "openings", name: "Openings", icon: "N", books: ["book-lasker"] },
  { id: "tactics", name: "Tactics", icon: "Q", books: ["book-attack", "book-engine", "book-lasker-manual"] },
  { id: "strategy", name: "Strategy", icon: "B", books: ["book-every-move", "book-plan", "book-engine", "book-nimzowitsch"] },
  { id: "endgames", name: "Endgames", icon: "R", books: ["book-endgame", "book-capablanca"] },
  { id: "games", name: "Games", icon: "K", books: ["book-fischer"] },
];
/** The Books page: every book, on its own (Learn menu). */
export async function showBooks(deps) {
  app = deps;
  stop();
  app.setNav("books");
  document.getElementById("app").dataset.layout = "shelf";      // on a computer the books stand side by side
  app.track("view-books");
  app.loading();
  let all;
  try { all = await loadIndex(); } catch (err) {
    app.view.innerHTML = `<div class="card"><h2>The books did not load</h2><button class="btn" id="retry">Try again</button></div>`;
    document.getElementById("retry").onclick = () => showBooks(deps);
    return;
  }
  if (run) return;
  const books = all.filter((c) => c.group === "book");
  const listOf = (kind) => (kind.books ? kind.books.map((id) => books.find((b) => b.id === id)).filter(Boolean) : books);
  const kinds = BOOK_KINDS.map((k) => ({ ...k, n: String(listOf(k).length) }));
  const draw = (at) => {
    const kind = kinds.find((k) => k.id === at) || kinds[0];
    app.view.innerHTML = `${bar(kinds, kind.id, true)}<h2 class="section">${kind.books ? kind.name : "Books"}${newTag("books-bar")}</h2>${listOf(kind).map(card).join("")}`;
    wire(all);
    wireBar(app.view, (id) => draw(kindAt("books", id)));
  };
  draw(kindAt("books"));
}

// One piece of the book's text: a paragraph, a principle the author stresses, or a side line.
// A side line is not a board of its own: its moves play on the big board beside the text.
// `reg` keeps the side lines of the section, numbered in reading order.
const bookText = (items, reg) => (items || []).map((t) => {
  if (t.gone && t.was) return `<p class="book-gone" data-id="${t.id}" data-keep>${esc(t.was)}</p>`;      // taken away: only the editor still sees it
  if (t.p) return `<p data-id="${t.id}">${esc(t.p)}</p>`;
  if (t.rule) return `<p class="book-rule" data-id="${t.id}">${esc(t.rule)}</p>`;
  const k = reg.push(t) - 1;
  const fens = t.fens || [t.fen];
  if (!t.fens) for (const m of t.moves) fens.push(core.fenAfter(fens[fens.length - 1], [m.uci]));
  const moves = t.moves.map((m, i) => `<span class="book-mv" data-side="${k}" data-ply="${i + 1}">${esc(i === 0 || fens[i].split(" ")[1] === "w" ? sanNo(fens[i], m.san) : m.san)}</span>`).join(" ");
  return `<div class="book-line" data-side="${k}" data-id="${t.id}"><span class="book-tag">${t.moves.length ? "Side line" : "Diagram"}</span>
    <p class="book-cap">${esc(t.cap)}</p>${moves ? `<p class="book-score">${moves}</p>` : ""}</div>`;
}).join("");

// The words of a paragraph of the book, as HTML. A move it names with its number ("3...h6",
// "1.Ra7 Kg8 2.Kg2") is marked when it is a move of the example the paragraph belongs to.
function bookMoves(text, line) {
  const start = line.start.split(" "), first = Number(start[5]) || 1, black = start[1] === "b" ? 1 : 0;
  const bare = (san) => san.replace(/[+#!?]/g, "");
  const mark = (pre, core, post, ply) => `${esc(pre)}<span class="book-mv" data-ex="${line.id}" data-ply="${ply + 1}">${esc(core)}</span>${esc(post)}`;
  let last = -2;
  return text.split(" ").map((word) => {
    const cut = word.match(/^([("“]*)(.*?)([.,;:!?)”"]*)$/), pre = cut[1], core = cut[2], post = cut[3];
    const num = core.match(/^(\d+)(\.\.\.|\.)(.+)$/), pic = core.match(/^[Dd]iagram\u00a0(\d+)$/);
    const at = pic && (line.dia || []).find(([d]) => d === Number(pic[1]));
    if (at) { last = -2; return `${esc(pre)}<span class="book-mv" data-ex="${line.id}" data-ply="${at[1]}">${esc(core)}</span>${esc(post)}`; }
    if (num) {
      const ply = (Number(num[1]) - first) * 2 + (num[2] === "..." ? 1 : 0) - black;
      if (line.moves[ply] && bare(line.moves[ply].san) === bare(num[3])) { last = ply; return mark(pre, core, post, ply); }
    } else if (last >= -1 && line.moves[last + 1] && /^([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?|O-O(-O)?)[+#]?$/.test(core) && bare(line.moves[last + 1].san) === bare(core)) {
      last += 1;
      return mark(pre, core, post, last);
    }
    last = -2;
    return esc(word);
  });
}

const READ_ICON = {
  pause: `<svg class="book-read-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>`,
  play: `<svg class="book-read-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8c0 .8.9 1.3 1.6.9l10-6.4c.6-.4.6-1.3 0-1.7l-10-6.4C8.9 4.3 8 4.8 8 5.6z"/></svg>`,
};

// Where a page of a book ends depends on its typefaces, so those are there before the pages are laid
// out. When that takes long they are not, and the pages are laid out again when they have arrived (showBook).
const FACES = ['16px "Libre Caslon Text"', 'bold 16px "Libre Caslon Text"', "16px Karla", "600 16px Karla", "bold 16px Karla"];
const typeface = () => Promise.race([wait(800), Promise.all(FACES.map((face) => document.fonts.load(face)))]).catch(() => {});
let bookEvents = null;                                 // the open book's key and resize listeners
let bookReading = false;                               // the voice goes on reading in the next section
// A book opens to be heard, unless you chose its pages the last time. A guest gets the pages: the voice asks for an account (wall.js).
const WAY = "chess-coach.book-way";              // "listen" | "read"
const listens = () => { let way = null; try { way = localStorage.getItem(WAY); } catch (e) { /* private mode */ } return way ? way === "listen" : account.known(); };
const keepWay = (mode) => { try { localStorage.setItem(WAY, mode === "hear" ? "listen" : "read"); } catch (e) { /* private mode */ } };
let bookEditing = false;                               // the book is open to be changed (bookeditor.js)
const editorCode = () => import("./bookeditor.js?v=20261234b");

function showBook(book, questions, to = null, at = null) {
  bookEdits.draftsOn(bookEditing);
  const course = bookEdits.applied(book);              // with what was changed on the page itself
  const posKey = `${bookKey(course)}.at`, readKey = `${bookKey(course)}.read`;
  // A chapter opens when the quiz of the one before it is done: until then the way there ends at that quiz.
  const wall = bookEditing ? null : gateTo(course, course.chapters.length - 1);
  if (wall && (to !== null ? to : bookAt(course)) > wall.to) { to = wall.to; at = "end"; }
  if (to !== null) { try { localStorage.setItem(bookKey(course), String(to)); } catch (e) { /* private mode */ } }
  // A section that was read to its end is remembered: the Road to 2000 counts a chapter by them.
  const sectionRead = (n) => {
    window.dispatchEvent(new CustomEvent("e4c5-section-read", { detail: { book: course.id, section: n } }));      // the daily routine waits for it (app.js)
    try {
      const list = JSON.parse(localStorage.getItem(readKey) || "[]");
      if (Array.isArray(list) && !list.includes(n)) logAttempt("read", `${course.id}/${n}`, true);
      if (Array.isArray(list) && !list.includes(n)) localStorage.setItem(readKey, JSON.stringify(list.concat(n).sort((x, y) => x - y)));
    } catch (e) { /* private mode */ }
  };
  app.setNav("books", { sub: course.id, name: course.title });
  const c = bookAt(course), chapter = course.chapters[c], s = status(course), now = Date.now();
  if (at === null && to === null) {                    // back in the book: the page you were on
    try { const was = JSON.parse(localStorage.getItem(posKey) || "null"); if (was && was.c === c) at = was.i; } catch (e) { /* none */ }
  }
  const who = BOOKS[course.teacher], unit = course.unit || "Chapter";
  // A long book has real chapters, each a run of sections; a short one lists its sections as they are.
  const parts = [];
  course.chapters.forEach((ch, i) => { if (ch.part) parts.push({ ...ch.part, from: i, to: i }); else if (parts.length) parts[parts.length - 1].to = i; });
  const part = parts.find((x) => c >= x.from && c <= x.to);
  const partName = part && (part.no ? `Chapter ${part.no}` : part.of);
  const told = part && (chapter.title === part.title || chapter.title.startsWith(`${part.title.split(":")[0]}:`));      // the heading says the chapter's title already
  const above = part ? [part.no && `${part.of}, chapter ${part.no}`, told ? !part.no && part.of : part.title].filter(Boolean).join(" · ") : `${unit} ${c + 1}`;
  const where = part ? `${partName} · ${c - part.from + 1}/${part.to - part.from + 1}` : `${unit} ${c + 1} of ${course.chapters.length}`;
  const chs = chaptersOf(course), ch = chs.find((x) => c >= x.from && c <= x.to);
  const quizHere = !bookEditing && c === ch.to && hasQuiz(course, ch), quizWas = quizHere && quizDone(course, ch.k);
  const shut = (i) => (wall && i > wall.to ? " locked" : "");
  const row = (i, no) => `<button class="book-chapter${i === c ? " on" : ""}${shut(i)}" data-chapter="${i}"${i === c ? ` aria-current="true"` : ""}><b>${no}</b> ${esc(course.chapters[i].title)}</button>`;
  const contents = parts.length ? parts.map((x, k) => `${k === 0 || parts[k - 1].of !== x.of ? `<p class="eyebrow book-part">${esc(x.of)}</p>` : ""}
        <div class="book-unit${x === part ? " on" : ""}">
          <button class="book-chapter${shut(x.from)}" data-chapter="${x.from}">${x.no ? `<b>${esc(x.no)}</b> ` : ""}${esc(x.title)}</button>
          <button class="book-unfold" data-unfold="${k}" aria-expanded="false" aria-label="Sections of ${esc(x.title)}"></button>
        </div>
        <div class="book-sections" data-sections="${k}" hidden></div>`).join("") : course.chapters.map((_, i) => row(i, i + 1)).join("");
  const text = chapter.read;
  // A couple of questions keep you thinking while you read; the puzzles come when the chapter is over.
  const { asks, plays } = bookTests(course, part ? part.from : c, part ? part.to : c, c);
  const puzzles = [...asks, ...plays];
  const sideItems = [];
  const state = (line) => {
    const k = known(line.id);
    return !k ? "" : k.d <= now ? `<span class="count">Due</span>` : `<span class="count done">✓ Learned</span>`;
  };
  const scoreOf = (f) => { return f.moves.map((m, i) => `<span class="book-mv" data-ex="${f.id}" data-ply="${i + 1}">${esc(i === 0 || (i % 2 === 0) !== (f.start.split(" ")[1] === "b") ? moveNo(f, i) : m.san)}</span>`).join(" "); };
  const chapterText = bookText(text, sideItems);
  const shown = chapter.lines.filter((line) => !line.test);
  const exHtml = shown.map((line) => `<div class="book-ex" data-ex="${line.id}">
      <div class="book-ex-top" data-keep><h3 data-id="${line.nameId}">${esc(line.name)}</h3>${state(line)}</div>
      <div class="book-text" data-text="read">${bookText(line.read, sideItems)}</div>
      <div class="book-game" data-game="${line.id}"><span class="book-tag">The game</span><p class="book-score">${scoreOf(line)}</p></div>
      ${line.after && line.after.length ? `<div class="book-text book-after" data-text="after">${bookText(line.after, sideItems)}</div>` : ""}
    </div>`).join("");
  const byName = (course.title.match(/^\S+'s /) || [""])[0];      // "Nimzowitsch's ": left out on a phone (style.css)
  // An author with pictures of himself speaking stands larger in the bar, and they take turns while the voice reads.
  const poses = who && course.audio && who.poses, poseFiles = poses ? [...new Set([poses.rest, ...poses.talk, poses.count, poses.rule, poses.board, poses.you, poses.idle].filter(Boolean))] : [];
  app.view.innerHTML = `<div class="book-bar wide${poses ? " talks" : ""}${poses && poses.side === "right" ? " right" : ""}">
      ${poses ? `<span class="course-author book-poses" role="img" aria-label="${esc(who.name)}">${poseFiles.map((f) => `<img src="${poses.dir}/${f}.webp?v=${V}" data-pose="${f}" alt=""${f === poses.rest ? ` class="on"` : ""}>`).join("")}</span>`
      : who ? `<span class="course-author"><img src="${who.face}?v=${V}" alt="${esc(who.name)}"></span>` : ""}
      <span class="book-bar-title"><b>${byName ? `<span class="book-by">${esc(byName)}</span>` : ""}${esc(course.title.slice(byName.length))}</b><small>${esc(where)}</small></span>
      ${course.audio ? `<button class="btn secondary book-read" id="book-read" aria-pressed="false" aria-label="Read it to me">${READ_ICON.play}</button>
      <button class="btn secondary book-mode" id="book-mode">Listen</button>` : ""}
      <button class="btn secondary book-open" id="book-contents" aria-expanded="false">Contents</button>
    </div>
    <div class="card wide book-head" id="book-list" hidden>
      <div class="book-chapters">${contents}</div>
      <button class="btn quiet spaced" id="all-courses">All books</button>
    </div>
    <div class="book-desk wide" id="book-desk">
      <div class="book-panel" id="book-panel">
        <div class="book-where"><span class="book-tag"></span><span class="book-what"></span><button class="book-home" hidden>Back to the game</button></div>
        <div class="book-board"></div>
        ${course.audio ? `<input class="book-seek" id="book-seek" type="range" min="0" max="100" step="0.1" value="0" aria-label="Where the voice is">` : ""}
        <div class="book-ctl"><button class="btn secondary" data-step="-1" aria-label="Back">‹</button><p class="course-move book-move"></p>${course.audio ? `<button class="btn book-go" id="book-go" aria-label="Listen">${READ_ICON.play}</button>` : ""}<button class="btn" data-step="1" aria-label="Next">›</button></div>
        <p class="book-note"></p>
        <div class="book-show"><button class="book-switch book-aids-btn" data-aids aria-expanded="false">Board aids</button><span class="book-aids" hidden>${BOOK_AIDS.map(([k, label]) => `<button class="book-switch" data-show-opt="${k}" aria-pressed="${bookShow()[k]}">${label}</button>`).join("")}</span></div>
        <button class="btn quiet" data-memory hidden>Play it from memory</button>
      </div>
      ${course.audio ? `<div class="book-hear" id="book-hear">
        <div class="hear-top"><h2>${esc(chapter.title)}</h2></div>
        <div class="hear-seq" id="hear-seq" role="group" aria-label="Moves"></div>
        <div class="hear-sides" id="hear-sides"></div>
        <p class="hear-note" id="hear-note"></p>
        <div id="ai-coach"></div>
      </div>` : ""}
      <div class="book-stage" id="book-stage" tabindex="-1"></div>
    </div>
    <div class="book-src" id="book-src">
    <div class="book-text" data-text="chapter">
      <p class="eyebrow" data-keep>${esc(above)}</p>
      <h2 data-keep data-id="${chapter.titleId}">${esc(chapter.title)}</h2>
      ${chapterText}
    </div>
    ${exHtml}
    ${asks.map((x, i) => `<div class="book-ex book-puzzle" data-puzzle="${i}">
      <p class="eyebrow">What do you think?</p>
      <p class="book-q" data-id="${x.z.qId}">${esc(x.z.q)}</p>
      <div class="quiz-opts book-opts"></div>
      <p class="book-note"></p>
    </div>`).join("")}
    <div class="book-foot">
      <p class="book-end">${part ? (c === part.to ? `End of ${esc(part.no ? partName.toLowerCase() : "the book")}` : `Next: ${esc(course.chapters[c + 1].title)}`) : `End of ${esc(unit.toLowerCase())} ${c + 1}`}</p>
    </div>
    ${plays.map((x, i) => `<div class="book-ex book-puzzle book-play" data-puzzle="${asks.length + i}">
      <p class="eyebrow">${esc(part ? partName : `${unit} ${c + 1}`)} · Puzzle ${i + 1} of ${plays.length}</p>
      <p class="book-q" data-id="${x.z.qId}">${esc(x.z.q)}</p>
      <p class="book-note"></p>
      <div class="pair"><button class="btn secondary" data-hint>Hint</button><button class="btn secondary" data-show>Show me</button></div>
      <button class="btn" data-on hidden>Next puzzle</button>
    </div>`).join("")}
    ${quizHere ? `<div class="book-foot book-gate">
      <p class="eyebrow">${esc(ch.name)}</p>
      <h3>Quiz${quizWas ? ` <span class="count done">${quizWas.r} of ${quizWas.n}</span>` : ""}</h3>
      <button class="btn${quizWas ? " secondary" : ""}" id="book-gate-go">${quizWas ? "Again" : "Start the quiz"}</button>
    </div>` : ""}
    ${questions.length ? `<div class="book-foot book-quiz-end"><button class="btn secondary spaced quiz-start" id="course-quiz"><span>Questions on the book</span><span class="quiz-count">${quizRight(questions)}/${questions.length}</span></button></div>` : ""}
    </div>`;
  wire([course]);
  // A book is heard or read. "hear": the board, the moves and the voice, no page of text; "read": the pages;
  // "test": the puzzles and the quiz after a chapter that was heard. In "hear" the pages are still laid out,
  // out of sight: the voice finds its words, and so the moves, on them.
  let mode = "read";
  const hearing = () => mode === "hear";
  const stage = document.getElementById("book-stage"), src = document.getElementById("book-src"), desk = document.getElementById("book-desk");
  const list = document.getElementById("book-list"), open = document.getElementById("book-contents");
  open.onclick = () => { list.hidden = !list.hidden; open.setAttribute("aria-expanded", String(!list.hidden)); };
  document.getElementById("all-courses").onclick = () => showBooks(app);
  if (questions.length) document.getElementById("course-quiz").onclick = () => startQuiz(course, questions);
  const jumps = (root) => { for (const b of root.querySelectorAll("[data-chapter]")) b.onclick = () => { showBook(course, questions, Number(b.dataset.chapter)); window.scrollTo(0, 0); }; };
  jumps(app.view);
  // The arrow beside a chapter opens its sections.
  for (const b of list.querySelectorAll("[data-unfold]")) b.onclick = () => {
    const x = parts[Number(b.dataset.unfold)], box = list.querySelector(`[data-sections="${b.dataset.unfold}"]`);
    if (!box.children.length) { box.innerHTML = course.chapters.slice(x.from, x.to + 1).map((_, i) => row(x.from + i, i + 1)).join(""); jumps(box); }
    box.hidden = !box.hidden;
    b.setAttribute("aria-expanded", String(!box.hidden));
  };

  // One big board for the whole section. Whatever the text talks about plays on it: the example's
  // game, a side line, or a puzzle. The bar above it says which one it is.
  const panel = bookPanel(course, document.getElementById("book-panel"));
  const examples = new Map(shown.map((line) => [line.id, bookGame(course, line, panel)]));
  const sides = sideItems.map((item, k) => ({ item, k }));
  const sideOf = new Map();                            // side line -> the example its text belongs to
  for (const box of src.querySelectorAll("[data-ex] .book-line")) sideOf.set(Number(box.dataset.side), box.closest("[data-ex]").dataset.ex);
  const puzzleOwners = [...src.querySelectorAll("[data-puzzle]")].map((box) => {
    const k = Number(box.dataset.puzzle);
    return k < asks.length ? bookAsk(course, puzzles[k], box, panel, k) : bookPuzzle(course, puzzles[k], box, panel, k, `${k - asks.length + 1} of ${plays.length}`, k + 1 < puzzles.length ? () => flip(1) : null);
  });
  const sideLine = (k) => {
    const lineId = sideOf.get(k), game = lineId && examples.get(lineId);
    return bookBranch(sides[k].item, k, game, panel);
  };

  // The pieces of the section in reading order. They are laid out on pages that fit the screen.
  const blocks = [];
  for (const box of [...src.children]) {
    if (box.matches("[data-puzzle], .book-foot")) { blocks.push(box); continue; }
    for (const el of box.matches("[data-ex]") ? [...box.children].flatMap((x) => (x.matches(".book-text") ? [...x.children] : [x])) : [...box.children]) {
      if (box.dataset.ex) el.dataset.of = box.dataset.ex;
      blocks.push(el);
    }
  }
  let paras = 0;
  const byId = new Map([...text, ...shown.flatMap((line) => [...line.read, ...line.after])].map((t) => [t.id, t]));
  const paraCues = [];                                 // by paragraph number: what was set for the board at its words
  const paraText = [];                                 // the text of each paragraph, to find it in the voice's timings
  const paraRaw = [];                                  // its words, by paragraph number (a paragraph cut over two pages has one number)
  blocks.forEach((el, i) => {
    el.dataset.block = i;
    if (el.tagName !== "P" || el.children.length || el.hasAttribute("data-keep")) return;
    const line = el.dataset.of && course.lines.find((l) => l.id === el.dataset.of);
    const item = byId.get(el.dataset.id);
    paraText.push((item && item.was) || el.textContent);
    const raw = el.textContent.split(" ");
    paraRaw.push(raw);
    paraCues.push(item && item.cues);
    el._after = el.parentElement && el.parentElement.dataset.text === "after";
    // A move the text names plays on the big board, a square it names lights up there. Each word
    // has its number, so the voice that reads the section can light the word it is saying.
    const vis = sentenceVis(raw);
    el._words = (line ? bookMoves(el.textContent, line) : raw.map(esc)).map((h, k) => {
      const at = !h.includes("<") && raw[k].match(/^[("“]*([a-h][1-8])[.,;:!?)”"]*$/);
      const v = vis[k] ? ` data-v="${vis[k]}"` : "";
      if (!at) return `<span class="w" data-w="${k}"${v}>${h}</span>`;
      // The piece named just before the square ("the knight comes to f6") is the one the arrow starts from.
      let pc = "";
      for (let j = k - 1; j >= Math.max(0, k - 6) && !pc; j--) {
        const t = raw[j].toLowerCase().replace(/[^a-z-]/g, "");
        if (/^[a-h][1-8]$/.test(t)) break;
        const m = t.match(/^(?:[a-h]-)?(knight|bishop|rook|queen|king|pawn)s?$/);
        if (m) pc = { knight: "n", bishop: "b", rook: "r", queen: "q", king: "k", pawn: "p" }[m[1]];
      }
      return `<span class="w book-sq" data-w="${k}"${v} data-sq="${at[1]}"${pc ? ` data-pc="${pc}"` : ""}>${h}</span>`;
    });
    el.dataset.para = paras++;
    if (bookEditing && item && item.cues) for (const x of item.cues) if (el._words[x.w]) el._words[x.w] = el._words[x.w].replace('class="', 'class="cued ');
    el.innerHTML = el._words.join(" ");
    el._mv = el._words.map((h) => Number((h.match(/class="book-mv" data-ex="[^"]*" data-ply="(\d+)"/) || [])[1] || 0));
    // A diagram without moves shows what the paragraph just before it says: the board puts it up with that paragraph,
    // and inside an example, where the game is on the board, with its last sentence.
    const next = blocks[i + 1], k = next && next.matches(".book-line") ? Number(next.dataset.side) : -1;
    if (k >= 0 && !sides[k].item.moves.length) {
      el.dataset.pic = k;
      let from = 0;
      if (el.dataset.of) { from = raw.length - 1; while (from > 0 && !/[.!?]['”")]*$/.test(raw[from - 1])) from--; }
      el._pic = from;
    }
  });
  // While the voice reads an example's text, its board plays the moves the text tells, in words or in
  // notation, when the voice gets to them (bookfollow.js): per paragraph, per word, the move it is at.
  const story = [];                                    // paragraph number -> { of, plies }
  // The moves a text names that were not played ("not Kc6, because then Kd8") play too, and then the game is back:
  // per paragraph, per word, null or { line, at, k }, k the printed side line it is.
  const besides = [];
  const playSan = (fen, san) => {
    const bare = (x) => x.replace(/[+#!?=]/g, ""), want = bare(san), castles = want[0] === "O", to = castles ? "" : (want.match(/[a-h][1-8](?=[QRBN]?$)/) || [""])[0];
    try {
      const at = boardOf(fen), kind = castles ? "K" : /^[KQRBN]/.test(want) ? want[0] : "P";
      const u = core.legalMoves(fen).find((m) => (castles || m.slice(2, 4) === to) && (at[m.slice(0, 2)] || "").toUpperCase() === kind && bare(core.sanOf(fen, m)) === want);
      return u ? { uci: u, san: core.sanOf(fen, u), fen: core.fenAfter(fen, [u]) } : null;
    } catch (e) { return null; }
  };
  const sideFens = (item) => { const out = [item.fen]; if (item.fens) return item.fens; for (const m of item.moves) out.push(core.fenAfter(out[out.length - 1], [m.uci])); return out; };
  // The side lines printed right after a paragraph, and then the one before it, which the text may go back to.
  const printed = (el) => {
    const out = [];
    for (let i = Number(el.dataset.block) + 1; blocks[i] && blocks[i].matches(".book-line"); i++) { const k = Number(blocks[i].dataset.side), item = sides[k].item; if (item.moves.length) out.push({ k, me: item.me, moves: item.moves, fens: sideFens(item) }); }
    out.own = out.length;
    for (let i = Number(el.dataset.block) - 1; blocks[i] && blocks[i].dataset.of === el.dataset.of && i > Number(el.dataset.block) - 6; i--) if (blocks[i].matches(".book-line")) { const k = Number(blocks[i].dataset.side), item = sides[k].item; if (item.moves.length) out.push({ k, me: item.me, moves: item.moves, fens: sideFens(item) }); }
    return out;
  };
  const beside = (el, mv, plies, line, fens) => {
    const n = Number(el.dataset.para), raw = paraRaw[n], hints = printed(el);
    let row = asides({ raw, mv, plies, game: line && { moves: line.moves, fens }, hints, play: playSan });
    // Told in words ("if the king steps back, the rook gives mate"): by the side line that is printed under it.
    if (!row.some(Boolean)) for (const h of hints.slice(0, hints.own)) {
      const { plies: [at], anchors } = follow([{ raw, mv: raw.map(() => 0) }], h.moves, h.fens, { side: true });
      if (!anchors.length) continue;
      let from = anchors[0].k;
      while (from > 0 && !/[.!?]['”")]*$/.test(raw[from - 1])) from--;
      row = raw.map((_, k) => (k >= from ? { line: h, at: at[k], told: true } : null));
      break;
    }
    // A line the voice tells that is printed as a side line too keeps that side line's focus: the pieces it is
    // about stay as they are and the others fade, as when you open it yourself.
    for (const x of row) if (x && x.line && x.line.mark === undefined) {
      const h = hints.find((h) => h.fens[0] === x.line.fens[0] && x.line.moves.every((m, i) => h.moves[i] && h.moves[i].uci === m.uci));
      x.line.mark = (h && sides[h.k].item.mark) || "";
    }
    if (row.some(Boolean)) besides[n] = row;
    return row.map((x) => !!(x && x.told));
  };
  for (const line of shown) {
    const els = blocks.filter((el) => el.dataset.of === line.id && el._mv);
    if (!els.length) continue;
    const f = line, fens = Array.from({ length: f.moves.length + 1 }, (_, i) => fenAt(f, i));
    try {
      const paras = els.map((el) => ({ raw: paraRaw[Number(el.dataset.para)], mv: el._mv, after: el._after }));
      const first = follow(paras, f.moves, fens).plies;
      els.forEach((el, i) => { paras[i].skip = beside(el, el._mv, first[i], f, fens); });
      const { plies } = follow(paras, f.moves, fens);
      els.forEach((el, i) => { story[Number(el.dataset.para)] = { of: line.id, plies: plies[i] }; });
    } catch (e) { /* the board keeps to the moves named in notation */ }
  }
  for (const el of blocks) if (el._mv && !el.dataset.of) { try { beside(el, el._mv, [], null, []); } catch (e) { /* no side line */ } }
  src.remove();
  let pages = [], cur = 0, per = 1, rest = [];
  const lastSection = c === course.chapters.length - 1;
  const newPage = () => {
    const page = document.createElement("section");
    page.className = `book-page${pages.length ? "" : " opens"}`;       // the title stands on it, so no line above says it again
    page.innerHTML = `<header class="book-run"><span>${esc(course.title)}</span><span>${esc(chapter.title)}</span></header><div class="book-body"></div>
      <footer class="book-folio"><button class="book-flip" data-flip="-1" aria-label="Previous page">‹</button><span class="book-no"></span><button class="book-flip" data-flip="1" aria-label="Next page">›</button></footer>`;
    stage.append(page);
    pages.push(page);
    return page.querySelector(".book-body");
  };
  const lay = () => {
    for (const el of rest) el.remove();
    rest = [];
    for (const el of blocks) { el._moved = false; if (el._cut) { el.innerHTML = el._html || el._words.join(" "); el._cut = false; } }
    const two = desk.clientWidth >= 860 && window.innerHeight > 500;      // wide: the board on the left, the page on the right
    desk.classList.toggle("two", two);
    per = 1;
    const top = desk.getBoundingClientRect().top + window.scrollY;
    const bar = document.querySelector(".book-bar");
    const beside = !two && panel.box.offsetWidth > 0 && stage.offsetLeft > panel.box.offsetLeft + 100;      // a phone on its side: the page stands beside the board (style.css)
    const high = two ? Math.max(window.innerHeight - Math.max(top - window.scrollY, 0) - 26, 420)
      : beside ? panel.box.offsetHeight
      : Math.max(window.innerHeight - panel.box.offsetHeight - (bar ? bar.offsetHeight : 0) - 34, 260);
    stage.style.setProperty("--book-h", `${Math.round(high)}px`);
    stage.style.setProperty("--book-w", `${stage.clientWidth}px`);
    stage.dataset.per = per;
    stage.innerHTML = "";
    pages = [];
    stage.classList.add("paging");
    let body = newPage();
    const fits = () => body.scrollHeight <= body.clientHeight;
    // How many of `items` (the words of a paragraph, the moves of a score) this page has room for, when all
    // of them are on it and are too many. Where they stand says it almost always; put(k) leaves the first k
    // of them, to be sure. Every try lays the page out again, so a chapter opens much faster with few of them.
    const most = (items, put) => {
      const bottom = (i) => items[i].getBoundingClientRect().bottom;
      const end = bottom(items.length - 1) - (body.scrollHeight - body.clientHeight) + 0.5;
      let k = 0;
      for (let n = items.length; k < n;) { const mid = (k + n) >> 1; if (bottom(mid) <= end) k = mid + 1; else n = mid; }
      let lo = 0, hi = items.length - 1, step = 1, last = null;
      while (lo < hi) {
        k = Math.min(hi, Math.max(lo + 1, k));
        put(k);
        const ok = fits();
        if (ok) lo = k; else hi = k - 1;
        if (step && (last === null || last === ok)) { k += ok ? step : -step; step *= 2; }
        else { step = 0; k = Math.ceil((lo + hi) / 2); }
        last = ok;
      }
      return lo;
    };
    const queue = [...blocks];
    // A box of moves (the game's score, a side line) that is too long for a page goes on over the next one.
    const splitBox = (el) => {
      const spans = [...el.querySelectorAll(".book-score .book-mv")];
      if (spans.length < 6) return false;
      if (!el._html) el._html = el.innerHTML;
      const keep = (k) => spans.forEach((x, i) => { x.hidden = i >= k; });
      const lo = most(spans, keep);
      keep(spans.length);
      if (lo < 4 || spans.length - lo < 2) return false;
      for (const x of spans.slice(lo)) x.remove();
      el._cut = true;
      const more = document.createElement("div");
      more.className = `${el.className} book-cont`.trim();
      Object.assign(more.dataset, el.dataset, { rest: "1" });
      more.innerHTML = el._html;
      for (const x of [...more.querySelectorAll(".book-score .book-mv")].slice(0, lo)) x.remove();
      for (const x of more.querySelectorAll(".book-cap")) x.remove();
      rest.push(more); queue.unshift(more);
      body = newPage();
      return true;
    };
    const box = (el) => el.matches(".book-game, .book-line");
    while (queue.length) {
      const el = queue.shift();
      if (el.matches(".book-play") && body.children.length) body = newPage();      // every puzzle has a page, so the board shows the one you see
      body.append(el);
      if (fits()) continue;
      if (el.matches(".book-foot") && !el.querySelector("button") && body.children.length > 1) { el.remove(); continue; }      // "End of chapter 2" gets no page of its own
      if (el._words) {                                 // a paragraph runs on to the next page
        const words = el._words;
        let lo = most([...el.children], (k) => { el.innerHTML = words.slice(0, k).join(" "); });
        if (words.length - lo < 4) lo = words.length - 4;      // at least a few words go on to the next page
        if (lo >= 6) {
          el.innerHTML = words.slice(0, lo).join(" ");
          el._cut = true;
          const more = document.createElement("p");
          more.className = `${el.className} book-cont`.trim();
          more._words = words.slice(lo);
          more.innerHTML = more._words.join(" ");
          more.dataset.rest = "1"; more.dataset.block = el.dataset.block; more.dataset.para = el.dataset.para;
          if (el.dataset.id) more.dataset.id = el.dataset.id;
          if (el.dataset.of) more.dataset.of = el.dataset.of;
          if (el.dataset.pic) more.dataset.pic = el.dataset.pic;
          rest.push(more); queue.unshift(more);
          body = newPage();
          continue;
        }
        el.innerHTML = words.join(" ");
      }
      if (box(el) && body.children.length > 1 && splitBox(el)) continue;      // a long score starts here and goes on
      if (body.children.length > 1) {                  // it goes to the next page, with the heading that belongs to it
        const move = [el];
        el.remove();
        while (body.lastElementChild && body.lastElementChild.hasAttribute("data-keep") && body.children.length > 0) { move.unshift(body.lastElementChild); body.lastElementChild.remove(); }
        if (!body.children.length) { pages.pop().remove(); }
        body = newPage();
        body.append(...move);
        if (el._words && !el._moved && !fits()) { el._moved = true; el.remove(); queue.unshift(el); continue; }      // too long even for a page of its own: split it there
      }
      if (!fits() && box(el)) splitBox(el);
    }
    stage.classList.remove("paging");
    pages.forEach((page, i) => {
      page.querySelector(".book-no").textContent = `${i + 1}`;
      for (const b of page.querySelectorAll(".book-flip")) b.onclick = () => flip(Number(b.dataset.flip));
    });
  };
  const first = (page) => Number(page.querySelector("[data-block]")?.dataset.block || 0);

  // What the board shows. The block of the text it belongs to is marked "on the board".
  const mark = () => {
    const o = panel.owner;
    for (const x of stage.querySelectorAll(".book-game.onboard, .book-line.onboard, .book-puzzle.onboard")) x.classList.remove("onboard");
    if (!o) return;
    const sel = o.kind === "game" ? `.book-game[data-game="${o.id}"]` : o.kind === "side" ? `.book-line[data-side="${o.k}"]` : `.book-puzzle[data-puzzle="${o.k}"]`;
    for (const x of stage.querySelectorAll(sel)) x.classList.add("onboard");
    for (const x of stage.querySelectorAll(".book-mv.on")) x.classList.remove("on");
    const ply = o.at;
    if (ply) for (const x of stage.querySelectorAll(o.kind === "game" ? `.book-mv[data-ex="${o.id}"][data-ply="${ply}"]` : o.kind === "side" ? `.book-mv[data-side="${o.k}"][data-ply="${ply}"]` : "none")) x.classList.add("on");
  };
  panel.changed = () => { mark(); hearMark(); };
  // The first thing on the open page that has a position decides what the board shows.
  const pick = () => {
    const page = pages[cur];
    if (!page) return;
    if (hearing() && panel.owner && panel.owner.kind !== "puzzle") return;       // the voice says what the board shows
    const el = page.querySelector(".book-game, .book-line, .book-puzzle, [data-pic]");
    let owner = null;
    if (el && el.matches(".book-game")) owner = examples.get(el.dataset.game);
    else if (el && el.matches(".book-line, [data-pic]")) owner = sideLine(Number(el.dataset.side ?? el.dataset.pic));
    else if (el) owner = puzzleOwners[Number(el.dataset.puzzle)];
    else { const of = page.querySelector("[data-of]"); if (of) owner = examples.get(of.dataset.of); }
    if (!owner || (hearing() && owner.kind === "puzzle")) { if (!panel.owner || hearing()) { const g = examples.values().next().value; if (g) panel.use(g); else if (sides.length) panel.use(sideLine(0)); else if (hearing()) panel.use(bookStill(panel)); } pace(page, null); return; }
    if (owner.kind === "game" && panel.owner && panel.owner.kind === "side" && panel.owner.game === owner) return;       // a side line of this game stays open
    if (!(owner === panel.owner || (owner.kind === "side" && panel.owner && panel.owner.kind === "side" && panel.owner.k === owner.k))) panel.use(owner);
    // The board follows the story forward: turning the page shows the first move on it that is
    // further on than the board, and never jumps back to an earlier position by itself.
    if (owner.kind === "game") {
      const ahead = [...page.querySelectorAll(`.book-mv[data-ex="${owner.id}"]`)].map((x) => Number(x.dataset.ply)).find((n) => n > owner.at);
      // Silent reading: stand just before the first move the page names; pace() plays it when you get there.
      if (ahead && !bookReading) { if (ahead - 1 > owner.at) owner.go(ahead - 1); else owner.draw(); }
      else owner.draw();
    }
    pace(page, owner);
  };
  // While you read a page, the board plays that page's moves by itself, at a tempo set by how
  // many words the page has, so the last move is on the board a little before you finish it.
  // Touching the board, Listen or turning the page stops it. It never loops.
  let paceTimer = 0;
  const stopPace = () => { clearTimeout(paceTimer); paceTimer = 0; };
  const pace = (page, owner) => {
    stopPace();
    if (bookEditing || hearing()) return;
    if (!bookReading && !reader.on && [...page.querySelectorAll("[data-para]")].some((x) => paraCues[Number(x.dataset.para)])) { goAlong(page.querySelector("[data-para] .w")); return; }
    if (bookReading || !owner || !owner.go || owner.kind === "puzzle") return;
    if (reader.on) return;
    if (owner.kind === "side" && !owner.ucis.length) { pictures(page); return; }
    let to = 0;
    if (owner.kind === "game") {
      const plies = [...page.querySelectorAll(`.book-mv[data-ex="${owner.id}"]`)].map((x) => Number(x.dataset.ply));
      for (const box of page.querySelectorAll(`[data-para][data-of="${owner.id}"]`)) {
        const s = story[Number(box.dataset.para)];
        if (s) for (const x of box.querySelectorAll(".w[data-w]")) plies.push(s.plies[Number(x.dataset.w)]);
      }
      to = page.querySelector(`.book-game[data-game="${owner.id}"]`) ? owner.ucis.length : Math.max(0, ...plies);
    } else if (owner.kind === "side" && page.querySelector(`.book-line[data-side="${owner.k}"]`)) to = owner.ucis.length;
    const steps = to - owner.at;
    if (steps < 1) return;
    const body = page.querySelector(".book-body");
    if (!body) return;
    // Walk the page's words in order; a move named in the text is reached when the reader reaches it.
    let words = 0, told = -1;
    const said = [];
    const walk = (node) => {
      if (node.nodeType === 3) { words += node.textContent.split(/\s+/).filter(Boolean).length; return; }
      if (node.nodeType !== 1 || node.classList.contains("book-score")) return;
      if (node.classList.contains("book-mv") && (owner.kind === "game" ? node.dataset.ex === owner.id : node.dataset.side === String(owner.k))) said.push([Number(node.dataset.ply), words]);
      // A move the text tells in words is reached when the reader gets to it, as the voice does.
      else if (owner.kind === "game" && node.classList.contains("w")) {
        const box = node.closest("[data-para]"), s = box && story[Number(box.dataset.para)];
        const ply = s && s.of === owner.id ? s.plies[Number(node.dataset.w)] : -1;
        if (ply >= 0 && ply !== told) { if (told >= 0 || ply > owner.at) said.push([ply, words]); told = ply; }
      }
      for (const c of node.childNodes) walk(c);
    };
    walk(body);
    const read = (words / readSpeed()) * 60000 * 0.8;    // the last move lands at four fifths of the page
    // When each ply should be on the board: at its mention, or spread evenly between mentions.
    const marks = [[owner.at, 0], ...said.filter(([ply]) => ply > owner.at).sort((x, y) => x[0] - y[0]), [to, Math.max(words * 0.8, 1)]];
    const when = {};
    for (let i = 1; i < marks.length; i++) {
      const [p0, w0] = marks[i - 1], [p1, w1] = marks[i];
      for (let ply = p0 + 1; ply <= p1; ply++) when[ply] = when[ply] ?? (w0 + ((w1 - w0) * (ply - p0)) / (p1 - p0)) / Math.max(words * 0.8, 1) * read;
    }
    const began = Date.now();
    const next = () => {
      const ply = owner.at + 1;
      return Math.max((when[ply] ?? 0) - (Date.now() - began), 1800);   // never faster than one move every 1.8 s
    };
    const tick = () => {
      if (panel.owner !== owner || !stage.isConnected || owner.at >= to || (owner.free && owner.free.length)) { paceTimer = 0; return; }
      owner.go(owner.at + 1);
      paceTimer = owner.at < to ? setTimeout(tick, next()) : 0;
    };
    paceTimer = setTimeout(tick, next());
  };
  // What was set for the board at a word (bookedits.js) goes before everything the text says by itself.
  // tellCue puts it up, and says if there is any; when it ends, the board goes back to the text (leaveCue).
  const cueOf = (span) => {
    const box = span && span.closest("[data-para]"), n = box ? Number(box.dataset.para) : -1;
    const at = n >= 0 && bookEdits.cueAt(paraCues[n], paraRaw[n], Number(span.dataset.w));
    return at ? { ...at, key: `${n}:${at.k}` } : null;
  };
  const tellCue = (span) => {
    const at = cueOf(span), o = panel.owner;
    if (!at) return false;
    if (o && o.kind === "cue" && o.key === at.key) return true;
    clearTimeout(followTimer); followTimer = 0;
    panel.board._marks = []; panel.board._vis = ""; reader.sent = null;
    panel.use(bookCue(at.cue, at.key, o && o.kind === "cue" ? o.was : o, panel));
    return true;
  };
  const leaveCue = () => {
    const o = panel.owner;
    if (!o || o.kind !== "cue") return false;
    if (o.was) panel.use(o.was);
    return true;
  };
  // Silent reading of a page with such words: the board goes with them at the reader's speed.
  const goAlong = (from) => {
    stopPace();
    const page = from && from.closest(".book-page");
    if (!page) return;
    const spans = [...page.querySelectorAll("[data-para] .w")], first = spans.indexOf(from), word = 60000 / readSpeed(), began = Date.now();
    let para = null, moved = 0;
    const turn = () => {
      const span = spans[first + Math.floor((Date.now() - began) / word)];
      paceTimer = 0;
      if (!span || reader.on || !stage.isConnected || pages[cur] !== page) return;
      paceTimer = setTimeout(turn, word);
      if (tellCue(span)) return;
      const box = span.closest("[data-para]"), n = Number(box.dataset.para), of = box.dataset.of, ex = of && examples.get(of), left = leaveCue();
      const fresh = left || para !== n;
      para = n;
      if (fresh && box.dataset.pic) picture(Number(box.dataset.pic));
      const told = story[n], want = told ? told.plies[Number(span.dataset.w)] : null;
      if (!ex || want === null || want === undefined) return;
      if (panel.owner !== ex) { if (fresh) { panel.use(ex); ex.go(want); } }
      else if (left && want !== ex.at) ex.go(want);
      else if (want > ex.at && Date.now() - moved > 900) { moved = Date.now(); ex.go(ex.at + 1); }
    };
    turn();
  };
  // The still diagram of a paragraph goes on the board.
  const picture = (k) => {
    const o = panel.owner;
    if (!(o && o.kind === "side" && o.k === k)) panel.use(sideLine(k));
  };
  // A page with several of them: each one goes on when the reader gets to its paragraph.
  const pictures = (page) => {
    const list = [];
    let words = 0;
    for (const el of page.querySelector(".book-body").children) {
      if (el.dataset.pic) list.push([Number(el.dataset.pic), words]);
      words += el.textContent.split(/\s+/).filter(Boolean).length;
    }
    const began = Date.now(), word = 60000 / readSpeed();
    let was = panel.owner;
    const turn = (i) => {
      if (i >= list.length) { paceTimer = 0; return; }
      paceTimer = setTimeout(() => {
        if (panel.owner !== was || !stage.isConnected || pages[cur] !== page) { paceTimer = 0; return; }      // the reader chose another board, or left
        picture(list[i][0]);
        was = panel.owner;
        turn(i + 1);
      }, Math.max(list[i][1] * word - (Date.now() - began), 1800));
    };
    turn(list.length && list[0][0] === panel.owner.k ? 1 : 0);
  };
  // How fast this reader reads, learned from the time spent on each page (words a minute).
  // A page flipped much faster than usual is skimmed, not read, and does not count.
  const SPEED = "chess-coach.book-wpm";
  const readSpeed = () => {
    let speed = 0;
    try { speed = Number(localStorage.getItem(SPEED)); } catch (e) { /* storage is switched off */ }
    return Math.min(Math.max(speed || 230, 120), 400);
  };
  let pageSince = Date.now(), pageWords = 0;
  const timePage = () => {
    const secs = (Date.now() - pageSince) / 1000, was = readSpeed();
    if (!hearing() && pageWords > 40 && secs > 8 && secs < 600) {
      const wpm = pageWords / (secs / 60);
      if (wpm < was * 2.5) { try { localStorage.setItem(SPEED, String(Math.round(was * 0.7 + Math.min(Math.max(wpm, 120), 400) * 0.3))); } catch (e) { /* private mode */ } }
    }
    pageSince = Date.now();
    pageWords = hearing() ? 0 : (pages[cur]?.querySelector(".book-body")?.textContent || "").split(/\s+/).filter(Boolean).length;
  };
  document.getElementById("book-panel")?.addEventListener("pointerdown", stopPace, true);
  // Pointing at a move in the text (or tapping it) puts the big board on that position.
  const point = (word) => {
    stopPace();
    if (word.dataset.ex) { const g = examples.get(word.dataset.ex); if (g) { panel.use(g); g.go(Number(word.dataset.ply)); } return; }
    if (word.dataset.side) { const k = Number(word.dataset.side); const o = panel.owner && panel.owner.kind === "side" && panel.owner.k === k ? panel.owner : sideLine(k); panel.use(o); o.go(Number(word.dataset.ply)); }
  };
  // Pointing at a square the text names ("e4", "d5") lights it on the big board.
  // What the sentence talks about, drawn over the board: who controls which squares (heat map)
  // and what is under attack (red arrows). It stays on while the moves change.
  const showVis = (v = "") => {
    if ((panel.board._vis || "") === v) return;
    panel.board._vis = v;
    bookVis(panel.board);
  };
  // The pieces the text names stay as they are and the others fade (bookVis): while the voice reads, for its
  // sentence; pointing at a square in the text does it for that square. When the text
  // sends a piece there ("the knight comes to f6") and the board has not just played that move, one arrow
  // shows which piece. Arrows from every piece that reaches the square come only with their board aid.
  const light = (name, pc = "", jump = true) => {
    const b = panel.board;
    b.querySelector(".book-arrow")?.remove();
    if (!name) { if (b._point) { b._point = null; bookVis(b); } return; }
    // If the game on the board has that piece going there, show the board right after that move.
    // When it stands there already ("the knight on c6"), the text is about this position: the board stays.
    const o = panel.owner;
    if (jump && pc && o && o.ucis && o.go) {
      const on = (i, sq) => (o.fen(i).split(" ")[0].replace(/\d/g, (d) => ".".repeat(d)).replace(/\//g, "")["abcdefgh".indexOf(sq[0]) + 8 * (8 - Number(sq[1]))] || "").toLowerCase();
      const hits = on(o.at, name) === pc ? [] : o.ucis.map((u, i) => (u.slice(2, 4) === name && on(i, u) === pc ? i + 1 : -1)).filter((i) => i > 0);
      const to = hits.find((i) => i >= o.at) || hits[hits.length - 1];
      if (to && to !== o.at) { if (o.take) o.take(0); o.go(to); }
    }
    if (!reader.on) { b._point = [[name, pc]]; bookVis(b); }
    const fen = b.dataset.fen, opt = bookShow();
    if (!fen) return;
    // White's arrows are blue, Black's red.
    const uci = opt.text && pc && bookArrow(fen, b.dataset.last, name, pc), at = uci && boardOf(fen)[uci.slice(0, 2)];
    const list = uci && uci !== (b.dataset.last || "").slice(0, 4) ? [[uci, at && at === at.toUpperCase() ? IDEA : THREAT]] : opt.aim ? bookReach(fen, name, pc) : [];
    if (!list.length) return;
    const grid = b.querySelector(".mini-board") || b;
    grid.insertAdjacentHTML("beforeend", `<svg class="mini-arrows book-arrow" viewBox="0 0 8 8" preserveAspectRatio="none">${list.map(([u, c]) => miniArrow(u, c, b.dataset.side === "b")).join("")}</svg>`);
  };
  stage.addEventListener("pointerover", (ev) => {
    if (ev.pointerType !== "mouse" || bookEditing) return;
    const word = ev.target.closest(".book-mv"), at = ev.target.closest(".book-sq"), w = ev.target.closest(".w");
    if (w && !reader.on) { if (cueOf(w)) { stopPace(); tellCue(w); return; } if (leaveCue()) stopPace(); showVis(w.dataset.v); }
    if (word) point(word);
    else if (at) light(at.dataset.sq, at.dataset.pc);
  });
  stage.addEventListener("pointerout", (ev) => { if (ev.target.closest(".book-sq") && !reader.on) light(null); });
  stage.addEventListener("click", (ev) => {
    if (bookEditing) return;                           // bookeditor.js has the taps
    const word = ev.target.closest(".book-mv"), at = ev.target.closest(".book-sq"), w = ev.target.closest(".w");
    if (reader.on && w) reader.from(w);
    if (w && !reader.on) { if (cueOf(w)) { stopPace(); tellCue(w); return; } leaveCue(); showVis(w.dataset.v); }
    if (word) { point(word); return; }
    if (at) { light(at.dataset.sq, at.dataset.pc); return; }
    if (w) return;
    const game = ev.target.closest(".book-game"), side = ev.target.closest(".book-line");
    if (game) { const g = examples.get(game.dataset.game); if (g && panel.owner !== g) { panel.use(g); g.go(g.at); } }
    else if (side) { const k = Number(side.dataset.side); if (!(panel.owner && panel.owner.k === k && panel.owner.kind === "side")) { const o = sideLine(k); panel.use(o); o.go(0); } }
  });
  // Read along: a voice reads the section (books/audio/<id>/<n>.mp3, made by tools/book_audio.py),
  // the word it is saying is marked, the page turns with it, and a move or square it names shows
  // on the board.
  const readBtn = document.getElementById("book-read");
  const reader = { on: false, audio: null, data: null, words: [], p: -1, w: -1, raf: 0, want: null, wantOf: null };
  // The board goes to the move the voice is at: forward one move at a time, quicker when it is far
  // behind; back, or very far ahead, at once. Your own moves on the board stay until you go back to the game.
  let followTimer = 0;
  const followTo = (ex, want, was) => {
    if (ex.free && ex.free.length) return;
    if (want < ex.at || was === null || want - was > 24) { clearTimeout(followTimer); followTimer = 0; if (want !== ex.at) ex.go(want); return; }
    const step = () => {
      followTimer = 0;
      if (panel.owner !== ex || !reader.on || !stage.isConnected || (ex.free && ex.free.length) || reader.wantOf !== ex.id || ex.at >= reader.want) return;
      ex.go(ex.at + 1);
      const behind = reader.want - ex.at;
      if (behind > 0) followTimer = setTimeout(step, Math.max(160, Math.min(450, 3000 / behind)));
    };
    if (!followTimer) step();
  };
  const said = () => {
    const a = reader.audio, d = reader.data;
    if (!a || !d) return;
    const t = a.currentTime;
    let p = 0;
    while (p + 1 < d.paras.length && d.paras[p + 1].s <= t) p++;
    if (reader.dom[p] < 0 && (chapter.gone || {})[d.paras[p].t]) {      // a text that was taken away: the voice goes on with the next one
      a.currentTime = p + 1 < d.paras.length ? d.paras[p + 1].s + 0.01 : a.duration || d.dur;
      return;
    }
    const times = d.paras[p].w;
    let w = 0;
    while (w + 1 < times.length && times[w + 1] <= t) w++;
    if (reader.words[p]) { const now = reader.words[p].findIndex((x) => x >= w); w = now < 0 ? reader.words[p].length - 1 : now; }      // the words were changed since the voice read them
    if (p === reader.p && w === reader.w) return;
    let began = p !== reader.p;
    reader.p = p; reader.w = w;
    for (const x of stage.querySelectorAll(".w.reading")) x.classList.remove("reading");
    const span = stage.querySelector(`[data-para="${reader.dom[p]}"] .w[data-w="${w}"]`);
    if (!span) return;
    span.classList.add("reading");
    const n = pages.indexOf(span.closest(".book-page"));
    if (n >= 0 && n !== cur) show(n, n > cur ? 1 : -1, !began);
    if (tellCue(span)) return;
    if (leaveCue()) began = true;
    showVis(span.dataset.v);
    const para = span.closest("[data-para]"), pic = para.dataset.pic, here = Number(para.dataset.para);
    // The moves that were not played, while the voice names them; after them the board is back where it was.
    const by = besides[here] && besides[here][w];
    if (by) {
      let o = panel.owner;
      if (!o || o.line !== by.line) {
        const game = o && (o.kind === "game" ? o : o.game);
        o = bookBranch({ fen: by.line.fens[0], fens: by.line.fens, moves: by.line.moves, me: (game && game.me) || by.line.me || panel.board.dataset.side || "w", cap: "", flip: by.line.flip, mark: by.line.mark || "" }, `by${here}`, game, panel);
        o.line = by.line; o.at = by.at;
        clearTimeout(followTimer); followTimer = 0;
        panel.use(o);
      } else if (o.at !== by.at) o.go(by.at);
    } else if (panel.owner && panel.owner.line) began = true;
    if (pic && w >= para._pic && (began || w === para._pic) && !by) picture(Number(pic));
    // A paragraph of an example puts that example on the board, so what the sentence names is there to see,
    // and the board plays the example's moves as the voice tells them.
    const of = para.dataset.of, ex = !by && !(pic && w >= para._pic) && of && examples.get(of), told = story[here];
    const want = told && told.of === of ? told.plies[w] : null;
    if (began && ex && panel.owner !== ex) { panel.use(ex); ex.go(want ?? 0); reader.want = ex.at; reader.wantOf = of; }
    else if (ex && want !== null && want !== undefined && panel.owner === ex && (reader.wantOf !== of || reader.want !== want)) {
      const was = reader.wantOf === of ? reader.want : null;
      reader.want = want; reader.wantOf = of;
      followTo(ex, want, was);
    }
    const mv = !told && !by && (span.querySelector(".book-mv") || (span.matches(".book-mv") ? span : null));
    if (mv) point(mv);
    // The pieces a sentence names stay as they are and the others fade when the voice names them, never
    // before. That stays until the sentence ends, and into the next one when that names pieces too, so the
    // board does not blink between two sentences.
    const raw = paraRaw[Number(para.dataset.para)];
    if (raw) {
      const end = (k) => /[.!?:]['”")]*$/.test(raw[k]) && !/^\d+\.+$/.test(raw[k]);
      let a = w; while (a > 0 && !end(a - 1)) a--;
      let b = w; while (b < raw.length - 1 && !end(b)) b++;
      const say = raw.slice(a, b + 1), all = [...sentenceMarks(say), ...sentenceNames(say)], marks = all.filter(([, , k]) => a + k <= w);
      const key = `${p}:${a}:${marks.length}`;
      if (reader.sent !== key) { reader.sent = key; if (marks.length || !all.length) { panel.board._marks = marks; bookVis(panel.board); } }
    }
  };
  // The author in the bar: he speaks while a sentence runs and closes his mouth in a pause, points at the
  // board when the voice moves a piece on it, shows two fingers at "two", and points at you after a
  // principle or a question. One still picture takes the place of another, nothing moves in between.
  const poseBox = poses && app.view.querySelector(".book-poses");
  const pose = { now: poses && poses.rest, at: 0, board: 0, count: 0, seen: null, talk: 0, calm: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches };
  const setPose = (name, now, quick = false) => {
    if (!poseBox || !name || name === pose.now || (!quick && now - pose.at < 450)) return;
    for (const img of poseBox.children) img.classList.toggle("on", img.dataset.pose === name);
    pose.now = name; pose.at = now;
  };
  const posing = () => {
    if (!poseBox) return;
    const now = performance.now(), a = reader.audio, d = reader.data;
    if (!reader.on || !a || !d || reader.p < 0 || !d.paras[reader.p]) return setPose(poses.rest, now, true);
    const t = a.currentTime, times = d.paras[reader.p].w;
    let w = 0;
    while (w + 1 < times.length && times[w + 1] <= t) w++;
    const next = w + 1 < times.length ? times[w + 1] : reader.p + 1 < d.paras.length ? d.paras[reader.p + 1].s : Infinity;
    const word = ((paraRaw[reader.dom[reader.p]] || [])[reader.w] || "");
    const span = stage.querySelector(".w.reading");
    if (!pose.calm) {
      const o = panel.owner, seen = o ? `${o.id || o.k}:${o.at}` : null;
      if (seen !== pose.seen) { if (pose.seen !== null) pose.board = now + 1500; pose.seen = seen; }
      if (span && (span.dataset.sq || span.matches(".book-mv") || span.querySelector(".book-mv"))) pose.board = Math.max(pose.board, now + 900);
      if (/^(two|both|twice|second)\b/i.test(word.replace(/^\W+/, ""))) pose.count = now + 1300;
      if (pose.board > now && poses.board) return setPose(poses.board, now, true);
    }
    if (t - times[w] > 0.7 && next - t > 0.2) {      // a pause: his mouth is closed
      const meant = /\?['”")]*$/.test(word) || (span && span.closest(".book-rule"));
      return setPose(!pose.calm && meant && poses.you ? poses.you : !pose.calm && t - times[w] > 2.6 && poses.idle ? poses.idle : poses.rest, now);
    }
    if (pose.calm) return setPose(poses.talk[0], now);
    if (pose.count > now && poses.count) return setPose(poses.count, now);
    if (poses.rule && span && span.closest(".book-rule")) return setPose(poses.rule, now);
    if (!poses.talk.includes(pose.now)) pose.talk = (pose.talk + 1) % poses.talk.length;
    setPose(poses.talk[pose.talk], now);
  };
  const tick = () => {
    if (seek && reader.audio && !reader.drag) { seek.value = reader.audio.currentTime; seekFace(); }
    if (!stage.isConnected) { reader.on = false; awake(false); if (reader.audio) reader.audio.pause(); return; }       // the reader left the book
    said();
    posing();
    if (reader.on) reader.raf = requestAnimationFrame(tick);
  };
  const setRead = (on) => {
    reader.on = on;
    if (!on) { clearTimeout(followTimer); followTimer = 0; }
    if (!on && !hearing() && panel.board._marks) { panel.board._marks = []; reader.sent = null; bookVis(panel.board); }
    if (on) stopPace();
    bookReading = on;
    readFace(on);
    awake(on);
    desk.classList.toggle("playing", on);
    if (!on) { const o = panel.owner; heardAt = o && o.kind === "game" ? `${o.id}:${o.at}` : null; }
    hearMark();
    stage.classList.toggle("reading-on", on);
    cancelAnimationFrame(reader.raf);
    if (on) reader.raf = requestAnimationFrame(tick);
    else if (reader.audio) reader.audio.pause();
    if (!on) posing();
  };
  // While the voice reads its button shows a pause sign, else a play sign.
  const goBtn = document.getElementById("book-go"), seek = document.getElementById("book-seek"), modeBtn = document.getElementById("book-mode");
  const readFace = (on) => {
    for (const [b, word] of [[readBtn, "Read it to me"], [goBtn, "Listen"]]) if (b) {
      b.innerHTML = on ? READ_ICON.pause : READ_ICON.play;
      b.setAttribute("aria-label", on ? "Pause" : word);
      b.setAttribute("aria-pressed", String(on));
    }
  };
  // A phone does not turn its screen off while the voice is telling what the board shows.
  let lock = null;
  const awake = async (on) => {
    try {
      if (!on && lock) { const l = lock; lock = null; await l.release(); }
      else if (on && navigator.wakeLock && (!lock || lock.released)) { lock = await navigator.wakeLock.request("screen"); if (!reader.on && lock) { lock.release(); lock = null; } }
    } catch (e) { /* the battery is low, or the page is out of sight */ }
  };
  // Where to start: a word that was tapped, or the first word of the open page.
  reader.from = (span) => {
    const d = reader.data, box = span && span.closest("[data-para]");
    if (!d || !box) return;
    const para = d.paras.find((x) => x.t === paraText[Number(box.dataset.para)]);
    if (!para) return;
    const to = reader.words[d.paras.indexOf(para)];
    reader.audio.currentTime = para.w[to ? to[Number(span.dataset.w)] : Number(span.dataset.w)] ?? para.s;
    reader.p = reader.w = -1;
    reader.wantOf = null;                              // from there the board goes straight to where the story is
  };
  const loadVoice = async () => {
    if (reader.data) return true;
    const base = `books/audio/${course.id}/${c + 1}`;
    try {
      const r = await fetch(`${base}.json?v=${V}`);
      if (!r.ok) throw new Error(String(r.status));
      const data = await r.json();
      if (reader.data) return true;
      reader.dom = data.paras.map((x) => paraText.indexOf(x.t));
      reader.words = reader.dom.map((n, i) => { const was = data.paras[i].t; return n < 0 || paraRaw[n].join(" ") === was ? null : bookEdits.align(was.split(" "), paraRaw[n]); });
      reader.data = data;
    } catch (e) { return false; }
    reader.audio = new Audio();
    reader.audio.preload = "none";
    reader.audio.src = `${base}.mp3?v=${V}`;
    if (seek) seek.max = reader.data.dur;
    reader.audio.onended = () => {
      setRead(false);
      reader.begun = false;                            // Play tells the section again
      sectionRead(c);
      const quiz = quizHere && !quizDone(course, ch.k);
      if (!stage.isConnected) return;
      if (hearing() && (plays.length || quiz)) { setMode("test", testFrom); return; }
      if (quiz) { show(pages.length - 1); return; }      // the quiz comes first
      if (!lastSection) { bookReading = true; showBook(course, questions, c + 1, 0); }
    };
    return true;
  };
  const noVoice = () => {
    for (const b of [readBtn, modeBtn]) if (b) b.disabled = true;
    if (readBtn) readBtn.setAttribute("aria-label", "No voice here yet");
    if (hearing()) setMode("read");
  };
  const startRead = async (from = null) => {
    if (!(await loadVoice())) { noVoice(); return false; }
    if (!stage.isConnected) return false;
    if (panel.owner && panel.owner.free && panel.owner.free.length) panel.owner.free = [];      // the book goes on from its own position
    if (hearing() && !from && reader.begun) from = toldAt();
    reader.p = reader.w = -1;
    reader.wantOf = null;                              // the board goes straight to where the story is
    reader.sent = null;
    if (from || !reader.begun) reader.from(from || pages[cur].querySelector("[data-para] .w"));
    reader.begun = true;
    setRead(true);
    const go = reader.go = (reader.go || 0) + 1;       // Pause and Play again before it has begun: the first try ends, the second goes on
    try { await reader.audio.play(); } catch (e) { if (go === reader.go) setRead(false); }
    return reader.on;
  };
  if (readBtn) readBtn.onclick = () => (reader.on ? setRead(false) : startRead());

  // ---- a book that is heard: the board, the moves in a row, and the coach
  const hearBox = document.getElementById("book-hear"), seqBox = document.getElementById("hear-seq"), sidesBox = document.getElementById("hear-sides");
  let heardAt = null, seqOf = "", sideTimer = 0;
  const seekFace = () => seek.style.setProperty("--at", `${(100 * seek.value) / (Number(seek.max) || 1)}%`);
  // Where the voice tells the position you went to by yourself: Play goes on from there. null: go on where it was.
  const toldAt = () => {
    const o = panel.owner, d = reader.data;
    if (!o || o.kind !== "game" || `${o.id}:${o.at}` === heardAt) return null;
    const now = reader.audio.currentTime, found = [];
    d.paras.forEach((para, i) => {
      const n = reader.dom[i], told = story[n];
      if (!told || told.of !== o.id) return;
      const map = reader.words[i];
      told.plies.forEach((ply, w) => { if (ply >= o.at && (w === 0 || told.plies[w - 1] !== ply)) found.push({ n, w, ply, t: para.w[map ? map[w] : w] ?? para.s }); });
    });
    if (!found.length) return null;
    if (!o.at) {                                       // the first position: where its example begins
      const i = blocks.findIndex((el) => el.dataset.of === o.id && el.dataset.para !== undefined);
      return i < 0 ? null : stage.querySelector(`[data-para="${blocks[i].dataset.para}"] .w`);
    }
    const ply = Math.min(...found.map((x) => x.ply)), at = found.filter((x) => x.ply === ply).sort((x, y) => Math.abs(x.t - now) - Math.abs(y.t - now))[0];
    // From the start of that sentence, when the board is about there already.
    const raw = paraRaw[at.n], plies = story[at.n].plies;
    let w = at.w;
    while (w > 0 && !/[.!?:]['”")]*$/.test(raw[w - 1])) w--;
    if (plies[w] < ply - 2) w = at.w;
    return stage.querySelector(`[data-para="${at.n}"] .w[data-w="${w}"]`);
  };
  // You go through the moves yourself: the voice waits, and the board is plain.
  const byHand = () => {
    clearTimeout(sideTimer);
    if (reader.on) setRead(false);
    panel.board._marks = [];
    panel.board._vis = "";
  };
  const hearMark = () => {
    const o = panel.owner;
    if (!hearing() || !hearBox || !o) return;
    if (o.kind === "game" || o.kind === "side" || o.kind === "still") {
      // A side line the voice tells in passing leaves the game's moves in the row.
      const key = `${o.kind}:${o.id ?? o.k}`;
      if (key !== seqOf && !(o.line && o.game)) {
        seqOf = key;
        const first = o.fen(0).split(" "), no = (i) => { const k = i + (first[1] === "b" ? 1 : 0), n = (Number(first[5]) || 1) + (k >> 1); return k % 2 ? (i ? "" : `${n}...`) : `${n}.`; };
        const sans = o.kind === "game" ? shown.find((l) => l.id === o.id).moves.map((m) => m.san) : o.kind === "side" ? o.item.moves.map((m) => m.san) : [];
        seqBox.innerHTML = sans.map((san, i) => `${no(i) ? `<i>${no(i)}</i>` : ""}<button data-ply="${i + 1}">${esc(san)}</button>`).join("");
        // The side lines of this game: the voice leaves them to you.
        if (o.kind === "game") sidesBox.innerHTML = sides.filter(({ k, item }) => sideOf.get(k) === o.id && item.moves.length).map(({ k, item }) => `<button class="book-switch" data-side="${k}">${esc(sanNo(item.fens ? item.fens[0] : item.fen, item.moves[0].san))}</button>`).join("");
        else if (!o.game) sidesBox.innerHTML = "";
        if (sidesBox.innerHTML && !sidesBox.querySelector("span")) sidesBox.insertAdjacentHTML("afterbegin", "<span>Side lines</span>");
      }
      for (const b of sidesBox.querySelectorAll("[data-side]")) b.setAttribute("aria-pressed", String(o.kind === "side" && Number(b.dataset.side) === o.k));
      const was = seqBox.querySelector(".on"), on = o.at && !(o.line && o.game) && !(o.free && o.free.length) ? seqBox.querySelector(`[data-ply="${o.at}"]`) : null;
      if (was !== on) { if (was) was.classList.remove("on"); if (on) on.classList.add("on"); }
      // The row goes along with the move, the page itself stays where it is.
      if (on) {
        const b = seqBox.getBoundingClientRect(), x = on.getBoundingClientRect();
        seqBox.scrollLeft += x.left + x.width / 2 - b.left - b.width / 2;
        seqBox.scrollTop += x.top + x.height / 2 - b.top - b.height / 2;
      } else if (!o.at) seqBox.scrollLeft = seqBox.scrollTop = 0;
    }
    document.getElementById("hear-note").textContent = reader.on ? "" : panel.note.textContent;
    if (!reader.on && !hearBox.querySelector(".ai-form :focus")) aiCoach.courseMoved(asked);
  };
  if (hearBox) {
    seqBox.onclick = (ev) => { const b = ev.target.closest("[data-ply]"), o = panel.owner && panel.owner.line && panel.owner.game || panel.owner; if (b && o && o.go) { byHand(); panel.use(o); o.go(Number(b.dataset.ply)); } };
    sidesBox.onclick = (ev) => {
      const b = ev.target.closest("[data-side]");
      if (!b) return;
      byHand();
      const o = sideLine(Number(b.dataset.side));
      panel.use(o);
      const play = () => { if (panel.owner !== o || !stage.isConnected || o.at >= o.ucis.length) return; o.go(o.at + 1); sideTimer = setTimeout(play, 1300); };
      sideTimer = setTimeout(play, 900);
    };
    goBtn.onclick = () => { clearTimeout(sideTimer); if (reader.on) setRead(false); else startRead(); };
    // Back, Next, the way back from a side line, and a move of your own: before the board does it, the voice stops.
    panel.box.addEventListener("click", (ev) => { if (hearing() && ev.target.closest("[data-step], .book-home, .book-board")) byHand(); }, true);
    seek.oninput = async () => {
      reader.drag = true;
      seekFace();
      if (!(await loadVoice())) return noVoice();
      reader.audio.currentTime = Number(seek.value);
      if (panel.owner && panel.owner.free) panel.owner.free = [];
      reader.begun = true;
      reader.p = reader.w = -1; reader.wantOf = null; reader.sent = null;
      said();
      const o = panel.owner;
      heardAt = o && o.kind === "game" ? `${o.id}:${o.at}` : null;
    };
    seek.onchange = () => { reader.drag = false; };
    // A question for the coach: the voice waits for the answer.
    hearBox.addEventListener("click", (ev) => { if (reader.on && ev.target.closest("#ai-coach button")) setRead(false); }, true);
    hearBox.addEventListener("focusin", (ev) => { if (reader.on && ev.target.closest("#ai-coach input")) setRead(false); });
  }
  // What the coach is told: the position on the board, the moves to it, and what the voice has just said about it.
  const asked = {
    spot() {
      const o = panel.owner, free = (o && o.free) || [], game = o && o.kind === "game" && shown.find((l) => l.id === o.id);
      const flip = o && o.item && o.item.flip;                // a threat: the same side moves twice, which is no game
      const start = o && o.fen ? o.fen(flip ? o.at : 0) : START, ucis = o && o.ucis && !flip ? [...o.ucis.slice(0, o.at), ...free] : [], sans = [];
      let fen = start, before = start;
      for (const u of ucis) { before = fen; sans.push(core.sanOf(fen, u)); fen = core.fenAfter(fen, [u]); }
      const me = (o && o.me) || course.side, next = game && !free.length ? game.moves[o.at] : null;
      return {
        id: `${course.id}/${o ? o.id ?? o.k : c}`, book: true, start, ucis, sans, fen, me, course: course.title, chapter: chapter.title, line: game ? game.name : "",
        shown: ucis.length && !free.length && !reader.on ? { san: sans[sans.length - 1], label: sanNo(before, sans[sans.length - 1]), mine: before.split(" ")[1] === me, note: heard() || (o.kind === "side" ? o.item.cap : "") } : null,
        next: next ? { san: next.san, uci: next.uci, mine: mineAt(game, o.at), note: noteFor(game, o.at) } : null, test: false,
      };
    },
  };
  // The last of what the voice said, up to its word.
  const heard = () => {
    const raw = reader.p >= 0 && reader.dom ? paraRaw[reader.dom[reader.p]] : null;
    return raw && panel.owner && panel.owner.kind === "game" && `${panel.owner.id}:${panel.owner.at}` === heardAt ? raw.slice(0, reader.w + 1).join(" ").slice(-560) : "";
  };
  const showCoachMarks = (list, fen) => {
    const b = panel.board;
    if (b.dataset.fen !== fen) return false;
    b.querySelectorAll(".book-marks").forEach((x) => x.remove());
    bookMarks(b, [...list.filter((m) => m.uci).map((m) => `arrow ${m.uci.slice(0, 4)}:${m.color === THREAT ? "r" : "b"}`), ...list.filter((m) => m.square).map((m) => `lit ${m.square}`)].join(" "), true);
    return true;
  };

  // Hear it, read it, or do the puzzles after it.
  const testFrom = blocks.findIndex((el) => el.matches(".book-play, .book-gate"));
  const dress = () => {
    desk.classList.toggle("hearing", hearing());
    app.view.querySelector(".book-bar").classList.toggle("hearing", hearing());
    desk.classList.toggle("bare", !hearing() && !examples.size && !sides.length && !puzzleOwners.length);      // a section with no position: the page alone
    panel.board._plain = hearing();
    if (readBtn) readBtn.hidden = mode !== "read";
    if (modeBtn) modeBtn.textContent = hearing() ? "Read" : "Listen";
    if (hearing() && !asked.ai) aiCoach.mountCourse(asked, { track: app.track, mark: showCoachMarks, say() {} });
  };
  const setMode = (to, block = null) => {
    mode = to;
    clearTimeout(sideTimer);
    at = block ?? first(pages[cur]);
    dress();
    seqOf = "";
    if (panel.owner && panel.owner.free) panel.owner.free = [];
    open0();
    hearMark();
    if (hearing()) loadVoice().then((ok) => { if (!ok && stage.isConnected) noVoice(); });
  };
  if (modeBtn) modeBtn.onclick = () => {
    const to = hearing() ? "read" : "hear", after = mode === "test";
    keepWay(to);
    setMode(to, after ? 0 : null);
    if (to === "hear" && !reader.on) { reader.begun = after ? false : reader.begun; startRead(); }
  };

  // `inside`: the voice runs over to this page in the middle of a paragraph, so the board stays with what it tells.
  const show = (n, dir = 0, inside = false) => {
    cur = Math.min(Math.max(n, 0), pages.length - 1);
    pages.forEach((page, i) => {
      const on = i === cur;
      page.classList.toggle("on", on);
      page.classList.remove("turn-on", "turn-back");
      if (on && dir) { void page.offsetWidth; page.classList.add(dir > 0 ? "turn-on" : "turn-back"); }
    });
    timePage();
    if (!inside || !panel.owner) pick();
    mark();
    const page = pages[cur];
    page.querySelector('[data-flip="-1"]').disabled = cur === 0 && c === 0;
    page.querySelector('[data-flip="1"]').disabled = cur + 1 >= pages.length && lastSection;
    try { localStorage.setItem(posKey, JSON.stringify({ c, i: first(pages[cur]) })); } catch (e) { /* private mode */ }
    if (lastSection && cur + 1 >= pages.length) sectionRead(c);
  };
  const flip = (dir, swiped = false) => {
    if (dir > 0 && swiped && app.mayTurn && !app.mayTurn()) return;       // the buttons ask by themselves (wall.js)
    const n = cur + dir;
    if (mode === "test" && n >= 0 && n < pages.length && dir < 0 && first(pages[n]) < testFrom) { setMode("hear", 0); return; }
    if (mode === "test" && n >= pages.length && !lastSection && !(quizHere && !quizDone(course, ch.k))) bookReading = true;      // on with the voice
    if (n >= pages.length) { sectionRead(c); if (quizHere && !quizDone(course, ch.k)) toQuiz(); else if (!lastSection) showBook(course, questions, c + 1, 0); return; }
    if (n < 0) { if (c > 0) showBook(course, questions, c - 1, "end"); return; }
    show(n, dir);
    if (reader.on) reader.from(pages[cur].querySelector("[data-para] .w"));          // the voice follows a page you turn
  };
  const pageOf = (i) => { let n = 0; pages.forEach((page, k) => { if (first(page) <= i) n = k; }); return n; };
  const toQuiz = () => { if (reader.on) setRead(false); bookQuiz(course, questions, ch, chs[ch.k + 1]); };
  stage.addEventListener("click", (ev) => { if (ev.target.closest("#book-gate-go")) toQuiz(); });
  const open0 = () => { lay(); hearLook(); show(at === "end" ? pages.length - 1 : pageOf(Number(at) || 0)); };
  // On a computer the author stands above the moves while you listen, and the board has the height he took in the bar.
  const hearLook = () => {
    if (!hearBox || !poseBox) return;
    const bar = app.view.querySelector(".book-bar"), beside = hearing() && desk.classList.contains("two");
    if (beside && poseBox.parentElement === bar) { hearBox.querySelector(".hear-top").prepend(poseBox); bar.classList.remove("talks"); }
    else if (!beside && poseBox.parentElement !== bar) { bar.prepend(poseBox); bar.classList.add("talks"); }
  };
  if (readBtn && !bookEditing && listens()) mode = testFrom >= 0 && (at === "end" || Number(at) >= testFrom) ? "test" : "hear";
  dress();
  open0();
  hearMark();
  if (hearing()) loadVoice().then((ok) => { if (!ok && stage.isConnected) noVoice(); });
  if (!desk.classList.contains("two")) {               // a phone: the board and the page fill the screen together
    const bar = document.querySelector(".book-bar");
    if (bar) window.scrollTo(0, Math.max(0, bar.getBoundingClientRect().top + window.scrollY - 6));
  }
  if (Array.from(document.fonts).some((face) => face.status === "loading")) document.fonts.ready.then(() => { if (stage.isConnected) { at = first(pages[cur]); open0(); } });

  if (bookEvents) bookEvents();
  let wide = window.innerWidth, tall = window.innerHeight, timer = 0;
  const onKey = (ev) => {
    if (!stage.isConnected) { bookEvents(); bookEvents = null; return; }
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey || (ev.target.closest && ev.target.closest("input, textarea, select"))) return;
    if (hearing()) {
      const step = { ArrowRight: panel.next, ArrowLeft: panel.back, " ": ev.target.closest && ev.target.closest("button, a, summary") ? null : goBtn }[ev.key];
      if (step) { ev.preventDefault(); if (!step.disabled) step.click(); }
      return;
    }
    if (ev.key === "ArrowRight" || ev.key === "PageDown") { ev.preventDefault(); flip(1, true); }
    if (ev.key === "ArrowLeft" || ev.key === "PageUp") { ev.preventDefault(); flip(-1); }
  };
  const onSize = () => {
    if (!stage.isConnected) { bookEvents(); bookEvents = null; return; }
    if (window.innerWidth === wide && Math.abs(window.innerHeight - tall) < 90) return;      // a phone's address bar sliding away is not a new page size
    wide = window.innerWidth; tall = window.innerHeight;
    clearTimeout(timer);
    timer = setTimeout(() => { if (stage.isConnected) { at = first(pages[cur]); open0(); } }, 150);
  };
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", onSize);
  bookEvents = () => { document.removeEventListener("keydown", onKey); window.removeEventListener("resize", onSize); panel.stop(); reader.on = false; awake(false); clearTimeout(sideTimer); cancelAnimationFrame(reader.raf); if (reader.audio) reader.audio.pause(); };
  if (bookReading && readBtn) { bookReading = false; startRead(); } else bookReading = false;
  // The Edit button, for who may change the books.
  const again = () => showBook(book, questions, null, first(pages[cur]));
  bookEdits.mayEdit().then((yes) => {
    if (!yes || !stage.isConnected) return;
    if (!bookEditing) {
      const btn = document.createElement("button");
      btn.className = "btn secondary book-edit";
      btn.setAttribute("aria-label", "Edit this book");
      btn.innerHTML = `<svg class="book-read-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16.6V20h3.4L17.6 9.8l-3.4-3.4L4 16.6zM20.3 7.1a1 1 0 0 0 0-1.4l-2-2a1 1 0 0 0-1.4 0l-1.5 1.5 3.4 3.4 1.5-1.5z"/></svg>`;
      btn.onclick = () => { setRead(false); bookEditing = true; again(); };
      open.before(btn);
      return;
    }
    editorCode().then((m) => stage.isConnected && m.mount({
      course, chapter, panel, stage, desk, bar: app.view.querySelector(".book-bar"), toast: app.toast, again, relay: () => { at = first(pages[cur]); open0(); },
      close: () => { bookEditing = false; setRead(false); again(); },
      draw: (fen, side, last, mark) => { bookDraw(panel.board, fen, side, last); if (mark) bookMarks(panel.board, mark); },
      // What the board shows at a word by itself: its example's position there, or the picture beside the text.
      auto(span) {
        const box = span.closest("[data-para]"), n = Number(box.dataset.para), w = Number(span.dataset.w), g = examples.get(box.dataset.of), told = story[n];
        const raw = paraRaw[n];
        let from = w;
        while (from > 0 && !/[.!?:]['”")]*$/.test(raw[from - 1])) from--;
        if (g) return { game: g, ply: told ? told.plies[w] : g.at, side: panel.board.dataset.side || "w", words: raw.slice(from, w + 1), me: g.me };
        const o = box.dataset.pic ? sideLine(Number(box.dataset.pic)) : panel.owner && panel.owner.fen ? panel.owner : null;
        return { fen: o ? o.fen(o.at) : START, me: (o && o.me) || course.side, words: raw.slice(from, w + 1), mark: o && o.mark };
      },
      marksIn: sentenceMarks, item: (id) => byId.get(id) || sideItems.find((t) => t.id === id),
      recue: (span, cues) => { paraCues[Number(span.closest("[data-para]").dataset.para)] = cues; },
      words: (span) => paraRaw[Number(span.closest("[data-para]").dataset.para)],
      play: async (span) => { if (!readBtn || !(await startRead(span))) { bookEditing = false; goAlong(span); bookEditing = true; } },
      quiet: () => { stopPace(); if (reader.on) setRead(false); }, reading: () => reader.on || Boolean(paceTimer),
      home: pick,
    })).catch(() => app.toast("The editor could not load. Check your connection and try again.", true));
  });
  let x0 = null, y0 = 0;                               // a swipe across the page turns it
  stage.addEventListener("touchstart", (ev) => { x0 = ev.target.closest("button") ? null : ev.touches[0].clientX; y0 = ev.touches[0].clientY; }, { passive: true });
  stage.addEventListener("touchend", (ev) => {
    if (x0 === null) return;
    const dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) flip(dx < 0 ? 1 : -1, true);
  }, { passive: true });
}

// A board of squares for the book: the text lights them up, and they can be tapped.
function bookSquares(fen, side, last) {
  const lines = fen.split(" ")[0].split("/").map((line) => line.replace(/\d/g, (n) => " ".repeat(Number(n))));
  const cells = Array.from({ length: 64 }, (_, i) => {
    const row = i >> 3, col = i % 8, r = side === "b" ? 7 - row : row, c = side === "b" ? 7 - col : col;
    const sq = "abcdefgh"[c] + (8 - r), piece = PIECES[lines[r][c]];
    return `<div class="sq ${(row + col) % 2 ? "dark" : "light"}${last.includes(sq) ? " last" : ""}" data-sq="${sq}">${piece ? `<div class="piece">${piece}</div>` : ""}</div>`;
  });
  // The letters and numbers stand beside the board, where no piece covers them (style.css .book-rim).
  const rim = (of) => (side === "b" ? of.split("").reverse() : of.split("")).map((x) => `<span>${x}</span>`).join("");
  return `<div class="mini-board">${cells.join("")}</div><div class="book-rim ranks" aria-hidden="true">${rim("87654321")}</div><div class="book-rim files" aria-hidden="true">${rim("abcdefgh")}</div>`;
}

// The move that was just made is seen: its piece goes from its old square to the new one (and the rook with a king that castles).
function bookSlide(el, was, fen, [from, to]) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const old = boardOf(was), now = boardOf(fen), piece = old[from];
  if (!piece || now[from] || !now[to] || old[to] === now[to] || (now[to] !== piece && !/p/i.test(piece))) return;
  const go = (a, b) => {
    const p = el.querySelector(`[data-sq="${b}"] .piece`), one = el.querySelector(`[data-sq="${a}"]`);
    if (!p || !one || !p.animate) return;
    const x = one.getBoundingClientRect(), y = p.parentElement.getBoundingClientRect();
    p.style.zIndex = 4;
    p.animate([{ transform: `translate(${x.left - y.left}px, ${x.top - y.top}px)` }, { transform: "none" }], { duration: 320, easing: "ease-in-out" }).onfinish = () => { p.style.zIndex = ""; };
  };
  go(from, to);
  if (/k/i.test(piece) && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) { const right = to[0] === "g", r = to[1]; go(`${right ? "h" : "a"}${r}`, `${right ? "f" : "d"}${r}`); }
}

// A still board in `el` for `fen`, seen from `side`, with each square named in data-sq.
function bookDraw(el, fen, side, last = []) {
  const was = el.dataset.fen;
  el._point = null; el._keep = null;
  el.innerHTML = bookSquares(fen, side, []);
  if (was && last.length === 2 && el.dataset.side === side) bookSlide(el, was, fen, last);
  Object.assign(el.dataset, { fen, side, last: last.join("") });
  const grid = el.querySelector(".mini-board") || el;
  // The piece itself goes to its square (bookSlide). An arrow only for who has switched moving pictures off.
  if (last.length === 2) grid.insertAdjacentHTML("beforeend", `<svg class="mini-arrows book-last" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(last.join(""), BRANCH, side === "b")}</svg>`);
  bookVis(el);
}
// The look of the middlegame courses (Sebastian, 2026-12-30: no squares that light up; "some pieces get a little bit
// transparent ... that you did brilliantly"): the pieces it is about stay as they are, the others fade.
function bookFocus(el, squares) {
  const keep = new Set(squares), last = el.dataset.last || "";
  if (keep.size && last) keep.add(last.slice(2, 4));       // the piece that has just moved is always seen
  for (const sq of el.querySelectorAll(".sq[data-sq]")) sq.classList.toggle("off", keep.size > 0 && !keep.has(sq.dataset.sq));
}
// What a sentence has said so far, at each of its words, for the arrows that show it: "t" if it speaks of
// an attack or a threat, "c" if of what a piece covers, "s" if the part of the sentence with that word
// (up to a comma) names a square; then the kinds of piece named before that word ("the bishop attacks"),
// after it ("attacks the knight") and after "with" or "by" ("covers it with the bishop"); then the squares
// that part has named so far, before the verb ("the pawn on d4 attacks") and after it ("... the knight on
// c5"). A question or a sentence that only supposes ("if", "would", "Shall I ...?") draws nothing. The
// board shows only what the voice has said: each word adds to its sentence when it is read.
const THREAT_WORDS = /^(attack\w*|threat\w*|win|wins|winning|hang\w*|fork\w*|pin|pins|pinned|pinning|trap\w*|danger\w*|undefended|unprotected|loose)$/i;
const COVER_WORDS = /^(cover\w*|control\w*|guard\w*|protect\w*|defend\w*|watch\w*|aim\w*|eye\w*|rak\w*|sweep\w*|command\w*|bear|bears|bearing|hit|hits|x-ray\w*|pin\w*|attack\w*|see|sees)$/i;
const SUPPOSE_WORDS = /^(if|would|could|might|unless|suppose|imagine|should|shall|wouldnt|couldnt)$/i;
const PIECE_LETTER = { knight: "n", knights: "n", bishop: "b", bishops: "b", rook: "r", rooks: "r", queen: "q", queens: "q", king: "k", pawn: "p", pawns: "p" };
function sentenceVis(raw) {
  const out = [], square = (w) => (w.match(/^[("“]*([a-h][1-8])[.,;:!?)”"]*$/) || [])[1];
  const bare = (w) => w.replace(/[^A-Za-z]/g, "");
  let from = 0;
  while (from < raw.length) {
    let to = from;
    while (to < raw.length - 1 && !/[.!?]["”)]*$/.test(raw[to])) to++;
    const words = raw.slice(from, to + 1).map(bare);
    const supposes = /\?["”)]*$/.test(raw[to]) || words.some((w) => SUPPOSE_WORDS.test(w)) || /^(had|were|never|avoid|dont)$/i.test(words[0] || "") || /^do$/i.test(words[0] || "") && /^not$/i.test(words[1] || "");
    // The verb and the part of the sentence it stands in.
    const at = supposes ? -1 : words.findIndex((w) => THREAT_WORDS.test(w) || COVER_WORDS.test(w)), verb = at < 0 ? -1 : from + at;
    const pause = (k) => /[,;:—]["”)]*$/.test(raw[k]);
    let cs = verb, ce = verb;
    if (verb >= 0) { while (cs > from && !pause(cs - 1)) cs--; while (ce < to && !pause(ce)) ce++; }
    const names = verb >= 0 && raw.slice(cs, ce + 1).some(square);
    const pre = new Set(), post = new Set(), by = new Set(), before = [], after = [];
    let flags = "";
    for (let k = from; k <= to; k++) {
      const w = words[k - from], kind = PIECE_LETTER[w.toLowerCase()];
      if (verb >= 0 && k >= verb && THREAT_WORDS.test(w) && !flags.includes("t")) flags += "t";
      if (verb >= 0 && k >= verb && COVER_WORDS.test(w) && !flags.includes("c")) flags += "c";
      if (kind) {
        if (verb < 0 || k < verb) pre.add(kind);
        else if (k > verb) { post.add(kind); if (/^(with|by)$/i.test(words[k - from - 1] || "") || /^(with|by)$/i.test(words[k - from - 2] || "")) by.add(kind); }
      }
      if (k >= cs && k <= ce && square(raw[k])) (k < verb ? before : after).push(square(raw[k]));
      out[k] = flags ? `${flags}${names ? "s" : ""}:${[...pre].join("")}:${[...post].join("")}:${[...by].join("")}|${before.join("")}/${after.join("")}` : "";
    }
    from = to + 1;
  }
  return out;
}

// Draw the pictures the board's _vis asks for (see sentenceVis) over the board `el`.
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
// Board aids. "text" = arrows for what the sentence talks about; the rest are extra pictures you
// switch on yourself. By default the board shows only what the text says, so a ring or a red square
// always means the text names it. (Saves made before v 2 had Loose pieces on by default: it goes off.)
const BOOK_AIDS = [
  ["text", "Text arrows"],
  ["aim", "Arrows to named squares"],
  ["danger", "Loose pieces"],
  ["heat", "Control"],
  ["count", "Attackers"],
  ["king", "King safety"],
  ["hits", "Captures & checks"],
  ["pins", "Pins"],
  ["reach", "Every piece's reach"],
];
const bookShow = () => {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("chess-coach.book-aids") || "{}"); } catch (e) { /* none */ }
  if (saved.v !== 2) delete saved.danger;
  return { text: true, aim: false, danger: false, heat: false, count: false, king: false, hits: false, pins: false, reach: false, ...saved, v: 2 };
};
const boardOf = (fen) => {
  const at = {};
  fen.split(" ")[0].split("/").forEach((row, r) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += Number(c); else at["abcdefgh"[f++] + (8 - r)] = c; } });
  return at;
};
// The far end of every line a piece on `sq` covers (one arrow per direction, one per knight jump).
function rays(cover, sq, white, knight) {
  const far = {};
  for (const [to, who] of Object.entries(cover)) {
    if (!who[white ? 0 : 1].includes(sq)) continue;
    const df = to.charCodeAt(0) - sq.charCodeAt(0), dr = Number(to[1]) - Number(sq[1]);
    const key = knight ? to : `${Math.sign(df)},${Math.sign(dr)}`, d = Math.max(Math.abs(df), Math.abs(dr));
    if (!far[key] || far[key][1] < d) far[key] = [to, d];
  }
  return Object.values(far).map(([to]) => sq + to);
}
const fat = (svg) => svg.replace('stroke-width="0.17"', 'stroke-width="0.24"').replace('opacity="0.92"', 'opacity="0.7"');
const thin = (svg) => svg.replace('stroke-width="0.17"', 'stroke-width="0.1"').replace('opacity="0.92"', 'opacity="0.55"');
// The squares and pieces a sentence names: "e4" -> a square; "the e4 pawn", "the knight on c6" -> a piece.
// Each one as [square, piece or "", the number of the word that names it].
const PIECE_WORD = { knight: "n", bishop: "b", rook: "r", queen: "q", king: "k", pawn: "p" };
function sentenceMarks(raw) {
  const out = [], word = (t) => (t || "").toLowerCase().replace(/[^a-z-]/g, "");
  const piece = (t) => { const m = word(t).match(/^(knight|bishop|rook|queen|king|pawn)s?$/); return m ? PIECE_WORD[m[1]] : ""; };
  raw.forEach((t, k) => {
    const way = t.match(/^[("“]*([a-h][1-8])[-–]([a-h][1-8])[.,;:!?)”"']*$/);      // "then g2-g4"
    if (way) { out.push([way[1], "", k], [way[2], "", k]); return; }
    const m = t.match(/^[("“]*([a-h][1-8])(-pawn)?[.,;:!?)”"']*$/);
    if (!m || (!m[2] && /^[("“]*(\d+\.+|\.\.\.)?([KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x?[a-h]?[1-8]|O-O)[+#!?]*,?$/.test(raw[k - 1] || "") && /\d\.|[KQRBNO]/.test(raw[k - 1]))) return;     // "1.e4 e5": a move, not a square
    let pc = m[2] ? "p" : piece(raw[k + 1]);
    if (!pc && /^(on|at|from)$/.test(word(raw[k - 1]))) pc = piece(raw[k - 2]);
    out.push([m[1], pc, k]);
  });
  return out;
}

// The pieces a sentence names without a square, as [who, "", the number of the word]: "White's knight" "#n:w",
// "the black rooks" "#r:b", "the e-pawn" "#x:e", "the open d-file" "#f:d".
function sentenceNames(raw) {
  const out = [], bare = (t) => (t || "").toLowerCase().replace(/[’']s$/, "").replace(/[^a-z-]/g, "");
  raw.forEach((t, k) => {
    const w = bare(t), file = w.match(/^([a-h])-(pawn|file)s?$/), m = w.match(/^(knight|bishop|rook|queen|king|pawn)(s?)$/);
    if (file) out.push([`#${file[2] === "pawn" ? "x" : "f"}:${file[1]}`, "", k]);
    else if (m && /^(white|black)$/.test(bare(raw[k - 1])) && !/^(on|at|to|from|goes|comes|moves|takes)$/.test(bare(raw[k + 1]))) out.push([`#${PIECE_WORD[m[1]]}${m[2]}:${bare(raw[k - 1])[0]}`, "", k]);
  });
  return out;
}
const named = (who, at) => {
  const [, kind, many, of] = who.match(/^#(\w)(s?):(\w)$/) || [];
  if (kind === "f") return Object.keys(at).filter((s) => s[0] === of);
  if (kind === "x") return Object.keys(at).filter((s) => at[s].toLowerCase() === "p" && s[0] === of);
  const list = Object.keys(at).filter((s) => at[s] === (of === "w" ? kind.toUpperCase() : kind));
  return many || list.length === 1 ? list : [];        // "White's pawn", with five of them: the text says which one
};

function bookVis(el) {
  const fen = el.dataset.fen;
  if (!fen) return;
  const at = boardOf(fen), keep = new Set(el._keep || []);
  const dots = new Set();
  let cover = null;
  for (const [sq, pc] of [...(el._marks || []), ...(el._point || [])]) {
    if (sq[0] === "#") { for (const x of named(sq, at)) keep.add(x); continue; }
    if (at[sq]) { keep.add(sq); continue; }
    // An empty square gets a dot, and the pieces that bear on it stay as they are ("the knight on c6", not there
    // yet: only such a piece).
    dots.add(sq);
    try { cover = cover || core.coverage(fen); for (const x of [...cover[sq][0], ...cover[sq][1]]) if (!pc || at[x].toLowerCase() === pc) keep.add(x); } catch (e) { /* none */ }
  }
  for (const u of bookArrows(el)) for (const x of [u.slice(0, 2), u.slice(2, 4)]) if (at[x]) keep.add(x);
  // A picture with several arrows, while it is heard: the one the voice is at, never all of them together.
  const drawn = el._plain ? [...el.querySelectorAll(".book-marks [data-arrow]")] : [];
  if (drawn.length > 1) {
    const say = (el._marks || []).map(([sq]) => sq).reverse(), of = (g) => { const i = say.findIndex((sq) => g.dataset.arrow.includes(sq)); return i < 0 ? 99 : i; };
    const one = drawn.reduce((a, b) => (of(b) < of(a) ? b : a));
    for (const g of drawn) g.style.display = g === one ? "" : "none";
  }
  const was = el._dots || new Set();
  for (const x of el.querySelectorAll(".book-spot")) if (!dots.has(x.parentElement.dataset.sq)) x.remove();
  for (const sq of dots) {
    const box = el.querySelector(`.sq[data-sq="${sq}"]`);
    if (box && !box.querySelector(".book-spot")) box.insertAdjacentHTML("beforeend", `<i class="book-spot${was.has(sq) ? " still" : ""}"></i>`);
  }
  el._dots = dots;
  bookFocus(el, keep);
}
// The arrows for what the sentence says, and the board aids that are switched on. Returns the arrows of the sentence.
function bookArrows(el) {
  const told = [];
  for (const x of el.querySelectorAll(".book-heat, .book-threat, .book-cover, .book-danger, .book-count, .book-kz, .book-aid")) x.remove();
  const [head = "", named = ""] = (el._vis || "").split("|"), [flags = "", pre = "", post = "", by = ""] = head.split(":"), fen = el.dataset.fen, opt = el._plain ? { text: bookShow().text } : bookShow();
  let cover;
  try { cover = core.coverage(fen); } catch { return told; }
  const pieceAt = boardOf(fen), kind = (s) => (pieceAt[s] || "").toLowerCase();
  const isWhite = (s) => pieceAt[s] === pieceAt[s].toUpperCase();
  const flipped = el.dataset.side === "b", grid = el.querySelector(".mini-board") || el;
  const box = (sq) => el.querySelector(`[data-sq="${sq}"]`);
  const svg = (cls, arrows) => arrows.length && grid.insertAdjacentHTML("beforeend", `<svg class="mini-arrows ${cls}" viewBox="0 0 8 8" preserveAspectRatio="none">${arrows.join("")}</svg>`);
  // Loose pieces, when switched on: a thin red ring on a piece that can be taken for free, or by a cheaper piece.
  if (opt.danger) for (const [sq, c] of Object.entries(pieceAt)) {
    const white = isWhite(sq), them = cover[sq][white ? 1 : 0], us = cover[sq][white ? 0 : 1];
    if (!them.length) continue;
    if (kind(sq) === "k") continue;
    const cheap = Math.min(...them.map((s) => WORTH[kind(s)]));
    if (!us.length || cheap < WORTH[c.toLowerCase()]) box(sq)?.insertAdjacentHTML("beforeend", `<i class="book-danger"></i>`);
  }
  // Control: a heat map, blue where White has more pieces on a square, red where Black has.
  if (opt.heat) {
    for (const sq of el.querySelectorAll(".sq[data-sq]")) {
      const [w, b] = cover[sq.dataset.sq].map((x) => x.length), net = w - b;
      if (!w && !b) continue;
      const a = Math.min(0.16 + 0.12 * Math.abs(net), 0.6);
      const bg = net > 0 ? `rgba(66,135,210,${a})` : net < 0 ? `rgba(209,82,75,${a})` : "rgba(150,90,190,0.32)";
      sq.insertAdjacentHTML("afterbegin", `<i class="book-heat" style="background:${bg}"></i>`);
    }
  }
  // King safety: the squares around each king, redder the more enemy pieces bear on them.
  if (opt.king) {
    for (const [sq] of Object.entries(pieceAt).filter(([s]) => kind(s) === "k")) {
      const white = isWhite(sq), f = sq.charCodeAt(0), r = Number(sq[1]);
      for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
        const to = String.fromCharCode(f + df) + (r + dr);
        if (!cover[to]) continue;
        const n = cover[to][white ? 1 : 0].length;
        box(to)?.insertAdjacentHTML("afterbegin", `<i class="book-kz" style="background:${n ? `rgba(209,82,75,${Math.min(0.18 + 0.14 * n, 0.6)})` : "rgba(110,180,120,0.22)"}"></i>`);
      }
    }
  }
  // Attackers: on each piece, how many enemy pieces attack it (red) and how many friends defend it (blue).
  if (opt.count) {
    for (const sq of Object.keys(pieceAt)) {
      const white = isWhite(sq), them = cover[sq][white ? 1 : 0].length, us = cover[sq][white ? 0 : 1].length;
      if (!them && !us) continue;
      box(sq)?.insertAdjacentHTML("beforeend", `<i class="book-count">${them ? `<b class="a">${them}</b>` : ""}${us ? `<b class="d">${us}</b>` : ""}</i>`);
    }
  }
  // Captures & checks the side to move has now, as thin arrows.
  if (opt.hits) {
    const side = fen.split(" ")[1], out = [];
    let moves = [];
    try { moves = core.legalMoves(fen); } catch { moves = []; }
    for (const u of moves) {
      let check = false;
      try { check = core.inCheck(core.fenAfter(fen, [u])); } catch { check = false; }
      if (pieceAt[u.slice(2, 4)] || check) out.push(thin(miniArrow(u.slice(0, 4), check ? SPOT : side === "w" ? IDEA : THREAT, flipped)));
    }
    svg("book-aid", out.slice(0, 16));
  }
  // Pins: a line from the pinning piece through the pinned one to the king behind it.
  if (opt.pins) {
    const out = [];
    for (const [sq, c] of Object.entries(pieceAt)) {
      const k = c.toLowerCase();
      if (!"brq".includes(k)) continue;
      const dirs = [...(k !== "b" ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : []), ...(k !== "r" ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [])];
      for (const [df, dr] of dirs) {
        let f = sq.charCodeAt(0) + df, r = Number(sq[1]) + dr, first = null;
        while (f >= 97 && f <= 104 && r >= 1 && r <= 8) {
          const to = String.fromCharCode(f) + r;
          if (pieceAt[to]) {
            if (!first) { if (isWhite(to) === isWhite(sq)) break; first = to; }
            else { if (kind(to) === "k" && isWhite(to) !== isWhite(sq) || WORTH[kind(to)] > WORTH[kind(first)] && isWhite(to) !== isWhite(sq)) out.push(miniArrow(sq + to, isWhite(sq) ? IDEA : THREAT, flipped)); break; }
          }
          f += df; r += dr;
        }
      }
    }
    svg("book-aid", out);
  }
  // Every piece's reach: all lines every piece covers. Busy, so only when asked for.
  if (opt.reach) {
    const out = [];
    for (const sq of Object.keys(pieceAt)) if (kind(sq) !== "k" && kind(sq) !== "p") for (const u of rays(cover, sq, isWhite(sq), kind(sq) === "n")) out.push(thin(miniArrow(u, isWhite(sq) ? IDEA : THREAT, flipped)));
    svg("book-aid", out);
  }
  if (!opt.text) return told;
  // What the sentence has said so far, in one arrow at most, none that the last move's arrow
  // already shows, and none twice. A sentence that names a square draws nothing before the voice says it.
  const [here = "", there = ""] = named.split("/"), subject = here.match(/[a-h][1-8]/g) || [], objects = there.match(/[a-h][1-8]/g) || [];
  const sqs = [...subject, ...objects], last = (el.dataset.last || "").slice(0, 4), drawn = new Set([last]);
  if (!sqs.length && flags.includes("s")) return told;
  let room = 1;
  const add = (u, colour, out, look = (x) => x) => { if (room > 0 && !drawn.has(u)) { drawn.add(u); told.push(u); room--; out.push(look(miniArrow(u, colour, flipped))); } };
  // "The bishop covers ..." or "... covers it with the bishop": big arrows along the lines of THAT bishop:
  // the one that just moved, or the one that reaches the square the sentence names, or the only one there is.
  const cv = flags.includes("c") && (pre + by).replace(/[kp]/g, "");
  if (cv) {
    const of = Object.keys(pieceAt).filter((s) => cv.includes(kind(s)));
    let pick = of.filter((s) => s === last.slice(2, 4));
    if (!pick.length && sqs.length) pick = of.filter((s) => sqs.some((t) => t === s || cover[t] && cover[t][isWhite(s) ? 0 : 1].includes(s)));
    if (!pick.length && of.length === 1) pick = of;
    // With squares named, only the arrows to those squares; otherwise the two longest lines of that one piece.
    const to = (sq) => sqs.filter((t) => t !== sq && cover[t] && cover[t][isWhite(sq) ? 0 : 1].includes(sq));
    const far = (u) => Math.max(Math.abs(u.charCodeAt(2) - u.charCodeAt(0)), Math.abs(u.charCodeAt(3) - u.charCodeAt(1)));
    const out = [];
    for (const sq of pick.slice(0, 2)) {
      const list = sqs.length ? to(sq).map((t) => sq + t) : pick.length === 1 ? rays(cover, sq, isWhite(sq), kind(sq) === "n").sort((x, y) => far(y) - far(x)).slice(0, 2) : [];
      for (const u of list) add(u, isWhite(sq) ? IDEA : THREAT, out, fat);
    }
    svg("book-cover", out);
  }
  // "... attacks / threatens / wins ...": an arrow onto what the sentence names after the verb: a piece on
  // a square it names, from its attacker on a square named before the verb ("the pawn on d4 attacks"), or
  // of the kind named before it ("the bishop attacks"), or else its cheapest; or a piece of the kind named
  // after the verb that the piece which just moved now attacks. The most valuable one.
  if (flags.includes("t")) {
    const who = pre + by, prey = [...post].filter((k) => !by.includes(k)).join("");
    const attacker = (sq) => {
      const them = cover[sq][isWhite(sq) ? 1 : 0];
      const list = [them.filter((s) => subject.includes(s)), them.filter((s) => who.includes(kind(s))), them].find((x) => x.length) || [];
      return list.length ? list.reduce((m, s) => (WORTH[kind(s)] < WORTH[kind(m)] ? s : m)) : "";
    };
    const mover = last.slice(2, 4);
    let hits = [...new Set(objects)].filter((s) => pieceAt[s] && kind(s) !== "k" && attacker(s)).map((s) => [attacker(s), s]);
    if (!hits.length && pieceAt[mover]) hits = Object.keys(pieceAt).filter((s) => prey.includes(kind(s)) && kind(s) !== "k" && isWhite(s) !== isWhite(mover) && cover[s][isWhite(mover) ? 0 : 1].includes(mover)).map((s) => [mover, s]);
    const out = [];
    for (const [f, s] of hits.sort((x, y) => WORTH[kind(y[1])] - WORTH[kind(x[1])]).slice(0, 2)) add(f + s, THREAT, out);
    svg("book-threat", out);
  }
  return told;
}

// Every piece that covers `sq` or can move there (pawn pushes too), as [uci, colour] arrows.
function bookReach(fen, sq, pc = "") {
  let cover;
  try { cover = core.coverage(fen); } catch { return []; }
  const out = new Map();
  cover[sq][0].forEach((f) => out.set(f, IDEA));
  cover[sq][1].forEach((f) => out.set(f, THREAT));
  const parts = fen.split(" "), other = [parts[0], parts[1] === "w" ? "b" : "w", "-", "-", "0", parts[5] || "1"].join(" ");
  for (const f of [fen, other]) {
    let ok = [];
    try { ok = core.legalMoves(f); } catch { ok = []; }
    const colour = f.split(" ")[1] === "w" ? IDEA : THREAT;
    for (const u of ok) if (u.slice(2, 4) === sq && !out.has(u.slice(0, 2))) out.set(u.slice(0, 2), colour);
  }
  const at = boardOf(fen);
  return [...out].filter(([f]) => !pc || (at[f] || "").toLowerCase() === pc).slice(0, 4).map(([f, c]) => [f + sq, c]);
}

// The move to draw for a square the text names: the last move if it went there, else the
// one piece (of the kind named, if one is) that can go there now, for either side.
function bookArrow(fen, last, sq, pc) {
  const at = {};
  fen.split(" ")[0].split("/").forEach((row, r) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += Number(c); else at["abcdefgh"[f++] + (8 - r)] = c; } });
  const kind = (s) => (at[s] || "").toLowerCase();
  if (last && last.slice(2, 4) === sq && (!pc || kind(sq) === pc)) return last.slice(0, 4);
  if (at[sq] && (!pc || kind(sq) === pc)) return null;
  const parts = fen.split(" "), other = [parts[0], parts[1] === "w" ? "b" : "w", "-", "-", "0", parts[5] || "1"].join(" ");
  for (const f of [fen, other]) {
    let ok = [];
    try { ok = core.legalMoves(f).filter((u) => u.slice(2, 4) === sq && (!pc || kind(u.slice(0, 2)) === pc)); } catch { ok = []; }
    const froms = [...new Set(ok.map((u) => u.slice(0, 2)))];
    if (froms.length === 1 || (pc && froms.length)) return froms[0] + sq;
  }
  return null;
}
const sanNo = (fen, san) => `${Number(fen.split(" ")[5]) || 1}${fen.split(" ")[1] === "b" ? "..." : "."}${san}`;

// What a diagram of the book points at, drawn over the board: "lit d4 e4" lights squares, "ring c6" circles
// a piece, "arrow g1f3" draws an arrow, "dot" marks the midpoint of the board, "border" draws the line between
// the two halves. A square or an arrow may name its colour: "ring c6:r arrow g1f3:g" (blue without one).
// `calm` (a diagram of the book, the coach's answer): no square lights up. The pieces that are pointed at stay and the
// others fade; an empty square gets a small dot.
export const MARK_COLOURS = { b: IDEA, r: THREAT, g: "#3f9a4f", y: SPOT };
function bookMarks(board, mark, calm = false) {
  const grid = board.querySelector(".mini-board") || board, flip = board.dataset.side === "b", shapes = [];
  const at0 = calm ? boardOf(board.dataset.fen) : {}, keep = [];
  let kind = "";
  for (const w of mark.split(/\s+/)) {
    if (w === "lit" || w === "arrow" || w === "ring") { kind = w; continue; }
    if (w === "dot" || w === "border") { kind = ""; const el = document.createElement("i"); el.className = `book-${w}`; grid.append(el); continue; }
    const [, at, c] = w.match(/^((?:[a-h][1-8]){1,2})(?::([brgy]))?$/) || [], color = MARK_COLOURS[c || "b"];
    if (!at) continue;
    if (calm) keep.push(...[at.slice(0, 2), at.slice(2, 4)].filter((s) => at0[s]));
    if (calm && kind !== "arrow" && at0[at]) continue;
    if (kind === "arrow" && at.length === 4) { shapes.push(`<g data-arrow="${at}">${miniArrow(at, color, flip).replace('stroke-width="0.17"', 'stroke-width="0.24"')}</g>`); continue; }
    if (at.length !== 2) continue;
    const f = "abcdefgh".indexOf(at[0]), r = Number(at[1]), x = flip ? 7 - f : f, y = flip ? r - 1 : 8 - r;
    if (calm) shapes.unshift(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.13" fill="${color}" fill-opacity="0.85"/>`);
    else if (kind === "ring") shapes.unshift(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.44" fill="none" stroke="${color}" stroke-width="0.08"/>`);
    else if (kind === "lit" && c) shapes.unshift(`<rect x="${x + 0.03}" y="${y + 0.03}" width="0.94" height="0.94" fill="${color}" fill-opacity="0.42" stroke="${color}" stroke-width="0.05"/>`);
    else if (kind === "lit") board.querySelector(`[data-sq="${at}"]`)?.classList.add("book-lit");
  }
  if (shapes.length) grid.insertAdjacentHTML("beforeend", `<svg class="mini-arrows book-marks" viewBox="0 0 8 8" preserveAspectRatio="none">${shapes.join("")}</svg>`);
  if (calm) { board._keep = keep; bookVis(board); }
}

/**
 * The big board beside the book's pages. One owner at a time uses it: an example's game,
 * a side line or a puzzle. Each owner has kind, draw(), step(d), click(sq) and leave().
 */
function bookPanel(course, box) {
  const panel = {
    box,
    board: box.querySelector(".book-board"), tag: box.querySelector(".book-tag"), what: box.querySelector(".book-what"),
    home: box.querySelector(".book-home"), label: box.querySelector(".book-move"), note: box.querySelector(".book-note"),
    back: box.querySelector('[data-step="-1"]'), next: box.querySelector('[data-step="1"]'), memory: box.querySelector("[data-memory]"),
    owner: null, changed: () => {},
    use(o) {
      if (panel.owner === o) return;
      if (panel.owner) panel.owner.leave();
      panel.owner = o;
      box.dataset.kind = o.kind;
      o.draw();
    },
    // The bar above the board: what you are looking at, and the way back from a side line.
    head(kind, title, home) {
      panel.tag.textContent = kind;
      panel.what.textContent = title;
      panel.home.hidden = !home;
      panel.home.onclick = home || null;
    },
    say(text) {
      panel.note.textContent = text;
    },
    stop() { if (panel.owner) panel.owner.leave(); },
  };
  panel.back.onclick = () => panel.owner && panel.owner.step(-1);
  panel.next.onclick = () => panel.owner && panel.owner.step(1);
  let from = null;
  panel.board.onclick = (ev) => {
    const el = ev.target.closest(".sq"), o = panel.owner, told = panel.board.querySelector(".book-tried");
    if (told) told.remove();
    if (!el || !o || !o.wants || !o.wants()) return;
    const sq = el.dataset.sq;
    if (from && from !== sq) {
      const uci = from + sq;
      from = null;
      if (o.tryMove(uci, !!el.querySelector(".piece"))) return;
    }
    for (const x of panel.board.querySelectorAll(".sq.selected")) x.classList.remove("selected");
    if (from === sq || !el.querySelector(".piece")) { from = null; return; }
    from = sq; el.classList.add("selected");
  };
  panel.drawn = () => { from = null; };
  const aidsBtn = box.querySelector("[data-aids]");
  if (aidsBtn) aidsBtn.onclick = () => {
    const row = box.querySelector(".book-aids"), open = row.hidden;
    if (row.parentElement !== box) box.append(row);
    row.hidden = !open; aidsBtn.setAttribute("aria-expanded", String(open));
  };
  for (const b of box.querySelectorAll("[data-show-opt]")) b.onclick = () => {
    const opt = bookShow(); opt[b.dataset.showOpt] = !opt[b.dataset.showOpt];
    try { localStorage.setItem("chess-coach.book-aids", JSON.stringify(opt)); } catch (e) { /* storage is switched off or full */ }
    b.setAttribute("aria-pressed", String(opt[b.dataset.showOpt]));
    bookVis(panel.board);
  };
  // The example plays itself until you point at the board or touch it.
  box.addEventListener("pointermove", (ev) => { const o = panel.owner; if (o && o.auto && (ev.movementX || ev.movementY)) o.take(0); });
  box.addEventListener("pointerdown", () => { const o = panel.owner; if (o && o.auto) o.take(0); }, true);
  return panel;
}

/** An example's game on the big board: stepped with Back and Next, by the moves in the text, or by making the book's move. */
function bookGame(course, full, panel) {
  const n = full.moves.length;
  let timer = 0;
  const g = {
    kind: "game", me: full.me, id: full.id, name: full.name, moves: n, fen: (i) => fenAt(full, i), ucis: full.moves.map((m) => m.uci), at: 0, auto: false, touched: false,
    draw(miss = "") {
      panel.drawn();
      const at = g.at;
      if (g.free.length) {
        // Your own moves from the book's position: both sides are yours, "Back to the game" returns.
        const fens = [fenAt(full, at)];
        for (const u of g.free) fens.push(core.fenAfter(fens[fens.length - 1], [u]));
        const u = g.free[g.free.length - 1];
        bookDraw(panel.board, fens[fens.length - 1], full.me, squares(u));
        panel.head("Your moves", "", () => { g.free = []; g.draw(); });
        panel.label.textContent = sanNo(fens[fens.length - 2], core.sanOf(fens[fens.length - 2], u));
        panel.say("");
        panel.back.disabled = false; panel.next.disabled = true; panel.next.textContent = "›";
        panel.memory.hidden = true;
        panel.changed();
        return;
      }
      bookDraw(panel.board, fenAt(full, at), full.me, at ? squares(full.moves[at - 1].uci) : []);
      panel.head("The game", full.name, null);
      panel.label.textContent = at ? (g.auto ? moveNo(full, at - 1) : `${mineAt(full, at - 1) ? "Your move" : "Their move"} · ${moveNo(full, at - 1)}`) : `You are ${sideName(full.me)}`;
      const plan = at === n && full.plan ? full.plan.text : "";
      panel.say(g.auto ? "" : miss || (at ? [noteFor(full, at - 1), plan].filter(Boolean).join(" ") : ""));
      panel.back.disabled = at === 0;
      panel.next.disabled = false;
      panel.next.textContent = at === n ? "↺" : "›";
      panel.next.setAttribute("aria-label", at === n ? "Again" : "Next");
      panel.memory.hidden = true;
      panel.memory.onclick = () => { const k = known(full.id); if (!k) startLearn(course, [full]); else startReview(course, [full], k.d > Date.now()); };
      panel.changed();
    },
    free: [],
    step(d) { g.take(null); if (g.free.length) { if (d < 0) g.free.pop(); g.draw(); return; } g.at = d > 0 ? (g.at === n ? 0 : g.at + 1) : Math.max(0, g.at - 1); g.draw(); },
    go(k) { g.take(null); g.free = []; g.at = Math.min(Math.max(k, 0), n); g.draw(); },
    wants: () => true,
    tryMove(uci, onPiece) {
      g.take(null);
      const move = full.moves[g.at];
      if (!g.free.length && move && (move.uci.startsWith(uci) || (move.also || []).some((u) => u.startsWith(uci)))) { g.at += 1; g.draw(); return true; }
      // Any other legal move: try your own idea on the board, for either side.
      const fen = panel.board.dataset.fen, legal = core.legalMoves(fen).find((u) => u.startsWith(uci));
      if (legal) { g.free.push(legal); g.draw(); return true; }
      return false;
    },
    take(to) { const was = g.auto; g.touched = true; clearTimeout(timer); timer = 0; g.auto = false; if (was && to !== null) { g.at = to; g.draw(); } },
    play() {
      if (g.touched || g.auto || n < 2) { g.draw(); return; }
      g.auto = true; g.at = 0; g.draw();
      const tick = () => {
        if (!g.auto || panel.owner !== g || !panel.board.isConnected) { g.auto = false; return; }
        g.at = g.at === n ? 0 : g.at + 1;
        g.draw();
        timer = setTimeout(tick, g.at === n ? 2600 : 1500);
      };
      timer = setTimeout(tick, 1500);
    },
    leave() { if (g.auto) { clearTimeout(timer); timer = 0; g.auto = false; } },
  };
  return g;
}

/** A section without a position of its own, while it is heard: the pieces as a game starts. */
function bookStill(panel) {
  const o = {
    kind: "still", id: "start", at: 0, fen: () => START, ucis: [],
    draw() {
      panel.drawn();
      bookDraw(panel.board, START, "w");
      panel.head("", "", null);
      panel.label.textContent = ""; panel.say("");
      panel.back.disabled = panel.next.disabled = true;
      panel.changed();
    },
    step() {}, go() {}, wants: () => false, leave() {},
  };
  return o;
}

/** What was set for the board at a word: its moves play one after the other, then its arrows and circles come. `was`: what the board showed before. */
function bookCue(cue, key, was, panel) {
  const fens = bookEdits.fensOf(cue.fen, cue.moves), n = cue.moves.length, side = cue.side || "w";
  let timer = 0;
  const s = {
    kind: "cue", key, was, at: 0, fen: (i) => fens[i], ucis: cue.moves,
    draw() {
      panel.drawn();
      bookDraw(panel.board, fens[s.at], side, s.at ? squares(cue.moves[s.at - 1]) : []);
      if (s.at === n && cue.mark) bookMarks(panel.board, cue.mark);
      panel.label.textContent = "";
      panel.say("");
      panel.back.disabled = s.at === 0;
      panel.next.disabled = n === 0;
      panel.next.textContent = s.at === n && n ? "↺" : "›";
      panel.memory.hidden = true;
      panel.changed();
      clearTimeout(timer);
      if (s.auto && s.at < n) timer = setTimeout(() => { if (panel.owner !== s || !panel.board.isConnected) return; s.at += 1; s.draw(); }, s.at ? Math.max(380, Math.min(750, 3000 / n)) : 60);
    },
    auto: true,
    take() { s.auto = false; clearTimeout(timer); if (s.at < n) { s.at = n; s.draw(); } },
    step(d) { s.auto = false; s.at = d > 0 ? (s.at === n ? 0 : s.at + 1) : Math.max(0, s.at - 1); s.draw(); },
    wants: () => false,
    leave() { clearTimeout(timer); },
  };
  return s;
}

/** A side line from the text, on the big board. "Back to the game" returns to the example it belongs to. */
// "4.Rh4", and for Black's answer only the move.
const bookNo = (fen, san) => (fen.split(" ")[1] === "w" ? sanNo(fen, san) : san);
function bookBranch(item, k, game, panel) {
  const fens = item.fens || [item.fen];
  if (!item.fens) for (const m of item.moves) fens.push(core.fenAfter(fens[fens.length - 1], [m.uci]));
  const n = item.moves.length;
  let back = -1;                                       // the move of the game where the side line starts, if it starts in the game
  const s = {
    kind: "side", k, item, game, me: item.me, mark: item.mark, at: 0, fen: (i) => fens[i], ucis: item.moves.map((m) => m.uci),
    draw() {
      panel.drawn();
      bookDraw(panel.board, fens[s.at], item.me, s.at ? squares(item.moves[s.at - 1].uci) : []);
      if (item.mark) bookMarks(panel.board, item.mark, true);
      panel.head(n ? "Side line" : "Diagram", s.line ? item.moves.slice(0, s.at).map((m, i) => (i ? bookNo(fens[i], m.san) : sanNo(fens[i], m.san))).join(" ") : game ? "Not the game" : "", game ? () => { panel.use(game); game.go(back >= 0 ? back : game.at); } : null);
      panel.label.textContent = s.at ? sanNo(fens[s.at - 1], item.moves[s.at - 1].san) : n ? "Start of the side line" : "";
      panel.say(item.cap);
      panel.back.disabled = s.at === 0;
      panel.next.disabled = n === 0;
      panel.next.textContent = s.at === n && n ? "↺" : "›";
      panel.next.setAttribute("aria-label", s.at === n ? "Again" : "Next");
      panel.memory.hidden = true;
      panel.changed();
    },
    step(d) { s.at = d > 0 ? (s.at === n ? 0 : s.at + 1) : Math.max(0, s.at - 1); s.draw(); },
    go(ply) { s.at = Math.min(Math.max(ply, 0), n); s.draw(); },
    wants: () => false,
    leave() {},
  };
  if (game) {
    const key = (f) => f.split(" ").slice(0, 4).join(" ");
    for (let i = 0; i <= game.moves; i += 1) if (key(game.fen(i)) === key(item.fen)) { back = i; break; }
  }
  return s;
}

/**
 * The questions and puzzles of section c, in a chapter that runs from section `from` to `to`.
 * The file says which is which (z.k); a chapter where it does not: one or two questions, the rest puzzles.
 */
function bookTests(course, from, to, c) {
  const all = [];
  for (let i = from; i <= to; i++) for (const line of course.chapters[i].lines) for (const z of line.puzzles || []) all.push({ i, line, z });
  let asks = all.filter((x) => x.z.k === "ask"), plays = all.filter((x) => x.z.k === "play");
  if (!asks.length && !plays.length) {
    const mine = (x) => { const full = course.lines.find((l) => l.id === x.line.id); return full && mineAt(full, x.z.at); };
    const count = all.length >= 6 ? 2 : all.length >= 3 ? 1 : 0;
    asks = Array.from({ length: count }, (_, k) => all[Math.floor(((k + 0.5) * all.length) / count)]);
    // One that opens with the other side's move starts after it; one with no move of yours is a question.
    plays = all.filter((x) => !asks.includes(x)).map((x) => (mine(x) || x.z.n < 2 ? x : { ...x, z: { ...x.z, at: x.z.at + 1, n: x.z.n - 1 } }));
    asks = [...asks, ...plays.filter((x) => !mine(x))];
    plays = plays.filter(mine);
    if (plays.length > 8) plays = Array.from({ length: 8 }, (_, k) => plays[Math.floor(((k + 0.5) * plays.length) / 8)]);
  }
  return { asks: asks.filter((x) => x.i === c), plays: c === to ? plays : [] };
}

/**
 * The quiz at the end of a chapter (bookquiz.js), on the page of the daily quiz. When it is done the
 * next chapter is open.
 */
async function bookQuiz(course, questions, ch, next) {
  const list = chapterQuiz(course, ch);
  if (list.length < LEAST) return;
  const { runList } = await import("./dailyquiz.js?v=20261234b");
  const who = BOOKS[course.teacher], here = app.view.querySelector("#book-stage");
  if (!here) return;                                   // the book was left meanwhile
  window.scrollTo(0, 0);
  runList({ view: app.view, Board: app.Board, nav: () => app.setNav("books", { sub: course.id, name: course.title, deep: true, tries: ["quiz", `book/${course.id}/${ch.k}`] }), track: app.track, buzz: app.buzz || (() => {}), legalMoves: core.legalMoves,
    strip: `<div class="routine-strip"><b>${esc(ch.name)} · Quiz</b></div>`, face: `<span class="q-face course-face">${who ? `<img class="coach-card" src="${who.face}?v=${V}" alt="${esc(who.name)}">` : faceImg()}</span>` },
  list, ({ right, total }) => {
    const first = !quizDone(course, ch.k);
    quizPassed(course, ch.k, right, total);
    window.dispatchEvent(new CustomEvent("e4c5-section-read", { detail: { book: course.id, section: ch.to, quiz: true } }));      // the daily routine waits for it (app.js)
    const back = { name: "Back to the book", quiet: true, go: () => showBook(course, questions, ch.to, "end") };
    const say = [right === total ? "Every one right." : "", next && first ? `${next.name} is open.` : ""].filter(Boolean).join(" ") || (next ? "Done." : "That was the last chapter.");
    return { say, buttons: next ? [back, { name: "Next chapter", go: () => showBook(course, questions, next.from, 0) }] : [back] };
  });
}

/** A multiple choice question in the reading. The answer plays itself on the big board. */
function bookAsk(course, { line, z }, box, panel, k) {
  const full = course.lines.find((l) => l.id === line.id) || line, end = z.at + z.n;
  const note = box.querySelector(".book-note"), opts = box.querySelector(".book-opts");
  let timer = 0;
  const p = {
    kind: "puzzle", k, at: z.at,
    draw() {
      panel.drawn();
      bookDraw(panel.board, fenAt(full, p.at), full.me, p.at ? squares(full.moves[p.at - 1].uci) : []);
      panel.head("Question", "", null);
      panel.label.textContent = p.at > z.at ? moveNo(full, p.at - 1) : `You are ${sideName(full.me)}`;
      panel.say(p.at > z.at ? noteFor(full, p.at - 1) : "");
      panel.back.disabled = true; panel.next.disabled = true; panel.next.textContent = "›";
      panel.memory.hidden = true;
      panel.changed();
    },
    step() {}, go() {}, leave() { clearTimeout(timer); },
  };
  const play = () => { if (panel.owner !== p || p.at >= end) return; p.at += 1; p.draw(); timer = setTimeout(play, 1500); };
  opts.innerHTML = shuffled(z.o.map((x, i) => i)).map((i) => `<button class="quiz-opt" data-o="${i}"><span>${esc(z.o[i].t)}</span></button>`).join("");
  for (const b of opts.querySelectorAll(".quiz-opt")) b.onclick = () => {
    if (opts.classList.contains("done")) return;
    const i = Number(b.dataset.o), right = i === 0;
    opts.classList.add("done");
    for (const el of opts.querySelectorAll(".quiz-opt")) { el.disabled = true; if (el.dataset.o === "0") el.classList.add("right"); }
    if (!right) b.classList.add("wrong");
    logAttempt("book", `${course.id}/${full.id}.idea`, right);
    note.textContent = right ? "Right." : z.o[i].s || "Not quite.";
    panel.use(p);
    timer = setTimeout(play, 500);
  };
  box.addEventListener("click", () => { if (panel.owner !== p) panel.use(p); });
  return p;
}

const mates = (fen) => core.inCheck(fen) && !core.legalMoves(fen).length;

/** A puzzle at the end of the chapter: play the move on the big board, the other side answers by itself. */
function bookPuzzle(course, { line, z }, box, panel, k, count, onward) {
  const full = course.lines.find((l) => l.id === line.id) || line;
  const note = box.querySelector(".book-note"), show = box.querySelector("[data-show]"), hint = box.querySelector("[data-hint]"), on = box.querySelector("[data-on]");
  const end = z.at + z.n;
  let misses = 0, helped = false, timer = 0;
  const p = {
    kind: "puzzle", k, at: z.at,
    draw() {
      panel.drawn();
      bookDraw(panel.board, fenAt(full, p.at), full.me, p.at ? squares(full.moves[p.at - 1].uci) : []);
      panel.head("Puzzle", count, null);
      panel.label.textContent = p.at >= end ? "Solved" : `Your move · ${sideName(full.me)}`;
      panel.say("");
      panel.back.disabled = true; panel.next.disabled = true; panel.next.textContent = "›";
      panel.memory.hidden = true;
      panel.changed();
    },
    step() {},
    go() {},
    wants: () => p.at < end && mineAt(full, p.at),
    tryMove(uci) {
      const move = full.moves[p.at], fen = fenAt(full, p.at);
      if (move.uci.startsWith(uci) || (move.also || []).some((u) => u.startsWith(uci))) { play(); return true; }
      const can = core.legalMoves(fen).filter((u) => u.startsWith(uci)), mine = can.find((u) => u[4] === "q") || can[0];
      if (!mine) return false;
      if (/#$/.test(move.san) && mates(core.fenAfter(fen, [mine]))) { play(); return true; }      // another mate is as good
      misses += 1;
      p.draw();
      wrong(fen, mine, move.uci);
      return true;
    },
    leave() { clearTimeout(timer); timer = 0; reply(); },
  };
  // A wrong move: at once that it is not the one, then what is wrong with it. A move as good as the book's is no miss.
  const wrong = async (fen, uci, right) => {
    const at = p.at, no = (p.wrongs = (p.wrongs || 0) + 1), san = core.sanOf(fen, uci);
    note.textContent = `Not ${san}. Try again.`;
    const got = await lookAtTry(fen, uci, right);
    if (got && !got.mark && !got.slower) misses -= 1;
    if (!got || no !== p.wrongs || p.at !== at || panel.owner !== p || !note.isConnected) return;
    note.textContent = got.mark ? `Not ${san}. ${got.text} Try again.` : got.slower ? `${san} wins too, but there is a quicker mate. Try again.`
      : `${san} is good too. The book has another move in mind: try again.`;
    if (got.mark) panel.board.querySelector(".mini-board").insertAdjacentHTML("beforeend", `<svg class="mini-arrows book-tried" viewBox="0 0 8 8" preserveAspectRatio="none">${
      app.tryArrows(uci, got.reply).map((a) => miniArrow(a.uci, a.color, full.me === "b", a.dashed)).join("")}</svg>`);
  };
  const reply = () => { if (p.at < end && !mineAt(full, p.at)) p.at += 1; if (p.at >= end) solved(); };
  const solved = () => {
    if (!on.hidden || box.classList.contains("solved")) return;
    box.classList.add("solved");
    // The training log (and so the account's warehouse and "Your plan"): solved clean or not.
    logAttempt("book", `${course.id}/${full.id}`, !misses && !helped, { n: misses + 1 });
    show.parentElement.hidden = true;
    on.hidden = !onward;
    let last = end - 1;
    while (last > z.at && !mineAt(full, last)) last -= 1;
    note.textContent = ["Solved.", noteFor(full, last)].filter(Boolean).join(" ");
  };
  const play = () => {
    note.textContent = "";
    p.at += 1;
    panel.use(p);
    if (p.at >= end) solved();
    p.draw();
    if (p.at < end) timer = setTimeout(() => { timer = 0; reply(); if (panel.owner === p) p.draw(); }, 650);
  };
  box.addEventListener("click", (ev) => { if (!ev.target.closest("button") && panel.owner !== p) panel.use(p); });
  hint.onclick = () => {
    if (!p.wants()) return;
    helped = true;
    panel.use(p);
    const sq = panel.board.querySelector(`[data-sq="${full.moves[p.at].uci.slice(0, 2)}"]`);
    if (sq) sq.classList.add("book-lit");
  };
  show.onclick = () => { if (p.wants()) { helped = true; play(); } };
  on.onclick = () => onward && onward();
  return p;
}

// ------------------------------------------------------------ the board
function startLearn(course, lines) {
  if (!lines.length) return;
  app.track("course-learn");
  run = { course, home: course.home, lines, pos: 0, mode: "learn", results: [], seen: new Set(), intros: new Set() };
  quizReady(course.id);
  loadUnseen(course);
  showLine();
}

/** practice = the schedule is not touched (the lines are not due). */
function startReview(course, lines, practice = false) {
  if (!lines.length) return;
  app.track("course-review");
  run = { course, home: course.home, lines, pos: 0, mode: "review", practice, results: [], seen: new Set(), intros: new Set() };
  quizReady(course.id);
  showLine();
}

/**
 * One line of the daily routine (routine.js). A line you know is played from
 * memory, a new opening line is shown first and then played once from memory,
 * a tactics line is played as a puzzle with the coach's notes after your moves.
 * With `teach` (the routine's opening) every line goes the way a course teaches
 * it: shown move by move, then random parts, then the whole line from memory.
 * `hooks`: { stage, stages, label, hint(), ring, patient, ringAfter, slowAfter, quiet(), done(result) -> words, next(), teach }.
 * The tactics path adds `eyebrow` and `title` (what stands over the line) and `loose` (a line outside every course).
 * The Quest adds `top` (its own line over the board instead of the steps),
 * `memory` (from memory even when new) and `strict` (one try: the first wrong
 * move ends the line, and there is no "Show me"). `hintButton`: a Hint button beside "Show me".
 */
export function routineLine(deps, course, line, hooks) {
  app = deps;
  stop();
  const k = known(line.id), tactics = course.group === "tactics" || /tactics/i.test(course.kind || "");
  const teach = Boolean(hooks.teach && !tactics && !hooks.memory);
  const mode = teach ? "learn" : k || tactics || hooks.memory ? "review" : "learn";
  run = { course, lines: [line], pos: 0, mode, practice: !k || k.d > Date.now(), tactics, teach, results: [], seen: new Set(), intros: new Set(), routine: hooks };
  window.scrollTo(0, 0);
  quizReady(course.id);
  loadUnseen(course);
  showLine();
}

/**
 * A lesson on some lines of a course, opened from another page (the Openings
 * page): the new ones are taught, and when you know them all they are asked from
 * memory. `home` = { label, go, nav }: the button that ends the lesson, where it
 * leads, and the page it belongs to.
 */
export async function learnLines(deps, courseId, lineIds, home) {
  app = deps;
  stop();
  let course = null;
  try { course = await loadCourse(courseId); } catch (err) { course = null; }
  const lines = course ? lineIds.map((id) => course.lines.find((l) => l.id === id)).filter(Boolean) : [];
  if (!lines.length) { if (!course) app.toast("That line could not load. Check your connection and try again.", true); return home.go(); }
  const fresh = lines.filter((l) => !known(l.id));
  window.scrollTo(0, 0);
  if (fresh.length) startLearn(course, fresh);
  else startReview(course, lines, lines.every((l) => known(l.id).d > Date.now()));
  if (run) run.home = home;
}

// How many moves of `line` match a line of the course you have already learned.
function knownPrefix(course, line) {
  let best = 0;
  for (const other of course.lines) {
    if (other === line || other.start !== line.start || !known(other.id)) continue;
    let n = 0;
    while (n < line.moves.length && n < other.moves.length && line.moves[n].uci === other.moves[n].uci) n += 1;
    best = Math.max(best, n);
  }
  return best;
}

function showLine() {
  if (!run) return;
  if (run.pos >= run.lines.length) return summary();
  const { course } = run, line = run.lines[run.pos];
  const chapter = course.chapters[line.chapter];
  branchesOf(course, line);
  const o = { line, at: 0, tries: 0, slips: 0, phase: run.mode === "learn" && !run.again ? "step" : "play", prefix: knownPrefix(course, line), times: [], hints: 0 };
  run.current = o;
  app.setNav(null, { tries: ["lesson", `${course.id}/${line.id}`] });
  document.getElementById("app").dataset.view = "puzzle";
  app.view.innerHTML = `<div class="puzzle course-board${run.routine ? " routine-board" : ""}${run.routine && run.routine.top ? " tp-run" : ""}"><div class="stage">
    ${run.routine ? run.routine.top || routineStrip(run.routine) : `<div class="progress">
      <span class="eyebrow phase-top"></span>
      <div class="track"><i style="width:${(100 * run.pos) / run.lines.length}%"></i></div>
      <span class="label">${run.mode === "learn" ? "New line" : "Line"} ${run.pos + 1} of ${run.lines.length}</span>
    </div>`}
    <p class="category">${run.routine && run.tactics ? [run.routine.eyebrow, run.routine.label].filter(Boolean).map(esc).join(" · ")
      : `${esc(course.title)} · <span class="cat-chapter">${esc(chapter.title)}</span><b class="cat-line">${esc(line.name)}</b>`}</p>
    <div class="board-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    <p class="board-note" id="note"></p>
    </div><div class="side"><div class="scroll">
    <div class="card prompt" id="prompt">
      <p class="eyebrow" id="phase"></p>
      <h2>${run.routine && run.routine.title ? esc(run.routine.title) : run.routine && run.tactics ? `${line.me === "w" ? "White" : "Black"} to move` : esc(line.name)}</h2>
      <div class="course-coach" id="coach" hidden>
        <div class="course-who"><span class="q-face course-face">${teacherImg()}</span><p class="course-move" id="coach-move"></p></div>
        <p class="walk-say" id="say"></p>
        <p class="walk-say ai-said" id="say-ai" hidden></p>
        <ol class="plan-steps" id="plan-steps" hidden></ol>
        <div class="course-why" id="coach-why" hidden></div>
      </div>
      <p class="muted" id="so-far"></p>
    </div>
    <div id="result"></div>
    <div id="ai-coach"></div>
    </div><div class="dock"><div id="dock"></div></div></div></div>`;
  holdHeight(app.view.querySelector(".course-board"));
  app.Board.mount({ fen: line.start, legal: [], flipped: line.me === "b", last: null, interactive: false, onMove: played });
  meterFor(o);
  run.ask = { spot: () => spot(o) };
  aiCoach.mountCourse(run.ask, { track: app.track, mark: (list, fen) => app.Board.mark(list, fen), say: coachSays, onReady: () => lineTip(o) });
  if (o.phase === "step") step(o); else if (showsFirst()) showFirst(o); else play(o);
}

// ---- The meter beside the board of an opening lesson (Sebastian, 2026-12-29: "a point meter, so that you can see
// what is winning ... how is it going"): White's share of the bar is White's winning chances as Stockfish sees the
// position on the board, with the number at the end of the side that is better. It follows every position the
// board shows, the moves of a "what if" too. A line with its own first position (an ending, a tactic) and a book have none.
const METER_NODES = 60000, METER_MS = 1500, meterSeen = new Map();
let meterWait = 0, meterFen = "";
function meterFor(o) {
  const { line } = o, wrap = document.querySelector(".course-board .board-wrap");
  if (!wrap || line.fen || run.tactics || run.course.group === "book" || run.course.group === "tactics") return;
  wrap.classList.add("metered");
  wrap.insertAdjacentHTML("beforeend", `<div class="meter-bar${line.me === "b" ? " flipped" : ""}" id="meter" aria-hidden="true"><i></i><b></b></div>`);
  app.Board.watch((fen) => {
    clearTimeout(meterWait);
    if (!still(o) || !document.getElementById("meter")) return app.Board.watch(null);       // another page's board
    meterFen = fen;
    const have = meterSeen.get(fen);
    if (have) return meterDraw(have);
    // A position that only passes by (a line playing itself) is not looked at.
    meterWait = setTimeout(async () => {
      const ev = await meterLook(fen);
      if (ev && still(o) && meterFen === fen) meterDraw(ev);
    }, 350);
  });
}
// What the meter shows for a position: looked at once, so the coach's words and the bar never differ.
async function meterLook(fen) {
  if (meterSeen.has(fen)) return meterSeen.get(fen);
  let ev;
  try { ev = await core.evaluatePosition(app.engine(), fen, METER_NODES, METER_MS); } catch (err) { return null; }
  if (!meterSeen.has(fen)) meterSeen.set(fen, ev);
  return meterSeen.get(fen);
}
function meterDraw(ev) {
  const el = document.getElementById("meter");
  if (!el) return;
  const white = ev.mate !== null && ev.mate !== undefined ? (ev.cp > 0 ? 100 : 0) : core.winPct(ev.cp);
  el.firstElementChild.style.height = `${white}%`;
  const n = ev.mate ? `M${Math.abs(ev.mate)}` : ev.mate === 0 ? "#" : (Math.abs(ev.cp) / 100).toFixed(1);
  el.lastElementChild.textContent = n;
  el.classList.toggle("black", ev.cp < 0);
  el.classList.add("known");
}

// ---- A line you already know (a Review, a line you practise, "Again") goes in
// the same order as a new one (Sebastian, 2026-12-21: "At the beginning, show it,
// and then at the end, after you've done all the positions again and again, then
// ask to do the whole line from memory"): the line plays itself once with its
// arrows, then you play it, then the random positions, then the whole line, which is what counts.
const showsFirst = () => !run.routine && !run.tactics && run.course.group !== "book" && !run.course.endgames && !run.current.line.fen;

async function showFirst(o) {
  const { line } = o;
  o.phase = "show";
  setPhase("Watch");
  dock(`<div><button class="btn" id="show-skip">Play it</button></div>`, { "show-skip": () => { if (still(o) && o.phase === "show") practise(o); } });
  for (let k = 1; k <= line.moves.length; k += 1) {
    await wait(k === 1 ? 500 : mineAt(line, k - 2) && noteFor(line, k - 2) ? 1500 : 700);
    if (!still(o) || o.phase !== "show") return;
    o.at = k;
    app.Board.show({ fen: fenAt(line, k), legal: [], interactive: false, last: squares(line.moves[k - 1].uci), arrows: pageMarks(line, k) });
    soFar(line, k);
    coach(moveLabel(line, k - 1), noteFor(line, k - 1), branchTag(line, k - 1));
    moved();
  }
}

const still = (o) => run && run.current === o && document.getElementById("so-far");

// "3...g6"
function moveNo(line, at) {
  const fen = fenAt(line, at);
  return `${Number(fen.split(" ")[5]) || 1}${fen.split(" ")[1] === "b" ? "..." : "."}${line.moves[at].san}${line.moves[at].mark || ""}`;
}

// What the board shows now, for the AI coach's questions.
function spot(o) {
  const { line } = o, at = o.at, done = line.moves.slice(0, at);
  const shown = at > 0 ? line.moves[at - 1] : null, next = line.moves[at] || null;
  return {
    id: line.id, start: line.start, ucis: done.map((m) => m.uci), sans: done.map((m) => m.san), fen: fenAt(line, at), me: line.me,
    course: run ? run.course.title : "", chapter: run ? run.course.chapters[line.chapter].title : "", line: line.name,
    shown: shown && { san: shown.san, label: moveNo(line, at - 1), mine: mineAt(line, at - 1), note: shown.note || "" },
    next: next && { san: next.san, uci: next.uci, mine: mineAt(line, at), note: next.note || "" },
    test: Boolean(o.asking),
  };
}
const moved = () => { if (run && run.ask) aiCoach.courseMoved(run.ask); };
const tip = (kind, wrong) => { if (run && run.ask) aiCoach.courseTip(run.ask, kind, wrong); };
// The AI coach's own words on a line you start to learn: once, after its first move is on the board.
function lineTip(o) {
  if (!still(o) || o.phase !== "step" || o.lineTip || o.at <= o.prefix) return;
  o.lineTip = true;
  tip("line");
}

// While a line is on the board the page only grows: when the coach's words get
// shorter, the page does not shrink under your thumb and pull the board along.
function holdHeight(el) {
  if (!el || typeof ResizeObserver === "undefined") return;
  let held = 0;
  const watch = new ResizeObserver(() => {
    if (!el.isConnected) return watch.disconnect();
    const h = el.offsetHeight;
    if (h > held) { held = h; el.style.minHeight = `${h}px`; }
  });
  watch.observe(el);
}

// The coach's words under the board: which move, and what it is about.
function coach(move, text, tag = "") {
  const box = document.getElementById("coach");
  if (!box) return;
  box.hidden = !move && !text;
  document.getElementById("coach-move").innerHTML = esc(move || "") + (tag ? ` <span class="course-branch">${esc(tag)}</span>` : "");
  const say = document.getElementById("say");
  say.textContent = text || "";
  say.hidden = !text;
  const steps = document.getElementById("plan-steps");
  if (steps) steps.hidden = true;
  hush();
  boardSay(move, text, tag);
  // The page never scrolls by itself here (Sebastian, 2026-12-15: on a phone it
  // kept jumping away from the board whenever the coach spoke).
}
const say = (text) => coach("", text);

// The coach's words on the board itself (boardsay.js); the side box then keeps only the extras.
function boardSay(move, text, tag = "") {
  const wrap = document.querySelector(".course-board .board-wrap"), page = document.querySelector(".course-board");
  // On a computer they always stay in the column beside the board (boardsay.js). Under 960px they go on
  // the board, or right under it when no part of it is free.
  const el = onBoard(wrap, text || move ? { label: [move, tag].filter(Boolean).join(" · "), text, face: teacherImg(), below: innerWidth < 960 } : null);
  const on = () => Boolean(text || move) && el && !el.classList.contains("away");
  if (page) page.classList.toggle("talk-on-board", on());
  if (page && (text || move)) requestAnimationFrame(() => requestAnimationFrame(() => page.classList.toggle("talk-on-board", on())));
}

// What the AI coach says without being asked: under the course's own words, in the same box.
function coachSays(text) {
  const box = document.getElementById("coach"), el = document.getElementById("say-ai");
  if (!box || !el) return;
  el.textContent = text;
  el.hidden = false;
  box.hidden = false;
  const own = document.getElementById("say");
  if (own && !own.textContent) own.hidden = true;
}
// The words at the end of a line used to be scrolled into view; the page now stays put.
function sayInView() {}
function hush() {
  const el = document.getElementById("say-ai");
  if (!el || el.hidden) return;
  el.hidden = true;
  el.textContent = "";
  const box = document.getElementById("coach");
  if (box && !document.getElementById("coach-move").textContent && document.getElementById("say").hidden) box.hidden = true;
}

function dock(html, handlers = {}) {
  const el = document.getElementById("dock");
  if (!el) return;
  el.innerHTML = html;
  for (const [id, fn] of Object.entries(handlers)) { const b = document.getElementById(id); if (b) b.onclick = fn; }
}

// Above the line's name, and on a phone at the top of the page.
function setPhase(text) {
  for (const el of document.querySelectorAll(".course-board :is(#phase, .phase-top)")) { el.textContent = text; el.dataset.phase = text; }
}

// "Your move · 2...c6", "Their move · 3.Nf3"
const moveLabel = (line, at) => `${mineAt(line, at) ? "Your move" : "Their move"} · ${moveNo(line, at)}`;

// What the coach says about a move.
const noteFor = (line, at) => line.moves[at].note || "";

// ---- Learn, part one: step through the line, one move at a time, with the
// coach's note under the board. The start you already know from other lines
// is played at once.
function step(o) {
  const { line } = o, chapter = run.course.chapters[line.chapter], N = line.moves.length;
  setPhase("Learn");
  o.at = o.prefix;
  if (o.at) {
    app.Board.show({ fen: fenAt(line, o.at), legal: [], interactive: false, last: squares(line.moves[o.at - 1].uci) });
    soFar(line, o.at);
  }
  // Pages: the chapter's ideas (o.prefix, the first time you learn in a chapter),
  // one per move (o.prefix + 1 .. N), and the plan after the line (N + 1).
  const intro = chapter.about && !o.parent && introDue(line) ? chapter.about : "";
  // The moves the line never showed (courses/unseen/) come after the plan. Their file is asked for when the
  // lesson starts, so the page is looked up when it is needed; a mistake of theirs opened from a line has none.
  const first = intro ? o.prefix : o.prefix + 1, testAt = () => (Array.isArray(line.test) && line.test.length && !o.parent ? N + (line.plan ? 2 : 1) : 0);
  const show = (animate) => {
    if (!still(o)) return;
    const testPage = testAt(), lastPage = testPage || (line.plan ? N + 1 : N);
    o.aside = false;
    if (o.page === N + 1 && line.plan && line.plan.steps) return planShow(o, () => { o.walk = null; o.page -= 1; show(false); });
    o.walk = null;
    o.think = 0;
    if (testPage && o.page === testPage) return offMap(o, () => { o.page -= 1; show(false); });
    const page = o.page, k = Math.min(page, N);
    const last = k ? line.moves[k - 1] : null;
    const onMove = page > o.prefix && page <= N;
    // Idea first (Sebastian, 2026-12-23: "you understand the theory behind it, so that
    // ... you can make the equation even without knowing it"): before a move of yours
    // that has a "think", the coach sets out the problem and you find the move.
    if (onMove && mineAt(line, k - 1) && line.moves[k - 1].think && !(o.solved ||= new Set()).has(k)) return thinkShow(o, k, show);
    const arrows = page > N ? marksOf(line.plan.draw, line.me) : onMove ? pageMarks(line, k) : [];
    o.at = k;
    if (animate === false) app.Board.mount({ fen: fenAt(line, k), legal: [], flipped: line.me === "b", last: last ? squares(last.uci) : null, interactive: false, onMove: played });
    app.Board.show({ fen: fenAt(line, k), legal: freeMoves(fenAt(line, k), line, k), interactive: true, both: true, last: last ? squares(last.uci) : null, arrows });
    soFar(line, k);
    if (page > N) coach("The plan", line.plan.text);
    else if (onMove) coach(moveLabel(line, k - 1), noteFor(line, k - 1), branchTag(line, k - 1));
    else if (intro) coach("The ideas", intro);
    else coach("", "");
    whyChips(o, onMove && mineAt(line, k - 1) ? k : 0, show);
    offChips(o, onMove && !mineAt(line, k - 1) ? k : 0);
    moved();
    if (onMove && !o.lineTip) lineTip(o);
    else if (onMove && mineAt(line, k - 1)) tip("move");
    const end = page >= lastPage;
    // A mistake of theirs opened from the main line ends back on the main line.
    const home = () => backToLine(o);
    dock(`<div class="pair"><button class="btn quiet" id="step-back" data-key="-1" ${page <= first && !o.parent ? "disabled" : ""}>Back</button>
      <button class="btn" id="step-next"${end ? "" : ` data-key="1"`}>${end ? (o.parent ? "Back to the line" : practiseWord(o)) : "Next"}</button></div>`, {
      "step-back": () => { if (o.page > first) { o.page -= 1; show(false); } else if (o.parent) home(); },
      "step-next": () => { if (end) return o.parent ? home() : practise(o); o.page += 1; show(true); },
    });
  };
  o.page = first;
  o.stepShow = show;
  if (intro) { run.intros.add(line.chapter); show(true); return; }
  // The first move comes straight away, so the coach has something to say.
  setTimeout(() => { if (!still(o)) return; show(true); }, o.at ? 300 : 450);
}

// The position before your move, the problem in the coach's words and its arrows;
// your move turns the page, "Show me" too. Their pieces still answer "what if".
function thinkShow(o, k, show) {
  const { line } = o, m = line.moves[k - 1], fen = fenAt(line, k - 1);
  const prev = k > 1 ? line.moves[k - 2] : null;
  o.at = k - 1;
  o.think = k;
  o.thinkTries = 0;
  app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: prev ? squares(prev.uci) : null, arrows: marksOf(m.see, line.me) });
  soFar(line, k - 1);
  app.setNote("");
  coach(`Your move · think first`, m.think);
  whyChips(o, 0, show);
  offChips(o, 0);
  moved();
  const solve = () => { o.solved.add(k); show(true); };
  o.thinkSolve = solve;
  dock(`<div class="pair"><button class="btn quiet" id="step-back" data-key="-1" ${o.page <= o.prefix + 1 && !o.parent ? "disabled" : ""}>Back</button>
    <button class="btn quiet" id="think-show">Show me</button></div>`, {
    "step-back": () => { o.page -= 1; if (o.page < o.prefix + 1 && o.parent) return backToLine(o); show(false); },
    "think-show": solve,
  });
}

function thinkMove(o, uci) {
  const { line } = o, k = o.think, m = line.moves[k - 1], fen = fenAt(line, k - 1);
  if (uci === m.uci || (m.also || []).includes(uci)) {
    app.Board.react("good");
    if (uci !== m.uci) app.setNote(`${core.sanOf(fen, uci)} works too. The course plays ${m.san}.`);
    return o.thinkSolve();
  }
  o.thinkTries += 1;
  app.Board.react("bad");
  const bad = (m.bad || []).find((b) => b.uci === uci);
  app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: k > 1 ? squares(line.moves[k - 2].uci) : null, arrows: marksOf(m.see, line.me) });
  coach(`Not ${core.sanOf(fen, uci)}`, bad ? bad.why : m.hint || m.think);
}

// The test at the end of a line (Sebastian, 2026-12-23: "when I play these openings and
// something happens that I didn't prepare for, I don't know what to do"): positions where
// the other side leaves the line with a move the course never shows, one that real
// opponents play there (courses/unseen/, tools/build_unseen.mjs). Any sound move counts:
// the ones the coach has words for (`good`) and the ones Stockfish finds as sound (`ok`).
// A tempting wrong move (`bad`) has its own why, and the answer to it goes on the board.
function offMap(o, leave) {
  if (!still(o)) return;
  const { line } = o, list = line.test;
  const t = (o.offMap ||= { i: 0 });
  if (leave) t.leave = leave;
  const p = list[t.i];
  if (!p) { o.tested = true; return o.stepShow(true); }
  const fen = p.fen, them = p.them;
  o.think = -1;
  o.offPos = p;
  // Their move is played in front of you from the position the lesson showed: the new
  // move as an orange arrow, with the circle of a variation where it lands.
  const from = Number.isInteger(p.at) && line.moves[p.at] ? p.at : -1;
  app.Board.mount({ fen: from < 0 ? fen : fenAt(line, from), legal: [], flipped: line.me === "b", interactive: false, onMove: played,
    last: from < 0 ? squares(them.uci) : from ? squares(line.moves[from - 1].uci) : null });
  const ask = () => { if (still(o) && o.offPos === p && o.think === -1) app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: squares(them.uci), arrows: offMarks(o, p) }); };
  if (from < 0) ask(); else setTimeout(ask, 450);
  setPhase(`New move · ${t.i + 1} of ${list.length}`);
  const sofar = document.getElementById("so-far");
  if (sofar) sofar.innerHTML = from < 0 ? "" : `${written(line, from, true)} <b class="branch-move">${esc(them.label)}</b>`;
  app.setNote("");
  coach(`They play ${them.label}`, them.say, from < 0 ? "" : `instead of ${moveNo(line, from)}`);
  dock(`<div class="pair"><button class="btn quiet" id="step-back" data-key="-1">Back</button>
    <button class="btn quiet" id="think-show">Show me</button></div>`, {
    "step-back": () => { if (t.i) { t.i -= 1; offMap(o); } else { setPhase("Learn"); t.leave(); } },
    "think-show": () => offAnswer(o, p, p.good[0].uci, true),
  });
}

// What stands on the board with their new move.
function offMarks(o, p) {
  return withRing([{ uci: p.them.uci, color: BRANCH, opacity: 0.85 }, ...marksOf(p.them.draw, o.line.me)], [turnRing(p.them.uci)]);
}

function offMove(o, uci) {
  const p = o.offPos, fen = p.fen;
  if (p.good.some((g) => g.uci === uci) || (p.ok || []).includes(uci)) return offAnswer(o, p, uci);
  const san = core.sanOf(fen, uci);
  if (!san) return;
  app.Board.react("bad");
  const bad = (p.bad || []).find((b) => b.uci === uci), tries = (o.offTries = (o.offTries || 0) + 1);
  // Their move and the question's drawings stay.
  app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: squares(p.them.uci),
    arrows: offMarks(o, p) });
  coach(`Not ${numbered(fen, san)}`, bad ? bad.why : p.hint);
  // Your move and the answer to it stand on the board until you touch it (the way a puzzle shows a wrong try).
  if (bad) { if (bad.reply) app.Board.pass(app.tryArrows(uci, bad.reply), fen); return; }
  // A wrong move the file has no words for: Stockfish says what is wrong with it, and the hint stays.
  lookAtTry(fen, uci, p.good[0].uci).then((got) => {
    if (!got || !got.mark || !still(o) || o.offPos !== p || o.think !== -1 || o.offTries !== tries) return;
    coach(`Not ${numbered(fen, san)}`, `${got.text} ${p.hint}`);
    if (got.reply) app.Board.pass(app.tryArrows(uci, got.reply), fen);
  });
}

/** `shown`: "Show me" played it. */
function offAnswer(o, p, uci, shown = false) {
  const g = p.good.find((x) => x.uci === uci), main = p.good[0], fen = p.fen;
  o.think = 0;
  if (!shown) app.Board.react("good");
  // A sound move he has no words for counts as well; he then says where the ideas point, and
  // the board shows that move (as "works too" does in the lesson).
  const on = g || main;
  app.Board.show({ fen: core.fenAfter(fen, [on.uci]), legal: [], interactive: false, last: squares(on.uci), arrows: marksOf(on.draw, o.line.me) });
  const others = p.good.filter((x) => x.uci !== uci).map((x) => x.san);
  if (g) coach(`${g.san}${others.length ? ` · also good: ${others.join(", ")}` : ""}`, g.why);
  else coach(`${numbered(fen, core.sanOf(fen, uci))} is sound too`, `The ideas point to ${main.san}. ${main.why}`);
  const t = o.offMap;
  dock(`<div class="pair"><button class="btn quiet" id="step-back" data-key="-1">Again</button><button class="btn" id="step-next"${t.i + 1 < o.line.test.length ? ` data-key="1"` : ""}>${t.i + 1 < o.line.test.length ? "Next" : practiseWord(o)}</button></div>`, {
    "step-back": () => offMap(o),
    "step-next": () => { t.i += 1; if (t.i < o.line.test.length) return offMap(o); o.tested = true; setPhase("Learn"); practise(o); },
  });
}

// The plan as a checklist the coach walks you through (Sebastian, 2026-12-17:
// "when you give these whole new ideas i need the coach to run you through the
// check list"): each step is on the list with its why, the board shows it as an
// arrow, and you play it. The other side waits, or makes the reply the plan expects.
function planShow(o, leave) {
  if (!still(o)) return;
  const { line } = o, steps = line.plan.steps, N = line.moves.length;
  const w = (o.walk ||= { i: 0 });
  const s = steps[w.i], prev = steps[w.i - 1], done = !s;
  const fen = prev ? core.fenAfter(prev.fen, [prev.uci]) : steps[0].fen;
  o.at = N;
  app.Board.show({ fen, legal: s && !s.them ? core.legalMoves(fen) : [], interactive: Boolean(s && !s.them),
    last: prev ? squares(prev.uci) : squares(line.moves[N - 1].uci),
    arrows: [...(prev ? marksOf(prev.draw, line.me) : []), ...(s && !s.them ? [{ uci: s.uci, color: IDEA }] : [])] });
  soFar(line, N);
  const mine = steps.filter((x) => !x.them).length, no = steps.slice(0, w.i).filter((x) => !x.them).length;
  // The plan's words first; after each of your steps, why that move (it then stays short on the list).
  const said = prev && !prev.them ? `${prev.san}: ${prev.why}` : line.plan.text;
  coach(done ? "The plan · done" : `The plan · step ${no + 1} of ${mine}`, done ? line.plan.text : said);
  const box = document.getElementById("plan-steps");
  if (box) {
    box.innerHTML = steps.map((x, i) => {
      const tick = x.them ? "" : i < w.i ? "✓" : String(steps.slice(0, i + 1).filter((y) => !y.them).length);
      const who = i < w.i ? "done" : i === w.i ? "now" : "";
      const why = i < w.i && !x.them && !done ? "" : ` ${esc(x.why)}`;
      return `<li class="${who}${x.them ? " them" : ""}"><span class="ps-tick">${tick}</span><span><b>${x.them ? "…" : ""}${esc(x.san)}</b>${why}</span></li>`;
    }).join("");
    box.hidden = false;
  }
  whyChips(o, 0);
  app.setNote("");
  const token = (w.token = (w.token || 0) + 1);
  if (s && s.them) setTimeout(() => { if (still(o) && o.walk === w && w.token === token) { w.i += 1; planShow(o, leave); } }, 900);
  dock(`<div class="pair"><button class="btn quiet" id="step-back" data-key="-1">Back</button>
    <button class="btn" id="step-next"${done ? "" : ` data-key="1"`} ${s && s.them ? "disabled" : ""}>${done ? practiseWord(o) : "Show me"}</button></div>`, {
    "step-back": () => {
      let j = w.i - 1;
      while (j >= 0 && steps[j].them) j -= 1;
      if (j < 0) return leave();
      w.i = j;
      planShow(o, leave);
    },
    "step-next": () => {
      if (done && Array.isArray(o.line.test) && o.line.test.length && !o.parent && !o.tested) { o.walk = null; o.page += 1; return o.stepShow(true); }
      if (done) return practise(o);
      w.i += 1;
      planShow(o, leave);
    },
  });
}

// A move on the board during the plan: the step on the list, or a word on which it is.
function planMove(o, uci) {
  const w = o.walk, s = o.line.plan.steps[w.i];
  if (!s || s.them) return;
  if (uci === s.uci) {
    app.Board.react("good");
    w.i += 1;
    return planShow(o, () => { o.walk = null; o.page -= 1; o.stepShow && o.stepShow(false); });
  }
  const san = core.sanOf(s.fen, uci);
  if (!san) return;
  app.Board.react("bad");
  app.Board.show({ fen: s.fen, legal: core.legalMoves(s.fen), interactive: true, last: null, arrows: [{ uci: s.uci, color: IDEA }] });
  app.setNote(`Not ${san}. The plan plays ${s.san} now.`);
}

// The plan's steps on the finish card.
function planList(line) {
  const steps = (line.plan && line.plan.steps) || [];
  if (!steps.length) return "";
  return `<ol class="plan-list">${steps.map((x) => `<li${x.them ? ' class="them"' : ""}><b>${x.them ? "…" : ""}${esc(x.san)}</b> ${esc(x.why)}</li>`).join("")}</ol>`;
}

// The chapter's ideas come before the first line you learn in it.
function introDue(line) {
  if (!run || run.intros.has(line.chapter)) return false;
  return !run.course.chapters[line.chapter].lines.some((l) => l !== line && known(l.id));
}

// Drawings stored as short strings ("w:g5f6", "xb:c8f5", "s:e4") as board marks:
// your ideas in blue, the other side's in red, stopped ideas dashed, squares ringed.
function marksOf(draw, me) {
  return (draw || []).map((d) => {
    const [kind, v] = d.split(":");
    if (kind === "s") return { square: v, color: SPOT };
    const dashed = kind[0] === "x";
    return { uci: v, color: kind.slice(-1) === me ? IDEA : THREAT, dashed, opacity: dashed ? 0.7 : 0.85 };
  });
}

// "6.Bd3" for a move from a position.
function numbered(fen, san) {
  const [, turn, , , , no] = fen.split(" ");
  return `${Number(no) || 1}${turn === "b" ? "..." : "."}${san}`;
}

// Under one of your moves in Learn: a button for each tempting mistake there.
function whyChips(o, k, back) {
  const box = document.getElementById("coach-why");
  if (!box) return;
  const bad = k ? o.line.moves[k - 1].bad || [] : [];
  box.hidden = !bad.length;
  if (!bad.length) { box.innerHTML = ""; return; }
  const before = fenAt(o.line, k - 1);
  box.innerHTML = bad.map((b, i) => `<button class="aid-pill why-chip" data-why="${i}">Why not ${esc(numbered(before, b.san))}?</button>`).join("");
  for (const el of box.querySelectorAll("[data-why]")) el.onclick = () => whyNot(o, k, bad[Number(el.dataset.why)], back);
  if (!box.closest(".course-coach").hidden) return;
  box.closest(".course-coach").hidden = false;
}

// Play the mistake and how it is punished, then leave the drawings and the coach's why.
async function whyNot(o, k, bad, back) {
  const { line } = o, before = fenAt(line, k - 1);
  o.aside = true;
  const label = numbered(before, bad.san) + (bad.mark || "?");
  coach(label, bad.why);
  whyChips(o, 0);
  dock(`<div><button class="btn quiet" id="why-back">Back to the line</button></div>`, { "why-back": () => back(false) });
  const ucis = [bad.uci, ...bad.line.map((m) => m.uci)];
  const el = document.getElementById("so-far");
  if (el) el.innerHTML = `${written(line, k - 1, true)} <b class="bad-move">${esc(label)}</b>`;
  let fen = before;
  app.Board.show({ fen: before, legal: [], interactive: false, last: k > 1 ? squares(line.moves[k - 2].uci) : null });
  for (let i = 0; i < ucis.length; i += 1) {
    await wait(i ? 700 : 350);
    if (!still(o) || !o.aside) return;
    fen = core.fenAfter(fen, [ucis[i]]);
    app.Board.show({ fen, legal: [], interactive: false, last: squares(ucis[i]) });
  }
  await wait(250);
  if (!still(o) || !o.aside) return;
  app.Board.show({ fen, legal: [], interactive: false, last: squares(ucis[ucis.length - 1]),
    arrows: [{ uci: bad.uci, color: THREAT, dashed: true, opacity: 0.6 }, ...marksOf(bad.draw, line.me)] });
}

// Under one of their moves in Learn: a button for each mistake they often play
// there instead, from the course's chapter of their mistakes (Sebastian, 2026-12-17:
// "when i play online they almost never stick to the main line").
function offChips(o, k) {
  const box = document.getElementById("coach-why");
  if (!box || !k) return;
  const off = (o.line.moves[k - 1].off || []).filter((x) => run.course.lines.some((l) => l.id === x.id));
  if (!off.length) return;
  const before = fenAt(o.line, k - 1);
  box.insertAdjacentHTML("beforeend", off.map((x, i) => `<button class="aid-pill why-chip off-chip" data-off="${i}">If ${esc(numbered(before, x.san))}${esc(x.mark)}</button>`).join(""));
  for (const el of box.querySelectorAll("[data-off]")) el.onclick = () => offLine(o, k, off[Number(el.dataset.off)]);
  box.hidden = false;
  box.closest(".course-coach").hidden = false;
}

// Step through the line that punishes their mistake, from the move where it leaves
// this line; "Back to the line" (or Back on its first move) returns to this page.
function offLine(o, k, entry) {
  const line = run.course.lines.find((l) => l.id === entry.id);
  if (!line || !still(o)) return;
  app.track("course-punish");
  branchesOf(run.course, line);
  const at = line.moves.findIndex((m) => m.mark);
  const sub = { line, at: 0, tries: 0, slips: 0, phase: "step", prefix: Math.max(0, at), times: [], hints: 0, parent: o, parentPage: o.page, lineTip: true };
  o.aside = true;
  run.current = sub;
  step(sub);
}
function backToLine(sub) {
  const o = sub.parent;
  if (!run || run.current !== sub) return;
  run.current = o;
  o.page = sub.parentPage;
  o.stepShow(false);
}

// In the routine, a new line you just stepped through is played once from memory.
function replay(o) {
  o.phase = "play";
  o.at = 0;
  o.hintAt = null;
  coach("", "");
  whyChips(o, 0);
  app.Board.mount({ fen: line0(o), legal: [], flipped: o.line.me === "b", last: null, interactive: false, onMove: played });
  soFar(o.line, 0);
  play(o);
}
const line0 = (o) => o.line.start;

// ---- Learn, part two: you play all of it once, with a Hint that lights
// up the piece (Sebastian, 2026-12-25: "The first time you do it, you have to play the whole
// thing, so it's clear what it looks like"). Then the random positions, then the whole line again.
// The same in every course, when there is a line to play: with one or two moves of yours the
// positions are the line. Books and the paths' tactics keep their own way.
const hasFirst = (o) => !run.tactics && run.course.group !== "book" && o.line.moves.filter((m, i) => mineAt(o.line, i)).length > 2;
const practise = (o) => (hasFirst(o) ? firstGo(o) : drill(o));
const practiseWord = (o) => (hasFirst(o) ? "Play it" : "Practise it");

function firstGo(o) {
  o.first = true;
  o.walk = null;
  toStart(o);
}
// Played through: the positions wait for you, so there is time to read the last why.
function firstDone(o) {
  dock(`<div><button class="btn" id="first-next">Random positions</button></div>`, { "first-next": () => { if (still(o) && o.first) drill(o); } });
}

// ---- Learn, part three: random positions from the line (Sebastian, 2026-12-16:
// "after you went through the line make sure you get random positions so you
// really drill the position"). The board jumps to a random spot of the line and
// you play the next PART_MOVES moves of yours from there. Every one of your moves
// comes up, in random order, until each has been played without a slip; a move
// you slip on goes back in the pile and comes again later. At least MIN_PARTS spots.
// In a Review, the moves you slipped on come back the same way after the line.
// (Sebastian, 2026-12-21: one position at a time, back to back, never the same
// one or the one right after it twice running, and no button between them.)
const PART_MOVES = 1, MIN_PARTS = 3, PART_PAUSE = 700;

/** `only`: the moves to drill (a Review's slips); all of yours when left out. */
function drill(o, only = null) {
  const { line } = o;
  o.phase = "drill";
  if (o.first) { o.first = false; o.slips = 0; }      // the first go counts for nothing
  o.mine = line.moves.map((m, i) => i).filter((i) => mineAt(line, i));
  o.ticked = new Set(only ? o.mine.filter((i) => !only.has(i)) : []);
  o.minParts = only ? 0 : MIN_PARTS;
  o.parts = 0;
  o.lastFrom = -1;
  coach("", "");
  whyChips(o, 0);
  nextPart(o);
}

// One dot per move of yours: filled once you have played it from a random spot.
function drillLabel(o) {
  setPhase(`Practise · ${o.mine.map((i) => (o.ticked.has(i) ? "●" : "○")).join("")}`);
}

const drillDone = (o) => o.ticked.size >= o.mine.length && o.parts >= o.minParts;

// The board goes to another position. The reason of the move you just played may stay to be read,
// under that move's name; anything else the coach said was about the old position.
function leaveSpot(o) {
  o.told = null;
  const move = document.getElementById("coach-move");
  if (move && move.textContent.startsWith("Your move ·")) move.textContent = move.textContent.replace("Your move", "Just played");
  else coach("", "");
}

async function nextPart(o) {
  const { line, mine } = o;
  if (!mine.length) return o.review ? reviewDone(o) : finish(o);
  // A random move of yours that still has to be played; not the spot you just had, when there is another.
  const open = mine.filter((i) => !o.ticked.has(i));
  const pool = open.length ? open : mine;
  const near = (i) => i === o.lastFrom || i === mine[mine.indexOf(o.lastFrom) + 1];
  const apart = pool.filter((i) => !near(i)), other = pool.filter((i) => i !== o.lastFrom);
  const choices = apart.length ? apart : other.length ? other : pool;
  const own = choices[Math.floor(Math.random() * choices.length)];
  // Their move before it is already on the board, with its arrow: nothing moves until you do
  // (Sebastian, 2026-12-25: "immediately already some pieces move. I don't like that").
  const from = own, theirs = own > 0 && !mineAt(line, own - 1) ? line.moves[own - 1] : null;
  const after = mine.filter((i) => i >= own).slice(0, PART_MOVES);
  o.lastFrom = own;
  o.from = from;
  o.part = after;
  o.to = after[after.length - 1] + 1;
  o.at = from;
  o.tries = 0;
  o.partMissed = new Set();
  o.hintAt = null;
  drillLabel(o);
  leaveSpot(o);
  if (theirs && theirs.note && !run.tactics && !document.getElementById("say").textContent) coach("", `${moveNo(line, own - 1)}: ${theirs.note}`);
  dock("");
  app.setNote("");
  app.Board.mount({ fen: fenAt(line, from), legal: [], flipped: line.me === "b",
    last: from ? squares(line.moves[from - 1].uci) : null, interactive: false, onMove: played });
  soFar(line, from);
  o.asking = false;
  hush();
  for (const el of document.querySelectorAll(".course-board .finale-banner")) el.remove();
  moved();
  play(o);
}

function partDone(o) {
  const clean = o.partMissed.size === 0;
  for (const i of o.part) { if (o.partMissed.has(i)) o.ticked.delete(i); else o.ticked.add(i); }
  o.parts += 1;
  drillLabel(o);
  const done = drillDone(o);
  app.setNote(clean ? "Right." : "That one comes back.");
  const part = o.from, n = o.parts;
  const then = done ? (o.review ? reviewDone : wholeLine) : nextPart;
  const go = () => { if (still(o) && o.from === part && o.parts === n && o.phase === "drill") then(o); };
  // Straight on to the next position, with no button (Sebastian, 2026-12-25: "Immediately it goes
  // to the next one"); the why of the move you just played stays beside it.
  dock("");
  setTimeout(go, PART_PAUSE);
}

// A Review with slips: those moves again from random spots, then the result as it was.
function reviewDrill(o) {
  o.review = { slips: o.slips, revealed: o.revealed };
  setTimeout(() => { if (still(o)) drill(o, new Set(o.missed)); }, 900);
}
function reviewDone(o) {
  o.slips = o.review.slips;
  o.revealed = o.review.revealed;
  o.drilled = true;
  o.phase = "play";
  o.at = o.line.moves.length;
  app.Board.show({ fen: fenAt(o.line, o.at), legal: [], interactive: false, last: squares(o.line.moves[o.at - 1].uci) });
  soFar(o.line, o.at);
  finish(o);
}

// ---- Learn, part four: after the parts, the whole line once from the first move.
function wholeLine(o) {
  o.full = true;
  // In the routine only the whole line is graded; a slip in the parts counts once.
  o.practiceSlips = o.slips;
  o.slips = 0;
  o.drilled = true;       // the whole line is the end: no more positions after it
  o.missed = new Set();
  o.hints = 0;
  o.times = [];
  toStart(o);
}

// The first position on the board, and the line is yours to play.
function toStart(o) {
  const { line } = o;
  o.phase = "play";
  o.at = 0;
  o.tries = 0;
  o.hintAt = null;
  leaveSpot(o);
  whyChips(o, 0);
  dock("");
  app.setNote("");
  app.Board.mount({ fen: line.start, legal: [], flipped: line.me === "b", last: null, interactive: false, onMove: played });
  soFar(line, 0);
  o.asking = false;
  hush();
  for (const el of document.querySelectorAll(".course-board .finale-banner")) el.remove();
  moved();
  play(o);
}

// ---- Play the line from memory. Your opponent's moves are played for you.
async function play(o) {
  const { line } = o;
  const drilling = o.phase === "drill";
  const end = drilling ? o.to : line.moves.length;
  if (!drilling) { setPhase(o.first ? "Play the line" : o.full ? "Whole line" : run.routine && run.tactics ? "" : "From memory"); dock(""); }
  // In a review, a move you already found earlier in the session is played for
  // you when that option is on.
  const auto = (at) => !drilling && !o.first && !o.full && !o.restarted && !run.again && app.autoPlay() && run.seen.has(keyAt(line, at));
  // A famous game (the tactics path) is played for you up to its moment: `lead` plies.
  // "Skip" goes straight to the position before that moment.
  const lead = (at) => !drilling && at < (line.lead || 0);
  // Later in it, moves that ask nothing of you are played as well (`given`).
  const given = (at) => !drilling && Boolean(line.moves[at].given);
  // A famous ending (`calm`): the drawings to your move stay until you had time for the coach's words.
  const calm = line.calm && !drilling && o.at < end && o.told && o.told.at === o.at - 1;
  if (calm) { await timeToRead(o); if (!still(o)) return; }
  if (lead(o.at) && line.lead > 2) dock(`<div><button class="btn quiet" id="lead-skip">Skip to the moment</button></div>`, { "lead-skip": () => { o.skipLead = true; } });
  while (o.at < end && (!mineAt(line, o.at) || auto(o.at) || lead(o.at) || given(o.at))) {
    if (o.skipLead && lead(o.at) && o.at < line.lead - 1) {
      o.at = line.lead - 1;
      app.Board.show({ fen: fenAt(line, o.at), legal: [], interactive: false, last: squares(line.moves[o.at - 1].uci), arrows: [] });
      soFar(line, o.at);
    }
    await wait(o.at === 0 ? 450 : calm && o.told && o.told.at === o.at - 1 ? 200 : lead(o.at) ? (o.skipLead ? 420 : line.lead - o.at > 6 ? 220 : 420) : auto(o.at) ? 260 : 550);
    if (!still(o)) return;
    const m = line.moves[o.at];
    const before = fenAt(line, o.at), theirs = !mineAt(line, o.at);
    o.at += 1;
    app.Board.show({ fen: fenAt(line, o.at), legal: [], interactive: false, last: squares(m.uci), arrows: [...theirArrow(line, o.at), ...branchMarks(line, o.at)] });
    soFar(line, o.at);
    // From memory too, the coach says why: your move's reason stays, and the
    // reply's reason comes under it (Sebastian, 2026-12-16: know why, not just the lines).
    if (theirs && m.note && !run.tactics) {
      const told = o.told ? `${o.told.label}: ${o.told.note}\n` : "";
      coach("", `${told}${numbered(before, m.san)}${m.mark || ""}: ${m.note}`);
      o.told = null;
    }
    moved();
  }
  if (!still(o)) return;
  if (o.at >= end) return drilling ? partDone(o) : o.first ? firstDone(o) : finish(o);
  const fen = fenAt(line, o.at);
  o.tries = 0;
  const words = momentAt(line, o.at);
  if (words) coach("Your move", words[0]);      // the moment of a famous game
  ask(o);
  o.askedAt = Date.now();
  if (run.routine) nudge(o, o.at);
}

// What the coach says before you look for this move, and what he draws: at the moment of a
// famous game (`ask`), and where he has a word again further on (`asks`, by ply).
const momentAt = (line, at) => (line.asks && line.asks[at]) || (at === line.lead ? line.ask : null) || null;

// Time for the coach's words to your move, before the answer comes; Next goes on at once. New words
// come right after the answer: then there is time for all of these.
async function timeToRead(o) {
  const words = o.told.note.split(/\s+/).length, all = Boolean(momentAt(o.line, o.at + 1));
  await new Promise((go) => {
    dock(`<div><button class="btn quiet" id="line-on" data-key="1">Next</button></div>`, { "line-on": go });
    setTimeout(go, all ? 1800 + words * 230 : 1200 + words * 110);
  });
  if (still(o)) dock("");
}

// Your move: the board takes your move, or one of theirs to see what it would do.
function ask(o) {
  const { line } = o, fen = fenAt(line, o.at);
  app.Board.show({ fen, legal: freeMoves(fen, line, o.at), interactive: true, both: true, last: o.at ? squares(line.moves[o.at - 1].uci) : null, arrows: hintMarks(o) });
  app.setNote(o.tries ? "One more try." : "Your move.");
  o.asking = true;
  moved();
  if (run.routine && run.routine.strict) return dock("");
  // In the routine's opening line you can go back to the first move and play it again.
  const reset = run.routine && !run.tactics && o.phase === "play" && o.at > 0;
  // A hint lights up the piece to move: the first time through a line, at the random positions,
  // and all along in the Warm up's opening and the Story's lines.
  if (o.first || o.phase === "drill" || run.teach || (run.routine && run.routine.hintButton)) {
    const buttons = [reset && `<button class="btn quiet" id="line-reset">Start again</button>`,
      `<button class="btn quiet" id="line-hint">Hint</button>`, `<button class="btn quiet" id="show-move">Show me</button>`].filter(Boolean);
    dock(`<div class="pair${buttons.length > 2 ? " three" : ""}">${buttons.join("")}</div>`,
      { "line-reset": () => restart(o), "line-hint": () => hint(o), "show-move": () => reveal(o) });
    return;
  }
  if (reset) {
    dock(`<div class="pair"><button class="btn quiet" id="line-reset">Start again</button><button class="btn quiet" id="show-move">Show me</button></div>`,
      { "line-reset": () => restart(o), "show-move": () => reveal(o) });
    return;
  }
  dock(`<div><button class="btn quiet" id="show-move">Show me</button></div>`, { "show-move": () => reveal(o) });
}

// The board's drawings while you look for a move, with the hint's ring once asked.
function hintMarks(o) {
  const words = momentAt(o.line, o.at), moment = words ? marksOf(words[1], o.line.me) : [];
  const marks = withRing([...theirArrow(o.line, o.at), ...moment], branchMarks(o.line, o.at));
  return o.hintAt === o.at ? [...marks, { square: o.line.moves[o.at].uci.slice(0, 2), color: SPOT }] : marks;
}

// A hint: the piece to move lights up. Counts as a nudge for the Warm up's grading.
function hint(o) {
  if (!still(o) || !o.asking || o.hintAt === o.at) return;
  const { line } = o, at = o.at, fen = fenAt(line, at);
  o.hintAt = at;
  o.hints += 1;
  app.Board.show({ fen, legal: freeMoves(fen, line, at), interactive: true, both: true, last: at ? squares(line.moves[at - 1].uci) : null, arrows: hintMarks(o) });
}

// Back to the start of the line for a fresh go: a clean run after Start again counts as
// clean (Sebastian, 2026-12-17: "if you reset ... you do pass it if you pass it after the reset").
function restart(o) {
  if (!still(o)) return;
  clearTimeout(o.nudge);
  o.asking = false;
  o.tries = 0;
  o.slips = 0;
  o.missed = new Set();
  o.revealed = false;
  o.hints = 0;
  o.hintAt = null;
  o.times = [];
  hush();
  app.setNote("");
  o.restarted = true;   // every move from the start, none played for you
  o.told = null;
  replay(o);
}

// In the routine, a move that takes long gets the coach's nudge towards the
// idea, and later a ring on the piece to move. Never the move itself.
function nudge(o, at) {
  const h = run.routine;
  clearTimeout(o.nudge);
  if (h.quiet && h.quiet()) return;
  const live = () => still(o) && o.asking && o.at === at;
  o.nudge = setTimeout(() => {
    if (!live()) return;
    o.hints += 1;
    coachSays(h.hint());
    o.nudge = setTimeout(() => {
      if (!live()) return;
      o.hints += 1;
      const fen = fenAt(o.line, at), m = o.line.moves[at];
      app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: at ? squares(o.line.moves[at - 1].uci) : null,
        arrows: [...branchMarks(o.line, at), { square: m.uci.slice(0, 2), color: SPOT }] });
      coachSays(h.ring);
    }, h.ringAfter - h.patient);
  }, h.patient);
}

function slip(o) {
  o.slips += 1;
  o.missed ||= new Set();
  o.slipNew = !o.missed.has(o.at);
  o.missed.add(o.at);
  if (o.phase === "drill") o.partMissed.add(o.at);
}
// The first try was as good a move as the line's: the slip is taken back.
function unslip(o) {
  o.tries = 0;
  o.slips -= 1;
  if (o.slipNew) o.missed.delete(o.at);
  if (o.phase === "drill") o.partMissed.delete(o.at);
}

// A famous game (`by`: whose moves you play): was this move really played, or is it how the game would have gone on (`gone`)?
const inGame = (line, at) => Boolean(line.by) && !(at >= line.gone);

function played(uci) {
  const o = run && run.current;
  if (!o) return;
  const { line } = o, m = line.moves[o.at], fen = fenAt(line, o.at);
  if (o.phase === "step" && o.walk) return planMove(o, uci);
  if (o.phase === "step" && o.think > 0 && mover(fen, uci) === turn(fen)) return thinkMove(o, uci);
  if (o.phase === "step" && o.think === -1) return offMove(o, uci);
  // While stepping through, the line's own move turns the page; any other move is a "what if".
  if (o.phase === "step") {
    const next = document.getElementById("step-next");
    if (m && uci === m.uci && mover(fen, uci) === turn(fen) && next) return next.click();
    return whatIf(o, fen, uci, () => o.stepShow && o.stepShow(false));
  }
  if (o.phase !== "play" && o.phase !== "drill") return;
  if (!m) return;
  // One of their pieces: what would that move do? Not a try.
  if (mover(fen, uci) !== turn(fen)) return whatIf(o, fen, uci, () => { coach("", ""); ask(o); });
  const san = core.sanOf(fen, uci);
  if (uci === m.uci || (m.also || []).includes(uci)) {
    clearTimeout(o.nudge);
    if (o.askedAt) o.times.push(Date.now() - o.askedAt);
    if (!o.tries && o.phase === "play") run.seen.add(keyAt(line, o.at));
    app.Board.react("good");
    o.asking = false;
    hush();
    o.at += 1;
    // Right after your move the coach says why it is played (Sebastian, 2026-12-16:
    // "knowing the maths instead of remembering the equation").
    // In a famous game also when yours was another good move: the board goes on with the game's.
    const why = Boolean(m.note && (uci === m.uci || line.by));
    app.Board.show({ fen: fenAt(line, o.at), legal: [], interactive: false, last: squares(m.uci),
      arrows: why ? drawn(line, o.at - 1) : [] });
    soFar(line, o.at);
    app.setNote(uci === m.uci ? "" : `${san} works too. ${inGame(line, o.at - 1) ? `${line.by} played` : line.by ? "We go on with" : "The course plays"} ${m.san}.`);
    if (san.endsWith("#") && app.mateBanner) app.mateBanner(document.querySelector(".course-board .board-wrap"), fenAt(line, o.at));
    if (why) { o.told = { at: o.at - 1, label: numbered(fen, m.san), note: m.note }; coach(moveLabel(line, o.at - 1), m.note); }
    else if (o.why) coach("", "");
    o.why = false;
    dock("");
    moved();
    return play(o);
  }
  o.tries += 1;
  if (run.routine && run.routine.strict) {
    slip(o);
    return oneTry(o, fen, uci);
  }
  const bad = (m.bad || []).find((b) => b.uci === uci);
  if (bad) { coach(numbered(fen, bad.san) + (bad.mark || "?"), bad.why); o.why = true; }
  if (o.tries === 1) { slip(o); if (!bad) tip("slip", { san, uci }); }
  app.Board.react("bad");
  if (o.tries >= TRIES) return reveal(o, `Not ${san}.`);
  app.Board.show({ fen, legal: freeMoves(fen, line, o.at), interactive: true, both: true, last: o.at ? squares(line.moves[o.at - 1].uci) : null, arrows: hintMarks(o) });
  app.setNote(`Not ${san}. One more try.`);
  if (!bad) sayWhy(o, fen, uci);
}

// The Story's time rift has one try: the result says why the line's move, and why not yours. When the course has no words
// for it, Stockfish has.
async function oneTry(o, fen, uci) {
  const { line, at } = o, m = line.moves[at], bad = (m.bad || []).find((b) => b.uci === uci);
  const onBoard = (reply) => app.Board.show({ fen, legal: [], interactive: false, last: at ? squares(line.moves[at - 1].uci) : null,
    arrows: [{ uci: m.uci, color: app.MINE }, ...app.tryArrows(uci, reply)] });
  o.riftMiss = { right: numbered(fen, m.san), note: m.note || "", mine: numbered(fen, core.sanOf(fen, uci)), why: bad ? bad.why : "…" };
  app.Board.react("bad");
  o.revealed = true;
  coach("", "");                               // his last words were about the move before, and they stand on the board
  onBoard(null);
  routineFinish(o);
  if (bad) return;
  const got = await lookAtTry(fen, uci, m.uci), row = document.getElementById("rift-why");
  if (!row || row.textContent !== "…") return;           // gone on already
  if (!got) return row.parentElement.remove();
  row.textContent = got.mark ? got.text : "It is good too, but the line goes another way.";
  if (got.reply) onBoard(got.reply);
}

// How bad a wrong try is, as Stockfish sees it: { mark: "?!", "?" or "??", text, reply }. The words keep the right move a secret.
// { mark: "" } when it is as good as the right one (`slower`: only that one mates, or mates sooner), null when there is no answer.
const TRY_NODES = 80000;
async function lookAtTry(fen, uci, right) {
  let got;
  try { got = await core.scoreAttempt(app.engine(), fen, core.sanOf(fen, uci), core.sanOf(fen, right), TRY_NODES); } catch (err) { return null; }
  const mark = core.BADGES[core.moveBadge(got.loss)].icon;
  return mark[0] === "?" ? { mark, text: got.why.text.replace(/\*\*/g, ""), reply: got.why.reply } : { mark: "", slower: got.slower };
}

// A wrong move the course has no words for: the coach says what is wrong with it, and the board shows the answer to it until
// you touch it. A move that is as good is called that.
async function sayWhy(o, fen, uci) {
  // The endgame path has the answers from the endgame tables (`judge`); elsewhere, and for what it does not know, Stockfish looks.
  const { line, at, tries } = o, san = core.sanOf(fen, uci), sure = run.routine && run.routine.judge && run.routine.judge(line, at, uci);
  const got = sure || await lookAtTry(fen, uci, line.moves[at].uci);
  if (!got || !still(o) || o.at !== at || o.tries !== tries || !o.asking) return;
  if (!got.mark) {
    // In an ending or a tactic (a line with its own first position) that is no slip. In an opening it is the line you want to know.
    const fine = Boolean(line.fen);
    if (fine) unslip(o);
    if (inGame(line, at)) return app.setNote(`${san} ${got.word || "is good"} too. Find the move ${line.by} played.`);
    return app.setNote(got.slower ? `${san} wins too, but there is a quicker mate. Find it.`
      : `${san} ${got.word || "is good"} too, but the line goes another way. ${fine ? "Find its move." : "One more try."}`);
  }
  coach(numbered(fen, san) + got.mark, got.text);
  o.why = true;
  app.Board.pass(app.tryArrows(uci, got.reply), fen);
}

// ---- What if: either side's pieces can be moved on the course board. A move
// that is not the course's plays out what would follow, then the board goes back.
const turn = (fen) => fen.split(" ")[1];
function mover(fen, uci) {
  const rows = fen.split(" ")[0].split("/"), file = "abcdefgh".indexOf(uci[0]), rank = Number(uci[1]);
  let f = 0;
  for (const ch of rows[8 - rank] || "") {
    if (/\d/.test(ch)) { f += Number(ch); continue; }
    if (f === file) return ch === ch.toUpperCase() ? "w" : "b";
    f += 1;
  }
  return turn(fen);
}
// The same position with the other side to move, unless the side to move is in check.
function otherSide(fen) {
  if (core.inCheck(fen)) return null;
  const p = fen.split(" ");
  return [p[0], p[1] === "w" ? "b" : "w", p[2], "-", p[4], p[5]].join(" ");
}
// Every move you may try on the board: the side to move's, and the other side's. The other side has
// just moved, so its moves are the ones it had INSTEAD of that last move (whatIf takes the move back):
// the piece that moved is offered from where it stands now. Before the first move: as if it were to move.
function freeMoves(fen, line, at) {
  const mine = core.legalMoves(fen);
  if (!line || !at) { const other = otherSide(fen); return mine.concat(other ? core.legalMoves(other) : []); }
  const last = line.moves[at - 1].uci, from = last.slice(0, 2), to = last.slice(2, 4);
  const theirs = [];
  for (const u of core.legalMoves(fenAt(line, at - 1))) {
    if (u.slice(0, 2) !== from) theirs.push(u);
    else if (u.slice(2, 4) !== to) theirs.push(to + u.slice(2));
  }
  return mine.concat(theirs);
}
// How the engine sees a position, in words: "White is better (+1.4)".
function verdict(ev) {
  if (ev.mate) return `${ev.mate > 0 ? "White" : "Black"} mates`;
  // Beside a meter the number stands on the meter.
  const cp = ev.cp, side = cp > 0 ? "White" : "Black", n = document.getElementById("meter") ? "" : ` (${cp > 0 ? "+" : "−"}${(Math.abs(cp) / 100).toFixed(1)})`;
  if (Math.abs(cp) < 50) return `about equal${n}`;
  return `${side} is ${Math.abs(cp) < 150 ? "a bit better" : Math.abs(cp) < 300 ? "better" : "winning"}${n}`;
}

async function whatIf(o, fen, uci, back) {
  const token = (o.wi = (o.wi || 0) + 1);
  const { line } = o, side = mover(fen, uci);
  // A piece of the side that has just moved: its last move goes back and this one is played in its
  // place, so that side does not get two moves in a row (Sebastian, 2026-12-18). The piece that just
  // moved sets off from where it stood before. Only a move that was not possible then is a second move.
  let start = fen, at = o.at;
  if (side !== turn(fen)) {
    const prev = o.at > 0 ? fenAt(line, o.at - 1) : null, lastMove = prev ? line.moves[o.at - 1].uci : "";
    const alt = prev && uci.slice(0, 2) === lastMove.slice(2, 4) ? lastMove.slice(0, 2) + uci.slice(2) : uci;
    if (prev && core.legalMoves(prev).some((x) => x === alt || x.slice(0, 4) === alt)) { start = prev; at = o.at - 1; uci = alt; }
    else start = otherSide(fen);
  }
  if (!start) return back();
  o.asking = false;
  hush();
  whyChips(o, 0);
  const label = numbered(start, core.sanOf(start, uci));
  let now = core.fenAfter(start, [uci]);
  const live = () => still(o) && o.wi === token;
  const done = () => { if (!live()) return; o.wi += 1; back(); };
  app.Board.show({ fen: now, legal: [], interactive: false, last: squares(uci), arrows: [] });
  coach(label, "");
  app.setNote("");
  dock(`<div><button class="btn quiet" id="if-back">Back</button></div>`, { "if-back": done });
  moved();
  // What follows: the course's own line when it has this move, else the engine's.
  let next = [], words = "", mark = "";
  const inCourse = start === fenAt(line, at) && run.course.lines.find((l) => l.start === line.start && l.moves.length > at
    && l.moves[at].uci === uci && l.moves.slice(0, at).every((x, i) => x.uci === line.moves[i].uci));
  if (inCourse) {
    next = inCourse.moves.slice(at + 1, at + 5).map((x) => x.uci);
    words = `In the course: ${inCourse.name}.`;
  } else {
    try {
      const ev = await app.engine().evaluate(now, 150000, 5000);
      if (!meterSeen.has(now)) meterSeen.set(now, ev);
      next = ev.pv.slice(0, 4);
      const loss = (side === "w" ? -1 : 1) * ev.cp;
      mark = ev.mate ? ((ev.mate > 0) === (side === "w") ? "" : "??") : loss >= 300 ? "??" : loss >= 150 ? "?" : loss >= 60 ? "?!" : "";
      // The follow-up is played out on the board, so the words only give the verdict
      // (Sebastian, 2026-12-16: no what-if moves written out while they are played out).
      words = `${verdict(ev)[0].toUpperCase()}${verdict(ev).slice(1)}.`;
    } catch (err) { words = ""; }
  }
  if (!live()) return;
  coach(label + mark, words);
  const playOn = async (list) => {
    let n = 0;
    for (const u of list) {
      await wait(650);
      if (!live()) return -1;
      const after = core.fenAfter(now, [u]);
      if (after === now) break;
      now = after;
      n += 1;
      app.Board.show({ fen: now, legal: [], interactive: false, last: squares(u), arrows: [] });
    }
    return n;
  };
  if ((await playOn(next)) < 0) return;
  // The board stays where the moves ended, and a button plays five more, as often as you like (Sebastian,
  // 2026-12-29: "I see the next couple of moves, but I still have the question, what happens? What about the next
  // moves after that?"): the course's own line as far as it goes, then the engine's best moves for both sides.
  const rest = inCourse ? inCourse.moves.slice(at + 1 + next.length).map((x) => x.uci) : [];
  const offer = () => dock(core.legalMoves(now).length ? `<div class="pair"><button class="btn quiet" id="if-back">Back</button><button class="btn" id="if-more">${MORE_MOVES} more moves</button></div>`
    : `<div><button class="btn quiet" id="if-back">Back</button></div>`, { "if-back": done, "if-more": more });
  async function more() {
    if (!live()) return;
    app.track("course-if-more");
    dock(`<div><button class="btn quiet" id="if-back">Back</button></div>`, { "if-back": done });
    let left = MORE_MOVES, engine = false;
    while (left > 0 && core.legalMoves(now).length) {
      let list = rest.splice(0, left);
      if (!list.length) {
        let ev;
        try { ev = await app.engine().evaluate(now, 150000, 5000); } catch (err) { break; }
        if (!live()) return;
        if (!meterSeen.has(now)) meterSeen.set(now, ev);
        list = ev.pv.slice(0, left);
        engine = true;
      }
      const n = await playOn(list);
      if (n < 0) return;
      if (!n) break;
      left -= n;
    }
    if (engine) {
      const ev = await meterLook(now);
      if (!live()) return;
      if (ev) {
        const over = !core.legalMoves(now).length, v = verdict(ev);
        coach(label + mark, over ? (core.inCheck(now) ? "Checkmate." : "Stalemate.") : `${v[0].toUpperCase()}${v.slice(1)}.`);
      }
    }
    offer();
  }
  offer();
}
const MORE_MOVES = 5;

// Show the move with an arrow; you play it to go on.
function reveal(o, lead = "") {
  const { line } = o, m = line.moves[o.at], fen = fenAt(line, o.at);
  if (!o.tries) slip(o);
  o.tries = TRIES;
  o.asking = false;
  if (o.phase !== "drill" && !o.first) o.revealed = true;
  clearTimeout(o.nudge);
  app.Board.show({ fen, legal: [m.uci], interactive: true, last: o.at ? squares(line.moves[o.at - 1].uci) : null,
    arrows: [...branchMarks(line, o.at), { uci: m.uci, color: app.MINE }] });
  app.setNote(`${lead ? lead + " " : ""}The move is ${m.san}.`);
  if (m.note) say(m.note);
  dock("");
  moved();
}

function finish(o) {
  // The moves you slipped on come back from random spots before the result.
  if (!run.routine && o.missed && o.missed.size && !o.drilled) return reviewDrill(o);
  // Then the line's questions: do you know why, not only which move.
  const ask = checkFor(o);
  if (ask.length) return check(o, ask);
  if (run.routine) return routineFinish(o);
  const { line } = o;
  const learning = run.mode === "learn" && !run.again;
  const clean = learning || o.slips === 0;
  run.current = null;
  o.asking = false;
  let after = "";
  if (run.again) after = "";
  else if (run.mode === "learn") after = `First review in ${inWords(learned(line.id, undefined, run.course.id))}.`;
  else if (!run.practice) {
    const r = reviewed(line.id, clean, undefined, run.course.id);
    after = clean ? `Next review in ${inWords(r.wait)}.` : `Back in ${inWords(r.wait)}.`;
  }
  run.results.push({ line, clean, slips: learning ? 0 : o.slips });
  const day = practised(run.course.id);
  if (day.grew) after += ` <span class="streak-chip">${FLAME}${day.count} ${day.count === 1 ? "day" : "days"}</span>`;
  const last = run.pos + 1 >= run.lines.length;
  document.getElementById("prompt").remove();
  app.setNote("");
  document.getElementById("result").innerHTML = `
    <div class="verdict ${clean ? "success" : "warning"}"><strong>${learning ? "Learned." : clean ? "Played from memory." : `${plural(o.slips, "slip")}.`}</strong> ${after}</div>
    <div class="card">
      <p class="eyebrow">${esc(run.course.chapters[line.chapter].title)}</p>
      <h2>${esc(line.name)}</h2>
      <p class="muted">${written(line, line.moves.length, true)}</p>
      ${line.plan ? `<p class="course-plan"><b>The plan</b> ${esc(line.plan.text)}</p>${planList(line)}` : ""}
    </div>`;
  const r = run;
  // An ending of a "play" course can be played out against the engine from its first position.
  const out = r.course.play && line.fen && app.playOut;
  dock(`<div class="${out ? "trio" : "pair"}"><button class="btn quiet" id="again">Again</button>${out ? `<button class="btn quiet" id="play-out">Play it out</button>` : ""}<button class="btn" id="next-line">${last ? "Finish" : "Next line"}</button></div>`, {
    "play-out": () => {
      const course = r.course, d = app;
      stop();
      d.playOut({ name: line.name, fen: line.fen, ideas: [course.chapters[line.chapter].about, line.plan && line.plan.text].filter(Boolean),
        back: () => showCourse(d, course.id) });
    },
    again: () => { r.results.pop(); r.again = true; showLine(); },
    "next-line": () => { r.pos += 1; r.again = false; window.scrollTo(0, 0); showLine(); },
  });
  moved();
}

// The end of a routine line: what you played, the coach's word on it, and on.
function routineFinish(o) {
  const { line } = o, h = run.routine;
  clearTimeout(o.nudge);
  run.current = null;
  o.asking = false;
  const clean = o.slips === 0 && !o.practiceSlips;
  // Played again after it was done: practice only, the routine already has its result.
  if (run.again) return routineAgainDone(o, clean);
  // The line goes into the course's schedule like any other (`loose`: it belongs to no course).
  if (h.loose) { /* nothing to schedule */ }
  else if (run.mode === "learn" && !known(line.id)) learned(line.id, undefined, run.course.id);
  else if (run.tactics || !run.practice) { if (known(line.id)) reviewed(line.id, clean, undefined, run.course.id); else learned(line.id, undefined, run.course.id); }
  practised(run.course.id);
  // The why of a tactic's last move: the line ends on it, before you could read it. The tactics path
  // has it in the coach's words (`told`), elsewhere it stands with the line's moves.
  const told = run.tactics && o.told && o.told.at >= line.moves.length - 2 ? o.told : null;
  const result = { slips: o.slips + (o.practiceSlips ? 1 : 0), revealed: Boolean(o.revealed), hints: o.hints, moves: o.times.length,
    slow: o.times.some((t) => t > h.slowAfter), told };
  // A famous game has a last word (`close`): the coach says it, with its drawings. When he has just explained your
  // last move, that stays on the board, and the last word stands with the game.
  const said = h.done(result), end = line.close, kept = end && told && told.at === line.moves.length - 1;
  const words = kept ? told.note : end ? end[0] : said;
  if (end && !kept) app.Board.show({ fen: fenAt(line, line.moves.length), legal: [], interactive: false, last: squares(line.moves[line.moves.length - 1].uci), arrows: marksOf(end[1], line.me) });
  document.getElementById("prompt").remove();
  app.setNote("");
  document.getElementById("result").innerHTML = `
    <div class="course-coach routine-say"><div class="course-who"><span class="q-face course-face">${teacherImg()}</span></div>
      <p class="walk-say">${esc(words)}</p></div>
    <div class="card">
      <p class="eyebrow">${esc(run.course.chapters[line.chapter].title)}</p>
      <h2>${esc(line.name)}</h2>
      ${kept ? `<p>${esc(end[0])}</p>` : ""}
      <p class="muted">${written(line, line.moves.length, true)}</p>
      ${told && !h.eyebrow ? `<p class="course-plan"><b>Why ${esc(told.label)}</b> ${esc(told.note)}</p>` : ""}
      ${o.riftMiss && o.riftMiss.note ? `<p class="course-plan"><b>Why ${esc(o.riftMiss.right)}</b> ${esc(o.riftMiss.note)}</p>` : ""}
      ${o.riftMiss ? `<p class="course-plan"><b>Why not ${esc(o.riftMiss.mine)}</b> <span id="rift-why">${esc(o.riftMiss.why)}</span></p>` : ""}
      ${line.plan ? `<p class="course-plan"><b>The plan</b> ${esc(line.plan.text)}</p>${planList(line)}` : ""}
    </div>`;
  // One coach (Sebastian, 2026-12-24: "Shows the coach twice now"): his closing words take the
  // place of the last note on the board; the coach under the board speaks only when they don't fit.
  boardSay(kept ? moveLabel(line, told.at) : "", words);
  const r = run;
  routineFinishDock(r, h);
  sayInView(document.querySelector("#result .walk-say"));
  moved();
}

// Next, and for the opening line also Again: the same line once more from the start.
function routineFinishDock(r, h) {
  const next = { "routine-next": () => { if (run !== r) return; run = null; window.scrollTo(0, 0); h.next(); } };
  if (r.tactics) return dock(`<div><button class="btn" id="routine-next">Next</button></div>`, next);
  dock(`<div class="pair"><button class="btn quiet" id="routine-again">Again</button><button class="btn" id="routine-next">Next</button></div>`, {
    ...next,
    "routine-again": () => { if (run !== r) return; r.again = true; window.scrollTo(0, 0); showLine(); },
  });
}

function routineAgainDone(o, clean) {
  const { line } = o, h = run.routine;
  const words = clean ? pickOne(["Clean again.", "That's in your fingers now.", "Smooth."]) : pickOne(["Better with each go.", "Getting there."]);
  document.getElementById("prompt").remove();
  app.setNote("");
  document.getElementById("result").innerHTML = `
    <div class="course-coach routine-say"><div class="course-who"><span class="q-face course-face">${teacherImg()}</span></div>
      <p class="walk-say">${esc(words)}</p></div>
    <div class="card">
      <p class="eyebrow">${esc(run.course.chapters[line.chapter].title)}</p>
      <h2>${esc(line.name)}</h2>
      <p class="muted">${written(line, line.moves.length, true)}</p>
    </div>`;
  boardSay("", words);
  routineFinishDock(run, h);
  sayInView(document.querySelector("#result .walk-say"));
  moved();
}
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

function summary() {
  const r = run;
  run = null;
  app.setNav((r.home && r.home.nav) || "courses", { deep: true, tries: [] });
  const clean = r.results.filter((x) => x.clean).length;
  app.view.innerHTML = `<div class="card">
      <p class="eyebrow">${esc(r.course.title)}</p>
      <h2>${r.mode === "learn" ? `${plural(r.results.length, "new line")} learned` : `${clean} of ${r.results.length} from memory`}</h2>
      ${boardRow(r.results.map(({ line, slips }) => ({ fen: fenAt(line, line.moves.length), side: line.me, last: squares(line.moves[line.moves.length - 1].uci),
        word: `${esc(line.name)}${slips ? `<b>${plural(slips, "slip")}</b>` : ""}` })))}
      <button class="btn spaced" id="to-course">${r.home ? esc(r.home.label) : "Back to the course"}</button>
    </div>${streakCard()}`;
  document.getElementById("to-course").onclick = () => (r.home ? r.home.go() : showCourse(app, r.course.id));
}

// ------------------------------------------------------------ the quiz
// Multiple choice questions on a picture of the board (Sebastian, 2026-12-17:
// "multiple choice questions that really make you learn the opening ... with
// screenshots"). They ask why: the idea of a move, the plan, what a mistake
// allows. One answer, then the coach's why. They come after a line (check) and
// as a Quiz of their own on the course page.

function shuffled(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/**
 * Put one question on the screen: the board picture (the page's #board) and,
 * in #quiz-box, the coach asking the question in his speech bubble (Sebastian, 2026-12-18: "make it so
 * the coach ask the question") with the answers in random order under it; once answered the same bubble
 * holds his why. `done(right)`
 * is called once it is answered and the coach's why is shown.
 */
function question(q, { eyebrow, side, done }) {
  const box = document.getElementById("quiz-box"), wrap = document.querySelector(".course-board .board-wrap");
  if (!box || !wrap) return;
  const last = q.last ? squares(q.last) : null;
  wrap.hidden = !q.fen;
  for (const el of wrap.querySelectorAll(".finale-banner")) el.remove();
  if (q.fen) {
    app.Board.mount({ fen: q.fen, legal: [], flipped: side === "b", last, interactive: false, onMove: () => {} });
    app.Board.show({ fen: q.fen, legal: [], interactive: false, last, arrows: marksOf(q.draw, side) });
  }
  app.setNote("");
  const boards = Boolean(q.o[0].f);
  box.innerHTML = `<div class="card quiz-card">
    <div class="course-coach quiz-why quiz-ask">
      <div class="course-who"><span class="q-face course-face">${teacherImg()}</span><p class="course-move">${esc(eyebrow)}</p></div>
      <p class="walk-say">${esc(q.q)}</p>
    </div>
    <div class="quiz-opts${boards ? " boards" : ""}">${shuffled(q.o.map((x, i) => i)).map((i) =>
      `<button class="quiz-opt" data-o="${i}">${boards ? app.stillBoard(q.o[i].f, side) : `<span>${esc(q.o[i].t)}</span>`}</button>`).join("")}</div>
  </div>`;
  const opts = box.querySelector(".quiz-opts");
  for (const b of opts.querySelectorAll(".quiz-opt")) b.onclick = () => {
    if (opts.classList.contains("done")) return;
    const i = Number(b.dataset.o), right = i === 0, picked = q.o[i];
    opts.classList.add("done");
    for (const el of opts.querySelectorAll(".quiz-opt")) { el.disabled = true; if (el.dataset.o === "0") el.classList.add("right"); }
    if (!right) b.classList.add("wrong");
    answered(q.id, right, undefined, run && run.course ? run.course.id : "");
    if (q.fen) {
      // The right move is played on the picture; the drawings show the why.
      const move = q.o[0].u, fen = move ? core.fenAfter(q.fen, [move]) : q.fen;
      app.Board.show({ fen, legal: [], interactive: false, last: move ? squares(move) : last, arrows: marksOf(q.after || q.draw, side) });
      app.Board.react(right ? "good" : "bad");
    }
    const why = box.querySelector(".quiz-why");
    why.querySelector(".course-move").textContent = right ? "Right" : "Not quite";
    why.querySelector(".walk-say").textContent = `${!right && picked.s ? picked.s + "\n" : ""}${q.why}`;
    why.classList.toggle("missed", !right);
    why.classList.remove("quiz-ask");
    done(right);
  };
}

// ---- After a line: its questions. Two after a line you just learned, one after a review.
function checkFor(o) {
  if (o.checked || !run || run.again || run.tactics) return [];
  if (run.routine && run.routine.strict) return [];
  const mine = (quizzes[run.course.id] || []).filter((q) => q.line === o.line.id);
  if (!mine.length) return [];
  return quizPick(mine, run.mode === "learn" ? CHECK_NEW : 1);
}

function check(o, list) {
  const { line } = o;
  o.checked = true;
  o.asking = false;
  o.phase = "check";
  clearTimeout(o.nudge);
  const prompt = document.getElementById("prompt"), ai = document.getElementById("ai-coach");
  const box = document.createElement("div");
  box.id = "quiz-box";
  const page = document.querySelector(".course-board");
  prompt.hidden = true;
  if (ai) ai.hidden = true;
  // The questions have their own coach: the last note leaves the board.
  boardSay("", "");
  prompt.after(box);
  page.classList.add("quiz-board");
  let k = 0;
  const next = () => {
    if (!still(o)) return;
    if (k >= list.length) {
      // Back to the line as it ended, and on to its result.
      box.remove();
      page.classList.remove("quiz-board");
      prompt.hidden = false;
      if (ai) ai.hidden = false;
      document.querySelector(".course-board .board-wrap").hidden = false;
      const end = line.moves.length;
      app.Board.mount({ fen: fenAt(line, end), legal: [], flipped: line.me === "b", last: squares(line.moves[end - 1].uci), interactive: false, onMove: played });
      o.phase = "play";
      return finish(o);
    }
    const q = list[k];
    k += 1;
    dock("");
    question(q, { eyebrow: list.length > 1 ? `Question ${k} of ${list.length}` : "", side: line.me,
      // Next is the player's own tap, so the page may go back up to the board.
      done: () => dock(`<div><button class="btn" id="quiz-next">Next</button></div>`, { "quiz-next": () => { window.scrollTo(0, 0); next(); } }) });
  };
  next();
}

// ---- The Quiz of a course: QUIZ_SIZE questions, the ones you miss once more at the end.
function startQuiz(course, questions, kind = "quiz") {
  const list = quizPick(questions, QUIZ_SIZE);
  if (!list.length) return;
  app.track(kind === "quiz" ? "course-quiz" : "course-replies");
  run = { course, lines: [], pos: 0, mode: "quiz", results: [], quiz: { kind, all: questions, list, at: 0, right: 0, total: list.length, missed: [], second: false } };
  window.scrollTo(0, 0);
  app.setNav(null, { tries: ["quiz", course.id] });
  document.getElementById("app").dataset.view = "puzzle";
  app.view.innerHTML = `<div class="puzzle course-board quiz-board"><div class="stage">
    <div class="progress"><div class="track"><i id="quiz-track"></i></div><span class="label" id="quiz-label"></span></div>
    <p class="category" id="quiz-chapter"></p>
    <div class="board-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    <p class="board-note" id="note"></p>
    </div><div class="side"><div class="scroll"><div id="quiz-box"></div></div>
    <div class="dock"><div id="dock"></div></div></div></div>`;
  quizNext(run);
}

function quizNext(r) {
  if (run !== r) return;
  const z = r.quiz;
  if (z.at >= z.list.length) {
    // The ones you missed come once more, then the result.
    if (z.second || !z.missed.length) return quizSummary(r);
    z.second = true;
    z.list = z.missed;
    z.at = 0;
  }
  const q = z.list[z.at], n = z.at + 1;
  z.at += 1;
  const chapter = q.ch == null ? "" : r.course.chapters[q.ch].title;
  document.getElementById("quiz-track").style.width = `${(100 * (z.second ? z.total : n - 1)) / z.total}%`;
  document.getElementById("quiz-label").textContent = z.second ? `Again ${n} of ${z.list.length}` : `Question ${n} of ${z.total}`;
  document.getElementById("quiz-chapter").textContent = `${r.course.title}${chapter ? ` · ${chapter}` : ""}`;
  dock("");
  window.scrollTo(0, 0);
  question(q, { eyebrow: "", side: r.course.side, done: (right) => {
    if (!z.second) { if (right) z.right += 1; else z.missed.push(q); }
    const last = z.at >= z.list.length && (z.second || !z.missed.length);
    dock(`<div><button class="btn" id="quiz-next">${last ? "Finish" : "Next"}</button></div>`, { "quiz-next": () => quizNext(r) });
  } });
}

// A question you missed, as it looks with the answer on the board.
function missedPicture(q, course) {
  const me = course.side || "w", right = q.o[0];
  return { fen: right.f || (right.u ? core.fenAfter(q.fen, [right.u]) : q.fen) || "8/8/8/8/8/8/8/8", side: me, last: squares(right.u || q.last), marks: marksOf(q.after || q.draw, me), word: esc(q.q) };
}
function quizSummary(r) {
  const z = r.quiz;
  run = null;
  practised(r.course.id);
  const home = r.course.home;
  app.setNav((home && home.nav) || "courses", { deep: true, tries: [] });
  const more = z.all.length > z.total;
  app.view.innerHTML = `<div class="card">
      <p class="eyebrow">${esc(r.course.title)} · ${z.kind === "replies" ? `${sideName(them(r.course))}'s replies` : "Quiz"}</p>
      <h2>${z.right} of ${z.total} right</h2>
      ${boardRow(z.missed.map((q) => missedPicture(q, r.course)), true)}
      <button class="btn spaced" id="quiz-more">${more ? "More questions" : "Again"}</button>
      <button class="btn quiet" id="to-course">${home ? esc(home.label) : z.kind === "replies" ? "Back to the replies" : "Back to the course"}</button>
    </div>${streakCard()}`;
  document.getElementById("quiz-more").onclick = () => startQuiz(r.course, z.all, z.kind);
  document.getElementById("to-course").onclick = () => (z.kind === "replies" ? showTree(r.course) : showCourse(app, r.course.id));
}

// ------------------------------------------------------------ first login
// A new account starts with a few opening lines: one course for White and two for Black.
const FIRST = ["rep-e4", "sicilian-dragon", "rep-qgd"];
export async function showFirstLines(deps, skip) {
  app = deps;
  stop();
  app.setNav("courses", { deep: true });
  app.track("first-lines");
  app.loading();
  let all;
  try { all = await loadIndex(); } catch (err) { skip(); return; }
  if (run) return;
  const picks = FIRST.map((id) => all.find((c) => c.id === id)).filter(Boolean);
  app.view.innerHTML = `<div class="card first-lines"><p class="eyebrow">Welcome</p><h2>Your first opening lines</h2></div>`
    + picks.map(card).join("")
    + `<button class="btn quiet spaced" id="first-skip">Not now</button>`;
  wire(all);
  for (const b of app.view.querySelectorAll("[data-learn]")) {
    const learn = b.onclick, c = all.find((x) => x.id === b.dataset.learn);
    b.onclick = learn;
  }
  document.getElementById("first-skip").onclick = skip;
}

/** Leaving the board some other way stops the session. */
export function leaveCourses() { stop(); }
