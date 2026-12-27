// "Your habits": the thinking mistake behind your lost points, found by habits.js in all your games of
// both sites. It stands on top of the Weak spots page (fillHabits) and on the home page's "Recommended for
// you" card (the summary app.js keeps), and each habit has a lesson made of your own games (showHabit):
//
//   Your games   your own moments play on the board: their move in orange, what it threatens in red,
//                your move with a 1 and the answer to it with a 2, and one sentence of the coach
//   Their move   (the habits about the board) the same positions as a task: first you play what THEY want
//                to do, then your own move, which Stockfish checks
//   Practise     the puzzles of those moments, Win it: the won positions played out against a bot
//
// A lesson is a screen below Puzzles like the Weak spots page; it has no address of its own. The page shell
// (numbered steps, what is done) is learnpath.js, the board beside the coach is that of the tactics path.

import * as path from "./learnpath.js?v=2026123131m";
import { Position } from "./position.js?v=2026123131m";
import { legalMoves } from "./core.js?v=2026123131m";
import { dayText, miniArrow, stillBoard } from "./pieces.js?v=2026123131m";
import { habitsSoon, examplesOf, framesOf, pictureOf, sceneOf, strikes } from "./habits.js?v=2026123131m";
import { USUAL } from "./habitsusual.js?v=2026123131m";
import { newTag } from "./whatsnew.js?v=2026123131m";
import { faceImg } from "./coaches.js?v=2026123131m";

const V = "2026123131m";
const AREA = "habits";        // the name of these lessons in learnpath.js
const THEIRS = "#e8913a", THREAT = "#d1524b", MINE = "#2e9e5b", SLIP = "#c94f4f", REPLY = "#d9a441", SPOT = "#e0b93a";
const GOOD = "#74b37d";       // a good move that is not the best one (the Good badge of core.js)
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const rich = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const squares = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);
function afterFen(fen, uci) {
  const board = new Position(fen);
  board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return board.fen();
}

let app = null;
let turn = 0;                 // goes up whenever the board is given something else to do
let found = null, foundFor = "";
let resume = null;            // {key, i}: the game of a lesson you left for its review, to come back to

// ------------------------------------------------------------ what your games show
const signature = (games) => `${games.length}.${games.reduce((n, g) => n + ((g.mistakes && g.mistakes.length) || 0), 0)}.${games.length ? games[games.length - 1].id || "" : ""}`;

/** The habits of these games (habits.js), worked out once for as long as the games stay the same. A promise. */
export function find(games) {
  const key = signature(games);
  if (foundFor !== key) { foundFor = key; found = habitsSoon(games, USUAL); }
  return found;
}

/** The habits worth telling, the one that costs most first. */
const told = (h) => (h ? h.list.filter((x) => x.sure && x.score > 0) : []);

/**
 * What app.js keeps of it, so that the home page's card needs none of this code and the card on the Weak spots
 * page stands there at once on a later visit:
 * {sig, games, rating, list: [{key, name, title, ask, share, count, ratio, gap, ids}], pic: {fen, side, last, marks} | null,
 *  card: what cardOf() gives}
 */
export async function summary(games) {
  const h = await find(games), list = told(h);
  const top = list[0], row = top && examplesOf(top, 1)[0];
  return { sig: signature(games), games: h ? h.games : 0, rating: h ? h.rating : null,
    list: list.map((x) => ({ key: x.key, name: x.name, title: x.title, ask: x.ask, share: x.share, count: x.count, ratio: x.ratio, gap: x.gap, ids: (x.ids || []).slice(0, 40) })),
    pic: row ? pictureOf(row, top.key) : null, card: cardOf(h) };
}
export { signature };

// ------------------------------------------------------------ pictures
const arrows = (pic) => (pic.marks.length ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${pic.marks.map((a) => miniArrow(a.uci, a.color, pic.side === "b", a.dashed)).join("")}</svg>` : "");
const still = (pic) => (pic ? stillBoard(pic.fen, pic.side, pic.last) + arrows(pic) : "");

// "6 in 10 games" against the players of your rating: two bars, the longer one fills the row. v: {mine, theirs, rated}.
function versus(v) {
  if (!v) return "";
  const most = Math.max(v.mine, v.theirs, 0.1), n = (t) => (t >= 9.5 ? Math.round(t) : Math.round(t * 10) / 10);
  const row = (who, t, me) => `<div class="hb-vs-row${me ? " me" : ""}"><span>${who}</span><div class="bar"><i style="width:${Math.max(3, (100 * t) / most)}%"></i></div><b>${n(t)}</b></div>`;
  return `<div class="hb-vs" role="img" aria-label="In 10 games: you ${n(v.mine)}, players rated about ${v.rated} ${n(v.theirs)}">
    ${row("You", v.mine, true)}${row(`Rated ${v.rated}`, v.theirs, false)}<small>times in 10 games</small></div>`;
}

// After a loss: your score in the next game of the same sitting, and in all other games.
function lossBars(tilt) {
  const pct = (v) => Math.round(100 * v);
  const row = (who, v, me, n) => `<div class="hb-vs-row${me ? " me" : ""}"><span>${who}</span><div class="bar"><i style="width:${Math.max(3, pct(v))}%"></i></div><b>${pct(v)}%</b><em>${n} games</em></div>`;
  return `<div class="hb-vs wide" role="img" aria-label="Your score right after a loss ${pct(tilt.score)}%, in your other games ${pct(tilt.other)}%">
    ${row("Other games", tilt.other, false, tilt.rest)}${row("Right after a loss", tilt.score, true, tilt.after)}${tilt.two >= 12 && tilt.twice < tilt.score ? row("After two losses", tilt.twice, true, tilt.two) : ""}<small>your score</small></div>`;
}

// What is left of your time after move 10, 20, 30 and 40: yours beside that of players of your rating.
function leftChart(clock, h) {
  const marks = clock.marks.map((n, k) => ({ n, mine: clock.left[k], theirs: clock.usualLeft[k] })).filter((m) => m.mine != null);
  if (marks.length < 2) return "";
  const pct = (v) => Math.round(100 * v), rated = h.rated, both = marks.some((m) => m.theirs != null);
  return `<div class="hb-cols" role="img" aria-label="${marks.map((m) => `After move ${m.n} you have ${pct(m.mine)}% of your time left${m.theirs != null ? `, players rated ${rated} have ${pct(m.theirs)}%` : ""}`).join(". ")}">
      ${marks.map((m) => `<div class="hb-col"><div class="hb-col-bars"><i class="me" style="height:${Math.max(2, pct(m.mine))}%"><b>${pct(m.mine)}</b></i>${m.theirs != null ? `<i style="height:${Math.max(2, pct(m.theirs))}%"><b>${pct(m.theirs)}</b></i>` : ""}</div><span>Move ${m.n}</span></div>`).join("")}
    </div>
    <p class="hb-key"><span><i class="lost"></i>You</span>${both ? `<span><i class="them"></i>Rated ${rated}</span>` : ""}<span>% of the time left</span></p>`;
}

// Of 100 moves, how many you play short of time.
function shortBars(clock, h) {
  if (clock.share == null) return "";
  const mine = 100 * clock.share, theirs = clock.usualShare == null ? null : 100 * clock.usualShare, most = Math.max(mine, theirs || 0, 1), n = (v) => Math.round(v * 10) / 10;
  const row = (who, v, me) => `<div class="hb-vs-row${me ? " me" : ""}"><span>${who}</span><div class="bar"><i style="width:${Math.max(3, (100 * v) / most)}%"></i></div><b>${n(v)}</b></div>`;
  return `<div class="hb-vs" role="img" aria-label="Of 100 moves you play ${n(mine)} short of time">
    ${row("You", mine, true)}${theirs == null ? "" : row(`Rated ${h.rated}`, theirs, false)}<small>of 100 moves, short of time</small></div>`;
}

// One square a game, oldest first: short of time in gold, lost on time in red.
function flagRow(h) {
  if (!h.clock || !h.clock.games) return "";
  const cells = h.clock.games.slice(-120).map((g) => `<i class="${g.flagged ? "lost" : g.low ? "low" : ""}"></i>`).join("");
  const short = h.clock.games.filter((g) => g.low || g.flagged).length;
  return `<div class="hb-squares" role="img" aria-label="${short} of ${h.clock.timed} games short of time, ${h.clock.flagged} lost on time">${cells}</div>
    <p class="hb-key"><span><i class="low"></i>Short of time: ${short} of ${h.clock.timed} games</span><span><i class="lost"></i>Lost on time: ${h.clock.flagged}${h.clock.usualFlagged != null ? ` (rated ${h.rated}: ${Math.round(h.clock.usualFlagged)})` : ""}</span></p>`;
}

// ------------------------------------------------------------ on the Weak spots page
/**
 * What the card shows, as plain data that can be kept from one visit to the next:
 * {games, sites: {lichess, chesscom}, tilt: {score, other, rest, after, two, twice} | null,
 *  list: [{key, name, title, share, count, games, versus: {mine, theirs, rated} | null, pics: [{fen, side, last, marks}]}]}
 * The habit that costs most comes first and has three pictures, the others one. Nothing to tell: null.
 */
function cardOf(h) {
  const list = told(h);
  if (!list.length) return null;
  const rated = h.rated, t = h.tilt;
  return { games: h.games, sites: { lichess: h.sites.lichess || 0, chesscom: h.sites.chesscom || 0 },
    tilt: t && list.some((x) => x.key === "tilt") ? { score: t.score, other: t.other, rest: t.rest, after: t.after, two: t.two, twice: t.twice } : null,
    list: list.map((x, i) => ({ key: x.key, name: x.name, title: x.title, share: x.share, count: x.count, games: x.games,
      versus: x.usual ? { mine: (10 * x.yours) / h.compared, theirs: (10 * x.usual) / h.compared, rated } : null,
      pics: x.key === "tilt" ? [] : examplesOf(x, i ? 1 : 3).map((r) => pictureOf(r, x.key)) })) };
}

function drawCard(box, card) {
  const [top, ...rest] = card.list;
  const pic = (x) => (x.key === "tilt" ? `<div class="hb-chart">${lossBars(card.tilt)}</div>` : x.pics[0] ? still(x.pics[0]) : "");
  const sites = [card.sites.lichess && `Lichess ${card.sites.lichess}`, card.sites.chesscom && `Chess.com ${card.sites.chesscom}`].filter(Boolean);
  box.innerHTML = `<div class="card wide hb-card">
      <p class="eyebrow">Your habits${newTag("habits")} · ${card.games} games${sites.length > 1 ? ` · ${sites.join(" · ")}` : ""}</p>
      <div class="hb-top">
        <div class="hb-shots" style="--n:${Math.max(1, top.pics.length)}">${top.pics.length ? top.pics.map((one) => `<span class="tree-board">${still(one)}</span>`).join("") : pic(top)}</div>
        <div class="hb-what">
          <span class="tile-badge">Costs you most</span>
          <h2>${esc(top.title)}</h2>
          <div class="plan-row weak-row first">${top.key === "tilt" ? "" : `<div class="bar"><i style="width:${Math.max(2, top.share)}%"></i></div>`}
            <div class="line"><span class="count">${top.key === "tilt" ? `${top.count} games right after a loss` : `${top.share}% of your lost points · ${top.count} times in ${top.games} game${top.games === 1 ? "" : "s"}`}</span></div></div>
          ${versus(top.versus)}
          <button class="btn" data-habit="${top.key}">${path.progress(AREA, top.key).done.length ? "Carry on" : "Start"}</button>
        </div>
      </div>
      ${rest.length ? path.tiles(rest.map((x) => ({ id: x.key, name: x.name, pic: pic(x), tag: x.key === "tilt" ? "" : `${x.share}%` }))) : ""}
    </div>`;
  box.removeAttribute("data-waiting");
  for (const b of box.querySelectorAll("[data-habit]")) b.onclick = () => showHabit(b.dataset.habit, app);
  path.wirePick(box, (key) => showHabit(key, app));
}

/**
 * Fills the box on top of the Weak spots page. `deps`: what app.js hands over (see openHabit there). `kept`: the
 * summary of an earlier visit (knownHabits in app.js). With it the card stands there at once, and the games are
 * read again only when some were added since (kept.old). Too few games to tell a habit: the box goes away.
 */
export async function fillHabits(box, deps, kept = null) {
  app = deps;
  const games = app.games(), before = kept && kept.card && kept.card.list && kept.card.list.length ? kept.card : null;
  if (before) drawCard(box, before);
  // Nothing new: the games are read while the page is at rest, so that a lesson opens without a wait.
  if (before && !kept.old) { (window.requestIdleCallback || setTimeout)(() => find(games)); return; }
  const h = await find(games);
  if (!box.isConnected) return;
  const card = cardOf(h);
  if (!card) { box.hidden = true; return; }
  if (!before || JSON.stringify(card) !== JSON.stringify(before)) drawCard(box, card);
}

// ------------------------------------------------------------ the lesson of a habit
const STEPS = {
  threat: [["games", "Your games"], ["their", "Their move"]],
  own: [["games", "Your games"], ["their", "Their answer"]],
  chance: [["games", "Your games"], ["practise", "Practise"]],
  ahead: [["games", "Your games"], ["win", "Win it"]],
  again: [["games", "Your games"], ["practise", "Practise"]],
  rush: [["games", "Your games"], ["practise", "Practise"]],
  clock: [["clock", "Your clock"], ["games", "Your games"]],
  tilt: [["loss", "After a loss"]],
  repeat: [["games", "Your games"], ["practise", "Practise"]],
};

/** The lesson of the habit `key`, at the step `at` or where you left it. `back`: {label, go}, where its Back leads (the Weak spots page when left out). */
export async function showHabit(key, deps, at = null, back = null) {
  app = deps;
  const me = (turn += 1);
  app.setNav("puzzles", { deep: true });
  const here = app.nav();
  window.scrollTo(0, 0);
  app.track("habit-open");
  if (foundFor !== signature(app.games())) app.loading();
  const h = await find(app.games());
  if (me !== turn || app.nav() !== here) return;
  const x = told(h).find((y) => y.key === key);
  if (!x) return app.weak();
  const home = back || { label: "Weak spots", go: () => app.weak() };
  const list = STEPS[key].map(([id, name]) => ({ id, name })), p = path.progress(AREA, key);
  const open = at || (list.some((s) => s.id === p.at) ? p.at : null) || (list.find((s) => !p.done.includes(s.id)) || list[0]).id;
  const pics = () => { const done = path.progress(AREA, key).done; return list.map((s) => ({ ...s, pic: "", done: done.includes(s.id) })); };
  const draw = (step) => {
    path.stepAt(AREA, key, step);
    app.view.innerHTML = path.shell({ back: home.label, pic: "", eyebrow: "Your habit", title: x.name, steps: pics(), at: step });
    app.view.querySelector(".path").classList.add("tp-page", "hb-page");
    document.getElementById("app").dataset.layout = "theme";
    path.wireShell(app.view, (s) => { turn += 1; draw(s); }, () => { turn += 1; home.go(); });
    const ctx = { x, h, list, home, back, body: document.getElementById("path-body"), go: (s) => { turn += 1; draw(s); },
      done: (s) => { path.stepDone(AREA, key, s); path.drawSteps(app.view, pics(), step, (id) => { turn += 1; draw(id); }); },
      after: (s) => list[list.findIndex((y) => y.id === s) + 1] || null };
    ({ games: stepGames, their: stepTheir, practise: stepPractise, win: stepWin, clock: stepClock, loss: stepLoss })[step](ctx);
  };
  draw(open);
}

// The end of a step: on to the next one, or back to where the lesson was opened.
const nextRow = (ctx, step) => { const next = ctx.after(step); return next ? path.nextButton(next.name) : `<button class="btn path-next" id="path-next">${esc(ctx.home.label)} &#8250;</button>`; };
function wireNext(ctx, step) {
  const b = document.getElementById("path-next"), next = ctx.after(step);
  if (b) b.onclick = () => { turn += 1; if (next) ctx.go(next.id); else ctx.home.go(); };
}

const boardHtml = `<div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>`;
const stage = (more = "") => `<div class="tp-stage">
    <div class="tp-board">${boardHtml}</div>
    <div class="card tp-side">
      <div class="course-coach"><div class="course-who"><span class="q-face course-face">${faceImg()}</span>
          <div class="hb-beside"><p class="course-move"><span id="hb-move"></span><span class="hb-n" id="hb-n"></span></p><div class="hb-meter" id="hb-meter"></div></div></div>
        <p class="walk-say" id="hb-cap"></p></div>
      <div class="tp-dock" id="hb-dock"></div>
      ${more}
    </div></div>`;
const live = (me) => me === turn && Boolean(document.getElementById("hb-cap"));
function tell(words, move = null) {
  const el = document.getElementById("hb-cap"), over = document.getElementById("hb-move");
  if (!el) return;
  if (move != null) over.textContent = move;
  el.innerHTML = rich(words);
}
function dock(html) {
  const el = document.getElementById("hb-dock");
  if (el) el.innerHTML = html;
  return el;
}
const gameLine = (game) => [game.opponent ? `vs ${game.opponent}` : "", dayText(game.date)].filter(Boolean).join(" · ");

// What goes with a frame besides the board: your winning chances, the seconds you took, the seconds you had.
function meter(f) {
  const el = document.getElementById("hb-meter");
  if (!el) return;
  if (f.chances != null) {
    el.innerHTML = `<div class="hb-chances" role="img" aria-label="Your winning chances: ${f.chances} of 100"><i style="width:${f.chances}%"></i></div><small>Your winning chances</small>`;
  } else if (f.seconds) {
    const most = Math.max(f.seconds.spent, f.seconds.pace, 1), sec = (n) => `${Math.round(n * 10) / 10} s`;
    el.innerHTML = `<div class="hb-vs"><div class="hb-vs-row me"><span>This move</span><div class="bar"><i style="width:${Math.max(3, (100 * f.seconds.spent) / most)}%"></i></div><b>${sec(f.seconds.spent)}</b></div>
      <div class="hb-vs-row"><span>Your usual move</span><div class="bar"><i style="width:${(100 * f.seconds.pace) / most}%"></i></div><b>${sec(f.seconds.pace)}</b></div></div>`;
  } else if (f.left != null) {
    const s = Math.max(0, Math.round(f.left));
    el.innerHTML = `<span class="hb-clock">${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</span>`;
  }
}

function showFrame(f, flipped, first) {
  const shown = { fen: f.fen, legal: [], interactive: false, last: f.last, arrows: f.arrows.map((a) => ({ ...a, opacity: 0.92 })) };
  if (first) app.Board.mount({ fen: f.fen, legal: [], flipped, last: f.last, interactive: false, onMove: () => {} });
  app.Board.show(shown);
  if (f.say) tell(f.say, f.move);
  meter(f);
}

// ---- Your games: the moments of the habit play on the board, one game after the other.
function stepGames(ctx) {
  const { x, body } = ctx, rows = examplesOf(x, 5);
  if (!rows.length) { ctx.done("games"); body.innerHTML = `<div class="card"><h2>Nothing to show yet</h2>${nextRow(ctx, "games")}</div>`; wireNext(ctx, "games"); return; }
  body.innerHTML = stage(`<p class="hb-from"><span id="hb-from"></span><button class="btn quiet" id="hb-open">Open the game</button></p>`);
  const from = resume && resume.key === x.key ? Math.min(resume.i, rows.length - 1) : 0;
  resume = null;
  const play = async (i) => {
    const me = (turn += 1), row = rows[i], frames = framesOf(row, x.key), s = sceneOf(row.m, row.game);
    document.getElementById("hb-n").textContent = `${i + 1} / ${rows.length}`;
    document.getElementById("hb-from").textContent = gameLine(row.game);
    document.getElementById("hb-open").onclick = () => { turn += 1; resume = { key: x.key, i }; app.review(row.game, s.ply + 1, { label: "Back to your habit", go: () => showHabit(x.key, app, "games", ctx.back) }); };
    const last = i === rows.length - 1;
    dock(`<div class="pair"><button class="btn quiet" id="hb-again">Again</button>${last ? nextRow(ctx, "games") : `<button class="btn" id="hb-next" data-key="1">Next</button>`}</div>`);
    document.getElementById("hb-again").onclick = () => play(i);
    if (last) { ctx.done("games"); wireNext(ctx, "games"); } else document.getElementById("hb-next").onclick = () => play(i + 1);
    document.getElementById("hb-meter").innerHTML = "";
    for (let j = 0; j < frames.length; j += 1) {
      if (j) await wait(1500 + 34 * frames[j - 1].say.length);
      if (!live(me)) return;
      showFrame(frames[j], s.me === "b", j === 0);
    }
  };
  play(from);
}

// ---- Their move (their threat, or their answer to your move): you play it, then your own.
// The positions are your own moments where one move of theirs tells it all.
function drills(x, n) {
  const rows = [], seen = new Set();
  for (const r of x.own) {
    const s = sceneOf(r.m, r.game);
    if (!s || !s.blow || s.blow.kind !== "one" || seen.has(r.game) || !s.best) continue;
    seen.add(r.game); rows.push(r);
    if (rows.length === n) break;
  }
  return rows;
}
function stepTheir(ctx) {
  const { x, body } = ctx, rows = drills(x, 6), own = x.key === "own";
  if (!rows.length) return stepPractise(ctx, "their");
  body.innerHTML = stage();
  let seen = 0;                // how many of their moves you saw at the first try
  const ask = (i) => {
    const me = (turn += 1), row = rows[i], s = sceneOf(row.m, row.game), blow = s.blow, flipped = s.me === "b";
    const start = own ? s.then : s.turned, hit = blow.moves[0].uci;
    const lead = own ? [{ uci: s.mine.uci, color: SLIP, opacity: 0.9, label: "1" }] : s.last ? [{ uci: s.last.uci, color: THEIRS, opacity: 0.9 }] : [];
    const shown = own ? squares(s.mine.uci) : squares(s.last && s.last.uci);
    let phase = "their", tries = 0, misses = 0;
    document.getElementById("hb-n").textContent = `${i + 1} / ${rows.length}`;
    document.getElementById("hb-meter").innerHTML = "";
    dock("");
    const question = own ? `You played **${s.mine.san}**. What does it allow? Play their move.`
      : s.last && s.x.fresh ? `They played **${s.last.san}**. What does it threaten? Play their move.` : "What do they threaten? Play their move.";
    const theirs = (ring = false) => {
      app.Board.show({ fen: start, legal: legalMoves(start), interactive: true, last: shown, arrows: [...lead, ...(ring ? [{ square: hit.slice(0, 2), color: SPOT }] : [])] });
    };
    const mine = (more = []) => {
      app.Board.show({ fen: s.fen, legal: legalMoves(s.fen), interactive: true, last: squares(s.last && s.last.uci), arrows: [{ uci: hit, color: THREAT, opacity: 0.9 }, ...more] });
    };
    const said = framesOf(row, x.key)[own ? 1 : 0].say;
    const toMine = (found) => {
      phase = "mine"; tries = 0;
      if (found && !misses) seen += 1;
      if (own) {
        // Their answer stands on the board for a moment, then your move is taken back.
        app.Board.show({ fen: start, legal: [], interactive: false, last: shown, arrows: [...lead, { uci: hit, color: REPLY, dashed: true, opacity: 0.92, label: "2" }] });
        tell(`${said} Take it back: what do you play?`, `${s.no}${s.mine.san}`);
        return setTimeout(() => { if (live(me) && phase === "mine") app.Board.show({ fen: s.fen, legal: legalMoves(s.fen), interactive: true, last: squares(s.last && s.last.uci), arrows: [] }); }, 1600);
      }
      mine();
      tell(`${said} Your move.`, s.last ? `${s.last.no}${s.last.san}` : "");
    };
    const end = (words, move, fen, last, list) => {
      phase = "over";
      app.Board.show({ fen, legal: [], interactive: false, last, arrows: list });
      tell(words, move);
      const final = i === rows.length - 1;
      if (final) { ctx.done("their"); app.track("habit-drill"); }
      if (final) setTimeout(() => { if (live(me)) tell(x.ask, ""); }, 2200);
      dock(final ? `<p class="hb-score"><b>${seen} of ${rows.length}</b> seen at the first try</p><div class="pair"><button class="btn quiet" id="hb-again">Again</button>${nextRow(ctx, "their")}</div>`
        : `<button class="btn" id="hb-next" data-key="1">Next</button>`);
      if (final) { document.getElementById("hb-again").onclick = () => { seen = 0; ask(0); }; wireNext(ctx, "their"); } else document.getElementById("hb-next").onclick = () => ask(i + 1);
    };
    const played = async (uci) => {
      if (!live(me) || phase === "over" || phase === "busy") return;
      if (phase === "their") {
        const want = blow.how === "mate" ? 100 : Math.max(1, blow.gain - 1);
        if (uci.slice(0, 4) === hit.slice(0, 4) || strikes(start, uci) >= want) return toMine(true);
        tries += 1; misses += 1;
        app.Board.react("bad");
        if (tries >= 3) return setTimeout(() => { if (live(me)) toMine(false); }, 450);
        tell(tries >= 2 ? "Not that one. Look at the ringed piece." : `Not that one. ${own ? "What can they take now, and is there a check?" : "What can they take, and is there a check?"}`);
        return setTimeout(() => { if (live(me) && phase === "their") theirs(tries >= 2); }, 450);
      }
      phase = "busy";
      tell("Checking your move…");
      let result;
      try { result = await app.check(row.m, uci); } catch (err) {
        if (!live(me)) return;
        phase = "mine";
        tell("The engine did not start. Try that move again.");
        return own ? app.Board.show({ fen: s.fen, legal: legalMoves(s.fen), interactive: true, last: squares(s.last && s.last.uci), arrows: [] }) : mine();
      }
      if (!live(me)) return;
      const after = afterFen(s.fen, uci);
      if (result.correct) {
        app.Board.react("good");
        return end(`Yes: **${result.answer}**.`, `${s.no}${result.answer}`, after, squares(uci), []);
      }
      const threat = own ? [] : [{ uci: hit, color: THREAT, opacity: 0.9 }];
      // A good move that is not the best one costs no try, as in the puzzles: it goes back with a light green arrow.
      if (result.close) {
        phase = "mine";
        app.Board.show({ fen: s.fen, legal: legalMoves(s.fen), interactive: true, last: squares(s.last && s.last.uci), arrows: threat, brief: [{ uci, color: GOOD, opacity: 0.9, label: "1" }] });
        return tell(result.slowMate ? `**${result.answer}** mates too, but not the fastest way. Find the quickest mate.` : `**${result.answer}** is good, but not the best move. Find a better one.`, `${s.no}${result.answer}`);
      }
      tries += 1;
      if (tries >= 2) return end(`Stockfish plays **${s.best.san}**.`, `${s.no}${s.best.san}`, s.fen, squares(s.last && s.last.uci), [{ uci: s.best.uci, color: MINE, opacity: 0.92 }]);
      // Your move with a 1 and the answer to it with a 2, until you touch the board.
      phase = "mine";
      const why = result.why || {}, brief = [{ uci, color: SLIP, opacity: 0.9, label: "1" }, ...(why.reply ? [{ uci: why.reply, color: REPLY, dashed: true, opacity: 0.92, label: "2" }] : [])];
      app.Board.react("bad");
      app.Board.show({ fen: s.fen, legal: legalMoves(s.fen), interactive: true, last: squares(s.last && s.last.uci), arrows: threat, brief });
      tell(`${(why.text || "There is something better.").replace(/\*\*/g, "")} One more try.`, `${s.no}${result.answer}`);
    };
    app.Board.mount({ fen: start, legal: legalMoves(start), flipped, last: shown, interactive: true, onMove: played });
    theirs();
    tell(question, own ? `${s.no}${s.mine.san}` : s.last ? `${s.last.no}${s.last.san}` : "");
  };
  ask(0);
}

// ---- Practise: the puzzles of the habit's moments, the costliest first.
function stepPractise(ctx, step = "practise") {
  const { x, body } = ctx, rows = examplesOf(x, 8), ids = x.ids.slice(0, 10);
  const start = (list) => { turn += 1; app.track("habit-practise"); path.stepDone(AREA, x.key, step); app.drill(list, `Your habit · ${x.name}`, x.key); };
  body.innerHTML = `<div class="hb-ask"><div class="course-coach"><div class="course-who"><span class="q-face course-face">${faceImg()}</span></div><p class="walk-say">${esc(x.ask)}</p></div>
      <button class="btn" id="hb-drill">Practise ${ids.length === 1 ? "it" : ids.length}</button></div>
    ${path.tiles(rows.filter((r) => r.m.id).map((r) => ({ id: r.m.id, name: r.n ? `${r.n} games` : gameLine(r.game), pic: still(pictureOf(r, x.key)) })))}`;
  document.getElementById("hb-drill").onclick = () => start(ids);
  path.wirePick(body, (id) => start([id]));
}

// ---- Win it: the positions you were winning, played out against a bot.
function stepWin(ctx) {
  const { x, body } = ctx, rows = examplesOf(x, 6);
  body.innerHTML = `<div class="hb-ask"><div class="course-coach"><div class="course-who"><span class="q-face course-face">${faceImg()}</span></div><p class="walk-say">${esc(x.ask)}</p></div></div>
    ${path.tiles(rows.map((r, i) => ({ id: String(i), name: gameLine(r.game), pic: still({ ...pictureOf(r, x.key), fen: r.m.fen, marks: [] }), tag: "You are winning" })))}`;
  path.wirePick(body, (i) => {
    const row = rows[Number(i)], s = sceneOf(row.m, row.game);
    turn += 1;
    app.track("habit-win");
    path.stepDone(AREA, x.key, "win");
    app.playOn(row.game, s.ply, () => showHabit(x.key, app, "win", ctx.back));
  });
}

// A page of charts: they stand where the board stands in the other steps, the coach's question beside them.
const facts = (charts, ctx, step) => `<div class="tp-stage hb-facts">
    <div class="card hb-charts">${charts}</div>
    <div class="card tp-side"><div class="course-coach hb-says"><div class="course-who"><span class="q-face course-face">${faceImg()}</span></div><p class="walk-say">${esc(ctx.x.ask)}</p></div>
      ${nextRow(ctx, step)}</div></div>`;

// ---- Your clock: what is left of your time move by move, how often you are short of it, and the games it cost.
function stepClock(ctx) {
  const { h, body } = ctx;
  ctx.done("clock");
  body.innerHTML = facts(`${h.clock ? leftChart(h.clock, h) + shortBars(h.clock, h) : ""}${flagRow(h)}`, ctx, "clock");
  wireNext(ctx, "clock");
}

// ---- After a loss: your score in the next game, and the sittings where it happened.
function stepLoss(ctx) {
  const { h, body } = ctx, sittings = h.tilt.sittings || [];
  ctx.done("loss");
  body.innerHTML = facts(`${lossBars(h.tilt)}
      ${sittings.length ? `<div class="hb-sittings" role="img" aria-label="Your longest sittings, game by game">${sittings.slice(0, 6).map((sit) => `<div class="hb-sitting"><span>${esc(dayText(sit.date))}</span>${sit.games.map((r) => `<i class="${r}"></i>`).join("")}</div>`).join("")}</div>
        <p class="hb-key"><span><i class="win"></i>Won</span><span><i class="draw"></i>Drawn</span><span><i class="loss"></i>Lost</span></p>` : ""}`, ctx, "loss");
  wireNext(ctx, "loss");
}

export function leaveHabits() { turn += 1; }
