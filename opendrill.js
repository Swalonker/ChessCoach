// The Opening drill page (e4c5.org/drill, Train menu; Sebastian, 2026-12-27: "you drill a bunch of opening
// positions ... you can pick for white and then for black ... if you don't play the right move, the move
// doesn't play").
//
// You pick a colour and play one opening after another from the first move: six in a round, each along
// one line of its course. Their moves are played for you. Only the line's move plays; any other goes
// back to its square. After two wrong moves the piece to move gets a ring, and Hint does the same;
// a second Hint shows the move. The coach says why after every move of yours, in the course's words.
// Openings you have learned lines of come first, and of those a line you know; the ones you drilled
// longest ago before the others.
//
// app.js passes `deps`: { view, setNav, track, newTag, buzz, Board, openOpening(id) }.

import { OPENINGS } from "./openingsdata.js?v=2026123131m";
import * as core from "./core.js?v=2026123131m";
import { loadCourse, known } from "./courses.js?v=2026123131m";
import { boardRow } from "./pieces.js?v=2026123131m";
import { logAttempt } from "./traininglog.js?v=2026123131m";
import { faceImg } from "./coaches.js?v=2026123131m";

const KEY = "chess-coach.opendrill";     // { side, seen: { [opening id]: ms } }
const ROUND = 6;                         // openings in a round
const DEEP = 8;                          // your moves in one opening, at most
const NUDGE = 2;                         // wrong moves before the piece gets its ring
const SPOT = "#e0b93a", MINE = "#2e9e5b";

let app = null;
let my = null;            // the round: { side, list: [{ o, line, end, slips, at: ply of the first slip }], at, ply, tries, hint, over }
let turn = 0;             // grows with every screen, so that a move that is still on its way stops
const el = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const squares = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);
const sideName = (c) => (c === "w" ? "White" : "Black");

function read() {
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { /* a first visit */ }
  return { side: kept.side === "b" ? "b" : "w", seen: kept.seen && typeof kept.seen === "object" ? kept.seen : {} };
}
function write(kept) {
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (err) { /* this visit only */ }
}

// ------------------------------------------------------------ what a round holds
// The lines of an opening in its course: from the first move, without the chapters about their mistakes.
function linesOf(o, course) {
  return course.lines.filter((line) => !line.fen && line.me === o.side && !/^punish/i.test(course.chapters[line.chapter].title)
    && line.moves.map((m) => m.uci).join(" ").startsWith(o.key));
}
// One line of it: one you have learned, else its main line.
function lineOf(o, course) {
  const lines = linesOf(o, course), mine = lines.filter((line) => known(line.id));
  if (mine.length) return mine[Math.floor(Math.random() * mine.length)];
  return (o.main && lines.find((line) => line.moves.map((m) => m.san).join(" ").startsWith(o.main))) || lines[0] || null;
}
// Where the drill of a line stops: after your DEEPth move, or with your last one.
function endOf(line) {
  let own = 0, end = 0;
  line.moves.forEach((m, k) => { if ((k % 2 === 0) === (line.me === "w") && own < DEEP) { own += 1; end = k + 1; } });
  return end;
}
const fenAt = (line, k) => core.fenAfter(line.start, line.moves.slice(0, k).map((m) => m.uci));

async function pick(side) {
  const { seen } = read(), all = OPENINGS.filter((o) => o.side === side);
  const courses = new Map();
  await Promise.all([...new Set(all.map((o) => o.course))].map((id) => loadCourse(id).then((c) => courses.set(id, c), () => {})));
  const can = all.filter((o) => courses.has(o.course) && linesOf(o, courses.get(o.course)).length);
  const learning = (o) => linesOf(o, courses.get(o.course)).some((line) => known(line.id));
  // Yours first, then the rest; in each group the one drilled longest ago first (the sort keeps the list's order).
  const order = can.map((o) => ({ o, mine: learning(o) ? 0 : 1, t: seen[o.id] || 0 })).sort((a, b) => a.mine - b.mine || a.t - b.t);
  return order.slice(0, ROUND).map(({ o }) => {
    const line = lineOf(o, courses.get(o.course));
    return { o, line, end: endOf(line), slips: 0, at: -1 };
  });
}

// ------------------------------------------------------------ the board
const mineAt = (item, k) => (k % 2 === 0) === (item.line.me === "w");

function page() {
  const item = my.list[my.at];
  app.view.innerHTML = `<div class="puzzle win drl" id="drl-page"><div class="stage">
      <div class="win-top"><div class="pz-tabs">${["w", "b"].map((c) => `<button class="side-pick${c === my.side ? " on" : ""}" data-drl-side="${c}" aria-pressed="${c === my.side}">${sideName(c)}</button>`).join("")}</div>
        <p class="win-line"><span><b id="drl-name">${esc(item.o.name)}</b></span>
          <span class="win-dots" id="drl-dots" role="img" aria-label="Opening ${my.at + 1} of ${my.list.length}">${dots()}</span></p>
        <div class="drl-say" id="drl-say"></div></div>
      <div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>
    </div><div class="side"><div class="scroll" id="drl-side"><div class="card win-card"><h2>Opening drill${app.newTag("opening-drill")}</h2></div><div id="drl-why"></div></div>
      <div class="dock"><div class="pair"><button class="btn quiet" data-drl="hint" id="drl-hint">Hint</button><button class="btn quiet" data-drl="skip">Skip</button></div></div></div></div>`;
  el("drl-page").onclick = pressed;
}
const dots = () => my.list.map((it, i) => `<i class="${i < my.at ? (it.slips ? "bad" : "good") : i === my.at ? "now" : ""}"></i>`).join("");

// The coach's reason for the move just played: beside the board on a computer, above it on a phone.
function say(text) {
  const words = text ? esc(text) : "";
  el("drl-say").innerHTML = words ? `${faceImg()}<p>${words}</p>` : "";
  el("drl-why").innerHTML = words ? `<div class="course-coach routine-say"><div class="course-who"><span class="q-face ai-face">${faceImg()}</span></div><p class="walk-say">${words}</p></div>` : "";
}

// An opening starts: its name, the first position, and the first move if it is theirs.
function open() {
  const me = (turn += 1), item = my.list[my.at], { line } = item;
  my.ply = 0; my.tries = 0; my.hint = 0;
  el("drl-name").textContent = item.o.name;
  el("drl-dots").innerHTML = dots();
  el("drl-dots").setAttribute("aria-label", `Opening ${my.at + 1} of ${my.list.length}`);
  say("");
  app.Board.mount({ fen: line.start, legal: [], flipped: line.me === "b", last: null, interactive: false, onMove: played });
  go(me, 500);
}

// On from the position at my.ply: their move by itself, then yours to find.
async function go(me, pause) {
  const item = my.list[my.at], { line } = item;
  if (my.ply >= item.end) return done(me);
  if (!mineAt(item, my.ply)) {
    await wait(pause);
    if (me !== turn || !el("drl-page")) return;
    my.ply += 1;
    app.Board.show({ fen: fenAt(line, my.ply), legal: [], interactive: false, last: squares(line.moves[my.ply - 1].uci) });
    await wait(260);
    if (me !== turn || !el("drl-page")) return;
  }
  ask();
}
function ask() {
  const { line } = my.list[my.at], fen = fenAt(line, my.ply), m = line.moves[my.ply];
  const arrows = my.hint > 1 ? [{ uci: m.uci, color: MINE }] : my.hint ? [{ square: m.uci.slice(0, 2), color: SPOT }] : [];
  el("drl-hint").textContent = my.hint === 1 ? "Show me" : "Hint";
  el("drl-hint").disabled = my.hint > 1;
  app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: my.ply ? squares(line.moves[my.ply - 1].uci) : null, arrows });
}

function slipped(item) {
  if (item.at < 0 || item.at > my.ply) item.at = my.ply;
  item.slips += 1;
}
function played(uci) {
  const item = my.list[my.at], m = item.line.moves[my.ply];
  if (!m || !mineAt(item, my.ply)) return;
  if (uci !== m.uci && !(m.also || []).includes(uci)) {
    // Not the line's move: the piece goes back.
    if (!my.hint && !my.tries) slipped(item);
    my.tries += 1;
    if (my.tries >= NUDGE && !my.hint) my.hint = 1;
    app.Board.react("bad");
    return ask();
  }
  const me = (turn += 1);
  my.ply += 1; my.tries = 0; my.hint = 0;
  el("drl-hint").textContent = "Hint";
  el("drl-hint").disabled = false;
  say(m.note || "");
  go(me, 550);
}
function hint() {
  const item = my.list[my.at];
  if (my.over || !item || my.ply >= item.end || !mineAt(item, my.ply) || my.hint > 1) return;
  if (!my.hint && !my.tries) slipped(item);
  my.hint += 1;
  ask();
}

// The opening is through: the next one by itself.
async function done(me) {
  const item = my.list[my.at], kept = read();
  kept.seen[item.o.id] = Date.now();
  write(kept);
  logAttempt("opening-drill", `${item.o.course}/${item.line.id}`, !item.slips, { n: item.slips });
  app.track("opening-drill", { opening: item.o.id, slips: item.slips });
  el("drl-dots").children[my.at].className = item.slips ? "bad" : "good";
  await wait(1300);
  if (me !== turn || !el("drl-page")) return;
  next();
}
function next() {
  my.at += 1;
  if (my.at >= my.list.length) return result();
  open();
}

// ------------------------------------------------------------ the end of a round
function result() {
  turn += 1;
  my.over = true;
  const { list } = my, clean = list.filter((it) => !it.slips).length;
  const missed = list.filter((it) => it.slips);
  app.view.innerHTML = `<div class="card win-end" id="drl-page"><h2>${clean} of ${list.length} without a slip</h2>
    <div class="win-dots big">${list.map((it) => `<i class="${it.slips ? "bad" : "good"}"></i>`).join("")}</div>
    ${boardRow(missed.map((it) => {
      const m = it.line.moves[it.at];
      return { fen: fenAt(it.line, it.at), side: it.line.me, last: it.at ? squares(it.line.moves[it.at - 1].uci) : null,
        marks: [{ uci: m.uci, color: MINE }], word: `<b>${esc(it.o.name)}</b>`, act: `data-drl-open="${it.o.id}"` };
    }))}
    <div class="win-go pair"><button class="btn" data-drl="again">Next ${ROUND}</button><button class="btn quiet" data-drl-side="${my.side === "w" ? "b" : "w"}">As ${sideName(my.side === "w" ? "b" : "w")}</button></div></div>`;
  delete document.getElementById("app").dataset.view;
  document.getElementById("app").dataset.layout = "narrow";
  el("drl-page").onclick = pressed;
  window.scrollTo(0, 0);
}

// ------------------------------------------------------------ the page
async function start(side) {
  const me = (turn += 1), list = await pick(side);
  if (me !== turn) return;
  app.setNav("drill");
  document.getElementById("app").dataset.view = "puzzle";       // the layout of a board page
  if (!list.length) { app.view.innerHTML = `<div class="card"><p>The openings could not load. Check your connection and try again.</p></div>`; return; }
  my = { side, list, at: 0, ply: 0, tries: 0, hint: 0, over: false };
  page();
  open();
  window.scrollTo(0, 0);
}

function pressed(event) {
  const b = event.target.closest("[data-drl], [data-drl-side], [data-drl-open]");
  if (!b) return;
  const { drl, drlSide, drlOpen } = b.dataset;
  if (drlSide) { write({ ...read(), side: drlSide }); return start(drlSide); }
  if (drlOpen) return app.openOpening(drlOpen);
  if (drl === "hint") return hint();
  if (drl === "again") return start(my.side);
  if (drl === "skip" && !my.over) {
    // Left before its end: it comes back first next time, and counts as a slip here.
    const item = my.list[my.at];
    if (my.ply < item.end) { if (item.at < 0) item.at = Math.min(my.ply + (mineAt(item, my.ply) ? 0 : 1), item.end - 1); item.slips += 1; }
    turn += 1;
    next();
  }
}

export function showDrill(deps) {
  app = deps;
  return start(read().side);
}
