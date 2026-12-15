// Builds courses/openings.json for the Analysis board (board.js):
//
//   node tools/build_board.mjs
//
// - every position of the Lichess chess-openings list (CC0, downloaded into
//   tools/courses/eco/ like build_courses.mjs does): its ECO code and name, and
//   how many named lines pass through it (a stand-in for how popular a move is);
// - every move of the opening courses with the coach's note on it, and the plan
//   at the end of each line, so the board can say what the course says.
// Positions are keyed by keyOf() in board.js: a short hash of the pieces, the
// side to move and the castling rights. Keep the two copies of hash() equal.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { Chess } from "../chess.js";

const ROOT = new URL("..", import.meta.url).pathname;
const ECO = ROOT + "tools/courses/eco/";
const OUT = ROOT + "courses/openings.json";

function hash(text) {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0;
    b ^= b >>> 13;
  }
  return a.toString(36) + "." + (b >>> 8).toString(36);
}
const keyOf = (fen) => hash(fen.split(" ").slice(0, 3).join(" "));

// ---- opening names
mkdirSync(ECO, { recursive: true });
const places = new Map();          // key -> {w, eco, name, plies}
for (const f of ["a", "b", "c", "d", "e"]) {
  if (!existsSync(`${ECO}${f}.tsv`)) {
    const res = await fetch(`https://raw.githubusercontent.com/lichess-org/chess-openings/master/${f}.tsv`);
    if (!res.ok) throw new Error(`${f}.tsv: ${res.status}`);
    writeFileSync(`${ECO}${f}.tsv`, await res.text());
  }
  for (const row of readFileSync(`${ECO}${f}.tsv`, "utf8").split("\n").slice(1)) {
    const [eco, name, pgn] = row.split("\t");
    if (!pgn) continue;
    const b = new Chess();
    try { b.loadPgn(pgn); } catch (e) { continue; }
    const history = b.history();
    const walk = new Chess();
    const seen = new Set();
    const bump = () => {
      const k = keyOf(walk.fen());
      if (seen.has(k)) return k;
      seen.add(k);
      const p = places.get(k) || { w: 0 };
      p.w += 1;
      places.set(k, p);
      return k;
    };
    bump();
    for (const san of history) { walk.move(san); bump(); }
    const p = places.get(keyOf(walk.fen()));
    // One position, several names (transpositions): the shortest way there wins.
    if (!p.name || history.length < p.plies) Object.assign(p, { eco, name: name.trim(), plies: history.length });
  }
}

// ---- the opening courses
const index = JSON.parse(readFileSync(ROOT + "courses/index.json", "utf8"));
const courses = [];
const moves = {};                  // key -> [[uci, note, course], ...]
const plans = {};                  // key -> [plan, course]
for (const entry of index) {
  if (entry.group === "tactics") continue;
  const course = JSON.parse(readFileSync(`${ROOT}courses/${entry.id}.json`, "utf8"));
  let ci = -1;
  for (const chapter of course.chapters) {
    for (const line of chapter.lines) {
      if (line.fen) continue;                 // endgames and set positions
      if (ci < 0) { ci = courses.length; courses.push([entry.id, entry.title]); }
      const b = new Chess();
      for (const m of line.moves) {
        const k = keyOf(b.fen());
        const list = moves[k] || (moves[k] = []);
        const had = list.find((x) => x[0] === m.uci);
        if (!had) list.push([m.uci, m.note || "", ci]);
        else if (!had[1] && m.note) { had[1] = m.note; had[2] = ci; }
        b.move(m.san);
      }
      const plan = line.plan && (line.plan.text || line.plan);
      if (typeof plan === "string" && plan) {
        const k = keyOf(b.fen());
        if (!plans[k]) plans[k] = [plan, ci];
      }
    }
  }
}

const p = {};
for (const [k, v] of places) p[k] = v.name ? [v.w, v.eco, v.name] : v.w;
writeFileSync(OUT, JSON.stringify({ courses, p, m: moves, plan: plans }));
const named = [...places.values()].filter((v) => v.name).length;
console.log(`${places.size} positions (${named} named), ${Object.keys(moves).length} course positions, ` +
  `${Object.keys(plans).length} plans -> ${OUT} (${Math.round(readFileSync(OUT).length / 1024)} KB)`);
