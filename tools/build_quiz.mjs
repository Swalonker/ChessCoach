// Builds courses/quiz/<course id>.json from the hand-written questions in tools/quiz/.
//
//   node tools/build_quiz.mjs            build every quiz
//   node tools/build_quiz.mjs --check    also check the move questions with Stockfish
//
// One file per course (tools/quiz/<course id>.txt), questions separated by a
// blank line:
//
//   @ 1. e4 e5 2. Nf3 Nc6 3. Bb5          the position on the board (the last move is lit);
//                                         "@ -" for a question without a board
//   ? Why does the bishop go to b5?       the question
//   + It hits the knight that guards e5   the right answer (one)
//   - It pins the knight to the king | The d7 pawn is still there, so nothing is pinned.
//                                         a wrong answer; after "|" what the coach says when it is picked
//   ! The coach's why, shown with the answer.
//   draw: w:b5c6 s:e5                     (optional) drawings with the question, as in the courses:
//                                         w:/b: an arrow of White/Black, xw:/xb: dashed, s: a ringed square
//   after: w:b5c6 s:e5                    (optional) drawings with the answer (else the same as draw)
//
// An answer that is a legal move in the position ("+ d4") is shown as a move
// ("4.d4") and drawn on the board once you have answered. An answer that starts
// with "#" is a small board: "+ # 1. d4 d5 2. Bf4" (which position is ...?).
//
// Every position must come up in a line of the course, so a question belongs
// to a line and a chapter: it is asked after you learn that line, and the quiz
// asks the questions of lines you know first. "free" on its own row lifts that.
import { mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { Chess } from "../chess.js";

const ROOT = new URL("..", import.meta.url).pathname;
const SRC = ROOT + "tools/quiz/";
const COURSES = ROOT + "courses/";
const OUT = COURSES + "quiz/";
const CHECK = process.argv.includes("--check");
const DEPTH = Number(process.argv.find((a) => a.startsWith("--depth="))?.slice(8) || 16);
const MARK = /^(x?[wb]:[a-h][1-8][a-h][1-8]|s:[a-h][1-8])$/;

function position(text, where) {
  const b = new Chess();
  const ucis = [];
  for (const tok of text.split(/\s+/).filter(Boolean)) {
    if (/^\d+\.+$/.test(tok)) continue;
    let made;
    try { made = b.move(tok.replace(/^\d+\.+/, "")); } catch (e) { made = null; }
    if (!made) throw new Error(`${where}: illegal ${tok} in "${text}"`);
    ucis.push(made.from + made.to + (made.promotion || ""));
  }
  return { fen: b.fen(), ucis };
}

const numbered = (fen, san) => `${fen.split(" ")[5]}${fen.split(" ")[1] === "w" ? "." : "..."}${san}`;

function marks(text, where) {
  const list = text.trim().split(/\s+/).filter(Boolean);
  for (const m of list) if (!MARK.test(m)) throw new Error(`${where}: bad drawing ${m}`);
  return list;
}

function parse(file) {
  const text = readFileSync(SRC + file, "utf8");
  let course = null;
  const blocks = [];
  let cur = null;
  for (const raw of text.split("\n")) {
    const row = raw.trim();
    if (!row) { cur = null; continue; }
    if (row.startsWith("//")) continue;
    if (row.startsWith("course:")) { course = row.slice(7).trim(); continue; }
    if (!cur) { cur = { rows: [] }; blocks.push(cur); }
    cur.rows.push(row);
  }
  if (!course) throw new Error(`${file}: no course`);
  return { course, blocks };
}

function build(file) {
  const { course: id, blocks } = parse(file);
  const course = JSON.parse(readFileSync(`${COURSES}${id}.json`, "utf8"));
  const lines = course.chapters.flatMap((c, ch) => c.lines.filter((l) => !l.fen).map((l) => ({ id: l.id, ch, ucis: l.moves.map((m) => m.uci) })));
  const seen = new Set();
  const out = [];
  blocks.forEach((block, n) => {
    const where = `${id} #${n + 1}`;
    const q = { o: [] };
    let at = null, free = false, rights = 0;
    for (const row of block.rows) {
      const head = row[0], rest = row.slice(1).trim();
      if (row === "free") free = true;
      else if (row.startsWith("draw:")) q.draw = marks(row.slice(5), where);
      else if (row.startsWith("after:")) q.after = marks(row.slice(6), where);
      else if (head === "@") at = rest === "-" ? { fen: null, ucis: [] } : position(rest, where);
      else if (head === "?") q.q = rest;
      else if (head === "!") q.why = rest;
      else if (head === "+" || head === "-") {
        const [t, ...say] = rest.split("|");
        const opt = { t: t.trim() };
        if (say.length) opt.s = say.join("|").trim();
        if (head === "+") { rights += 1; q.o.unshift(opt); } else q.o.push(opt);
      } else throw new Error(`${where}: what is "${row}"?`);
    }
    if (!at) throw new Error(`${where}: no position (@)`);
    if (!q.q || !q.why) throw new Error(`${where}: needs a question (?) and a why (!)`);
    if (rights !== 1 || q.o.length < 2 || q.o.length > 4) throw new Error(`${where}: one right answer and one to three wrong ones`);
    if (at.fen) { q.fen = at.fen; if (at.ucis.length) q.last = at.ucis[at.ucis.length - 1]; }
    for (const opt of q.o) {
      if (opt.t.startsWith("#")) { opt.f = position(opt.t.slice(1), where).fen; delete opt.t; continue; }
      if (!at.fen) continue;
      const b = new Chess(at.fen);
      let made = null;
      try { made = b.move(opt.t); } catch (e) { made = null; }
      if (made) { opt.u = made.from + made.to + (made.promotion || ""); opt.t = numbered(at.fen, made.san); }
      else if (/^([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?|O-O(-O)?)[+#]?$/.test(opt.t)) throw new Error(`${where}: ${opt.t} is not a legal move here`);
    }
    if (q.o.some((o) => o.f) && !q.o.every((o) => o.f)) throw new Error(`${where}: boards and words mixed`);
    const key = at.ucis.join(" ");
    const home = lines.find((l) => l.ucis.slice(0, at.ucis.length).join(" ") === key);
    if (at.fen && !home && !free) throw new Error(`${where}: the position is in no line of the course: ${block.rows[0]}`);
    if (home && at.ucis.length) { q.line = home.id; q.ch = home.ch; }
    q.id = createHash("sha1").update(`${id}|${key}|${q.q}`).digest("hex").slice(0, 10);
    if (seen.has(q.id)) throw new Error(`${where}: the same question twice`);
    seen.add(q.id);
    out.push({ id: q.id, fen: q.fen, last: q.last, q: q.q, o: q.o, why: q.why, draw: q.draw, after: q.after, line: q.line, ch: q.ch });
  });
  return { id, side: course.side, questions: out };
}

// ---- Stockfish: in a move question the right move must be clearly the best of the answers.
function engine() {
  const sf = spawn("stockfish");
  let buf = "", waiting = null;
  sf.stdout.on("data", (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const row = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (waiting) waiting(row);
    }
  });
  const evaluate = (fen) => new Promise((resolve) => {
    let score = 0;
    waiting = (row) => {
      const m = row.match(/score (cp|mate) (-?\d+)/);
      if (m && row.includes(` depth `)) score = m[1] === "cp" ? Number(m[2]) : (Number(m[2]) > 0 ? 10000 : -10000);
      if (row.startsWith("bestmove")) { waiting = null; resolve(score); }
    };
    sf.stdin.write(`position fen ${fen}\ngo depth ${DEPTH}\n`);
  });
  return { evaluate, quit: () => sf.stdin.write("quit\n") };
}

const all = {};
let count = 0;
const sf = CHECK ? engine() : null;
for (const file of readdirSync(SRC).filter((f) => f.endsWith(".txt")).sort()) {
  const { id, questions } = build(file);
  all[id] = questions;
  count += questions.length;
  console.log(`== ${id}: ${questions.length} questions (${new Set(questions.map((q) => q.line).filter(Boolean)).size} lines)`);
  if (!sf) continue;
  for (const q of questions) {
    if (!q.o[0].u) continue;
    const scores = [];
    for (const o of q.o.filter((x) => x.u)) {
      const b = new Chess(q.fen);
      b.move({ from: o.u.slice(0, 2), to: o.u.slice(2, 4), promotion: o.u[4] });
      scores.push({ t: o.t, cp: b.isCheckmate() ? 10000 : -(await sf.evaluate(b.fen())) });
    }
    const [right, ...wrong] = scores;
    for (const w of wrong) if (right.cp - w.cp < 40) console.log(`   ? ${q.q}\n     ${right.t} ${right.cp} vs ${w.t} ${w.cp}`);
  }
}
if (sf) sf.quit();
mkdirSync(OUT, { recursive: true });
for (const file of readdirSync(OUT)) if (!all[file.replace(".json", "")]) rmSync(OUT + file);
for (const [id, questions] of Object.entries(all)) writeFileSync(`${OUT}${id}.json`, JSON.stringify(questions));
console.log(`${count} questions`);
