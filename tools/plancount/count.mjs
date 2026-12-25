// Counts the pawn structures of the plans course in real games, for its heat maps and its numbers.
//
//   node tools/plancount/count.mjs <folder with games-*.tsv> [occurrences.jsonl]  ->  tools/plancount/counted.json
//
// The games: Lichess rated games of June 2024 (Hugging Face, Lichess/standard-chess-games, CC0), the first
// 120 files of the month, kept when both players were rated 2000 or more, the clock started at three minutes
// or more, neither was a bot and the game went 20 moves (extract.py beside this file writes the .tsv).
//
// A game has a structure (planshape.js) when its pawns show it for ten half-moves or more somewhere
// between move 8 and move 35. For each structure and each side that owned it:
//   n, score (the owner's, in a hundred games; `white` beside `games` is White's in all of them),
//   openings (the names Lichess gave the games),
//   heat: where each kind of piece stood from move 10 to move 30 while the structure was there,
//         as the owner sees the board (Black's games are turned round), in shares of a thousand,
//   pawn moves: in how many games each was played while the structure stood (or as the move that
//         ended it), and how the side that played it scored,
//   at25: the owner's score by what was left at move 25 when the structure still stood: both queens
//         or not, and how many bishops and knights the side with fewer of them had.
import { readdirSync, readFileSync, writeFileSync, createWriteStream } from "node:fs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { Position } from "../../position.js";
import { keysOf, runs, pawnMoves, FIRST, LAST } from "../../planshape.js";

const HEAT_FROM = 20, HEAT_TO = 60, AT = 50;
const TYPES = " pnbrqk";

function countFile(file, occFile) {
  const out = {}, text = readFileSync(file, "utf8"), occ = occFile ? [] : null;
  let games = 0, white = 0, at = 0;
  const stat = (key) => out[key] || (out[key] = { n: 0, score: 0, elo: 0, openings: {}, heat: { own: {}, their: {} }, samples: 0, moves: { own: {}, their: {} }, length: 0, at25: {} });
  while (at < text.length) {
    const end = text.indexOf("\n", at), line = text.slice(at, end < 0 ? text.length : end);
    at = end < 0 ? text.length : end + 1;
    if (!line) continue;
    const [site, we, be, result, eco, opening, tc, movetext] = line.split("\t"), sans = movetext.split(" ");
    games += 1;
    white += result === "1-0" ? 1 : result === "0-1" ? 0 : 0.5;
    const pos = new Position(), n = Math.min(sans.length, LAST + 12);
    const on = [], boards = [];                    // on[k]: the structures after k half-moves
    let now = [];
    try {
      for (let k = 1; k <= n; k++) {
        const san = sans[k - 1];
        pos.move(san);
        if (san.charCodeAt(0) > 96 || san.includes("x")) now = keysOf(pos.fen());
        on[k] = now;
        if (k >= HEAT_FROM && k <= HEAT_TO && k % 2 === 0) boards[k] = pos.b.slice();
      }
    } catch (err) { continue; }
    // The first long enough run of each structure.
    for (const run of runs(on, n)) {
      const { key, from: k, to: e } = run;
      const [id, owner] = key.split(":"), s = stat(key), mine = owner === "w" ? (result === "1-0" ? 1 : result === "0-1" ? 0 : 0.5) : (result === "0-1" ? 1 : result === "1-0" ? 0 : 0.5);
      s.n += 1; s.score += mine; s.elo += (Number(we) + Number(be)) / 2; s.length += e - k + 1;
      const name = opening.split(":")[0];
      s.openings[name] = (s.openings[name] || 0) + 1;
      for (let p = Math.max(k, HEAT_FROM); p <= Math.min(e, HEAT_TO); p++) {
        const b = boards[p];
        if (!b) continue;
        s.samples += 1;
        for (let i = 0; i < 120; i++) {
          if (i & 0x88) { i += 7; continue; }
          const piece = b[i];
          if (!piece || (piece & 7) === 1) continue;
          const white = !(piece & 8), file = i & 7, rank = 8 - (i >> 4), side = white === (owner === "w") ? "own" : "their";
          const sq = "abcdefgh"[file] + (owner === "w" ? rank : 9 - rank), type = TYPES[piece & 7], h = s.heat[side][type] || (s.heat[side][type] = {});
          h[sq] = (h[sq] || 0) + 1;
        }
      }
      // What was left on the board at move 25, when the structure still stood then.
      if (k <= AT && e >= AT && boards[AT]) {
        const b = boards[AT], left = { own: { q: 0, m: 0, r: 0 }, their: { q: 0, m: 0, r: 0 } };
        for (let i = 0; i < 120; i++) {
          if (i & 0x88) { i += 7; continue; }
          const piece = b[i], t = piece & 7;
          if (!piece || t === 1 || t === 6) continue;
          const side = !(piece & 8) === (owner === "w") ? "own" : "their";
          left[side][t === 5 ? "q" : t === 4 ? "r" : "m"] += 1;
        }
        const queens = left.own.q && left.their.q ? "queens" : "noqueens", minors = `minors${Math.min(left.own.m, left.their.m)}`;
        for (const key2 of [queens, minors]) { const a = s.at25[key2] || (s.at25[key2] = [0, 0]); a[0] += 1; a[1] += mine; }
      }
      // Pawn moves while it stood, and the one that ended it: once a game each.
      const played = pawnMoves(sans, run);
      for (const side of ["own", "their"]) for (const move of played[side]) {
        const m = s.moves[side][move] || (s.moves[side][move] = [0, 0]);
        m[0] += 1; m[1] += side === "own" ? mine : 1 - mine;
      }
      if (occ) occ.push(JSON.stringify({ k: key, g: site, s: k, e, r: result, we: Number(we), be: Number(be), o: opening, m: sans.slice(0, Math.min(sans.length, e + 30)).join(" ") }));
    }
  }
  if (occ) writeFileSync(occFile, occ.join("\n") + "\n");
  return { games, white, out };
}

if (!isMainThread) parentPort.postMessage(countFile(workerData.file, workerData.occ));
else {
  const folder = process.argv[2], files = readdirSync(folder).filter((f) => /^games-.*\.tsv$/.test(f)).sort();
  const parts = await Promise.all(files.map((f, i) => new Promise((done, failed) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { file: `${folder}/${f}`, occ: process.argv[3] ? `${process.argv[3]}.${i}` : null } });
    w.on("message", done); w.on("error", failed);
  })));
  const all = { games: 0, white: 0, shapes: {} };
  const add = (to, from) => { for (const [k, v] of Object.entries(from)) { if (typeof v === "number") to[k] = (to[k] || 0) + v; else if (Array.isArray(v)) { to[k] = to[k] || v.map(() => 0); v.forEach((x, i) => { to[k][i] += x; }); } else add(to[k] || (to[k] = {}), v); } };
  for (const part of parts) { all.games += part.games; all.white += part.white; add(all.shapes, part.out); }
  // Shares instead of counts, and only what a page can use.
  const shapes = {};
  for (const [key, s] of Object.entries(all.shapes)) {
    const heat = {};
    for (const side of ["own", "their"]) {
      heat[side] = {};
      for (const [type, h] of Object.entries(s.heat[side])) {
        const sum = Object.values(h).reduce((a, b) => a + b, 0);
        heat[side][type] = Object.fromEntries(Object.entries(h).map(([sq, c]) => [sq, Math.round((1000 * c) / sum)]).filter(([, v]) => v >= 10).sort((a, b) => b[1] - a[1]));
      }
    }
    const moves = {};
    for (const side of ["own", "their"]) moves[side] = Object.fromEntries(Object.entries(s.moves[side]).filter(([, [c]]) => c >= s.n * 0.03)
      .sort((a, b) => b[1][0] - a[1][0]).map(([m, [c, sc]]) => [m, { n: c, share: Math.round((1000 * c) / s.n) / 10, score: Math.round((1000 * sc) / c) / 10, without: Math.round((1000 * ((side === "own" ? s.score : s.n - s.score) - sc)) / (s.n - c)) / 10 }]));
    shapes[key] = { n: s.n, score: Math.round((1000 * s.score) / s.n) / 10, elo: Math.round(s.elo / s.n), plies: Math.round(s.length / s.n),
      openings: Object.fromEntries(Object.entries(s.openings).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, c]) => [name, Math.round((1000 * c) / s.n) / 10])),
      at25: Object.fromEntries(Object.entries(s.at25).sort().map(([what, [c, sc]]) => [what, { n: c, score: Math.round((1000 * sc) / c) / 10 }])), heat, moves };
  }
  const sorted = Object.fromEntries(Object.entries(shapes).sort((a, b) => b[1].n - a[1].n));
  writeFileSync(new URL("./counted.json", import.meta.url), JSON.stringify({ games: all.games, white: Math.round((1000 * all.white) / all.games) / 10, source: "Lichess rated games, June 2024, both players 2000+, 3 minutes or more", shapes: sorted }, null, 1));
  console.log(all.games, "games");
  for (const [key, s] of Object.entries(sorted)) console.log(key.padEnd(16), String(s.n).padStart(7), `${(100 * s.n / all.games).toFixed(2)}%`.padStart(7), `score ${s.score}`, `len ${s.plies}`, Object.entries(s.openings).slice(0, 3).map(([o, v]) => `${o} ${v}%`).join(", "));
}
