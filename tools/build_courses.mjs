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
//   style: 70 65 40 attacker tactician   (optional: initiative, sharpness, simplifying 0-100 and the
//                                 styles it suits, as on the Profile page; for "For your style")
//   against: e4                  (optional, Black courses: the first move it answers)
//   feel: Open games, quick attacks   (optional: a few words on the games it gives)
//   teacher: capablanca          (optional: whose portrait teaches the course, a key of BOOKS in
//                                 principles.js; with "group: book" the course is listed under Books)
//   play: win                    (optional, endgame courses: after a line, "Play it out" against
//                                 the engine from the line's first position until it is won)
//   audio: bm_lewis              (optional, books: sections are read aloud from books/audio/<id>/<n>.mp3
//                                 and <n>.json, made by tools/book_audio.py with this voice)
//   order: 3                     (optional, books: place in the reading order of the Books page)
//   shelf: off                   (optional, books: off the Books page; the files stay so it can come back)
//   # Chapter title
//   ## Line title                (optional for lines from move 1: the opening name is used)
//   kind: Middlegame tactics     (optional: what the course card calls it; tactics courses
//                                 play from both sides and are checked move by move, see check())
//   fen: <position>              (optional: the line starts here instead of move 1)
//   rating: 1250                 (optional, after fen: how hard the line is, for the daily routine)
//   source: <where it is from>   (optional, after fen)
//   > The ideas of the chapter, in the coach's words (optional, under "# Chapter")
//   | A paragraph of the book's running text (optional, books only): under "# Chapter" it is
//                                 read before the examples, under "## Line" it leads into that example.
//   1. e4 c5 {a note on c5} 2. Nf3 ...
//   ... 6. Qc2 {note} <Bd3? Bf5 | Why 6.Bd3 is worse: what Black's Bf5 does.>
//   = The plan once the line is over: what you do next (optional, after the moves)
//   - Nf1 | why               (optional, after "="): the plan as steps, your moves played one
//   - ...Bxc6 | why             after another while the other side waits; "..." marks a reply of
//                               the other side that the steps expect. Learn walks you through them.
//   1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4? {why it is a mistake} 4. Nxe5 {how you punish it} ...
//                                (a mark on one of the other side's moves: a mistake they
//                                 often play. A chapter where every line has one is a
//                                 "punish their mistakes" chapter: each mistake is offered
//                                 on the main lines it leaves too. --check makes sure it costs
//                                 them, --punish checks only those chapters.)
// Lines are separated by a blank line. <...> after one of your moves is a
// tempting mistake in its place: the bad move, the moves that punish it, and
// after "|" the coach's why. --check makes sure the bad move really loses and
// that the punishment is what Stockfish plays.
//
// Each note gets drawings for the board (see drawings() below): arrows for the
// moves and squares it names, worked out from the position. A note can set its
// own instead, with the usual PGN marks: {Hit b7. [%cal Gb3b7] [%csl Yf7]}
// (G or B = an idea of the side that moved, R = an idea of the other side,
// X = a move of the other side's that it stops, drawn dashed, Y = a square that
// matters); [%csl -] = no drawings at all.
//
// Idea first (Sebastian, 2026-12-23: "I want that you know the theory behind it"):
//   {? The problem this move solves [%cal Gb1d2] [%csl Ye4] | a hint}  right BEFORE one of
// your moves: Learn shows the position with these marks and the problem (think), you find
// the move, and a wrong try gets the hint (optional, after "|"). Written once, it is asked
// the same way in every line that reaches that position and move.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { Chess } from "../chess.js";

const ROOT = new URL("..", import.meta.url).pathname;
const SRC = ROOT + "tools/courses/";
const OUT = ROOT + "courses/";
const CHECK = process.argv.includes("--check") || process.argv.includes("--bad") || process.argv.includes("--punish");
const BAD_ONLY = process.argv.includes("--bad");          // check only the tempting mistakes
const PUNISH_ONLY = process.argv.includes("--punish");    // check only the chapters of their mistakes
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
  let chapter = null, part = null, title = null, fen = null, as = null, buf = [], plan = null, steps = [], rating = null, source = null, read = [], after = [], puzzles = [], dia = null, test = false;
  const flush = () => {
    if (!buf.length) { title = null; fen = null; as = null; plan = null; steps = []; rating = null; source = null; read = []; after = []; puzzles = []; dia = null; test = false; return; }
    if (!chapter) throw new Error("line before any chapter");
    chapter.lines.push({ title, fen, as, text: buf.join(" "), plan, steps, rating, source, read, after, puzzles, dia, test });
    buf = []; title = null; fen = null; as = null; plan = null; steps = []; rating = null; source = null; read = []; after = []; puzzles = []; dia = null; test = false;
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith("//")) continue;
    let m;
    if ((m = line.match(/^(id|title|side|level|blurb|cover|group|kind|style|against|feel|teacher|play|unit|audio|shelf|order):\s*(.*)$/)) && !chapter) { course[m[1]] = m[2]; continue; }
    if (line.startsWith("## ")) { flush(); title = line.slice(3).trim(); continue; }
    // A long book: "part: Part I | 3 | Title" before a "# " opens a chapter of the book; the sections up to the next "part:" belong to it.
    if ((m = line.match(/^part:\s*(.*)$/))) { flush(); const [of, no, name] = m[1].split("|").map((x) => x.trim()); part = { of, no, title: name }; continue; }
    if (line.startsWith("# ")) { flush(); chapter = { title: line.slice(2).trim(), lines: [] }; if (part) { chapter.part = part; part = null; } course.chapters.push(chapter); continue; }
    if (line.startsWith(">") && chapter && !buf.length && !title) { chapter.about = ((chapter.about || "") + " " + line.slice(1).trim()).trim(); continue; }
    if (/^\|[_?]? /.test(line) && chapter) { (buf.length ? after : title ? read : (chapter.read ||= [])).push(line.slice(1)); continue; }
    if (/^!([!?])? /.test(line) && buf.length) { puzzles.push(line.slice(1)); continue; }
    if (/^test:\s*yes$/.test(line)) { test = true; continue; }      // this line is only there for its puzzles: the reading does not show it
    if (line.startsWith("- ") && buf.length) { steps.push(line.slice(2).trim()); continue; }
    if (line.startsWith("=") && buf.length) { plan = ((plan || "") + " " + line.slice(1).trim()).trim(); continue; }
    if ((m = line.match(/^fen:\s*(.*)$/))) { fen = m[1]; continue; }
    if ((m = line.match(/^as:\s*([wb])$/))) { as = m[1]; continue; }
    if ((m = line.match(/^rating:\s*(\d+)$/))) { rating = Number(m[1]); continue; }
    if ((m = line.match(/^source:\s*(.*)$/))) { source = m[1]; continue; }
    if ((m = line.match(/^dia:\s*(.*)$/))) { dia = m[1].trim().split(/\s+/).map((x) => x.split("@").map(Number)); continue; }      // the book's diagram numbers: "3@2" = diagram 3 is the position after 2 half-moves
    buf.push(line);
  }
  flush();
  return course;
}

// One piece of a book's running text: " words" a paragraph, "_ words" a principle the author
// stresses, "? <where> ; <moves> ; <caption>" a side line on its own small board. <where> is
// "@N" (after N half-moves of this example), a FEN, or either with " b"/" w" first for the side
// the board is seen from.
function bookItem(raw, where, start, moves, me) {
  const kind = raw[0], text = raw.slice(1).trim();
  if (kind === " ") return text;
  if (kind === "_") return { rule: text };
  let [at, line = "", cap = "", mark = ""] = text.split(";").map((x) => x.trim());
  let side = me;
  const m = at.match(/^([wb]) (.*)$/);
  if (m) { side = m[1]; at = m[2]; }
  let board;
  if (at.startsWith("@")) {
    if (!moves) throw new Error(`${where}: a side line in the chapter text needs a FEN`);
    board = new Chess(start);
    for (const mv of moves.slice(0, Number(at.slice(1)))) board.move(mv.san);
  } else if (!line) return mark ? { fen: at, moves: [], me: side, cap, mark } : { fen: at, moves: [], me: side, cap };      // a plain diagram (it may have no kings); mark: "lit d4 e5", "dot", "border"
  else board = new Chess(at);
  const fen = board.fen(), list = [];
  for (const tok of line.split(/\s+/).filter(Boolean)) {
    if (/^\d+\.+$/.test(tok)) continue;
    const san = tok.replace(/^\d+\.+/, "");
    let made; try { made = board.move(san); } catch (e) { made = null; }
    if (!made) throw new Error(`${where}: illegal ${san} in side line "${line}"`);
    if (san.endsWith("#") && !board.isCheckmate()) throw new Error(`${where}: ${san} is not mate in side line "${line}"`);
    list.push({ san: made.san, uci: made.from + made.to + (made.promotion || "") });
  }
  return mark ? { fen, moves: list, me: side, cap, mark } : { fen, moves: list, me: side, cap };
}

// The puzzles of a book, from this example after <at> half-moves, <n> half-moves long:
// "!! <at> <n> | question" : played on the board at the end of the chapter (answers may follow, they are kept but not shown)
// "!? <at> <n> | question | right answer | wrong answer ~ why not | ..." : multiple choice, in the reading at the end of its section
// "! <at> <n> | question | right answer | wrong answer ~ why not | ..." : kept in the file; shown only in a chapter without "!!" and "!?"
function bookPuzzle(raw, where, moves, start, me) {
  const kind = { "!": "play", "?": "ask" }[raw[0]], [head, q, ...opts] = raw.replace(/^[!?]/, "").split("|").map((x) => x.trim());
  const [at, n] = head.split(/\s+/).map(Number);
  if (!(at >= 0) || !(n > 0) || at + n > moves.length) throw new Error(`${where}: puzzle "${head}" does not fit the line`);
  if (!q || (kind !== "play" && opts.length < 2)) throw new Error(`${where}: puzzle "${head}" needs a question and answers`);
  if (kind === "play" && (start.split(" ")[1] === me) !== (at % 2 === 0)) throw new Error(`${where}: puzzle "${head}" does not start with your move`);
  return { at, n, q, ...(kind ? { k: kind } : {}), o: opts.map((t) => { const [text, s] = t.split("~").map((x) => x.trim()); return s ? { t: text, s } : { t: text }; }) };
}

function build(course) {
  const ids = new Set();
  if (course.cover) {                    // the board on the course card: a FEN, or moves from the start
    if (course.cover.includes("/")) course.cover = new Chess(course.cover).fen();
    else { const b = new Chess(); b.loadPgn(course.cover); course.cover = b.fen(); }
  }
  for (const chapter of course.chapters) {
    if (chapter.read) chapter.read = chapter.read.map((t) => bookItem(t, `${course.id}: "${chapter.title}"`, null, null, course.side));
    chapter.lines = chapter.lines.map((src) => {
      const board = src.fen ? new Chess(src.fen) : new Chess();
      const start = board.fen();
      const moves = [];
      let ask = null;                                    // "{? ...}": the problem of the next move
      for (const tok of src.text.match(/\{[^}]*\}|\([^)]*\)|<[^>]*>|[^\s{}()<>]+/g)) {
        if (tok.startsWith("{?")) { if (ask !== null) throw new Error(`${course.id}: two problems for one move in "${src.title || src.text.slice(0, 60)}"`); ask = tok.slice(2, -1); continue; }
        if (tok.startsWith("{")) { moves[moves.length - 1].note = tok.slice(1, -1).trim().replace(/\s+/g, " "); continue; }
        if (tok.startsWith("<")) { moves[moves.length - 1].bad = [...(moves[moves.length - 1].bad || []), badMove(course, src, moves[moves.length - 1], tok.slice(1, -1))]; continue; }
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
        // "6...Bg4?": a mistake of the other side's (a mark on one of their moves), which the line punishes.
        const raw = tok.replace(/^\d+\.+/, ""), mark = (raw.match(/[?!]+$/) || [""])[0], san = raw.slice(0, raw.length - mark.length);
        if (mark && !["?!", "?", "??"].includes(mark)) throw new Error(`${course.id}: mark ${mark} on ${san}: use ?!, ? or ??`);
        let made;
        try { made = board.move(san); } catch (e) { made = null; }
        if (!made) throw new Error(`${course.id}: illegal ${san} in "${src.title || src.text.slice(0, 60)}"`);
        if (san.endsWith("#") && !board.isCheckmate()) throw new Error(`${course.id}: ${san} is not mate in "${src.title}"`);
        if (san.endsWith("+") && !board.inCheck()) throw new Error(`${course.id}: ${san} is not check in "${src.title}"`);
        moves.push({ san: made.san, uci: made.from + made.to + (made.promotion || "") });
        if (ask !== null) { Object.assign(moves[moves.length - 1], problem(ask, made.before)); ask = null; }
        if (mark) {
          if (made.color === (src.as || course.side)) throw new Error(`${course.id}: ${san}${mark} is a move of yours: marks go on the other side's mistakes`);
          moves[moves.length - 1].mark = mark;
        }
        Object.defineProperty(moves[moves.length - 1], "fen", { value: made.before, enumerable: false });
      }
      if (ask !== null) throw new Error(`${course.id}: a problem with no move after it in "${src.title || src.text.slice(0, 60)}"`);
      if (!src.fen) {
        // The opening's name where a move gives the position one ("Ruy Lopez: Berlin Defense"), for the tree of replies.
        const b = new Chess();
        for (const m of moves) { b.move(m.san); const hit = NAMES.get(b.fen().split(" ").slice(0, 4).join(" ")); if (hit) m.op = hit.name; }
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
      if (src.plan) line.plan = planDrawings(board.fen(), src.as || course.side, src.plan, course.group === "book");
      if (src.steps.length) {
        if (!src.plan) throw new Error(`${course.id}: plan steps without a plan in "${name}"`);
        line.plan.steps = planSteps(`${course.id}: "${name}"`, board.fen(), src.as || course.side, src.steps, course.group === "book");
      }
      if (src.fen) line.fen = start;
      if (src.as && src.as !== course.side) line.as = src.as;
      if (src.rating) line.rating = src.rating;
      if (src.source) line.source = src.source;
      if (src.dia) { for (const [d, k] of src.dia) if (!(d > 0) || !(k >= 0) || k > moves.length) throw new Error(`${course.id}: "${name}": diagram ${d}@${k} does not fit the line`); line.dia = src.dia; }
      const where = `${course.id}: "${name}"`, me = src.as || course.side;
      if (src.read && src.read.length) line.read = src.read.map((t) => bookItem(t, where, start, moves, me));
      if (src.after && src.after.length) line.after = src.after.map((t) => bookItem(t, where, start, moves, me));
      if (src.puzzles && src.puzzles.length) line.puzzles = src.puzzles.map((t) => bookPuzzle(t, where, moves, start, me));
      if (src.test) line.test = true;
      return line;
    });
  }
  // A chapter of the other side's mistakes (every line has a marked move of theirs):
  // each mistake is also offered on the lines it leaves, at the move it replaces
  // ("If 6...Bg4?" while you learn the main line), as { id, at, san, mark }.
  const all = course.chapters.flatMap((c) => c.lines);
  for (const chapter of course.chapters) {
    chapter.punish = chapter.lines.length > 0 && chapter.lines.every((l) => l.moves.some((m) => m.mark)) || undefined;
    if (!chapter.punish) continue;
    for (const p of chapter.lines) {
      const at = p.moves.findIndex((m) => m.mark), start = p.fen || null;
      let hits = 0;
      for (const other of all) {
        if (other === p || (other.fen || null) !== start || other.moves.length <= at) continue;
        if (other.moves.some((m) => m.mark)) continue;
        if (other.moves[at].uci === p.moves[at].uci || !p.moves.slice(0, at).every((m, i) => m.uci === other.moves[i].uci)) continue;
        const list = (other.moves[at].off ||= []);
        if (!list.some((x) => x.uci === p.moves[at].uci)) { list.push({ id: p.id, san: p.moves[at].san, uci: p.moves[at].uci, mark: p.moves[at].mark }); hits += 1; }
      }
      if (!hits) console.log(`   (no main line reaches the mistake in ${p.name})`);
    }
  }
  // A move written about once is explained the same way in every line that reaches it.
  const said = new Map(), at = (m) => m.fen.split(" ").slice(0, 4).join(" ") + m.uci;
  for (const chapter of course.chapters) for (const line of chapter.lines) for (const m of line.moves) if (m.note && !said.has(at(m))) said.set(at(m), m.note);
  for (const chapter of course.chapters) for (const line of chapter.lines) for (const m of line.moves) if (!m.note && said.has(at(m))) m.note = said.get(at(m));
  // The same for tempting mistakes.
  const warned = new Map();
  for (const chapter of course.chapters) for (const line of chapter.lines) for (const m of line.moves) if (m.bad && !warned.has(at(m))) warned.set(at(m), m.bad);
  for (const chapter of course.chapters) for (const line of chapter.lines) for (const m of line.moves) if (!m.bad && warned.has(at(m))) m.bad = warned.get(at(m));
  // And for the problems before your moves.
  const asked = new Map();
  for (const chapter of course.chapters) for (const line of chapter.lines) for (const m of line.moves) if (m.think && !asked.has(at(m))) asked.set(at(m), m);
  for (const chapter of course.chapters) for (const line of chapter.lines) for (const m of line.moves) {
    const p = !m.think && asked.get(at(m));
    if (!p) continue;
    m.think = p.think;
    if (p.see) m.see = p.see;
    if (p.hint) m.hint = p.hint;
  }
  for (const chapter of course.chapters) for (const line of chapter.lines) for (const m of line.moves) {
    if (!m.note) continue;
    const { text, draw } = drawings(m.fen, m.uci, m.note, course.group === "book");
    m.note = text;
    if (draw.length) m.draw = draw;
  }
  return course;
}

// "<Bd3? Bf5 Qb3 | why>": a tempting move in place of `good`, the moves that
// punish it, and the coach's words on it.
function badMove(course, src, good, text) {
  const [movesText, ...whyParts] = text.split("|");
  const why = whyParts.join("|").trim().replace(/\s+/g, " ");
  const sans = movesText.trim().split(/\s+/).filter((t) => !/^\d+\.+$/.test(t)).map((t) => t.replace(/^\d+\.+/, ""));
  const where = `${course.id}: "${src.title || src.text.slice(0, 40)}"`;
  if (!why || sans.length < 2) throw new Error(`${where}: a mistake needs a bad move, the punishment and a why: <${text}>`);
  const b = new Chess(good.fen);
  const line = sans.map((san) => {
    let m; try { m = b.move(san.replace(/[?!]+$/, "")); } catch (e) { m = null; }
    if (!m) throw new Error(`${where}: illegal ${san} in <${text}>`);
    return { san: m.san, uci: m.from + m.to + (m.promotion || "") };
  });
  if (line[0].uci === good.uci) throw new Error(`${where}: the mistake ${line[0].san} is the course move`);
  const afterBad = new Chess(good.fen); afterBad.move(line[0].san);
  const { text: said, draw } = drawings(afterBad.fen(), line[1].uci, why, course.group === "book");
  const mark = (sans[0].match(/[?!]+$/) || ["?"])[0];
  if (!["?!", "?", "??"].includes(mark)) throw new Error(`${where}: mark ${mark} on ${sans[0]}: use ?!, ? or ??`);
  const out = { san: line[0].san, mark, uci: line[0].uci, line: line.slice(1), why: said };
  if (draw.length) out.draw = draw;
  return out;
}

// The plan at the end of a line, with arrows for the moves it names (yours in
// blue, the other side's in red) and rings for squares, or the note's own marks.
function planDrawings(fen, me, note, book = false) {
  const own = [];
  const text = note.replace(/\[%(cal|csl)\s+([^\]]*)\]/g, (all, kind, list) => {
    for (const item of list.split(",").map((x) => x.trim()).filter(Boolean)) own.push({ kind, item });
    return "";
  }).replace(/\s+/g, " ").trim();
  const other = me === "w" ? "b" : "w";
  if (own.length) { const draw = own.map(({ kind, item }) => (kind === "csl" ? `s:${item.slice(1)}` : `${item[0] === "R" ? other : me}:${item.slice(1)}`)); if (!book && draw.length > FEW) console.log(`   (a plan with ${draw.length} marks of its own, more than ${FEW}: "${text.slice(0, 50)}")`); return { text, draw }; }
  const turn = (side) => { const f = fen.split(" "); if (f[1] !== side) { f[1] = side; f[3] = "-"; } return f.join(" "); };
  const arrows = [], rings = [], seen = new Set(), named = [];
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if (/\binstead of\b/i.test(sentence)) continue;
    let gone = [];
    for (const hit of sentence.matchAll(/(\.\.\.)?\b([KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|[a-h][1-8])\b/g)) {
      const [, dots, tok] = hit, stop = book ? STOPS.test(sentence) : isStopped(sentence, hit.index, hit[0]);
      // "Bring the knight from d2 to f1 and g3": the way of the piece, not rings or a pawn move.
      const trip = !book && SQUARE.test(tok) && /\bfrom $/.test(sentence.slice(0, hit.index)) && sentence.slice(hit.index + tok.length).match(/^ to ([a-h][1-8])(?: and ([a-h][1-8]))?\b/);
      const walker = trip && new Chess(fen).get(tok);
      if (walker) {
        const stops = [tok, trip[1], trip[2]].filter(Boolean);
        for (let i = 1; i < stops.length; i += 1) named.push(`${walker.color}:${stops[i - 1]}${stops[i]}`);
        gone = [...gone, ...stops];
        continue;
      }
      if (gone.includes(tok)) { gone.splice(gone.indexOf(tok), 1); continue; }
      // "a knight on d5", "bring the knight to f3", "the e5 pawn": a square, not a pawn move.
      const place = !book && !dots && SQUARE.test(tok) && /\b(on|to|at|into|through|via|the|eyes|towards?|over|against|hits?|guards?|controls?|covers?|squares,?)\s$/i.test(sentence.slice(0, hit.index));
      const sides = place ? [] : dots ? ["b"] : !book && theirsStopped(sentence, hit.index) ? [other, me] : [me, other];
      let done = false;
      for (const side of sides) {
        const m = tryMove(turn(side), tok);
        if (m && !seen.has(m)) { seen.add(m); arrows.push(`${stop ? "x" : ""}${side}:${m}`); named.push(arrows[arrows.length - 1]); done = true; break; }
        if (m) { done = true; break; }
      }
      if (!done && !seen.has(tok.slice(-2))) { seen.add(tok.slice(-2)); rings.push(`s:${tok.slice(-2)}`); named.push(rings[rings.length - 1]); }
    }
  }
  // Two at most, in the order the plan names them (see FEW); books as before.
  if (!book) return { text, draw: named.slice(0, FEW) };
  const keep = arrows.slice(0, 3);
  return { text, draw: [...keep, ...rings.slice(0, Math.max(1, 4 - keep.length - 1))].slice(0, 4) };
}

// "- Nf1 | why" lines: the plan's moves one by one, the other side waiting
// (or replying, for a "...") in between. Each step keeps the position it is
// played from, with the mover to move, so the board can walk through them.
function planSteps(where, fen, me, list, book = false) {
  let pos = fen;
  return list.map((raw) => {
    const [mv, ...whyParts] = raw.split("|");
    const why = whyParts.join("|").trim().replace(/\s+/g, " ");
    const them = /^\d*\.\.\./.test(mv.trim());
    const san = mv.trim().replace(/^\d*\.+/, "");
    if (!why) throw new Error(`${where}: plan step ${san} needs a why: - ${raw}`);
    const side = them ? (me === "w" ? "b" : "w") : me;
    const f = pos.split(" ");
    if (f[1] !== side) { f[1] = side; f[3] = "-"; }
    const before = f.join(" ");
    let m = null, b;
    try { b = new Chess(before); m = b.move(san); } catch (e) { m = null; }
    if (!m) throw new Error(`${where}: plan step ${san} is not legal`);
    pos = b.fen();
    const uci = m.from + m.to + (m.promotion || "");
    const { text, draw } = drawings(before, uci, why, book);
    const out = { san: m.san, uci, why: text, fen: before };
    if (them) out.them = true;
    if (draw.length) out.draw = draw;
    return out;
  });
}

// ---------------------------------------------------------------- drawings
// What the board shows with a note, as short strings:
//   "w:g5f6"  an arrow for White's idea (b: for Black's)
//   "xb:c8f5" a dashed arrow: an idea of Black's that is stopped or not on yet
//   "s:e4"    a ring on a square that matters
// Worked out from the squares and moves the note names, and from what the
// moved piece now hits when the note talks about hitting or pinning.
const SQUARE = /^[a-h][1-8]$/;
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const STOPS = /\b(safe from|stop|stops|prevent|prevents|avoid|avoids|against|never|cannot|can't|no more|before|harder)\b/i;
const HITS = /\b(chase|chases|kick|hit|hits|attack|attacks|pin|pins|pressure|press|target|eyes|aim|aims|win|wins|threat)\b/i;
// Outside the books: is the move named at `at` of the sentence one that is stopped, or not on yet?
// The stop word stands before it ("Stop ...Bf5", "before ...e6") with no go word in between
// ("Stop Nb5 and prepare ...c5": ...c5 is on), or right after it ("...d5 is harder now").
const STOPPED = /\b(safe from|stops?|prevents?|avoids?|against|never|cannot|can't|hardly|no more|before)\b/gi, GOES = /\b(prepares?|ready|next|then|follows?|plays?|push|supports?)\b/i;
const AFTERWARDS = /^\S*(?: \S+){0,3} (never|cannot|can't|no longer|no more|harder|impossible)\b/i;
function isStopped(sentence, at, tok) {
  const before = sentence.slice(0, at), last = [...before.matchAll(STOPPED)].pop();
  if (last && !GOES.test(before.slice(last.index + last[0].length).replace(/^( \w+)? play\b/, ""))) return true;
  return AFTERWARDS.test(sentence.slice(at + tok.length).split(/[,;:]/)[0]);
}
// "Stop Ne5": the other side's move, also where a piece of yours could go there.
const theirsStopped = (sentence, at) => /\b(stops?|prevents?)\s+(\S+ (and|or) )?(\d+\.)?$/i.test(sentence.slice(0, at));
// What the moved piece now hits, as the words name it, first named first: next to a "hits" word,
// the kind ("Pin the bishop", "Hit the base of the chain", "keep the knight under attack"), the
// centre for a piece on d4, d5, e4 or e5 ("hits back in the centre"), and "Check" for the king.
// A kind tied to a square ("the c4 pawn", "the knight on d5") names that square, the kind the move
// took is gone, and the moved piece's own kind before the word is the piece itself ("The knight
// jumps in. It is hard to chase"). One arrow, two for a fork ("Fork the bishop and the knight").
const KIND = { p: /\b(pawns?|chain)\b/i, n: /\bknights?\b/i, b: /\bbishops?\b/i, r: /\brooks?\b/i, q: /\bqueens?\b/i, k: /(?!)/ };
const CENTRE = /\b(centre|center)\b/i, MIDDLE = ["d4", "d5", "e4", "e5"], FORK = /\b(fork|forks)\b/i;
const TIED = /\b[a-h][1-8][- ](pawn|knight|bishop|rook|queen|king)s?\b|\b(pawn|knight|bishop|rook|queen|king)s? on [a-h][1-8]\b/gi;
function hitsNamed(text, reach, made) {
  const blank = text.replace(TIED, (w) => " ".repeat(w.length)), spans = [];
  for (const h of text.matchAll(new RegExp(`${HITS.source}|${FORK.source}`, "gi"))) {
    const start = Math.max(0, h.index - 40, text.lastIndexOf(". ", h.index) + 1);
    const stop = Math.min(h.index + 48, ...[".", "!", "?", ";", ":"].map((c) => text.indexOf(c, h.index)).filter((i) => i >= 0));
    spans.push({ start, before: blank.slice(start, h.index), word: h.index, after: blank.slice(h.index, stop) });
  }
  const check = text.search(/\bchecks?\b/i);
  const at = (m) => {
    if (m.captured === "k") return check < 0 ? Infinity : check;
    if (m.captured === made.captured) return Infinity;
    let best = Infinity;
    for (const sp of spans) {
      const before = m.captured !== made.piece && sp.before.match(KIND[m.captured]), after = sp.after.match(KIND[m.captured]);
      const mid = MIDDLE.includes(m.to) && (sp.before + sp.after).match(CENTRE);
      if (before) best = Math.min(best, sp.start + before.index);
      if (after) best = Math.min(best, sp.word + after.index);
      if (mid) best = Math.min(best, sp.start + mid.index);
    }
    return best;
  };
  return reach.map((m) => ({ m, at: at(m) })).filter((x) => x.at < Infinity).sort((a, b) => a.at - b.at).slice(0, FORK.test(text) ? 2 : 1);
}

function flipTurn(fen) {
  const f = fen.split(" ");
  f[1] = f[1] === "w" ? "b" : "w";
  f[3] = "-";
  return f.join(" ");
}

function tryMove(fen, san) {
  try { const b = new Chess(fen); const m = b.move(san); return m ? m.from + m.to : null; } catch (e) { return null; }
}

// The PGN marks of a text ([%cal ...] [%csl ...]) as drawings, in their order, and the text
// without them. `mine` is the side whose idea G or B marks; [%csl -] alone: none at all.
function marks(text, mine) {
  const other = mine === "w" ? "b" : "w", draw = [];
  let none = false;
  const rest = text.replace(/\[%(cal|csl)\s+([^\]]*)\]/g, (all, kind, list) => {
    for (const item of list.split(",").map((x) => x.trim()).filter(Boolean)) {
      if (item === "-") { none = true; continue; }
      const c = item[0], sq = item.slice(1);
      if (!/^[GBRXY]$/.test(c) || !/^([a-h][1-8]){1,2}$/.test(sq)) throw new Error(`bad mark ${item} in "${text.slice(0, 60)}"`);
      draw.push(kind === "csl" ? `s:${sq}` : c === "X" ? `x${other}:${sq}` : `${c === "R" ? other : mine}:${sq}`);
    }
    return "";
  }).replace(/\s+/g, " ").trim();
  return { text: rest, draw, own: none || draw.length > 0 };
}

// "{? problem [marks] | hint}" before a move from `before`: { think, see, hint }. The marks
// are the problem's own, as written (the builder says so when there are more than FEW), and
// never from the hint, which comes later.
function problem(raw, before) {
  const cut = raw.indexOf("|"), ask = cut < 0 ? raw : raw.slice(0, cut), hint = cut < 0 ? "" : raw.slice(cut + 1).replace(/\s+/g, " ").trim();
  const { text, draw } = marks(ask, before.split(" ")[1]);
  if (!text) throw new Error(`a problem without words before a move from ${before}`);
  if (draw.length > FEW) console.log(`   (a problem with ${draw.length} marks, more than ${FEW}: "${text.slice(0, 50)}")`);
  return hint ? { think: text, see: draw, hint } : { think: text, see: draw };
}

// Two marks at most on a board, in the order the words name them (Sebastian, 2026-12-24:
// "I think there's too many arrows now and sometimes a square will light up but it only
// gets mentioned way later"): a square named at the end of a long note stays dark. Books
// keep their own way (three, arrows first): the books are read along with a voice.
const FEW = 2;

function drawings(before, uci, note, book = false) {
  const board = new Chess(before);
  const mover = board.turn(), other = mover === "w" ? "b" : "w";
  const { text, draw: pinned, own } = marks(note, mover);
  const made = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || "q" });
  const after = board.fen(), to = made.to;
  // The note's own marks, as written: whoever pins three squares means all three (the builder says so).
  if (own) {
    if (!book && pinned.length > FEW) console.log(`   (a note with ${pinned.length} marks of its own, more than ${FEW}: "${text.slice(0, 50)}")`);
    return { text, draw: pinned };
  }
  // "The same idea as against 2.c3": a move of another opening, not of this board.
  // In a book, not Stockfish's better move (tools/engine_notes.py): it is not on the board.
  const words = book ? text.replace(/(?<=^|[.!?]\s)Stockfish\b.*?[.!?](?=\s|$)/g, (m) => " ".repeat(m.length)) : text.replace(/\b(?:as|like) (?:against|after) \d.*?(?=[,;:]|[.!?](?:\s|$)|$)/g, (m) => " ".repeat(m.length));
  // Every mark with the place in the text where it is named.
  const named = [], seen = new Set();
  const add = (v, at, ring = false) => { const k = v.replace(/^x/, ""); if (!seen.has(k)) { seen.add(k); named.push({ v, at, ring }); } };
  // Sentence by sentence, so "Stop ...Bf5" makes a dashed arrow.
  let offset = 0;
  for (const sentence of words.split(/(?<=[.!?])\s+/)) {
    const from = words.indexOf(sentence, offset);
    offset = from + sentence.length;
    if (/\binstead of\b/i.test(sentence)) continue;     // what is not played
    const re = /(\.\.\.)?\b([KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|[a-h][1-8])\b/g;
    for (const hit of sentence.matchAll(re)) {
      const [, dots, tok] = hit, at = from + hit.index;
      const stop = book ? STOPS.test(sentence) : isStopped(sentence, hit.index, hit[0]);
      if (SQUARE.test(tok)) {
        if (tok === to || tok === made.from) continue;           // the move itself is on the board already
        // "...b5": a pawn move of Black's.
        const push = dots && tryMove(mover === "b" ? flipTurn(after) : after, tok);
        if (push) { add(`${stop ? "x" : ""}b:${push}`, at); continue; }
        // A square: an arrow from the moved piece if it now covers or reaches it, else a ring.
        const covers = made.piece !== "k" && board.attackers(tok, mover).includes(to);
        const reaches = made.piece !== "k" && new Chess(flipTurn(after)).moves({ square: to, verbose: true }).some((m) => m.to === tok);
        if (covers || reaches) add(`${mover}:${to}${tok}`, at);
        else add(`s:${tok}`, at, true);
        continue;
      }
      // A move: whose? "...Bf5" is Black's. Otherwise the side that can play it.
      const tries = dots ? [["b", mover === "b" ? flipTurn(after) : after]] : [[mover, flipTurn(after)], [other, after]];
      if (!book && theirsStopped(sentence, hit.index)) tries.reverse();
      let done = false;
      for (const [side, fen] of tries) {
        const m = tryMove(fen, tok);
        if (m) { add(`${stop ? "x" : ""}${side}:${m}`, at); done = true; break; }
      }
      if (!done && tok.slice(-2) !== to) add(`s:${tok.slice(-2)}`, at, true);
    }
  }
  // "Hit", "pin", "pressure": what the moved piece now attacks. Outside the books one arrow, and
  // only at what the words name, where they name it (see hitsNamed).
  const word = words.match(HITS) || (!book && words.match(FORK));
  if (!named.some((n) => !n.ring) && word) {
    const reach = new Chess(flipTurn(after)).moves({ square: to, verbose: true }).filter((m) => m.captured);
    reach.sort((a, b) => VALUE[b.captured] - VALUE[a.captured]);
    if (book) for (const m of reach.slice(0, 2)) add(`${mover}:${to}${m.to}`, word.index);
    else for (const { m, at } of hitsNamed(words, reach, made)) add(`${mover}:${to}${m.to}`, at);
  }
  // One arrow per pawn: "...d6 or ...d5" shows the first.
  const pawns = new Set();
  const once = (v) => {
    if (v.startsWith("s:")) return true;
    const f = v.split(":")[1].slice(0, 2), piece = board.get(f);
    if (!piece || piece.type !== "p") return true;
    const hit = board.get(v.split(":")[1].slice(2, 4));
    if (!book && hit && hit.color !== piece.color) return true;   // what a pawn hits: a fork shows both
    if (pawns.has(f)) return false;
    pawns.add(f);
    return true;
  };
  if (book) {
    // Three marks at most, arrows first: more than that is noise on a phone.
    const keep = named.filter((n) => !n.ring).map((n) => n.v).filter(once).slice(0, 3), rings = named.filter((n) => n.ring).map((n) => n.v);
    return { text, draw: [...keep, ...rings.slice(0, Math.min(2, 3 - keep.length))] };
  }
  return { text, draw: named.sort((a, b) => a.at - b.at).map((n) => n.v).filter(once).slice(0, FEW) };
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
    if (PUNISH_ONLY && !chapter.punish) continue;
    const me = line.as || course.side;
    const board = line.fen ? new Chess(line.fen) : new Chess();
    const flags = [];
    for (const [i, m] of line.moves.entries()) {
      const before = board.fen();
      const mine = board.turn() === me;
      board.move(m.san);
      if (!mine && !line.fen && i < 6 && !m.mark) continue;  // the first opponent moves are a given
      if (BAD_ONLY && !(mine && m.bad) && !m.mark) continue;
      const pre = await sf.score(before);
      const post = board.isCheckmate() ? { cp: -10000 } : board.isDraw() ? { cp: 0 } : await sf.score(board.fen());
      const label = `${m.san}`;
      if (line.fen && course.kind && /tactics/i.test(course.kind)) {
        // Tactics: each move of yours must be Stockfish's choice or as good (a mate stays a mate).
        if (!mine) continue;
        const won = (cp) => cp >= 9000;
        if (won(pre.cp) && !won(-post.cp) && !board.isCheckmate()) flags.push(`${label} lets the mate go (best ${pre.best})`);
        else if (!won(pre.cp) && pre.cp - -post.cp > 80) flags.push(`${label} loses ${pre.cp - -post.cp} (best ${pre.best}, ${pre.cp})`);
        continue;
      }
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
      if (mine && loss > 45 && !BAD_ONLY) flags.push(`${label} loses ${loss} (best ${pre.best}, ${pre.cp})`);
      for (const bad of mine ? m.bad || [] : []) {
        // The bad move must cost at least 60cp more than the course move, and the
        // first punishing move must be Stockfish's choice or close to it.
        const t = new Chess(before); t.move(bad.san);
        const after = await sf.score(t.fen());
        const worse = -post.cp - -after.cp;
        const need = { "?!": 20, "?": 60, "??": 150 }[bad.mark];
        if (worse < need) flags.push(`mistake ${bad.san}${bad.mark} is only ${worse} worse than ${label} (needs ${need})`);
        else console.log(`     mistake ${bad.san}${bad.mark}: ${worse} worse than ${label}`);
        t.move(bad.line[0].san);
        const hit = t.isCheckmate() ? { cp: -10000 } : await sf.score(t.fen());
        const off = after.cp - -hit.cp;
        if (off > 50) flags.push(`after mistake ${bad.san}, ${bad.line[0].san} is ${off} short of ${after.best}`);
      }
      if (m.mark) {
        // Their marked mistake must really cost them: as much as one of yours would.
        const need = { "?!": 20, "?": 60, "??": 150 }[m.mark];
        if (loss < need) flags.push(`their mistake ${label}${m.mark} only costs ${loss} (needs ${need}, best ${pre.best})`);
        else console.log(`     their mistake ${label}${m.mark}: costs ${loss}`);
      } else if (!mine && loss > 120) flags.push(`  [opp ${label} drops ${loss}]`);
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
// "70 65 40 attacker tactician" -> {at: [70, 65, 40], fits: ["attacker", "tactician"]}
function styleOf(text) {
  if (!text) return undefined;
  const parts = text.trim().split(/\s+/);
  const at = parts.slice(0, 3).map(Number);
  if (at.length !== 3 || at.some((v) => !(v >= 0 && v <= 100))) throw new Error(`bad style: ${text}`);
  return { at, fits: parts.slice(3) };
}
const index = [], book = {};
for (const file of readdirSync(SRC).filter((f) => f.endsWith(".txt")).sort()) {
  const course = build(parse(readFileSync(SRC + file, "utf8")));
  // The Courses page reads only this index: what it needs to show a card and count due lines.
  const all = course.chapters.flatMap((c) => c.lines);
  const tactics = Boolean(course.kind && /tactics/i.test(course.kind));
  // "shelf: off" keeps a book's files but takes it off the Books page (it can come back by removing the line)
  if (course.shelf !== "off") index.push({ id: course.id, title: course.title, side: course.side, group: tactics ? "tactics" : course.group || "course", level: course.level,
    cover: course.cover, kind: course.kind, style: styleOf(course.style), against: course.against, feel: course.feel, teacher: course.teacher, order: course.order ? Number(course.order) : undefined, endgames: all.every((l) => l.fen) || undefined, lines: all.map((l) => l.id) });
  // The moves of each opening line, so your own games can be matched to the courses.
  const moves = all.filter((l) => !l.fen && !(l.as && l.as !== course.side)).map((l) => l.moves.map((m) => m.uci).join(" "));
  if (moves.length && course.group !== "book") book[course.id] = moves;   // a book's openings are examples, not a repertoire
  if (ONLY && course.id !== ONLY) continue;
  const lines = course.chapters.reduce((n, c) => n + c.lines.length, 0);
  console.log(`== ${course.id}: ${course.chapters.length} chapters, ${lines} lines`);
  if (sf) await check(course, sf);
  // A line's test of moves it never showed (an array on line.test) has no source here: keep the
  // one of the last build, by line id, so that a rebuild never drops it.
  if (existsSync(OUT + course.id + ".json")) {
    const kept = new Map();
    for (const c of JSON.parse(readFileSync(OUT + course.id + ".json", "utf8")).chapters || []) for (const l of c.lines || []) if (Array.isArray(l.test)) kept.set(l.id, l.test);
    for (const c of course.chapters) for (const l of c.lines) if (kept.has(l.id) && l.test === undefined) l.test = kept.get(l.id);
  }
  writeFileSync(OUT + course.id + ".json", JSON.stringify(course));
}
if (sf) sf.quit();
// Repertoires first (White, then Black), then the other courses, each in file order.
const rank = (c) => (c.group === "repertoire" ? (c.side === "w" ? 0 : 1) : c.group === "tactics" ? 2 : c.group === "book" ? 4 : 3);
// Books in reading order ("order: N"), books without one after them.
index.sort((x, y) => rank(x) - rank(y) || (x.group === "book" && y.group === "book" ? (x.order || 99) - (y.order || 99) : 0));
writeFileSync(OUT + "index.json", JSON.stringify(index));
writeFileSync(OUT + "book.json", JSON.stringify(book));
// The Road to 2000 puts the books on its way chapter by chapter: its list of chapters follows the books,
// and a chapter it names that is gone or renamed is said here (roaddata.js then wants the new title).
const road = await import("./build_road.mjs");
writeFileSync(OUT + "road.json", road.made());
for (const line of await road.problems()) console.log(`The road: ${line}`);
// Every course has a small page of its own for shared links and search engines.
await import("./build_pages.mjs");
