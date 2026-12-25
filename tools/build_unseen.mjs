// Builds courses/unseen/<course id>.json from the hand-written tests in tools/unseen/.
//
// A lesson of an opening course ends with moves it never showed (Sebastian, 2026-12-23:
// "when I play these openings and something happens that I didn't prepare for, I don't
// know what to do"): the other side leaves the line, and you find an answer from the
// ideas. Every sound move counts. The moves come from real games: tools/unseen/mine.py
// counts what players answered in each position of the courses.
//
//   node tools/build_unseen.mjs [course ...]            build; Stockfish is asked only about what changed
//   node tools/build_unseen.mjs --check [course ...]    ask Stockfish again about everything
//   node tools/build_unseen.mjs --depth=18              how deep (default 16; a close call is looked at 6 deeper)
//   node tools/build_unseen.mjs --cache=file.json       keep Stockfish's answers in a file of your own
//
// One file per course (tools/unseen/<course id>.txt), blocks separated by a blank line:
//
//   course: rep-e4
//
//   ## The slow Italian                    the lesson that ends with the blocks under it (the line's name; or its id)
//
//   @ 1. e4 e5 2. Nf3 d6                   the lesson's moves up to where the other side leaves it; the last move is the new one
//   ? What the coach says about the new move: what changed, as a question about the ideas.
//   draw: b:d6e5                           (optional) drawings with the question, as in the courses:
//                                          w:/b: an arrow of White/Black, xw:/xb: dashed, s: a ringed square
//   hint: What he says after a wrong try.
//   + d4 | Why this move follows from the ideas. | w:d4e5       a move he has words for, and (optional) drawings on the board after it
//   + Bc4 | ...                            the first "+" is the one "Show me" plays
//   - Bb3 | Why not: what the other side answers. | b:d5e4     (optional) a tempting move that is wrong, with its why
//   // a comment
//
// What Stockfish must agree with (points = winning chances given up against its best move, as in core.js):
//   "+"  at most GOOD points;  "-"  at least BAD points. Its answer to a "-" move is kept as `reply`.
//   Every other move that gives up at most OK points is kept in `ok`: it counts as sound, without words.
//
// The words are read too, as far as a program can: a row of moves in a sentence must be playable from the
// position it talks about, and "the knight on f5" must have a knight on f5. What it cannot follow is listed,
// for a person to read.
import { mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { Chess } from "../chess.js";

const ROOT = new URL("..", import.meta.url).pathname;
const SRC = ROOT + "tools/unseen/";
const COURSES = ROOT + "courses/";
const OUT = COURSES + "unseen/";
const args = process.argv.slice(2);
const CHECK = args.includes("--check");
const DEPTH = Number(args.find((a) => a.startsWith("--depth="))?.slice(8) || 16);
const CACHE = args.find((a) => a.startsWith("--cache="))?.slice(8) || "";
const ONLY = args.filter((a) => !a.startsWith("--"));
const GOOD = 5, OK = 3.5, BAD = 5;
const CLOSE = [2, 8];             // a "+" or "-" move that gives up this much is looked at again, deeper
const MATE = 10000;
const MARK = /^(x?[wb]:[a-h][1-8][a-h][1-8]|s:[a-h][1-8])$/;

const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-MATE, Math.min(MATE, cp)))) - 1);
const keyOf = (fen) => fen.split(" ").slice(0, 4).join(" ");
const uciOf = (m) => m.from + m.to + (m.promotion || "");
const numbered = (fen, san) => `${fen.split(" ")[5]}${fen.split(" ")[1] === "w" ? "." : "..."}${san}`;
const tryMove = (fen, san) => { const b = new Chess(fen); try { return b.move(san) && b; } catch (e) { return null; } };

function marks(text, where) {
  const list = text.trim().split(/\s+/).filter(Boolean);
  for (const m of list) if (!MARK.test(m)) throw new Error(`${where}: bad drawing ${m}`);
  return list;
}

// ------------------------------------------------------------ the words
function parse(file) {
  const text = readFileSync(SRC + file, "utf8");
  let course = null, lesson = null, cur = null;
  const blocks = [];
  text.split("\n").forEach((raw, n) => {
    const row = raw.trim();
    if (!row) { cur = null; return; }
    if (row.startsWith("//")) return;
    if (row.startsWith("course:")) { course = row.slice(7).trim(); return; }
    if (row.startsWith("## ")) { lesson = row.slice(3).trim(); cur = null; return; }
    if (!cur) { cur = { lesson, rows: [], at: n + 1 }; blocks.push(cur); }
    cur.rows.push(row);
  });
  if (!course) throw new Error(`${file}: no course`);
  return { course, blocks };
}

function read(file) {
  const { course: id, blocks } = parse(file);
  const course = JSON.parse(readFileSync(`${COURSES}${id}.json`, "utf8"));
  const lines = course.chapters.flatMap((c) => c.lines.filter((l) => !l.fen));
  // Every position of the course, and the moves it plays there.
  const shown = new Set(), plays = new Map();
  for (const line of lines) {
    const b = new Chess();
    shown.add(keyOf(b.fen()));
    for (const m of line.moves) {
      const k = keyOf(b.fen());
      if (!plays.has(k)) plays.set(k, new Set());
      plays.get(k).add(m.uci);
      b.move(m.san);
      shown.add(keyOf(b.fen()));
    }
  }
  const items = [], seen = new Set();
  for (const block of blocks) {
    const where = `${file}:${block.at}`;
    const line = lines.find((l) => l.name === block.lesson || l.id === block.lesson);
    if (!line) throw new Error(`${where}: no lesson "${block.lesson}" in ${id}`);
    const me = line.as || course.side;
    const item = { line: line.id, good: [], bad: [], where };
    for (const row of block.rows) {
      const head = row[0], rest = row.slice(1).trim();
      if (row.startsWith("draw:")) item.draw = marks(row.slice(5), where);
      else if (row.startsWith("hint:")) item.hint = row.slice(5).trim();
      else if (head === "@") item.moves = rest;
      else if (head === "?") item.say = rest;
      else if (head === "+" || head === "-") {
        const [san, why, draw] = rest.split("|").map((t) => t.trim());
        if (!san || !why) throw new Error(`${where}: "${row}" needs a move and a why`);
        (head === "+" ? item.good : item.bad).push({ san, why, draw: draw ? marks(draw, where) : undefined });
      } else throw new Error(`${where}: what is "${row}"?`);
    }
    if (!item.moves || !item.say || !item.hint || !item.good.length) throw new Error(`${where}: needs @, ?, hint: and at least one +`);
    // The position: the lesson's own moves, then the new one.
    const b = new Chess(), ucis = [];
    const sans = item.moves.split(/\s+/).filter((t) => t && !/^\d+\.+$/.test(t)).map((t) => t.replace(/^\d+\.+/, ""));
    item.played = sans.map((san, i) => ({ san: san.replace(/[+#]$/, ""), side: i % 2 ? "b" : "w" }));
    sans.forEach((san, i) => {
      const last = i === sans.length - 1;
      if (last) {
        item.before = b.fen();
        if (b.turn() === me) throw new Error(`${where}: the new move must be the other side's`);
      }
      let made;
      try { made = b.move(san); } catch (e) { throw new Error(`${where}: illegal ${san} in "${item.moves}"`); }
      const uci = uciOf(made);
      if (!last && (!line.moves[i] || line.moves[i].uci !== uci)) throw new Error(`${where}: ${san} is not move ${i + 1} of "${line.name}"`);
      if (last) {
        if (plays.get(keyOf(item.before)).has(uci)) throw new Error(`${where}: the course plays ${san} here itself`);
        if (shown.has(keyOf(b.fen()))) throw new Error(`${where}: after ${san} the position is one the course shows`);
        item.them = { uci, san: made.san, label: numbered(item.before, made.san) };
        item.ply = i;
      }
      ucis.push(uci);
    });
    item.fen = b.fen();
    item.me = me;
    if (seen.has(keyOf(item.fen))) throw new Error(`${where}: the same position twice`);
    seen.add(keyOf(item.fen));
    for (const list of [item.good, item.bad]) for (const g of list) {
      const after = tryMove(item.fen, g.san);
      if (!after) throw new Error(`${where}: ${g.san} is not a legal move after ${item.moves}`);
      const made = after.history({ verbose: true }).pop();
      g.uci = uciOf(made);
      g.label = numbered(item.fen, made.san);
      g.after = after.fen();
    }
    const all = [...item.good, ...item.bad].map((g) => g.uci);
    if (new Set(all).size !== all.length) throw new Error(`${where}: a move twice`);
    items.push(item);
  }
  return { id, course, lines, items };
}

// ------------------------------------------------------------ reading the words against the board
const SAN = /^(?:(\d+)(\.\.\.|\.))?(\.\.\.)?((?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][18]=[QRBN]|O-O(?:-O)?)[+#]?)$/;
const PAWN = /^(?:(\d+)(\.\.\.|\.))?(\.\.\.)?([a-h][1-8])$/;
const PIECES = { knight: "n", bishop: "b", rook: "r", queen: "q", king: "k", pawn: "p" };
const flip = (fen) => {
  const p = fen.split(" ");
  p[1] = p[1] === "w" ? "b" : "w"; p[3] = "-";
  try { const b = new Chess(p.join(" ")); return b.fen(); } catch (e) { return null; }      // not when that leaves a king in check
};

/** The rows of moves in a sentence: [{ san, side: "w" | "b" | null }, ...] each. */
function movesIn(text) {
  const runs = [];
  let run = null;
  const raw = text.split(/\s+/);
  const words = raw.map((w) => w.replace(/^[("'“‘]+/, "").replace(/[,.;:!?)"'”’]+$/, ""));
  const ends = (j) => /[,.;:!?]$/.test(raw[j] || "");          // a comma or a colon ends a row of moves
  words.forEach((w, i) => {
    const clear = SAN.exec(w), pawn = !clear && PAWN.exec(w);
    const near = (j) => words[j] !== undefined && SAN.test(words[j]);
    // "d4" alone is a square as often as a move: it counts as a move with dots or a number, or beside a move
    // in the same breath ("on e4: ...Nxg5" and "Nxg5, f7 and c5" are squares).
    const square = /^(on|to|from|at|of|square|squares|and|or)$/i.test(words[i - 1] || "");
    const beside = !square && ((near(i - 1) && !ends(i - 1)) || (near(i + 1) && !ends(i)));
    const m = clear || (pawn && (pawn[1] || pawn[3] || beside) ? pawn : null);
    if (!m) { run = null; return; }
    if (run && ends(i - 1) && !(m[1] || m[3] || m[2])) run = null;
    const side = m[3] || m[2] === "..." ? "b" : m[2] === "." ? "w" : null;
    if (!run) { run = []; runs.push(run); }
    run.push({ san: m[4], side });
  });
  return runs;
}

/** Plays a row of moves from `fen`; a move that is not the mover's turn skips the other side's reply once. */
function follow(fen, run) {
  let at = fen;
  for (const { san, side } of run) {
    let next = null;
    const turn = at.split(" ")[1];
    if (!side || side === turn) { const b = tryMove(at, san); if (b) next = b.fen(); }
    if (!next) {
      const other = flip(at);
      if (other && (!side || side === other.split(" ")[1])) { const b = tryMove(other, san); if (b) next = b.fen(); }
    }
    if (!next) return null;
    at = next;
  }
  return at;
}

function readWords(text, bases, where, notes, played = []) {
  const places = bases.filter(Boolean);
  for (const run of movesIn(text)) {
    let end = null;
    for (const fen of places) { end = follow(fen, run); if (end) break; }
    if (end) places.push(end);
    // A single move that stands on the board already ("Black has spent a move on ...h6") needs no following.
    else if (run.length === 1 && played.some((m) => m.san === run[0].san.replace(/[+#]$/, "") && (!run[0].side || run[0].side === m.side))) continue;
    else notes.push(`${where}: cannot follow "${run.map((m) => (m.side === "b" ? "..." : "") + m.san).join(" ")}" in: ${text}`);
  }
  const re = /\b(knight|bishop|rook|queen|king|pawn)s? on ([a-h][1-8])\b/gi;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const type = PIECES[m[1].toLowerCase()], sq = m[2];
    const there = places.some((fen) => { const p = new Chess(fen).get(sq); return p && p.type === type; });
    if (!there) notes.push(`${where}: no ${m[1]} on ${sq} in: ${text}`);
  }
}

function arrowsOn(draw, fen, where, notes) {
  const b = new Chess(fen);
  for (const d of draw || []) {
    const [kind, v] = d.split(":");
    if (kind === "s") continue;
    const p = b.get(v.slice(0, 2));
    if (!p) notes.push(`${where}: arrow ${d} starts on an empty square`);
    else if (p.color !== kind.slice(-1)) notes.push(`${where}: arrow ${d} starts on the other side's piece`);
  }
}

// ------------------------------------------------------------ Stockfish
function engine() {
  const sf = spawn("stockfish");
  let buf = "", rows = [], waiting = null;
  sf.on("error", () => { console.error("Stockfish is not installed (apt-get install stockfish, then PATH=$PATH:/usr/games)."); process.exit(1); });
  sf.stdout.on("data", (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const row = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      rows.push(row);
      if (waiting && waiting.until.test(row)) { const w = waiting, out = rows; waiting = null; rows = []; w.done(out); }
    }
  });
  const send = (cmd, until) => new Promise((done) => { if (until) { rows = []; waiting = { until, done }; } sf.stdin.write(cmd + "\n"); if (!until) done([]); });
  const cpOf = (row) => { const m = / score (cp|mate) (-?\d+)/.exec(row); return m[1] === "cp" ? Number(m[2]) : Number(m[2]) > 0 ? MATE : -MATE; };
  return {
    async init() { await send("uci", /^uciok/); await send("setoption name Threads value 1"); await send("setoption name Hash value 192"); await send("isready", /^readyok/); },
    /** The best `n` moves: [[uci, cp for the side to move, the answer to it], ...]. */
    async best(fen, n, depth = DEPTH) {
      await send(`setoption name MultiPV value ${n}`);
      await send(`position fen ${fen}`);
      const out = await send(`go depth ${depth}`, /^bestmove/);
      const got = new Map();
      for (const row of out) {
        const m = /^info depth (\d+) .*? multipv (\d+) .* pv (\S+)(?: (\S+))?/.exec(row);
        if (m && / score /.test(row) && !/ (lower|upper)bound /.test(row)) got.set(Number(m[2]), [m[3], cpOf(row), m[4] || ""]);
      }
      return [...got.keys()].sort((a, b) => a - b).map((k) => got.get(k));
    },
    /** One move: [uci, cp for the side to move, the answer to it]. */
    async move(fen, uci, depth = DEPTH) {
      await send("setoption name MultiPV value 1");
      await send(`position fen ${fen}`);
      const out = await send(`go depth ${depth} searchmoves ${uci}`, /^bestmove/);
      const row = out.filter((r) => / score /.test(r) && / pv /.test(r) && !/ (lower|upper)bound /.test(r)).pop();
      const m = / pv (\S+)(?: (\S+))?/.exec(row);
      return [uci, cpOf(row), m[2] || ""];
    },
    quit() { sf.stdin.write("quit\n"); },
  };
}

/**
 * What Stockfish thinks of a position: { d, list: [[uci, cp, reply], ...] (its best moves),
 * more: { uci: [cp, reply] } (moves with words that are not among them), deep: { uci: [cp, reply] } (close calls, 6 deeper) }.
 */
async function look(sf, item, known) {
  const legal = new Chess(item.fen).moves().length;
  const got = known && known.d >= DEPTH ? known : { d: DEPTH, list: await sf.best(item.fen, Math.min(legal, 8)) };
  got.more ||= {}; got.deep ||= {};
  // In a quiet position more than eight moves can be sound: look until one is not.
  for (let n = got.list.length; got.list.length === n && n < legal && winPct(got.list[0][1]) - winPct(got.list[n - 1][1]) <= OK;) {
    n = Math.min(legal, n * 2);
    got.list = await sf.best(item.fen, n, got.d);
  }
  const top = got.list[0];
  for (const g of [...item.good, ...item.bad]) {
    let v = got.list.find((m) => m[0] === g.uci) || (got.more[g.uci] && [g.uci, ...got.more[g.uci]]);
    if (!v) { v = await sf.move(item.fen, g.uci, got.d - 2); got.more[g.uci] = v.slice(1); }
    const loss = winPct(top[1]) - winPct(v[1]);
    if (g.uci === top[0] || loss < CLOSE[0] || loss > CLOSE[1] || got.deep[g.uci]) continue;
    if (!got.deep[top[0]]) got.deep[top[0]] = (await sf.move(item.fen, top[0], got.d + 6)).slice(1);
    got.deep[g.uci] = (await sf.move(item.fen, g.uci, got.d + 6)).slice(1);
  }
  return got;
}

// ------------------------------------------------------------ one course
async function build(file, engines, cache, old) {
  const { id, course, lines, items } = read(file);
  const errors = [], notes = [];
  const before = new Map();       // what the built file held: position -> item
  for (const list of Object.values(old || {})) for (const it of list) before.set(keyOf(it.fen), it);
  // Stockfish, several positions at a time.
  const todo = [];
  for (const item of items) {
    const k = keyOf(item.fen), was = before.get(k);
    const same = was && was.good.map((g) => g.uci).sort().join() === item.good.map((g) => g.uci).sort().join()
      && (was.bad || []).map((g) => g.uci).sort().join() === item.bad.map((g) => g.uci).sort().join();
    if (!CHECK && same && !cache[k]) { item.kept = was; continue; }
    todo.push(item);
  }
  let next = 0, done = 0;
  await Promise.all(engines.map(async (sf) => {
    while (next < todo.length) {
      const item = todo[next++], k = keyOf(item.fen);
      cache[k] = await look(sf, item, CHECK ? null : cache[k]);
      done += 1;
      if (done % 25 === 0) console.error(`  ${id}: ${done} of ${todo.length} positions`);
    }
  }));
  const out = {};
  for (const item of items.sort((a, b) => lines.findIndex((l) => l.id === a.line) - lines.findIndex((l) => l.id === b.line) || a.ply - b.ply)) {
    const where = `${item.where} (${item.them.label})`;
    let ok = [], replies = {};
    if (item.kept) {
      ok = item.kept.ok || [];
      for (const b of item.kept.bad || []) replies[b.uci] = b.reply;
    } else {
      const got = cache[keyOf(item.fen)], top = got.list[0], best = top[1];
      const value = (uci) => got.list.find((m) => m[0] === uci) || (got.more[uci] ? [uci, ...got.more[uci]] : null);
      // A close call counts as the deeper look saw it.
      const loss = (uci) => (got.deep[uci] && got.deep[top[0]] ? Math.max(0, winPct(got.deep[top[0]][0]) - winPct(got.deep[uci][0])) : winPct(best) - winPct(value(uci)[1]));
      for (const g of item.good) {
        if (loss(g.uci) > GOOD) errors.push(`${where}: + ${g.san} gives up ${loss(g.uci).toFixed(1)} points (${value(g.uci)[1]} against ${best} for ${got.list[0][0]})`);
        else if (loss(g.uci) > OK) notes.push(`${where}: + ${g.san} is only just sound (${loss(g.uci).toFixed(1)} points)`);
      }
      for (const b of item.bad) {
        if (loss(b.uci) < BAD) errors.push(`${where}: - ${b.san} gives up only ${loss(b.uci).toFixed(1)} points (${value(b.uci)[1]} against ${best})`);
        replies[b.uci] = (got.deep[b.uci] && got.deep[b.uci][1]) || value(b.uci)[2];
      }
      const named = new Set([...item.good, ...item.bad].map((g) => g.uci));
      ok = got.list.filter((m) => !named.has(m[0]) && winPct(best) - winPct(m[1]) <= OK).map((m) => m[0]);
      if (!item.good.some((g) => loss(g.uci) <= 1.5) && got.list[0][0] !== item.good[0].uci) notes.push(`${where}: Stockfish's own move ${new Chess(item.fen).move(got.list[0][0]).san} (${best}) has no words`);
    }
    // The words against the board.
    const there = [item.fen, flip(item.fen)];
    readWords(item.say, [...there, item.before], `${where} ?`, notes, item.played);
    readWords(item.hint, there, `${where} hint`, notes, item.played);
    arrowsOn(item.draw, item.fen, `${where} draw`, notes);
    for (const g of item.good) {
      readWords(g.why, [g.after, flip(g.after), ...there], `${where} + ${g.san}`, notes, item.played);
      arrowsOn(g.draw, g.after, `${where} + ${g.san}`, notes);
    }
    for (const b of item.bad) {
      readWords(b.why, [b.after, flip(b.after), ...there], `${where} - ${b.san}`, notes, item.played);
      if (b.draw) arrowsOn(b.draw, b.after, `${where} - ${b.san}`, notes);
    }
    for (const t of [item.say, item.hint, ...item.good.map((g) => g.why), ...item.bad.map((b) => b.why)]) {
      if (/[^.!?]$/.test(t)) notes.push(`${where}: no full stop at the end of: ${t}`);
      if (/—|–/.test(t)) notes.push(`${where}: a dash in: ${t}`);
    }
    (out[item.line] ||= []).push({
      fen: item.fen,
      at: item.ply,
      them: { uci: item.them.uci, label: item.them.label, say: item.say, draw: item.draw },
      hint: item.hint,
      good: item.good.map((g) => ({ uci: g.uci, san: g.label, why: g.why, draw: g.draw })),
      ok: ok.length ? ok : undefined,
      bad: item.bad.length ? item.bad.map((b) => ({ uci: b.uci, why: b.why, reply: replies[b.uci] || undefined, draw: b.draw })) : undefined,
    });
  }
  const without = lines.filter((l) => !out[l.id]);
  return { id, out, errors, notes, count: items.length, lines: lines.length, without };
}

// ------------------------------------------------------------ all of them
const files = readdirSync(SRC).filter((f) => f.endsWith(".txt") && (!ONLY.length || ONLY.includes(f.slice(0, -4)))).sort();
const cache = CACHE && existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
const engines = [];
const wake = async () => { if (engines.length) return; for (let i = 0; i < Math.min(4, availableParallelism()); i += 1) { const sf = engine(); await sf.init(); engines.push(sf); } };
mkdirSync(OUT, { recursive: true });
let failed = false, total = 0;
await wake();
for (const file of files) {
  const id = file.slice(0, -4), path = `${OUT}${id}.json`;
  const old = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
  let res;
  try { res = await build(file, engines, cache, old); } catch (err) { console.error(String(err.message || err)); failed = true; continue; }
  // Stockfish's answers are kept even when a claim was wrong: a close call must not change from run to run.
  if (CACHE) writeFileSync(CACHE, JSON.stringify(cache));
  for (const n of res.notes) console.error(`  to read: ${n}`);
  for (const e of res.errors) console.error(`  WRONG: ${e}`);
  if (res.errors.length) { failed = true; continue; }
  writeFileSync(path, JSON.stringify(res.out));
  total += res.count;
  console.log(`${id}: ${res.count} new moves in ${Object.keys(res.out).length} of ${res.lines} lessons${res.without.length ? `; none yet: ${res.without.map((l) => l.name).join(" | ")}` : ""}`);
}
// An opening course that has no file yet gets an empty one, so that the page asks for nothing that is not there.
const OPENINGS = JSON.parse(readFileSync(COURSES + "index.json", "utf8")).map((c) => c.id).filter((id) => !/^(book|tactics|endgame)-/.test(id));
if (!ONLY.length) {
  for (const f of readdirSync(OUT)) if (!files.includes(f.replace(/\.json$/, ".txt")) && !OPENINGS.includes(f.replace(/\.json$/, ""))) rmSync(OUT + f);
  for (const id of OPENINGS) if (!files.includes(`${id}.txt`)) writeFileSync(`${OUT}${id}.json`, "{}");
}
for (const sf of engines) sf.quit();
console.log(`${total} new moves`);
process.exit(failed ? 1 : 0);
