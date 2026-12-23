// Builds courses/masters.json for the Openings page (openpath.js):
//
//   node tools/build_masters.mjs
//
// - tools/masters/games.pgn: the master games shown per opening (the [Opening]
//   tag is the opening's id in openingsdata.js). To add a game, paste its PGN there
//   with that tag and run this again. Game scores are facts; nothing else is
//   taken from the source.
// - tools/masters/heat.json: per opening, on which squares the learner's pieces
//   stood between moves 8 and 30 in master games (counted by tools/masters/mine.py).
//
// Output per opening: { games: [{ w, b, wn, bn, at, ev, res, moves }], n, heat }.
// `w`/`b` are the names as shown on a tile, `wn`/`bn` the full names, `at` the
// place and year, `moves` the moves in UCI. `heat` has one string per piece
// (N B R Q K): 64 digits, a1 b1 ... h8, 0 (never there) to 9 (most often there).
import { readFileSync, writeFileSync } from "node:fs";
import { Chess } from "../chess.js";

const ROOT = new URL("..", import.meta.url).pathname;
const SRC = ROOT + "tools/masters/";
const OUT = ROOT + "courses/masters.json";

// "Curt von Bardeleben" -> "von Bardeleben", "José Raúl Capablanca" -> "Capablanca".
function shortName(name) {
  const parts = name.trim().split(/\s+/);
  let k = parts.length - 1;
  while (k > 1 && /^(von|van|de|der|den|di|da)$/.test(parts[k - 1])) k -= 1;
  return parts.slice(k).join(" ");
}

function readGames(text) {
  const games = [];
  // A game: its tag lines, a blank line, its moves.
  for (const block of text.replace(/\r/g, "").split(/\n\s*\n(?=\[)/)) {
    const tags = {};
    for (const m of block.matchAll(/^\[(\w+) "([^"]*)"\]$/gm)) tags[m[1]] = m[2];
    const body = block.replace(/^\[.*\]$/gm, "").replace(/\{[^}]*\}/g, " ").trim();
    if (!tags.Opening || !body) continue;
    const board = new Chess(), moves = [];
    for (const tok of body.split(/\s+/)) {
      if (/^\d+\.+$/.test(tok) || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(tok)) continue;
      const san = tok.replace(/^\d+\.+/, "");
      let m = null;
      try { m = board.move(san); } catch (err) { m = null; }
      if (!m) throw new Error(`${tags.White} - ${tags.Black} ${tags.Date}: cannot play ${tok} (move ${Math.floor(moves.length / 2) + 1})`);
      moves.push(m.from + m.to + (m.promotion || ""));
    }
    if (!/^(1-0|0-1)$/.test(tags.Result || "")) throw new Error(`${tags.White} - ${tags.Black}: a game here has a winner`);
    games.push({ opening: tags.Opening, w: shortName(tags.White), b: shortName(tags.Black), wn: tags.White, bn: tags.Black,
      at: `${tags.Site} ${String(tags.Date).slice(0, 4)}`, ev: tags.Event || "", res: tags.Result, moves: moves.join(" ") });
  }
  return games;
}

// Counts to digits: the piece's busiest square is 9, a square it hardly ever stood on is 0.
function digits(counts) {
  const max = Math.max(...counts, 1);
  return counts.map((c) => { const v = c / max; return v < 0.04 ? 0 : Math.min(9, Math.ceil(9 * v ** 0.8)); }).join("");
}

const games = readGames(readFileSync(SRC + "games.pgn", "utf8"));
const heat = JSON.parse(readFileSync(SRC + "heat.json", "utf8"));
const out = {};
for (const g of games) {
  const { opening, ...game } = g;
  if (!out[opening]) out[opening] = { games: [], n: 0, heat: null };
  out[opening].games.push(game);
}
for (const [id, h] of Object.entries(heat)) {
  if (!out[id]) continue;
  out[id].n = h.games;
  out[id].heat = Object.fromEntries(["N", "B", "R", "Q", "K"].map((p) => [p, digits(h[p])]));
}
writeFileSync(OUT, "{\n" + Object.entries(out).map(([id, o]) => ` ${JSON.stringify(id)}: ${JSON.stringify(o)}`).join(",\n") + "\n}\n");
console.log(`${games.length} games in ${Object.keys(out).length} openings -> courses/masters.json`);
for (const [id, o] of Object.entries(out)) console.log(`  ${id.padEnd(20)} ${o.games.map((g) => `${g.w}-${g.b} ${g.at.slice(-4)} (${Math.ceil(g.moves.split(" ").length / 2)})`).join(", ")}${o.heat ? "" : "  NO HEAT"}`);
