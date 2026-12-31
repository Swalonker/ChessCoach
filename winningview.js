// The Who is winning? page (e4c5.org/winning, Train menu; Sebastian, 2026-12-25: "you look at the board and the
// only thing you have to say is if you are winning the position or not, just to get a better feeling of a situation").
//
// Ten positions in a round. You say winning, even or losing; then the bar above the board moves, the board shows
// why, and four signs under it say who has more: pieces, a safer king, more room, better pawns. "Show me" plays how
// it goes on, and a won position can be played out against the engine.
//
// How hard: four levels above the board. Yours is the one of your highest puzzle rating until you choose another.
//
// app.js passes `deps`: { view, setNav, track, newTag, buzz, Board, rating, peak (highest puzzle rating), playOut(fen, name, idea, back) }.

export { load } from "./winning.js?v=20261233f";
import { CHOICES, LEVELS, levelFor, marksOf, read, write, remember, round as pick } from "./winning.js?v=20261233f";
import { PIECES, boardRow } from "./pieces.js?v=20261233f";
import { Position } from "./position.js?v=20261233f";
import { logAttempt } from "./traininglog.js?v=20261233f";
import { faceImg } from "./coaches.js?v=20261233f";

const V = "20261233f";
const ROUND = 10;
const MINE = "#2e9e5b", THEIRS = "#d9a441";
const SIGNS = ["Pieces", "Kings", "Room", "Pawns"];
const TONE = ["good", "same", "bad"];

let app = null;
let my = null;            // the round: { level, list, at, picks: [your answers], over: its result has been shown }
let turn = 0;             // grows with every screen, so that a line that still plays stops
const el = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const side = (c) => (c === "w" ? "White" : "Black");
const squares = (uci) => [uci.slice(0, 2), uci.slice(2, 4)];

// What each side has that the other has not, as { you: "QP", them: "n" } in FEN letters. A knight for a bishop is even.
function extras(p) {
  const n = {}, out = { you: "", them: "" };
  for (const ch of p.fen.split(" ")[0]) if (/[a-z]/i.test(ch)) n[ch.toLowerCase()] = (n[ch.toLowerCase()] || 0) + ((ch < "a") === (p.me === "w") ? 1 : -1);
  if (n.n * n.b < 0) { const m = Math.min(Math.abs(n.n), Math.abs(n.b)) * Math.sign(n.n); n.n -= m; n.b += m; }
  for (const t of "qrbnp") if (n[t]) {
    const mine = n[t] > 0, white = mine === (p.me === "w");
    out[mine ? "you" : "them"] += (white ? t.toUpperCase() : t).repeat(Math.abs(n[t]));
  }
  return out;
}

// ------------------------------------------------------------ a position
function ask() {
  turn += 1;
  const p = my.list[my.at];
  app.view.innerHTML = `<div class="puzzle win" id="win-page"><div class="stage">
      <div class="win-top"><div class="pz-tabs">${LEVELS.map((s) => `<button class="side-pick${s.id === my.level ? " on" : ""}" data-win-set="${s.id}" aria-pressed="${s.id === my.level}">${s.name}</button>`).join("")}</div>
        <p class="win-line"><span><b>You're ${side(p.me)}</b> · ${p.fen.split(" ")[1] === p.me ? "your" : "their"} move</span>
          <span class="win-dots" role="img" aria-label="Position ${my.at + 1} of ${my.list.length}">${my.list.map((q, i) => `<i class="${i < my.picks.length ? (my.picks[i] === q.answer ? "good" : "bad") : i === my.at ? "now" : ""}"></i>`).join("")}</span></p>
        <div class="win-say" id="win-say" hidden></div>
        <div class="win-bar ${p.me}" id="win-bar"><i></i><b id="win-num"></b></div></div>
      <div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>
      <div class="win-signs">${signs(p, false)}</div>
    </div><div class="side"><div class="scroll" id="win-side"><div class="card win-card"><h2>Who is winning?${app.newTag("who-is-winning")}</h2></div><div class="win-signs">${signs(p, false)}</div></div>
      <div class="dock"><div id="win-dock"><div class="trio">${CHOICES.map((name, i) => `<button class="btn quiet win-pick ${TONE[i]}" data-win-pick="${i}">${["Winning", "Even", "Losing"][i]}</button>`).join("")}</div></div></div></div></div>`;
  app.Board.mount({ fen: p.fen, legal: [], flipped: p.me === "b", last: squares(p.last), interactive: false, onMove: () => {} });
  el("win-page").onclick = pressed;
}

// Who a sign speaks for: extra pieces as pieces, the rest as a bar that leans to you or to them.
// Before the answer they stand empty: four things to look at.
function signs(p, told = true) {
  const more = told ? extras(p) : { you: "", them: "" };
  return p.signs.map((x, i) => {
    const n = told ? x : 0;
    const lean = Math.max(-1, Math.min(1, n / 2.5)), who = Math.abs(n) < 0.4 ? "same" : n > 0 ? "good" : "bad";
    const icons = (list) => [...new Set(list)].map((ch) => `${list.split(ch).length > 2 ? list.split(ch).length - 1 : ""}<span>${PIECES[ch]}</span>`).join("");
    return i === 0 && (more.you || more.them)
      ? `<div class="win-sign ${who}"><b>${SIGNS[i]}</b><div class="win-more"><em class="good">${more.you && `+${icons(more.you)}`}</em><em class="bad">${more.them && `−${icons(more.them)}`}</em></div></div>`
      : `<div class="win-sign ${who}" aria-label="${SIGNS[i]}${!told ? "" : who === "same" ? ": even" : who === "good" ? ": better for you" : ": better for them"}"><b>${SIGNS[i]}</b><div class="win-tug"><i style="${lean < 0 ? `right:50%;width:${-lean * 50}%` : `left:50%;width:${lean * 50}%`}"></i></div></div>`;
  }).join("");
}

function answer(choice) {
  const p = my.list[my.at], right = choice === p.answer;
  if (my.picks.length > my.at) return;
  my.picks.push(choice);
  remember(p.id, right);
  logAttempt("winning", `${p.set}/${p.id}`, right);
  app.buzz(right ? "move" : "wrong");
  tell(p, choice);
}

function tell(p, choice) {
  turn += 1;
  const right = choice === p.answer, last = my.over || my.at === my.list.length - 1;
  el("win-page").querySelectorAll(".win-dots i")[my.at].className = right ? "good" : "bad";
  // The same curve as the site's winning chances: three pawns are about 75 of 100.
  const share = 100 / (1 + Math.exp(-0.00368208 * p.cp));
  el("win-bar").classList.add("on");
  el("win-bar").classList.toggle("far", share < 18);          // no room for the number on your side
  el("win-bar").firstElementChild.style.width = `${share}%`;
  el("win-num").textContent = `${p.cp > 0 ? "+" : p.cp < 0 ? "−" : ""}${(Math.abs(p.cp) / 100).toFixed(1)}`;
  const head = `<b class="${right ? "good" : "bad"}">${right ? "Right." : "Not quite."}</b> ${right ? "" : `<b>${CHOICES[p.answer]}.</b> `}`;
  el("win-side").innerHTML = `<div class="course-coach routine-say"><div class="course-who"><span class="q-face ai-face">${faceImg()}</span></div><p class="walk-say">${head}${p.text}</p></div><div class="win-signs"></div>`;
  for (const box of el("win-page").querySelectorAll(".win-signs")) box.innerHTML = signs(p);
  // On a phone the words take the place of the tabs, so that they are in view with the whole board.
  el("win-say").innerHTML = `${faceImg()}<p>${head}${p.text}</p>`;
  el("win-say").hidden = false;
  el("win-page").classList.add("told");
  el("win-dock").innerHTML = `<div class="${p.answer === 0 ? "trio" : "pair"}"><button class="btn quiet" data-win="line">Show me</button>
    ${p.answer === 0 ? `<button class="btn quiet" data-win="play">Play it out</button>` : ""}<button class="btn" data-win="next">${last ? "Result" : "Next"}</button></div>`;
  show(p);
}
const show = (p) => app.Board.show({ fen: p.fen, legal: [], interactive: false, last: squares(p.last), ...marksOf(p) });

// How it goes on, by the engine: a move a second, then back to the position.
async function playLine(p) {
  const me = (turn += 1), board = new Position(p.fen);
  for (const uci of p.line) {
    const mine = board.turn() === p.me;
    app.Board.show({ fen: board.fen(), legal: [], interactive: false, last: null, arrows: [{ uci, color: mine ? MINE : THEIRS }] });
    await wait(550);
    if (me !== turn || !el("win-page")) return;
    board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    app.Board.show({ fen: board.fen(), legal: [], interactive: false, last: squares(uci) });
    await wait(650);
    if (me !== turn || !el("win-page")) return;
  }
  await wait(1500);
  if (me !== turn || !el("win-page")) return;
  show(p);
}

// ------------------------------------------------------------ the end of a round
function result() {
  turn += 1;
  my.over = true;
  const { list, picks } = my, right = list.filter((p, i) => picks[i] === p.answer).length;
  // Which way you were wrong: that is what your feeling does.
  const hopeful = list.filter((p, i) => picks[i] < p.answer).length, gloomy = list.filter((p, i) => picks[i] > p.answer).length;
  const missed = list.map((p, i) => ({ p, i })).filter(({ p, i }) => picks[i] !== p.answer);
  const lean = hopeful >= 2 && hopeful > gloomy * 2 ? "you thought you were better than you were" : gloomy >= 2 && gloomy > hopeful * 2 ? "you were better than you thought" : "";
  app.view.innerHTML = `<div class="card win-end" id="win-page"><h2>${right} of ${list.length} right</h2>
    <div class="win-dots big">${list.map((p, i) => `<i class="${picks[i] === p.answer ? "good" : "bad"}"></i>`).join("")}</div>
    ${lean ? `<p class="win-lean">${Math.max(hopeful, gloomy)} times ${lean}.</p>` : ""}
    ${boardRow(missed.map(({ p, i }) => ({ fen: p.fen, side: p.me, last: squares(p.last), marks: marksOf(p).arrows,
      word: `<b>${CHOICES[p.answer]}</b>`, act: `data-win-back="${i}"` })))}
    <div class="win-go"><button class="btn" data-win="again">Next ${ROUND}</button></div></div>`;
  delete document.getElementById("app").dataset.view;
  document.getElementById("app").dataset.layout = "narrow";
  el("win-page").onclick = pressed;
  window.scrollTo(0, 0);
}
// A missed one from the result, once more on the big board with its reasons.
function back(i) {
  boardPage();
  my.at = i;
  ask();
  tell(my.list[i], my.picks[i]);
  window.scrollTo(0, 0);
}

// ------------------------------------------------------------ the page
function boardPage() {
  app.setNav("winning");
  document.getElementById("app").dataset.view = "puzzle";       // the layout of a board page
}
async function start(level) {
  const me = (turn += 1), list = await pick(level, ROUND);      // app.js has loaded the positions
  if (me !== turn) return;
  my = { level, list, at: 0, picks: [], over: false };
  boardPage();
  ask();
  window.scrollTo(0, 0);
}

function pressed(event) {
  const b = event.target.closest("[data-win], [data-win-set], [data-win-pick], [data-win-back]");
  if (!b) return;
  const { win, winSet, winPick, winBack } = b.dataset;
  if (winSet) { write({ ...read(), level: winSet }); return start(winSet); }
  if (winPick) return answer(Number(winPick));
  if (winBack) return back(Number(winBack));
  const p = my.list[my.at];
  if (win === "line") return playLine(p);
  if (win === "again") return start(my.level);
  if (win === "play") return play(p);
  if (my.over || my.at >= my.list.length - 1) return result();
  my.at += 1;
  ask();
  window.scrollTo(0, 0);
}

// Played out from here: when it is their move, the engine's move is made first, so that you start.
function play(p) {
  const board = new Position(p.fen);
  if (board.turn() !== p.me) { const uci = p.line[0]; board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); }
  turn += 1;
  const at = my.at;
  app.playOut({ fen: board.fen(), name: "You're winning. Prove it", ideas: [p.text], how: "Why you're winning", back: () => back(at) });
}

export function showWinning(deps) {
  app = deps;
  turn += 1;
  app.track("view-winning");
  const kept = read().level;
  start(LEVELS.some((l) => l.id === kept) ? kept : levelFor(app.peak || app.rating));
}
