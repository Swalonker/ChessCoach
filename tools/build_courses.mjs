// Builds courses/<id>.json from the hand-written course texts in tools/courses/.
//
//   node tools/build_courses.mjs            build every course
//   node tools/build_courses.mjs --check    also check every move with Stockfish
//
// A course text:
//   id: sicilian-dragon
//   title: ...
//   side: b                      (the side you learn)
//   group: repertoire            (optional: listed under Repertoires on the Courses page)
//   # Chapter title
//   ## Line title                (optional for lines from move 1: the opening name is used)
//   fen: <position>              (optional: the line starts here instead of move 1)
//   1. e4 c5 {a note on c5} 2. Nf3 ...
// Lines are separated by a blank line.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { Chess } from "../chess.js";

const ROOT = new URL("..", import.meta.url).pathname;
const SRC = ROOT + "tools/courses/";
const OUT = ROOT + "courses/";
const CHECK = process.argv.includes("--check");
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const DEPTH = Number(process.argv.find((a) => a.startsWith("--depth="))?.slice(8) || 18);

// Opening names: the Lichess chess-openings list (CC0), longest match wins.
// The lists are downloaded into tools/courses/eco/ the first time.
const NAMES = new Map();
mkdirSync(`${SRC}eco`, { recursive: true });
for (const f of ["a", "b", "c", "d", "e"]) {
  if (!existsSync(`${SRC}eco/${f}.tsv`)) {
    const res = await fetch(`https://raw.githubusercontent.com/lichess-org/chess-openings/master/${f}.tsv`);
    if (res.ok) writeFileSync(`${SRC}eco/${f}.tsv`, await res.text());
  }
  try {
    for (const row of readFileSync(`${SRC}eco/${f}.tsv`, "utf8").split("\n").slice(1)) {
      const [eco, name, pgn] = row.split("\t");
      if (!pgn) continue;
      const b = new Chess();
      try { b.loadPgn(pgn); } catch (e) { continue; }
      NAMES.set(b.fen().split(" ").slice(0, 4).join(" "), { eco, name });
    }
  } catch (e) { /* no list: lines need their own titles */ }
}

function parse(text) {
  const course = { chapters: [] };
  let chapter = null, title = null, fen = null, as = null, buf = [];
  const flush = () => {
    if (!buf.length) { title = null; fen = null; as = null; return; }
    if (!chapter) throw new Error("line before any chapter");
    chapter.lines.push({ title, fen, as, text: buf.join(" ") });
    buf = []; title = null; fen = null; as = null;
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith("//")) continue;
    let m;
    if ((m = line.match(/^(id|title|side|level|blurb|cover|group):\s*(.*)$/)) && !chapter) { course[m[1]] = m[2]; continue; }
    if (line.startsWith("## ")) { flush(); title = line.slice(3).trim(); continue; }
    if (line.startsWith("# ")) { flush(); chapter = { title: line.slice(2).trim(), lines: [] }; course.chapters.push(chapter); continue; }
    if ((m = line.match(/^fen:\s*(.*)$/))) { fen = m[1]; continue; }
    if ((m = line.match(/^as:\s*([wb])$/))) { as = m[1]; continue; }
    buf.push(line);
  }
  flush();
  return course;
}

function build(course) {
  const ids = new Set();
  if (course.cover) {                    // the board on the course card: a FEN, or moves from the start
    if (course.cover.includes("/")) course.cover = new Chess(course.cover).fen();
    else { const b = new Chess(); b.loadPgn(course.cover); course.cover = b.fen(); }
  }
  for (const chapter of course.chapters) {
    chapter.lines = chapter.lines.map((src) => {
      const board = src.fen ? new Chess(src.fen) : new Chess();
      const start = board.fen();
      const moves = [];
      for (const tok of src.text.match(/\{[^}]*\}|\([^)]*\)|[^\s{}()]+/g)) {
        if (tok.startsWith("{")) { moves[moves.length - 1].note = tok.slice(1, -1).trim().replace(/\s+/g, " "); continue; }
        if (tok.startsWith("(")) {                       // other moves that are just as good here
          const last = moves[moves.length - 1], before = new Chess(last.fen);
          last.also = tok.slice(1, -1).trim().split(/\s+/).map((san) => {
            const alt = before.move(san); before.undo();
            if (!alt) throw new Error(`${course.id}: illegal alternative ${san}`);
            return alt.from + alt.to + (alt.promotion || "");
          });
          continue;
        }
        if (/^\d+\.+$/.test(tok) || /^\d+\.\.\./.test(tok)) continue;
        const san = tok.replace(/^\d+\.+/, "");
        let made;
        try { made = board.move(san); } catch (e) { made = null; }
        if (!made) throw new Error(`${course.id}: illegal ${san} in "${src.title || src.text.slice(0, 60)}"`);
        if (san.endsWith("#") && !board.isCheckmate()) throw new Error(`${course.id}: ${san} is not mate in "${src.title}"`);
        if (san.endsWith("+") && !board.inCheck()) throw new Error(`${course.id}: ${san} is not check in "${src.title}"`);
        moves.push({ san: made.san, uci: made.from + made.to + (made.promotion || "") });
        Object.defineProperty(moves[moves.length - 1], "fen", { value: made.before, enumerable: false });
      }
      let name = src.title;
      if (!name) {
        const b = new Chess(); let best = null;
        for (const m of moves) { b.move(m.san); const hit = NAMES.get(b.fen().split(" ").slice(0, 4).join(" ")); if (hit) best = hit; }
        if (!best) throw new Error(`${course.id}: no name for ${moves.map((m) => m.san).join(" ")}`);
        name = best.name.replace(/^[^:]*: /, "");
      }
      const id = createHash("sha1").update(course.id + start + moves.map((m) => m.uci).join("")).digest("hex").slice(0, 10);
      if (ids.has(id)) throw new Error(`${course.id}: line twice: ${name}`);
      ids.add(id);
      const line = { id, name, moves };
      if (src.fen) line.fen = start;
      if (src.as && src.as !== course.side) line.as = src.as;
      return line;
    });
  }
  // A move written about once is explained the same way in every line that reaches it.
  const said = new Map(), at = (m) => m.fen.split(" ").slice(0, 4).join(" ") + m.uci;
  for (const chapter of course.chapters) for (const line of chapter.lines) for (const m of line.moves) if (m.note && !said.has(at(m))) said.set(at(m), m.note);
  for (const chapter of course.chapters) for (const line of chapter.lines) for (const m of line.moves) if (!m.note && said.has(at(m))) m.note = said.get(at(m));
  return course;
}

// ---------------------------------------------------------------- Stockfish
function engine() {
  const sf = spawn("/usr/games/stockfish");
  let buf = "", waiting = null;
  sf.stdout.on("data", (d) => {
    buf += d;
    if (waiting && waiting.test(buf)) { const w = waiting; waiting = null; const out = buf; buf = ""; w.done(out); }
  });
  const send = (cmd, until) => new Promise((done) => { waiting = until ? { test: (b) => until.test(b), done } : null; sf.stdin.write(cmd + "\n"); if (!until) done(""); });
  return {
    async init() { await send("uci", /uciok/); await send("setoption name Threads value 4"); await send("setoption name Hash value 256"); await send("isready", /readyok/); },
    async score(fen, depth = DEPTH) {          // centipawns for the side to move, and its best move
      buf = "";
      await send(`position fen ${fen}`);
      const out = await send(`go depth ${depth}`, /bestmove \S+/);
      const infos = out.split("\n").filter((l) => l.startsWith("info") && / score /.test(l) && / pv /.test(l));
      const last = infos[infos.length - 1] || "";
      const m = last.match(/score (cp|mate) (-?\d+)/);
      const cp = !m ? 0 : m[1] === "cp" ? Number(m[2]) : (Number(m[2]) > 0 ? 10000 : -10000) - Number(m[2]);
      return { cp, best: out.match(/bestmove (\S+)/)[1] };
    },
    quit() { sf.stdin.write("quit\n"); },
  };
}

const kind = (cp) => (cp >= 250 ? 1 : cp <= -250 ? -1 : 0);       // won, drawn or lost, for the side to move

async function check(course, sf) {
  for (const chapter of course.chapters) for (const line of chapter.lines) {
    const me = line.as || course.side;
    const board = line.fen ? new Chess(line.fen) : new Chess();
    const flags = [];
    for (const [i, m] of line.moves.entries()) {
      const before = board.fen();
      const mine = board.turn() === me;
      board.move(m.san);
      if (!mine && !line.fen && i < 6) continue;             // the first opponent moves are a given
      const pre = await sf.score(before);
      const post = board.isCheckmate() ? { cp: -10000 } : board.isDraw() ? { cp: 0 } : await sf.score(board.fen());
      const label = `${m.san}`;
      if (line.fen) {                                         // endgames: the result must stay the same
        if (mine && kind(-post.cp) < kind(pre.cp)) flags.push(`${label} throws away the result (${pre.cp} -> ${-post.cp}, best ${pre.best})`);
        if (!mine && kind(-post.cp) < kind(pre.cp)) flags.push(`  [opp ${label} gives up the result]`);
        for (const uci of m.also || []) {
          const t = new Chess(before); t.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
          const alt = t.isCheckmate() ? { cp: -10000 } : t.isDraw() ? { cp: 0 } : await sf.score(t.fen());
          if (kind(-alt.cp) < kind(pre.cp)) flags.push(`alternative ${uci} after ${label} is not as good`);
        }
        continue;
      }
      const loss = pre.cp - -post.cp;
      if (mine && loss > 45) flags.push(`${label} loses ${loss} (best ${pre.best}, ${pre.cp})`);
      if (!mine && loss > 120) flags.push(`  [opp ${label} drops ${loss}]`);
    }
    const end = board.isGameOver() ? null : await sf.score(board.fen());
    const forMe = end ? (board.turn() === me ? end.cp : -end.cp) : (board.isCheckmate() ? (board.turn() === me ? -10000 : 10000) : 0);
    console.log(`${flags.length ? "!!" : "ok"} ${chapter.title} | ${line.name} | ${line.moves.length} plies | end ${forMe}`);
    for (const f of flags) console.log("     " + f);
    if (!line.fen && forMe < -70) console.log("     end is bad for the learner");
  }
}

mkdirSync(OUT, { recursive: true });
const sf = CHECK ? engine() : null;
if (sf) await sf.init();
const index = [];
for (const file of readdirSync(SRC).filter((f) => f.endsWith(".txt")).sort()) {
  const course = build(parse(readFileSync(SRC + file, "utf8")));
  // The Courses page reads only this index: what it needs to show a card and count due lines.
  const all = course.chapters.flatMap((c) => c.lines);
  index.push({ id: course.id, title: course.title, side: course.side, group: course.group || "course", level: course.level,
    cover: course.cover, endgames: all.every((l) => l.fen) || undefined, lines: all.map((l) => l.id) });
  if (ONLY && course.id !== ONLY) continue;
  const lines = course.chapters.reduce((n, c) => n + c.lines.length, 0);
  console.log(`== ${course.id}: ${course.chapters.length} chapters, ${lines} lines`);
  if (sf) await check(course, sf);
  writeFileSync(OUT + course.id + ".json", JSON.stringify(course));
}
if (sf) sf.quit();
// Repertoires first (White, then Black), then the other courses, each in file order.
const rank = (c) => (c.group === "repertoire" ? (c.side === "w" ? 0 : 1) : 2);
index.sort((x, y) => rank(x) - rank(y));
writeFileSync(OUT + "index.json", JSON.stringify(index));
