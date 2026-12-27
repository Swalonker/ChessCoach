// The endgame path (Learn > Endgames): pick an ending on a board, then five
// steps for it. 1 The idea: the ending played through on a board, the coach
// saying why. 2 A famous game with this ending, in which you find the moves
// (the board of coursesview.js routineLine). 3 Play it out against the engine
// (the board of app.js showEndgame). 4 The test: boards you have not seen, some
// of them look-alikes where the idea does not work (the reader of the tactics
// courses, tacticread.js). 5 Your games: where endings of this kind came up in
// your own games.
// The positions and their ideas are endgames.js, the lines endlines.js (built
// and engine-checked by tools/build_endlines.mjs), the games endclassics.js
// (tools/check_endclassics.mjs), the tests courses/endtests/<id>.json (written in
// tools/endtests/, built by tools/build_endtests.mjs), the look learnpath.js.
// Sebastian, 2026-12-23, after asking for the same for openings: "Then do the
// same for the mid game tactics. And the end game tactics."

import { ENDGAME_TYPES, SCENARIOS, endgameProgress } from "./endgames.js?v=2026123131m";
import { ENDLINES } from "./endlines.js?v=2026123131m";
import { END_CLASSICS } from "./endclassics.js?v=2026123131m";
import { Chess } from "./chess.js?v=2026123131m";
import { newTag } from "./whatsnew.js?v=2026123131m";
import { faceImg } from "./coaches.js?v=2026123131m";
import { loadIndex, courseTile } from "./courses.js?v=2026123131m";
import * as LP from "./learnpath.js?v=2026123131m";
import { readChapter, marks as drawn, endOf } from "./tacticread.js?v=2026123131m";

const AREA = "endgames";
const KIND_KEY = "chess-coach.endpath-kind";
const SHORT = { mates: "Mates", pawns: "Pawns", rooks: "Rooks", bishops: "Bishops", knights: "Knights",
  "bishop-knight": "Bishop v knight", "rook-minor": "Rook v piece", queens: "Queens" };
const ICON = { mates: "K", pawns: "P", rooks: "R", bishops: "B", knights: "N", "bishop-knight": "BN", "rook-minor": "RB", queens: "Q" };
const V = "2026123131m";
const STEPS = [["idea", "The idea"], ["classic", "Famous game"], ["play", "Play it out"], ["test", "Test"], ["games", "Your games"]];
const stepAfter = (id) => STEPS[STEPS.findIndex((s) => s[0] === id) + 1];
const stepName = (id) => STEPS.find((s) => s[0] === id)[1];
const END_WORDS = { mate: "Checkmate.", draw: "A draw.", queen: "The pawn queens.", bare: "Only a basic mate is left.",
  ahead: "Material is won.", held: "They get nowhere: a draw.", more: "From here it is the same work to the end." };

const THEIR_MOVE = "#e8913a";   // the other side's move, orange as in the courses
const IDEA = "#4a8fd6", THREAT = "#d1524b", SPOT = "#e0b93a";      // a famous game is drawn as the courses' board draws it (coursesview.js marksOf)
let app = null;        // what app.js hands over (see endDeps there)
let see = null;        // the line being shown: { sc, at (moves played), frames, timer }

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const typeOf = (id) => ENDGAME_TYPES.find((t) => t.id === id) || ENDGAME_TYPES[0];
const scenario = (id) => SCENARIOS.find((s) => s.id === id);
const sideOf = (sc) => sc.fen.split(" ")[1];

// ---- drawings ---------------------------------------------------------------
// A scenario's marks ("Ye4" a ring, "Ga1a5" an arrow) as things to draw.
function marksOf(sc) {
  const ink = { G: app.MINE, Y: app.THEIRS, R: app.WRONG };
  return (sc.marks || []).map((m) => ({ from: m.slice(1, 3), to: m.slice(3, 5) || m.slice(1, 3), color: ink[m[0]] || app.THEIRS }));
}
/** A still board with drawings over it. */
function picture(fen, me, marks = [], last = [], prefix = "ep") {
  const flipped = me === "b";
  const centre = (sq) => { const f = "abcdefgh".indexOf(sq[0]), r = Number(sq[1]); return [(flipped ? 7 - f : f) + 0.5, (flipped ? r - 1 : 8 - r) + 0.5]; };
  return `<span class="tree-board">${app.stillBoard(fen, me, last)}${marks.length
    ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${app.overlay(marks, centre, prefix + "-")}</svg>` : ""}</span>`;
}
const startPicture = (sc, prefix) => picture(sc.fen, sideOf(sc), marksOf(sc), [], prefix);

// ---- which ending a position is ---------------------------------------------
/** The type id of a position by what is left on the board, or null while it is no ending yet. */
export function kindOf(fen) {
  const board = fen.split(" ")[0];
  const w = (board.match(/[QRBN]/g) || []).sort().join(""), b = (board.match(/[qrbn]/g) || []).sort().join("").toUpperCase();
  const pawns = /[pP]/.test(board);
  const [more, less] = w.length >= b.length ? [w, b] : [b, w];
  if (!more) return pawns ? "pawns" : null;
  if (!pawns && !less && ["Q", "R", "RR", "BB", "BN"].includes(more)) return "mates";
  if (!pawns && !["QR", "RB", "RN"].includes(more + less) && !(more === "Q" && !less)) return null;
  const pair = more + less;
  if (pair === "R" || pair === "RR") return "rooks";
  if (pair === "B" || pair === "BB") return "bishops";
  if (pair === "N" || pair === "NN") return "knights";
  if ((w === "B" && b === "N") || (w === "N" && b === "B")) return "bishop-knight";
  if (pair === "RB" || pair === "RN") return "rook-minor";
  if (pair === "Q" || pair === "QQ" || pair === "QR") return "queens";
  return null;
}

// The endings in your games: for each game the first position of each kind that
// stayed on the board for three moves. [{ game, kind, ply, fen, last, slip }]
let foundFor = "", found = [];
function yourEndings() {
  const games = app.games();
  const sig = games.length + ":" + (games[0] ? games[0].key : "") + ":" + (games[games.length - 1] ? games[games.length - 1].key : "");
  if (sig === foundFor) return found;
  const spot = (fen) => fen.split(" ").slice(0, 4).join(" ");
  const out = [];
  const newest = games.filter((g) => g.pgn).sort((a, b) => String(b.when || b.date).localeCompare(String(a.when || a.date))).slice(0, 200);
  for (const game of newest) {
    const plies = app.plies(game);
    const seen = new Set();
    let run = null;
    const close = (to) => {
      if (!run || seen.has(run.kind) || to - run.ply < Math.min(6, plies.length - run.ply)) return;
      seen.add(run.kind);
      const slip = (game.mistakes || []).map((m) => plies.findIndex((p) => spot(p.before) === spot(m.fen)))
        .filter((k) => k >= run.ply && k < to).sort((a, b) => a - b)[0];
      const prev = plies[run.ply - 1];
      out.push({ game, kind: run.kind, ply: run.ply, fen: plies[run.ply].before, last: prev ? [prev.uci.slice(0, 2), prev.uci.slice(2, 4)] : [],
        slip: slip == null ? null : { ply: slip, move: Number(plies[slip].before.split(" ")[5]) } });
    };
    plies.forEach((p, k) => {
      const kind = kindOf(p.before);
      if (run && run.kind === kind) return;
      close(k);
      run = kind ? { kind, ply: k } : null;
    });
    close(plies.length);
  }
  foundFor = sig;
  found = out;
  return out;
}

// ---- the pick page ----------------------------------------------------------
let visits = 0;        // which visit of the page is the last one
function stop() {
  visits += 1;
  if (see && see.timer) clearTimeout(see.timer);
  see = null;
}

function tally(type, done) {
  return type.items.filter((sc) => done[sc.id] && LP.progress(AREA, sc.id).done.includes("idea")).length;
}

/** Learn > Endgames. `kind` opens one type; otherwise the one you were in. */
export async function showEndpath(deps, kind) {
  app = deps;
  stop();
  app.setNav("endgames");
  app.track("view-endgames");
  app.loading();
  const visit = (visits += 1), courses = await loadIndex().catch(() => []);      // the courses of every kind stand under its endings
  if (visit !== visits || !document.querySelector('#nav [data-view="endgames"].current')) return;
  let at = kind;
  if (!at) { try { at = sessionStorage.getItem(KIND_KEY); } catch (err) { /* the first type */ } }
  const done = endgameProgress();
  if (!ENDGAME_TYPES.some((t) => t.id === at)) {
    const last = LP.started(AREA)[0], sc = last && scenario(last.id);
    at = sc ? sc.type.id : (ENDGAME_TYPES.find((t) => tally(t, done) < t.items.length) || ENDGAME_TYPES[0]).id;
  }
  const stage = (sc) => `${startPicture(sc, "stage")}
          <span class="end-stage-name"><span><small>${sc.goal === "win" ? "Win" : "Draw"}</small><b>${esc(sc.name)}</b></span>
            <span class="btn">${LP.progress(AREA, sc.id).done.length ? "Go on" : "Learn it"}</span></span>`;
  const draw = () => {
    const type = typeOf(at), mine = yourEndings();
    const next = type.items.find((sc) => !done[sc.id]) || type.items[0];
    const games = mine.filter((e) => e.kind === type.id);
    let shown = next.id;
    const learn = type.learn.map((id) => courses.find((c) => c.id === id)).filter(Boolean).sort((a, b) => (a.group === "book") - (b.group === "book"));
    app.view.innerHTML = `<div class="path-pick with-board end-pick">
      <div class="path-pick-board">
        ${LP.bar(ENDGAME_TYPES.map((t) => ({ id: t.id, name: SHORT[t.id], icon: ICON[t.id], n: `${tally(t, done)}/${t.items.length}` })), at)}
        <button class="end-stage" id="end-stage">${stage(next)}</button>
      </div>
      <div class="end-list">
        <h2 class="section">${esc(type.name)}${newTag("endgame-path") || newTag("endgame-classics")}</h2>
        ${LP.tiles(type.items.map((sc) => {
          const p = LP.progress(AREA, sc.id), steps = STEPS, n = steps.filter(([id]) => (id === "play" ? done[sc.id] : p.done.includes(id))).length;
          return { id: sc.id, name: sc.name, pic: startPicture(sc, "t-" + sc.id), on: sc.id === shown,
            tag: n === steps.length ? "✓ Done" : n ? `${n} of ${steps.length}` : sc.goal === "win" ? "Win" : "Draw" };
        }))}
        ${learn.length ? `<h3 class="section">Courses</h3>${LP.tiles(learn.map((c) => (c.group === "book" ? { id: `course:${c.id}`, name: c.title, sub: "Book", pic: app.stillBoard(c.cover, c.side) }
          : courseTile(c, app.stillBoard(c.cover, c.side)))))}` : ""}
        ${games.length ? `<h3 class="section">In your games</h3>${gamesBar(games)}${gameTiles(games.slice(0, 4))}` : ""}
        ${type.puzzles && app.canFetch() ? `<div class="end-more"><button class="btn secondary" id="end-puzzles">Puzzles from real games</button></div>` : ""}
      </div>
    </div>`;
    LP.wireBar(app.view, (id) => {
      at = id;
      try { sessionStorage.setItem(KIND_KEY, at); } catch (err) { /* a convenience only */ }
      draw();
    });
    const open = (id) => { window.scrollTo(0, 0); if (id.startsWith("course:")) app.openCourse(id.slice(7)); else showPath(app, id); };
    document.getElementById("end-stage").onclick = () => open(shown);
    // On a computer the first tap puts an ending on the big board, the next one opens it (Sebastian, 2026-12-25:
    // "I can't select different ones"). On a phone no tile is lit and a tap opens it.
    LP.wirePick(app.view, (id) => {
      if (id === shown || id.startsWith("course:") || !window.matchMedia("(min-width: 900px)").matches) return open(id);
      shown = id;
      document.getElementById("end-stage").innerHTML = stage(scenario(id));
      for (const b of app.view.querySelectorAll("[data-path-pick]")) b.classList.toggle("on", b.dataset.pathPick === id);
    });
    wireGames(app.view, games, () => showEndpath(app, at));
    const puzzles = document.getElementById("end-puzzles");
    if (puzzles) puzzles.onclick = () => { window.scrollTo(0, 0); app.track("endgame-puzzles"); app.puzzles(type, () => showEndpath(app, at)); };
  };
  draw();
}

// ---- your games --------------------------------------------------------------
const RESULT = { Win: "won", Draw: "drawn", Loss: "lost" };
const gamesBar = (games) => LP.resultBar(games.map((e) => e.game));
function gameTiles(games) {
  return `<div class="line-tiles end-games">${games.map((e) => `<button class="line-tile" data-end-game="${esc(e.game.key)}:${e.ply}">
      ${picture(e.fen, e.game.colour === "Black" ? "b" : "w", [], e.last)}
      <span class="line-name">${esc(e.game.opponent)}</span>
      <span class="count ${RESULT[e.game.result] || ""}">${esc(e.game.result)}${e.slip ? ` · slip on move ${e.slip.move}` : ""}</span>
    </button>`).join("")}</div>`;
}
function wireGames(root, games, back) {
  for (const b of root.querySelectorAll("[data-end-game]")) b.onclick = () => {
    const e = games.find((x) => `${x.game.key}:${x.ply}` === b.dataset.endGame);
    if (!e) return;
    window.scrollTo(0, 0);
    app.track("endgame-own-game");
    app.review(e.game, (e.slip ? e.slip.ply : e.ply) + 1, back);
  };
}

// ---- the page of one ending --------------------------------------------------
function stepList(sc) {
  const p = LP.progress(AREA, sc.id), played = endgameProgress()[sc.id], line = frames(sc);
  const mine = yourEndings().find((e) => e.kind === sc.type.id);
  const end = line[line.length - 1];
  const half = line[Math.floor(line.length / 2)];
  const pics = { idea: () => startPicture(sc, "s1"), classic: () => momentPicture(sc, "s2"), play: () => picture(end.fen, sideOf(sc), [], end.last),
    test: () => picture(half.fen, sideOf(sc), [], half.last),
    games: () => (mine ? picture(mine.fen, mine.game.colour === "Black" ? "b" : "w", [], mine.last) : picture(sc.fen, sideOf(sc))) };
  return STEPS.map(([id, name]) => ({ id, name, pic: pics[id](), done: id === "play" ? Boolean(played) : p.done.includes(id) }));
}

/** One ending: its steps, the open one below them. `step` opens that step. */
export function showPath(deps, id, step) {
  app = deps;
  stop();
  const sc = scenario(id);
  if (!sc) return showEndpath(deps);
  app.setNav("endgames", { sub: sc.id, name: sc.name });
  const p = LP.progress(AREA, sc.id);
  const has = (x) => STEPS.some((s) => s[0] === x);
  let at = has(step) ? step : has(p.at) ? p.at : "idea";
  app.view.innerHTML = LP.shell({ back: "Endgames", pic: startPicture(sc, "head"), eyebrow: `${sc.type.name} · ${sc.goal === "win" ? "win" : "draw"}`,
    title: sc.name, steps: stepList(sc), at });
  app.view.querySelector(".path").classList.add("end-path", "seeing");
  document.getElementById("app").dataset.layout = "theme";      // on a phone this head takes the place of the tabs
  const open = (to) => {
    stop();
    at = to;
    LP.stepAt(AREA, sc.id, to);
    LP.drawSteps(app.view, stepList(sc), at, open);
    const body = document.getElementById("path-body");
    testLook(false);
    if (to === "idea") ideaStep(sc, body, open);
    else if (to === "classic") classicStep(sc, body, open);
    else if (to === "play") playStep(sc, body);
    else if (to === "test") testStep(sc, body, open);
    else gamesStep(sc, body, open);
  };
  LP.wireShell(app.view, open, () => { window.scrollTo(0, 0); showEndpath(app, sc.type.id); });
  open(at);
}

// ---- step 1: the idea --------------------------------------------------------
// Every position of the line: { fen, last, san, mine, no } after `k` moves.
const framesOf = new Map();
function frames(sc) {
  if (framesOf.has(sc.id)) return framesOf.get(sc.id);
  const out = [{ fen: sc.fen, last: [], san: "", mine: false, no: 0 }];
  const line = ENDLINES[sc.id];
  try {
    const board = new Chess(sc.fen), me = sideOf(sc);
    for (const uci of (line ? line.moves.split(" ") : [])) {
      const no = Number(board.fen().split(" ")[5]), white = board.turn() === "w";
      const m = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      out.push({ fen: board.fen(), last: [m.from, m.to], san: `${no}.${white ? "" : ".."} ${m.san}`, mine: (white ? "w" : "b") === me, no, piece: m.piece, uci });
    }
  } catch (err) { /* the line stops where it stopped */ }
  framesOf.set(sc.id, out);
  return out;
}

// Which idea the coach says after `k` moves: as written for the line, else the ideas in turn.
function ideaAt(sc, k, total) {
  const say = (ENDLINES[sc.id] || {}).say;
  if (say) {
    let n = 1;
    for (const [from, idea] of Object.entries(say).sort((a, b) => Number(a[0]) - Number(b[0]))) if (Number(from) <= k) n = idea;
    return n - 1;
  }
  return Math.min(sc.ideas.length - 1, Math.floor((k * sc.ideas.length) / (total + 1)));
}

// What is drawn after `k` moves: the idea's marks on the first position; later the
// move as an arrow, the squares the idea is about, the road of a pawn that runs,
// and the square between two kings that face each other.
function drawingsAt(sc, list, k) {
  if (!k) return marksOf(sc);
  const f = list[k], out = marksOf(sc).filter((m) => m.from === m.to).map((m) => ({ ...m, opacity: 0.55 }));
  out.push({ from: f.last[0], to: f.last[1], color: f.mine ? app.MINE : THEIR_MOVE });
  const board = f.fen.split(" ")[0], me = sideOf(sc);
  if (f.mine && f.piece === "p") {
    const file = f.last[1][0], rank = Number(f.last[1][1]), goal = me === "w" ? 8 : 1;
    if (rank !== goal && !blocked(f.fen, file, rank, goal)) out.push({ from: f.last[1], to: file + goal, color: app.MINE, thin: true });
  }
  if (sc.type.id === "pawns" || sc.id === "rook-mate") {
    const where = (ch) => { const rows = board.split("/"); for (let r = 0; r < 8; r++) { let c = 0; for (const x of rows[r]) { if (/\d/.test(x)) c += Number(x); else { if (x === ch) return [c, 8 - r]; c += 1; } } } return null; };
    const a = where("K"), b = where("k");
    if (a && b && ((a[0] === b[0] && Math.abs(a[1] - b[1]) === 2) || (a[1] === b[1] && Math.abs(a[0] - b[0]) === 2))) {
      const sq = "abcdefgh"[(a[0] + b[0]) / 2] + (a[1] + b[1]) / 2;
      out.push({ from: sq, to: sq, color: f.mine ? app.MINE : app.WRONG });
    }
  }
  return out;
}
function blocked(fen, file, rank, goal) {
  const rows = fen.split(" ")[0].split("/"), col = "abcdefgh".indexOf(file), step = goal > rank ? 1 : -1;
  for (let r = rank + step; r !== goal + step; r += step) {
    let c = 0;
    for (const x of rows[8 - r]) { if (/\d/.test(x)) c += Number(x); else { if (c === col) return true; c += 1; } }
  }
  return false;
}

function ideaStep(sc, body, open) {
  const list = frames(sc), total = list.length - 1, me = sideOf(sc);
  see = { sc, at: 0, timer: null };
  const mine = see;
  body.innerHTML = `<div class="end-see line">
      <div class="end-see-board"><div id="end-board"></div>
        <p class="end-move"><span id="end-move"></span><span class="end-dots" id="end-dots"></span></p></div>
      <div class="end-see-side">
        <div class="end-coach"><span class="q-face">${faceImg()}</span>
          <p class="end-say" id="end-say"></p></div>
        <div class="end-ctl" id="end-ctl"></div>
      </div></div>`;
  const draw = () => {
    const k = mine.at, f = list[k], idea = ideaAt(sc, k, total), over = k >= total;
    document.getElementById("end-board").innerHTML = picture(f.fen, me, drawingsAt(sc, list, k), f.last, "see");
    document.getElementById("end-move").innerHTML = k
      ? `<span class="${f.mine ? "mine" : "theirs"}">${f.mine ? "You" : "They"}</span> ${esc(f.san)}${over ? ` · ${esc(END_WORDS[(ENDLINES[sc.id] || {}).end] || "")}` : ""}`
      : `You are ${me === "w" ? "White" : "Black"}${sc.goal === "win" ? " and win" : " and hold the draw"}`;
    document.getElementById("end-say").innerHTML = sc.ideas.map((text, i) => `<span class="${i === idea ? "on" : ""}">${esc(text)}</span>`).join("");
    document.getElementById("end-dots").innerHTML = sc.ideas.map((_, i) => `<i class="${i === idea ? "on" : ""}">${i + 1}</i>`).join("");
    const ctl = document.getElementById("end-ctl");
    ctl.innerHTML = `<button class="btn quiet" id="end-back" data-key="-1"${k ? "" : " disabled"} aria-label="Back">&#8249;</button>
      ${over ? LP.nextButton(stepName("classic")) : `<button class="btn" id="end-next" data-key="1">${k ? "Next move" : "Show me"} &#8250;</button>`}
      <span class="end-count">${Math.ceil(k / 2)}/${Math.ceil(total / 2)}</span>`;
    document.getElementById("end-back").onclick = () => { clearTimeout(mine.timer); mine.at = Math.max(0, k % 2 ? k - 1 : k - 2); draw(); };
    const next = document.getElementById("end-next");
    if (next) next.onclick = () => {
      clearTimeout(mine.timer);
      mine.at = Math.min(total, k + 1);
      draw();
      // Their reply follows by itself.
      if (mine.at < total && mine.at % 2) mine.timer = setTimeout(() => { if (see === mine && body.isConnected && mine.at % 2) { mine.at += 1; draw(); } }, 900);
    };
    const on = document.getElementById("path-next");
    if (on) on.onclick = () => { window.scrollTo(0, 0); open("classic"); };
    if (over && !LP.progress(AREA, sc.id).done.includes("idea")) {
      LP.stepDone(AREA, sc.id, "idea");
      app.track("endgame-idea-seen");
      LP.drawSteps(app.view, stepList(sc), "idea", open);
    }
  };
  draw();
}

// ---- step 2: a famous game ---------------------------------------------------
// A game of endclassics.js as a line for the runner of the courses (routineLine).
const lines = new Map();
function classicLine(sc) {
  if (!lines.has(sc.id)) {
    const c = END_CLASSICS[sc.id], board = new Chess(c.fen), at = ([text, draw]) => [text, draw || []];
    lines.set(sc.id, { id: `end-classic-${sc.id}`, ending: sc.id, name: c.name, fen: c.fen, start: c.fen, me: c.me, as: c.me, chapter: 0, calm: true,
      lead: c.from, by: c.by, gone: c.played, ask: at(c.ask), asks: c.asks, close: at(c.end),
      moves: c.moves.split(" ").map((san, k) => {
        const uciOf = (x) => x.from + x.to + (x.promotion || ""), note = c.notes[k], mine = board.turn() === c.me;
        const also = ((note && note[2]) || []).map((other) => { const x = uciOf(board.move(other)); board.undo(); return x; });
        return { san, uci: uciOf(board.move(san)), note: note && note[0], draw: note && note[1], also, given: mine && !note };
      }) });
  }
  return lines.get(sc.id);
}
// The moment the game is yours, with what the coach points at there.
function momentPicture(sc, prefix) {
  const line = classicLine(sc), board = new Chess(line.fen);
  let last = null;
  for (const m of line.moves.slice(0, line.lead)) last = board.move(m.san);
  const marks = line.ask[1].map((d) => {
    const [kind, v] = d.split(":"), dashed = kind[0] === "x";
    return kind === "s" ? { from: v, to: v, color: SPOT } : { from: v.slice(0, 2), to: v.slice(2, 4), color: kind.slice(-1) === line.me ? IDEA : THREAT, dashed, opacity: dashed ? 0.7 : 0.85 };
  });
  return picture(board.fen(), line.me, marks, last ? [last.from, last.to] : [], prefix);
}

// What every wrong move in these games runs into (courses/end-answers.json, from the endgame
// tables): { ending: { ply: { uci: "reply result why" } } }; "=" what your move keeps (a win or
// a draw), "?" the moves it does not know.
let answers = null;
const getAnswers = () => (answers ? null : fetch(new URL(`./courses/end-answers.json?v=${V}`, import.meta.url)).then((r) => r.json()).then((x) => { answers = x; }).catch(() => { /* then Stockfish looks */ }));
function judge(line, at, uci) {
  const known = ((answers || {})[line.ending] || {})[at];
  if (!known || (known["?"] || "").split(" ").includes(uci)) return null;
  const board = new Chess(line.fen);
  for (const m of line.moves.slice(0, at)) board.move(m.san);
  if (!known[uci]) return { mark: "", word: { w: "wins", d: "holds" }[known["="]] };
  const [reply, result] = known[uci].split(" ", 2), why = known[uci].split(" ").slice(2).join(" "), them = line.me === "w" ? "Black" : "White";
  board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  const san = reply === "-" ? "" : board.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: reply[4] }).san;
  const so = result === "d" ? (san ? `After ${san} it is only a draw.` : "") : `After ${san} ${them} wins.`;
  return { mark: "??", text: why || so, reply: san ? reply : null };
}

function classicStep(sc, body, open) {
  const c = END_CLASSICS[sc.id], line = classicLine(sc), done = LP.progress(AREA, sc.id).done.includes("classic");
  getAnswers();
  body.innerHTML = `<div class="end-see moment">
      <div class="end-see-board">${momentPicture(sc, "classic")}</div>
      <div class="end-see-side">
        <div class="end-game">
          ${c.faces ? `<span class="q-cast end-faces">${c.faces.map((f) => `<span class="q-face"><img class="coach-card" src="art/champ-${f}.webp?v=${app.V}" alt="" width="328" height="322"></span>`).join("")}</span>` : ""}
          <div><p class="eyebrow">${esc(c.where)}</p><h2>${esc(c.name)}${newTag("endgame-classics")}</h2><p class="muted">${esc(c.who)}</p></div>
        </div>
        <button class="btn" id="end-classic">${done ? "Play it again" : "Play it"}</button>
        ${done ? LP.nextButton(stepName("play")) : ""}
      </div></div>`;
  document.getElementById("end-classic").onclick = () => {
    window.scrollTo(0, 0);
    app.track("endgame-classic");
    // The course a loose line is played in; "tactics": nothing of it is asked from memory.
    const course = { id: "endgame-path", title: "Endgames", group: "tactics", kind: "Endgames", side: line.me, chapters: [{ title: `${c.who}, ${c.where}` }], lines: [line] };
    app.runLine(course, line, {
      top: `<div class="progress tp-top"><b class="cat-line">${esc(c.name)}</b><span class="label tp-you">you play ${line.me === "w" ? "White" : "Black"}</span></div>`,
      eyebrow: "Endgames", label: sc.name, title: c.name, loose: true, hintButton: true, judge,
      quiet: () => true, hint: () => "", ring: "", patient: 60000, ringAfter: 100000, slowAfter: 60000,
      done: () => { LP.stepDone(AREA, sc.id, "classic"); return ""; },
      next: () => { window.scrollTo(0, 0); showPath(app, sc.id, "play"); },
    });
  };
  const next = document.getElementById("path-next");
  if (next) next.onclick = () => { window.scrollTo(0, 0); open("play"); };
}

// ---- step 3: play it out -----------------------------------------------------
function playStep(sc, body) {
  const played = endgameProgress()[sc.id];
  body.innerHTML = `<div class="end-see">
      <div class="end-see-board">${startPicture(sc, "play")}</div>
      <div class="end-see-side">
        <ol class="end-ideas">${sc.ideas.map((i) => `<li>${esc(i)}</li>`).join("")}</ol>
        ${played ? `<p class="end-state">${played.clean ? "✓ Done without a slip" : "✓ Done with help"}</p>` : ""}
        <button class="btn" id="end-play">${played ? "Play it again" : "Play against the engine"}</button>
        ${played ? LP.nextButton(stepAfter("play")[1]) : ""}
      </div></div>`;
  document.getElementById("end-play").onclick = () => {
    window.scrollTo(0, 0);
    app.track("endgame-path-play");
    app.play(SCENARIOS.findIndex((x) => x.id === sc.id), stepAfter("play"), (to) => showPath(app, sc.id, to || "play"));
  };
  const next = document.getElementById("path-next");
  if (next) next.onclick = () => { window.scrollTo(0, 0); showPath(app, sc.id, stepAfter("play")[0]); };
}

// ---- step 4: the test --------------------------------------------------------
// Four to six boards in a row, one question each; then how it went, with every board to look at again.
const TEST = "chess-coach.endtests";   // { <ending>: { at: page, done, right: { <page>: at the first try } } }
const places = () => { try { return JSON.parse(localStorage.getItem(TEST)) || {}; } catch (err) { return {}; } };
const placeIn = (id) => ({ at: 0, done: false, right: {}, ...places()[id] });
function keepPlace(id, change) {
  const now = { ...placeIn(id), ...change };
  try { localStorage.setItem(TEST, JSON.stringify({ ...places(), [id]: now })); } catch (err) { /* this visit only */ }
}
const tests = new Map();
let reader = null;             // the test on the board, to stop when you leave it
async function loadTest(id) {
  if (!tests.has(id)) {
    const res = await fetch(new URL(`./courses/endtests/${id}.json?v=${V}`, import.meta.url));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    tests.set(id, await res.json());
  }
  return tests.get(id);
}
// While a board of the test is open the page looks like a tactics course: "3 / 5" beside the title.
function testLook(on) {
  if (reader) { reader.stop(); reader = null; }
  const path = app.view.querySelector(".path"), n = path.querySelector(".tr-n");
  path.classList.toggle("tp-course", on);
  if (n) n.remove();
  if (on) path.querySelector(".path-head").insertAdjacentHTML("beforeend", `<span class="tr-n"></span>`);
}
async function testStep(sc, body, open) {
  let test;
  body.innerHTML = "";
  try { test = await loadTest(sc.id); } catch (err) {
    if (!body.isConnected) return;
    body.innerHTML = `<div class="card end-none"><h2>The test did not load</h2><button class="btn" id="end-again">Try again</button></div>`;
    document.getElementById("end-again").onclick = () => open("test");
    return;
  }
  if (!body.isConnected || body.innerHTML || LP.progress(AREA, sc.id).at !== "test") return;      // another step was opened meanwhile
  const place = placeIn(sc.id), pages = test.pages;
  if (place.done) return testResult(sc, body, open, test, place);
  testLook(true);
  const count = app.view.querySelector(".tr-n");
  reader = readChapter(body, test, { Board: app.Board, face: faceImg(), at: place.at, title: stepName("test"),
    onPage: (i) => { count.textContent = `${i + 1} / ${pages.length}`; keepPlace(sc.id, { at: i }); },
    onSolved: (i, first) => { const { right } = placeIn(sc.id); if (!(i in right)) keepPlace(sc.id, { right: { ...right, [i]: first } }); },
    end: { label: "Your result", go: () => {
      keepPlace(sc.id, { at: 0, done: true });
      LP.stepDone(AREA, sc.id, "test");
      app.track("endgame-test");
      window.scrollTo(0, 0);
      open("test");
    } } });
}
function testResult(sc, body, open, test, place) {
  const right = test.pages.filter((p, k) => place.right[k]).length, next = stepAfter("test");
  body.innerHTML = `<div class="tr-result"><h3>${right} of ${test.pages.length} at the first try</h3></div>
    ${LP.tiles(test.pages.map((p, k) => ({ id: String(k), name: p.head, tag: place.right[k] ? "✓" : "Look again", pic: testPicture(test, p, k) })))}
    <div class="end-more"><button class="btn quiet" id="end-again">Take the test again</button>${LP.nextButton(next[1])}</div>`;
  const again = (change) => { keepPlace(sc.id, { done: false, ...change }); window.scrollTo(0, 0); open("test"); };
  LP.wirePick(body, (k) => again({ at: Number(k) }));
  document.getElementById("end-again").onclick = () => again({ at: 0, right: {} });
  document.getElementById("path-next").onclick = () => { window.scrollTo(0, 0); open(next[0]); };
}
function testPicture(test, page, k) {
  const me = page.me || test.me, last = page.moves ? page.moves[page.moves.length - 1].uci : "";
  return picture(endOf(page), me, drawn(page.draw, me).map((d) => ({ ...d, from: d.square || d.uci.slice(0, 2), to: d.square || d.uci.slice(2, 4) })),
    last ? [last.slice(0, 2), last.slice(2, 4)] : [], `test${k}`);
}

// ---- step 5: your games ------------------------------------------------------
function gamesStep(sc, body, open) {
  const type = sc.type, games = yourEndings().filter((e) => e.kind === type.id);
  const k = type.items.findIndex((x) => x.id === sc.id), next = type.items[k + 1];
  const word = type.name.toLowerCase();
  body.innerHTML = `${games.length
    ? `<h3 class="section">${esc(type.name)} in your games</h3>${gamesBar(games)}${gameTiles(games.slice(0, 8))}`
    : `<div class="card end-none"><h2>No ${esc(word)} in your games yet</h2>
        ${app.games().length ? "" : `<button class="btn" id="end-import">Import your games</button>`}</div>`}
    <div class="end-more">
      ${type.puzzles && app.canFetch() ? `<button class="btn secondary" id="end-puzzles">Puzzles from real games</button>` : ""}
      <div class="endgame-learn" id="end-learn" hidden></div>
      ${next ? `<button class="btn path-next" id="path-next">Next: ${esc(next.name)} &#8250;</button>` : `<button class="btn path-next" id="path-next">All endgames &#8250;</button>`}
    </div>`;
  const back = () => showPath(app, sc.id, "games");
  wireGames(body, games, back);
  const imp = document.getElementById("end-import");
  if (imp) imp.onclick = () => { window.scrollTo(0, 0); app.home(); };
  const puzzles = document.getElementById("end-puzzles");
  if (puzzles) puzzles.onclick = () => { window.scrollTo(0, 0); app.track("endgame-puzzles"); app.puzzles(type, back); };
  document.getElementById("path-next").onclick = () => { window.scrollTo(0, 0); if (next) showPath(app, next.id, "idea"); else showEndpath(app, type.id); };
  // Where the type is explained: its courses and books, each with its cover.
  if (type.learn.length) app.courseIndex().then((all) => {
    const learn = document.getElementById("end-learn");
    const list = type.learn.map((id) => all.find((c) => c.id === id)).filter(Boolean);
    if (!learn || !list.length) return;
    learn.innerHTML = `<p class="eyebrow">Explained in</p>${list.map((c) => `<button class="endgame-book" data-open-course="${esc(c.id)}">
      ${c.cover ? `<span class="course-cover">${app.stillBoard(c.cover, c.side)}</span>` : ""}
      <span><b>${esc(c.title)}</b><small>${c.group === "book" ? "Book" : "Course"}</small></span>
      <span class="course-go" aria-hidden="true">›</span></button>`).join("")}`;
    learn.hidden = false;
    for (const b of learn.querySelectorAll("[data-open-course]")) b.onclick = () => { window.scrollTo(0, 0); app.openCourse(b.dataset.openCourse); };
  }).catch(() => {});
  if (!LP.progress(AREA, sc.id).done.includes("games")) {
    LP.stepDone(AREA, sc.id, "games");
    LP.drawSteps(app.view, stepList(sc), "games", open);
  }
}
