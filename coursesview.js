// The Courses pages: the list of courses, one course's chapters, and the board
// where you learn a line or review it from memory. The data and the review
// schedule are in courses.js.
//
// app.js hands in what these pages need (see showCourses).

import * as core from "./core.js?v=20261212o";
import { COURSES, loadCourse, loadAll, status, known, learned, reviewed, inWords, shortWait } from "./courses.js?v=20261212o";

const NEW_PER_SESSION = 3;        // new lines in one Learn session
const REVIEW_PER_SESSION = 10;    // due lines in one Review session
const TRIES = 2;                  // wrong moves before the move is shown

let app = null;                   // { view, setNav, Board, setNote, toast, track, autoPlay, MINE, THEIRS, stillBoard }
let run = null;                   // the session on the board

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const squares = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);
const sideName = (c) => (c === "w" ? "White" : "Black");
const fenAt = (line, at) => core.fenAfter(line.start, line.moves.slice(0, at).map((m) => m.uci));
const keyAt = (line, at) => line.start + "|" + line.moves.slice(0, at).map((m) => m.uci).join(" ");
const mineAt = (line, at) => fenAt(line, at).split(" ")[1] === line.me;

function written(line, upTo) {
  const black = line.start.split(" ")[1] === "b";
  let no = Number(line.start.split(" ")[5]) || 1;
  const out = [];
  line.moves.slice(0, upTo).forEach((m, i) => {
    const white = (i % 2 === 0) !== black;
    if (white) out.push(`${no}. ${m.san}`);
    else { out.push(i === 0 ? `${no}... ${m.san}` : m.san); no += 1; }
  });
  return out.join(" ");
}

function stop() {
  run = null;
}

// ------------------------------------------------------------ the list
/** deps: { view, setNav, Board, setNote, toast, track, autoPlay, MINE, THEIRS, stillBoard } */
export async function showCourses(deps) {
  app = deps;
  stop();
  app.setNav("courses");
  app.track("view-courses");
  app.view.innerHTML = `<div class="card"><p class="muted">Loading…</p></div>`;
  let all;
  try { all = await loadAll(); } catch (err) {
    app.view.innerHTML = `<div class="card"><h2>The courses did not load</h2><button class="btn" id="retry">Try again</button></div>`;
    document.getElementById("retry").onclick = () => showCourses(deps);
    return;
  }
  if (run) return;
  app.view.innerHTML = all.map((course) => {
    const s = status(course);
    const pct = Math.round((100 * s.learned) / s.total);
    return `<div class="card course-card">
      <button class="course-top" data-open="${course.id}">
        ${course.cover ? `<span class="course-cover">${app.stillBoard(course.cover, course.side)}</span>` : ""}
        <span class="course-name"><span class="eyebrow">${kindOf(course)} · ${plural(s.total, "line")}</span>
          <h2>${esc(course.title)}</h2></span>
        <span class="course-go" aria-hidden="true">›</span>
      </button>
      <div class="progress"><div class="track"><i style="width:${pct}%"></i></div>
        <span class="label">${s.learned} of ${s.total} learned${!s.due.length && s.next < Infinity ? ` · review in ${shortWait(s.next - Date.now())}` : ""}</span></div>
      ${buttons(course, s)}
    </div>`;
  }).join("");
  wire(all);
}

const kindOf = (course) => (course.chapters.every((c) => c.lines.every((l) => l.fen)) ? "Endgames" : `For ${sideName(course.side)}`);

function buttons(course, s) {
  const review = s.due.length ? `<button class="btn" data-review="${course.id}">Review ${s.due.length}</button>` : "";
  const learn = s.fresh.length ? `<button class="btn${review ? " secondary" : ""}" data-learn="${course.id}">${s.learned ? "Learn more" : "Start learning"}</button>` : "";
  if (review && learn) return `<div class="pair">${review}${learn}</div>`;
  return review || learn || `<button class="btn secondary" data-drill="${course.id}">Practise anyway</button>`;
}

function wire(courses) {
  const find = (id) => courses.find((c) => c.id === id);
  for (const b of app.view.querySelectorAll("[data-open]")) b.onclick = () => showCourse(app, b.dataset.open);
  for (const b of app.view.querySelectorAll("[data-learn]")) b.onclick = () => { const c = find(b.dataset.learn); startLearn(c, status(c).fresh.slice(0, NEW_PER_SESSION)); };
  for (const b of app.view.querySelectorAll("[data-review]")) b.onclick = () => { const c = find(b.dataset.review); startReview(c, status(c).due.slice(0, REVIEW_PER_SESSION)); };
  for (const b of app.view.querySelectorAll("[data-drill]")) b.onclick = () => {
    const c = find(b.dataset.drill);
    const soonest = c.lines.slice().sort((x, y) => (known(x.id) || { d: 0 }).d - (known(y.id) || { d: 0 }).d);
    startReview(c, soonest.slice(0, REVIEW_PER_SESSION), true);
  };
}

// ------------------------------------------------------------ one course
export async function showCourse(deps, id) {
  app = deps;
  stop();
  app.setNav("courses");
  const course = await loadCourse(id);
  if (run) return;
  const s = status(course), now = Date.now();
  const pct = Math.round((100 * s.learned) / s.total);
  const state = (line) => {
    const k = known(line.id);
    if (!k) return `<span class="count new">New</span>`;
    if (k.d <= now) return `<span class="count">Due</span>`;
    return `<span class="count done">✓ ${shortWait(k.d - now)}</span>`;
  };
  app.view.innerHTML = `<div class="card wide course-head">
      <p class="eyebrow">${kindOf(course)}</p>
      <h2>${esc(course.title)}</h2>
      <div class="progress"><div class="track"><i style="width:${pct}%"></i></div><span class="label">${s.learned} of ${s.total} learned</span></div>
      ${buttons(course, s)}
      <button class="btn quiet spaced" id="all-courses">All courses</button>
    </div>
    ${course.chapters.map((chapter, c) => {
      const done = chapter.lines.filter((l) => known(l.id)).length;
      return `<div class="card">
        <p class="eyebrow">Chapter ${c + 1} · ${done}/${chapter.lines.length}</p>
        <h2>${esc(chapter.title)}</h2>
        <div class="scenarios">${chapter.lines.map((line) => `<button class="scenario" data-line="${line.id}">
          <span class="what">${esc(line.name)}</span>${state(line)}</button>`).join("")}</div>
      </div>`;
    }).join("")}`;
  wire([course]);
  document.getElementById("all-courses").onclick = () => showCourses(app);
  for (const row of app.view.querySelectorAll("[data-line]")) row.onclick = () => {
    const line = course.lines.find((l) => l.id === row.dataset.line);
    const k = known(line.id);
    if (!k) startLearn(course, [line]);
    else startReview(course, [line], k.d > Date.now());
  };
}

// ------------------------------------------------------------ the board
function startLearn(course, lines) {
  if (!lines.length) return;
  app.track("course-learn");
  run = { course, lines, pos: 0, mode: "learn", results: [], seen: new Set() };
  showLine();
}

/** practice = the schedule is not touched (the lines are not due). */
function startReview(course, lines, practice = false) {
  if (!lines.length) return;
  app.track("course-review");
  run = { course, lines, pos: 0, mode: "review", practice, results: [], seen: new Set() };
  showLine();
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
  const o = { line, at: 0, tries: 0, slips: 0, phase: run.mode === "learn" && !run.again ? "watch" : "play", prefix: knownPrefix(course, line) };
  run.current = o;
  app.setNav(null);
  document.getElementById("app").dataset.view = "puzzle";
  app.view.innerHTML = `<div class="puzzle course-board"><div class="stage">
    <div class="progress">
      <div class="track"><i style="width:${(100 * run.pos) / run.lines.length}%"></i></div>
      <span class="label">${run.mode === "learn" ? "New line" : "Line"} ${run.pos + 1} of ${run.lines.length}</span>
    </div>
    <p class="category">${esc(course.title)} · ${esc(chapter.title)}</p>
    <div class="board-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    <p class="board-note" id="note"></p>
    </div><div class="side"><div class="scroll">
    <div class="card prompt" id="prompt">
      <p class="eyebrow" id="phase"></p>
      <h2>${esc(line.name)}</h2>
      <p class="course-say" id="say"></p>
      <p class="muted" id="so-far"></p>
    </div>
    <div id="result"></div>
    </div><div class="dock"><div id="dock"></div></div></div></div>`;
  app.Board.mount({ fen: line.start, legal: [], flipped: line.me === "b", last: null, interactive: false, onMove: played });
  if (o.phase === "watch") watch(o); else play(o);
}

const still = (o) => run && run.current === o && document.getElementById("so-far");

function say(text) {
  const el = document.getElementById("say");
  if (el) el.textContent = text || "";
}

function dock(html, handlers = {}) {
  const el = document.getElementById("dock");
  if (!el) return;
  el.innerHTML = html;
  for (const [id, fn] of Object.entries(handlers)) { const b = document.getElementById(id); if (b) b.onclick = fn; }
}

function setPhase(text) {
  const el = document.getElementById("phase");
  if (el) el.textContent = text;
}

// ---- Learn, part one: the line is played for you, stopping at each note.
async function watch(o) {
  const { line } = o;
  setPhase("Watch the line");
  dock(`<div class="pair"><button class="btn quiet" id="watch-skip">Skip</button><button class="btn" id="watch-next" disabled>Next</button></div>`,
    { "watch-skip": () => { o.skip = true; if (o.resume) o.resume(); } });
  while (o.at < line.moves.length) {
    const m = line.moves[o.at], quick = o.at < o.prefix || o.skip;
    await wait(o.skip ? 0 : o.at === 0 ? 500 : quick ? 260 : 650);
    if (!still(o)) return;
    o.at += 1;
    app.Board.show({ fen: fenAt(line, o.at), legal: [], interactive: false, last: squares(m.uci) });
    document.getElementById("so-far").textContent = written(line, o.at);
    if (m.note && !quick) {
      say(m.note);
      const next = document.getElementById("watch-next");
      next.disabled = false;
      await new Promise((resolve) => { o.resume = resolve; next.onclick = resolve; });
      o.resume = null;
      if (!still(o)) return;
      next.disabled = true;
    } else if (!quick) say("");
  }
  if (!still(o)) return;
  o.phase = "play";
  o.at = 0;
  say("");
  await wait(o.skip ? 200 : 700);
  if (!still(o)) return;
  app.Board.show({ fen: line.start, legal: [], interactive: false, last: null });
  play(o);
}

// ---- Play the line from memory. Your opponent's moves are played for you.
async function play(o) {
  const { line } = o;
  setPhase(run.mode === "learn" && !run.again ? "Now from memory" : "From memory");
  dock("");
  // Moves you already know are played for you when that option is on: in Learn,
  // the start that this line shares with lines you know; in any session, a move
  // you already found earlier in it.
  const auto = (at) => !run.again && app.autoPlay() && ((run.mode === "learn" && at < o.prefix) || run.seen.has(keyAt(line, at)));
  while (o.at < line.moves.length && (!mineAt(line, o.at) || auto(o.at))) {
    await wait(o.at === 0 ? 450 : auto(o.at) ? 260 : 550);
    if (!still(o)) return;
    const m = line.moves[o.at];
    o.at += 1;
    app.Board.show({ fen: fenAt(line, o.at), legal: [], interactive: false, last: squares(m.uci) });
    document.getElementById("so-far").textContent = written(line, o.at);
  }
  if (!still(o)) return;
  if (o.at >= line.moves.length) return finish(o);
  const fen = fenAt(line, o.at);
  o.tries = 0;
  app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: o.at ? squares(line.moves[o.at - 1].uci) : null });
  app.setNote("Your move.");
  dock(`<div><button class="btn quiet" id="show-move">Show me</button></div>`, { "show-move": () => reveal(o) });
}

function played(uci) {
  const o = run && run.current;
  if (!o || o.phase !== "play") return;
  const { line } = o, m = line.moves[o.at], fen = fenAt(line, o.at);
  const san = core.sanOf(fen, uci);
  if (uci === m.uci || (m.also || []).includes(uci)) {
    if (!o.tries) run.seen.add(keyAt(line, o.at));
    app.Board.react("good");
    o.at += 1;
    app.Board.show({ fen: fenAt(line, o.at), legal: [], interactive: false, last: squares(m.uci) });
    document.getElementById("so-far").textContent = written(line, o.at);
    app.setNote(uci === m.uci ? "" : `${san} works too. The course plays ${m.san}.`);
    say(run.mode === "review" && m.note ? m.note : "");
    dock("");
    return play(o);
  }
  o.tries += 1;
  if (o.tries === 1) o.slips += 1;
  app.Board.react("bad");
  if (o.tries >= TRIES) return reveal(o, `Not ${san}.`);
  app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: o.at ? squares(line.moves[o.at - 1].uci) : null });
  app.setNote(`Not ${san}. One more try.`);
}

// Show the move with an arrow; you play it to go on.
function reveal(o, lead = "") {
  const { line } = o, m = line.moves[o.at], fen = fenAt(line, o.at);
  if (!o.tries) o.slips += 1;
  o.tries = TRIES;
  app.Board.show({ fen, legal: [m.uci], interactive: true, last: o.at ? squares(line.moves[o.at - 1].uci) : null,
    arrows: [{ uci: m.uci, color: app.MINE }] });
  app.setNote(`${lead ? lead + " " : ""}The move is ${m.san}.`);
  if (m.note) say(m.note);
  dock("");
}

function finish(o) {
  const { line } = o;
  const clean = o.slips === 0;
  run.current = null;
  let after = "";
  if (run.again) after = "";
  else if (run.mode === "learn") after = `First review in ${inWords(learned(line.id))}.`;
  else if (!run.practice) {
    const r = reviewed(line.id, clean);
    after = clean ? `Next review in ${inWords(r.wait)}.` : `Back in ${inWords(r.wait)}.`;
  }
  run.results.push({ name: line.name, clean, slips: o.slips });
  const last = run.pos + 1 >= run.lines.length;
  document.getElementById("prompt").remove();
  app.setNote("");
  document.getElementById("result").innerHTML = `
    <div class="verdict ${clean ? "success" : "warning"}"><strong>${clean ? "Played from memory." : `${plural(o.slips, "slip")}.`}</strong> ${after}</div>
    <div class="card">
      <p class="eyebrow">${esc(run.course.chapters[line.chapter].title)}</p>
      <h2>${esc(line.name)}</h2>
      <p class="muted">${esc(written(line, line.moves.length))}</p>
    </div>`;
  const r = run;
  dock(`<div class="pair"><button class="btn quiet" id="again">Again</button><button class="btn" id="next-line">${last ? "Finish" : "Next line"}</button></div>`, {
    again: () => { r.results.pop(); r.again = true; showLine(); },
    "next-line": () => { r.pos += 1; r.again = false; window.scrollTo(0, 0); showLine(); },
  });
}

function summary() {
  const r = run;
  run = null;
  app.setNav("courses");
  const clean = r.results.filter((x) => x.clean).length;
  app.view.innerHTML = `<div class="card">
      <p class="eyebrow">${esc(r.course.title)}</p>
      <h2>${r.mode === "learn" ? `${plural(r.results.length, "new line")} learned` : `${clean} of ${r.results.length} from memory`}</h2>
      <ul>${r.results.map((x) => `<li>${esc(x.name)}${x.clean ? "" : `: ${plural(x.slips, "slip")}`}</li>`).join("")}</ul>
      <button class="btn" id="to-course">Back to the course</button>
    </div>`;
  document.getElementById("to-course").onclick = () => showCourse(app, r.course.id);
}

/** Leaving the board some other way stops the session. */
export function leaveCourses() { stop(); }
