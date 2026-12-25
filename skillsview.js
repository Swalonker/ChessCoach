// What to improve (e4c5.org/improve): a page for each part of your game (skills.js), opened from the
// ratings on the home page. Sebastian, 2026-12-25: "if you click it, then it'll take you to a page where
// it shows all the pieces that you have to improve on. With the most important one first."
//
// A part is cut into pieces: your openings, the kinds of slips, the kinds of plans, the kinds of endings. Each shows a
// position of yours with the move you played in red, how much of the part's lost points it holds, and the
// ways to study it: a course, puzzles, a book, a lesson, an ending to play out. The way that works for you
// stands first (skills.js methods: "if your endgame still isn't working" after puzzles but it is after
// courses, "then recommend the endgame courses over the puzzles").

import { CATEGORIES, categoryOf } from "./weakspots.js?v=20261228h";
import { drillIds, openingOf } from "./strategy.js?v=20261228h";
import { example, openingCourse } from "./recommend.js?v=20261228h";
import { OPENINGS } from "./openingsdata.js?v=20261228h";
import { THEMES } from "./tacticsdata.js?v=20261228h";
import { SCENARIOS } from "./endgames.js?v=20261228h";
import { kindOf } from "./endpath.js?v=20261228h";
import { loadIndex } from "./courses.js?v=20261228h";
import { shapesOf } from "./planshape.js?v=20261228h";
import { planOf } from "./planskinds.js?v=20261228h";
import { miniArrow, stillBoard } from "./pieces.js?v=20261228h";
import { ratingTiles } from "./skilltiles.js?v=20261228h";
import { METHODS, PARTS, methods, newestGames, partOf, partOfMistake, ranked, skills } from "./skills.js?v=20261228h";

const V = "20261228h";
const WRONG = "#c94f4f";
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const times = (n) => (n === 1 ? "1 mistake" : `${n} mistakes`);

// ------------------------------------------------------------ the pieces of a part
// Which tactic of the Middlegame page and which courses teach a kind of slip (weakspots.js).
const SLIPS = {
  hanging: { theme: "hanging", courses: ["tactics-hanging", "tactics-double"], book: ["book-capablanca", 0] },
  free: { theme: "hanging", courses: ["tactics-hanging", "tactics-double"], book: ["book-capablanca", 0] },
  takeback: { theme: "between", courses: ["tactics-hanging", "tactics-double"], book: ["book-capablanca", 0] },
  fork: { theme: "fork", courses: ["tactics-double"], book: ["book-lasker-manual"] },
  pin: { theme: "pin", courses: ["tactics-double"], book: ["book-nimzowitsch", "The pin"] },
  tactic: { theme: "discovered", courses: ["tactics-lure", "tactics-surprise"], book: ["book-nimzowitsch", "Discovered check"] },
  missedMate: { theme: "mates", courses: ["tactics-mates", "tactics-king"], book: ["book-lasker", "The seventh lecture: the attack at a quick pace"] },
  allowedMate: { theme: "backrank", courses: ["tactics-king", "tactics-mates"], book: ["book-lasker", "The ninth lecture: the defence"] },
};
// The plans a quiet slip was about (planskinds.js). `theme` = a lesson of the Middlegame page made for it.
const PLANS = {
  file: { name: "Open files", book: ["book-nimzowitsch", "The open file"] },
  seventh: { name: "A rook on the seventh", book: ["book-nimzowitsch", "The seventh and eighth ranks"] },
  outpost: { name: "Strong squares", book: ["book-plan", "The pawn left behind"] },
  centre: { name: "Pieces in the centre", book: ["book-nimzowitsch", "The centre and development"] },
  wake: { name: "Wake up a sleeping piece", book: ["book-plan", "A piece shut out"] },
  rook: { name: "Rooks into the game", book: ["book-plan", "The empty file"] },
  queen: { name: "A better place for the queen", book: ["book-plan", "When the pawns say nothing"] },
  improve: { name: "One piece to a better square", book: ["book-nimzowitsch", "Manoeuvring"] },
  attack: { name: "Attack the king", theme: "kingside", courses: ["tactics-king"], book: ["book-plan", "Kings on opposite sides"] },
  king: { name: "Keep your king safe", theme: "exposed-king", book: ["book-lasker", "The ninth lecture: the defence"] },
  trade: { name: "Trade the right pieces", book: ["book-nimzowitsch", "Exchanging"] },
  break: { name: "Pawn breaks", book: ["book-plan", "The locked chain"] },
  tension: { name: "When pawns should take", book: ["book-nimzowitsch", "The pawn chain"] },
  drive: { name: "Push their pieces back", book: ["book-nimzowitsch", "The centre and development"] },
  space: { name: "Take space", book: ["book-plan", "Read the pawns"] },
  small: { name: "Small pawn moves", book: ["book-plan", "When the pawns say nothing"] },
  weak: { name: "Weak pawns", book: ["book-nimzowitsch", "Overprotection and weak pawns"] },
  passed: { name: "Passed pawns", theme: "advanced-pawn", book: ["book-nimzowitsch", "The passed pawn"] },
  stop: { name: "Stop their plan", book: ["book-nimzowitsch", "Prophylaxis and the centre"] },
};
const endingOf = (fen) => kindOf(fen) || (/q/i.test(fen.split(" ")[0]) ? "more-queens" : /r/i.test(fen.split(" ")[0]) ? "more-rooks" : "more-minor");
// The kinds of endings (endpath.js kindOf); what has more pieces than those goes by its biggest one.
const ENDS = {
  mates: { name: "Checkmates", puzzles: "endgame", courses: ["endgame-essentials"], chapter: "The lone king" },
  pawns: { name: "Pawn endings", puzzles: "pawnEndgame", courses: ["endgame-pawns", "endgame-essentials"], chapter: "King and one pawn" },
  rooks: { name: "Rook endings", puzzles: "rookEndgame", courses: ["endgame-rooks"], chapter: "Rook and pawn" },
  bishops: { name: "Bishop endings", puzzles: "bishopEndgame", courses: ["endgame-pieces", "endgame-five-pawns"], chapter: "Bishops and knights" },
  knights: { name: "Knight endings", puzzles: "knightEndgame", courses: ["endgame-pieces", "endgame-five-pawns"], chapter: "Bishops and knights" },
  "bishop-knight": { name: "Bishop against knight", puzzles: "endgame", courses: ["endgame-five-pawns", "endgame-pieces"], chapter: "Bishops and knights" },
  "rook-minor": { name: "Rook against bishop or knight", puzzles: "endgame", courses: ["endgame-pieces"], chapter: "Rook against bishop or knight" },
  queens: { name: "Queen endings", puzzles: "queenEndgame", courses: ["endgame-pieces"], chapter: "Queens" },
  "more-queens": { name: "Queens with other pieces", puzzles: "queenEndgame", courses: ["endgame-pieces"], chapter: "Queen and pawn" },
  "more-rooks": { name: "Rooks with other pieces", puzzles: "rookEndgame", courses: ["endgame-rooks"], play: "rook-trade", chapter: "Rooks and many pawns" },
  "more-minor": { name: "Two pieces or more each", puzzles: "endgame", courses: ["endgame-five-pawns", "endgame-pieces"], play: "five-two", chapter: "Knights and bishops, deeper" },
};

/**
 * The pieces of a part, the one that costs you most first:
 * [{ id, name, count, lost, share, pic, ids, side, ways: { method: { label, open } } }]. `open` names what app.js opens.
 */
function piecesOf(part, games, index, books, shapes = []) {
  const groups = new Map();
  for (const game of newestGames(games)) for (const m of game.mistakes) {
    if (m.lichess || partOfMistake(m, game.colour) !== part) continue;
    const me = game.colour === "White" ? "w" : "b";
    const id = part === "openings" ? `${openingOf(game).family.name}|${game.colour}` : part === "plans" ? planOf(m).id : part === "endgames" ? endingOf(m.fen) : categoryOf(m, me);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push({ m, me });
  }
  const course = new Map(index.map((c) => [c.id, c]));
  const toCourse = (ids) => { const c = ids.map((id) => course.get(id)).find(Boolean); return c ? { label: c.title, open: ["course", c.id] } : null; };
  const toBook = ([id, title]) => {
    const book = course.get(id), chapters = books[id] || [], at = typeof title === "number" ? title : (chapters.find((c) => c.title === title) || { at: 0 }).at;
    const chapter = chapters.find((c) => c.at === at);
    return book ? { label: chapter && title !== undefined ? `${book.title}: ${chapter.title}` : book.title, open: ["book", id, at] } : null;
  };
  const toTheme = (id) => { const t = THEMES.find((x) => x.id === id); return t ? { label: t.name, open: ["tactic", t.id] } : null; };
  const total = [...groups.values()].flat().reduce((sum, { m }) => sum + m.drop, 0);
  return [...groups].map(([id, own]) => {
    const mistakes = own.map((x) => x.m), side = new Map(own.map((x) => [x.m, x.me])), lost = mistakes.reduce((sum, m) => sum + m.drop, 0);
    const piece = { id, count: mistakes.length, lost, share: Math.round((100 * lost) / total), pic: example(mistakes, (m) => side.get(m)), ids: drillIds(mistakes, 10), ways: {} };
    const ways = piece.ways, own5 = Math.min(10, piece.ids.length), mine = (theme) => ({ label: `${own5} from your games`, open: ["drill", piece.ids, theme] });
    if (part === "openings") {
      const [family, colour] = id.split("|"), c = openingCourse(family, colour), path = c && OPENINGS.find((o) => o.course === c.id);
      Object.assign(piece, { name: family, side: colour });
      ways.course = c && toCourse([c.id]);
      ways.path = path && { label: `${path.name}: ideas and master games`, open: ["opening", path.id] };
      ways.puzzles = mine();
      ways.book = toBook(["book-lasker", 0]);
    } else if (part === "endgames") {
      const e = ENDS[id], play = SCENARIOS.find((sc) => (e.play ? sc.id === e.play : sc.type.id === id));
      piece.name = e.name;
      ways.course = toCourse(e.courses);
      ways.play = play && { label: play.name, open: ["ending", play.id] };
      ways.puzzles = piece.ids.length > 2 ? mine() : { label: `${{ pawnEndgame: "Pawn endings", rookEndgame: "Rook endings", bishopEndgame: "Bishop endings", knightEndgame: "Knight endings", queenEndgame: "Queen endings" }[e.puzzles] || "Endgames"} from Lichess`, open: ["puzzles", e.puzzles] };
      ways.book = toBook(["book-endgame", e.chapter]);
    } else if (part === "plans") {
      const q = PLANS[id], shape = shapes.map((s) => ({ s, n: mistakes.filter((m) => shapesOf(m.fen).some((x) => x.id === s.id)).length })).sort((a, b) => b.n - a.n)[0];
      piece.name = q.name;
      piece.lit = piece.pic && planOf(mistakes.find((m) => m.id === piece.pic.id)).squares;
      ways.course = toCourse(q.courses || []);
      // A lesson on the plan itself, else on the pawns these positions had most; without either, the Plans page comes last.
      ways.path = (q.theme && toTheme(q.theme)) || (shape && shape.n ? { label: shape.s.name, open: ["plans", `plan-${shape.s.id}`] } : { label: "Pawn structures and their plans", open: ["plans"], wide: true });
      ways.puzzles = mine();
      ways.book = toBook(q.book);
    } else {
      const s = SLIPS[id];
      piece.name = CATEGORIES[id].name;
      ways.course = toCourse(s.courses);
      ways.path = toTheme(s.theme);
      ways.puzzles = mine(id);
      ways.book = toBook(s.book);
    }
    for (const k of Object.keys(ways)) if (!ways[k]) delete ways[k];
    return piece;
  }).sort((a, b) => b.lost - a.lost);
}

let chapters = null;
const bookChapters = () => (chapters = chapters || fetch(new URL(`./courses/road.json?v=${V}`, import.meta.url)).then((res) => (res.ok ? res.json() : {})).catch(() => { chapters = null; return {}; }));
let structures = null;
/** The pawn structures that have a course (courses/plans/index.json), or none when they do not load. */
const planShapes = () => (structures = structures || fetch(new URL(`./courses/plans/index.json?v=${V}`, import.meta.url)).then((res) => (res.ok ? res.json() : { list: [] })).then((d) => d.list).catch(() => { structures = null; return []; }));
/** The order in which a part's kinds of study are offered before your results say anything: how the part is learnt, then practice, then reading. */
const ORDER = { openings: ["course", "path", "puzzles", "book"], loose: ["puzzles", "path", "course", "book"], tactics: ["course", "path", "puzzles", "book"],
  plans: ["course", "path", "book", "puzzles"], endgames: ["course", "play", "puzzles", "book"] };
const orderFor = (part, piece, results) => {
  const wide = (k) => piece.ways[k].wide, kinds = ORDER[part].filter((k) => piece.ways[k]), order = ranked(kinds, results);
  return [...order.filter((k) => !wide(k)), ...order.filter(wide)];
};

const DO = { course: (x) => `study ${x} (course)`, path: (x) => `study ${x} (lesson)`, book: (x) => `read ${x}`, play: (x) => `play out ${x}`,
  puzzles: (x) => `practise puzzles: ${x}` };
/**
 * What the home page shows of all this: skills() with, per part, `tip` (what to study to get better at it) and
 * `courses` (ids for the picks under it).
 */
export async function forHome(games) {
  const now = skills(games);
  if (!now) return null;
  const [index, books, shapes] = await Promise.all([loadIndex(), bookChapters(), planShapes()]);
  for (const p of now.parts) {
    const pieces = piecesOf(p.key, games, index, books, shapes), results = methods(p.key, games), top = pieces[0];
    const way = top && orderFor(p.key, top, results)[0];
    p.tip = !p.rating ? "Not enough moves yet" : !top ? "Nothing lost here lately" : `To improve your ${p.key === "loose" ? "eye for loose pieces" : p.name.toLowerCase()}, ${DO[way](top.ways[way].label)}.\nMost lost on: ${top.name}${top.side ? ` as ${top.side}` : ""}`;
    p.courses = [...new Set(pieces.flatMap((x) => orderFor(p.key, x, results).map((k) => x.ways[k].open)).filter(([what]) => what === "course" || what === "book").map(([, id]) => id))];
  }
  return now;
}

const LOW = 600, HIGH = 2200;

// ------------------------------------------------------------ the page
function resultRows(part, results, now) {
  const rows = ranked(Object.keys(results), results);
  if (!rows.length) return "";
  const scale = (r) => Math.max(4, Math.min(100, (100 * (r - LOW)) / (HIGH - LOW)));
  return `<div class="card imp-works"><h3 class="section">What works for you</h3>
    ${rows.map((k) => {
      const r = results[k], sign = r.verdict === "works" ? `<em class="up">▲ ${r.gain}</em>` : r.verdict === "flat" ? `<em class="flat">no gain</em>` : "";
      return `<div class="imp-work ${r.verdict}"><b>${METHODS[k].name}</b><span class="count">${r.done} done</span>
        ${r.rating ? `<div class="bar"><i style="width:${scale(r.rating)}%"></i></div><strong>${r.rating}</strong>${sign}`
          : `<div class="bar"><i style="width:0"></i></div><small class="muted">${Math.min(r.games, 8)} of 8 games since</small>`}</div>`;
    }).join("")}</div>`;
}

/** The page. `key` = a part, or null for the one that needs you most. */
export async function showImprove(deps, key = null) {
  const games = deps.games(), now = games.length ? skills(games) : null, part = partOf(key) || (now && partOf(now.weakest)) || PARTS[0];
  deps.setNav("improve", { sub: key ? part.key : null, name: key ? part.name : "What to improve" });
  deps.track("view-improve");
  if (!now) {
    deps.view.innerHTML = deps.noGames("Load your games to see your rating in each part.");
    deps.wireNoGames();
    return;
  }
  const nav = deps.nav();
  deps.loading();
  const [index, books, shapes] = await Promise.all([loadIndex(), bookChapters(), planShapes()]);
  if (deps.nav() !== nav) return;
  const pieces = piecesOf(part.key, games, index, books, shapes), results = methods(part.key, games);
  const board = (p) => (p.pic ? `<span class="imp-board">${stillBoard(p.pic.fen, p.pic.side, p.lit)}<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(p.pic.uci, WRONG, p.pic.side === "b")}</svg></span>` : "");
  deps.view.innerHTML = `<div class="card wide imp-top">${ratingTiles(now, part.key)}</div>
    <section class="imp wide" data-part="${part.key}">
      <div class="imp-list">${pieces.length ? pieces.map((p, i) => {
        const [best, ...more] = orderFor(part.key, p, results), works = (results[best] || {}).verdict === "works";
        return `<article class="card imp-piece${i ? "" : " first"}">${board(p)}
          <div class="imp-what"><h2><i class="imp-no">${i + 1}</i>${esc(p.name)}${p.side ? ` <small>as ${p.side}</small>` : ""}</h2>
            <div class="bar"><i style="width:${Math.max(2, p.share)}%"></i></div>
            <span class="count">${p.share || "&lt;1"}% of your lost points here · ${times(p.count)}</span></div>
          <div class="imp-ways"><button class="btn imp-way" data-way="${i}:${best}"><small>${METHODS[best].one}${works ? " · works for you" : ""}</small>${esc(p.ways[best].label)}</button>
            <div class="imp-more">${more.map((k) => `<button class="imp-chip" data-way="${i}:${k}"><small>${METHODS[k].one}</small>${esc(p.ways[k].label)}</button>`).join("")}</div>
          </div></article>`;
      }).join("") : `<div class="card"><h2>No mistakes here in your last ${now.games} games</h2></div>`}</div>
      ${resultRows(part.key, results, now)}
    </section>`;
  for (const b of deps.view.querySelectorAll("[data-skill]")) b.onclick = () => { if (b.dataset.skill !== part.key) deps.part(b.dataset.skill); };
  for (const b of deps.view.querySelectorAll("[data-way]")) b.onclick = () => {
    const [i, k] = b.dataset.way.split(":"), p = pieces[Number(i)], [what, ...rest] = p.ways[k].open;
    deps.track(`improve-${k}`);
    window.scrollTo(0, 0);
    deps.open[what](p.name, ...rest);
  };
}
