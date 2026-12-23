// Middlegame tactics as a learning path (Learn > Middlegame, /middlegame, a theme
// at /middlegame/fork). You pick a theme from its picture; then the idea on a
// small position, a famous game where it decided things, the tactics course
// lines of that theme and fresh puzzles, and last the moments in your own games
// where you missed it. The list of courses this page took the place of is one
// button away ("All middlegame courses", /middlegame/courses).
//
// The page shell (pick tiles, numbered steps, what is done) is learnpath.js,
// shared with the openings and endgames paths. The themes and the famous games
// are in tacticsdata.js; the lines you practise are the tactics courses.

import { Chess } from "./chess.js?v=20261223v";
import * as path from "./learnpath.js?v=20261223v";
import { loadCourse, known, START } from "./courses.js?v=20261223v";
import { miniArrow } from "./coursesview.js?v=20261223v";
import { moveTheme } from "./advice.js?v=20261223v";
import { newTag } from "./whatsnew.js?v=20261223v";
import { THEMES, CLASSICS } from "./tacticsdata.js?v=20261223v";

const V = "20261223v";
const VIEW = "middlegame";    // the page in the menu and in the address
const AREA = "tactics";       // the name of this path in learnpath.js
const IDEA = "#4a8fd6", THREAT = "#d1524b", SPOT = "#e0b93a", THEIRS = "#e8913a";
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const wide = () => window.matchMedia("(min-width: 900px)").matches;

let app = null;
let courses = null;          // the tactics courses, by id
let turn = 0;                // goes up whenever the board is given something else to do
let picked = null;           // the theme on the pick page's board
let opening = "";            // what the caption under the board says before the first move

// ------------------------------------------------------------ the lines
function uciOf(board, san) {
  const m = board.move(san);
  return m.from + m.to + (m.promotion || "");
}
function fensOf(line) {
  if (!line.fens) {
    const board = new Chess(line.start);
    line.fens = [line.start];
    for (const m of line.moves) { board.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); line.fens.push(board.fen()); }
  }
  return line.fens;
}
const mineAt = (line, k) => fensOf(line)[k].split(" ")[1] === line.me;

function demoLine(theme) {
  if (!theme.demo) return linesOf(theme)[0];
  if (!theme.demoLine) {
    const board = new Chess(theme.demo.fen);
    theme.demoLine = { id: `tp-demo-${theme.id}`, name: theme.name, fen: theme.demo.fen, start: theme.demo.fen, me: theme.demo.me, as: theme.demo.me, chapter: 0,
      moves: theme.demo.moves.map(([san, note, draw, also]) => {
        const fen = board.fen();
        return { san, uci: uciOf(board, san), note, draw, also: (also || []).map((x) => uciOf(new Chess(fen), x)) };
      }) };
  }
  return theme.demoLine;
}
function classicLine(theme) {
  const c = CLASSICS[theme.classic];
  if (!c) return null;
  if (!c.line) {
    const start = c.fen || START, board = new Chess(start);
    c.line = { id: `tp-classic-${theme.classic}`, name: c.name, start, me: c.me, as: c.me, chapter: 0, lead: c.from,
      moves: c.moves.split(" ").map((san, k) => ({ san, uci: uciOf(board, san), note: c.notes[k] ? c.notes[k][0] : undefined, draw: c.notes[k] ? c.notes[k][1] : undefined })) };
    if (c.fen) c.line.fen = c.fen;
  }
  return c.line;
}
/** The course lines of a theme, easiest first. */
function linesOf(theme) {
  if (!theme.lines) {
    theme.lines = theme.from.flatMap(([id, title]) => {
      const course = courses[id], chapter = course && course.chapters.find((c) => c.title === title);
      return chapter ? chapter.lines.map((line) => { line.course = course; return line; }) : [];
    }).sort((a, b) => (a.rating || 0) - (b.rating || 0));
    const first = theme.from[0], course = courses[first[0]], chapter = course && course.chapters.find((c) => c.title === first[1]);
    theme.about = (chapter && chapter.about) || "";
  }
  return theme.lines;
}
async function load() {
  if (courses) return;
  const ids = [...new Set(THEMES.flatMap((t) => t.from.map(([id]) => id)))];
  const got = await Promise.all(ids.map((id) => loadCourse(id)));
  courses = Object.fromEntries(ids.map((id, i) => [id, got[i]]));
  for (const t of THEMES) linesOf(t);
}

// ------------------------------------------------------------ pictures
function marks(draw, me) {
  return (draw || []).map((d) => {
    const [kind, v] = d.split(":");
    if (kind === "s") return { square: v, color: SPOT };
    const dashed = kind[0] === "x";
    return { uci: v, color: kind.slice(-1) === me ? IDEA : THREAT, dashed, opacity: dashed ? 0.7 : 0.85 };
  });
}
// A small still board of a line after `k` moves, with that move's drawings.
function picture(line, k, plain = false) {
  const fen = fensOf(line)[k], flipped = line.me === "b", m = k ? line.moves[k - 1] : null;
  let svg = "";
  if (!plain && m) {
    const drawn = marks(m.draw, line.me);
    const list = drawn.length ? drawn : [{ uci: m.uci, color: mineAt(line, k - 1) ? IDEA : THEIRS }];
    svg = list.map((a) => {
      if (a.uci) return miniArrow(a.uci, a.color, flipped);
      const f = "abcdefgh".indexOf(a.square[0]), r = Number(a.square[1]);
      return `<circle cx="${(flipped ? 7 - f : f) + 0.5}" cy="${(flipped ? r - 1 : 8 - r) + 0.5}" r="0.42" fill="none" stroke="${a.color}" stroke-width="0.12"/>`;
    }).join("");
  }
  return app.stillBoard(fen, line.me, m ? [m.uci.slice(0, 2), m.uci.slice(2, 4)] : []) + (svg ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${svg}</svg>` : "");
}
// The move of a line that shows its idea best: your first move with a note.
function keyPly(line) {
  const from = line.lead || 0;
  for (let k = from; k < line.moves.length; k += 1) if (mineAt(line, k) && line.moves[k].note) return k + 1;
  return Math.min(line.moves.length, from + 1);
}
const themePic = (theme) => { const line = demoLine(theme); return picture(line, keyPly(line)); };

// ------------------------------------------------------------ the board
const boardHtml = `<div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>`;
const last = (line, k) => (k ? [line.moves[k - 1].uci.slice(0, 2), line.moves[k - 1].uci.slice(2, 4)] : null);
function label(line, k) {
  const fen = fensOf(line)[k], no = Number(fen.split(" ")[5]) || 1;
  return `${no}${fen.split(" ")[1] === "w" ? "." : "..."}${line.moves[k].san}`;
}
function caption(line, k) {
  const el = document.getElementById("tp-cap");
  if (!el) return;
  const m = k ? line.moves[k - 1] : null;
  el.innerHTML = m ? `<b>${esc(label(line, k - 1))}</b>${m.note ? ` ${esc(m.note)}` : ""}` : esc(opening);
}
function showAt(line, k, more = {}) {
  const m = k ? line.moves[k - 1] : null;
  const drawn = m ? marks(m.draw, line.me) : [];
  const arrows = m && !mineAt(line, k - 1) && !drawn.length ? [{ uci: m.uci, color: THEIRS, opacity: 0.85 }] : drawn;
  app.Board.show({ fen: fensOf(line)[k], legal: [], interactive: false, last: last(line, k), arrows, ...more });
  caption(line, k);
}

/** The line plays itself once, with its drawings and notes. Resolves true when it reached the end. */
async function watch(line, from = 0) {
  const me = (turn += 1);
  const live = () => me === turn && document.getElementById("tp-cap");
  app.Board.mount({ fen: fensOf(line)[from], legal: [], flipped: line.me === "b", last: last(line, from), interactive: false, onMove: () => {} });
  caption(line, 0);
  for (let k = from + 1; k <= line.moves.length; k += 1) {
    const prev = k > 1 ? line.moves[k - 2] : null;
    await wait(k === from + 1 ? 900 : prev && prev.note ? 1500 + 38 * prev.note.length : 900);
    if (!live()) return false;
    showAt(line, k);
  }
  return true;
}

/** You play your moves of the line on the board. Resolves with the number of wrong tries, or null when left. */
function solve(line) {
  const me = (turn += 1);
  return new Promise((done) => {
    let at = 0, tries = 0, slips = 0;
    const live = () => me === turn && document.getElementById("tp-cap");
    const say = (text) => { const el = document.getElementById("tp-cap"); if (el) el.innerHTML = text; };
    const legal = (fen) => new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion || ""));
    async function next() {
      if (!live()) return done(null);
      if (at >= line.moves.length) return done(slips);
      if (!mineAt(line, at)) {
        await wait(at ? 700 : 500);
        if (!live()) return done(null);
        at += 1;
        showAt(line, at);
        if (line.moves[at - 1].note === undefined) caption(line, 0);
        return next();
      }
      tries = 0;
      ask();
    }
    function ask() {
      const fen = fensOf(line)[at], m = line.moves[at];
      const their = at && !mineAt(line, at - 1) ? [{ uci: line.moves[at - 1].uci, color: THEIRS, opacity: 0.85 }] : [];
      const ring = tries >= 2 ? [{ square: m.uci.slice(0, 2), color: SPOT }] : [];
      app.Board.show({ fen, legal: legal(fen), interactive: true, last: last(line, at), arrows: [...their, ...ring] });
      if (!tries && (!at || (at === 1 && !mineAt(line, 0)))) say(`<b>${line.me === "w" ? "White" : "Black"} to move</b>`);
    }
    function played(uci) {
      if (!live()) return;
      const m = line.moves[at];
      // A last move that is just as good ends the line too, on the position it makes.
      if (at === line.moves.length - 1 && (m.also || []).some((x) => x.slice(0, 4) === uci.slice(0, 4))) {
        const other = m.also.find((x) => x.slice(0, 4) === uci.slice(0, 4)), board = new Chess(fensOf(line)[at]);
        const made = board.move({ from: other.slice(0, 2), to: other.slice(2, 4), promotion: other[4] });
        app.Board.show({ fen: board.fen(), legal: [], interactive: false, last: [made.from, made.to], arrows: [] });
        say(`<b>${esc(label(line, at).replace(m.san, made.san))}</b>${m.note ? ` ${esc(m.note)}` : ""}`);
        return done(slips);
      }
      if (uci.slice(0, 4) !== m.uci.slice(0, 4)) {
        tries += 1; slips += 1;
        app.Board.react("bad");
        say(tries >= 2 ? "<b>Not that one.</b> Look at the ringed piece." : "<b>Not that one.</b>");
        return setTimeout(() => { if (live()) ask(); }, 500);
      }
      at += 1;
      showAt(line, at);
      next();
    }
    app.Board.mount({ fen: fensOf(line)[0], legal: [], flipped: line.me === "b", last: null, interactive: false, onMove: played });
    next();
  });
}

// ------------------------------------------------------------ your games
// Which themes a mistake of yours belongs to: the best move was that tactic.
// themesOf(mistake, "w" | "b") gives a Set of theme ids.
function attackers(board, sq, by) { try { return board.attackers(sq, by); } catch (err) { return []; } }
const between = (a, b, c) => {            // is square b on the line from a to c, strictly inside?
  const f = (s) => "abcdefgh".indexOf(s[0]), r = (s) => Number(s[1]);
  const dx = Math.sign(f(c) - f(a)), dy = Math.sign(r(c) - r(a));
  if (!(f(a) === f(c) || r(a) === r(c) || Math.abs(f(c) - f(a)) === Math.abs(r(c) - r(a)))) return false;
  for (let x = f(a) + dx, y = r(a) + dy; x !== f(c) || y !== r(c); x += dx, y += dy) if (x === f(b) && y === r(b)) return true;
  return false;
};
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export function themesOf(m, me) {
  const found = new Set();
  const them = me === "w" ? "b" : "w";
  let before, after, mv;
  try {
    before = new Chess(m.fen); after = new Chess(m.fen);
    mv = after.move(m.best);
  } catch (err) { return found; }
  if (!mv) return found;
  const pv = Array.isArray(m.best_pv) ? m.best_pv : [];
  if (m.tag !== "Missed tactic" && m.tag !== "Missed mate") return found;
  if (m.tag === "Missed mate") {
    found.add("mates");
    try {
      const end = new Chess(m.fen);
      for (const u of pv) end.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      if (end.isCheckmate()) {
        const king = end.board().flat().find((p) => p && p.type === "k" && p.color === them);
        const rank = king.square[1];
        if ((rank === "8" || rank === "1") && attackers(end, king.square, me).some((sq) => sq[1] === rank && "rq".includes(end.get(sq).type))) found.add("backrank");
      }
    } catch (err) { /* the line stops early: a mate all the same */ }
  }
  // Two checks at once count for a missed mate too; the rest is for what the site calls a missed tactic.
  const king = after.board().flat().find((p) => p && p.type === "k" && p.color === them);
  if (king && attackers(after, king.square, me).length >= 2) found.add("doublecheck");
  if (m.tag === "Missed mate") return found;
  try {
    const t = moveTheme(m.fen, mv.from + mv.to + (mv.promotion || ""), me, m.phase, m.last_move || "");
    if (t && t.theme === "fork") found.add("fork");
    if (t && t.theme === "pin") found.add(/skewer/.test(t.text) ? "skewer" : "pin");
  } catch (err) { /* no theme */ }
  // A piece behind the one that moved now attacks something it could not reach before:
  // the king, a piece worth more than itself, or one that nothing guards.
  for (const p of after.board().flat()) {
    if (!p || p.color !== them || WORTH[p.type] < 3) continue;
    const now = attackers(after, p.square, me), was = new Set(attackers(before, p.square, me));
    const loose = !attackers(after, p.square, them).length;
    if (now.some((sq) => sq !== mv.to && !was.has(sq) && between(sq, mv.from, p.square)
      && (p.type === "k" || loose || WORTH[p.type] > WORTH[after.get(sq).type]))) found.add("discovered");
  }
  // The best move took a piece, and the next one takes what that piece guarded.
  if (mv.captured && pv[2] && pv[2].slice(2, 4) !== mv.to) {
    const target = pv[2].slice(2, 4), on = before.get(target);
    if (on && on.color === them && WORTH[on.type] >= 3 && attackers(before, target, them).includes(mv.to)) found.add("defender");
  }
  return found;
}
const SEEN = new Map();
/** Your missed moments of every theme: { [theme id]: [{ m, g }] }, newest game first. */
function missed() {
  const games = app.games();
  const out = {};
  const sorted = games.slice().sort((a, b) => String(b.when || b.date || "").localeCompare(String(a.when || a.date || "")));
  for (const g of sorted) {
    const me = g.colour === "Black" ? "b" : "w";
    for (const m of g.mistakes || []) {
      if (m.lichess) continue;
      if (!SEEN.has(m.id)) SEEN.set(m.id, [...themesOf(m, me)]);
      for (const id of SEEN.get(m.id)) (out[id] = out[id] || []).push({ m, g, me });
    }
  }
  return out;
}
const DETECTED = new Set(["fork", "pin", "skewer", "discovered", "doublecheck", "defender", "backrank", "mates"]);

// ------------------------------------------------------------ the steps of a theme
function stepsOf(theme) {
  const list = [{ id: "idea", name: "Idea" }];
  if (theme.classic) list.push({ id: "classic", name: "Classic" });
  list.push({ id: "practise", name: "Practise" });
  if (DETECTED.has(theme.id)) list.push({ id: "games", name: "Your games" });
  return list;
}
function stepPics(theme, list, mine) {
  const p = path.progress(AREA, theme.id);
  return list.map((s) => {
    let pic = "";
    if (s.id === "idea") pic = themePic(theme);
    else if (s.id === "classic") { const line = classicLine(theme); pic = picture(line, line.lead, true); }
    else if (s.id === "practise") { const lines = linesOf(theme), line = lines[Math.min(1, lines.length - 1)]; pic = picture(line, 1); }
    else if (mine && mine.length) pic = minePic(mine[0]);
    else pic = app.stillBoard(START, "w");
    return { ...s, pic, done: p.done.includes(s.id) };
  });
}
// A moment of yours: the position, and the move you played in red.
function minePic({ m, me }) {
  let arrow = "";
  try {
    const b = new Chess(m.fen), mv = b.move(m.played);
    arrow = `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(mv.from + mv.to, THREAT, me === "b")}</svg>`;
  } catch (err) { arrow = ""; }
  return app.stillBoard(m.fen, me) + arrow;
}
const doneCount = (theme) => { const p = path.progress(AREA, theme.id); return stepsOf(theme).filter((s) => p.done.includes(s.id)).length; };
const finished = (theme) => doneCount(theme) >= stepsOf(theme).length;

// ------------------------------------------------------------ the pick page
/** The Tactics page; with `theme` (the address e4c5.org/tactics/fork) that theme's page. */
export async function showTactics(theme, deps) {
  app = deps;
  if (theme && THEMES.some((t) => t.id === theme)) return openTheme(theme);
  const me = (turn += 1);
  app.setNav(VIEW);
  app.track("view-tactics");
  app.view.innerHTML = `<div class="card"><p class="muted">Loading…</p></div>`;
  try { await load(); } catch (err) {
    app.view.innerHTML = `<div class="card"><h2>The tactics did not load</h2><button class="btn" id="retry">Try again</button></div>`;
    document.getElementById("retry").onclick = () => showTactics(null, deps);
    return;
  }
  if (me !== turn || !document.querySelector(`#nav [data-view="${VIEW}"].current`)) return;
  const mine = missed();
  // What the board opens on: the theme you were in, else the one you miss most, else the first not done.
  const begun = path.started(AREA).map((p) => THEMES.find((t) => t.id === p.id)).find((t) => t && !finished(t));
  const worst = THEMES.filter((t) => mine[t.id] && !finished(t)).sort((a, b) => mine[b.id].length - mine[a.id].length)[0];
  const first = begun || worst || THEMES.find((t) => !finished(t)) || THEMES[0];
  const why = begun ? "Carry on" : worst ? "Most missed in your games" : "Start here";
  picked = first.id;
  const list = THEMES.map((t) => {
    const n = doneCount(t), all = stepsOf(t).length, miss = (mine[t.id] || []).length;
    return { id: t.id, name: t.name, sub: t.say, pic: themePic(t), on: t.id === picked,
      tag: n >= all ? "✓ Done" : n ? `${n} of ${all}` : miss ? `Missed ${miss}× in your games` : "" };
  });
  app.view.innerHTML = `<div class="path-pick with-board tp-pick">
    <div class="path-pick-board"><div class="card tp-now">
      ${boardHtml}
      <p class="tp-cap" id="tp-cap"></p>
      <div class="tp-now-foot"><div><p class="eyebrow" id="tp-why">${esc(why)}</p><h2 id="tp-name">${esc(first.name)}</h2></div>
        <button class="btn" id="tp-go">${doneCount(first) ? "Continue" : "Start"}</button></div>
    </div></div>
    <div><h3 class="section">Middlegame tactics${newTag("tactics-path")}</h3>${path.tiles(list)}
      <button class="btn quiet tp-old" id="tp-old">All middlegame courses</button></div>
  </div>`;
  opening = first.say;
  document.getElementById("tp-go").onclick = () => openTheme(picked);
  document.getElementById("tp-old").onclick = () => { turn += 1; app.courses(); };
  path.wirePick(app.view, (id) => {
    if (!wide() || id === picked) return openTheme(id);
    picked = id;
    const t = THEMES.find((x) => x.id === id);
    for (const b of app.view.querySelectorAll("[data-path-pick]")) b.classList.toggle("on", b.dataset.pathPick === id);
    document.getElementById("tp-why").textContent = "";
    document.getElementById("tp-name").textContent = t.name;
    opening = t.say;
    document.getElementById("tp-go").textContent = doneCount(t) ? "Continue" : "Start";
    watch(demoLine(t));
  });
  watch(demoLine(first));
}

// ------------------------------------------------------------ the page of a theme
async function openTheme(id, at = null) {
  const theme = THEMES.find((t) => t.id === id);
  if (!theme) return showTactics(null, app);
  const me = (turn += 1);
  app.setNav(VIEW, { sub: id });
  try { await load(); } catch (err) { return showTactics(null, app); }
  if (me !== turn || !document.querySelector(`#nav [data-view="${VIEW}"].current`)) return;
  window.scrollTo(0, 0);
  const mine = missed()[id] || [];
  const list = stepsOf(theme), p = path.progress(AREA, id);
  const open = at || (list.some((s) => s.id === p.at) ? p.at : null) || (list.find((s) => !p.done.includes(s.id)) || list[0]).id;
  const draw = (step) => {
    path.stepAt(AREA, id, step);
    app.view.innerHTML = path.shell({ back: "Tactics", pic: themePic(theme), eyebrow: "Middlegame tactics", title: theme.name, steps: stepPics(theme, list, mine), at: step });
    path.wireShell(app.view, (s) => { turn += 1; draw(s); }, () => showTactics(null, app));
    const body = document.getElementById("path-body");
    const ctx = { theme, list, mine, body, go: (s) => { turn += 1; draw(s); },
      done: (s) => { path.stepDone(AREA, id, s); path.drawSteps(app.view, stepPics(theme, list, mine), step, (x) => { turn += 1; draw(x); }); },
      after: (s) => list[list.findIndex((x) => x.id === s) + 1] || null };
    ({ idea: stepIdea, classic: stepClassic, practise: stepPractise, games: stepGames })[step](ctx);
  };
  draw(open);
}

// The end of a step: on to the next one, or back to the themes.
function nextRow(ctx, step, quiet = false) {
  const next = ctx.after(step);
  const html = next ? path.nextButton(next.name) : `<button class="btn path-next" id="path-next">All tactics &#8250;</button>`;
  return quiet ? html.replace('class="btn ', 'class="btn quiet ') : html;
}
function wireNext(ctx, step) {
  const b = document.getElementById("path-next"), next = ctx.after(step);
  if (b) b.onclick = () => (next ? ctx.go(next.id) : showTactics(null, app));
}

// ---- 1. The idea: it plays itself on a small position, then you play it.
async function stepIdea(ctx) {
  const { theme, body } = ctx, line = demoLine(theme);
  opening = theme.say;
  body.innerHTML = `<div class="tp-stage">
    <div class="tp-board">${boardHtml}</div>
    <div class="card tp-side">
      <p class="tp-cap" id="tp-cap"></p>
      <div id="tp-dock"></div>
      ${theme.about ? `<p class="muted tp-about">${esc(theme.about)}</p>` : ""}
    </div></div>`;
  const dock = (html) => { const el = document.getElementById("tp-dock"); if (el) el.innerHTML = html; return el; };
  const seen = async () => {
    dock("");
    if (!(await watch(line))) return;
    if (!dock(`<div class="pair"><button class="btn quiet" id="tp-again">Again</button><button class="btn" id="tp-try">Your turn</button></div>`)) return;
    document.getElementById("tp-again").onclick = seen;
    document.getElementById("tp-try").onclick = yours;
  };
  const yours = async () => {
    dock("");
    const slips = await solve(line);
    if (slips === null) return;
    app.track("tactics-idea");
    ctx.done("idea");
    if (!dock(`<div class="pair"><button class="btn quiet" id="tp-again">Again</button>${nextRow(ctx, "idea")}</div>`)) return;
    document.getElementById("tp-again").onclick = seen;
    wireNext(ctx, "idea");
  };
  seen();
}

// What the full-screen board needs to know about a line of this path.
function hooks(theme, { n, of, label, loose, next }) {
  return {
    top: `<div class="progress"><div class="track"><i style="width:${(100 * (n - 1)) / of}%"></i></div><span class="label">${esc(label)}${of > 1 ? ` ${n} of ${of}` : ""}</span></div>`,
    eyebrow: "Tactics", label: theme.name, loose, hintButton: true,
    quiet: () => true, hint: () => "", ring: "", patient: 60000, ringAfter: 100000, slowAfter: 60000,
    done: (r) => (r.slips || r.revealed ? `Look at it once more: ${theme.say.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase())}.` : "Clean."),
    next,
  };
}
// The course a loose line (a famous game) is played in.
const looseCourse = (theme, line, chapter) => ({ id: "tactics-path", title: "Tactics", group: "tactics", kind: "Middlegame tactics", side: line.me, chapters: [{ title: chapter || theme.name }], lines: [line] });

// ---- 2. A famous game, played up to its moment: you find the moves.
function stepClassic(ctx) {
  const { theme, body } = ctx, c = CLASSICS[theme.classic], line = classicLine(theme);
  const played = path.progress(AREA, theme.id).done.includes("classic");
  body.innerHTML = `<div class="tp-stage">
    <div class="tp-board tp-still">${picture(line, line.lead, true)}</div>
    <div class="card tp-side">
      ${c.where ? `<p class="eyebrow">${esc(c.where)}</p>` : ""}
      <h2>${esc(c.name)}</h2>
      <p class="muted">${esc(c.who)}</p>
      <button class="btn" id="tp-play">${played ? "Play it again" : "Play it"}</button>
      ${played ? nextRow(ctx, "classic") : ""}
    </div></div>`;
  wireNext(ctx, "classic");
  document.getElementById("tp-play").onclick = () => {
    app.track("tactics-classic");
    const h = hooks(theme, { n: 1, of: 1, label: c.name, loose: true, next: () => {
      path.stepDone(AREA, theme.id, "classic");
      const next = ctx.after("classic");
      openTheme(theme.id, next ? next.id : "classic");
    } });
    app.runLine(looseCourse(theme, line, `${c.who}${c.where ? `, ${c.where}` : ""}`), line, { ...h, title: c.name });
  };
}

// ---- 3. Practise: the tactics course lines of the theme, then fresh puzzles.
function stepPractise(ctx) {
  const { theme, body } = ctx, lines = linesOf(theme);
  const now = Date.now();
  const fresh = lines.filter((l) => !known(l.id)), due = lines.filter((l) => known(l.id) && known(l.id).d <= now);
  const isDone = !fresh.length;
  const todo = fresh.length ? fresh : due.length ? due : lines;
  body.innerHTML = `<div class="pair tp-actions">
      <button class="btn" id="tp-start">${!isDone ? (fresh.length < lines.length ? "Carry on" : "Start") : due.length ? `Review ${due.length}` : "All again"}</button>
      <button class="btn quiet" id="tp-fresh">New puzzles</button></div>
    ${path.tiles(lines.map((l, i) => ({ id: l.id, name: String(i + 1), pic: picture(l, mineAt(l, 0) ? 0 : 1, true),
      tag: !known(l.id) ? "New" : known(l.id).d <= now ? "Due" : "✓" })))}
    ${isDone ? nextRow(ctx, "practise") : ""}`;
  if (isDone) ctx.done("practise");
  wireNext(ctx, "practise");
  const run = (todo, k = 0) => {
    if (k >= todo.length) return openTheme(theme.id, "practise");
    const line = todo[k];
    app.runLine(line.course, line, hooks(theme, { n: k + 1, of: todo.length, label: "Practise", loose: false, next: () => run(todo, k + 1) }));
  };
  document.getElementById("tp-start").onclick = () => { app.track("tactics-practise"); run(todo); };
  path.wirePick(body, (id) => run([lines.find((l) => l.id === id)]));
  document.getElementById("tp-fresh").onclick = () => freshPuzzles(theme);
}

const packs = new Map();
async function mixedPuzzles(tag, level, count) {
  const found = [];
  for (const n of [level, level - 1, level + 1, level - 2, level + 2]) {
    if (n < 1 || n > 12 || found.length >= count * 3) continue;
    const name = `mixed-${String(n).padStart(2, "0")}`;
    try {
      if (!packs.has(name)) packs.set(name, await (await fetch(new URL(`./puzzles/${name}.json?v=${V}`, import.meta.url))).json());
      for (const row of packs.get(name)) {
        const [id, fen, moves, rating, themes, before] = row.split("|");
        if (themes && themes.split(" ").includes(tag)) found.push({ id, fen, moves: moves.split(" "), rating: Number(rating), themes: themes.split(" "), before: before ? before.split(" ") : [] });
      }
    } catch (err) { /* that pack is missing: the others will do */ }
  }
  const seen = new Set(app.seenPuzzles());
  let pool = found.filter((p) => !seen.has(p.id));
  if (pool.length < count) pool = found;
  const picked = [];
  while (picked.length < count && pool.length) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return picked.sort((a, b) => a.rating - b.rating);
}
async function freshPuzzles(theme) {
  turn += 1;
  app.track("tactics-fresh");
  app.view.innerHTML = `<div class="card"><p class="eyebrow">Tactics</p><h2>${esc(theme.name)}</h2><p class="muted">Getting your puzzles…</p></div>`;
  let list = [];
  try { list = theme.pack ? await app.packPuzzles(theme.pack, app.level(), 5) : await mixedPuzzles(theme.mixed, app.level(), 5); } catch (err) { list = []; }
  const back = () => openTheme(theme.id, "practise");
  if (!list.length) return back();
  app.playPuzzles(list, theme.name, back, () => freshPuzzles(theme));
}

// ---- 4. Your games: where you missed this tactic, as puzzles from your own games.
function stepGames(ctx) {
  const { theme, body, mine } = ctx;
  const games = app.games();
  if (!games.length) {
    body.innerHTML = `<div class="card"><h2>No games yet</h2><button class="btn" id="tp-import">Import games</button></div>`;
    document.getElementById("tp-import").onclick = app.importGames;
    return;
  }
  if (!mine.length) {
    ctx.done("games");
    body.innerHTML = `<div class="card"><h2>Not missed once in ${games.length} game${games.length === 1 ? "" : "s"}</h2>${nextRow(ctx, "games")}</div>`;
    wireNext(ctx, "games");
    return;
  }
  const shown = mine.slice(0, 8);
  const back = { name: theme.name, go: () => openTheme(theme.id, "games") };
  const drill = (ids) => { app.track("tactics-mine"); path.stepDone(AREA, theme.id, "games"); app.drill(ids, `Tactics · ${theme.name}`, back); };
  body.innerHTML = `<div class="pair tp-actions"><button class="btn" id="tp-mine">Practise ${mine.length === 1 ? "it" : mine.length > 10 ? "10 of them" : `all ${mine.length}`}</button>${nextRow(ctx, "games", true)}</div>
    <h3 class="section">Missed ${mine.length}× in your games</h3>
    ${path.tiles(shown.map((x) => ({ id: x.m.id, name: `You played ${x.m.played}`, sub: `${x.g.opponent ? `vs ${x.g.opponent}` : ""}${x.g.date ? ` · ${String(x.g.date).slice(0, 10)}` : ""}`, pic: minePic(x) })))}`;
  wireNext(ctx, "games");
  document.getElementById("tp-mine").onclick = () => drill(mine.slice(0, 10).map((x) => x.m.id));
  path.wirePick(body, (id) => drill([id]));
}

export function leaveTactics() { turn += 1; }
