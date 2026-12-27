// The Road to 2000 (e4c5.org/road): one path through everything the site teaches, in the
// order to learn it at your rating.
//
// roaddata.js holds the six stages and their stops; road.js places a player on them by the
// rating of their own site. This file reads how far someone is with each stop from
// what the other pages keep (the learning paths, the endings played out, the lines of a course,
// the sections of a book that were read, the puzzle themes), draws the page and opens a stop's
// own page when it is tapped.
//
// The road is walked a day at a time (Sebastian, 2026-12-24: "The road to 2000 has to be a daily
// thing"): Today has three steps, two stops of the road and the daily routine, which practises
// what the road is at. A step is done once its stop has moved on today; a day with a step done
// counts for the streak. road.js keeps the day, so the home page can show it too.
//
// Markup (style.css, block "the Road to 2000"):
//   .road-side    the title, the rating and the staircase: his painting with the way up its stairs, the six stages beside it
//   .road-main    today's steps, and the stage that is open: its forks (openings to pick from) and its stops in order
//   .road-today   today: the streak, the week, and the three steps as tiles
//   .road-tile    one stop: what kind it is, a board, its name
//   .road-skills  the four skills of the open stage, each as wide as its part of it
//   .road-foes    what your opponents play at the open stage (foes.js), a board per variation: their move in
//                 orange, the course's answer in blue
//
// The road is yours (Sebastian, 2026-12-25: "it has to be tailored ... just make it for me, for the user"): the skill
// you are weakest in (skills.js) comes round sooner in every stage, a fork begins with the opening you play, and from
// 1200 on one of today's steps answers what your opponents play most and score best with.

import { Position } from "./position.js?v=2026123131m";
import { PIECES, british, miniArrow, stillBoard } from "./pieces.js?v=2026123131m";
import { OPENINGS } from "./openingsdata.js?v=2026123131m";
import { THEMES } from "./tacticsdata.js?v=2026123131m";
import { ENDGAME_TYPES, SCENARIOS, endgameProgress } from "./endgames.js?v=2026123131m";
import { BOOKS } from "./authors.js?v=2026123131m";
import { cardUrl } from "./coaches.js?v=2026123131m";
import { known, loadBook, loadIndex, status } from "./courses.js?v=2026123131m";
import { progress, started } from "./learnpath.js?v=2026123131m";
import { STAGES, TRACKS, OPENINGS_FROM, REST, PUZZLE_PICS, mixed } from "./roaddata.js?v=2026123131m";
import { foes, yourTree, coursesOf } from "./foes.js?v=2026123131m";
import * as road from "./road.js?v=2026123131m";
import { siteBox, siteName, yourRating } from "./sites.js?v=2026123131m";
import { siteSwitch } from "./first.js?v=2026123131m";
import { doneToday } from "./routine.js?v=2026123131m";

const V = "2026123131m";
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const IDEA = "#4a8fd6", THEIR = "#e8913a", MINE = "#2e9e5b", GOLD = "#d9a441", WRONG = "#c94f4f", SPOT = "#e0b93a";
const KIND = { tactic: "Tactic", endings: "Endgame", book: "Book", course: "Book", puzzles: "Puzzles", openings: "Opening", lines: "Opening", plan: "Plan", foe: "Opening" };
// Two steps of one day are of two kinds: a book and a course are one kind, and so are the two sorts of fork.
const FAMILY = { tactic: "tactic", endings: "endings", book: "book", course: "book", puzzles: "puzzles", openings: "opening", lines: "opening", plan: "plan", foe: "opening" };
const PORTION = 5;          // puzzles of a theme that make a day's step
const FLAME = `<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.6 3.2-1.2 5.1-2.8 6.9C7.6 10.7 6 12.5 6 15.2 6 18.9 8.7 22 12 22s6-3.1 6-6.8c0-2.4-1.1-4.3-2.4-5.6.1 1.5-.4 2.7-1.4 3.4.2-3.9-1-8.5-2.2-11z"/></svg>`;
const STAGE_KEY = "chess-coach.road.stage";     // the stage that is open, for this visit
// The way up the stairs of the painting (art/road-stairs.webp, the road's own copy of the picture that
// came with the home page's card), from the open book to the king, in percent
// from its left and top. A point with a third number is the place of that stage: the floor by the desk, the first
// stairs, the steps by the knight, the long flight, the chess table, the last flight. Each is level with its rung
// of the ladder beside the painting, whose seven rows are the king's (the goal) and the six stages.
const WAY = [[64, 86.5], [56, 91], [48, 93, 0], [32, 94], [21, 89], [20, 83], [22, 79, 1], [28, 76], [42, 73], [55, 71], [50, 68.5], [44, 66, 2], [37, 60], [28, 56],
  [38, 52], [48, 49, 3], [60, 45.5], [70, 42], [60, 39.8, 4], [40, 38], [22, 34], [15, 29], [28, 25.5], [42, 23, 5], [50, 20.5]];
const ART = [697, 1472];      // the painting's size: the way is drawn in its pixels

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
let app = null, turn = 0;
let left = null;            // where the page stood when a stop was opened: Back finds it there again
let files = null;           // what the page reads besides the list of courses, asked for once
let seen = null;            // what the page was drawn from: { index, books, plans, usual, book }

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
const puzzlePic = (id) => once(`p:${id}`, () => { const [fen, move, side = "w"] = PUZZLE_PICS[id]; return pic(fen, side, ends(move), [[move, IDEA]]); });
// A pawn structure: its position, with the first of the plan's moves on it ("w:f3e5" an idea of White's, "xw:d4d5" one that is only possible).
const planPic = (p) => once(`s:${p.id}`, () => pic(p.fen, p.me, [], (p.draw || []).map((d) => d.split(":")).filter(([, uci]) => uci && uci.length === 4).slice(0, 2).map(([kind, uci]) => [uci, kind.slice(-1) === p.me ? IDEA : THEIR, kind[0] === "x"])));
// What an opponent plays: the position after it, their move and the course's answer.
const foePic = (f) => once(`f:${f.id}:${f.reply}`, () => pic(f.fen, f.side, ends(f.move), [[f.move, THEIR], ...(f.reply ? [[f.reply, IDEA]] : [])]));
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
  return { id: `tactic:${theme.id}`, meter: [["path", "tactics", [theme.id]]], from: theme.from, name: theme.name, sub: theme.course ? "Full course" : "", pic: tacticPic(theme),
    part: over ? 1 : Math.min(0.75, done.length / 4), done: over, theme: theme.set, go: go(() => app.open.tactic(theme.id)) };
}
function planStop(stop) {
  const p = seen.plans.find((x) => x.id === stop.id);
  if (!p) return null;
  const done = steps("plans", p.id);
  return { id: `plan:${p.id}`, meter: [["path", "plans", [p.id]]], name: p.name, sub: p.from, pic: planPic(p), part: p.steps.length ? Math.min(1, done.length / p.steps.length) : 0,
    done: done.includes("test") || (p.steps.length > 0 && p.steps.every((x) => done.includes(x))), go: go(() => app.open.plan(p.id)) };
}
function endingsStop(stop) {
  const played = endgameProgress();
  const units = stop.ids.map((id) => SCENARIOS.find((s) => s.id === id)).filter(Boolean).map((sc) => {
    const over = Boolean(played[sc.id] && played[sc.id].done);
    return { sc, over, part: over ? 1 : steps("endgames", sc.id).includes("idea") ? 0.5 : 0 };
  });
  if (!units.length) return null;
  const at = units.find((u) => !u.over) || units[0], over = units.filter((u) => u.over).length, n = units.length;
  return { id: `endings:${units[0].sc.id}`, meter: [["ends", units.map((u) => u.sc.id)]], name: stop.name || at.sc.name, sub: n === 1 ? (at.sc.goal === "win" ? "Win" : "Draw") : over ? `${over} of ${n}` : `${n} endings`, pic: endingPic(at.sc),
    part: units.reduce((sum, u) => sum + u.part, 0) / n, done: over === n, go: go(() => app.open.ending(at.sc.id)) };
}
function puzzlesStop(stop, sets) {
  if (!PUZZLE_PICS[stop.id]) return null;
  const solved = Math.min(stop.goal, (sets[stop.id] || [0])[0] || 0);
  return { id: `puzzles:${stop.id}`, meter: [["puzzles", stop.id]], need: Math.max(1, Math.min(PORTION, stop.goal - solved)), unit: "puzzles",
    name: stop.name, sub: solved ? `${solved} of ${stop.goal}` : `${stop.goal} puzzles`, pic: puzzlePic(stop.id), part: solved / stop.goal, done: solved >= stop.goal,
    theme: stop.id, go: go(() => app.open.puzzles(stop.id)) };
}
function courseStop(stop, index) {
  const course = index.get(stop.id);
  if (!course) return null;
  const s = status(course), book = BOOKS[course.teacher];
  return { id: `course:${course.id}`, meter: [["lines", course.lines.map((l) => l.id)], ...(course.group === "book" ? [["read", course.id, 0, 9999]] : [])],
    name: shortTitle(course.title), sub: book ? book.author : "", pic: coverPic(course), face: book && book.face, part: s.total ? s.learned / s.total : 0,
    done: s.total > 0 && s.learned === s.total, go: go(() => app.open.course(course.id)) };
}
// The chapters of a book with their lines and their sections (from `at` up to `to`), or null when
// courses/road.json does not fit the book (any more).
function chaptersOf(id, index, books) {
  const course = index.get(id), list = books[id];
  if (!course || !list || list.reduce((sum, c) => sum + c.n, 0) !== course.lines.length) return null;
  let from = 0;
  return list.map((c, i) => { const lines = course.lines.slice(from, from + c.n); from += c.n; return { ...c, lines, to: c.to || (list[i + 1] ? list[i + 1].at : c.at + 1), upTo: list[i + 1] ? list[i + 1].at : Infinity }; });
}
function bookStop(stop, index, books) {
  const course = index.get(stop.book), all = chaptersOf(stop.book, index, books);
  if (!course || !all) return null;
  // A chapter is done when its sections were read to their end, or when every line of it is learned.
  const read = road.sectionsRead(stop.book);
  const units = stop.parts.map((title) => all.find((c) => c.title === title)).filter(Boolean).map((c) => {
    const s = status({ lines: c.lines }), sections = c.to - c.at, seen = read.filter((n) => n >= c.at && n < c.to).length;
    const over = seen >= sections || (s.total > 0 && s.learned === s.total);
    return { c, over, part: over ? 1 : Math.max(seen / sections, s.total ? s.learned / s.total : 0) };
  });
  if (!units.length) return null;
  const at = units.find((u) => !u.over) || units[0], book = BOOKS[course.teacher];
  return { id: `book:${stop.book}:${units[0].c.at}`, meter: [["lines", units.flatMap((u) => u.c.lines.map((l) => l.id))], ...units.map((u) => ["read", stop.book, u.c.at, u.c.to])],
    name: stop.name || at.c.title, sub: shortTitle(course.title), pic: chapterPic(stop.book, at.c), face: book && book.face,
    part: units.reduce((sum, u) => sum + u.part, 0) / units.length, done: units.every((u) => u.over), go: go(() => app.open.book(stop.book, at.c.at, at.c.upTo)) };
}
// A fork: openings to choose from. `lines` asks for every line of one of their courses.
function forkStop(stop, index, mine) {
  if (stop.first && mine.first && mine.first !== stop.first) return null;
  // An opening you play that the fork does not name joins it.
  const kind = (o) => o.side + (o.side === "b" ? o.line[0].slice(0, 2) : ""), named = OPENINGS.find((o) => o.id === stop.ids[0]);
  const own = stop.first || !named ? null : OPENINGS.filter((o) => kind(o) === kind(named) && (mine.plays.get(o.id) || 0) >= 3).sort((a, b) => mine.plays.get(b.id) - mine.plays.get(a.id))[0];
  const options = [...new Set([...stop.ids, ...(own ? [own.id] : [])])].map((id) => OPENINGS.find((o) => o.id === id)).filter(Boolean).map((o) => {
    const begun = steps("openings", o.id).length, course = index.get(o.course), s = stop.kind === "lines" && course ? status(course) : null;
    if (stop.kind === "lines" && !course) return null;
    const part = s ? (s.total ? s.learned / s.total : 0) : Math.min(1, begun / 3);
    return { id: o.id, course: o.course, lines: s ? course.lines.map((l) => l.id) : [], name: o.name, pic: openingPic(o), part, done: part >= 1, begun, games: mine.plays.get(o.id) || 0,
      sub: s && s.learned ? `${s.learned} of ${s.total}` : s ? `${s.total} lines` : "", go: go(() => app.open.opening(o.id, stop.kind === "lines" ? "lines" : undefined)) };
  }).filter(Boolean);
  if (!options.length) return null;
  // The opening someone plays in their games, or began here, comes first.
  const most = Math.max(...options.map((o) => o.games));
  for (const o of options) {
    o.mine = most >= 2 && o.games === most;
    if (o.mine && !o.part) { o.sub = "You play this"; o.yours = true; }
  }
  const order = (o) => (o.mine ? 0 : o.begun || o.part ? 1 : 2);
  options.sort((a, b) => order(a) - order(b));
  const best = options.find((o) => o.done) || options[0];
  return { id: `fork:${stop.kind}:${stop.ids[0]}`, meter: [["path", "openings", options.map((o) => o.id)], ["lines", options.flatMap((o) => o.lines)]], course: best.course,
    fork: true, name: stop.name, options, part: Math.max(...options.map((o) => o.part)), done: options.some((o) => o.done), pic: best.pic, go: best.go, sub: best.name };
}

// What no stop names gets a place too (REST in roaddata.js).
function withRest(index, books, weakest) {
  const stages = STAGES.map((stage) => ({ adds: stage.adds, tracks: Object.fromEntries(TRACKS.map((t) => [t.id, (stage.tracks[t.id] || []).slice()])) }));
  const inIt = (stage) => TRACKS.flatMap((t) => stage.tracks[t.id]), all = stages.flatMap(inIt);
  const trackOf = (stop) => (stop.kind === "tactic" ? "tactics" : stop.kind === "openings" ? "openings" : stop.kind === "endings" || (stop.book || stop.id) === "book-endgame" ? "endgames" : "strategy");
  const named = (kind, id) => all.some((s) => s.kind === kind && (s.id === id || (s.ids || []).includes(id)));
  const put = (at, stop) => stages[Math.min(stages.length - 1, Math.max(0, at))].tracks[trackOf(stop)].push(stop);
  for (const t of THEMES) if (!named("tactic", t.id)) put(REST.tactic, { kind: "tactic", id: t.id });
  for (const p of seen.plans) if (!named("plan", p.id)) put(REST.plan, { kind: "plan", id: p.id });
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
    stages.forEach((stage, i) => { if (inIt(stage).some((s) => s.kind === "book" && s.book === course.id)) { if (first < 0) first = i; last = i; } });
    // Its chapters are not known (courses/road.json is older than the book): the whole book, where it began.
    if (!list) { put(first, { kind: "course", id: course.id }); continue; }
    // A chapter that came later follows the book's last stop.
    for (const c of list) if (!mine.some((s) => s.parts.includes(c.title))) put(last, { kind: "book", name: c.title.split(":")[0], book: course.id, parts: [c.title] });
  }
  return stages.map((stage) => ({ adds: stage.adds, stops: mixed(stage.tracks, weakest) }));
}

// ------------------------------------------------------------ what your opponents play
const LINES = 2;            // lines of a variation learned in one go
let met = { sig: "", trees: null, courses: null, at: new Map() };
/** What you meet at a stage, as tiles: { w: [stop, ...], b: [...] }. Kept per stage until your games change. */
function foesAt(stage) {
  const games = app.games(), place = road.standing(games), sig = `${games.length}:${games.length ? games[games.length - 1].key || games[games.length - 1].id : ""}:${place ? place.stage : 0}`;
  if (stage < OPENINGS_FROM || !games.length || !seen.usual) return { w: [], b: [] };
  if (met.sig !== sig) met = { sig, trees: yourTree(games, { sans: (pgn) => firstMoves(pgn).trim().split(" ").filter(Boolean), edges: road.EDGES, yours: place ? place.stage : 0 }), courses: met.courses, at: new Map() };
  if (!met.courses) met.courses = coursesOf(seen.index, seen.book);
  if (!met.at.has(stage)) met.at.set(stage, foes(met.trees, seen.usual, met.courses, stage));
  const all = met.at.get(stage), out = {};
  for (const side of ["w", "b"]) out[side] = all[side].map((f, k) => {
    const fresh = f.lines.filter((id) => !known(id)), learned = f.lines.length - fresh.length;
    return { id: `foe:${f.id}`, kind: "foe", key: `foe-${stage}-${side}-${k}`, foe: f, meter: [["lines", f.lines]], name: british(f.name) || f.label, sub: `${f.label} · ${Math.round(100 * f.share)}%`,
      pic: foePic(f), part: f.lines.length ? learned / f.lines.length : 0, done: f.lines.length > 0 && !fresh.length,
      // The next lines that answer it; learned already, the likeliest ones again; without a course, the position against the bot.
      go: go(() => (f.course ? app.open.lines(f.course, (fresh.length ? fresh : f.lines).slice(0, LINES)) : app.open.spar(f.side, f.moves, british(f.name)))) };
  });
  return out;
}
const byWorth = (a, b) => b.foe.share * (2 - Math.min(50, b.foe.score) / 50) - a.foe.share * (2 - Math.min(50, a.foe.score) / 50);

/** The road as it stands for this player: [{ adds, stops: [...], forks, seq, skills, done, total }], and what comes next. */
function build() {
  const { index, books } = seen, games = app.games(), mine = habits(games);
  let sets = {};
  try { sets = (JSON.parse(localStorage.getItem("chess-coach.lichess-puzzles")) || {}).sets || {}; } catch (err) { sets = {}; }
  const low = app.weakest(), weakest = (TRACKS.find((t) => t.parts.includes(low)) || {}).id || "";
  const stages = withRest(index, books, weakest).map((stage, i) => {
    const stops = stage.stops.map((stop, k) => {
      const made = stop.kind === "tactic" ? tacticStop(stop) : stop.kind === "plan" ? planStop(stop) : stop.kind === "endings" ? endingsStop(stop) : stop.kind === "puzzles" ? puzzlesStop(stop, sets)
        : stop.kind === "course" ? courseStop(stop, index) : stop.kind === "book" ? bookStop(stop, index, books) : forkStop(stop, index, mine);
      return made && { ...made, kind: stop.kind, track: stop.track, key: `${i}-${k}`, stage: i };
    }).filter(Boolean);
    const skills = TRACKS.map((t) => { const own = stops.filter((s) => s.track === t.id); return { ...t, of: own.length, done: own.filter((s) => s.done).length, weak: t.id === weakest }; }).filter((t) => t.of);
    return { adds: stage.adds, at: i, skills, stops, forks: stops.filter((s) => s.fork), seq: stops.filter((s) => !s.fork), done: stops.filter((s) => s.done).length, total: stops.length };
  });
  const place = road.standing(games), at = place ? place.stage : 0;
  // Next: the first stop that is not done, from your stage on; before that a gap that your games show.
  const ahead = [...stages.slice(at), ...stages.slice(0, at)].flatMap((s) => s.stops).filter((s) => !s.done);
  // A weak spot names a puzzle theme, or "endgame" or "opening": then the first ending or fork that is open.
  const fits = (s, theme) => (theme === "endgame" ? s.kind === "endings" : theme === "opening" ? s.fork : s.theme === theme);
  const weak = app.spot(), gap = weak && weak.theme && stages.slice(0, at + 1).flatMap((s) => s.stops).find((s) => !s.done && fits(s, weak.theme));
  // In every stage the first stop that is open is marked: there it goes on.
  for (const stage of stages) { const first = stage.stops.find((s) => !s.done); if (first) first.next = true; }
  // What the daily routine practises (routine.js): the openings of your road so far, and the tactics up to your stage.
  const reached = stages.slice(0, at + 1).flatMap((s) => s.stops);
  const train = { courses: [...new Set(reached.filter((s) => s.fork).map((s) => s.course))], chapters: reached.filter((s) => s.kind === "tactic").flatMap((s) => s.from) };
  // The variations your opponents play most at your stage; the routine's new opening line answers one of them.
  const now = at >= OPENINGS_FROM ? foesAt(at) : { w: [], b: [] }, met = [...now.w, ...now.b].filter((f) => f.foe.course).sort(byWorth), foe = met.find((f) => !f.done) || null;
  train.lines = met.flatMap((f) => f.foe.lines.filter((id) => !known(id)).slice(0, 2).map((id) => ({ course: f.foe.course, id, games: f.foe.games, score: f.foe.score }))).slice(0, 8);
  return { stages, met, foe, place, next: gap || ahead[0] || null, gap: Boolean(gap), ahead, train };
}

// ------------------------------------------------------------ the page
// The numbers on the signs are those of the player's site; without one they are Chess.com's.
const siteOf = (m) => (m.place ? m.place.site : "");
const rangeOf = (signs, i) => (i ? `${signs[i - 1]} to ${signs[i]}` : `under ${signs[0]}`);
const upper = (text) => text[0].toUpperCase() + text.slice(1);
const bar = (part, done) => `<span class="road-bar"><i style="width:${done ? 100 : Math.round(part * 100)}%"></i></span>`;
const face = (src) => (src ? `<img class="road-face" src="${esc(src)}?v=${V}" alt="" loading="lazy" width="96" height="96">` : "");

// A stop: over its board the place in the stage's order and what kind it is, so that nothing covers a piece.
function tile(stop, no) {
  return `<button class="road-tile ${stop.kind}${stop.done ? " done" : ""}${stop.next ? " next" : ""}" data-road-go="${stop.key}">
      <span class="road-tag"><i class="road-no">${stop.done ? "✓" : no}</i><span class="road-kind">${KIND[stop.kind]}</span>${face(stop.face)}</span>
      <span class="road-pic">${stop.pic}</span>
      ${bar(stop.part, stop.done)}<b>${esc(stop.name)}</b>${stop.sub ? `<small>${esc(stop.sub)}</small>` : ""}
    </button>`;
}
// A fork: its openings side by side with "or" between them, the one you play first.
function fork(stop) {
  const n = stop.options.length, [name, more] = stop.name.split(": ");
  return `<div class="road-fork${n > 3 || stop.name.length > n * 11 ? " wide" : ""}${stop.done ? " done" : ""}${stop.next ? " next" : ""}" style="--n:${n}">
      <h4>${esc(name)}${more ? ` <small>${esc(more)}</small>` : ""}</h4>
      <div class="road-opts">${stop.options.map((o, k) => `<button class="road-tile ${stop.kind}${o.done ? " done" : ""}${o.mine ? " mine" : ""}" data-road-go="${stop.key}" data-road-pick="${k}">
        <span class="road-pic">${o.pic}${k < n - 1 ? '<i class="road-or">or</i>' : ""}</span>
        ${bar(o.part, o.done)}<b>${o.done ? '<i class="road-tick">✓</i> ' : ""}${esc(o.name)}</b>${o.sub ? `<small${o.yours ? ' class="yours"' : ""}>${esc(o.sub)}</small>` : ""}
      </button>`).join("")}</div>
    </div>`;
}
// The skills of a stage side by side, each as wide as its part of the stage, with how far you are.
const skillsHtml = (stage) => `<ul class="road-skills">${stage.skills.map((t) => `<li class="${t.id}${t.weak ? " weak" : ""}" style="flex-grow:${t.of}"${t.weak ? ' title="Your weakest part"' : ""}><b>${t.name}</b><span class="road-bar"><i style="width:${Math.round((100 * t.done) / t.of)}%"></i></span></li>`).join("")}</ul>`;
// What your opponents play at this stage: a board per variation, your colour above.
function foeTile(stop) {
  const f = stop.foe;
  return `<button class="road-tile foe${stop.done ? " done" : ""}" data-road-go="${stop.key}">
      <span class="road-pic">${stop.pic}</span>
      ${bar(stop.part, stop.done)}<b>${stop.done ? '<i class="road-tick">✓</i> ' : ""}${esc(stop.name)}</b><small>${esc(stop.sub)}</small>${f.games >= 3 ? `<small${f.score < 45 ? ' class="gain"' : ""}>You score ${f.score}%</small>` : ""}
    </button>`;
}
function foesHtml(at) {
  if (at < OPENINGS_FROM) return "";
  if (!app.games().length) return `<section class="road-foes"><h4>Your opponents' openings</h4><button class="btn secondary" data-road-load>Load your games</button></section>`;
  const met = foesAt(at), row = (side, name) => (met[side].length ? `<div><h4>${PIECES[side === "w" ? "P" : "p"]}${name}</h4><div class="road-opts">${met[side].map(foeTile).join("")}</div></div>` : "");
  const rows = row("w", "You are White") + row("b", "You are Black");
  return rows ? `<section class="road-foes"><h3>Your opponents${app.newTag("road-foes")}</h3>${rows}</section>` : "";
}
function stageHtml(m, at, signs) {
  const stage = m.stages[at], turn = (to, text) => (m.stages[to] ? `<button class="road-turn-to" data-road-stage="${to}">${text(rangeOf(signs, to))}</button>` : "<span></span>");
  return `<header class="road-stage-head"><h3>${upper(rangeOf(signs, at))}</h3><span class="road-count">${stage.done}/${stage.total}</span></header>
    ${skillsHtml(stage)}
    ${stage.forks.length ? `<div class="road-forks">${stage.forks.map(fork).join("")}</div>` : ""}
    ${foesHtml(at)}
    <div class="road-tiles road-seq">${stage.seq.map((stop, k) => tile(stop, k + 1)).join("")}</div>
    <nav class="road-turn" aria-label="Stages of the road">${turn(at - 1, (name) => `<span aria-hidden="true">&#8249;</span> ${name}`)}${turn(at + 1, (name) => `${name} <span aria-hidden="true">&#8250;</span>`)}</nav>`;
}

// ------------------------------------------------------------ today
// Today's steps: what comes next on the road (your biggest gain first), beside it the variation your opponents
// play most (from 1200 on, once your games are here) or else the next stop of another skill, and the daily
// routine. They are picked once a day and stay; a step whose stop left the road makes room for a new pick.
function day(m) {
  const all = new Map([...m.stages.flatMap((s) => s.stops), ...m.met].map((s) => [s.id, s]));
  const plan = road.dayPlan(), kept = plan ? plan.steps.filter((s) => all.has(s.id)) : [];
  if (!plan || kept.length < plan.steps.length) {
    const other = (a, b) => FAMILY[a.kind] !== FAMILY[b.kind] && a.track !== b.track;
    const first = m.foe && m.next && FAMILY[m.next.kind] === "opening" ? m.ahead.find((s) => FAMILY[s.kind] !== "opening") || m.next : m.next;
    const second = m.foe || (first && (m.ahead.find((s) => s !== first && other(s, first)) || m.ahead.find((s) => s !== first)));
    const fresh = [first, second].filter((s) => s && !kept.some((k) => k.id === s.id)).map((s) => ({ id: s.id, meter: s.meter, need: s.need || 1 }));
    road.keepDay([...kept, ...fresh].slice(0, 2), m.train);
  } else if (JSON.stringify(plan.train) !== JSON.stringify(m.train)) road.keepTraining(m.train);
  const now = road.today(doneToday());
  return { ...now, steps: now.steps.map((s) => ({ ...s, stop: all.get(s.id) })) };
}
// A step of today: the tile of its stop, with a tick once today's part of it is done.
function dayTile(m, step, no, next) {
  const stop = step.stop, gain = m.gap && stop === m.next && !step.got;
  const name = stop.fork ? stop.sub : stop.name;
  const sub = step.need > 1 && step.got && !step.done ? `${step.got} of ${step.need}` : gain ? "Your biggest gain" : stop.fork ? stop.name.split(": ")[0] : step.need > 1 && !step.done ? `${step.need} ${stop.unit}` : stop.sub;
  return `<button class="road-tile ${stop.kind}${step.done ? " done" : ""}${next ? " next" : ""}" data-road-go="${stop.key}">
      <span class="road-tag"><i class="road-no">${step.done ? "✓" : no}</i><span class="road-kind">${KIND[stop.kind]}</span>${face(stop.face)}</span>
      <span class="road-pic">${stop.pic}</span>
      ${bar(stop.part, stop.done)}<b>${esc(name)}</b>${sub ? `<small${gain ? ' class="gain"' : ""}>${esc(sub)}</small>` : ""}
    </button>`;
}
// The streak (the same one as on the Courses page), this week's days, and the day's steps; the first that is open is marked.
function todayHtml(m, d) {
  const s = d.streak, open = d.steps.findIndex((step) => !step.done), no = d.steps.length + 1;
  return `<section class="road-today card${s.today ? " lit" : ""}">
      <header class="road-today-head"><h3>Today${app.newTag("road-daily")}</h3><span class="road-flame" title="Days in a row">${FLAME}<b>${s.count}</b></span>
        <ol class="streak-week">${s.week.map((w) => `<li class="${w.done ? "done" : ""}${w.today ? " today" : ""}${w.future ? " future" : ""}"><i></i><span>${w.letter}</span></li>`).join("")}</ol></header>
      <div class="road-tiles road-day">${d.steps.map((step, k) => dayTile(m, step, k + 1, k === open)).join("")}
        <button class="road-tile routine${d.routine ? " done" : ""}${open < 0 && !d.routine ? " next" : ""}" data-road-routine>
          <span class="road-tag"><i class="road-no">${d.routine ? "✓" : no}</i><span class="road-kind">Play</span></span>
          <span class="road-pic road-coach"><img src="${cardUrl()}" alt="" width="328" height="322"></span>
          ${bar(0, d.routine)}<b>Daily routine</b>
        </button></div>
    </section>`;
}

// A smooth line through the points of the way from `from` to `to`, in the painting's pixels.
function wayPath(from, to) {
  const p = WAY.map(([x, y]) => [(x * ART[0]) / 100, (y * ART[1]) / 100]), n = (v) => Math.round(v * 10) / 10;
  let d = `M${n(p[from][0])} ${n(p[from][1])}`;
  for (let i = from; i < to; i += 1) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return d;
}
// The staircase: his painting with the way up its stairs, and beside it the goal and the six stages, the last on top.
function mapHtml(m, open, signs) {
  const last = WAY.length - 1, top = Boolean(m.place) && m.place.top;
  const now = m.place ? m.place.stage : -1, here = top ? last : WAY.findIndex((point) => point[2] === now);
  const spots = WAY.map((point, k) => ({ k, x: point[0], y: point[1], stage: point[2] })).filter((spot) => spot.stage !== undefined);
  const goal = signs[signs.length - 1];
  return `<div class="road-map card">
      <div class="road-art"><img src="art/road-stairs.webp?v=${V}" alt="" width="${ART[0]}" height="${ART[1]}">
        <svg class="road-way" viewBox="0 0 ${ART[0]} ${ART[1]}" preserveAspectRatio="none" aria-hidden="true"><path d="${wayPath(Math.max(0, here), last)}"/>${here > 0 ? `<path class="behind" d="${wayPath(0, here)}"/>` : ""}</svg>
        ${spots.map((spot) => `<button class="road-spot${!top && spot.stage === now ? " now" : spot.k < here ? " done" : ""}${spot.stage === open ? " on" : ""}" data-road-stage="${spot.stage}" style="left:${spot.x}%;top:${spot.y}%" aria-label="${esc(rangeOf(signs, spot.stage))}">${!top && spot.stage === now ? PIECES.P : ""}</button>`).join("")}
        ${top ? `<i class="road-spot now" style="left:${WAY[last][0]}%;top:${WAY[last][1]}%">${PIECES.Q}</i>` : ""}
      </div>
      <ol class="road-ladder">
        <li class="road-goal${top ? " now" : ""}"><span class="road-goal-piece">${PIECES.K}</span><b>${goal}</b>${goal === 2000 ? "" : "<small>2000 on Chess.com</small>"}</li>
        ${m.stages.slice().reverse().map((stage) => `<li><button class="road-rung${!top && stage.at === now ? " now" : stage.at < now || top ? " done" : ""}${stage.at === open ? " on" : ""}" data-road-stage="${stage.at}" aria-pressed="${stage.at === open}">
        <span class="road-rung-name"><b>${upper(rangeOf(signs, stage.at))}</b><small>${stage.at ? "+ " : ""}${esc(stage.adds)}</small></span>
        <span class="road-count">${stage.total && stage.done === stage.total ? "✓" : `${stage.done}/${stage.total}`}</span>
      </button></li>`).join("")}</ol>
    </div>`;
}
// "Lichess blitz · 1520": the site and the speed the rating is from. A rating typed by hand has no speed, one from elsewhere no site.
function meHtml(m) {
  const p = m.place, from = p && siteName(p.site) ? `${siteName(p.site)} ${p.speed}`.trim() : "";
  return `<button class="road-me${p ? "" : " bare"}" id="road-me" aria-expanded="false" aria-controls="road-set">${p ? `<span class="road-me-piece">${PIECES.P}</span>${from ? `${esc(from)} · ` : ""}<b>${p.rating}</b>` : "Your rating"}<span class="caret">▾</span></button>`;
}
// Site and rating, for someone without games or with another rating in mind; under it the six signs as both sites count them.
function setHtml(m) {
  const p = m.place || { site: "chesscom", rating: "" };
  return `<form class="road-set card" id="road-set" hidden>
      <div class="road-set-row">
        ${siteSwitch("road-site", p.site === "lichess" ? "lichess" : "chesscom")}
        <input id="road-rating" type="number" inputmode="numeric" min="100" max="3500" step="1" placeholder="Rating" aria-label="Your rating" value="${p.rating}">
        <button class="btn" type="submit">Save</button>
      </div>
      <div class="road-scale" id="road-scale"></div>
      <div class="road-set-foot">${m.place && m.place.from === "you" && yourRating(app.games()) ? '<button class="btn quiet" type="button" id="road-auto">Use my games</button>' : "<span></span>"}
        <a href="https://chessgoals.com/rating-comparison/" target="_blank" rel="noopener">How the two sites compare</a></div>
    </form>`;
}
const scaleHtml = (mine) => `<table>${["chesscom", "lichess"].map((site) => `<tr${site === mine ? ' class="mine"' : ""}><th>${siteName(site)}</th>${road.signs(site).map((n) => `<td>${n}</td>`).join("")}</tr>`).join("")}</table>`;

function draw(keep = false) {
  const m = build(), signs = road.signs(siteOf(m)), today = day(m);
  let open = Number.NaN;
  try { open = Number.parseInt(sessionStorage.getItem(STAGE_KEY), 10); } catch (err) { /* the stage of your rating */ }
  if (!(open >= 0 && open < m.stages.length)) open = m.place ? m.place.stage : 0;
  const y = window.scrollY;
  app.view.innerHTML = `<div class="road">
      <div class="road-side">
        <header class="road-head"><h2>Road to 2000${app.newTag("road-2000")}</h2>${meHtml(m)}</header>
        ${setHtml(m)}
        ${mapHtml(m, open, signs)}
      </div>
      <div class="road-main">
        ${todayHtml(m, today)}
        <section class="road-stage" id="road-stage">${stageHtml(m, open, signs)}</section>
      </div>
    </div>`;
  if (keep) window.scrollTo(0, y);
  const page = app.view.firstElementChild, stops = new Map(m.stages.flatMap((s) => s.stops).map((s) => [s.key, s]));
  // An opponent's variation: its key names its stage, its colour and its place there.
  const foeOf = (key) => { const [, at, side, k] = key.split("-"); return foesAt(Number(at))[side][Number(k)]; };
  // Another stage: only its rung, its place on the painting and the stops change, so the painting stays as it is.
  const turnTo = (at) => {
    try { sessionStorage.setItem(STAGE_KEY, String(at)); } catch (err) { /* this page only */ }
    for (const b of page.querySelectorAll(".road-map [data-road-stage]")) {
      const on = Number(b.dataset.roadStage) === at;
      b.classList.toggle("on", on);
      if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", String(on));
    }
    const stage = document.getElementById("road-stage");
    stage.innerHTML = stageHtml(m, at, signs);
    // On a phone the stage is under the staircase: bring its head into view.
    const box = stage.getBoundingClientRect();
    if (box.top > window.innerHeight * 0.6 || box.top < 0) window.scrollTo({ top: window.scrollY + box.top - 12, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  page.onclick = (e) => {
    const to = e.target.closest("[data-road-stage]"), b = e.target.closest("[data-road-go]");
    if (to) { app.track("road-stage"); turnTo(Number(to.dataset.roadStage)); return; }
    if (e.target.closest("[data-road-routine]")) { app.track("road-routine"); left = { y: window.scrollY, t: Date.now() }; window.scrollTo(0, 0); app.open.routine(); return; }
    if (e.target.closest("[data-road-load]")) { app.track("road-load"); window.scrollTo(0, 0); app.open.load(); return; }
    const stop = b && (b.dataset.roadGo.startsWith("foe-") ? foeOf(b.dataset.roadGo) : stops.get(b.dataset.roadGo)), picked = stop && stop.fork && b.dataset.roadPick ? stop.options[Number(b.dataset.roadPick)] : stop;
    if (!picked) return;
    app.track(`road-${stop.kind}`);
    picked.go();
  };
  wireSet(m);
}

function wireSet(m) {
  const form = document.getElementById("road-set"), me = document.getElementById("road-me");
  const site = siteBox("road-site"), rating = document.getElementById("road-rating");
  const scale = () => { document.getElementById("road-scale").innerHTML = scaleHtml(site.value); };
  scale();
  me.onclick = () => { form.hidden = !form.hidden; me.setAttribute("aria-expanded", String(!form.hidden)); };
  site.onchange = () => {
    // The rating of someone's games, when they are from the site that is picked.
    const now = yourRating(app.games());
    if (now && now.site === site.value) rating.value = now.rating;
    scale();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const value = Math.round(Number(rating.value));
    if (!(value >= 100 && value <= 3500)) { rating.focus(); return; }
    road.save({ site: site.value, rating: value });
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

// The books' chapters, the pawn structures, what players of each rating open with, and the courses' lines. Without
// one of them the road still stands: only its stops are missing.
function loadFiles() {
  const get = (file, none) => fetch(new URL(`./courses/${file}?v=${V}`, import.meta.url)).then((res) => { if (!res.ok) throw new Error(`${file}: ${res.status}`); return res.json(); }).catch(() => { files = null; return none; });
  if (!files) files = Promise.all([get("road.json", {}), get("plans/index.json", { list: [] }), get("replies.json", null), loadBook().catch(() => { files = null; return {}; })])
    .then(([books, plans, replies, book]) => ({ books, plans: plans.list, usual: replies && replies.tree, book }));
  return files;
}

/**
 * The page. `deps` is what app.js lends it: view, setNav, loading, track, newTag, games(), spot(), weakest(),
 * open.{tactic, plan, ending, opening, lines, spar, puzzles, course, book, routine, load}. `fresh`: from its top, not from where a stop was opened.
 */
/** What the daily routine practises on this road, worked out without its page (the home page asks once a day). */
export async function findTraining(deps) {
  app = deps;
  const [index, more] = await Promise.all([loadIndex(), loadFiles()]);
  seen = { index: new Map(index.map((c) => [c.id, c])), ...more };
  road.keepTraining(build().train);
}

export async function showRoad(deps, fresh = false) {
  app = deps;
  const me = (turn += 1), back = !fresh && left && Date.now() - left.t < 30 * 60 * 1000 ? left.y : 0;
  left = null;
  app.setNav("road");
  app.track("view-road");
  if (!seen) app.loading();
  // Without the list of courses the road still stands: only its books and its every-line forks are missing.
  const [index, more] = await Promise.all([loadIndex().catch(() => []), loadFiles()]);
  if (me !== turn || document.getElementById("app").dataset.view !== "road") return;
  seen = { index: new Map(index.map((c) => [c.id, c])), ...more };
  draw();
  if (back) window.scrollTo(0, back);
}
