// Builds endlines.js: for every endgame scenario a model line, the way the
// ending is played with best moves on both sides (Stockfish), for the "See it"
// step of the endgame path. tools/endlines.json holds what is written by hand:
//   force  moves (SAN, both sides, from the first position) the line must start with,
//          where the textbook way differs from the engine's first choice;
//   say    which idea the coach says from which point: { "<moves played>": <idea number, from 1> };
//          the first idea is said until another takes over;
//   own    how many of your moves the line shows (default 14; a draw shows `hold`).
// Every forced move of the learner is checked: it must keep the win or the draw.
// Usage: node tools/build_endlines.mjs [id,id,...]   (needs /usr/games/stockfish)
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { Chess } from "../chess.js";
import { SCENARIOS } from "../endgames.js";
const HERE = new URL(".", import.meta.url).pathname;
const hand = JSON.parse(readFileSync(HERE + "endlines.json", "utf8"));
const OUT = HERE + "../endlines.js";
const MAX_OWN = 14;                       // a line shows at most this many of your moves
const sf = spawn("/usr/games/stockfish");
let buf = "", waiters = [];
sf.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); for (const w of waiters) w(line); } });
const send = (s) => sf.stdin.write(s + "\n");
send("uci"); send("setoption name Threads value 4"); send("setoption name Hash value 256");
function go(fen, cmd) {
  return new Promise((res) => {
    let last = null;
    const w = (line) => {
      if (line.startsWith("info") && line.includes(" pv ")) {
        const sc = /score (cp|mate) (-?\d+)/.exec(line), pv = line.split(" pv ")[1].split(" ");
        last = { cp: sc[1] === "cp" ? Number(sc[2]) : (Number(sc[2]) > 0 ? 10000 - Number(sc[2]) : -10000 - Number(sc[2])), pv };
      }
      if (line.startsWith("bestmove")) { waiters = waiters.filter((x) => x !== w); res(last); }
    };
    waiters.push(w);
    send(`position fen ${fen}`); send(cmd);
  });
}
const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-10000, Math.min(10000, cp)))) - 1);
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const lead = (fen, me) => { let l = 0; for (const ch of fen.split(" ")[0]) { const v = VALUE[ch.toLowerCase()]; if (v === undefined) continue; l += (ch === ch.toUpperCase()) === (me === "w") ? v : -v; } return l; };
async function ev(fen, me, nodes) {
  const b = new Chess(fen);
  if (b.isCheckmate()) return { chances: b.turn() === me ? 0 : 100, best: null };
  if (b.isStalemate() || b.isInsufficientMaterial() || b.isDraw()) return { chances: 50, best: null };
  const r = await go(fen, `go nodes ${nodes}`);
  return { chances: winPct((fen.split(" ")[1] === me ? 1 : -1) * r.cp), best: r.pv[0] };
}
const uciOf = (m) => m.from + m.to + (m.promotion || "");
async function build(sc) {
  const me = sc.fen.split(" ")[1], h = hand[sc.id] || {};
  const b = new Chess(sc.fen), moves = [], sans = [], forced = (h.force || "").split(/\s+/).filter(Boolean);
  let own = 0, end = "";
  const problems = [];
  for (;;) {
    const fen = b.fen(), mine = b.turn() === me;
    let m;
    if (forced.length) {
      const san = forced.shift();
      const before = mine ? await ev(fen, me, 400000) : null;
      try { m = b.move(san); } catch (e) { problems.push(`forced ${san} is not legal`); break; }
      if (mine && !b.isGameOver()) { const now = await ev(b.fen(), me, 400000); if (before.chances - now.chances >= 12) problems.push(`forced ${san} drops ${Math.round(before.chances)} -> ${Math.round(now.chances)}`); }
    } else {
      const e = await ev(fen, me, mine ? 1500000 : 400000);
      if (!e.best) break;
      m = b.move({ from: e.best.slice(0, 2), to: e.best.slice(2, 4), promotion: e.best[4] });
    }
    moves.push(uciOf(m)); sans.push(m.san);
    if (b.isCheckmate()) { end = "mate"; break; }
    if (b.isGameOver()) { end = "draw"; break; }
    if (!mine) continue;
    own += 1;
    const now = await ev(b.fen(), me, 200000);
    const pieces = b.fen().split(" ")[0], theirs = me === "w" ? /[qrbnp]/ : /[QRBNP]/, heavy = me === "w" ? /[QR]/ : /[qr]/;
    if (!forced.length) {
      if (sc.until === "promote" && ((m.promotion && now.chances >= 80) || (now.chances >= 90 && !theirs.test(pieces) && heavy.test(pieces)))) { end = m.promotion ? "queen" : "bare"; break; }
      if (sc.until === "ahead" && ((m.promotion && now.chances >= 80) || (now.chances >= 90 && lead(b.fen(), me) - lead(sc.fen, me) >= 3))) { end = m.promotion ? "queen" : "ahead"; break; }
      if (sc.goal === "draw" && own >= (h.own || sc.hold)) { end = "held"; break; }
      if (own >= (h.own || MAX_OWN)) { end = "more"; break; }
    }
  }
  const say = h.say || null;
  for (const [k, n] of Object.entries(say || {})) if (Number(k) > moves.length || !sc.ideas[n - 1]) problems.push(`say ${k}:${n} does not fit ${moves.length} plies, ${sc.ideas.length} ideas`);
  return { id: sc.id, moves, sans, end, say, problems };
}
const only = process.argv[2] ? process.argv[2].split(",") : null;
let old = {};
if (existsSync(OUT)) { try { old = JSON.parse(/export const ENDLINES = (\{[\s\S]*\});/.exec(readFileSync(OUT, "utf8"))[1]); } catch (e) { old = {}; } }
let bad = 0;
const out = {};
for (const sc of SCENARIOS) {
  if (only && !only.includes(sc.id)) { if (old[sc.id]) out[sc.id] = old[sc.id]; continue; }
  const r = await build(sc);
  if (r.problems.length) bad += 1;
  const me = sc.fen.split(" ")[1];
  console.log(`\n## ${sc.id} (${sc.goal}, you are ${me}) ends: ${r.end}${r.problems.length ? "  PROBLEM: " + r.problems.join("; ") : ""}\n ${r.sans.map((s, k) => `${k}:${s}`).join(" ")}`);
  out[sc.id] = { moves: r.moves.join(" "), end: r.end, ...(r.say ? { say: r.say } : {}) };
}
sf.kill();
writeFileSync(OUT, `// Model lines for the endgame path, one per scenario in endgames.js: best play on\n// both sides, checked with Stockfish. Built by tools/build_endlines.mjs from\n// tools/endlines.json; do not edit by hand.\n//   moves  the line (UCI) from the scenario's first position\n//   end    how it stops: mate, draw, queen (a pawn queened), bare (only a basic mate left),\n//          ahead (material won), held (the draw is clear), more (the rest is the same work)\n//   say    which idea (from 1) the coach says once that many moves are played; else the ideas in turn\nexport const ENDLINES = ${JSON.stringify(out, null, 1)};\n`);
console.log(bad ? `\n${bad} line(s) need a look.` : "\nAll lines built.");
process.exit(bad ? 1 : 0);
