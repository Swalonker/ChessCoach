// The Opening drill page (e4c5.org/drill, reached from the Openings page since 2026-12-29; Sebastian, 2026-12-27: "you drill a bunch of opening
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
// "Your repertoire" (Sebastian, 2026-12-27: "Make the drill also with variations from your repertoire"): the
// openings you have learned lines of or play in your games, and of those every variation, also the ones about
// their mistakes: six variations a round, the ones drilled longest ago first. Variations share their first
// moves; what you played right once in a round is played for you in the next variation, so you take over
// where it leaves the one before.
//
// What you drill is yours to choose (Sebastian, 2026-12-28: "Give the drill categories, so you can practice
// for white, you can practice for black, you can practice, for instance, a Sicilian, and then you go through
// the variations"): the button under White / Black opens a board for every opening of that colour, beside
// "All openings" and "Your repertoire". One opening = every variation of it, six a round.
//
// The other side (Sebastian, 2026-12-28: "make it that you have to play it from the other side as well ... so
// that you get a clear view and you know what to do when people do what"; later that day, after trying it:
// "I want that to be an option ... I also just want to go through the variations and not play as the other
// side"): a switch beside the opening's button. On, the board turns and you play their moves while yours are
// played for you.
//
// Where a variation starts (the same day: "do highlight explicitly when the first move of a new variation is
// being played. Not only in the text, but also on the board. I want there to be a circle around the piece and
// the square that the piece is on to be red"): the move with which a line leaves the first line of its opening
// gets a red square and a red circle, until the next move.
//
// In one go (Sebastian, 2026-12-28: "make it that you do have to get it in one go, and then it goes to the next
// one"): a line you slipped in, or took a hint in, starts again from its first move by itself, with every move
// yours to play, until you get through it clean. Its dot stays red: that counts the first go.
//
// app.js passes `deps`: { view, setNav, track, newTag, buzz, Board, openOpening(id), games() } (games: your
// games' first moves as { me, result, moves: [uci] }).

import { OPENINGS } from "./openingsdata.js?v=20261233e";
import * as core from "./core.js?v=20261233e";
import { loadCourse, known, used } from "./courses.js?v=20261233e";
import { boardRow } from "./pieces.js?v=20261233e";
import { logAttempt } from "./traininglog.js?v=20261233e";
import { faceImg } from "./coaches.js?v=20261233e";

const KEY = "chess-coach.opendrill";     // { side, from: { w, b }: "all" | "mine" | an opening's id, seen: { [opening id]: ms }, lines: { [line id]: ms } }
const ROUND = 6;                         // openings in a round
const DEEP = 8;                          // your moves in one opening, at most
const NUDGE = 2;                         // wrong moves before the piece gets its ring
const SPOT = "#e0b93a", MINE = "#2e9e5b", TURN = "#d64545";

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
  const map = (v) => (v && typeof v === "object" ? v : {});
  // `from` was one word for both colours at first.
  const from = typeof kept.from === "string" ? { w: kept.from, b: kept.from } : map(kept.from);
  return { side: kept.side === "b" ? "b" : "w", from, other: kept.other === true, seen: map(kept.seen), lines: map(kept.lines) };
}
function write(kept) {
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (err) { /* this visit only */ }
}

// ------------------------------------------------------------ what a round holds
// The lines of an opening in its course: from the first move, without the chapters about their mistakes.
const ucis = (line) => line.moves.map((m) => m.uci).join(" ");
function linesOf(o, course, every = false) {
  return course.lines.filter((line) => !line.fen && line.me === o.side && (every || !/^punish/i.test(course.chapters[line.chapter].title))
    && ucis(line).startsWith(o.key));
}
// One line of it: one you have learned, else its main line.
function lineOf(o, course) {
  const lines = linesOf(o, course), mine = lines.filter((line) => known(line.id));
  if (mine.length) return mine[Math.floor(Math.random() * mine.length)];
  return (o.main && lines.find((line) => line.moves.map((m) => m.san).join(" ").startsWith(o.main))) || lines[0] || null;
}
// The move with which a line leaves the first line of its opening that came this far: -1 for that first line.
function turnOf(fam, line) {
  let same = fam;
  for (let i = 0; i < line.moves.length; i += 1) {
    const first = same.find((l) => l.moves.length > i);
    if (first && first.moves[i].uci !== line.moves[i].uci) return i;
    same = same.filter((l) => l.moves.length > i && l.moves[i].uci === line.moves[i].uci);
  }
  return -1;
}
// Where the drill of a line stops: after your DEEPth move, or with your last one.
function endOf(line) {
  let own = 0, end = 0;
  line.moves.forEach((m, k) => { if ((k % 2 === 0) === (line.me === "w") && own < DEEP) { own += 1; end = k + 1; } });
  return end;
}
const fenAt = (line, k) => core.fenAfter(line.start, line.moves.slice(0, k).map((m) => m.uci));

// A round of `side`: { list, mine: you have a repertoire in this colour, from: what the list is made of,
// can: the openings to choose from, each with the position that names it }.
async function pick(side) {
  const kept = read(), { seen, lines: drilled } = kept, all = OPENINGS.filter((o) => o.side === side);
  const courses = new Map();
  await Promise.all([...new Set(all.map((o) => o.course))].map((id) => loadCourse(id).then((c) => courses.set(id, c), () => {})));
  const can = all.filter((o) => courses.has(o.course) && linesOf(o, courses.get(o.course)).length);
  const learning = (o) => linesOf(o, courses.get(o.course)).some((line) => known(line.id));
  // Your repertoire: what you have learned lines of, or what your games follow.
  let games = [];
  try { games = app.games ? app.games() : []; } catch (err) { games = []; }
  const played = (o) => games.length > 0 && used(linesOf(o, courses.get(o.course)).map(ucis), side, games).games > 0;
  const yours = can.filter((o) => learning(o) || played(o));
  const can2 = can.map((o) => { const line = linesOf(o, courses.get(o.course))[0], k = Math.min(o.enter || 1, line.moves.length);
    return { o, fen: fenAt(line, k), last: squares(line.moves[k - 1].uci) }; });
  const one = can.find((o) => o.id === kept.from[side]);
  const from = one ? one.id : kept.from[side] === "all" || !yours.length ? "all" : "mine";
  const rest = { mine: yours.length > 0, from, can: can2, other: kept.other };
  if (from !== "all") {
    // Every variation of those openings; the one drilled longest ago first, and never one opening alone
    // while another waits (the first variation of each, then the second of each ...).
    const every = (one ? [one] : yours).flatMap((o, n) => { const all = linesOf(o, courses.get(o.course), true), main = o.main && all.find((l) => l.moves.map((m) => m.san).join(" ").startsWith(o.main));
      const fam = main ? [main, ...all.filter((l) => l !== main)] : all;
      return fam.map((line, i) => ({ o, line, i, n, t: drilled[line.id] || 0, turn: turnOf(fam, line) })); });
    every.sort((a, b) => a.t - b.t || a.i - b.i || a.n - b.n);
    const list = every.slice(0, ROUND).sort((a, b) => a.n - b.n || a.i - b.i)
      .map(({ o, line, turn }) => ({ o, line, end: endOf(line), slips: 0, at: -1, other: kept.other, turn }));
    return { list, ...rest, per: 1 };
  }
  // Yours first, then the rest; in each group the one drilled longest ago first (the sort keeps the list's order).
  const order = can.map((o) => ({ o, mine: learning(o) ? 0 : 1, t: seen[o.id] || 0 })).sort((a, b) => a.mine - b.mine || a.t - b.t);
  const list = order.slice(0, ROUND).map(({ o }) => {
    const line = lineOf(o, courses.get(o.course));
    return { o, line, end: endOf(line), slips: 0, at: -1, other: kept.other, turn: -1 };
  });
  return { list, ...rest, per: 1 };
}

// ------------------------------------------------------------ the board
const meOf = (item) => (item.other ? (item.line.me === "w" ? "b" : "w") : item.line.me);
const mineAt = (item, k) => (k % 2 === 0) === (meOf(item) === "w");
// The dots: one for an opening, also when it is played from both sides.
const group = (i) => Math.floor(i / my.per), groups = () => Math.ceil(my.list.length / my.per);
const slipsOf = (g) => my.list.slice(g * my.per, g * my.per + my.per).reduce((n, it) => n + it.slips, 0);

function page() {
  const item = my.list[my.at];
  app.view.innerHTML = `<div class="puzzle win drl mine" id="drl-page"><div class="stage">
      <div class="win-top"><div class="pz-tabs">${["w", "b"].map((c) => `<button class="side-pick${c === my.side ? " on" : ""}" data-drl-side="${c}" aria-pressed="${c === my.side}">${sideName(c)}</button>`).join("")}</div>
        <div class="pz-tabs drl-from"><button class="side-pick" data-drl="choose" aria-haspopup="true">${esc(fromName())} <span aria-hidden="true">▾</span></button><button class="side-pick drl-other${my.other ? " on" : ""}" data-drl="other" aria-pressed="${my.other}">Other side</button></div>
        <p class="win-line"><span id="drl-name">${nameOf(item)}</span>
          <span class="win-dots" id="drl-dots" role="img" aria-label="Opening ${group(my.at) + 1} of ${groups()}">${dots()}</span></p>
        <div class="drl-say" id="drl-say"></div></div>
      <div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>
    </div><div class="side"><div class="scroll" id="drl-side"><div class="card win-card"><h2>Opening drill${app.newTag("opening-drill")}</h2></div><div id="drl-why"></div></div>
      <div class="dock"><div class="pair"><button class="btn quiet" data-drl="hint" id="drl-hint">Hint</button><button class="btn quiet" data-drl="skip">Skip</button></div></div></div></div>`;
  el("drl-page").onclick = pressed;
}
const fromName = () => (my.from === "all" ? "All openings" : my.from === "mine" ? "Your repertoire" : (my.can.find(({ o }) => o.id === my.from) || { o: { name: "" } }).o.name);
// An opening's name, and the variation's name after it when you go through variations.
const nameOf = (item) => `<b>${esc(item.o.name)}</b>${my.from !== "all" && item.line.name ? ` <span class="drl-line">${esc(item.line.name)}</span>` : ""}`;
const dots = () => Array.from({ length: groups() }, (x, g) => `<i class="${g < group(my.at) ? (slipsOf(g) ? "bad" : "good") : g === group(my.at) ? "now" : ""}"></i>`).join("");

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
  item.now = 0;
  el("drl-name").innerHTML = nameOf(item);
  el("drl-dots").innerHTML = dots();
  el("drl-dots").setAttribute("aria-label", `Opening ${group(my.at) + 1} of ${groups()}`);
  say("");
  app.Board.mount({ fen: line.start, legal: [], flipped: meOf(item) === "b", last: null, interactive: false, onMove: played });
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
    app.Board.show({ fen: fenAt(line, my.ply), legal: [], interactive: false, last: squares(line.moves[my.ply - 1].uci), lane: turnMarks(item, my.ply).lane, arrows: turnMarks(item, my.ply).ring });
    await wait(turned(item, my.ply) ? 700 : 260);
    if (me !== turn || !el("drl-page")) return;
    if (my.ply >= item.end) return done(me);
  }
  // A move you already played right in this round, in the variation before: it is played for you.
  const m = line.moves[my.ply], path = pathOf(item, my.ply);
  if (!item.again && my.had.has(path) && my.ply + 1 < item.end) {
    await wait(300);
    if (me !== turn || !el("drl-page")) return;
    my.ply += 1;
    app.Board.show({ fen: fenAt(line, my.ply), legal: [], interactive: false, last: squares(m.uci), lane: turnMarks(item, my.ply).lane, arrows: turnMarks(item, my.ply).ring });
    return go(me, turned(item, my.ply) ? 700 : 300);
  }
  ask();
}
// The move that starts this variation, just played: its square red, a red circle on the piece.
const turned = (item, k) => (item.turn >= 0 && k === item.turn + 1 ? item.line.moves[item.turn].uci.slice(2, 4) : null);
const turnMarks = (item, k) => { const sq = turned(item, k); return { lane: sq ? [sq] : null, ring: sq ? [{ square: sq, color: TURN }] : [] }; };
const pathOf = (item, k) => meOf(item) + item.line.moves.slice(0, k + 1).map((x) => x.uci).join(" ");
function ask() {
  const item = my.list[my.at], { line } = item, fen = fenAt(line, my.ply), m = line.moves[my.ply], t = turnMarks(item, my.ply);
  const arrows = [...t.ring, ...(my.hint > 1 ? [{ uci: m.uci, color: MINE }] : my.hint ? [{ square: m.uci.slice(0, 2), color: SPOT }] : [])];
  el("drl-hint").textContent = my.hint === 1 ? "Show me" : "Hint";
  el("drl-hint").disabled = my.hint > 1;
  app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: my.ply ? squares(line.moves[my.ply - 1].uci) : null, lane: t.lane, arrows });
}

function slipped(item) {
  if (item.at < 0 || item.at > my.ply) item.at = my.ply;
  item.slips += 1;
  item.now = (item.now || 0) + 1;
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
  if (!my.tries && !my.hint) my.had.add(pathOf(item, my.ply));
  my.ply += 1; my.tries = 0; my.hint = 0;
  el("drl-hint").textContent = "Hint";
  el("drl-hint").disabled = false;
  say(m.note || "");
  if (turned(item, my.ply)) app.Board.show({ fen: fenAt(item.line, my.ply), legal: [], interactive: false, last: squares(m.uci), lane: turnMarks(item, my.ply).lane, arrows: turnMarks(item, my.ply).ring });
  go(me, turned(item, my.ply) ? 900 : 550);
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
  if (!item.again) {
    logAttempt("opening-drill", `${item.o.course}/${item.line.id}`, !item.slips, { n: item.slips });
    app.track("opening-drill", { opening: item.o.id, slips: item.slips });
  }
  if (item.now) {
    // Not in one go: the same line again, from its first move.
    item.again = true;
    await wait(1300);
    if (me !== turn || !el("drl-page")) return;
    return open();
  }
  kept.seen[item.o.id] = Date.now();
  if (my.from !== "all") kept.lines[item.line.id] = Date.now();
  write(kept);
  const last = my.at + 1 >= my.list.length || group(my.at + 1) !== group(my.at);
  if (last) el("drl-dots").children[group(my.at)].className = slipsOf(group(my.at)) ? "bad" : "good";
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
  const { list } = my, all = Array.from({ length: groups() }, (x, g) => slipsOf(g)), clean = all.filter((n) => !n).length;
  const missed = list.filter((it) => it.slips);
  app.view.innerHTML = `<div class="card win-end" id="drl-page"><h2>${clean} of ${all.length} without a slip</h2>
    <div class="win-dots big">${all.map((n) => `<i class="${n ? "bad" : "good"}"></i>`).join("")}</div>
    ${boardRow(missed.map((it) => {
      const m = it.line.moves[it.at];
      return { fen: fenAt(it.line, it.at), side: meOf(it), last: it.at ? squares(it.line.moves[it.at - 1].uci) : null,
        marks: [{ uci: m.uci, color: MINE }], word: nameOf(it), act: `data-drl-open="${it.o.id}"` };
    }))}
    <div class="win-go pair"><button class="btn" data-drl="again">Next ${all.length}</button><button class="btn quiet" data-drl-side="${my.side === "w" ? "b" : "w"}">As ${sideName(my.side === "w" ? "b" : "w")}</button></div></div>`;
  delete document.getElementById("app").dataset.view;
  document.getElementById("app").dataset.layout = "narrow";
  el("drl-page").onclick = pressed;
  window.scrollTo(0, 0);
}

// ------------------------------------------------------------ what to drill
// A board for every opening of this colour, under the two that hold several.
function chooser() {
  turn += 1;
  my.over = true; my.choosing = true;
  const on = (id) => (id === my.from ? " on" : "");
  app.view.innerHTML = `<div class="card win-end drl-choose" id="drl-page">
    <div class="pz-tabs">${["w", "b"].map((c) => `<button class="side-pick${c === my.side ? " on" : ""}" data-drl-side="${c}" aria-pressed="${c === my.side}">${sideName(c)}</button>`).join("")}</div>
    <div class="pz-tabs drl-from">${[["all", "All openings"]].concat(my.mine ? [["mine", "Your repertoire"]] : []).map(([id, name]) => `<button class="side-pick${on(id)}" data-drl-from="${id}">${name}</button>`).join("")}</div>
    ${boardRow(my.can.map(({ o, fen, last }) => ({ fen, side: o.side, last, word: `<b${o.id === my.from ? ' class="drl-on"' : ""}>${esc(o.name)}</b>`, act: `data-drl-from="${o.id}"` })))}</div>`;
  delete document.getElementById("app").dataset.view;
  document.getElementById("app").dataset.layout = "narrow";
  el("drl-page").onclick = pressed;
  window.scrollTo(0, 0);
}

// ------------------------------------------------------------ the page
async function start(side, choose = false) {
  const me = (turn += 1), { list, mine, from, can, per, other } = await pick(side);
  if (me !== turn) return;
  app.setNav("drill");
  document.getElementById("app").dataset.view = "puzzle";       // the layout of a board page
  if (!list.length) { app.view.innerHTML = `<div class="card"><p>The openings could not load. Check your connection and try again.</p></div>`; return; }
  my = { side, list, mine, from, can, per, other, at: 0, ply: 0, tries: 0, hint: 0, over: false, had: new Set() };
  if (choose) return chooser();
  page();
  open();
  window.scrollTo(0, 0);
}

function pressed(event) {
  const b = event.target.closest("[data-drl], [data-drl-side], [data-drl-from], [data-drl-open]");
  if (!b) return;
  const { drl, drlSide, drlFrom, drlOpen } = b.dataset;
  if (drlFrom) { const kept = read(); kept.from[my.side] = drlFrom; write(kept); return start(my.side); }
  if (drlSide) { write({ ...read(), side: drlSide }); return start(drlSide, !!my.choosing); }
  if (drl === "choose") return chooser();
  if (drl === "other") { const kept = read(); kept.other = !kept.other; write(kept); return start(my.side); }
  if (drlOpen) return app.openOpening(drlOpen);
  if (drl === "hint") return hint();
  if (drl === "again") return start(my.side);
  if (drl === "skip" && !my.over) {
    // Left before its end: it counts as a slip here. An opening comes back first next time; a variation of
    // your repertoire takes its turn again after the others, or a round you skip through would never change.
    const item = my.list[my.at];
    if (my.from !== "all") { const kept = read(); kept.lines[item.line.id] = Date.now(); write(kept); }
    if (my.ply < item.end) { if (item.at < 0) item.at = Math.min(my.ply + (mineAt(item, my.ply) ? 0 : 1), item.end - 1); item.slips += 1; }
    turn += 1;
    next();
  }
}

/** `only` (an opening's id, with its `side`): the drill opens on the variations of that opening. */
export function showDrill(deps, only, side) {
  app = deps;
  if (only && (side === "w" || side === "b")) { const kept = read(); kept.side = side; kept.from[side] = only; write(kept); }
  return start(read().side);
}
