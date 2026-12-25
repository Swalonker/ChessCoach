// Builds the plans course (Learn > Middlegame > Plans): tools/plans/<structure>.mjs becomes
//   courses/plans/<structure>.json   its lessons, which tacticread.js shows page by page, and
//   courses/plans/index.json         what the Plans page lists: every structure with its picture,
//                                    its plan, the positions to play out and its numbers.
//
//   node tools/build_plans.mjs                    all of them, with every check but the engine
//   node tools/build_plans.mjs iqp --engine 16    one of them, and Stockfish looks at its moves
//
// The fields of a chapter and of a page, and what is checked: tools/lessons.mjs. How a course is
// written: tools/plans/README.md. A course file has an `about` beside its chapters:
//   name, from (the openings it comes from, for its tile), say (one line under the pick board),
//   shape and owner: its key in planshape.js ("iqp", "w": whose pawns give it its name),
//   me (the side you see it from), setup (the moves to the position that stands for it),
//   draw, lane (the plan on that position, written as on a page),
//   play: [{ me, name, setup }]   positions to play out against the bot,
//   plan: [{ side: "own" | "their", move, name }]   the pawn moves "Your games" looks for, written
//         as tools/plancount/counted.json writes them (from the owner's side of the board).
// A page may have, beside the fields of lessons.mjs:
//   where: "iqp:w own n"     a heat map out of the counted games: where that side's knights stood
//                            (n b r q k), from move 10 to move 30 while the structure was on the board
//   is / isnt: "iqp:w"       the structure that must (not) be on the board, as planshape.js sees it
//   check: ["open c", "half w e", "hole d5 w", "alone d4", "passed d5"]   facts about the pawns that
//                            the words rely on: an open file, a file that is open for White only, a square
//                            that no pawn of the other side can ever attack (for White to use), a pawn
//                            without neighbours, a pawn that no pawn can stop
//   more: { bare: true or "g1 g8" (the pieces fade, but for those squares), control: "pawns" (which
//           squares each side's pawns attack) or "c5 e5" (only those of them) }   drawn by planspath.js
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { buildAll } from "./lessons.mjs";
import { Chess } from "../chess.js";
import { SHAPES, keysOf, pawnsOf, pawnCover } from "../planshape.js";

const ROOT = new URL("..", import.meta.url).pathname;
const counted = JSON.parse(readFileSync(`${ROOT}tools/plancount/counted.json`, "utf8"));
const isSquare = (sq) => /^[a-h][1-8]$/.test(sq || "");
const file = (ch) => "abcdefgh".indexOf(ch);

// ---- facts about the pawns
const has = (files, f) => f >= 0 && f < 8 && files[f];
function claim(text, fen) {
  const [what, a, b] = text.split(" "), p = pawnsOf(fen);
  if (what === "open") return !p.w[file(a)] && !p.b[file(a)];
  if (what === "half") return !p[a][file(b)] && Boolean(p[a === "w" ? "b" : "w"][file(b)]);
  if (what === "alone" || what === "passed") {
    const f = file(a[0]), r = Number(a[1]), side = p.w[f] & (1 << r) ? "w" : p.b[f] & (1 << r) ? "b" : null;
    if (!side) return false;
    if (what === "alone") return !has(p[side], f - 1) && !has(p[side], f + 1);
    const other = p[side === "w" ? "b" : "w"];
    for (const g of [f - 1, f, f + 1]) for (let x = 1; x <= 8; x++) if (has(other, g) && (other[g] & (1 << x)) && (side === "w" ? x > r : x < r)) return false;
    return true;
  }
  if (what === "hole") {                               // no pawn of the other side can ever attack it
    const f = file(a[0]), r = Number(a[1]), other = p[b === "w" ? "b" : "w"];
    for (const g of [f - 1, f + 1]) for (let x = 1; x <= 8; x++) if (has(other, g) && (other[g] & (1 << x)) && (b === "w" ? x > r : x < r)) return false;
    return true;
  }
  return null;
}

// ---- a heat map out of the counted games
function heatOf(where, fail) {
  const [key, side, type] = where.split(" "), s = counted.shapes[key], owner = key.split(":")[1];
  const h = s && s.heat[side] && s.heat[side][type];
  if (!h) { fail(`where ${where}: nothing counted`); return null; }
  const out = {};
  for (const [sq, v] of Object.entries(h).slice(0, 9)) if (v >= 20) out[owner === "b" ? sq[0] + (9 - Number(sq[1])) : sq] = Math.round(v) / 10;
  return out;
}

function extra(page, p, { fen, fail }) {
  const on = keysOf(fen);
  if (p.is && !on.includes(p.is)) fail(`${p.is} is not on the board (${on.join(" ") || "nothing"})`);
  if (p.isnt && on.includes(p.isnt)) fail(`${p.isnt} is on the board`);
  for (const c of p.check || []) { const ok = claim(c, fen); if (ok === null) fail(`check ${c}: not a fact I know`); else if (!ok) fail(`check ${c}: not true in ${fen}`); }
  if (p.where) {
    const key = p.where.split(" ")[0];
    if (!on.includes(key) && p.is !== false) fail(`where ${p.where}: ${key} is not on the board`);
    page.heat = heatOf(p.where, fail) || undefined;
  }
  const more = p.more || {};
  for (const k of Object.keys(more)) if (!["bare", "control"].includes(k)) fail(`more.${k}: planspath.js does not draw that`);
  if (typeof more.bare === "string" && !more.bare.split(" ").every(isSquare)) fail(`more.bare ${more.bare}: not squares`);
  if (more.control && more.control !== "pawns") {
    const hit = pawnCover(fen);
    for (const sq of String(more.control).split(" ")) if (!hit[sq]) fail(`more.control ${sq}: no pawn attacks it`);
  }
  if (more.bare && p.ask && (p.ask.play || p.ask.after)) fail("more.bare: pieces that fade cannot be moved on the same page");
}

// ---- the index
function position(setup, what) {
  const b = new Chess(), ucis = [];
  for (const san of setup.split(" ").filter(Boolean)) {
    let m = null;
    try { m = b.move(san); } catch (err) { m = null; }
    if (!m || m.san !== san) throw new Error(`${what}: ${san} is ${m ? `written ${m.san}` : "not legal"}`);
    ucis.push(m.from + m.to + (m.promotion || ""));
  }
  return { fen: b.fen(), ucis };
}
const round = (n) => Math.round(n * 10) / 10;

mkdirSync(`${ROOT}courses/plans`, { recursive: true });
const index = [], names = readdirSync(`${ROOT}tools/plans`).filter((n) => n.endsWith(".mjs")).map((n) => n.slice(0, -4));
const modules = {};
for (const name of names) modules[name] = (await import(`./plans/${name}.mjs`)).default;
for (const course of Object.values(modules).sort((a, b) => a.about.order - b.about.order)) {
  const a = course.about, key = `${a.shape}:${a.owner}`, s = counted.shapes[key];
  if (!SHAPES[a.shape] || !s) throw new Error(`${course.id}: no counted structure ${key}`);
  const at = position(a.setup, course.id);
  if (!keysOf(at.fen).includes(key)) throw new Error(`${course.id}: ${key} is not on the board after its setup`);
  const other = counted.shapes[`${a.shape}:${a.owner === "w" ? "b" : "w"}`];
  index.push({ id: course.id, name: a.name, from: a.from, say: a.say, shape: a.shape, owner: a.owner, me: a.me, fen: at.fen, draw: a.draw || [], lane: a.lane || "",
    games: s.n + (other ? other.n : 0), score: s.score,
    steps: [...new Set(course.chapters.map((c) => c.step))],
    play: (a.play || []).map((x) => ({ me: x.me, name: x.name, moves: position(x.setup, `${course.id} play`).ucis })),
    // A pawn move of the plan: how often it was played and how its side scored with and without it,
    // over both colours of the structure.
    plan: (a.plan || []).map((x) => {
      const both = [s, other].filter(Boolean).map((t) => ({ t, m: t.moves[x.side][x.move] })).filter((y) => y.m);
      if (!both.length) throw new Error(`${course.id}: ${x.side} ${x.move} was not counted`);
      const n = both.reduce((sum, y) => sum + y.m.n, 0), all = both.reduce((sum, y) => sum + y.t.n, 0);
      return { side: x.side, move: x.move, name: x.name, share: round((100 * n) / all), score: round(both.reduce((sum, y) => sum + y.m.n * y.m.score, 0) / n),
        without: round(both.reduce((sum, y) => sum + (y.t.n - y.m.n) * y.m.without, 0) / (all - n)) };
    }) });
  for (const x of index[index.length - 1].play) if (!x.moves.length) throw new Error(`${course.id}: a position to play without moves`);
}
writeFileSync(`${ROOT}courses/plans/index.json`, JSON.stringify({ games: counted.games, source: counted.source, list: index }));
console.log(`index: ${index.length} structures, counted in ${counted.games.toLocaleString("en-US")} games`);

await buildAll({ from: "tools/plans", to: "courses/plans", extra });
