// Middlegame plans as a learning path (Learn > Middlegame > Plans, /middlegame/plans; a
// pawn structure at /middlegame/plan-iqp). What to do when the opening is over: you pick
// the pawn structure your openings lead to; then you read its pawns, learn the plans of both
// sides, follow a famous game, take a test, and play it out against the bot, beside your
// own games with these pawns.
//
// The lessons are courses/plans/<id>.json, written in tools/plans/ and built by
// tools/build_plans.mjs; tacticread.js shows them page by page. This file draws what a plan
// needs on top of that board: the pieces fade so that the pawns stand out (more.bare), and
// the squares each side's pawns attack are tinted (more.control). The list of structures,
// with the numbers counted in Lichess games, is courses/plans/index.json. Which structure a
// position has is planshape.js, the same code that counted them.
//
// The page shell (tiles, numbered steps, what is done) is learnpath.js, and the look of a
// lesson is the one of a tactics course (tacticspath.js): classes "seeing tp-course".

import { Position, gameMoves } from "./position.js?v=20261232g";
import * as path from "./learnpath.js?v=20261232g";
import { onShelf } from "./courses.js?v=20261232g";
import { miniArrow } from "./pieces.js?v=20261232g";
import { newTag } from "./whatsnew.js?v=20261232g";
import { faceImg } from "./coaches.js?v=20261232g";
import { readChapter, marks, endOf } from "./tacticread.js?v=20261232g";
import { keysOf, runs, pawnMoves, pawnCover, LAST } from "./planshape.js?v=20261232g";

const V = "20261232g";
const VIEW = "middlegame";    // the page in the menu and in the address
const AREA = "plans";         // the name of this path in learnpath.js
const OWN = "#4a8fd6";
const STEPS = { pawns: "Pawns", plans: "Plans", game: "Game", test: "Test", play: "Play" };
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const wide = () => window.matchMedia("(min-width: 900px)").matches;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sideName = (c) => (c === "w" ? "White" : "Black");

let app = null;
let all = null;              // courses/plans/index.json: { games, list }
let turn = 0;                // goes up whenever the page is given something else to do
let picked = null;           // the structure on the pick page's board

// ------------------------------------------------------------ what is kept
async function load() {
  if (all) return;
  const got = await fetch(new URL(`./courses/plans/index.json?v=${V}`, import.meta.url));
  if (!got.ok) throw new Error(`plans: ${got.status}`);
  all = await got.json();
}
async function loadChapters(s) {
  if (s.chapters) return;
  const got = await fetch(new URL(`./courses/plans/${s.id}.json?v=${V}`, import.meta.url));
  if (!got.ok) throw new Error(`${s.id}: ${got.status}`);
  const course = await got.json();
  s.chapters = course.chapters;
  s.books = await onShelf(course.books || {});
}
// How far you are in the lessons of a structure.
const PLACE = "chess-coach.plan-course";   // { <id>: { at: { <chapter>: page }, done: [chapters], open: chapter, test: { <page>: right at the first try } } }
function places() { try { return JSON.parse(localStorage.getItem(PLACE)) || {}; } catch (err) { return {}; } }
const placeIn = (s) => ({ at: {}, done: [], open: null, test: {}, ...places()[s.id] });
function keepPlace(s, change) {
  const now = places(), mine = placeIn(s);
  change(mine);
  now[s.id] = mine;
  try { localStorage.setItem(PLACE, JSON.stringify(now)); } catch (err) { /* this visit only */ }
  return mine;
}

// ------------------------------------------------------------ pictures
function still(fen, me, last, list) {
  const flipped = me === "b", svg = list.map((a) => {
    if (a.uci) return miniArrow(a.uci, a.color, flipped, a.dashed);
    const f = "abcdefgh".indexOf(a.square[0]), r = Number(a.square[1]);
    return `<circle cx="${(flipped ? 7 - f : f) + 0.5}" cy="${(flipped ? r - 1 : 8 - r) + 0.5}" r="0.42" fill="none" stroke="${a.color}" stroke-width="0.12"/>`;
  }).join("");
  return app.stillBoard(fen, me, last || []) + (svg ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${svg}</svg>` : "");
}
const lastOf = (m) => (m ? [m.uci.slice(0, 2), m.uci.slice(2, 4)] : null);
// A page of a chapter, as it stands before its question is answered.
const pagePic = (chapter, page) => { const me = page.me || chapter.me; return still(endOf(page), me, lastOf(page.moves && page.moves[page.moves.length - 1]), marks(page.draw, me)); };
const chapterPic = (chapter) => pagePic(chapter, chapter.pages[chapter.key || 0]);
// Only the pawns and the kings of a position: what a structure is.
export const bones = (fen) => {
  const rows = fen.split(" ")[0].split("/").map((row) => {
    let out = "", gap = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { gap += Number(ch); continue; }
      if (/[pkPK]/.test(ch)) { out += (gap || "") + ch; gap = 0; } else gap += 1;
    }
    return out + (gap || "");
  });
  return [rows.join("/"), ...fen.split(" ").slice(1)].join(" ");
};
// A structure: its pawns, with the plan drawn on them.
const shapePic = (s) => still(bones(s.fen), s.me, null, marks(s.draw, s.me));

// ------------------------------------------------------------ on the board of a lesson
// The pieces of a board, marked by kind, so that all but the pawns and the kings can fade.
const watched = new WeakSet();
function tag(wrap) { for (const sq of wrap.querySelectorAll(".sq")) { const p = (sq.symbol || "").toLowerCase(); if (sq.dataset.pc !== p) sq.dataset.pc = p; } }
function watchBoard(wrap) {
  if (watched.has(wrap)) return;
  watched.add(wrap);
  const board = wrap.querySelector("#board");
  new MutationObserver(() => tag(wrap)).observe(board, { childList: true });
  wrap.classList.add("pl-wrap");
}
// The squares the pawns attack, tinted: all of them, or only the ones named (`only`).
function cover(wrap, fen, me, flipped, only) {
  let el = wrap.querySelector(".pl-cover");
  if (el) el.remove();
  const svg = wrap.querySelector(":scope > svg");
  for (const c of svg ? svg.querySelectorAll(".pl-keep") : []) c.remove();
  if (!fen) return;
  el = document.createElement("div");
  el.className = "pl-cover";
  let keep = "";
  el.innerHTML = Object.entries(pawnCover(fen)).filter(([sq]) => !only || only.includes(sq)).map(([sq, by]) => {
    const x = "abcdefgh".indexOf(sq[0]) + 1, y = 9 - Number(sq[1]), col = flipped ? 9 - x : x, row = flipped ? 9 - y : y;
    keep += `<circle class="pl-keep" cx="${col - 0.5}" cy="${row - 0.5}" r="0"/>`;
    return `<i class="${by.length > 1 ? "both" : by === me ? "mine" : "theirs"}" style="grid-area:${row}/${col}"></i>`;
  }).join("");
  wrap.append(el);
  // The coach's words keep off the tinted squares: boardsay.js places them around every ring of the arrows' layer,
  // and it places them once more a frame after the page is shown.
  if (svg) svg.insertAdjacentHTML("beforeend", keep);
}
// What a page of a plan shows beside the reader's own drawings. While the moves of a page are
// played, and while you make a move yourself, the board is plain.
function dress(page, { wrap, flipped, when, fen }, me) {
  const more = page.more || {};
  watchBoard(wrap);
  tag(wrap);
  const plain = when === "yours" || when === "wrong" || (when === "open" && page.moves);
  const keep = typeof more.bare === "string" ? more.bare.split(" ") : [];
  wrap.classList.toggle("pl-bare", Boolean(more.bare) && !plain);
  for (const sq of wrap.querySelectorAll(".sq")) sq.toggleAttribute("data-keep", keep.includes(sq.dataset.sq));
  cover(wrap, more.control && !plain ? fen : null, me, flipped, more.control === "pawns" ? null : String(more.control || "").split(" "));
}

// ------------------------------------------------------------ your games
// The structures of each of your games, found once per visit.
const FOUND = new Map();
function inGame(g) {
  const id = g.key || g.id || g.pgn;
  if (FOUND.has(id)) return FOUND.get(id);
  let found = [];
  try {
    const moves = gameMoves(g), n = Math.min(moves.length, LAST + 12), on = [];
    let now = [];
    for (let k = 1; k <= n; k++) { const m = moves[k - 1]; if (m.piece === "p" || m.captured) now = keysOf(m.after); on[k] = now; }
    const sans = moves.map((m) => m.san);
    found = runs(on, n).map((run) => ({ ...run, played: pawnMoves(sans, run) }));
  } catch (err) { found = []; }
  FOUND.set(id, found);
  return found;
}
/** Your games with each structure: { [id]: [{ g, run, role: "own" | "their" }] }, newest game first. */
function mine() {
  const out = {};
  const games = app.games().filter((g) => g.pgn).sort((a, b) => String(b.when || b.date || "").localeCompare(String(a.when || a.date || ""))).slice(0, 600);
  for (const g of games) {
    const me = g.colour === "Black" ? "b" : "w";
    for (const run of inGame(g)) {
      const [id, owner] = run.key.split(":");
      (out[id] = out[id] || []).push({ g, run, me, role: owner === me ? "own" : "their" });
    }
  }
  return out;
}

// ------------------------------------------------------------ the steps of a structure
const stepsOf = (s) => [...s.steps, "play"].map((id) => ({ id, name: STEPS[id] }));
function stepPics(s, list) {
  const p = path.progress(AREA, s.id);
  return list.map((step) => {
    const chapter = s.chapters && s.chapters.find((c) => c.step === step.id);
    return { ...step, pic: chapter ? chapterPic(chapter) : shapePic(s), done: p.done.includes(step.id) };
  });
}
const doneCount = (s) => { const p = path.progress(AREA, s.id); return stepsOf(s).filter((x) => p.done.includes(x.id)).length; };
const finished = (s) => doneCount(s) >= stepsOf(s).length;

// ------------------------------------------------------------ the pick page
const boardHtml = `<div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>`;
// The position that stands for a structure; then its pieces fade, and the plan is drawn on the pawns.
async function show(s) {
  const me = (turn += 1), wrap = app.view.querySelector(".pl-now .board-wrap");
  if (!wrap) return;
  wrap.classList.remove("pl-bare");
  app.Board.mount({ fen: s.fen, legal: [], flipped: s.me === "b", last: null, interactive: false, onMove: () => {} });
  watchBoard(wrap);
  tag(wrap);
  document.getElementById("pl-cap").textContent = s.say;
  if (!calm()) await wait(900);
  if (me !== turn || !wrap.isConnected) return;
  wrap.classList.add("pl-bare");
  app.Board.show({ fen: s.fen, legal: [], interactive: false, last: null, arrows: marks(s.draw, s.me), lane: s.lane || null });
}

const tileOf = (s, own = []) => {
  const n = doneCount(s), of = stepsOf(s).length;
  return { id: s.id, name: s.name, sub: s.from, pic: shapePic(s), on: s.id === picked, done: finished(s),
    tag: [n >= of ? "✓ Done" : n ? `${n} of ${of}` : "", path.resultWords(own.map((x) => x.g))].filter(Boolean).join("<br>") };
};
/** The structures as tiles, for the Middlegame page (tacticspath.js), which lists them under its tactics. */
export async function planTiles(deps) {
  if (!app) app = deps;
  await load();
  return all.list.map((s) => ({ ...tileOf(s), on: false }));
}

/** The Plans page; with `id` (the address e4c5.org/middlegame/plan-iqp) that structure's page. */
export async function showPlans(id, deps) {
  app = deps;
  if (id) return openShape(id);
  const me = (turn += 1);
  app.setNav(VIEW, { sub: "plans", name: "Middlegame plans" });
  app.track("view-plans");
  app.loading();
  let kinds;
  try { await load(); kinds = await app.bar(deps, all.list.map((s) => tileOf(s))); } catch (err) {
    app.view.innerHTML = `<div class="card"><h2>The plans did not load</h2><button class="btn" id="retry">Try again</button></div>`;
    document.getElementById("retry").onclick = () => showPlans(null, deps);
    return;
  }
  if (me !== turn || !document.querySelector(`#nav [data-view="${VIEW}"].current`)) return;
  const list = all.list, yours = mine();
  // What the board opens on: the structure you were in, else the one your own games have most, else the first not done.
  const begun = path.started(AREA).map((p) => list.find((s) => s.id === p.id)).find((s) => s && !finished(s));
  const most = list.filter((s) => (yours[s.shape] || []).length && !finished(s)).sort((a, b) => yours[b.shape].length - yours[a.shape].length)[0];
  const first = begun || most || list.find((s) => !finished(s)) || list[0];
  const why = begun ? "Carry on" : most ? "Most often in your games" : "Start here";
  picked = first.id;
  const tiles = list.map((s) => tileOf(s, yours[s.shape]));
  app.view.innerHTML = `${path.bar(kinds, "plans", true)}<div class="path-pick with-board pl-pick">
    <div class="path-pick-board"><div class="card tp-now pl-now">
      ${boardHtml}
      <p class="tp-cap" id="pl-cap"></p>
      <div class="tp-now-foot"><div><p class="eyebrow" id="pl-why">${esc(why)}</p><h2 id="pl-name">${esc(first.name)}</h2></div>
        <button class="btn" id="pl-go">${doneCount(first) ? "Continue" : "Start"}</button></div>
    </div></div>
    <div><h3 class="section">Plans by pawn structure${newTag("plans-course")}</h3>${path.tiles(tiles)}
      <p class="muted pl-source">Counted in ${all.games.toLocaleString("en-US")} games of strong players on Lichess.</p></div>
  </div>`;
  path.wireBar(app.view, (kind) => { if (kind !== "plans") { turn += 1; path.kindAt("tactics", kind); app.openTactics(); } });
  document.getElementById("pl-go").onclick = () => openShape(picked);
  path.wirePick(app.view, (pick) => {
    if (!wide() || pick === picked) return openShape(pick);
    picked = pick;
    const s = list.find((x) => x.id === pick);
    for (const b of app.view.querySelectorAll("[data-path-pick]")) b.classList.toggle("on", b.dataset.pathPick === pick);
    document.getElementById("pl-why").textContent = "";
    document.getElementById("pl-name").textContent = s.name;
    document.getElementById("pl-go").textContent = doneCount(s) ? "Continue" : "Start";
    show(s);
  });
  show(first);
}

// ------------------------------------------------------------ the page of a structure
async function openShape(id, at = null) {
  const me = (turn += 1);
  try { await load(); } catch (err) { return showPlans(null, app); }
  const s = all.list.find((x) => x.id === id);
  if (!s) return showPlans(null, app);
  app.setNav(VIEW, { sub: `plan-${id}`, name: s.name });
  try { await loadChapters(s); } catch (err) { return showPlans(null, app); }
  if (me !== turn || !document.querySelector(`#nav [data-view="${VIEW}"].current`)) return;
  window.scrollTo(0, 0);
  const list = stepsOf(s), p = path.progress(AREA, id);
  const open = at || (list.some((x) => x.id === p.at) ? p.at : null) || (list.find((x) => !p.done.includes(x.id)) || list[0]).id;
  // `chapter`: the one that is read, in a step that has several.
  const draw = (step, chapter = null) => {
    path.stepAt(AREA, id, step);
    keepPlace(s, (x) => { x.open = chapter; });
    const inside = chapter && s.chapters.find((c) => c.id === chapter && c.step === step);
    app.view.innerHTML = path.shell({ back: inside ? STEPS[step] : "Plans", pic: shapePic(s), eyebrow: inside ? s.name : "Middlegame plans", title: inside ? inside.name : s.name,
      steps: stepPics(s, list), at: step });
    app.view.querySelector(".path").classList.add("seeing", "tp-course", "pl-course");      // the steps in one row, so that the board is in view
    document.getElementById("app").dataset.layout = "theme";
    path.wireShell(app.view, (x) => { turn += 1; draw(x); }, () => { turn += 1; return inside ? draw(step) : showPlans(null, app); });
    const body = document.getElementById("path-body");
    const ctx = { s, list, body, step, chapter: inside, go: (x, c) => { turn += 1; draw(x, c); },
      done: (x) => { path.stepDone(AREA, id, x); path.drawSteps(app.view, stepPics(s, list), step, (y) => { turn += 1; draw(y); }); },
      after: (x) => list[list.findIndex((y) => y.id === x) + 1] || null };
    if (step === "play") return stepPlay(ctx);
    if (step === "test") return stepTest(ctx);
    return stepRead(ctx);
  };
  draw(open, s.chapters.filter((c) => c.step === open).length > 1 ? placeIn(s).open : null);
}

// The end of a step: on to the next one, or back to the structures.
function nextRow(ctx, step, quiet = false) {
  const next = ctx.after(step);
  const html = next ? path.nextButton(next.name) : `<button class="btn path-next" id="path-next">All plans &#8250;</button>`;
  return quiet ? html.replace('class="btn ', 'class="btn quiet ') : html;
}
function wireNext(ctx, step) {
  const b = document.getElementById("path-next"), next = ctx.after(step);
  if (b) b.onclick = () => (next ? ctx.go(next.id) : showPlans(null, app));
}

// ---- A chapter, read page by page (tacticread.js), with the drawings of a plan on its board.
function read(ctx, chapter, end, more = {}) {
  const { s, body } = ctx, head = app.view.querySelector(".path-head"), place = placeIn(s);
  head.insertAdjacentHTML("beforeend", `<span class="tr-n"></span>`);
  app.track("plans-course");
  readChapter(body, chapter, { Board: app.Board, face: faceImg(), at: place.at[chapter.id], end: { label: end.label, go: () => {
    keepPlace(s, (x) => { x.at[chapter.id] = 0; if (!x.done.includes(chapter.id)) x.done.push(chapter.id); });
    end.go();
  } },
  title: chapter.name, eyebrow: chapter.as ? `You play ${chapter.as}` : "",
  onPage: (i) => { head.querySelector(".tr-n").textContent = `${i + 1} / ${chapter.pages.length}`; keepPlace(s, (x) => { x.at[chapter.id] = i; }); },
  onShow: (page, on) => dress(page, on, page.me || chapter.me),
  books: s.books, book: (id, at) => app.book(id, at, s.name, `plan-${s.id}`), ...more });
  // A link to another page of this site (the course of a tactic) opens here, not in a new tab.
  if (!body.dataset.links) {
    body.dataset.links = "1";
    body.addEventListener("click", (event) => {
      const a = event.target.closest ? event.target.closest('a[href^="https://e4c5.org/"]') : null;
      if (!a || !app.open) return;
      event.preventDefault();
      app.open(a.href);
    });
  }
}
// On to the step after this one, which is done with it.
const onwards = (ctx, step) => {
  const next = ctx.after(step);
  return { label: `Next: ${next.name}`, go: () => { path.stepDone(AREA, ctx.s.id, step); ctx.go(next.id); } };
};

// A step of lessons. With one chapter it is read at once; with several you pick one, or go on
// to the next you have not read.
function stepRead(ctx) {
  const { s, body, step } = ctx, list = s.chapters.filter((c) => c.step === step), place = placeIn(s);
  if (list.length === 1) return read(ctx, list[0], onwards(ctx, step));
  if (ctx.chapter) {
    const left = list.find((c) => c !== ctx.chapter && !place.done.includes(c.id));
    return read(ctx, ctx.chapter, left ? { label: step === "game" ? "Next game" : "Next plan", go: () => ctx.go(step, left.id) } : onwards(ctx, step),
      { up: { label: STEPS[step], go: () => ctx.go(step) } });
  }
  const tag = (c) => (place.done.includes(c.id) ? "✓ Done" : place.at[c.id] ? `${place.at[c.id] + 1} of ${c.pages.length}` : c.as ? `You play ${c.as}` : "");
  body.innerHTML = path.tiles(list.map((c) => ({ id: c.id, name: c.name, sub: c.sub, pic: chapterPic(c), tag: tag(c) })))
    + (list.every((c) => place.done.includes(c.id)) ? nextRow(ctx, step) : "");
  path.wirePick(body, (id) => ctx.go(step, id));
  wireNext(ctx, step);
}

// The test: a mixed round of positions; then how it went, with every position to look at again.
function stepTest(ctx) {
  const { s, body } = ctx, chapter = s.chapters.find((c) => c.step === "test"), place = placeIn(s);
  const again = (at) => {
    if (at === 0) keepPlace(s, (x) => { x.test = {}; });
    keepPlace(s, (x) => { x.at.test = at; x.done = x.done.filter((c) => c !== chapter.id); });
    ctx.go("test");
  };
  if (!place.done.includes(chapter.id)) {
    return read(ctx, chapter, { label: "Your result", go: () => { path.stepDone(AREA, s.id, "test"); ctx.go("test"); } },
      { onSolved: (i, first) => keepPlace(s, (x) => { if (!(i in x.test)) x.test[i] = first; }) });
  }
  const asked = chapter.pages.map((p, k) => k).filter((k) => chapter.pages[k].ask), right = asked.filter((k) => place.test[k]).length;
  body.innerHTML = `<div class="tr-result"><h3>${right} of ${asked.length} at the first try</h3>
      <div class="pair tp-actions"><button class="btn quiet" id="pl-again">Again</button>${nextRow(ctx, "test")}</div></div>
    ${path.tiles(asked.map((k) => ({ id: String(k), name: chapter.pages[k].head, pic: pagePic(chapter, chapter.pages[k]), tag: place.test[k] ? "✓" : "Look again" })))}`;
  wireNext(ctx, "test");
  path.wirePick(body, (k) => again(Number(k)));
  document.getElementById("pl-again").onclick = () => again(0);
}

// ---- Play: the structure against the bot, and your own games with it.
// What became of the plan in a game: for each pawn move of the plan, the half-move it was played at (0: not).
function planIn(s, sans, role, run) {
  const owner = run.key.split(":")[1], out = [];
  for (const item of s.plan.filter((x) => x.side === role)) {
    let at = 0;
    for (let p = run.from + 1; p <= Math.min(run.to + 1, sans.length) && !at; p++) {
      const mover = (p % 2 === 1) === (owner === "w") ? "own" : "their";
      if (mover === role && sans[p - 1].charCodeAt(0) > 96 && pawnMoves([...Array(p - 1).fill("Nf3"), sans[p - 1]], { key: run.key, from: p - 1, to: p - 1 })[role].has(item.move)) at = p;
    }
    out.push({ ...item, at });
  }
  return out;
}
const moveNo = (ply) => `${Math.ceil(ply / 2)}${ply % 2 ? "." : "..."}`;
// A game of yours (or one against the bot): the position where the plan's move was played, or where the pawns took this shape.
function gamePic(moves, x) {
  const hit = x.plan.find((item) => item.at), at = hit ? hit.at : x.run.from, m = moves[at - 1];
  return still(m.after, x.me, [m.from, m.to], hit ? [{ uci: m.uci, color: OWN }] : []);
}
function planTag(x) {
  if (!x.plan.length) return "";
  const hit = x.plan.find((item) => item.at);
  return hit ? `✓ ${hit.name}: ${moveNo(hit.at)}${hit.san}` : `${x.plan[0].name}: not played`;
}
function start(ctx, from) {
  const { s } = ctx;
  app.track("plans-play");
  window.scrollTo(0, 0);
  app.play({ me: from.me, moves: from.moves, book: {}, plies: 0, course: true, nav: VIEW, title: s.name,
    home: { label: "Back to the plan", go: () => { window.scrollTo(0, 0); openShape(s.id, "play"); } },
    after: (el, game) => afterGame(el, s, from, game) });
}
// On the screen that ends such a game: what became of the plan.
function afterGame(el, s, from, game) {
  path.stepDone(AREA, s.id, "play");
  const board = new Position(), moves = [];
  for (const uci of game.moves) { const m = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); m.uci = uci; moves.push(m); }
  const n = Math.min(moves.length, LAST + 12), on = [];
  let now = [];
  for (let k = 1; k <= n; k++) { const m = moves[k - 1]; if (m.piece === "p" || m.captured || k === 1) now = keysOf(m.after); on[k] = now; }
  const run = runs(on, n).find((r) => r.key.split(":")[0] === s.shape);
  if (!run) return;
  const sans = moves.map((m) => m.san), role = run.key.split(":")[1] === from.me ? "own" : "their";
  const x = { me: from.me, run, plan: planIn(s, sans, role, run).map((item) => ({ ...item, san: item.at ? sans[item.at - 1] : "" })) };
  const rows = x.plan.map((item) => `<b class="tree-move">${item.at ? `<span class="pl-yes">✓</span> ${esc(item.name)}: ${moveNo(item.at)}${esc(item.san)}` : `<span class="pl-no">–</span> ${esc(item.name)}: not played`}</b>
      <span class="tree-why">Strong players: ${Math.round(item.share)} of 100 games, scoring ${Math.round(item.score)} with it and ${Math.round(item.without)} without</span>`).join("");
  el.innerHTML = `<div class="card open-left"><div class="open-left-row"><span class="tree-board">${gamePic(moves, x)}</span>
      <span class="tree-text">${rows || `<b class="tree-move">The pawns kept this shape until move ${Math.ceil(run.to / 2)}</b>`}</span></div></div>`;
}
function stepPlay(ctx) {
  const { s, body } = ctx, games = app.games().filter((g) => g.pgn);
  const yours = (mine()[s.shape] || []).map((x) => {
    const moves = gameMoves(x.g), sans = moves.map((m) => m.san);
    return { ...x, moves, plan: planIn(s, sans, x.role, x.run).map((item) => ({ ...item, san: item.at ? sans[item.at - 1] : "" })) };
  });
  const result = (g) => (g.result === "Win" ? "Won" : g.result === "Loss" ? "Lost" : g.result === "Draw" ? "Drawn" : "");
  // One row for each pawn move of the plan: how often you played it, beside the strong players.
  const rows = s.plan.map((item) => {
    const mineOf = yours.filter((x) => x.role === item.side), did = mineOf.filter((x) => x.plan.some((y) => y.move === item.move && y.at)).length;
    if (!mineOf.length) return "";
    const share = Math.round((100 * did) / mineOf.length);
    return `<div class="pl-row"><b>${esc(item.name)}</b>
      <span class="pl-bar"><i style="width:${share}%"></i></span><span class="pl-num">You: ${did} of ${mineOf.length}</span>
      <span class="pl-bar ref"><i style="width:${Math.round(item.share)}%"></i></span><span class="pl-num">Strong players: ${Math.round(item.share)} of 100</span>
      <span class="pl-note">With White or Black, they scored ${Math.round(item.score)} of 100 with it, ${Math.round(item.without)} without.</span></div>`;
  }).join("");
  const shown = yours.slice(0, 12);
  body.innerHTML = `<div class="pl-play">
      ${path.tiles(s.play.map((x, k) => ({ id: `play-${k}`, name: x.name, sub: `You play ${sideName(x.me)}`, pic: still(fenOf(x), x.me, null, []), tag: "Play it ›" })))}
      ${!games.length ? `<button class="btn quiet pl-load" id="pl-load">Load your games</button>` : !yours.length ? `<p class="muted pl-none">Not in your ${games.length} game${games.length === 1 ? "" : "s"} yet.</p>` : `
        <h3 class="section">In ${yours.length} of your games</h3>
        ${rows ? `<div class="card pl-rows">${rows}</div>` : ""}
        ${path.tiles(shown.map((x, k) => ({ id: `game-${k}`, name: x.g.opponent ? `vs ${x.g.opponent}` : "Your game",
          sub: [result(x.g), x.g.date ? String(x.g.date).slice(0, 10) : ""].filter(Boolean).join(" · "), pic: gamePic(x.moves, x), tag: planTag(x) })))}`}
    </div>`;
  const load = document.getElementById("pl-load");
  if (load) load.onclick = () => { window.scrollTo(0, 0); app.importGames(); };
  path.wirePick(body, (id) => {
    const [kind, k] = id.split("-");
    if (kind === "play") return start(ctx, s.play[Number(k)]);
    const x = shown[Number(k)], hit = x.plan.find((item) => item.at);
    path.stepDone(AREA, s.id, "play");
    app.track("plans-mine");
    app.review(x.g, hit ? hit.at : x.run.from, () => { window.scrollTo(0, 0); openShape(s.id, "play"); });
  });
}
function fenOf(from) {
  if (!from.fen) {
    const board = new Position();
    for (const uci of from.moves) board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    from.fen = board.fen();
  }
  return from.fen;
}

export function leavePlans() { turn += 1; }
