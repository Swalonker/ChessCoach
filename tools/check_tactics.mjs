// Checks tacticsdata.js: every move of every demo and classic is legal, the
// notes sit on your own moves, and Stockfish agrees with each move you are
// asked to find (it is the best move, or within 80 centipawns of it, and a
// mate stays a mate).   node tools/check_tactics.mjs [depth]
import { spawn } from "node:child_process";
import { Chess } from "../chess.js";
import { THEMES, CLASSICS } from "../tacticsdata.js";

const DEPTH = Number(process.argv[2]) || 18;
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function engine() {
  const sf = spawn("/usr/games/stockfish");
  let buf = "", waiting = null;
  sf.stdout.on("data", (d) => { buf += d; if (waiting && waiting.test.test(buf)) { const w = waiting; waiting = null; const out = buf; buf = ""; w.done(out); } });
  const send = (cmd, until) => new Promise((done) => { waiting = until ? { test: until, done } : null; sf.stdin.write(cmd + "\n"); if (!until) done(""); });
  return {
    async init() { await send("uci", /uciok/); await send("setoption name Threads value 4"); await send("setoption name Hash value 256"); await send("isready", /readyok/); },
    // The best move and the runner-up: [{ cp, move }].
    async two(fen) {
      buf = "";
      await send("setoption name MultiPV value 2");
      await send(`position fen ${fen}`);
      const out = await send(`go depth ${DEPTH}`, /bestmove \S+/);
      await send("setoption name MultiPV value 1");
      const got = {};
      for (const l of out.split("\n")) {
        const m = l.match(/multipv (\d) score (cp|mate) (-?\d+).* pv (\S+)/);
        if (m) got[m[1]] = { cp: m[2] === "cp" ? Number(m[3]) : (Number(m[3]) > 0 ? 10000 : -10000) - Number(m[3]), move: m[4] };
      }
      return [got[1], got[2]].filter(Boolean);
    },
    async score(fen, moves = "") {
      buf = "";
      await send(`position fen ${fen}`);
      const out = await send(`go depth ${DEPTH}${moves ? ` searchmoves ${moves}` : ""}`, /bestmove \S+/);
      const last = out.split("\n").filter((l) => l.startsWith("info") && / score /.test(l) && / pv /.test(l)).pop() || "";
      const m = last.match(/score (cp|mate) (-?\d+)/);
      const cp = !m ? 0 : m[1] === "cp" ? Number(m[2]) : (Number(m[2]) > 0 ? 10000 : -10000) - Number(m[2]);
      return { cp, best: out.match(/bestmove (\S+)/)[1] };
    },
    quit() { sf.stdin.write("quit\n"); },
  };
}

let bad = 0, warned = 0;
const fail = (what) => { bad += 1; console.log("  ✗ " + what); };

async function line(name, fen, me, sans, from, noted, sf, only = false, alsoAt = {}) {
  const board = new Chess(fen);
  console.log(name);
  for (let k = 0; k < sans.length; k += 1) {
    const before = board.fen(), mine = board.turn() === me;
    let m = null;
    try { m = board.move(sans[k]); } catch (err) { m = null; }
    if (!m) return fail(`ply ${k}: ${sans[k]} is not legal in ${before}`);
    // Other moves a demo takes as right: legal, and written here as from-to squares.
    const also = (alsoAt[k] || []).map((san) => { const b = new Chess(before); const x = b.move(san); return x.from + x.to + (x.promotion || ""); });
    if (noted.has(k) && !mine) fail(`ply ${k}: a note on a move that is not yours (${sans[k]})`);
    if (k < from || !mine) continue;
    if (!noted.has(k)) fail(`ply ${k}: your move ${sans[k]} has no note`);
    const uci = m.from + m.to + (m.promotion || "");
    const best = await sf.score(before);
    const own = best.best === uci ? best : await sf.score(before, uci);
    const mateLost = best.cp > 9000 && own.cp < 9000;
    const ok = best.best === uci || (best.cp - own.cp <= 80 && !mateLost);
    console.log(`  ${ok ? "✓" : "✗"} ${sans[k]}  ${own.cp}${best.best === uci ? "" : `  (engine: ${best.best} ${best.cp})`}`);
    if (!ok) bad += 1;
    // A demo is played by hand: a second move that is nearly as good would be marked wrong there.
    if (only) {
      const [a, b] = await sf.two(before);
      if (b && b.move !== uci && !also.includes(b.move) && a.cp - b.cp < 150 && !(a.cp > 9000 && b.cp < 9000)) { warned += 1; console.log(`    ! ${b.move} is nearly as good (${b.cp})`); }
    }
  }
  if (board.turn() === me && !board.isGameOver()) { /* ends on their move: fine */ }
}

const sf = engine();
await sf.init();
for (const t of THEMES) {
  if (t.classic && !CLASSICS[t.classic]) fail(`${t.id}: no classic ${t.classic}`);
  if (!t.demo) continue;
  const noted = new Set(t.demo.moves.map((m, k) => (m[1] ? k : -1)).filter((k) => k >= 0));
  await line(`demo ${t.id}`, t.demo.fen, t.demo.me, t.demo.moves.map((m) => m[0]), 0, noted, sf, true, Object.fromEntries(t.demo.moves.map((m, k) => [k, m[3] || []])));
}
for (const [id, c] of Object.entries(CLASSICS)) {
  await line(`classic ${id}`, c.fen || START, c.me, c.moves.split(" "), c.from, new Set(Object.keys(c.notes).map(Number)), sf);
}
sf.quit();
console.log(bad ? `${bad} problem(s)` : `all clean${warned ? `, ${warned} demo move(s) with a second good move` : ""}`);
process.exit(bad ? 1 : 0);
