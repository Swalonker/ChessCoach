// Finds positions for the plans course in the counted games: moments where a move of a plan was
// played and Stockfish agrees that it was clearly the best move.
//
//   node tools/plancount/mine.mjs <occurrences.jsonl> <key> <side> <move> [options]  >  found.jsonl
//     key     a structure and its owner, "iqp:w"
//     side    own | their: who plays the move
//     move    a regular expression for the move as it is written in the game ("^d5$", "^N.?e5$"),
//             for Black as owner too (no turning round)
//     --elo 2200      both players at least that strong
//     --gap 80        the move is at least that many centipawns better than the next best
//     --most 400      how many moments Stockfish looks at
//     --depth 15      how deep
//     --from 20 --to 60   the half-moves in which the move was played
//     --won           only games its side won
//     --best          the move only has to be Stockfish's first choice (no gap)
//     --cp -50:400    how the position stood for the side to move before the move (centipawns)
//     --worse 150     the other way round: the move was a mistake that cost at least that much, and one
//                     answer to it is clearly the best (--gap). For the pages that punish a wrong plan.
//     --jobs 4        how many Stockfishes at the same time
// Each line: the game (lichess.org/<g>), the opening, the moves before, the position, the move,
// what it is worth, the next best move, and how the engine goes on.
import { readdirSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, basename } from "node:path";
import { Chess } from "../../chess.js";

const args = process.argv.slice(2), opt = (name, other) => { const i = args.indexOf(`--${name}`); return i < 0 ? other : args[i + 1]; };
const [occ, key, side, pattern] = args, re = new RegExp(pattern);
const ELO = Number(opt("elo", 2200)), GAP = Number(opt("gap", 80)), MOST = Number(opt("most", 400)), DEPTH = Number(opt("depth", 15));
const FROM = Number(opt("from", 20)), TO = Number(opt("to", 60)), WON = args.includes("--won"), BEST = args.includes("--best");
const [LOW, HIGH] = String(opt("cp", "-80:500")).split(":").map(Number), WORSE = Number(opt("worse", 0)), JOBS = Number(opt("jobs", 4));
const owner = key.split(":")[1], mover = (side === "own") === (owner === "w") ? "w" : "b";

const found = [];
for (const f of readdirSync(dirname(occ)).filter((n) => n.startsWith(basename(occ) + ".")).sort()) {
  for (const line of readFileSync(`${dirname(occ)}/${f}`, "utf8").split("\n")) {
    if (!line || !line.includes(`"k":"${key}"`)) continue;
    const o = JSON.parse(line);
    if (Math.min(o.we, o.be) < ELO) continue;
    if (WON && o.r !== (mover === "w" ? "1-0" : "0-1")) continue;
    const sans = o.m.split(" ");
    for (let p = Math.max(o.s + 1, FROM); p <= Math.min(o.e + 1, TO, sans.length); p++) {
      if ((p % 2 === 1) !== (mover === "w") || !re.test(sans[p - 1].replace(/[+#]/g, ""))) continue;
      found.push({ ...o, p });
      break;
    }
  }
}
// The same moments every time, spread over the games.
const step = Math.max(1, Math.floor(found.length / MOST)), todo = found.filter((_, i) => i % step === 0).slice(0, MOST);
console.error(`${found.length} moments, looking at ${todo.length}`);

function engine() {
  const sf = spawn("/usr/games/stockfish");
  let buf = "", waiting = null;
  sf.stdout.on("data", (d) => { buf += d; if (waiting && waiting.test.test(buf)) { const w = waiting; waiting = null; const out = buf; buf = ""; w.done(out); } });
  const send = (cmd, until) => new Promise((done) => { waiting = until ? { test: until, done } : null; sf.stdin.write(cmd + "\n"); if (!until) done(""); });
  return {
    async init() { await send("uci", /uciok/); await send("setoption name Hash value 64"); await send("setoption name MultiPV value 3"); await send("isready", /readyok/); },
    async look(fen) {
      await send(`position fen ${fen}`);
      const out = await send(`go depth ${DEPTH}`, /bestmove \S+/), got = [];
      for (const l of out.split("\n")) {
        const m = l.match(/depth (\d+) .*multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)$/);
        if (m && Number(m[1]) === DEPTH) got[Number(m[2]) - 1] = { cp: m[3] === "cp" ? Number(m[4]) : (Number(m[4]) > 0 ? 10000 : -10000) - Number(m[4]), pv: m[5].trim().split(" ") };
      }
      return got.filter(Boolean);
    },
    quit() { sf.stdin.write("quit\n"); },
  };
}
const sanLine = (fen, pv, n = 8) => { const c = new Chess(fen), out = []; for (const u of pv.slice(0, n)) { try { out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san); } catch (err) { break; } } return out.join(" "); };

const queue = todo.slice();
await Promise.all(Array.from({ length: JOBS }, async () => {
  const sf = engine();
  await sf.init();
  for (let o = queue.shift(); o; o = queue.shift()) {
    const sans = o.m.split(" "), b = new Chess();
    try { for (const san of sans.slice(0, o.p - 1)) b.move(san); } catch (err) { continue; }
    const fen = b.fen(), played = b.move(sans[o.p - 1]), uci = played.from + played.to + (played.promotion || "");
    const [a, second] = await sf.look(fen);
    if (WORSE) {                                       // a mistake, and the one answer that punishes it
      if (!a || a.pv[0] === uci || a.cp < LOW || a.cp > HIGH) continue;
      const after = b.fen(), [x, y] = await sf.look(after);
      if (!x || a.cp + x.cp < WORSE || (y && x.cp - y.cp < GAP)) continue;
      console.log(JSON.stringify({ g: o.g.replace("https://lichess.org/", ""), o: o.o, elo: [o.we, o.be], r: o.r, p: o.p, fen, san: played.san, before_cp: a.cp, best: sanLine(fen, a.pv, 1), after, punish: sanLine(after, x.pv), cp: x.cp, gap: y ? x.cp - y.cp : 999,
        next: y ? sanLine(after, y.pv, 1) : "", before: sans.slice(0, o.p - 1).join(" "), game: sans.slice(o.p - 1, o.p + 11).join(" ") }));
      continue;
    }
    if (!a || a.pv[0] !== uci) continue;
    const gap = second ? a.cp - second.cp : 999;
    if ((!BEST && gap < GAP) || a.cp < LOW || a.cp > HIGH) continue;
    console.log(JSON.stringify({ g: o.g.replace("https://lichess.org/", ""), o: o.o, elo: [o.we, o.be], r: o.r, p: o.p, fen, san: played.san, cp: a.cp, gap,
      next: second ? sanLine(fen, second.pv, 1) : "", line: sanLine(fen, a.pv), before: sans.slice(0, o.p - 1).join(" "), game: sans.slice(o.p - 1, o.p + 11).join(" ") }));
  }
  sf.quit();
}));
