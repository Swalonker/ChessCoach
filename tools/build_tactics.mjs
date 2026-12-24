// Builds the tactics courses: tools/tactics/<theme>.mjs -> courses/tactics/<theme>.json,
// which tacticread.js shows page by page (Learn > Middlegame > a tactic).
//
//   node tools/build_tactics.mjs            all of them, with every check but the engine
//   node tools/build_tactics.mjs --engine [depth]   and Stockfish looks at every move you are asked to find,
//     and at the answer to every wrong one (ask.re, drawn as an arrow after a wrong move). Without it the
//     answers of the last build are kept: run it with the engine after a change to a line.
//
// A page of a chapter: { head, say, me (the side at the bottom, when it is not the chapter's),
//   setup (moves from the start position, not shown) or fen; without both it goes on from the page before,
//   play (moves that are shown one by one), draw, lane, heat ({ square: share }), ask }
// draw: "w:d1d7" an arrow of White ("b:" of Black), "xw:"/"xb:" dashed: a line or move that is only possible,
//   "yw:"/"yb:" dashed as well, from a square where the piece does not stand yet; "#1" behind it puts a number on it; "s:d4" a ring, "t:d4" on the target (red), "o:d4" on your own piece (blue).
// lane: "d1-d7" (or two of them) tints the squares of a line.
// ask: { tap: square } or { pick: [answers], right } or { play: the moves from yours on, their replies in between },
//   with yes, no (for play: { SAN: why, piece: another piece, "*": the rest }; "@2" behind a key: from your second move of
//   the line on, "Kxd8@2" exactly at your second move), also ({ SAN: why it is right as well }),
//   after (moves shown when it is solved), draw and lane (what is drawn then), soft (a question of ideas: the engine may like
//   other moves too, and the words for them do not call them bad).
// Words: at most 175 characters, so that they fit under the board on a phone;
//   [[book-nimzowitsch:105|My System]] is a link into a book of the site, [[https://...|a game]] one out of it.
import { spawn } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { Chess } from "../chess.js";

const ROOT = new URL("..", import.meta.url).pathname;
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const ENGINE = process.argv.includes("--engine"), DEPTH = Number(process.argv[process.argv.indexOf("--engine") + 1]) || 16;
const LONG = 175, HEAD = 34;

let bad = 0;
const jobs = [];                                     // what the engine is asked
const books = {};
const f = (sq) => "abcdefgh".indexOf(sq[0]), r = (sq) => Number(sq[1]);
const isSquare = (sq) => /^[a-h][1-8]$/.test(sq || "");
const uci = (m) => m.from + m.to + (m.promotion || "");
const plain = (t) => t.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, "$1");
const moveNo = (fen, san) => `${fen.split(" ")[5]}${fen.split(" ")[1] === "w" ? "." : "..."}${san}`;

function pieces(fen) {
  const out = {};
  fen.split(" ")[0].split("/").forEach((row, y) => { let x = 0; for (const ch of row) { if (/\d/.test(ch)) x += Number(ch); else { out["abcdefgh"[x] + (8 - y)] = ch; x += 1; } } });
  return out;
}
const between = (a, b) => {
  const dx = Math.sign(f(b) - f(a)), dy = Math.sign(r(b) - r(a)), out = [];
  if (!(f(a) === f(b) || r(a) === r(b) || Math.abs(f(a) - f(b)) === Math.abs(r(a) - r(b)))) return null;
  for (let x = f(a) + dx, y = r(a) + dy; x !== f(b) || y !== r(b); x += dx, y += dy) out.push("abcdefgh"[x] + y);
  return out;
};
const lane = (text, fail) => (text || "").split(" ").filter(Boolean).flatMap((part) => {
  const [a, b] = part.split("-"), mid = isSquare(a) && isSquare(b) ? between(a, b) : null;
  if (!mid) { fail(`lane ${part} is not a line`); return []; }
  return [a, ...mid, b];
});
// An arrow has to be true: a piece of that colour stands at its start (or has just come from there) and can go that way.
function checkDraw(list, fen, moved, fail) {
  const at = pieces(fen);
  for (const d of list || []) {
    const [kind, rest] = d.split(":"), v = rest.split("#")[0];
    if (["s", "t", "o"].includes(kind)) { if (!isSquare(v)) fail(`${d}: no such square`); continue; }
    const side = kind.slice(-1), dashed = kind[0] === "x", a = v.slice(0, 2), b = v.slice(2, 4);
    if (!/^[xy]?[wb]$/.test(kind) || !isSquare(a) || !isSquare(b)) { fail(`${d}: not a drawing`); continue; }
    if (kind[0] === "y") continue;
    const p = at[a] || (moved && moved.from === a && moved.to === b ? at[b] : null);
    if (!p) { if (!dashed) fail(`${d}: nothing stands on ${a}`); continue; }
    if ((p === p.toUpperCase()) !== (side === "w")) fail(`${d}: the piece on ${a} has the other colour`);
    const dx = Math.abs(f(a) - f(b)), dy = r(b) - r(a), t = p.toLowerCase(), up = side === "w" ? 1 : -1;
    const ok = t === "n" ? dx * Math.abs(dy) === 2 : t === "k" ? Math.max(dx, Math.abs(dy)) === 1 : t === "p" ? (dx <= 1 && dy === up) || (dx === 0 && dy === 2 * up)
      : t === "r" ? !dx || !dy : t === "b" ? dx === Math.abs(dy) : !dx || !dy || dx === Math.abs(dy);
    if (!ok) fail(`${d}: a ${t} does not go that way`);
    const mid = "rbq".includes(t) ? between(a, b) || [] : [];
    if (!dashed && mid.some((sq) => at[sq] && !(moved && sq === moved.to))) fail(`${d}: something stands in between (dash it)`);
    if (dashed && "rbq".includes(t) && !mid.some((sq) => at[sq])) notes.push(`dashed with nothing in between: ${d}`);
  }
}
let notes = [];
function checkWords(text, max, what, fail) {
  if (!text) return fail(`${what}: no words`);
  const words = plain(text);
  if (words.length > max) fail(`${what}: ${words.length} characters, at most ${max}: ${words}`);
  for (const [, ref] of text.matchAll(/\[\[([^|\]]+)\|/g)) {
    if (/^https:\/\//.test(ref)) continue;
    const [id, ch] = ref.split(":");
    try { books[id] = books[id] || JSON.parse(readFileSync(`${ROOT}courses/${id}.json`, "utf8")); } catch (err) { fail(`${what}: no book ${id}`); continue; }
    const c = books[id].chapters[Number(ch)];
    if (!c) fail(`${what}: ${id} has no chapter ${ch}`); else console.log(`    link: ${books[id].title}, "${c.title}"`);
  }
  if (/[—]|\.\.\.\./.test(words)) fail(`${what}: a dash`);
}

function build(course) {
  const out = { id: course.id, chapters: [] };
  for (const ch of course.chapters) {
    console.log(`${course.id} / ${ch.name}: ${ch.pages.length} pages`);
    let fen = START;
    const pages = ch.pages.map((p, i) => {
      const fail = (what) => { bad += 1; console.log(`  ✗ ${i + 1}. ${p.head}: ${what}`); };
      notes = [];
      const me = p.me || ch.me;
      const go = (from, sans) => {                    // plays SAN moves: [{ uci, san }], and the position after them
        if (!sans.length) return { list: [], fen: from };
        const b = new Chess(from), list = [];
        for (const san of sans) {
          let m = null;
          try { m = b.move(san); } catch (err) { m = null; }
          if (!m || m.san !== san) { fail(`${san} is ${m ? `written ${m.san}` : "not legal"} in ${b.fen()}`); break; }
          list.push({ uci: uci(m), san: m.san });
        }
        return { list, fen: b.fen() };
      };
      const sans = (t) => (t || "").split(" ").filter(Boolean);
      if (p.fen) fen = p.fen; else if (p.setup) fen = go(START, sans(p.setup)).fen;
      const page = { head: p.head, say: p.say, fen };
      if (p.me && p.me !== ch.me) page.me = p.me;
      const played = go(fen, sans(p.play));
      let label = "";
      if (played.list.length) {
        page.moves = played.list;
        const b = new Chess(fen);
        for (const m of played.list.slice(0, -1)) b.move(m.san);
        label = moveNo(b.fen(), played.list[played.list.length - 1].san);
      }
      // The heading of the bubble shows the last move of a game that began at the start position.
      if (label) page.move = label;
      if (played.list.length) fen = played.fen;
      const last = played.list.length ? { from: played.list[played.list.length - 1].uci.slice(0, 2), to: played.list[played.list.length - 1].uci.slice(2, 4) } : null;
      if (p.head.length > HEAD) fail(`the head has ${p.head.length} characters, at most ${HEAD}`);
      checkWords(p.say, LONG, "say", fail);
      checkDraw(p.draw, fen, last, fail);
      if (p.draw) page.draw = p.draw;
      if (p.lane) page.lane = lane(p.lane, fail);
      if (p.heat) page.heat = p.heat;
      if (p.ask) {
        const a = p.ask, ask = {}, before = fen;
        checkWords(a.yes, LONG, "yes", fail);
        ask.yes = a.yes;
        let end = fen, lastMove = null;
        if (a.tap) {
          if (!pieces(fen)[a.tap]) fail(`nothing stands on ${a.tap}`);
          checkWords(a.no, LONG, "no", fail);
          Object.assign(ask, { tap: a.tap, no: a.no });
        } else if (a.pick) {
          checkWords(a.no, LONG, "no", fail);
          if (!(a.right >= 0 && a.right < a.pick.length)) fail("no right answer");
          if (a.pick.some((x) => x.length > 16)) fail("an answer is too long for its button");
          Object.assign(ask, { pick: a.pick, right: a.right, no: a.no });
        } else if (a.play) {
          const line = go(fen, sans(a.play));
          if (new Chess(fen).turn() !== me) fail("it is not your move");
          ask.line = line.list;
          const own = (san, what) => { const g = go(fen, [san]); return g.list[0] ? g.list[0].uci : fail(`${what} ${san}`); };
          ask.no = {};
          for (const [san, why] of Object.entries(a.no || {})) {
            checkWords(why, LONG, `no ${san}`, fail);
            const [move, turn] = san.split("@");
            if (move === "*" || move === "piece") ask.no[san] = why;
            else if (!turn) ask.no[own(san, "no")] = why;
            else {                                     // a wrong move later in the line
              const at = go(before, line.list.slice(0, 2 * (turn - 1)).map((m) => m.san)), g = go(at.fen, [move]);
              if (g.list[0]) ask.no[`${g.list[0].uci}@${turn}`] = why;
            }
          }
          if (!ask.no["*"]) fail("no words for the other moves (*)");
          if (a.also) {
            ask.also = {};
            for (const [san, why] of Object.entries(a.also)) { checkWords(why, LONG, `also ${san}`, fail); ask.also[own(san, "also")] = why; }
          }
          end = line.fen;
          if (line.list.length) lastMove = line.list[line.list.length - 1];
          // The engine looks at every one of your moves of the line.
          const b = new Chess(before);
          line.list.forEach((m, k) => {
            if (k % 2 === 0) jobs.push({ at: `${ch.name} ${i + 1}. ${p.head}`, ask, step: k / 2, ideas: a.soft, soft: a.soft || k > 0, fen: b.fen(), want: m.uci, san: m.san, also: k ? {} : ask.also || {},
              no: Object.keys(ask.no).filter((x) => !/^(\*|piece)/.test(x) && Number(x.split("@")[1] || 1) === k / 2 + 1).map((x) => x.split("@")[0]) });
            b.move(m.san);
          });
        } else fail("no kind of question");
        if (a.after) {
          const more = go(end, sans(a.after));
          ask.after = more.list;
          if (a.pick) jobs.push({ at: `${ch.name} ${i + 1}. ${p.head}`, fen: before, look: ask.after[0].uci, san: ask.after[0].san });
          end = more.fen;
          if (more.list.length) lastMove = more.list[more.list.length - 1];
        }
        checkDraw(a.draw, end, lastMove ? { from: lastMove.uci.slice(0, 2), to: lastMove.uci.slice(2, 4) } : last, fail);
        if (a.draw) ask.draw = a.draw;
        if (a.lane) ask.lane = lane(a.lane, fail);
        page.ask = ask;
        fen = a.play || a.after ? end : fen;
      }
      for (const n of notes) console.log(`    ? ${i + 1}. ${p.head}: ${n}`);
      return page;
    });
    const { pages: _, ...rest } = ch;
    out.chapters.push({ ...rest, pages });
  }
  return out;
}

// ---- Stockfish
function engine() {
  const sf = spawn("/usr/games/stockfish");
  let buf = "", waiting = null;
  sf.stdout.on("data", (d) => { buf += d; if (waiting && waiting.test.test(buf)) { const w = waiting; waiting = null; const out = buf; buf = ""; w.done(out); } });
  const send = (cmd, until) => new Promise((done) => { waiting = until ? { test: until, done } : null; sf.stdin.write(cmd + "\n"); if (!until) done(""); });
  return {
    async init() { await send("uci", /uciok/); await send("setoption name Hash value 64"); await send("isready", /readyok/); },
    async score(fen, only = "", lines = 1, depth = DEPTH) {
      await send(`setoption name MultiPV value ${lines}`);
      await send(`position fen ${fen}`);
      const out = await send(`go depth ${depth}${only ? ` searchmoves ${only}` : ""}`, /bestmove \S+/);
      const got = [];
      for (const l of out.split("\n")) {
        const m = l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)/);
        if (m) got[Number(m[1]) - 1] = { cp: m[2] === "cp" ? Number(m[3]) : (Number(m[3]) > 0 ? 10000 : -10000) - Number(m[3]), move: m[4] };
      }
      return got.filter(Boolean);
    },
    quit() { sf.stdin.write("quit\n"); },
  };
}
async function ask(sf, job) {
  const lines = [], say = (ok, t) => { if (!ok) bad += 1; lines.push(`  ${ok ? "✓" : "✗"} ${t}`); };
  if (job.look) { const [a] = await sf.score(job.fen, job.look); const [best] = await sf.score(job.fen); return [`  . ${job.at}: ${job.san} ${a.cp} (best ${best.move} ${best.cp})`]; }
  const [a, b, c] = await sf.score(job.fen, "", 3), also = Object.keys(job.also);
  const own = a.move === job.want ? a : (await sf.score(job.fen, job.want))[0];
  const rest = [a, b, c].filter((x) => x && x.move !== job.want && !also.includes(x.move))[0];
  if (!job.ideas) job.re = await replies(sf, job, own.cp);
  const fine = a.cp - own.cp <= 40 && !(a.cp > 9000 && own.cp < 9000);
  say(fine, `${job.at}: ${job.san} ${own.cp}${a.move === job.want ? "" : ` (engine: ${a.move} ${a.cp})`}${rest ? `, next ${rest.move} ${rest.cp}` : ""}`);
  if (rest && own.cp - rest.cp < 80 && !(own.cp > 9000 && rest.cp < 9000)) lines.push(`    ! ${rest.move} is nearly as good, and would be called wrong`);
  for (const [k, what] of [...also.map((m) => [m, "also"]), ...job.no.map((m) => [m, "no"])]) {
    const s = (await sf.score(job.fen, k))[0], off = own.cp - s.cp;
    say(what === "also" ? off <= 150 : job.soft || off >= 60, `   ${what} ${k}: ${s.cp}`);
  }
  return lines;
}

// The answer to each move that is clearly worse than the right one, when you can see on the board what it does:
// it takes, gives check, or the king or queen gets away. "<your move><the answer>", one after the other.
async function replies(sf, job, best) {
  const out = [];
  for (const m of new Chess(job.fen).moves({ verbose: true })) {
    if (uci(m) === job.want || job.also[uci(m)]) continue;
    const b = new Chess(job.fen);
    b.move(m);
    if (b.isGameOver()) continue;
    const [top] = await sf.score(b.fen(), "", 1, 11);
    if (!top || best + top.cp < 100) continue;
    const answer = b.move({ from: top.move.slice(0, 2), to: top.move.slice(2, 4), promotion: top.move[4] });
    if (answer.captured || /[+#]/.test(answer.san) || "kq".includes(answer.piece)) out.push(uci(m) + top.move);
  }
  return out.join(" ");
}
// What the last build said about the same move in the same position.
function kept(id) {
  const old = {};
  try {
    for (const ch of JSON.parse(readFileSync(`${ROOT}courses/tactics/${id}.json`, "utf8")).chapters) for (const p of ch.pages) {
      if (!p.ask || !p.ask.re) continue;
      const b = new Chess(p.fen);
      for (const m of p.moves || []) b.move(m.san);
      p.ask.line.forEach((m, k) => { if (k % 2 === 0) old[`${b.fen()} ${m.uci}`] = p.ask.re[k / 2]; b.move(m.san); });
    }
  } catch (err) { /* the first build */ }
  return old;
}

mkdirSync(`${ROOT}courses/tactics`, { recursive: true });
const courses = [];
for (const name of readdirSync(`${ROOT}tools/tactics`).filter((n) => n.endsWith(".mjs"))) {
  const from = jobs.length, course = build((await import(`./tactics/${name}`)).default), old = kept(course.id);
  for (const job of jobs.slice(from)) if (job.ask) job.re = old[`${job.fen} ${job.want}`];
  courses.push(course);
}
if (ENGINE && !bad) {
  const out = [], queue = jobs.map((job, i) => [i, job]);
  await Promise.all(Array.from({ length: 4 }, async () => {
    const sf = engine();
    await sf.init();
    for (let x = queue.shift(); x; x = queue.shift()) out[x[0]] = await ask(sf, x[1]);
    sf.quit();
  }));
  console.log(out.flat().join("\n"));
}
for (const { ask: a, step, re, ideas } of jobs) if (a && !ideas && re !== undefined) { a.re = a.re || []; a.re[step] = re; }
const without = jobs.filter((job) => job.ask && !job.ideas && job.re === undefined).length;
if (without) console.log(`${without} moves without the answers to the wrong ones: run it with --engine`);
for (const course of courses) {
  const text = JSON.stringify(course);
  if (!bad) writeFileSync(`${ROOT}courses/tactics/${course.id}.json`, text);
  console.log(`${course.id}: ${course.chapters.reduce((n, c) => n + c.pages.length, 0)} pages, ${Math.round(text.length / 1024)} KB`);
}
console.log(bad ? `${bad} problems` : "all good");
process.exit(bad ? 1 : 0);
