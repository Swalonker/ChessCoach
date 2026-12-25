// What an endgame position is worth, for the tools that check the endgame pages
// (check_endclassics.mjs, build_endtests.mjs): Stockfish, and with a folder of Syzygy tables
// the exact answer for five men and fewer. The tables: huggingface.co/datasets/jshriver/syzygy.
import { spawn } from "node:child_process";

export const MATE = 30000;       // a mate in n moves counts as MATE - n (a win from the tables: at most 20000)

/** An engine; several run side by side. */
export function engine(tables = "", DEPTH = 22) {
  const sf = spawn("/usr/games/stockfish");
  let buf = "", waiting = null;
  sf.stdout.on("data", (d) => { buf += d; if (waiting && waiting.test.test(buf)) { const w = waiting; waiting = null; const out = buf; buf = ""; w.done(out); } });
  const send = (cmd, until) => new Promise((done) => { waiting = until ? { test: until, done } : null; sf.stdin.write(cmd + "\n"); if (!until) done(""); });
  return {
    async init() { await send("uci", /uciok/); await send("setoption name Hash value 64"); if (tables) await send(`setoption name SyzygyPath value ${tables}`); await send("isready", /readyok/); return this; },
    /** The moves of a position with their scores for the side to move, best first: [{ uci, cp, pv }]. */
    async moves(fen, n, only = "", depth = DEPTH) {
      buf = "";
      await send(`setoption name MultiPV value ${n}`);
      await send(`position fen ${fen}`);
      const out = await send(`go depth ${depth}${only ? ` searchmoves ${only}` : ""}`, /bestmove \S+/), got = {};
      for (const l of out.split("\n")) {
        const m = l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv ((\S+).*)/);
        if (m) got[m[5]] = { uci: m[5], pv: m[4].trim().split(" "), mate: m[2] === "mate" ? Number(m[3]) : null, cp: m[2] === "cp" ? Number(m[3]) : (Number(m[3]) > 0 ? MATE : -MATE) - Number(m[3]) };
      }
      return Object.values(got).sort((a, b) => b.cp - a.cp);
    },
    quit() { sf.stdin.write("quit\n"); },
  };
}

/** Won, drawn or lost (1, 0, -1) for the side to move; null when that is not clear. */
export const result = (cp) => (cp >= 250 ? 1 : cp <= -250 ? -1 : Math.abs(cp) <= 70 ? 0 : null);
export const men = (fen) => fen.split(" ")[0].replace(/[^a-z]/gi, "").length;
