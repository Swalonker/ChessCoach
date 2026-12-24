// Is it true what the coach says? Lets him talk about the site's own puzzles and checks every sentence with a
// second pair of eyes: chess.js alone, which plays out every order of taking (facts.js looks at the best one only).
//
//   node tools/check_words.mjs [puzzles, 1000] [slips.json, a file like tools/slips.json] [habits.json, a file like tools/habits.json]
//
// tools/slips.json has quiet slips from practice games and wrong moves on the lines of the courses and books, for the reasons no puzzle shows.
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

const played = (board, line) => line.reduce((end, uci) => { end.move(step(uci)); return end; }, copy(board));

/** What the side to move wins along a line and in the best exchange at its end, in points. A pawn that promotes stays a pawn. */
function along(board, line) {
  const end = copy(board), me = end.turn(), queens = new Set();
  let sum = 0;
  for (const uci of line) {
    const m = end.move(step(uci));
    if (m.captured) sum += (m.color === me ? 1 : -1) * (queens.has(m.to) ? 1 : VALUE[m.captured]);
    if (queens.delete(m.from) || m.promotion) queens.add(m.to);
    else queens.delete(m.to);
  }
  if (end.isCheckmate()) return sum;
  const targets = new Set(end.moves({ verbose: true }).filter((m) => m.captured && !queens.has(m.to)).map((m) => m.to));
  return sum + (end.turn() === me ? 1 : -1) * Math.max(0, ...[...targets].map((square) => most(end, square)));
}

/** What a slip of yours wins in all, and what the better line wins, in points (a mate: more than anything). */
const brings = (at) => (VALUE[at.slip.captured] || 0) - along(at.now, at.line);
const better = (at) => (played(at.from, at.plan).isCheckmate() ? 99 : along(at.from, at.plan));

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"], FILES = "abcdefgh", HOME = { w: "1", b: "8" };
/** "a rook and two pawns" in points. */
const worth = (words) => (words || "").split(/, | and /).filter(Boolean).reduce((sum, part) => {
  const [many, name] = part.split(" ");
  return sum + (Math.max(1, NUMBERS.indexOf(many)) * VALUE[TYPE[name.replace(/s$/, "")]]);
}, 0);
const mayCastle = (board, color) => (color === "w" ? /[KQ]/ : /[kq]/).test(board.fen().split(" ")[2]);
/** The knights and bishops of a side that have left their first rank, or with `home` those that have not. */
const minors = (board, color, home = false) => ["n", "b"].flatMap((type) => board.findPiece({ type, color })).filter((sq) => (sq[1] === HOME[color]) === home).length;
const jumps = (from) => [...FILES].flatMap((f) => [..."12345678"].map((r) => f + r))
  .filter((to) => Math.abs((FILES.indexOf(to[0]) - FILES.indexOf(from[0])) * (Number(to[1]) - Number(from[1]))) === 2).length;
const fromMiddle = (sq) => Math.max(Math.abs(FILES.indexOf(sq[0]) - 3.5), Math.abs(Number(sq[1]) - 4.5));

function matesIn([, n], at) {
  const end = copy(at.now);
  for (const uci of at.line) end.move(step(uci));
  return end.isCheckmate() && Math.ceil(at.line.length / 2) === Number(n);
}

// ---- your habits (habits.js): what a move does, said the way that file says it
const bare = (san) => san.replace(/[+#]$/, "");
const named = (board, san) => board.moves({ verbose: true }).find((m) => bare(m.san) === bare(san)) || null;
const made = (board, move) => { const next = copy(board); next.move(move); return next; };
const standing = (board, color, name) => board.findPiece({ type: TYPE[name], color });
/** The squares between two squares on one line, or null when they share none. */
function between(a, b) {
  const df = FILES.indexOf(b[0]) - FILES.indexOf(a[0]), dr = Number(b[1]) - Number(a[1]);
  if ((!df && !dr) || !(df === 0 || dr === 0 || Math.abs(df) === Math.abs(dr))) return null;
  const out = [];
  for (let f = FILES.indexOf(a[0]) + Math.sign(df), r = Number(a[1]) + Math.sign(dr); FILES[f] + r !== b; f += Math.sign(df), r += Math.sign(dr)) out.push(FILES[f] + r);
  return out;
}
/** Does the piece on `from` look along a free line at `front`, with `back` the next piece behind it? */
function inLine(board, from, front, back) {
  const near = between(from, front), far = between(front, back), all = between(from, back);
  if (!near || !far || !all || !all.includes(front)) return false;
  const piece = board.get(from).type, straight = from[0] === back[0] || from[1] === back[1];
  return (piece === "q" || piece === (straight ? "r" : "b")) && [...near, ...far].every((sq) => !board.get(sq));
}
/** What a move wins at least, whatever the answer: what it takes, less what the answer takes, and the best capture after that. It stops counting below `need`. */
function winsWhatever(board, move, need = 1) {
  const next = made(board, move), answers = next.moves({ verbose: true });
  let least = answers.length ? Infinity : 0;
  for (const answer of answers) {
    const then = made(next, answer), after = then.moves({ verbose: true }), targets = new Set(after.filter((m) => m.captured).map((m) => m.to));
    const mate = after.some((m) => made(then, m).isCheckmate());
    // A pawn that queens without taking is worth as much as it stays worth on that square.
    const queens = after.filter((m) => m.promotion === "q" && !m.captured).map((m) => 8 - most(made(then, m), m.to));
    least = Math.min(least, (VALUE[move.captured] || 0) - (VALUE[answer.captured] || 0) - (answer.promotion ? 8 : 0) + (mate ? 100 : Math.max(0, ...queens, ...[...targets].map((sq) => most(then, sq)))));
    if (least < need) break;
  }
  return least;
}
/** A board with the other side to move: without the pieces that give check, and once with each of them left to strike. */
const turned = (board) => [flip(board), ...checkers(board).map((only) => flip(board, only))];
/** The moves that a written move can be on a board: itself, or with `anyhow` every move of such a piece to that square. */
function meant(board, san, anyhow) {
  const moves = board.moves({ verbose: true }), exact = moves.filter((m) => bare(m.san) === bare(san));
  if (!anyhow || /^O-O/.test(san)) return exact;
  const piece = /^[NBRQK]/.test(san) ? san[0].toLowerCase() : "p", to = bare(san).replace(/=[NBRQ]$/, "").slice(-2);
  return moves.filter((m) => m.piece === piece && m.to === to);
}
/**
 * Is it true what habits.js says the side to move has on `board`? "**Qxe7** mate", "**Nc7+**, a fork of king and rook",
 * "**Rxe5 dxe5 Qxd8**, which takes your queen" (with the answer in the middle), "..., and mate next move" and so on.
 * `anyhow`: the same blow by such a piece from any square (was it there a move earlier, when the piece stood elsewhere?).
 */
function strikes(board, words, anyhow = false, least = 1) {
  const said = /^\*\*([^*]+)\*\*(?: (mate)|, (.+))$/.exec(words);
  if (!said) return false;
  const sans = said[1].split(" "), tail = said[2] || said[3], at = copy(board);
  if (anyhow && sans.length === 3) {
    // A line of three moves was there a move earlier only if it was forced then: the same check, by a piece that
    // could not just be taken, and its last move does what is said whatever the answer.
    const first = named(at, sans[0]);
    if (!first || first.san.includes("+") !== sans[0].includes("+")) return false;
    at.move(first);
    const answers = at.moves({ verbose: true });
    return most(at, first.to) === 0 && answers.length > 0 && answers.every((answer) => { const then = made(at, answer); return meant(then, sans[2], true).some((move) => does(then, move, tail, least)); });
  }
  for (const san of sans.slice(0, -1)) { const one = named(at, san); if (!one) return false; at.move(one); }
  return meant(at, sans[sans.length - 1], anyhow).some((move) => does(at, move, tail, least));
}
/** How much the move that is named wins whatever the answer (for "which wins material"). */
function amount(board, words) {
  const said = /^\*\*([^* ]+)\*\*/.exec(words), move = said && named(board, said[1]);
  return move ? winsWhatever(board, move, -Infinity) : 0;
}
function does(at, move, tail, least = 1) {
  const me = move.color, them = me === "w" ? "b" : "w", next = made(at, move), again = flip(next, move.to);
  if (tail === "mate") return next.isCheckmate();
  if (tail === "and mate next move") return !next.isCheckmate() && next.moves().length > 0
    && next.moves({ verbose: true }).every((answer) => { const then = made(next, answer); return then.moves({ verbose: true }).some((last) => made(then, last).isCheckmate()); });
  if (tail === "which wins material") return winsWhatever(at, move, least) >= least;
  let found = /^which takes (?:your|their) (\w+)$/.exec(tail);
  if (found) return move.captured === TYPE[found[1]] && wins(at, move) > 0;
  // The rest is done by the piece where it lands: it has to stay there. Not when taking it pays, nor when a piece that is worth no more can trade itself for it.
  const worth = VALUE[next.get(move.to).type];
  if (most(next, move.to) > 0 || takes(next, move.to).some((m) => m.piece !== "k" && VALUE[m.piece] <= worth)) return false;
  const hits = (name, sq) => (name === "king" ? checkers(next).includes(move.to) : winsWith(again, move.to, sq) > 0);
  found = /^a fork of (\w+) and (\w+)$/.exec(tail);
  if (found) return standing(next, them, found[1]).some((a) => hits(found[1], a) && standing(next, them, found[2]).some((b) => b !== a && hits(found[2], b)));
  const skewer = /^a skewer of (\w+) and (\w+)$/.exec(tail);
  found = skewer || /^which pins the (\w+) to the (\w+)$/.exec(tail);
  if (!found) return false;
  // A pin: the piece behind falls once the one in front is gone. A skewer: wherever the one in front goes, the one behind falls.
  // Either is the move's doing only when the piece did not hold the same two from where it stood.
  const falls = (front, back) => {
    if (!skewer) return found[2] === "king" ? without(next, front).attackers(back, me).includes(move.to) : winsWith(without(again, front), move.to, back) > 0;
    const away = next.moves({ verbose: true }).filter((m) => m.from === front);
    return next.attackers(front, me).includes(move.to) && away.length > 0 && away.every((m) => winsWith(made(next, m), move.to, back) > 0);
  };
  return standing(next, them, found[1]).some((front) => standing(next, them, found[2]).some((back) => inLine(next, move.to, front, back)
    && !inLine(at, move.from, front, back) && falls(front, back)));
}

// ------------------------------------------------- the sentences and their tests
// `at` is the position: now (you to move), best (the best move), after (after it), again (after it, and you to
// move once more), line (the moves of the puzzle). For a slip of yours in a review `now` comes after it, `best` is
// the answer, `from` is the position before it, `slip` the move and `plan` the line that was better.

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
  [/leads to checkmate in (\d+)/, matesIn, "slip"],
  [/wins your (\w+) on (\w\d): nothing of yours protects it/, ([, name, sq], at) => at.best.to === sq && at.best.captured === TYPE[name] && free(at.now, at.best), "slip"],
  [/wins your (\w+) on (\w\d) for (?:a|the) (\w+)/, ([, name, , taker], at) => at.best.captured === TYPE[name] && at.best.piece === TYPE[taker] && wins(at.now, at.best) > 0, "slip"],
  [/wins your (\w+) on (\w\d): it is attacked more often/, ([, name, sq], at) => at.best.to === sq && at.best.captured === TYPE[name] && wins(at.now, at.best) > 0, "slip"],
  [/takes back: you lose (.+) for (.+)\.$/, ([, name, took], at) => at.best.to === at.slip.to && worth(took) === VALUE[at.slip.captured] && worth(name) === VALUE[at.best.captured]
    && wins(at.now, at.best) > VALUE[at.slip.captured], "slip"],
  [/^After \*\*\S+\*\* you lose (.+?)(?: for (.+?))?(?:, and their \w-pawn becomes .+)?\.$/, ([, lose, get], at) => worth(lose) - worth(get) === along(at.now, at.line) - (VALUE[at.slip.captured] || 0) && worth(lose) > worth(get), "slip"],
  [/^You miss the chance to win (.+?)(?: for (.+))?\.$/, ([, win, give], at) => worth(win) - worth(give) === along(at.from, at.plan)
    && along(at.from, at.plan) > (VALUE[at.slip.captured] || 0) - along(at.now, at.line), "slip"],
  // A wrong try in a puzzle that is not over: it says that there is more, not what.
  [/^(?:After \*\*(\S+)\*\* nothing|Nothing) is won, and there is something to win here\.$/, ([, san], at) => (!san || at.best.san === san) && brings(at) <= 0 && better(at) > 0, "slip"],
  [/^That wins (.+?)(?: for (.+))?, but there is more to win\.$/, ([, win, give], at) => worth(win) - worth(give) === brings(at) && brings(at) > 0 && better(at) > brings(at), "slip"],
  [/^You miss checkmate(?: in (\d+))?\.$/, ([, n = 1], at) => played(at.from, at.plan).isCheckmate() && Math.ceil(at.plan.length / 2) === Number(n), "slip"],
  [/^You can no longer castle/, (_, at) => mayCastle(at.from, at.slip.color) && !mayCastle(at.now, at.slip.color) && !/^O-O/.test(at.slip.san), "slip"],
  [/so your king stays in the middle/, (_, at) => "cdef".includes(at.now.findPiece({ type: "k", color: at.slip.color })[0][0]), "slip"],
  [/^\*\*\S+\*\* attacks your (\w+) on (\w\d)/, ([, name, sq], at) => at.now.get(sq).type === TYPE[name] && winsWith(at.again, at.best.to, sq) > 0, "slip"],
  [/ on (\w\d), which has to move/, ([, sq], at) => at.line[1].startsWith(sq), "slip"],
  [/^Your (\w+) (?:comes out|moves again) while/, ([, name], at) => at.slip.piece === TYPE[name], "slip"],
  [/moves again while/, (_, at) => at.slip.from[1] !== HOME[at.slip.color], "slip"],
  [/while (.+?) still waits? at home/, ([, many], at) => minors(at.now, at.slip.color, true) === (many === "a knight or a bishop" ? 1 : NUMBERS.indexOf(many.split(" ")[0])), "slip"],
  [/brings no piece into the game/, (_, at) => at.slip.piece === "p", "slip"],
  [/opens the diagonal to your king and takes the best square from your knight/, (_, at) => {
    const home = HOME[at.slip.color], is = (sq, type) => { const p = at.now.get(sq); return p && p.color === at.slip.color && p.type === type; };
    return is(`e${home}`, "k") && is(`g${home}`, "n") && !at.now.get(home === "1" ? "f2" : "f7") && at.slip.to === (home === "1" ? "f3" : "f6");
  }, "slip"],
  [/^Taking on (\w\d) is right, but with the (\w+)(?: from (\w\d))?/, ([, sq, name, from], at) => {
    const move = copy(at.from).move(step(at.plan[0]));
    return at.slip.to === sq && Boolean(at.slip.captured) && move.to === sq && move.from !== at.slip.from && move.piece === TYPE[name] && (from ? move.from === from : move.piece !== at.slip.piece);
  }, "slip"],
  [/^On the edge, on (\w\d), your knight reaches only (\d) squares/, ([, sq, n], at) => at.slip.piece === "n" && at.slip.to === sq && "ah".includes(sq[0]) && jumps(sq) === Number(n), "slip"],
  [/^From (\w\d) your knight reaches (\d) squares, from (\w\d) it is (\d)/, ([, sq, n, other, more], at) => at.slip.piece === "n" && at.slip.to === sq && at.plan[0] === at.slip.from + other
    && jumps(sq) === Number(n) && jumps(other) === Number(more), "slip"],
  [/takes a pawn away from in front of your king/, (_, at) => {
    const king = at.now.findPiece({ type: "k", color: at.slip.color })[0], home = HOME[at.slip.color];
    return at.slip.piece === "p" && king[1] === home && Math.abs(Number(at.slip.from[1]) - Number(home)) === 1 && Math.abs(FILES.indexOf(king[0]) - FILES.indexOf(at.slip.from[0])) <= 1;
  }, "slip"],
  [/^In the endgame the king belongs in the middle/, (_, at) => at.slip.piece === "k" && at.from.get(at.plan[0].slice(0, 2)).type === "k" && fromMiddle(at.plan[0].slice(2, 4)) < fromMiddle(at.slip.to), "slip"],
  [/^After \*\*(\S+)\*\* (\S+) you have (\w+) pawns on the (\w)-file, one behind the other/, ([, reply, back, many, file], at) => {
    const board = copy(at.now), sans = at.line.slice(0, 2).map((uci) => board.move(step(uci)).san);
    return sans[0] === reply && sans[1] === back && board.findPiece({ type: "p", color: at.slip.color }).filter((sq) => sq[0] === file).length === NUMBERS.indexOf(many);
  }, "slip"],
  [/their (\w)-pawn gets to (\w\d), (one step|two steps) from promotion/, ([, file, sq, steps], at) => {
    const end = played(at.now, at.line), them = at.best.color, pawn = end.get(sq), ahead = (from) => (them === "w" ? 8 - Number(from[1]) : Number(from[1]) - 1);
    return sq[0] === file && pawn && pawn.type === "p" && pawn.color === them && ahead(sq) === (steps === "one step" ? 1 : 2)
      && !end.findPiece({ type: "p", color: at.slip.color }).some((from) => Math.abs(FILES.indexOf(from[0]) - FILES.indexOf(file)) <= 1 && ahead(from) < ahead(sq));
  }, "slip"],
  [/takes the (half-open|open) (\w)-file/, ([, kind, file], at) => {
    const pawns = (color) => at.after.findPiece({ type: "p", color }).filter((sq) => sq[0] === file).length;
    return at.best.piece === "r" && at.best.to[0] === file && !pawns(at.best.color) && (kind === "open") === !pawns(at.slip.color);
  }, "slip"],
  [/gets a rook in among your pawns/, (_, at) => at.best.piece === "r" && at.after.findPiece({ type: "p", color: at.slip.color }).filter((sq) => sq[1] === at.best.to[1]).length >= 2, "slip"],
  [/gives them a pawn in the centre/, (_, at) => at.best.piece === "p" && /^[de][45]$/.test(at.best.to), "slip"],
  [/brings their (\w+) to the middle of the board/, ([, name], at) => at.best.piece === TYPE[name] && fromMiddle(at.best.to) <= 1.5, "slip"],
  [/^They have (\w+) knights and bishops in the game, you have (\w+)/, ([, theirs, yours], at) => minors(at.after, at.best.color) === NUMBERS.indexOf(theirs)
    && minors(at.after, at.slip.color) === Math.max(0, NUMBERS.indexOf(yours)), "slip"],
  [/gets their king to safety and a rook into the game/, (_, at) => /^O-O/.test(at.best.san), "slip"],
  [/^The answer is \*\*(\S+)\*\*/, ([, san], at) => at.best.san === san, "slip"],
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

  // Your habits (habits.js), a moment of a game. `at`: earlier (before their last move), before (you to move), mine (your move),
  // then (after it), last (their move), reply (what they played then, or null). A threat is theirs on the board before
  // your move had they been to move; what a move "threatens" or "allows" was not there a move earlier (while they
  // stood in check nothing of yours was there: they had to answer the check).
  [/^(?:\*\*(\S+)\*\* threatens|They threaten) (.+)\.$/, ([, san, blow], at) => {
    const boards = turned(at.before);
    if (!boards.some((board) => strikes(board, blow))) return false;
    if (!san) return true;
    // "Wins material" was there a move earlier only when it won about as much then.
    const now = blow.endsWith("which wins material") ? Math.max(...boards.map((board) => amount(board, blow))) : 1;
    return san === at.last.san && !strikes(at.earlier, blow, true, Math.max(1, now - 1));
  }, "habit"],
  [/^(?:\*\*(\S+)\*\* allows|You have) (.+)\.$/, ([, san, blow], at) => strikes(at.before, blow) && (!san || (san === at.last.san && (at.earlier.inCheck() || !turned(at.earlier).some((board) => strikes(board, blow, true))))), "habit"],
  [/^You played \*\*(\S+)\*\*, and \*\*(\S+)\*\* followed\.$/, ([, san, next], at) => san === at.mine.san && Boolean(at.reply) && at.reply.san === next, "habit"],
  [/^You played \*\*(\S+)\*\*\. They could play \*\*(\S+)\*\*\.$/, ([, san, next], at) => san === at.mine.san && Boolean(named(at.then, next)), "habit"],
  [/^You played \*\*(\S+)\*\*\.$/, ([, san], at) => san === at.mine.san, "habit"],
  [/^\*\*(\S+)\*\* takes the (\w+) there\.$/, ([, san, name], at) => { const m = named(at.then, san); return Boolean(m) && m.to === at.mine.to && m.captured === TYPE[name] && wins(at.then, m) > 0; }, "habit"],
  [/^On (\w\d) the (\w+) runs into (.+)\.$/, ([, sq, name, blow], at) => at.mine.to === sq && at.then.get(sq).type === TYPE[name] && strikes(at.then, blow), "habit"],
  [/^The (\w+) guarded (\w\d)\. Now they have (.+)\.$/, ([, name, sq, blow], at) => at.mine.piece === TYPE[name] && at.before.attackers(sq, at.mine.color).includes(at.mine.from)
    && !at.then.attackers(sq, at.mine.color).includes(at.mine.to) && strikes(at.then, blow), "habit"],
  [/^The (\w+) stood in the way\. Now they have \*\*([^*]+)\*\*(.+)\.$/, ([, name, sans, tail], at) => {
    // One of their moves goes over the square your piece left.
    const board = copy(at.then), theirs = sans.split(" ").map((san) => { const m = named(board, san); if (m) board.move(m); return m; }).filter((m) => m && m.color !== at.mine.color);
    return at.mine.piece === TYPE[name] && strikes(at.then, `**${sans}**${tail}`) && theirs.some((m) => (between(m.from, m.to) || []).includes(at.mine.from));
  }, "habit"],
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
    if (wrong <= (Number(process.env.SHOW) || 20)) console.log(`NOT TRUE  ${sentence}\n          ${at.now.fen()}  best ${at.best.san}  line ${at.line.join(" ")}`);
  }
  if (own.length || (kind !== "hint" && kind !== "habit") || KNOWN.test(sentence)) return;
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
  judge("best", explain(puzzle).best, at);
  judge("idea", ideaOf(puzzle, line).text, at);
  const theme = moveTheme(fen, best.san, me, phase, before);
  if (theme) judge("theme", theme.text, at);
  // The move that led to the puzzle, as a slip in a reviewed game: the puzzle is what it allowed.
  slipped([start, before, "", line.join(" "), 0, -1000]);
}

/** A slip in a review: the position before it, the move, the better line, the line after it, and what the engine thought. */
function slipped([start, uci, plan, line, before, after]) {
  const from = new Chess(start), now = copy(from), slip = now.move(step(uci)), said = (board, ucis) => { const end = copy(board); return ucis.map((one) => end.move(step(one)).san); };
  const ucis = { plan: plan ? plan.split(" ") : [], line: line ? line.split(" ") : [] }, next = copy(now), best = ucis.line.length ? next.move(step(ucis.line[0])) : null;
  if (!best) return;
  const at = { from, slip, now, best, after: next, again: flip(next, best.to), ...ucis }, sans = said(from, ucis.plan);
  const tell = (mine, secret = false) => slipOf({ fen_before: start, uci, best_san: sans[0] || "", best_line: sans, eval_before: Number(before), eval_after: Number(after) },
    { best_line: said(now, ucis.line) }, mine, true, secret).allows;
  judge("slip", tell(true), at);
  // The same slip as a wrong try in a puzzle: true as well, and the right move stays a secret.
  const hint = tell(true, true);
  if (hint !== tell(true)) judge("slip", hint, at);
  if ((sans[0] !== best.san && hint.includes(`**${sans[0]}**`)) || /^You miss|is right, but with|, from \w\d it is|goes there/.test(hint)) {
    wrong += 1;
    console.log(`GIVES THE MOVE AWAY  ${hint}\n          ${start}  ${sans[0]}`);
  }
  // About the other side it says the same, with the words turned round.
  const round = { your: "their", their: "your", yours: "theirs", theirs: "yours", you: "they", they: "you", them: "you" };
  const turned = (text) => text.toLowerCase().replace(/\b(yours?|theirs?|you|they|them)\b/g, (word) => round[word]);
  if (turned(tell(true)).replace("gives they", "gives you") !== tell(false).toLowerCase().replace("gives them", "gives you")) {
    wrong += 1;
    console.log(`NOT THE SAME FOR THE OTHER SIDE  ${tell(true)}\n          ${tell(false)}`);
  }
}
for (const row of JSON.parse(fs.readFileSync(process.argv[3] || path.join(ROOT, "tools/slips.json"), "utf8"))) {
  slipped(row.split("|"));
  tried += 1;
}

// ------------------------------------------------------------------ your habits
// tools/habits.json: real moments from Lichess games (CC0) of every kind habits.js tells apart, a row each:
//   the position before their move|their move|your move|the engine's line after yours|the better line|your chances before|what it cost|tag|their next move
// habits.js says what stood on the board; each of its sentences is checked here.
const { momentOf, framesOf } = await load("habits.js");
const { gameMoves } = await load("position.js");
JSON.parse(fs.readFileSync(process.argv[4] || path.join(ROOT, "tools/habits.json"), "utf8")).forEach((row, i) => {
  const [start, last, uci, line, plan, chances, drop, tag, reply] = row.split("|");
  const earlier = new Chess(start), game = new Chess(start), lastMove = game.move(step(last)), before = copy(game), mine = game.move(step(uci)), then = copy(game);
  const answer = reply ? game.move(step(reply)) : null, better = plan ? plan.split(" ") : [];
  const record = { id: `habit${i}`, colour: mine.color === "w" ? "White" : "Black", result: "Loss", pgn: game.pgn(), mistakes: [] };
  const m = { id: `habit${i}`, move_no: before.moveNumber(), fen: gameMoves(record)[1].before, played: mine.san, best: better.length ? copy(before).move(step(better[0])).san : "",
    wp_before: Number(chances), drop: Number(drop), last_move: last, last_san: lastMove.san, best_pv: better, refutation: line ? line.split(" ") : [], tag };
  record.mistakes.push(m);
  const kind = momentOf(m, record).kind, frames = ["threat", "own", "chance"].includes(kind) ? framesOf({ m, game: record }, kind) : [];
  tried += 1;
  if (!frames.length) { wrong += 1; console.log(`NOTHING TO SAY  a moment of tools/habits.json reads as "${kind}"\n          ${row}`); }
  const at = { earlier, before, then, mine, last: lastMove, reply: answer, now: before, best: mine, line: m.refutation };
  for (const frame of frames) judge("habit", frame.say, at);
});

const sentences = [...said.values()].reduce((a, b) => a + b, 0);
for (const [words] of CLAIMS) console.log(String(said.get(words) || 0).padStart(6), words.source.replace(/\?:|\\w\\d|\(\\w\+\)|\\w\+|\\\*|[\\^()]/g, "").slice(0, 80));
for (const [sentence, n] of unknown) console.log(`Not checked, it has no line in CLAIMS (${n}): ${sentence}`);
console.log(`The coach's words: ${sentences} sentences about ${tried} positions, ${wrong} of them not true.`);
process.exit(wrong ? 1 : 0);
