// Checks every endgame scenario in endgames.js with Stockfish:
//   1. the verdict: a "win" is winning for the side to move, a "draw" is level;
//   2. a play-out by the rules of the practice board (app.js endgameMove): the
//      best moves against the engine's replies reach the goal within the limits.
// Usage: node tools/check_endgames.mjs [id,id,...]   (needs /usr/games/stockfish)
import { spawn } from "node:child_process";
import { Chess } from "../chess.js";
import { SCENARIOS } from "../endgames.js";
const sf = spawn("/usr/games/stockfish");
let buf = "", waiters = [];
sf.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); for (const w of waiters) w(line); } });
const send = (s) => sf.stdin.write(s + "\n");
send("uci"); send("setoption name Threads value 2"); send("setoption name Hash value 128");
function go(fen, cmd, multipv = 1) {
  return new Promise((res) => {
    const pvs = {};
    const w = (line) => {
      if (line.startsWith("info") && line.includes(" pv ")) {
        const m = /multipv (\d+)/.exec(line), sc = /score (cp|mate) (-?\d+)/.exec(line), pv = line.split(" pv ")[1].split(" ");
        const cp = sc[1] === "cp" ? Number(sc[2]) : (Number(sc[2]) > 0 ? 10000 - Number(sc[2]) : -10000 - Number(sc[2]));
        pvs[m ? m[1] : 1] = { cp, pv, mate: sc[1] === "mate" ? Number(sc[2]) : null };
      }
      if (line.startsWith("bestmove")) { waiters = waiters.filter((x) => x !== w); res(Object.values(pvs)); }
    };
    waiters.push(w);
    send(`setoption name MultiPV value ${multipv}`); send(`position fen ${fen}`); send(cmd);
  });
}
const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-10000, Math.min(10000, cp)))) - 1);
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const lead = (fen, me) => { let l = 0; for (const ch of fen.split(" ")[0]) { const v = VALUE[ch.toLowerCase()]; if (v === undefined) continue; l += (ch === ch.toUpperCase()) === (me === "w") ? v : -v; } return l; };
async function ev(fen, me, nodes) {
  const b = new Chess(fen);
  if (b.isCheckmate()) return { chances: b.turn() === me ? 0 : 100, best: null };
  if (b.isStalemate() || b.isInsufficientMaterial()) return { chances: 50, best: null };
  const [r] = await go(fen, `go nodes ${nodes}`);
  const cp = (fen.split(" ")[1] === me ? 1 : -1) * r.cp;
  return { chances: winPct(cp), best: r.pv[0] };
}
const mv = (fen, uci) => { const b = new Chess(fen); const m = b.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); return { fen: b.fen(), san: m.san, b }; };
async function sim(sc, pnodes = 300000) {
  const me = sc.fen.split(" ")[1]; let fen = sc.fen, moves = 0, low = 100; const line = [];
  for (;;) {
    const mine = await ev(fen, me, pnodes);
    if (!mine.best) return { ok: false, why: "no move", moves, line };
    const a = mv(fen, mine.best); line.push(a.san);
    if (a.b.isCheckmate()) return { ok: true, why: "mate", moves: moves + 1, line, low };
    if (a.b.isDraw() || a.b.isStalemate()) return { ok: sc.goal === "draw", why: "draw", moves, line, low };
    const now = await ev(a.fen, me, 60000); low = Math.min(low, now.chances);
    moves += 1;
    const pieces = a.fen.split(" ")[0];
    const theirs = me === "w" ? /[qrbnp]/ : /[QRBNP]/, heavy = me === "w" ? /[QR]/ : /[qr]/;
    if (sc.until === "promote" && ((mine.best[4] && now.chances >= 80) || (now.chances >= 90 && !theirs.test(pieces) && heavy.test(pieces)))) return { ok: true, why: "promote", moves, line, low };
    if (sc.until === "ahead" && ((mine.best[4] && now.chances >= 80) || (now.chances >= 90 && lead(a.fen, me) - lead(sc.fen, me) >= 3))) return { ok: true, why: "ahead", moves, line, low };
    if (!now.best) return { ok: sc.goal === "draw", why: "over", moves, line, low };
    const r = mv(a.fen, now.best); line.push(r.san); fen = r.fen;
    if (r.b.isGameOver()) { const drawn = !r.b.isCheckmate(); return { ok: drawn && sc.goal === "draw", why: drawn ? "draw" : "mated", moves, line, low }; }
    if (sc.goal === "draw" && moves >= sc.hold) return { ok: low > 25, why: "held", moves, line, low };
    if (sc.goal === "win" && moves >= sc.cap) return { ok: false, why: "cap", moves, line, low };
  }
}
const only = process.argv[2] ? process.argv[2].split(",") : null;
const list = SCENARIOS.filter((s) => !only || only.includes(s.id));
let bad = 0;
for (const sc of list) {
  try { new Chess(sc.fen); } catch (e) { console.log(`\n## ${sc.id} BAD FEN ${e.message}`); bad += 1; continue; }
  // The side that just moved may not be in check.
  { const t = sc.fen.split(" "); t[1] = t[1] === "w" ? "b" : "w"; t[3] = "-"; let other = null; try { other = new Chess(t.join(" ")); } catch (e) { /* no such position */ }
    if (other && other.inCheck()) { console.log(`\n## ${sc.id} ILLEGAL: the side not to move is in check`); bad += 1; continue; } }
  const me = sc.fen.split(" ")[1];
  const n = new Chess(sc.fen).moves().length;
  const root = await go(sc.fen, "go depth 24", Math.min(n, 5));
  root.sort((a, b) => b.cp - a.cp);
  const top = root.map((r) => `${new Chess(sc.fen).move({ from: r.pv[0].slice(0, 2), to: r.pv[0].slice(2, 4), promotion: r.pv[0][4] }).san} ${r.cp}`).join(", ");
  const s = await sim(sc);
  const want = sc.goal === "win" ? root[0].cp >= 250 : Math.abs(root[0].cp) <= 150;
  if (!want || !s.ok) bad += 1;
  console.log(`\n## ${sc.id} [${sc.goal}${sc.until ? "/" + sc.until : ""}] ${want ? "verdict ok" : "VERDICT?"} ${s.ok ? "sim ok" : "SIM FAIL"} (${s.why}, ${s.moves} moves, low ${Math.round(s.low)})\n   ${sc.fen}\n   root(${n}): ${top}\n   ${s.line.slice(0, 40).join(" ")}`);
}
sf.kill();
console.log(bad ? `\n${bad} scenario(s) need a look.` : `\nAll ${list.length} scenarios pass.`);
process.exit(bad ? 1 : 0);
