// The Road to 2000 (e4c5.org/road): one path through everything the site teaches, in the
// order to learn it at your rating.
//
// roaddata.js holds the six stages and their stops; road.js places a player on them by the
// rating of their own site and speed. This file reads how far someone is with each stop from
// what the other pages keep (the learning paths, the endings played out, the lines of a course,
// the puzzle themes), draws the page and opens a stop's own page when it is tapped.
//
// Markup (style.css, block "the Road to 2000"):
//   .road-side    the title, the rating and the staircase: his painting with the six stages beside it
//   .road-main    what comes next, and the stops of the stage that is open
//   .road-tile    one stop: a board, what kind it is, its name

import { Position } from "./position.js?v=20261225e";
import { PIECES, miniArrow, stillBoard } from "./pieces.js?v=20261225e";
import { OPENINGS } from "./openingsdata.js?v=20261225e";
import { THEMES } from "./tacticsdata.js?v=20261225e";
import { ENDGAME_TYPES, SCENARIOS, endgameProgress } from "./endgames.js?v=20261225e";
import { BOOKS } from "./authors.js?v=20261225e";
import { loadIndex, status } from "./courses.js?v=20261225e";
import { progress, started } from "./learnpath.js?v=20261225e";
import { STAGES, REST, PUZZLE_PICS } from "./roaddata.js?v=20261225e";
import * as road from "./road.js?v=20261225e";

const V = "20261225e";
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const IDEA = "#4a8fd6", THEIR = "#e8913a", MINE = "#2e9e5b", GOLD = "#d9a441", WRONG = "#c94f4f", SPOT = "#e0b93a";
const KIND = { tactic: "Tactic", endings: "Endgame", book: "Book", course: "Book", puzzles: "Puzzles", openings: "Opening", lines: "Opening" };
const STAGE_KEY = "chess-coach.road.stage";     // the stage that is open, for this visit
// Where each stage is on the painting (art/recommend-banner-phone.webp), in percent from its left and top:
// the desk with the open book, the first stairs, the knight and the rook, the stairs above them,
// the chess table, and the king in the window.
const PLACES = [[62, 87], [24, 80], [64, 65], [38, 52], [57, 38], [50, 17]];

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
let app = null, turn = 0;
let left = null;            // where the page stood when a stop was opened: Back finds it there again
let chapters = null;        // courses/road.json, asked for once
let seen = null;            // what the page was drawn from: { index, books }

// ------------------------------------------------------------ pictures
// A small still board with arrows ([[uci, color]]) and ringed squares ([[square, color]]) on it.
function pic(fen, side, last = [], arrows = [], rings = []) {
  const flipped = side === "b";
  const ring = ([sq, color]) => {
    const f = "abcdefgh".indexOf(sq[0]), r = Number(sq[1]);
    return `<circle cx="${(flipped ? 7 - f : f) + 0.5}" cy="${(flipped ? r - 1 : 8 - r) + 0.5}" r="0.4" fill="none" stroke="${color}" stroke-width="0.11" opacity="0.95"/>`;
  };
  const over = arrows.map(([uci, color, dashed]) => miniArrow(uci, color, flipped, dashed)).join("") + rings.map(ring).join("");
  return stillBoard(fen, side, last) + (over ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${over}</svg>` : "");
}
const ends = (uci) => [uci.slice(0, 2), uci.slice(2, 4)];
const pictures = new Map();
const once = (key, make) => { if (!pictures.has(key)) { let html = ""; try { html = make(); } catch (err) { html = stillBoard(START, "w"); } pictures.set(key, html); } return pictures.get(key); };

// An opening: the position after its moves, the last of them an arrow.
function openingPic(o) {
  return once(`o:${o.id}`, () => {
    const board = new Position(START), sans = o.line[0].split(" ");
    let m = null;
    for (const san of sans) m = board.move(san);
    const mine = (sans.length % 2 === 1) === (o.side === "w");
    return pic(board.fen(), o.side, [m.from, m.to], [[m.from + m.to, mine ? IDEA : THEIR]]);
  });
}
// A tactic: its example after the first move that carries the idea, with that move's drawings
// ("w:c7e8" an arrow of White, "xb:d5a8" a dashed one, "s:a8" a ring).
function tacticPic(theme) {
  return once(`t:${theme.id}`, () => {
    const { fen, me, moves } = theme.demo, board = new Position(fen);
    let m = null, draw = null;
    for (const [san, note, drawn] of moves) {
      const mover = board.turn();
      m = board.move(san);
      draw = drawn;
      if (mover === me && note) break;
    }
    const arrows = [], rings = [];
    for (const d of draw || []) {
      const [kind, rest] = d.split(":"), v = (rest || "").split("#")[0];
      if (kind === "s" || kind === "t" || kind === "o") rings.push([v, { s: SPOT, t: WRONG, o: IDEA }[kind]]);
      else if (/^x?[wb]$/.test(kind) && /^[a-h][1-8][a-h][1-8]/.test(v)) arrows.push([v, kind.slice(-1) === me ? IDEA : WRONG, kind.length > 1]);
    }
    if (!arrows.length && !rings.length && m) arrows.push([m.from + m.to, IDEA]);
    return pic(board.fen(), me, m ? [m.from, m.to] : [], arrows, rings);
  });
}
// An ending: where it begins, with its marks ("Ye4" a ring, "Ga1a5" an arrow).
function endingPic(sc) {
  return once(`e:${sc.id}`, () => {
    const ink = { G: MINE, Y: GOLD, R: WRONG }, arrows = [], rings = [];
    for (const mark of sc.marks || []) (mark.length > 3 ? arrows : rings).push([mark.slice(1), ink[mark[0]] || GOLD]);
    return pic(sc.fen, sc.fen.split(" ")[1], [], arrows, rings);
  });
}
const puzzlePic = (id) => once(`p:${id}`, () => { const [fen, move] = PUZZLE_PICS[id]; return pic(fen, "w", ends(move), [[move, IDEA]]); });
const chapterPic = (book, c) => once(`b:${book}:${c.at}`, () => pic(c.fen || START, c.side || "w", c.last ? ends(c.last) : []));
const coverPic = (course) => once(`c:${course.id}`, () => pic(course.cover || START, course.side || "w"));

// ------------------------------------------------------------ what a player's games say
const openers = new Map();
// The first moves of a game as they are written: ["e4", "c5", "Nf3"].
function firstMoves(pgn) {
  if (!openers.has(pgn)) {
    const out = [], text = pgn.replace(/^\s*\[\w+\s+"[^"]*"\s*\]\s*$/gm, "").replace(/\{[^}]*\}/g, " ");
    for (const word of text.split(/\s+/)) {
      const san = word.replace(/^\d+\.+/, "").replace(/[+#?!]+$/, "");
      if (!san || /^(\d+|\*|1-0|0-1|1\/2-1\/2|\$\d+)$/.test(san)) continue;
      out.push(san);
      if (out.length === 12) break;
    }
    openers.set(pgn, out.join(" ") + " ");
  }
  return openers.get(pgn);
}
/** { first: the move a player opens with as White, or "" when unknown; plays: how many games each opening has }. */
function habits(games) {
  const firsts = new Map(), plays = new Map();
  const newest = games.filter((g) => g.pgn).sort((a, b) => String(b.when || b.date).localeCompare(String(a.when || a.date))).slice(0, 80);
  for (const g of newest) {
    const moves = firstMoves(g.pgn), side = g.colour === "Black" ? "b" : "w";
    if (side === "w" && moves.trim()) { const first = moves.split(" ")[0]; firsts.set(first, (firsts.get(first) || 0) + 1); }
    for (const o of OPENINGS) if (o.side === side && o.line.some((line) => moves.startsWith(line + " "))) plays.set(o.id, (plays.get(o.id) || 0) + 1);
  }
  let first = [...firsts].sort((a, b) => b[1] - a[1]).filter(([, n]) => n >= 3).map(([move]) => move)[0] || "";
  if (!first) {           // no games: the White opening they began to learn here
    const begun = started("openings").map((p) => OPENINGS.find((o) => o.id === p.id)).find((o) => o && o.side === "w");
    if (begun) first = begun.line[0].split(" ")[0];
  }
  return { first, plays };
}

// ------------------------------------------------------------ the stops
const steps = (area, id) => progress(area, id).done;
const shortTitle = (title) => title.replace(/^.+?[’']s\s+(?=[A-Z])/, "").replace(/^The\s+/, "");
const go = (open) => () => { left = { y: window.scrollY, t: Date.now() }; window.scrollTo(0, 0); open(); };

function tacticStop(stop) {
  const theme = THEMES.find((t) => t.id === stop.id);
  if (!theme) return null;
  const done = steps("tactics", theme.id), over = done.includes("practise") || done.includes("test");
  return { name: theme.name, sub: theme.course ? "Full course" : "", pic: tacticPic(theme), part: over ? 1 : Math.min(0.75, done.length / 4), done: over,
    theme: theme.set, go: go(() => app.open.tactic(theme.id)) };
}
function endingsStop(stop) {
  const played = endgameProgress();
  const units = stop.ids.map((id) => SCENARIOS.find((s) => s.id === id)).filter(Boolean).map((sc) => {
    const over = Boolean(played[sc.id] && played[sc.id].done);
    return { sc, over, part: over ? 1 : steps("endgames", sc.id).includes("idea") ? 0.5 : 0 };
  });
  if (!units.length) return null;
  const at = units.find((u) => !u.over) || units[0], over = units.filter((u) => u.over).length, n = units.length;
  return { name: stop.name || at.sc.name, sub: n === 1 ? (at.sc.goal === "win" ? "Win" : "Draw") : over ? `${over} of ${n}` : `${n} endings`, pic: endingPic(at.sc),
    part: units.reduce((sum, u) => sum + u.part, 0) / n, done: over === n, go: go(() => app.open.ending(at.sc.id)) };
}
function puzzlesStop(stop, sets) {
  if (!PUZZLE_PICS[stop.id]) return null;
  const solved = Math.min(stop.goal, (sets[stop.id] || [0])[0] || 0);
  return { name: stop.name, sub: solved ? `${solved} of ${stop.goal}` : `${stop.goal} puzzles`, pic: puzzlePic(stop.id), part: solved / stop.goal, done: solved >= stop.goal,
    theme: stop.id, go: go(() => app.open.puzzles(stop.id)) };
}
function courseStop(stop, index) {
  const course = index.get(stop.id);
  if (!course) return null;
  const s = status(course), book = BOOKS[course.teacher];
  return { name: shortTitle(course.title), sub: book ? book.author : "", pic: coverPic(course), face: book && book.face, part: s.total ? s.learned / s.total : 0,
    done: s.total > 0 && s.learned === s.total, go: go(() => app.open.course(course.id)) };
}
// The chapters of a book with their lines, or null when courses/road.json does not fit the book (any more).
function chaptersOf(id, index, books) {
  const course = index.get(id), list = books[id];
  if (!course || !list || list.reduce((sum, c) => sum + c.n, 0) !== course.lines.length) return null;
  let from = 0;
  return list.map((c, i) => { const lines = course.lines.slice(from, from + c.n); from += c.n; return { ...c, lines, upTo: list[i + 1] ? list[i + 1].at : Infinity }; });
}
function bookStop(stop, index, books) {
  const course = index.get(stop.book), all = chaptersOf(stop.book, index, books);
  if (!course || !all) return null;
  const units = stop.parts.map((title) => all.find((c) => c.title === title)).filter(Boolean).map((c) => {
    const s = status({ lines: c.lines });
    return { c, total: s.total, learned: s.learned, over: s.total > 0 && s.learned === s.total };
  });
  if (!units.length) return null;
  const at = units.find((u) => !u.over) || units[0], total = units.reduce((sum, u) => sum + u.total, 0), learned = units.reduce((sum, u) => sum + u.learned, 0);
  const book = BOOKS[course.teacher];
  return { name: stop.name || at.c.title, sub: shortTitle(course.title), pic: chapterPic(stop.book, at.c), face: book && book.face,
    part: total ? learned / total : 0, done: units.every((u) => u.over), go: go(() => app.open.book(stop.book, at.c.at, at.c.upTo)) };
}
// A fork: openings to choose from. `lines` asks for every line of one of their courses.
function forkStop(stop, index, mine) {
  if (stop.first && mine.first && mine.first !== stop.first) return null;
  const options = stop.ids.map((id) => OPENINGS.find((o) => o.id === id)).filter(Boolean).map((o) => {
    const begun = steps("openings", o.id).length, course = index.get(o.course), s = stop.kind === "lines" && course ? status(course) : null;
    if (stop.kind === "lines" && !course) return null;
    const part = s ? (s.total ? s.learned / s.total : 0) : Math.min(1, begun / 3);
    return { id: o.id, name: o.name, pic: openingPic(o), part, done: part >= 1, begun, games: mine.plays.get(o.id) || 0,
      sub: s && s.learned ? `${s.learned} of ${s.total}` : s ? `${s.total} lines` : "", go: go(() => app.open.opening(o.id, stop.kind === "lines" ? "lines" : undefined)) };
  }).filter(Boolean);
  if (!options.length) return null;
  // The opening someone plays in their games, or began here, comes first.
  const most = Math.max(...options.map((o) => o.games));
  for (const o of options) o.mine = most >= 2 && o.games === most;
  const order = (o) => (o.mine ? 0 : o.begun || o.part ? 1 : 2);
  options.sort((a, b) => order(a) - order(b));
  const best = options.find((o) => o.done) || options[0];
  return { fork: true, name: stop.name, options, part: Math.max(...options.map((o) => o.part)), done: options.some((o) => o.done), pic: best.pic, go: best.go,
    sub: best.name };
}

// What no stop names gets a place too (REST in roaddata.js).
function withRest(index, books) {
  const stages = STAGES.map((stage) => ({ name: stage.name, stops: stage.stops.slice() })), all = stages.flatMap((s) => s.stops);
  const named = (kind, id) => all.some((s) => s.kind === kind && (s.id === id || (s.ids || []).includes(id)));
  const put = (at, stop) => stages[Math.min(stages.length - 1, Math.max(0, at))].stops.push(stop);
  for (const t of THEMES) if (!named("tactic", t.id)) put(REST.tactic, { kind: "tactic", id: t.id });
  for (const type of ENDGAME_TYPES) {
    const ids = type.items.map((sc) => sc.id).filter((id) => !named("endings", id));
    if (ids.length) put(REST.endings[type.id] ?? 3, { kind: "endings", name: ids.length === type.items.length ? type.name : `More ${type.name.toLowerCase()}`, ids });
  }
  for (const o of OPENINGS) if (!named("openings", o.id) && !named("lines", o.id)) put(REST.opening, { kind: "openings", name: o.side === "w" ? "As White" : "As Black", ids: [o.id] });
  for (const course of index.values()) {
    if (course.group !== "book" || named("course", course.id)) continue;
    const mine = all.filter((s) => s.kind === "book" && s.book === course.id), list = chaptersOf(course.id, index, books);
    if (!mine.length) { put(REST.book, { kind: "course", id: course.id }); continue; }
    let first = -1, last = -1;
    stages.forEach((stage, i) => { if (stage.stops.some((s) => s.kind === "book" && s.book === course.id)) { if (first < 0) first = i; last = i; } });
    // Its chapters are not known (courses/road.json is older than the book): the whole book, where it began.
    if (!list) { put(first, { kind: "course", id: course.id }); continue; }
    // A chapter that came later follows the book's last stop.
    for (const c of list) if (!mine.some((s) => s.parts.includes(c.title))) put(last, { kind: "book", name: c.title.split(":")[0], book: course.id, parts: [c.title] });
  }
  return stages;
}

/** The road as it stands for this player: [{ name, stops: [...], forks, seq, done, total }], and what comes next. */
function build() {
  const { index, books } = seen, games = app.games(), mine = habits(games);
  let sets = {};
  try { sets = (JSON.parse(localStorage.getItem("chess-coach.lichess-puzzles")) || {}).sets || {}; } catch (err) { sets = {}; }
  const stages = withRest(index, books).map((stage, i) => {
    const stops = stage.stops.map((stop, k) => {
      const made = stop.kind === "tactic" ? tacticStop(stop) : stop.kind === "endings" ? endingsStop(stop) : stop.kind === "puzzles" ? puzzlesStop(stop, sets)
        : stop.kind === "course" ? courseStop(stop, index) : stop.kind === "book" ? bookStop(stop, index, books) : forkStop(stop, index, mine);
      return made && { ...made, kind: stop.kind, key: `${i}-${k}`, stage: i };
    }).filter(Boolean);
    return { name: stage.name, at: i, stops, forks: stops.filter((s) => s.fork), seq: stops.filter((s) => !s.fork), done: stops.filter((s) => s.done).length, total: stops.length };
  });
  const place = road.standing(games), at = place ? place.stage : 0;
  // Next: the first stop that is not done, from your stage on; before that a gap that your games show.
  const ahead = [...stages.slice(at), ...stages.slice(0, at)].flatMap((s) => s.stops).filter((s) => !s.done);
  const weak = app.spot(), gap = weak && weak.theme && stages.slice(0, at + 1).flatMap((s) => s.stops).find((s) => !s.done && s.theme === weak.theme);
  const next = gap || ahead[0] || null;
  if (next) next.next = true;
  return { stages, place, next, gap: Boolean(gap) };
}

// ------------------------------------------------------------ the page
const pool = (m) => (m.place ? { site: m.place.site, speed: m.place.speed } : { site: "chess.com", speed: "rapid" });
const rangeOf = (signs, i) => (i ? `${signs[i - 1]} to ${signs[i]}` : `under ${signs[0]}`);
const bar = (part, done) => `<span class="road-bar"><i style="width:${done ? 100 : Math.round(part * 100)}%"></i></span>`;
const face = (src) => (src ? `<img class="road-face" src="${esc(src)}?v=${V}" alt="" loading="lazy" width="96" height="96">` : "");

function tile(stop, no) {
  return `<button class="road-tile ${stop.kind}${stop.done ? " done" : ""}${stop.next ? " next" : ""}" data-road-go="${stop.key}">
      <span class="road-pic">${stop.pic}${no ? `<i class="road-no">${no}</i>` : ""}<span class="road-kind">${KIND[stop.kind]}</span>${face(stop.face)}${stop.done ? '<i class="road-tick">✓</i>' : ""}</span>
      ${bar(stop.part, stop.done)}<b>${esc(stop.name)}</b>${stop.sub ? `<small>${esc(stop.sub)}</small>` : ""}
    </button>`;
}
function fork(stop) {
  return `<div class="road-fork${stop.done ? " done" : ""}${stop.next ? " next" : ""}">
      <h4>${esc(stop.name)}${stop.options.length > 1 ? " <small>pick one</small>" : ""}</h4>
      <div class="road-tiles">${stop.options.map((o, k) => `<button class="road-tile ${stop.kind}${o.done ? " done" : ""}${o.mine ? " mine" : ""}" data-road-go="${stop.key}" data-road-pick="${k}">
        <span class="road-pic">${o.pic}<span class="road-kind">${o.mine ? "You play this" : KIND[stop.kind]}</span>${o.done ? '<i class="road-tick">✓</i>' : ""}</span>
        ${bar(o.part, o.done)}<b>${esc(o.name)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ""}
      </button>`).join("")}</div>
    </div>`;
}
function stageHtml(stage, signs) {
  return `<header class="road-stage-head"><h3>${esc(stage.name)}</h3><span class="road-range">${rangeOf(signs, stage.at)}</span><span class="road-count">${stage.done}/${stage.total}</span></header>
    ${stage.forks.map(fork).join("")}
    <div class="road-tiles road-seq">${stage.seq.map((stop, k) => tile(stop, k + 1)).join("")}</div>`;
}
function nextHtml(m) {
  const stop = m.next;
  if (!stop) return "";
  const name = stop.fork ? `${stop.name}: ${stop.sub}` : stop.name;
  return `<button class="road-next card" data-road-go="${stop.key}">
      <span class="road-pic">${stop.pic}${face(stop.face)}</span>
      <span class="road-next-what"><span class="tile-badge${m.gap ? " weak" : ""}">${m.gap ? "Your biggest gain" : "Next"}</span><b>${esc(name)}</b><small>${KIND[stop.kind]} · ${esc(m.stages[stop.stage].name)}</small></span>
      <span class="btn">${stop.part ? "Go on" : "Start"}</span>
    </button>`;
}
// The staircase: his painting, a mark on it for every stage, and the stages beside it, the last on top.
function mapHtml(m, open, signs) {
  const now = m.place ? m.place.stage : -1, top = m.place && m.place.road >= road.EDGES[road.EDGES.length - 1];
  const spot = ([x, y], i) => `<i class="road-spot${i === now ? " now" : i < now ? " done" : ""}" style="left:${x}%;top:${y}%">${i === now ? PIECES[top ? "Q" : "P"] : ""}</i>`;
  return `<div class="road-map card">
      <div class="road-art"><img src="art/recommend-banner-phone.webp?v=${V}" alt="" width="697" height="1472">${PLACES.map(spot).join("")}</div>
      <ol class="road-ladder">${m.stages.slice().reverse().map((stage) => `<li><button class="road-rung${stage.at === now ? " now" : stage.at < now ? " done" : ""}${stage.at === open ? " on" : ""}" data-road-stage="${stage.at}" aria-pressed="${stage.at === open}">
        <span class="road-rung-name"><b>${esc(stage.name)}</b><small>${rangeOf(signs, stage.at)}</small></span>
        <span class="road-count">${stage.total && stage.done === stage.total ? "✓" : `${stage.done}/${stage.total}`}</span>
      </button></li>`).join("")}</ol>
    </div>`;
}
function meHtml(m) {
  const p = m.place;
  return `<button class="road-me${p ? "" : " bare"}" id="road-me" aria-expanded="false" aria-controls="road-set">${p ? `<span class="road-me-piece">${PIECES.P}</span>${esc(road.poolName(p))} · <b>${p.rating}</b>` : "Your rating"}<span class="caret">▾</span></button>`;
}
// Site, speed and rating, for someone without games or with another rating in mind; under it the six signs in both scales.
function setHtml(m) {
  const p = m.place || { site: "chess.com", speed: "rapid", rating: "" };
  const options = (list, at) => list.map(([id, name]) => `<option value="${id}"${id === at ? " selected" : ""}>${name}</option>`).join("");
  return `<form class="road-set card" id="road-set" hidden>
      <div class="road-set-row">
        <select id="road-site" aria-label="Site">${options(road.SITES, p.site)}</select>
        <select id="road-speed" aria-label="Speed">${options(road.speedsOf(p.site), p.speed === "daily" ? (p.site === "lichess" ? "classical" : "rapid") : p.speed)}</select>
        <input id="road-rating" type="number" inputmode="numeric" min="100" max="3500" step="1" placeholder="Rating" aria-label="Your rating" value="${p.rating}">
        <button class="btn" type="submit">Save</button>
      </div>
      <div class="road-scale" id="road-scale"></div>
      <div class="road-set-foot">${m.place && m.place.from === "you" && road.pools(app.games()).length ? '<button class="btn quiet" type="button" id="road-auto">Use my games</button>' : "<span></span>"}
        <a href="https://chessgoals.com/rating-comparison/" target="_blank" rel="noopener">Ratings compared by ChessGoals</a></div>
    </form>`;
}
function scaleHtml(p) {
  const base = { site: "chess.com", speed: "rapid" }, same = p.site === base.site && p.speed === base.speed;
  const row = (q, mine) => `<tr${mine ? ' class="mine"' : ""}><th>${esc(road.poolName(q))}</th>${road.signs(q).map((n) => `<td>${n}</td>`).join("")}</tr>`;
  return `<table>${same ? "" : row(base, false)}${row(p, true)}</table>`;
}

function draw(keep = false) {
  const m = build(), signs = road.signs(pool(m));
  let open = Number.NaN;
  try { open = Number.parseInt(sessionStorage.getItem(STAGE_KEY), 10); } catch (err) { /* the stage of what comes next */ }
  if (!(open >= 0 && open < m.stages.length)) open = m.next ? m.next.stage : m.place ? m.place.stage : 0;
  const y = window.scrollY;
  app.view.innerHTML = `<div class="road">
      <div class="road-side">
        <header class="road-head"><h2>Road to 2000${app.newTag("road-2000")}</h2>${meHtml(m)}</header>
        ${setHtml(m)}
        ${mapHtml(m, open, signs)}
      </div>
      <div class="road-main">
        ${nextHtml(m)}
        <section class="road-stage" id="road-stage">${stageHtml(m.stages[open], signs)}</section>
      </div>
    </div>`;
  if (keep) window.scrollTo(0, y);
  const stops = new Map(m.stages.flatMap((s) => s.stops).map((s) => [s.key, s]));
  for (const b of app.view.querySelectorAll("[data-road-go]")) b.onclick = () => {
    const stop = stops.get(b.dataset.roadGo), picked = stop && stop.fork && b.dataset.roadPick ? stop.options[Number(b.dataset.roadPick)] : stop;
    if (!picked) return;
    app.track(`road-${stop.kind}`);
    picked.go();
  };
  for (const b of app.view.querySelectorAll("[data-road-stage]")) b.onclick = () => {
    try { sessionStorage.setItem(STAGE_KEY, b.dataset.roadStage); } catch (err) { /* this page only */ }
    app.track("road-stage");
    draw(true);
    // On a phone the stage is under the staircase: bring its head into view.
    const stage = document.getElementById("road-stage"), box = stage.getBoundingClientRect();
    if (box.top > window.innerHeight * 0.6 || box.top < 0) window.scrollTo({ top: window.scrollY + box.top - 12, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  wireSet(m);
}

function wireSet(m) {
  const form = document.getElementById("road-set"), me = document.getElementById("road-me");
  const site = document.getElementById("road-site"), speed = document.getElementById("road-speed"), rating = document.getElementById("road-rating");
  const picked = () => ({ site: site.value, speed: speed.value });
  const scale = () => { document.getElementById("road-scale").innerHTML = scaleHtml(picked()); };
  // The rating someone's games show at the site and speed that are picked, when they have one there.
  const fill = () => { const found = road.pools(app.games()).find((p) => p.site === site.value && p.speed === speed.value); if (found) rating.value = found.rating; };
  scale();
  me.onclick = () => { form.hidden = !form.hidden; me.setAttribute("aria-expanded", String(!form.hidden)); };
  site.onchange = () => {
    const was = speed.value, list = road.speedsOf(site.value);
    speed.innerHTML = list.map(([id, name]) => `<option value="${id}"${id === was ? " selected" : ""}>${name}</option>`).join("");
    fill();
    scale();
  };
  speed.onchange = () => { fill(); scale(); };
  form.onsubmit = (e) => {
    e.preventDefault();
    const value = Math.round(Number(rating.value));
    if (!(value >= 100 && value <= 3500)) { rating.focus(); return; }
    road.save({ ...picked(), rating: value });
    try { sessionStorage.removeItem(STAGE_KEY); } catch (err) { /* nothing kept */ }
    app.track("road-rating");
    draw(true);
  };
  const auto = document.getElementById("road-auto");
  if (auto) auto.onclick = () => {
    road.save(null);
    try { sessionStorage.removeItem(STAGE_KEY); } catch (err) { /* nothing kept */ }
    draw(true);
  };
}

function loadChapters() {
  if (!chapters) chapters = fetch(new URL(`./courses/road.json?v=${V}`, import.meta.url))
    .then((res) => { if (!res.ok) throw new Error(`road: ${res.status}`); return res.json(); })
    .catch(() => { chapters = null; return {}; });
  return chapters;
}

/** The page. `deps` is what app.js lends it: view, setNav, loading, track, newTag, games(), spot(), open.{tactic, ending, opening, puzzles, course, book}. */
export async function showRoad(deps) {
  app = deps;
  const me = (turn += 1), back = left && Date.now() - left.t < 30 * 60 * 1000 ? left.y : 0;
  left = null;
  app.setNav("road");
  app.track("view-road");
  if (!seen) app.loading();
  // Without the list of courses the road still stands: only its books and its every-line forks are missing.
  const [index, books] = await Promise.all([loadIndex().catch(() => []), loadChapters()]);
  if (me !== turn || document.getElementById("app").dataset.view !== "road") return;
  seen = { index: new Map(index.map((c) => [c.id, c])), books };
  draw();
  if (back) window.scrollTo(0, back);
}
