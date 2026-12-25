// The last look at every ending (Learn > Endgames > an ending > Test): tools/endtests/<id>.mjs
// -> courses/endtests/<id>.json, which tacticread.js shows one board at a time (endpath.js).
//
//   node tools/build_endtests.mjs [ids…] [--syzygy folder] [--depth 22] [--dry]
// checks and writes them. --syzygy: a folder with endgame tables, then the answers are exact for five
// men and fewer (see endtables.mjs); without the engine (--fast) only words, moves and drawings are
// checked and nothing is written. --dry: with the engine, but nothing is written.
//
// A test: { me, pages }, `me` = whose side is at the bottom. A page: { head, say, fen, me (if it is the
//   other side), play (moves shown first), draw, lane, truth, ask }.
// truth: "win", "draw" or "loss": what the position is worth for `me` when the question is asked. The
//   tables have to say the same, and every move that is shown or asked has to keep it, theirs too
//   (`slips`: moves in SAN that do not, when the words are about that).
// ask: { pick: [answers], right } or { tap: "f7" (or "f7 g7": any of them) } or { find: [squares], all of them }
//   or { play: your move, or your moves with the replies in between }, with
//   yes (the words when it is solved), no (pick, tap, find: one text; play: { SAN: why, "*": the rest };
//   a wrong pick ends the question, so its `no` says what is true and why, not a hint),
//   also (play: { SAN: why }, every other first move that keeps the truth), mate: n (your move has to be
//   the only one that mates in n), after (moves shown when it is solved), draw, lane.
// draw: "w:d1d7" an arrow of White, "b:" of Black, "x" in front = dashed (possible, or not yet), "y" in
//   front = dashed from a square where the piece does not stand yet; "s:d4" a ring, "o:d4" a blue one, "t:d4" a red one.
//   Only what the words name, two on a board at most (a row of rings, or a road of arrows, counts as one).
// Words: 175 characters a bubble, 34 a heading, 16 a button. How they should sound: tools/tactics/README.md.
import { cpus } from "node:os";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { Chess } from "../chess.js";
import { SCENARIOS } from "../endgames.js";
import { ENDLINES } from "../endlines.js";
import { END_CLASSICS } from "../endclassics.js";
import { MATE, engine, men, result } from "./endtables.mjs";

const ROOT = new URL("..", import.meta.url).pathname, FROM = `${ROOT}tools/endtests/`, TO = `${ROOT}courses/endtests/`;
const args = process.argv.slice(2), num = (flag, other) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : other);
const FAST = args.includes("--fast"), DRY = args.includes("--dry"), DEPTH = Number(num("--depth", 22)), TABLES = num("--syzygy", "");
const LONG = 175, HEAD = 34, MARKS = 2;
const known = SCENARIOS.map((s) => s.id), ids = args.filter((a) => known.includes(a));

let bad = 0;
const fail = (where, what) => { bad += 1; console.log(`  ✗ ${where}: ${what}`); };
const note = (where, what) => console.log(`  ? ${where}: ${what}`);
const isSquare = (sq) => /^[a-h][1-8]$/.test(sq || "");
const uciOf = (m) => m.from + m.to + (m.promotion || "");
const play = (b, uci) => b.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
const words = (t) => (t || "").split(" ").filter(Boolean);
const other = (c) => (c === "w" ? "b" : "w");
const VALUE = { win: 1, draw: 0, loss: -1 };

// ---- positions that are on the site already: the same one, its mirror image, or with the colours changed is no test
function shape(fen) {
  const [rows, turn] = fen.split(" "), wide = rows.split("/").map((r) => r.replace(/\d/g, (n) => ".".repeat(n)));
  const swap = (s) => s.replace(/[a-z]/gi, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()));
  const all = [];
  for (const [r, t] of [[wide, turn], [wide.map(swap).reverse(), other(turn)]]) all.push(`${r.join("/")} ${t}`, `${r.map((x) => [...x].reverse().join("")).join("/")} ${t}`);
  return all.sort()[0];
}
const seen = new Map();
const remember = (fen, where) => { const k = shape(fen); if (!seen.has(k)) seen.set(k, where); };
function follow(fen, sans, where) {
  try { const b = new Chess(fen); remember(fen, where); for (const m of sans) { b.move(m); remember(b.fen(), where); } } catch (err) { /* as far as it goes */ }
}
function walk(x, where) {                            // every position of a course or book
  if (!x || typeof x !== "object") return;
  const fen = [x.fen, x.start].find((v) => typeof v === "string" && /^[1-8a-z]+(\/[1-8a-z]+){7} [wb]/i.test(v));
  if (fen) follow(fen, (Array.isArray(x.moves) ? x.moves : []).map((m) => m.san || m), where);
  for (const v of Object.values(x)) walk(v, where);
}
for (const s of SCENARIOS) {
  remember(s.fen, `the ending ${s.id}`);
  if (ENDLINES[s.id]) follow(s.fen, words(ENDLINES[s.id].moves).map((u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })), `the idea of ${s.id}`);
  if (END_CLASSICS[s.id]) follow(END_CLASSICS[s.id].fen, words(END_CLASSICS[s.id].moves), `the famous game of ${s.id}`);
}
for (const f of readdirSync(`${ROOT}courses`).filter((n) => /^(book-)?endgame.*\.json$/.test(n))) walk(JSON.parse(readFileSync(`${ROOT}courses/${f}`, "utf8")), f);

// ---- words and drawings
const AMERICAN = /\b(center|centers|defense|offense|color|colors|colored|neighbor|gray)\b/i;
function checkWords(text, max, where) {
  if (!text) return fail(where, "no words");
  if (text.length > max) fail(where, `${text.length} characters, at most ${max}: ${text}`);
  if (/[—–]| - |\s{2}|\.\.\.\.|!/.test(text)) fail(where, `a dash, two spaces or an exclamation mark: ${text}`);
  if (AMERICAN.test(text)) fail(where, `British spelling: ${text}`);
}
const at = (sq) => ["abcdefgh".indexOf(sq[0]), Number(sq[1])];
function between(a, b) {
  const [f1, r1] = at(a), [f2, r2] = at(b), n = Math.max(Math.abs(f2 - f1), Math.abs(r2 - r1));
  if (f1 !== f2 && r1 !== r2 && Math.abs(f2 - f1) !== Math.abs(r2 - r1)) return null;
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => "abcdefgh"[f1 + Math.sign(f2 - f1) * (i + 1)] + (r1 + Math.sign(r2 - r1) * (i + 1)));
}
/** Can a piece of this kind go from one square to the other (a pawn: its road ahead, or what it attacks)? */
function goes(t, colour, a, b) {
  const [f1, r1] = at(a), [f2, r2] = at(b), df = Math.abs(f2 - f1), dr = r2 - r1, up = colour === "w" ? 1 : -1;
  if (t === "n") return df * Math.abs(dr) === 2;
  if (t === "k") return Math.max(df, Math.abs(dr)) === 1;
  if (t === "p") return df === 1 ? dr === up : !df && dr * up > 0;
  return t === "r" ? !df || !dr : t === "b" ? df === Math.abs(dr) : !df || !dr || df === Math.abs(dr);
}
function checkDraw(list, board, where, last = null) {
  const draw = list || [], figure = draw.every((d) => d[1] === ":" && "sto".includes(d[0])) || draw.every((d, i) => !i || d.slice(-4, -2) === draw[i - 1].slice(-2));
  if (draw.length > MARKS && !figure) fail(where, `${draw.length} drawings, at most ${MARKS}`);
  if (draw.length > 5) fail(where, `${draw.length} drawings`);
  for (const d of draw) {
    const m = d.match(/^(?:([xy]?)([wb]):([a-h][1-8])([a-h][1-8])|[sto]:([a-h][1-8]))$/);
    if (!m) { fail(where, `${d} is no drawing`); continue; }
    if (!m[2] || m[1] === "y") continue;
    const p = board.get(m[3]) || (last && last.from === m[3] && last.to === m[4] ? board.get(m[4]) : null);
    if (!p || p.color !== m[2]) { fail(where, `${d}: no piece of that colour stands on ${m[3]}`); continue; }
    if (!goes(p.type, p.color, m[3], m[4])) fail(where, `${d}: a ${p.type} does not go that way`);
    if (!m[1] && "rbqp".includes(p.type) && (between(m[3], m[4]) || []).some((sq) => board.get(sq) && !(last && sq === last.to))) fail(where, `${d}: something stands in between (dash it)`);
  }
}
const lane = (text, where) => words(text).flatMap((part) => {
  const [a, b] = part.split("-"), mid = isSquare(a) && isSquare(b) ? between(a, b) : null;
  if (!mid) { fail(where, `lane ${part} is not a line`); return []; }
  return [a, ...mid, b];
});

// ---- what an answer on a button says about the truth
const MEANS = [[/^(it |you |white |black )?wins?$/i, "win"], [/draws?$|^(it |you )?holds?$|^you catch it$/i, "draw"],
  [/^(it |you |white |black )?(loses|lose|is lost)$|^it queens$/i, "loss"]];
function meaning(text, me) {
  const hit = MEANS.find(([re]) => re.test(text));
  if (!hit) return null;
  const side = text.match(/^(white|black)/i);        // "Black wins" is a loss for White
  return side && side[1][0].toLowerCase() !== me && hit[1] !== "draw" ? (hit[1] === "win" ? "loss" : "win") : hit[1];
}

const jobs = [];                                     // what the engine is asked: { where, fen, kind, … }
function build(id, test) {
  const heads = new Set(), out = { id, name: "Test", me: test.me, pages: [] };
  if (!["w", "b"].includes(test.me)) fail(id, "me: whose side is at the bottom?");
  if (test.pages.length < 4 || test.pages.length > 6) fail(id, `${test.pages.length} pages, four to six`);
  test.pages.forEach((p, i) => {
    const where = `${id} ${i + 1}`, me = p.me || test.me, value = VALUE[p.truth];
    let b = null;
    try { b = new Chess(p.fen); } catch (err) { return fail(where, `${p.fen}: ${err.message}`); }
    const kings = ["w", "b"].map((c) => at(b.board().flat().find((x) => x && x.type === "k" && x.color === c).square));
    if (Math.max(Math.abs(kings[0][0] - kings[1][0]), Math.abs(kings[0][1] - kings[1][1])) < 2) fail(where, "the kings touch");
    if (b.isAttacked(b.board().flat().find((x) => x && x.type === "k" && x.color === other(b.turn())).square, b.turn())) fail(where, "the side that is not to move stands in check");
    if (value === undefined) fail(where, `truth: ${p.truth}`);
    if (heads.has(p.head)) fail(where, `the heading "${p.head}" twice`);
    heads.add(p.head);
    checkWords(p.head, HEAD, `${where} head`);
    checkWords(p.say, LONG, `${where} say`);
    const slips = new Set(p.slips || []);
    // Plays moves in SAN; each of them, theirs as well, has to keep the truth.
    const go = (sans) => sans.map((san) => {
      const fen = b.fen();
      let m = null;
      try { m = b.move(san); } catch (err) { m = null; }
      if (!m || m.san !== san) { fail(where, `${san} is ${m ? `written ${m.san}` : "not legal"} in ${fen}`); return null; }
      if (slips.has(san)) slips.delete(san); else jobs.push({ where, kind: "keep", fen: b.fen(), over: b.isGameOver() ? (b.isCheckmate() ? (b.turn() === me ? -1 : 1) : 0) : null, me, value, san });
      return { uci: uciOf(m), san };
    }).filter(Boolean);
    const page = { head: p.head, say: p.say, fen: p.fen };
    if (me !== test.me) page.me = me;
    const same = seen.get(shape(p.fen));
    if (same) fail(where, `this board is known already (${same})`);
    let last = null;
    if (p.play) {
      page.moves = go(words(p.play));
      last = page.moves.length ? { from: page.moves[page.moves.length - 1].uci.slice(0, 2), to: page.moves[page.moves.length - 1].uci.slice(2, 4) } : null;
    }
    const fen = b.fen();
    remember(fen, `test ${where}`);
    remember(p.fen, `test ${where}`);
    jobs.push({ where, kind: "truth", fen, me, value, truth: p.truth });
    checkDraw(p.draw, b, `${where} draw`, last);
    if (p.draw && p.draw.length) page.draw = p.draw;
    if (p.lane) page.lane = lane(p.lane, where);
    const a = p.ask || {}, ask = {};
    checkWords(a.yes, LONG, `${where} yes`);
    ask.yes = a.yes;
    if (a.play) {
      if (b.turn() !== me) fail(where, "it is not your move");
      const own = (san) => { const c = new Chess(fen); try { const m = c.move(san); if (m.san !== san) fail(where, `${san} is written ${m.san}`); return uciOf(m); } catch (err) { fail(where, `${san} is not legal in ${fen}`); return ""; } };
      ask.no = {};
      for (const [san, why] of Object.entries(a.no || {})) { checkWords(why, LONG, `${where} no ${san}`); ask.no[san === "*" ? "*" : own(san)] = why; }
      if (!ask.no["*"]) fail(where, "no words for the other wrong moves (*)");
      if (a.also) { ask.also = {}; for (const [san, why] of Object.entries(a.also)) { checkWords(why, LONG, `${where} also ${san}`); ask.also[own(san)] = why; } }
      const c = new Chess(fen);
      ask.line = go(words(a.play));
      ask.re = [];
      ask.line.forEach((m, k) => {
        if (k % 2 === 0) jobs.push({ where, kind: "find", fen: c.fen(), me, value, step: k / 2, want: m.uci, san: m.san, also: k ? [] : Object.keys(ask.also || {}), no: k ? [] : Object.keys(ask.no).filter((x) => x !== "*"), mate: a.mate ? a.mate - k / 2 : 0, ask });
        play(c, m.uci);
      });
    } else {
      checkWords(a.no, LONG, `${where} no`);
      ask.no = a.no;
      if (a.pick) {
        if (!(a.right >= 0 && a.right < a.pick.length)) fail(where, "no right answer");
        if (a.pick.length !== 2) fail(where, "two answers fit beside each other");
        for (const x of a.pick) if (x.length > 16) fail(where, `"${x}" is too long for a button`);
        const says = a.pick.map((x) => meaning(x, me));
        if (says.some(Boolean)) a.pick.forEach((x, k) => { if ((says[k] === p.truth) !== (k === a.right)) fail(where, `"${x}" does not go with truth: ${p.truth}`); });
        Object.assign(ask, { pick: a.pick, right: a.right });
      } else if (a.tap || a.find) {
        const all = a.find || words(a.tap);
        for (const sq of all) if (!isSquare(sq)) fail(where, `${sq}: no such square`);
        if (a.find && all.length < 2) fail(where, "find is for more than one square");
        Object.assign(ask, a.find ? { find: a.find } : { tap: a.tap });
      } else fail(where, "no question");
    }
    if (a.after) ask.after = go(words(a.after));
    const lastMove = [...(ask.line || []), ...(ask.after || [])].pop();
    checkDraw(a.draw, b, `${where} draw, solved`, lastMove ? { from: lastMove.uci.slice(0, 2), to: lastMove.uci.slice(2, 4) } : last);
    if (a.draw && a.draw.length) ask.draw = a.draw;
    if (a.lane) ask.lane = lane(a.lane, where);
    if (slips.size) fail(where, `slips that are not played: ${[...slips].join(" ")}`);
    page.ask = ask;
    out.pages.push(page);
  });
  return out;
}

// ---- the engine and the tables
/** Does the side to move mate in n moves at most? Every line, so for a few men and a small n. */
function mates(b, n) {
  for (const m of b.moves({ verbose: true })) { b.move(m); const yes = b.isCheckmate() || (n > 1 && !b.isGameOver() && b.moves({ verbose: true }).every((x) => { b.move(x); const y = mates(b, n - 1); b.undo(); return y; })); b.undo(); if (yes) return true; }
  return false;
}
/** What a position is worth for `me` (1, 0, -1), or null when it is not clear even after a deeper look. */
async function worth(sf, fen, me) {
  const b = new Chess(fen);
  if (b.isGameOver()) return b.isCheckmate() ? (b.turn() === me ? -1 : 1) : 0;
  const few = TABLES && men(fen) <= 5, sign = b.turn() === me ? 1 : -1;
  for (const depth of few ? [12] : [DEPTH, DEPTH + 10]) { const r = result((await sf.moves(fen, 1, "", depth))[0].cp); if (r !== null) return r * sign || 0; }
  return null;
}
const NAMES = { 1: "a win", 0: "a draw", "-1": "a loss" }, name = (v) => (v === null ? "not clear" : NAMES[v]);
async function look(sf, job) {
  const { where, fen, me, value } = job;
  if (job.kind === "truth") { const v = await worth(sf, fen, me); return v === value ? [] : [`${where}: truth is ${job.truth}, but this is ${name(v)} for ${me === "w" ? "White" : "Black"}: ${fen}`]; }
  if (job.kind === "keep") { const v = job.over !== null ? job.over : await worth(sf, fen, me); return v === value ? [] : [`${where}: ${job.san} makes it ${name(v)}: ${fen}`]; }
  // Your move: it keeps the truth, the ones in `also` too, and no other move does. Then the answer to every move that does not.
  const b = new Chess(fen), few = TABLES && men(fen) <= 5, list = await sf.moves(fen, b.moves().length, "", few ? 14 : DEPTH), out = [], re = [], good = [];
  for (const x of list) {
    const m = play(b, x.uci), over = b.isGameOver(), after = b.fen();
    let ok = over ? (b.isCheckmate() ? 1 : 0) : result(x.cp);
    if (ok === null) ok = -1 * (await worth(sf, after, other(me)));
    if (job.mate && ok === 1) ok = b.isCheckmate() || (job.mate > 1 && !over && b.moves({ verbose: true }).every((y) => { b.move(y); const z = mates(b, job.mate - 1); b.undo(); return z; })) ? 1 : 0.5;
    b.undo();
    const right = job.mate ? ok === 1 : ok === value;
    if (right) good.push(x.uci);
    if (right && x.uci !== job.want && !job.also.includes(x.uci)) out.push(`${where}: ${m.san} is right as well (move ${job.step + 1}): ${job.step ? "end the question before it" : "put it in also, or change the board"}: ${fen}`);
    if (!right && job.no.includes(x.uci) === false && ok === null) out.push(`${where}: ${m.san}: not clear`);
    if (right && job.no.includes(x.uci)) out.push(`${where}: ${m.san} is called wrong, but it is ${name(value)}`);
    if (!right && !over && x.pv[1] && ok !== 0.5) re.push(x.uci + await reply(sf, after, x.pv[1], few));
  }
  if (!good.includes(job.want)) out.push(`${where}: ${job.san} is not ${job.mate ? `mate in ${job.mate}` : name(value)}: ${fen}`);
  for (const u of job.also) if (!good.includes(u)) out.push(`${where}: ${u} in also is not ${job.mate ? `mate in ${job.mate}` : name(value)}`);
  job.ask.re[job.step] = re.join(" ");
  return out;
}
/** The answer to a wrong move: the engine's, by the tables; a pawn that could as well become a queen does. */
async function reply(sf, fen, first, few) {
  const [best] = await sf.moves(fen, 1, "", few ? 14 : DEPTH);
  const uci = result(best.cp) === null ? first : best.uci;
  if (!/[rbn]$/.test(uci.slice(4))) return uci;
  const [queen] = await sf.moves(fen, 1, `${uci.slice(0, 4)}q`, few ? 14 : DEPTH);
  return result(queen.cp) === result(best.cp) ? queen.uci : uci;
}

const want = ids.length ? ids : known, made = [];
for (const id of want) {
  if (!existsSync(`${FROM}${id}.mjs`)) { fail(id, "no test"); continue; }
  made.push(build(id, (await import(`./endtests/${id}.mjs`)).default));
}
if (!FAST) {
  const out = [], queue = jobs.map((job, i) => [i, job]);
  await Promise.all(Array.from({ length: Math.min(cpus().length, 4) }, async () => {
    const sf = await engine(TABLES, DEPTH).init();
    for (let x = queue.shift(); x; x = queue.shift()) out[x[0]] = await look(sf, x[1]);
    sf.quit();
  }));
  for (const line of out.flat()) { bad += 1; console.log(`  ✗ ${line}`); }
  if (!bad && !DRY) {
    mkdirSync(TO, { recursive: true });
    for (const test of made) writeFileSync(`${TO}${test.id}.json`, `${JSON.stringify(test)}\n`);
  }
}
for (const test of made) if (test.pages.every((p) => p.ask && p.ask.pick)) note(test.id, "only questions with two answers");
console.log(bad ? `${bad} problem(s)` : `all good: ${made.length} tests, ${made.reduce((n, t) => n + t.pages.length, 0)} boards${FAST ? ", not looked at by the engine" : ""}`);
process.exit(bad ? 1 : 0);
