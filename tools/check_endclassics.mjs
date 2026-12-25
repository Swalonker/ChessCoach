// Checks endclassics.js, the famous games of the endgame path: every ending of
// endgames.js has one, every move is legal, the words sit on your own moves and are
// short enough for a phone, every solid arrow is a move or an attack that is really
// there, and Stockfish agrees with each move you are asked to find: it is as good as
// the best one (a win stays a win, a draw a draw, a mate in one a mate).
//   node tools/check_endclassics.mjs [ids…] [--depth 22] [--all] [--syzygy folder]
// --all also lists moves that are as good as yours but not in the note's third part;
// --syzygy: a folder with endgame tables, then the engine knows small endings for certain
// (without them it looks 10 moves deeper once before it calls a move wrong).
//
//   node tools/check_endclassics.mjs --answers --syzygy folder [ids…] [--depth 22]
// writes courses/end-answers.json, the coach's answer to every wrong move:
// { ending: { ply: { uci: "reply result why" } } } for each move that throws the win or the draw
// away (result "d": only a draw, "l": lost; why: his words, or nothing). "=" is what your move
// keeps ("w" a win, "d" a draw), "?" the moves that are not clear; every other move keeps it too.
// Run it after a change to a move you find.
import { spawn } from "node:child_process";
import { cpus } from "node:os";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { Chess } from "../chess.js";
import { SCENARIOS } from "../endgames.js";
import { END_CLASSICS } from "../endclassics.js";
import { whyNot } from "../core.js";

const args = process.argv.slice(2), ALL = args.includes("--all"), ANSWERS = args.includes("--answers");
const ANSWER_FILE = new URL("../courses/end-answers.json", import.meta.url);
const DEPTH = args.includes("--depth") ? Number(args[args.indexOf("--depth") + 1]) : 22;
const TABLES = args.includes("--syzygy") ? args[args.indexOf("--syzygy") + 1] : "";
const ids = args.filter((a) => END_CLASSICS[a]);
const LONG = 95;          // characters: three lines beside the coach on a phone
const MARKS = 2;          // drawings on one board; more only as one figure (rings, or a road of arrows)
const WON = 350;          // centipawns from which an ending is simply won
const MATE = 30000;       // a mate in n moves counts as MATE - n (a win from the tables: at most 20000)

let bad = 0;
const fail = (id, what) => { bad += 1; console.log(`  ✗ ${id}: ${what}`); };

// ---- an engine; several run side by side
function engine() {
  const sf = spawn("/usr/games/stockfish");
  let buf = "", waiting = null;
  sf.stdout.on("data", (d) => { buf += d; if (waiting && waiting.test.test(buf)) { const w = waiting; waiting = null; const out = buf; buf = ""; w.done(out); } });
  const send = (cmd, until) => new Promise((done) => { waiting = until ? { test: until, done } : null; sf.stdin.write(cmd + "\n"); if (!until) done(""); });
  return {
    async init() { await send("uci", /uciok/); await send("setoption name Hash value 64"); if (TABLES) await send(`setoption name SyzygyPath value ${TABLES}`); await send("isready", /readyok/); },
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
/** As good as the best move? A second, deeper look before the answer is no. */
async function good(sf, fen, uci, best) {
  const own = (await sf.moves(fen, 1, uci))[0].cp;
  if (asGood(own, best.cp)) return "";
  const deep = (await sf.moves(fen, 1, uci, DEPTH + 10))[0].cp, top = (await sf.moves(fen, 1, "", DEPTH + 10))[0];
  return asGood(deep, top.cp) ? "" : `${deep}, but ${top.uci} ${top.cp}`;
}
const asGood = (own, best) => (best - own <= 80 || own >= WON) && !(best === MATE - 1 && own < best);

// ---- the drawings
const at = (sq) => ["abcdefgh".indexOf(sq[0]), Number(sq[1])];
/** Can the piece on `from` go to `to` or look at it? A pawn: its road straight ahead, or the squares it attacks. */
function reaches(board, from, to, colour) {
  const piece = board.get(from);
  if (!piece || piece.color !== colour) return false;
  const [f1, r1] = at(from), [f2, r2] = at(to), df = f2 - f1, dr = r2 - r1, t = piece.type;
  if (t === "n") return Math.abs(df * dr) === 2;
  if (t === "k") return Math.max(Math.abs(df), Math.abs(dr)) === 1;
  if (t === "p") { const up = colour === "w" ? 1 : -1; if (Math.abs(df) === 1) return dr === up; if (df || dr * up <= 0) return false; }
  else if (df && dr && Math.abs(df) !== Math.abs(dr)) return false;
  else if (t === "r" && df && dr) return false;
  else if (t === "b" && (!df || !dr)) return false;
  const steps = Math.max(Math.abs(df), Math.abs(dr));
  for (let i = 1; i < steps; i += 1) if (board.get("abcdefgh"[f1 + Math.sign(df) * i] + (r1 + Math.sign(dr) * i))) return false;
  return true;
}
function checkWords(id, where, part, board) {
  const [text, draw = []] = part;
  if (text.length > LONG) fail(id, `${where}: ${text.length} characters: ${text}`);
  if (/[—–]|\s{2}/.test(text)) fail(id, `${where}: a dash or two spaces: ${text}`);
  const figure = draw.every((d) => d.startsWith("s:")) || draw.every((d, i) => !i || d.slice(-4, -2) === draw[i - 1].slice(-2));
  if (draw.length > MARKS && !figure) fail(id, `${where}: ${draw.length} drawings, at most ${MARKS}: ${text}`);
  for (const d of draw) {
    const m = d.match(/^(?:(x?)([wb]):([a-h][1-8])([a-h][1-8])|s:([a-h][1-8]))$/);
    if (!m) fail(id, `${where}: ${d} is no drawing`);
    else if (m[2] && !m[1] && !reaches(board, m[3], m[4], m[2])) fail(id, `${where}: nothing on the board does ${d}`);
  }
}

/** The moves of a game to ask the engine about: [{ id, ply, fen, uci, san, also }]. */
function questions(id) {
  const c = END_CLASSICS[id], board = new Chess(c.fen), sans = c.moves.split(" "), out = [];
  const told = Object.keys(c.notes).map(Number), asked = Object.keys(c.asks || {}).map(Number);
  if (!told.includes(c.from)) fail(id, `no note on your first move (ply ${c.from})`);
  for (const k of asked) if (!told.includes(k)) fail(id, `words before ply ${k}, but the board plays it`);
  for (const k of told) if (k < c.from || k >= sans.length) fail(id, `a note outside the game (ply ${k})`);
  if (c.played !== undefined && !(c.played > c.from && c.played < sans.length)) fail(id, `played: ${c.played}`);
  for (let k = 0; k < sans.length; k += 1) {
    const fen = board.fen(), mine = board.turn() === c.me;
    if (k === c.from) checkWords(id, "ask", c.ask, board);
    if (asked.includes(k)) checkWords(id, `asks ${k}`, c.asks[k], board);
    let m = null;
    try { m = board.move(sans[k]); } catch (err) { m = null; }
    if (!m || m.san !== sans[k]) { fail(id, `ply ${k}: ${sans[k]} in ${fen}${m ? ` is written ${m.san}` : " is not legal"}`); return out; }
    if (!told.includes(k)) continue;
    if (!mine) fail(id, `ply ${k}: a note on their move ${sans[k]}`);
    checkWords(id, `note ${k} (${sans[k]})`, c.notes[k], board);
    const also = (c.notes[k][2] || []).map((san) => {
      const b = new Chess(fen);
      try { const x = b.move(san); if (x.san !== san) fail(id, `ply ${k}: ${san} is written ${x.san}`); return x.from + x.to + (x.promotion || ""); } catch (err) { fail(id, `ply ${k}: ${san} is not legal`); return ""; }
    }).filter(Boolean);
    out.push({ id, ply: k, fen, uci: m.from + m.to + (m.promotion || ""), san: m.san, also });
  }
  checkWords(id, "end", c.end, board);
  return out;
}

// ---- the coach's answers to wrong moves
/** Won, drawn or lost (1, 0, -1) for the side to move; null when that is not clear. */
const result = (cp) => (cp >= 250 ? 1 : cp <= -250 ? -1 : Math.abs(cp) <= 70 ? 0 : null);
/** Reasons that do not say why a win or a draw is gone: the result alone says more. */
const WEAK = /^The answer is|something to win|open .-file|more to win|to the middle of the board|becomes a (rook|bishop|knight)|=Q\+? their .-pawn becomes a queen|attacks your \w+ on \w\d\.$/;
/** A look at a position as core.js wants it: scores from White's side, the line after the move. */
const seen = (x, turn) => ({ cp: (turn === "w" ? 1 : -1) * Math.max(-10000, Math.min(10000, x.cp)), mate: x.mate === null ? null : (turn === "w" ? 1 : -1) * x.mate, pv: x.pv.slice(1) });
const move = (b, uci) => b.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
async function answersTo(sf, q) {
  // With five men or fewer the tables know the result, so the engine only looks for the line.
  const b = new Chess(q.fen), turn = b.turn(), few = TABLES && q.fen.split(" ")[0].replace(/[^a-z]/gi, "").length <= 5, depth = few ? 14 : DEPTH;
  const list = await sf.moves(q.fen, b.moves().length, "", depth), out = {}, unclear = [];
  const right = list.find((x) => x.uci === q.uci), was = result(right.cp);
  if (was !== null) out["="] = was > 0 ? "w" : "d";
  for (const x of list) {
    if (x.uci === q.uci || q.also.includes(x.uci)) continue;
    let now = result(x.cp);
    if (now === null || was === null) { if (right.cp - x.cp > 60) unclear.push(x.uci); continue; }
    if (now >= was) continue;
    b.load(q.fen);
    move(b, x.uci);
    let reply = "", why = "";
    if (!b.isGameOver()) {
      // The answer has to keep what the move gave away, by the tables too.
      const replies = await sf.moves(b.fen(), 3, "", depth), keep = replies.find((y) => y.uci === x.pv[1]);
      reply = keep && result(keep.cp) === result(replies[0].cp) ? keep.uci : replies[0].uci;
      if (reply !== x.pv[1]) x.pv = [x.uci, ...replies[0].pv];
      // A pawn that could as well become a queen does.
      if (/[rbn]$/.test(reply.slice(4))) {
        const [queen] = await sf.moves(b.fen(), 1, `${reply.slice(0, 4)}q`, depth);
        if (result(queen.cp) === result(replies[0].cp)) { reply = queen.uci; x.pv = [x.uci, ...queen.pv]; }
      }
    }
    why = whyNot(q.fen, x.uci, seen(x, turn), q.uci, seen(right, turn)).text.replace(/\*\*/g, "");
    if (WEAK.test(why)) why = "";
    out[x.uci] = [reply || "-", now ? "l" : "d", why].join(" ").trim();
  }
  if (unclear.length) out["?"] = unclear.join(" ");
  return out;
}

/** The stored answers belong to the moves you find now: one set for each, none for a move that is right, every reply legal. */
function checkAnswers(id, asked, stored) {
  const again = "run this with --answers again";
  for (const q of asked) {
    const mine = stored[q.ply];
    if (!mine) { fail(id, `ply ${q.ply}: no answers to wrong moves, ${again}`); continue; }
    for (const uci of [q.uci, ...q.also]) if (mine[uci]) fail(id, `ply ${q.ply}: an answer to ${uci}, which is right: ${again}`);
    for (const uci of Object.keys(mine).filter((x) => /^[a-h]/.test(x))) {
      const b = new Chess(q.fen), reply = mine[uci].split(" ")[0];
      try { move(b, uci); if (reply === "-" ? !b.isGameOver() : !move(b, reply)) throw new Error("no reply"); } catch (err) { fail(id, `ply ${q.ply}: ${uci} "${mine[uci]}" does not fit the board, ${again}`); }
    }
  }
  for (const ply of Object.keys(stored)) if (!asked.some((q) => String(q.ply) === ply)) fail(id, `answers at ply ${ply}, where nothing is asked: ${again}`);
}

const want = ids.length ? ids : Object.keys(END_CLASSICS);
if (!ids.length) {
  for (const s of SCENARIOS) if (!END_CLASSICS[s.id]) fail(s.id, "no famous game");
  for (const id of want) if (!SCENARIOS.some((s) => s.id === id)) fail(id, "no such ending");
}
const todo = want.flatMap(questions), count = todo.length;
const book = existsSync(ANSWER_FILE) ? JSON.parse(readFileSync(ANSWER_FILE, "utf8")) : {};
if (ANSWERS) for (const id of want) book[id] = {};
else for (const id of want) checkAnswers(id, todo.filter((q) => q.id === id), book[id] || {});
await Promise.all(Array.from({ length: Math.min(cpus().length, 4) }, async () => {
  const sf = engine();
  await sf.init();
  for (let q = todo.shift(); q; q = todo.shift()) {
    const name = `ply ${q.ply} ${q.san}`, b = new Chess(q.fen);
    if (ANSWERS) { book[q.id][q.ply] = await answersTo(sf, q); continue; }
    const list = await sf.moves(q.fen, ALL ? 8 : 1), best = list[0].cp;
    for (const uci of [q.uci, ...q.also]) {
      const no = list[0].uci === uci ? "" : await good(sf, q.fen, uci, list[0]);
      if (no) fail(q.id, `${name}: ${uci === q.uci ? "" : `${uci} is not as good: `}${no}`);
    }
    if (ALL) {
      const more = list.filter((x) => x.uci !== q.uci && !q.also.includes(x.uci) && asGood(x.cp, best));
      if (more.length) console.log(`  · ${q.id} ${name}: also ${more.map((x) => { b.load(q.fen); return `${b.move({ from: x.uci.slice(0, 2), to: x.uci.slice(2, 4), promotion: x.uci[4] }).san} ${x.cp}`; }).join(", ")}`);
    }
  }
  sf.quit();
}));
if (ANSWERS && !bad) {
  const sorted = Object.keys(END_CLASSICS).filter((id) => book[id]).map((id) => [id, Object.fromEntries(Object.keys(book[id]).sort((a, b) => a - b).map((k) => [k, book[id][k]]))]);
  writeFileSync(ANSWER_FILE, `{\n${sorted.map(([id, x]) => `${JSON.stringify(id)}: ${JSON.stringify(x)}`).join(",\n")}\n}\n`);
  console.log(`courses/end-answers.json: ${want.join(" ")}`);
}
console.log(bad ? `${bad} problem(s)` : `all clean: ${want.length} games, ${count} moves to find`);
process.exit(bad ? 1 : 0);
