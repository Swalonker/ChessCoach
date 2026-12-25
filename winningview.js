// The Who is winning? page (e4c5.org/winning, Train menu; Sebastian, 2026-12-25: "you look at the board and the
// only thing you have to say is if you are winning the position or not, just to get a better feeling of a situation").
//
// Ten positions in a round. You say winning, even or losing; then the bar above the board moves, the board shows
// why, and four signs under it say who has more: pieces, a safer king, more room, better pawns. "Show me" plays how
// it goes on, and a won position can be played out against the engine.
//
// app.js passes `deps`: { view, setNav, loading, track, newTag, buzz, Board, rating, playOut(fen, name, idea, back) }.

import { CHOICES, SETS, read, write, remember, load, round as pick } from "./winning.js?v=20261228u";
import { PIECES, boardRow } from "./pieces.js?v=20261228u";
import { Position } from "./position.js?v=20261228u";
import { boardSay } from "./boardsay.js?v=20261228u";
import { logAttempt } from "./traininglog.js?v=20261228u";

const V = "20261228u";
const FACE = `<img src="art/ai-coach.webp?v=${V}" alt="Coach">`;
const ROUND = 10;
const GOOD = "#2e9e5b", BAD = "#c94f4f";
const SIGNS = ["Pieces", "Kings", "Room", "Pawns"];
const TONE = ["good", "same", "bad"];

let app = null;
let my = null;            // the round: { set, list, at, picks: [your answers], over: its result has been shown }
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
const COLOUR = (p) => (p.why === "even" || p.why === "bishops" ? "#d9a441" : (p.arrows.length ? ownsArrow(p) : p.answer === 0) ? GOOD : BAD);
const ownsArrow = (p) => {          // whose piece the first arrow starts from
  const piece = new Position(p.fen).get(p.arrows[0].slice(0, 2));
  return Boolean(piece) && piece.color === p.me;
};
const marks = (p) => [...p.rings.map((s) => ({ uci: s + s, color: p.why === "bishops" ? "#d9a441" : p.why === "king" ? COLOUR(p) : BAD })), ...p.arrows.map((uci) => ({ uci, color: COLOUR(p) }))];

function ask() {
  turn += 1;
  const p = my.list[my.at];
  app.view.innerHTML = `<div class="puzzle win" id="win-page"><div class="stage">
      <div class="win-top"><div class="pz-tabs">${SETS.map((s) => `<button class="side-pick${s.id === my.set ? " on" : ""}" data-win-set="${s.id}" aria-pressed="${s.id === my.set}">${s.name}</button>`).join("")}</div>
        <p class="win-line"><span><b>You're ${side(p.me)}</b> · ${p.fen.split(" ")[1] === p.me ? "your" : "their"} move</span>
          <span class="win-dots" role="img" aria-label="Position ${my.at + 1} of ${my.list.length}">${my.list.map((q, i) => `<i class="${i < my.picks.length ? (my.picks[i] === q.answer ? "good" : "bad") : i === my.at ? "now" : ""}"></i>`).join("")}</span></p>
        <div class="win-bar ${p.me}" id="win-bar"><i></i><b id="win-num"></b></div></div>
      <div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>
      <div class="win-signs" id="win-signs"></div>
    </div><div class="side"><div class="scroll" id="win-side"><div class="card win-card"><h2>Who is winning?${app.newTag("who-is-winning")}</h2></div></div>
      <div class="dock"><div id="win-dock"><div class="trio">${CHOICES.map((name, i) => `<button class="btn quiet win-pick ${TONE[i]}" data-win-pick="${i}">${["Winning", "Even", "Losing"][i]}</button>`).join("")}</div></div></div></div></div>`;
  app.Board.mount({ fen: p.fen, legal: [], flipped: p.me === "b", last: squares(p.last), interactive: false, onMove: () => {} });
  el("win-page").onclick = pressed;
}

// Who a sign speaks for: extra pieces as pieces, the rest as a bar that leans to you or to them.
function signs(p) {
  const more = extras(p);
  return p.signs.map((n, i) => {
    const lean = Math.max(-1, Math.min(1, n / 2.5)), who = Math.abs(n) < 0.4 ? "same" : n > 0 ? "good" : "bad";
    const icons = (list) => [...list].slice(0, 4).map((ch) => `<span>${PIECES[ch]}</span>`).join("");
    return i === 0 && (more.you || more.them)
      ? `<div class="win-sign ${who}"><b>${SIGNS[i]}</b><div class="win-more"><em class="good">${more.you && `+${icons(more.you)}`}</em><em class="bad">${more.them && `−${icons(more.them)}`}</em></div></div>`
      : `<div class="win-sign ${who}" aria-label="${SIGNS[i]}: ${who === "same" ? "even" : who === "good" ? "better for you" : "better for them"}"><b>${SIGNS[i]}</b><div class="win-tug"><i style="${lean < 0 ? `right:50%;width:${-lean * 50}%` : `left:50%;width:${lean * 50}%`}"></i></div></div>`;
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
  el("win-bar").firstElementChild.style.width = `${share}%`;
  el("win-num").textContent = `${p.cp > 0 ? "+" : p.cp < 0 ? "−" : ""}${(Math.abs(p.cp) / 100).toFixed(1)}`;
  el("win-signs").innerHTML = signs(p);
  const head = `<b class="${right ? "good" : "bad"}">${right ? "Right." : `${CHOICES[p.answer]}.`}</b> `;
  el("win-side").innerHTML = `<div class="course-coach routine-say"><div class="course-who"><span class="q-face ai-face">${FACE}</span></div><p class="walk-say">${head}${p.text}</p></div>`;
  el("win-dock").innerHTML = `<div class="${p.answer === 0 ? "trio" : "pair"}"><button class="btn quiet" data-win="line">Show me</button>
    ${p.answer === 0 ? `<button class="btn quiet" data-win="play">Play it out</button>` : ""}<button class="btn" data-win="next">${last ? "Result" : "Next"}</button></div>`;
  show(p);
  boardSay(app.view.querySelector(".board-wrap"), { label: "Coach", html: head + p.text, face: FACE, flipped: p.me === "b", below: true,
    avoid: [...p.rings, ...p.arrows.flatMap((a) => squares(a)), ...squares(p.last)] });
}
const show = (p) => app.Board.show({ fen: p.fen, legal: [], interactive: false, last: squares(p.last), arrows: marks(p), lane: p.lane });

// How it goes on, by the engine: a move a second, then back to the position.
async function playLine(p) {
  const me = (turn += 1), board = new Position(p.fen);
  const say = app.view.querySelector(".board-say");
  if (say) say.classList.add("win-hush");
  for (const uci of p.line) {
    const mine = board.turn() === p.me;
    app.Board.show({ fen: board.fen(), legal: [], interactive: false, last: null, arrows: [{ uci, color: mine ? GOOD : "#d9a441" }] });
    await wait(550);
    if (me !== turn || !el("win-page")) return;
    board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    app.Board.show({ fen: board.fen(), legal: [], interactive: false, last: squares(uci) });
    await wait(650);
    if (me !== turn || !el("win-page")) return;
  }
  await wait(1500);
  if (me !== turn || !el("win-page")) return;
  if (say) say.classList.remove("win-hush");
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
  const lean = hopeful >= 2 && hopeful > gloomy * 2 ? "You think you're better than you are" : gloomy >= 2 && gloomy > hopeful * 2 ? "You're better than you think" : "";
  app.view.innerHTML = `<div class="card win-end" id="win-page"><h2>${right} of ${list.length} right</h2>
    <div class="win-dots big">${list.map((p, i) => `<i class="${picks[i] === p.answer ? "good" : "bad"}"></i>`).join("")}</div>
    ${lean ? `<p class="win-lean">${lean}: ${Math.max(hopeful, gloomy)} times.</p>` : ""}
    ${boardRow(missed.map(({ p, i }) => ({ fen: p.fen, side: p.me, last: squares(p.last), marks: p.rings.map((square) => ({ square, color: COLOUR(p) })).concat(p.arrows.map((uci) => ({ uci, color: COLOUR(p) }))),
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
async function start(set) {
  const me = (turn += 1);
  let list = [];
  try { list = await pick(set, ROUND); } catch (err) { return failed(set); }
  if (me !== turn) return;
  my = { set, list, at: 0, picks: [], over: false };
  boardPage();
  ask();
  window.scrollTo(0, 0);
}
function failed(set) {
  app.view.innerHTML = `<div class="card"><h2>The positions did not load</h2><button class="btn" id="retry">Try again</button></div>`;
  el("retry").onclick = () => start(set);
}

function pressed(event) {
  const b = event.target.closest("[data-win], [data-win-set], [data-win-pick], [data-win-back]");
  if (!b) return;
  const { win, winSet, winPick, winBack } = b.dataset;
  if (winSet) { write({ ...read(), set: winSet }); return start(winSet); }
  if (winPick) return answer(Number(winPick));
  if (winBack) return back(Number(winBack));
  const p = my.list[my.at];
  if (win === "line") return playLine(p);
  if (win === "again") return start(my.set);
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
  app.playOut({ fen: board.fen(), name: "You're winning. Prove it", ideas: [p.text], back: () => back(at) });
}

export function showWinning(deps) {
  app = deps;
  turn += 1;
  app.setNav("winning");
  app.track("view-winning");
  app.loading();
  const kept = read().set;
  start(SETS.some((s) => s.id === kept) ? kept : app.rating >= 1400 ? "look" : "count");
}
