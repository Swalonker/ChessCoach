// Is it true what the coach says? Lets him talk about the site's own puzzles and checks every sentence with a
// second pair of eyes: chess.js alone, which plays out every order of taking (facts.js looks at the best one only).
//
//   node tools/check_words.mjs [puzzles, 1000]
//
// Run it after a change to facts.js or to a sentence about a position in core.js or advice.js. A new sentence
// needs its line in CLAIMS below; one without a line is listed at the end, unchecked.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const V = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").match(/app\.js\?v=(\w+)/)[1];
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia = () => ({ matches: false });
const load = (name) => import(`${pathToFileURL(path.join(ROOT, name)).href}?v=${V}`);
const { observations, explain, ideaOf, slipOf } = await load("core.js");
const { moveTheme } = await load("advice.js");
const { Chess } = await load("chess.js");

// ------------------------------------------------------------------ the judge

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const TYPE = { pawn: "p", knight: "n", bishop: "b", rook: "r", queen: "q", king: "k" };
const copy = (board) => new Chess(board.fen(), { skipValidation: true });
const step = (uci) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

/** The pieces that give check to the side to move. */
function checkers(board) {
  if (!board.inCheck()) return [];
  const me = board.turn(), king = board.findPiece({ type: "k", color: me })[0];
  return board.attackers(king, me === "w" ? "b" : "w");
}

/** The same board with the other side to move, without the check that waits for its answer, but for the piece on `keep`. */
function flip(board, keep = "") {
  const next = copy(board);
  for (const square of checkers(board)) if (square !== keep) next.remove(square);
  const parts = next.fen().split(" ");
  parts[1] = parts[1] === "w" ? "b" : "w";
  parts[3] = "-";
  return new Chess(parts.join(" "), { skipValidation: true });
}

const takes = (board, square) => board.moves({ verbose: true }).filter((m) => m.to === square && m.captured && "nbr".indexOf(m.promotion || "q") < 0);

/** The points one capture wins when both sides go on taking on that square as long as it pays. */
function wins(board, move, depth = 0) {
  const next = copy(board);
  next.move(move);
  return VALUE[move.captured] + (move.promotion ? 8 : 0) - most(next, move.to, depth + 1);
}

/** The most the side to move can win on a square, 0 when it is better left alone. */
const most = (board, square, depth = 0) => (depth > 7 ? 0 : Math.max(0, ...takes(board, square).map((m) => wins(board, m, depth))));

/** What the piece on `from` wins on `square`. */
function winsWith(board, from, square) {
  const move = takes(board, square).find((m) => m.from === from);
  return move ? wins(board, move) : -99;
}

/** Can the piece on `square` be taken without anything taking back? */
const free = (board, move) => {
  const next = copy(board);
  next.move(move);
  return !takes(next, move.to).length;
};
const loose = (board, square) => takes(board, square).some((m) => free(board, m));

const cheaper = (board, taker, from, name, square) => takes(board, square).some((m) => m.from === from && m.piece === TYPE[taker]
  && VALUE[m.piece] < VALUE[TYPE[name]] && wins(board, m) > 0);

/** Every capture the other side threatens on `square`: [{board, move}]. A piece that gives check has a board of its own. */
const threats = (now, square) => [{ board: flip(now), only: "" }, ...checkers(now).map((only) => ({ board: flip(now, only), only }))]
  .flatMap(({ board, only }) => takes(board, square).filter((m) => !only || m.from === only).map((move) => ({ board, move })));
const lost = (now, square) => Math.max(0, ...threats(now, square).map(({ board, move }) => wins(board, move)));

function without(board, square) {
  const next = copy(board);
  next.remove(square);
  return next;
}

function matesIn([, n], at) {
  const end = copy(at.now);
  for (const uci of at.line) end.move(step(uci));
  return end.isCheckmate() && Math.ceil(at.line.length / 2) === Number(n);
}

// ------------------------------------------------- the sentences and their tests
// `at` is the position: now (you to move), best (the best move), after (after it), again (after it, and you to
// move once more), line (the moves of the puzzle).

const CLAIMS = [
  [/^Your (\w+) on \*\*(\w\d)\*\* is attacked and has no defender/, ([, , sq], at) => threats(at.now, sq).some(({ board, move }) => free(board, move))],
  [/^Your (\w+) on \*\*(\w\d)\*\* is attacked by a cheaper piece, the (\w+) on (\w\d)/, ([, name, sq, taker, from], at) => threats(at.now, sq).some(({ board }) => cheaper(board, taker, from, name, sq))],
  [/^Your (\w+) on \*\*(\w\d)\*\* is attacked more often/, ([, , sq], at) => lost(at.now, sq) > 0],
  [/^Your opponent's (\w+) on \*\*(\w\d)\*\* has no defender/, ([, , sq], at) => loose(at.now, sq)],
  [/^Your opponent's (\w+) on \*\*(\w\d)\*\* is worth more than your (\w+) on (\w\d)/, ([, name, sq, taker, from], at) => cheaper(at.now, taker, from, name, sq)],
  [/^Your opponent's (\w+) on \*\*(\w\d)\*\* is attacked more often/, ([, , sq], at) => most(at.now, sq) > 0],
  [/^Your opponent threatens checkmate/, (_, at) => flip(at.now).moves().some((san) => san.endsWith("#"))],
  [/^There is no check here and nothing to take/, (_, at) => !at.now.moves().some((san) => /[x+#]/.test(san))],

  [/Nothing can take back/, (_, at) => !takes(at.after, at.best.to).length],
  [/out of danger/, (_, at) => !takes(at.after, at.best.to).length && lost(at.now, at.best.from) > 0],
  [/saves your (\w+) on (\w\d)/, ([, , sq], at) => lost(at.now, sq) > 0 && most(at.after, sq) === 0],
  [/attacks the (\w+) on (\w\d)/, ([, , sq], at) => winsWith(at.again, at.best.to, sq) > 0, "best"],
  [/It is checkmate/, (_, at) => at.after.isCheckmate()],
  [/quiet move/, (_, at) => !/[x+#]/.test(at.best.san), "best"],
  [/checkmate in (\d)/, matesIn, "best"],

  // The review of a game: what the move before allowed.
  [/^\*\*\S+\*\* is checkmate/, (_, at) => at.after.isCheckmate(), "slip"],
  [/leads to checkmate in (\d)/, matesIn, "slip"],
  [/wins your (\w+) on (\w\d): nothing of yours protects it/, ([, name, sq], at) => at.best.to === sq && at.best.captured === TYPE[name] && free(at.now, at.best), "slip"],
  [/wins your (\w+) on (\w\d) for (?:a|the) (\w+)/, ([, name, , taker], at) => at.best.captured === TYPE[name] && at.best.piece === TYPE[taker] && wins(at.now, at.best) > 0, "slip"],
  [/wins your (\w+) on (\w\d): it is attacked more often/, ([, name, sq], at) => at.best.to === sq && at.best.captured === TYPE[name] && wins(at.now, at.best) > 0, "slip"],
  [/^After \*\*\S+\*\* you lose/, (_, at) => {
    const end = copy(at.now), me = end.turn();
    let points = 0;
    for (const uci of at.line) { const m = end.move(step(uci)); points += (m.color === me ? 1 : -1) * ((VALUE[m.captured] || 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0)); }
    return points >= 2;
  }, "slip"],
  [/^After \*\*\S+\*\* .*their (\w)-pawn becomes a (\w+)/, ([, file, name], at) => {
    const end = copy(at.now), me = end.turn(), made = at.line.map((uci) => end.move(step(uci))).filter((m) => m.promotion);
    return made.length > 0 && made.every((m) => m.color === me) && made[0].from[0] === file && made[0].promotion === TYPE[name];
  }, "slip"],

  [/is (?:also )?a fork: the \w+ attacks the (\w+) on (\w\d) and the (\w+) on (\w\d)/, ([, a, first, b, second], at) => {
    const hit = (name, sq) => (name === "king" ? at.after.isCheck() : winsWith(at.again, at.best.to, sq) > 0);
    return hit(a, first) && hit(b, second) && most(at.after, at.best.to) === 0;
  }],
  [/pins the (\w+) on (\w\d) to the king/, ([, , sq], at) => without(at.after, sq).isCheck()],
  [/pins the (\w+) on (\w\d) to the (\w+) on (\w\d)/, ([, , sq, , behind], at) => winsWith(without(at.again, sq), at.best.to, behind) > 0],
  [/is (?:also )?a skewer: the (\w+) on (\w\d) has to move/, ([, , sq], at) => at.after.moves({ verbose: true }).some((m) => m.from === sq)],
  [/you moved it to safety/, (_, at) => lost(at.now, at.best.from) > 0 && !takes(at.after, at.best.to).length],
  [/you take the (\w+) for free/, (_, at) => !takes(at.after, at.best.to).length],
];
// True at a glance, or a rule of thumb.
const KNOWN = /^You are in check|^You have \d+ (check|capture)|is pinned to your king|^Your king is still in the centre/;

// ------------------------------------------------------------------ the puzzles

const wanted = Number(process.argv[2]) || 1000;
const packs = fs.readdirSync(path.join(ROOT, "puzzles")).filter((name) => name.endsWith(".json")).sort();
const puzzles = [];
for (let round = 0; puzzles.length < wanted && round < 300; round++) {
  // One puzzle of every so many packs, so that a small run sees every theme too.
  const every = Math.max(1, Math.floor(packs.length / wanted));
  for (let i = round % every; i < packs.length && puzzles.length < wanted; i += every) {
    const pack = JSON.parse(fs.readFileSync(path.join(ROOT, "puzzles", packs[i]), "utf8"));
    const row = Array.isArray(pack) && pack[(i * 37 + round * 101) % pack.length];
    if (typeof row === "string") puzzles.push(row);
  }
}

const said = new Map(), unknown = new Map();
let wrong = 0;
function judge(kind, sentence, at) {
  const own = CLAIMS.filter(([words, , only]) => (!only || only === kind) && words.test(sentence));
  for (const [words, test] of own) {
    said.set(words, (said.get(words) || 0) + 1);
    if (test(sentence.match(words), at)) continue;
    wrong += 1;
    if (wrong <= 20) console.log(`NOT TRUE  ${sentence}\n          ${at.now.fen()}  best ${at.best.san}  line ${at.line.join(" ")}`);
  }
  if (own.length || kind !== "hint" || KNOWN.test(sentence)) return;
  const same = sentence.replace(/\*\*[^*]+\*\*/g, "…");
  unknown.set(same, (unknown.get(same) || 0) + 1);
}

let tried = 0;
for (const row of puzzles) {
  const [, start, moves] = row.split("|"), [before, ...line] = moves.split(" ");
  const now = new Chess(start);
  try { now.move(step(before)); } catch (err) { continue; }
  const best = now.moves({ verbose: true }).find((m) => m.from + m.to + (m.promotion || "") === line[0]);
  if (!best) continue;
  tried += 1;
  const after = copy(now);
  after.move(best);
  const at = { now, best, after, again: flip(after, best.to), line }, fen = now.fen(), me = now.turn();
  const phase = Number(fen.split(" ")[5]) <= 10 ? "Opening" : (fen.split(" ")[0].match(/[nbrq]/gi) || []).length <= 6 ? "Endgame" : "Middlegame";
  const puzzle = { fen, best: best.san, played: null, drop: 0, wp_before: 50, phase, best_pv: line.slice(0, 6),
    tag: /[x+#]/.test(best.san) ? "Missed tactic" : "Positional / other" };
  for (const note of observations(fen)) judge("hint", note, at);
  judge("best", explain(puzzle, {}, {}).best, at);
  judge("idea", ideaOf(puzzle, line).text, at);
  const theme = moveTheme(fen, best.san, me, phase, before);
  if (theme) judge("theme", theme.text, at);
  // The move that led to the puzzle, as a slip in a reviewed game: the puzzle is what it allowed.
  const answer = copy(now), sans = line.map((uci) => answer.move(step(uci)).san);
  judge("slip", slipOf({ fen_before: start, uci: before, best_san: "", best_line: [], eval_before: 0, eval_after: -300 }, { best_line: sans }, true).allows, at);
}

const sentences = [...said.values()].reduce((a, b) => a + b, 0);
for (const [words] of CLAIMS) console.log(String(said.get(words) || 0).padStart(6), words.source.replace(/\?:|\\w\\d|\(\\w\+\)|\\w\+|\\\*|[\\^()]/g, "").slice(0, 80));
for (const [sentence, n] of unknown) console.log(`Not checked, it has no line in CLAIMS (${n}): ${sentence}`);
console.log(`The coach's words: ${sentences} sentences about ${tried} positions, ${wrong} of them not true.`);
process.exit(wrong ? 1 : 0);
