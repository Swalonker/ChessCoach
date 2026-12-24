// Your habits: the thinking mistake behind your mistakes.
//
// Weak spots (weakspots.js) sort your mistakes by what happened on the board: a fork you
// missed, a piece you left hanging. This looks at the moment before: what you did not ask
// yourself. Was the threat already on the board when it was your move, and did their last
// move bring it? Or did your own move let it in? Were you winning, short of time, moving
// at once, one move after another slip? Counted over all your games (Lichess and Chess.com
// together) the same few moments come back, and each has one question that stops it.
//
// Nothing here is guessed from words: what a move wins is counted by facts.js, the clock
// is read from the game, and a habit only counts when it shows in enough of your games.

import { Position, gameMoves, headersOf } from "./position.js?v=20261226l";
import { VALUE, passed, gainOf, exchange, forkBy, linesBy, swing } from "./facts.js?v=20261226l";
import { onChesscom, onLichess, siteOf } from "./sites.js?v=20261226l";

const FILES = "abcdefgh";
const other = (colour) => (colour === "w" ? "b" : "w");
const parts = (uci) => [uci.slice(0, 2), uci.slice(2, 4), uci[4] || ""];
const fileOf = (square) => FILES.indexOf(square[0]), rankOf = (square) => Number(square[1]);
/** How far a move goes, in king steps. */
export const reach = (uci) => Math.max(Math.abs(fileOf(uci) - fileOf(uci.slice(2))), Math.abs(rankOf(uci) - rankOf(uci.slice(2))));

/** The squares between two squares on one line, or [] when they share none. */
function between(a, b) {
  const df = fileOf(b) - fileOf(a), dr = rankOf(b) - rankOf(a);
  if (!(df === 0 || dr === 0 || Math.abs(df) === Math.abs(dr))) return [];
  const out = [], sf = Math.sign(df), sr = Math.sign(dr);
  for (let f = fileOf(a) + sf, r = rankOf(a) + sr; f !== fileOf(b) || r !== rankOf(b); f += sf, r += sr) out.push(FILES[f] + r);
  return out;
}

/** Does the piece on `from` look along a free line at `front`, with `back` the next piece behind it? */
function linedUp(board, from, front, back) {
  const all = between(from, back), piece = board.get(from).type, straight = from[0] === back[0] || from[1] === back[1];
  return all.includes(front) && (piece === "q" || piece === (straight ? "r" : "b")) && all.every((square) => square === front || !board.get(square));
}

/** The board after `uci`, with what the move was: {next, made}, or null when it cannot be played there. */
function after(board, uci) {
  if (!uci) return null;
  const [from, to, promotion] = parts(uci), piece = board.get(from);
  if (!piece || piece.color !== board.turn() || !board.can(from, to)) return null;
  const next = new Position(board.fen());
  try { return { next, made: next.move({ from, to, promotion: promotion || "q" }) }; } catch (err) { return null; }
}

/** What one move wins by a rule anyone can check: mate, a capture that pays, a fork, a skewer or a pin. */
function strike(board, uci, then = "") {
  const step = after(board, uci);
  if (!step) return null;
  const [from, to] = parts(uci), { next, made } = step, out = { from, to, piece: made.piece };
  if (next.isCheckmate()) return { ...out, gain: 100, how: "mate" };
  const ways = [];
  if (made.captured) ways.push({ gain: gainOf(board, from, to), how: "takes", prize: made.captured });
  const fork = forkBy(next, to, then);
  if (fork) {
    // A fork wins the smaller of its two best prizes; with the king among them, the best of the rest.
    const gains = fork.targets.filter((t) => t.type !== "k").map((t) => t.gain).sort((a, b) => b - a);
    const king = fork.targets.some((t) => t.type === "k");
    ways.push({ gain: (king ? gains[0] : gains[1]) || 0, how: "fork", targets: fork.targets.map((t) => t.square) });
  } else {
    // A pin or a skewer is the move's doing only when the piece did not hold the same two pieces from where it stood.
    const line = linesBy(next, to).find((l) => !linedUp(board, from, l.front.square, l.back.square));
    if (line) ways.push({ gain: line.kind === "skewer" ? Math.min(VALUE[line.back.type], VALUE[line.front.type] || 9) : 1, how: line.kind, targets: [line.front.square, line.back.square] });
  }
  const best = ways.sort((a, b) => b.gain - a.gain)[0];
  return best && best.gain >= 1 ? { ...out, ...best } : null;
}

/**
 * What the side to move wins with a line of the engine ([its move, the answer, its next move, ...]), by a rule
 * anyone can check on the board: {from, to, piece, gain, how, steps, first} or null when it wins nothing that plainly.
 * how = "mate" | "takes" | "fork" | "skewer" | "pin". Either the first move does it (steps 1), or it forces the
 * answer and the next one does (steps 2): then `first` is that first move, {from, to, piece, check}, and the
 * gain is what the three moves win together.
 */
export function blow(board, line) {
  const one = strike(board, line[0], line[2]);
  if (one) return { ...one, steps: 1 };
  const step = after(board, line[0]), answer = step && after(step.next, line[1]);
  const two = answer && strike(answer.next, line[2], line[4]);
  if (!two) return null;
  const net = two.how === "mate" ? 100 : Math.min(two.gain, swing(board.fen(), line.slice(0, 3)));
  if (net < 1) return null;
  const [from, to] = parts(line[0]);
  return { ...two, gain: net, steps: 2, first: { from, to, piece: step.made.piece, check: step.made.san.includes("+"), takes: Boolean(step.made.captured) } };
}

/** The most that the side to move wins with one capture, or with a pawn that queens. */
function prize(board) {
  const me = board.turn(), last = me === "w" ? "7" : "2";
  const takes = board.pieces(other(me)).reduce((most, p) => (p.type === "k" || !board.attackers(p.square).length ? most : Math.max(most, exchange(board, p.square))), 0);
  const queens = board.pieces(me).filter((p) => p.type === "p" && p.square[1] === last)
    .map((p) => gainOf(board, p.square, p.square[0] + (me === "w" ? "8" : "1")));
  return Math.max(takes, ...queens);
}

/** Can the side to move mate at once? */
const matesNow = (board) => board.moves().some((move) => after(board, move).next.isCheckmate());

/**
 * The same blow on another board, one the engine's line was not made for (the board before your move with the
 * other side to move, or a move earlier): as much as there, or null. A blow of two steps counts when its second
 * move can be played there at once, or when the first pays whatever the answer is: the engine's answer belongs
 * to the other board.
 */
function stoodOn(board, line, hit) {
  if (hit.two) return matesInTwo(board, line[0]) ? { ...hit, uci: line[0] } : null;
  // The same move may do it another way there (a fork where it now takes): what counts is that it wins as much.
  const fits = (one, uci) => (one && hit.gain <= one.gain + 1 ? { ...one, uci } : null);
  if (hit.steps === 1) return fits(strike(board, line[0], line[2]), line[0]);
  const direct = fits(strike(board, line[2], line[4]), line[2]);
  if (direct) return direct;
  const step = after(board, line[0]);
  if (!step) return null;
  const first = VALUE[step.made.captured] || 0, answers = step.next.moves();
  let least = Infinity;
  for (const answer of answers) {
    const { next, made } = after(step.next, answer);
    const then = strike(next, line[2], line[4]);
    const gain = first - (VALUE[made.captured] || 0) - (made.promotion ? 8 : 0) + (then ? then.gain : hit.how === "mate" ? (matesNow(next) ? 100 : 0) : prize(next));
    if (gain < least) least = gain;
    if (least < 1) return null;
  }
  return answers.length && hit.gain <= least + 1 ? { ...hit, gain: least, uci: line[0], proof: true } : null;
}

/** Does `uci` mate in two whatever the answer? */
function matesInTwo(board, uci) {
  const step = after(board, uci);
  if (!step || step.next.isCheckmate()) return false;
  const answers = step.next.moves();
  return answers.length > 0 && answers.every((answer) => {
    const then = after(step.next, answer).next;
    return then.moves().some((move) => after(then, move).next.isCheckmate());
  });
}

// ------------------------------------------------------------------ one game
const SPEEDS = [[30, "ultrabullet"], [180, "bullet"], [480, "blitz"], [1500, "rapid"], [Infinity, "classical"]];

function clockOf(control) {
  const m = /^(\d+)(?:\+(\d+))?$/.exec(control || "");
  if (!m) return null;                                   // a daily game ("1/86400"), no clock ("-")
  const base = Number(m[1]), inc = Number(m[2] || 0), est = base + 40 * inc;
  return base ? { base, inc, est, speed: SPEEDS.find(([most]) => est < most)[1] } : null;
}

// What was worked out is kept with the game and the mistake themselves, not under their ids: an id says which
// game it is, not whose record of it.
const known = new WeakMap();

/**
 * What a game says besides its moves: {me, site, clock: {base, inc, est, speed} | null, start (ms) | null, rating,
 * theirs, flagged (lost on time), ranOut (lost on time with little of it left: not a game that was left to run
 * out), plies: index of each of your moves, spent: seconds on each, left: seconds after
 * each, pace (your usual seconds for a move in this game), at: the index in gameMoves of the position of a FEN}.
 */
export function gameFacts(game) {
  if (known.has(game)) return known.get(game);
  const h = headersOf(game.pgn || ""), me = game.colour === "Black" ? "b" : "w", moves = gameMoves(game);
  const clock = clockOf(game.time_control || h.TimeControl);
  const when = /^(\d{4})\.(\d\d)\.(\d\d) (\d\d):(\d\d):(\d\d)/.exec(game.when || "");
  const facts = {
    me, clock,
    site: siteOf(game.pgn || "") || "other",
    start: when ? Date.UTC(+when[1], +when[2] - 1, +when[3], +when[4], +when[5], +when[6]) : null,
    rating: Number(h[me === "w" ? "WhiteElo" : "BlackElo"]) || null,
    theirs: Number(h[me === "w" ? "BlackElo" : "WhiteElo"]) || null,
    flagged: game.result === "Loss" && /time forfeit|on time/i.test(h.Termination || ""),
    plies: [], spent: [], left: [], pace: null, where: new Map(),
  };
  let before = clock ? clock.base : null;
  moves.forEach((m, i) => {
    if (m.color !== me) return;
    facts.where.set(m.before, i);
    facts.where.set(m.before.split(" ").slice(0, 4).join(" "), i);
    facts.plies.push(i);
    const timed = clock && m.clock != null && before != null;
    facts.left.push(clock && m.clock != null ? m.clock : null);
    facts.spent.push(timed ? Math.max(0, before - m.clock + clock.inc) : null);
    if (m.clock != null) before = m.clock;
  });
  // Lost on time with time on the clock at your last move: you left the game, the clock did not beat you.
  const last = facts.left.filter((s) => s != null).pop();
  facts.ranOut = facts.flagged && clock != null && last != null && last <= 2 * lowClock(clock);
  // Your usual time for a move: the middle one, the first moves (book) and the last seconds left out.
  if (clock) {
    const usual = facts.spent.filter((s, n) => s != null && n >= 6 && facts.left[n] > lowClock(clock)).sort((a, b) => a - b);
    if (usual.length >= 8) facts.pace = usual[Math.floor(usual.length / 2)];
  }
  known.set(game, facts);
  return facts;
}

const MARKS = [10, 20, 30, 40];
/**
 * How a game's clock ran: {moves (yours from the 7th on that have a time), low (those with little time left), out (you ran out of time),
 * left: [the share of the game's time that was left after your move 10, 20, 30 and 40, null where it ended before]},
 * or null without a clock.
 */
export function clockRun(facts) {
  if (!facts.clock || !facts.left.some((s) => s != null)) return null;
  const mark = lowClock(facts.clock);
  let moves = 0, low = 0;
  facts.left.forEach((left, n) => {
    if (left == null || n < 6) return;
    moves += 1;
    if (left <= mark) low += 1;
  });
  return { moves, low, out: facts.ranOut, left: MARKS.map((n) => (facts.left[n - 1] == null ? null : Math.min(1, facts.left[n - 1] / facts.clock.base))) };
}

/** Where in the game a position stood: by its whole FEN, which names the move, else by what is on the board. */
const placeOf = (facts, fen) => (facts.where.has(fen) ? facts.where.get(fen) : facts.where.get(fen.split(" ").slice(0, 4).join(" ")));

/** From how many seconds on the clock is short: a tenth of the game's time, between 10 and 60 seconds. */
export const lowClock = (clock) => Math.max(10, Math.min(60, clock.est * 0.1));

// ------------------------------------------------------------------ one mistake
const moments = new WeakMap();

/**
 * The moment of one mistake: what was on the board when you moved, and what state you were in.
 *
 *   kind     "threat"  the blow that followed was there before your move: you did not answer it
 *            "own"     your move let it in
 *            "chance"  you could win something and did not
 *            "deep"    something was lost or missed, but further ahead than one move shows
 *            "quiet"   nothing was won or lost: a worse position
 *   fresh    their last move brought it (a threat it made, a chance it gave); false: it stood there already
 *   how      what the blow is: "mate" | "takes" | "fork" | "skewer" | "pin"
 *   blow     the blow itself: {from, to, piece, gain, how}: theirs after your move, or yours that you missed
 *   let      for "own": "into" (you put the piece where it is taken), "guard" (it guarded what falls),
 *            "line" (it stood in the way), or "" when it is none of these
 *   uci      your move, reply: what they played in the game (or ""), last: their move before yours
 *   state    "winning" | "ahead" | "level" | "behind" | "losing" (before the move)
 *   since    your moves since your last mistake in this game (null: the first one)
 *   spent    seconds you took, left: seconds left after it, low: short of time, pace: your usual seconds
 *   quick    at once: much faster than your usual move, with time on the clock
 */
export function momentOf(m, game) {
  if (moments.has(m)) return moments.get(m);
  const out = { kind: "quiet", fresh: false, how: "", blow: null, let: "", uci: "", reply: "", last: m.last_move || "",
    state: stateOf(m.wp_before), since: null, spent: null, left: null, low: false, pace: null, quick: false, slow: false, lost: 0, won: 0, side: "" };
  moments.set(m, out);
  try { read(m, game, out); } catch (err) { /* a position that cannot be read: a quiet mistake */ }
  return out;
}

export const stateOf = (wp) => (wp >= 80 ? "winning" : wp >= 65 ? "ahead" : wp > 35 ? "level" : wp > 20 ? "behind" : "losing");

function read(m, game, out) {
  const facts = gameFacts(game), me = facts.me, moves = gameMoves(game);
  const before = new Position(m.fen), mine = new Position(m.fen).move(m.played);
  const uci = out.uci = mine.from + mine.to + (mine.promotion || "");
  const then = after(before, uci).next;
  const line = m.refutation || [], better = m.best_pv || [];

  // Where in the game it was, and with it the clock and the position before their last move.
  const at = placeOf(facts, m.fen);
  const n = at == null ? -1 : facts.plies.indexOf(at);
  if (n >= 0) {
    out.spent = facts.spent[n]; out.left = facts.left[n]; out.pace = facts.pace;
    out.low = facts.clock != null && out.left != null && out.left <= lowClock(facts.clock);
    if (out.spent != null && facts.pace != null && !out.low && n >= 6) {
      out.quick = out.spent <= Math.max(1, facts.pace * 0.4);
      out.slow = out.spent >= Math.max(10, facts.pace * 3);
    }
    out.reply = moves[at + 1] ? moves[at + 1].uci : "";
  }
  const earlier = at > 0 ? new Position(moves[at - 1].before) : null;      // their turn, one move earlier
  const prior = (game.mistakes || []).filter((o) => o.move_no < m.move_no).reduce((a, o) => Math.max(a, o.move_no), 0);
  if (prior) out.since = m.move_no - prior;

  out.lost = Math.max(0, -swing(m.fen, [uci, ...line]));
  out.won = Math.max(0, swing(m.fen, better));
  const allowed = m.tag === "Allowed mate", missed = m.tag === "Missed mate";

  // Their blow after your move, and yours that you had: whichever weighs more is what the mistake was.
  let theirs = allowed || out.lost >= 1 ? blow(then, line) : null;
  // A mate in two is a mate, whatever its first move takes on the way.
  if (allowed && line[0] && !(theirs && theirs.how === "mate") && matesInTwo(then, line[0])) theirs = { ...parts2(then, line[0]), gain: 100, how: "mate", steps: 1, two: true };
  const yours = missed || out.won >= 1 ? blow(before, better) : null;
  const side = allowed ? "theirs" : missed ? "yours" : out.lost > out.won ? "theirs" : out.won > out.lost ? "yours"
    : theirs ? "theirs" : yours ? "yours" : out.lost >= 1 ? "theirs" : out.won >= 1 ? "yours" : "";
  if (!side) return;
  const hit = side === "theirs" ? theirs : yours;
  if (!hit) { out.kind = "deep"; out.side = side; return; }
  out.blow = hit; out.how = hit.how; out.side = side;
  const mover = (hit.first || hit).from;

  // Did their last move have a hand in it? It brought the piece that strikes, opened its line, stepped onto the
  // square where it is hit, or left what it guarded.
  const last = out.last, lines = [hit, hit.first].filter(Boolean);
  const touched = Boolean(last) && (lines.some((h) => h.from === last.slice(2, 4) || between(h.from, h.to).includes(last.slice(0, 2)))
    || (side === "yours" && ([hit.to, ...(hit.targets || [])].includes(last.slice(2, 4)) || Boolean(earlier && earlier.attackers(hit.to, other(me)).includes(last.slice(0, 2))))));
  // One move shows by itself whether it could be played a move earlier; two moves need that reason as well.
  const fresh = (stood) => !stood && (hit.steps === 1 || Boolean(hit.two) || touched);
  // Was it there a move earlier? Then their last move did not bring it. One move: it won something then too,
  // by the same move, by the piece that has just moved from where it stood, or by a second piece of its kind
  // to the same square (a pawn that took there instead of stepping there). Two moves: as much as now.
  const fromThere = (moves) => moves.map((move, i) => (last && i % 2 === 0 && move.slice(0, 2) === last.slice(2, 4) ? last.slice(0, 2) + move.slice(2) : move));
  const stoodBefore = (board, moves) => {
    const there = fromThere(moves);
    if (hit.steps !== 1 || hit.two) return stoodOn(board, moves, hit) || (there.join() !== moves.join() ? stoodOn(board, there, hit) : null);
    const ways = new Set([moves[0], there[0], ...board.moves().filter((uci) => uci.slice(2, 4) === hit.to && board.get(uci.slice(0, 2)).type === hit.piece)]);
    return [...ways].map((uci) => strike(board, uci, moves[2])).find(Boolean) || null;
  };

  if (side === "theirs") {
    // Was it there before you moved, and is it all that happens? Then your move did not answer it; else your move let it in.
    const turned = passed(before, mover), stood = stoodOn(turned, line, hit);
    if (stood && (hit.how === "mate" || out.lost <= Math.max(stood.gain, swing(turned.fen(), line)) + 1)) {
      out.kind = "threat";
      out.stood = stood;
      out.fresh = fresh(earlier && stoodBefore(earlier, line));
      return;
    }
    // Your move let it in, when the board shows how: the piece you moved is what falls, it guarded what falls, or it stood in the way.
    const taken = (hit.how === "takes" && hit.to === mine.to) || (hit.targets || []).includes(mine.to);
    const guarded = hit.to !== mine.to && before.attackers(hit.to, me).includes(mine.from) && !then.attackers(hit.to, me).includes(mine.to);
    out.let = taken ? "into" : guarded ? "guard" : mine.piece !== "k" && lines.some((h) => between(h.from, h.to).includes(mine.from)) ? "line" : "";
    out.kind = out.let ? "own" : "deep";
  } else if ((hit.steps === 2 && !hit.first.check && !hit.first.takes) || (mine.captured && mine.to === hit.to)) {
    out.kind = "deep";            // a quiet move first, or you took the same thing another way: not something you overlooked
  } else {
    out.kind = "chance";
    // While they stood in check nothing of yours was "there": they had to answer the check first.
    out.fresh = fresh(earlier && !earlier.inCheck() && stoodBefore(passed(earlier, mover), better));
  }
}

function parts2(board, uci) {
  const [from, to] = parts(uci);
  return { from, to, piece: board.get(from).type };
}

// ------------------------------------------------------------------ all your games
/**
 * The habits, in the order the page tells them when they cost the same. `ask` is the question that stops it:
 * what the coach says, and what you ask yourself before the move.
 */
export const HABITS = {
  threat: { name: "Their threat", title: "You miss what their move threatens", ask: "What does their move threaten?", board: true },
  own: { name: "Your own move", title: "You don't check your own move", ask: "What does my move leave behind?", board: true },
  chance: { name: "Their slip", title: "You miss what their move gives you", ask: "What did their move leave?", board: true },
  ahead: { name: "Winning positions", title: "You relax when you are winning", ask: "I am winning. What is their last chance?" },
  again: { name: "The next mistake", title: "One mistake brings the next", ask: "That happened. What is on the board now?" },
  rush: { name: "At once", title: "You move at once", ask: "Is there a second move to look at?" },
  clock: { name: "Short of time", title: "You run short of time", ask: "Move 20: is half my time left?" },
  tilt: { name: "After a loss", title: "You play on after a loss", ask: "Lost? A break before the next game." },
  repeat: { name: "Same position", title: "The same position, the same mistake", ask: "I have been here before." },
};

const AHEAD = "winning";                 // the state that counts for "relaxing"
const NEXT = 2;                          // a mistake within so many of your moves after one
/** After how long the next game no longer belongs to the same sitting, in ms: twice the game's time and five minutes. */
const sitting = (clock) => (2 * (clock ? clock.est : 600) + 300) * 1000;
const score = (g) => (g.result === "Win" ? 1 : g.result === "Draw" ? 0.5 : 0);

/** The rating a player of a site would have on Lichess (sites.js): what is usual at a rating was counted on Lichess. */
export const likeLichess = (rating, site) => (rating ? onLichess(rating, site) : null);

/**
 * The rows of what is usual for a game: {rates: "blitz.12" (by speed and 200 points of rating, here 1200 to 1399;
 * a long game counts as rapid, bullet has none), games: "bullet.12" (its own speed)}, or null without a clock or a rating.
 */
export function cellOf(facts) {
  const speed = facts.clock ? facts.clock.speed.replace("ultrabullet", "bullet") : "", rating = likeLichess(facts.rating, facts.site);
  if (!speed || !rating) return null;
  const band = Math.max(8, Math.min(22, Math.floor(rating / 200) * 2));
  return { rates: speed === "bullet" ? null : `${speed === "blitz" ? "blitz" : "rapid"}.${band}`, games: `${speed}.${band}` };
}

const RATED = ["threat", "own", "chance", "ahead", "again", "rush", "clock"];
// What a habit weighs beside its share of what you lost. One you can see on the board comes first: it is what a
// lesson can change. The state you were in counts when it is clearly more than usual at your rating.
const WEIGHT = { threat: 1, own: 1, chance: 1, ahead: 0.7, again: 0.6, rush: 0.8, clock: 0.8, repeat: 2.5 };
const STATES = new Set(["ahead", "again", "rush", "clock"]);
const MORE = 1.2;                        // so much more often than players of your rating: then a state is a habit
const mean = (list) => (list.length ? list.reduce((sum, v) => sum + v, 0) / list.length : null);
const spread = (list, m) => (list.length > 1 ? list.reduce((sum, v) => sum + (v - m) ** 2, 0) / (list.length - 1) : 0);

/**
 * What all your games show. `usual`: what players of your rating do (habitsusual.js), or null.
 *
 * {games, mistakes, lost, moves, sites: {lichess, chesscom, other}, rating (as on Lichess), rated (your rating as you
 *  know it: on the site where you play most, to the nearest hundred), clocked, known (there is a usual for most of your games),
 *  list: [{key, ...HABITS[key], own: [{m, game, x}] (costliest first), count, lost, share (of all you lost, %),
 *          games (in how many), usual (how often players of your rating do it in as many moves, or null),
 *          ratio (yours against theirs, 1 = the same), beyond (the same, after what you make more mistakes of
 *          any kind), ids (puzzles), score, sure}],     the first is your habit
 *  clock: {low, quick, usual, slow: {moves, mistakes, rate}, timed, flagged, usualFlagged, games: [{flagged, low}],
 *          share (of your moves short of time), usualShare, marks: [10, 20, 30, 40], left: [share of your time left
 *          after those moves], usualLeft} | null,
 *  tilt: {after, score, rest, other, gap, usualGap, two (games after two losses in a row), twice (your score in them),
 *          sure, sittings: [{date, games: ["win" | "draw" | "loss"]}]} | null}
 */
export function habits(games, usual = null) {
  const played = games.filter((g) => g && Array.isArray(g.mistakes));
  const rows = played.flatMap((game) => game.mistakes.filter((m) => !m.lichess).map((m) => ({ m, game, x: momentOf(m, game) })));
  const lost = rows.reduce((sum, r) => sum + r.m.drop, 0);
  if (!rows.length || !lost) return null;
  const facts = played.map((game) => gameFacts(game)), cells = facts.map(cellOf);
  const moves = played.reduce((sum, g) => sum + (g.moves || 0), 0);
  const sites = { lichess: 0, chesscom: 0, other: 0 };
  facts.forEach((f) => { sites[f.site] += 1; });
  const ratings = facts.map((f) => likeLichess(f.rating, f.site)).filter(Boolean).sort((a, b) => a - b);

  // How often players of your rating do the same in as many moves as you played: every game has its own row.
  const expected = {};
  let covered = 0;
  if (usual) played.forEach((game, i) => {
    const row = cells[i] && cells[i].rates && usual.rates[cells[i].rates];
    if (!row) return;
    covered += game.moves || 0;
    for (const key of [...RATED, "mistakes"]) expected[key] = (expected[key] || 0) + (row[key] * (game.moves || 0)) / 100;
  });
  const known = Boolean(usual) && covered >= moves * 0.6;
  // How many more mistakes of any kind you make than they do. A habit is what stands out beyond that.
  const overall = known && expected.mistakes ? rows.length / (expected.mistakes * (moves / covered)) : null;

  const make = (key, own, extra = {}) => {
    own.sort((a, b) => b.m.drop - a.m.drop);
    const cost = own.reduce((sum, r) => sum + r.m.drop, 0), inGames = new Set(own.map((r) => r.game)).size;
    const theirs = known && expected[key] ? expected[key] * (moves / covered) : null;
    const ratio = theirs ? own.length / theirs : null;
    // Short of time is a habit by itself. Two mistakes in a row come with the square of how many you make.
    const beyond = ratio == null || !overall || key === "clock" ? ratio : ratio / (key === "again" ? overall ** 2 : overall);
    return { key, ...HABITS[key], own, count: own.length, lost: cost, share: Math.round((100 * cost) / lost), games: inGames,
      usual: theirs, ratio, beyond, ids: own.map((r) => r.m.id).filter(Boolean), ...extra };
  };

  const list = [
    make("threat", rows.filter((r) => r.x.kind === "threat")),
    make("own", rows.filter((r) => r.x.kind === "own")),
    make("chance", rows.filter((r) => r.x.kind === "chance")),
    make("ahead", rows.filter((r) => r.x.state === AHEAD)),
    make("again", rows.filter((r) => r.x.since != null && r.x.since <= NEXT)),
    make("rush", rows.filter((r) => r.x.quick)),
    make("clock", rows.filter((r) => r.x.low)),
  ];

  // The clock: how often a move is a mistake when you are short of time, move at once, take your usual time, think long.
  const clocked = facts.filter((f) => f.pace != null).length;
  let clock = null;
  if (clocked) {
    clock = { low: { moves: 0, mistakes: 0 }, quick: { moves: 0, mistakes: 0 }, usual: { moves: 0, mistakes: 0 }, slow: { moves: 0, mistakes: 0 } };
    for (const f of facts) {
      if (f.pace == null) continue;
      f.spent.forEach((spent, n) => {
        if (spent == null || n < 6) return;
        const key = f.left[n] <= lowClock(f.clock) ? "low" : spent <= Math.max(1, f.pace * 0.4) ? "quick" : spent >= Math.max(10, f.pace * 3) ? "slow" : "usual";
        clock[key].moves += 1;
      });
    }
    for (const r of rows) if (r.x.spent != null && r.x.pace != null) clock[r.x.low ? "low" : r.x.quick ? "quick" : r.x.slow ? "slow" : "usual"].mistakes += 1;
    for (const part of Object.values(clock)) part.rate = part.moves ? part.mistakes / part.moves : null;
    // Games in which you ran out of time, and how many of as many games players of your rating lose that way.
    const timed = played.map((game, i) => ({ game, f: facts[i], cell: cells[i], run: clockRun(facts[i]) })).filter((g) => g.run);
    const rated = timed.filter((g) => g.cell && g.cell.rates && usual && usual.rates[g.cell.rates] && usual.rates[g.cell.rates].out != null);
    clock.timed = timed.length;
    clock.flagged = timed.filter((g) => g.run.out).length;
    clock.usualFlagged = rated.length >= timed.length * 0.6 && timed.length ? (rated.reduce((sum, g) => sum + usual.rates[g.cell.rates].out / 100, 0) * timed.length) / rated.length : null;
    clock.games = timed.slice().sort((a, b) => (a.f.start || 0) - (b.f.start || 0)).map((g) => ({ flagged: g.run.out, low: g.run.low > 0 }));
    // How many of your moves you play short of time, and what is left of your time after move 10, 20, 30 and 40:
    // yours, and the same for players of your rating in the same kinds of game.
    const rows100 = timed.filter((g) => g.cell && g.cell.rates && usual && usual.rates[g.cell.rates] && usual.rates[g.cell.rates].left);
    const all = timed.reduce((sum, g) => sum + g.run.moves, 0), enough = rows100.length >= timed.length * 0.6;
    clock.share = all ? timed.reduce((sum, g) => sum + g.run.low, 0) / all : null;
    const theirMoves = rows100.reduce((sum, g) => sum + g.run.moves, 0);
    clock.usualShare = enough && theirMoves ? rows100.reduce((sum, g) => sum + usual.rates[g.cell.rates].short * g.run.moves, 0) / theirMoves / 100 : null;
    clock.left = MARKS.map((n, k) => { const got = timed.filter((g) => g.run.left[k] != null); return got.length >= 10 ? mean(got.map((g) => g.run.left[k])) : null; });
    clock.usualLeft = MARKS.map((n, k) => { const got = rows100.filter((g) => g.run.left[k] != null); return enough && got.length >= 10 ? mean(got.map((g) => usual.rates[g.cell.rates].left[k])) : null; });
    clock.marks = MARKS;
  }

  // After a loss: the next game of the same sitting against all your other games.
  const dated = played.map((game, i) => ({ game, f: facts[i], cell: cells[i] })).filter((g) => g.f.start != null).sort((a, b) => a.f.start - b.f.start);
  let tilt = null;
  if (dated.length >= 20) {
    const after = [], rest = [], gaps = [], sittings = [], two = [];
    dated.forEach((g, i) => {
      const before = dated[i - 1], same = Boolean(before) && g.f.start - before.f.start <= sitting(before.f.clock);
      if (same) sittings[sittings.length - 1].push(g); else sittings.push([g]);
      const now = sittings[sittings.length - 1];
      if (now.length >= 3 && now[now.length - 2].game.result === "Loss" && now[now.length - 3].game.result === "Loss") two.push(score(g.game));
      if (same && before.game.result === "Loss") {
        after.push(score(g.game));
        if (g.cell && usual && usual.games[g.cell.games]) gaps.push(usual.games[g.cell.games].gap);
      } else rest.push(score(g.game));
    });
    const a = mean(after), b = mean(rest);
    tilt = { after: after.length, score: a, rest: rest.length, other: b, gap: a == null || b == null ? null : b - a, usualGap: gaps.length >= after.length * 0.6 ? mean(gaps) : null,
      two: two.length, twice: mean(two) };
    // Sure when it is more than chance: the gap that is left after the usual one, against how much such a gap wobbles.
    const wobble = Math.sqrt(spread(after, a) / Math.max(1, after.length) + spread(rest, b) / Math.max(1, rest.length));
    tilt.more = tilt.gap == null ? 0 : tilt.gap - (tilt.usualGap || 0.04);
    tilt.sure = after.length >= 15 && rest.length >= 15 && tilt.more >= 0.05 && tilt.more >= 1.28 * wobble;
    // The sittings that show it: the longest ones with a loss that was played on from.
    tilt.sittings = sittings.filter((set) => set.length >= 3 && set.slice(0, -1).some((g) => g.game.result === "Loss"))
      .sort((x, y) => y.length - x.length || y[0].f.start - x[0].f.start).slice(0, 6)
      .map((set) => ({ date: set[0].game.date || "", games: set.slice(0, 14).map((g) => g.game.result.toLowerCase()) }));
  }

  // The same position with the same mistake in more than one game.
  const places = new Map();
  for (const r of rows) {
    const key = r.m.fen.split(" ").slice(0, 4).join(" ") + " " + r.m.played;
    if (!places.has(key)) places.set(key, []);
    places.get(key).push(r);
  }
  const inGames = (set) => new Set(set.map((r) => r.game)).size;
  const twice = [...places.values()].filter((set) => inGames(set) > 1).sort((a, b) => inGames(b) - inGames(a) || b[0].m.drop - a[0].m.drop);
  list.push(make("repeat", twice.flat(), { places: twice }));

  for (const h of list) {
    // Sure enough to tell: it shows in several games, and a state only when it is clearly more than usual.
    const often = h.count >= 5 && h.games >= 3;
    if (h.key === "repeat") h.sure = twice.length > 0 && (inGames(twice[0]) >= 3 || twice.length >= 3);
    else if (STATES.has(h.key)) h.sure = often && h.beyond != null && h.beyond >= MORE;
    else h.sure = often;
    h.score = h.sure ? h.share * WEIGHT[h.key] * Math.max(0.6, Math.min(1.6, h.beyond || 1)) : 0;
  }
  // Games lost on time count for the clock on top of the mistakes made short of time.
  const short = list.find((h) => h.key === "clock");
  if (clock && clock.usualFlagged != null && clock.timed >= 20) {
    const more = clock.flagged - clock.usualFlagged;
    if (more >= 4 && clock.flagged >= clock.usualFlagged * MORE) { short.sure = true; short.flags = true; short.score = Math.max(short.score, short.share * WEIGHT.clock) + (100 * more) / clock.timed; }
  }
  if (tilt && tilt.sure) {
    list.push({ key: "tilt", ...HABITS.tilt, own: [], count: tilt.after, lost: 0, share: 0, games: tilt.after, usual: null, ratio: null, ids: [], gap: tilt.gap, sure: true, score: tilt.more * 150 });
  }
  list.sort((a, b) => b.score - a.score);
  // Your rating as you know it: on the scale of the site where you play most, to the nearest hundred.
  const rating = ratings.length ? ratings[Math.floor(ratings.length / 2)] : null;
  return { games: played.length, mistakes: rows.length, lost, moves, sites, clocked, rating, rated: rating && Math.round((sites.chesscom > sites.lichess ? onChesscom(rating, "lichess") : rating) / 100) * 100,
    known, overall, list, clock, tilt };
}

/** The habit a mistake belongs to first: the board habit when there is one, else the state you were in. "" when none. */
export function habitOf(m, game) {
  const x = momentOf(m, game);
  return HABITS[x.kind] ? x.kind : x.low ? "clock" : x.state === AHEAD ? "ahead" : x.since != null && x.since <= NEXT ? "again" : x.quick ? "rush" : "";
}

// ------------------------------------------------------------------ what a moment looks like
const NAME = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const ORDER = "kqrbnp";
/** "23." or "23...": the number of the move that is played in a position. */
const numberOf = (fen) => `${fen.split(" ")[5]}${fen.split(" ")[1] === "w" ? "." : "..."}`;
const secs = (n) => (n < 1 ? "less than a second" : `${Math.round(n)} second${Math.round(n) === 1 ? "" : "s"}`);

/**
 * A blow as the words and the arrows need it: the moves that are named, played from `board`, and what the last
 * of them does. kind: "one" (one move does it), "two" (mate follows whatever the answer), "proof" (it wins
 * material whatever the answer), "line" (first move, answer, blow: the engine's line).
 */
function told(board, ucis, hit, whose, kind) {
  const moves = [];
  let at = board, last = board;
  for (const uci of ucis) {
    const step = after(at, uci);
    if (!step) return null;
    moves.push({ uci, san: step.made.san });
    last = at; at = step.next;
  }
  const targets = (hit.targets || []).map((square) => last.get(square)).filter(Boolean).map((p) => p.type)
    .sort((a, b) => (hit.how === "fork" ? ORDER.indexOf(a) - ORDER.indexOf(b) : 0)).map((type) => NAME[type]);
  return { kind, how: hit.how, whose, moves, prize: hit.prize ? NAME[hit.prize] : "", targets, square: hit.to, gain: hit.gain };
}

/** The words for a blow: "**Qxg3**, which takes your queen". They go after "threatens", "allows", "Now they have", "You have". */
function what(b) {
  const name = b.moves.map((move) => move.san).join(" ");
  if (b.kind === "two") return `**${name}**, and mate next move`;
  if (b.kind === "proof") return `**${name}**, which wins material`;
  if (b.how === "mate") return `**${name.replace(/#$/, "")}** mate`;
  if (b.how === "takes") return `**${name}**, which takes ${b.whose} ${b.prize}`;
  if (b.how === "fork") return `**${name}**, a fork of ${b.targets[0]} and ${b.targets[1]}`;
  if (b.how === "pin") return `**${name}**, which pins the ${b.targets[0]} to the ${b.targets[1]}`;
  return `**${name}**, a skewer of ${b.targets[0]} and ${b.targets[1]}`;
}

const scenes = new WeakMap();

/**
 * A mistake as the pictures and the lessons need it, or null when it cannot be read:
 * {me, x (its moment), fen (you to move), then (after your move), turned (before your move, they to move),
 *  no ("23."), last: {uci, san} | null, mine: {uci, san, piece, from, to}, best: {uci, san} | null,
 *  answer: {uci, san} | null (the engine's answer to your move), came (they played it in the game),
 *  blow: null | {kind, how, whose, moves: [{uci, san}], prize, targets, square, gain} (as it is told on the
 *  board where it is shown: for a threat the board before your move with them to move)}
 */
export function sceneOf(m, game) {
  if (scenes.has(m)) return scenes.get(m);
  let scene = null;
  try { scene = look(m, game); } catch (err) { /* cannot be read: no picture */ }
  scenes.set(m, scene);
  return scene;
}

function look(m, game) {
  const x = momentOf(m, game), facts = gameFacts(game), moves = gameMoves(game);
  const before = new Position(m.fen), made = after(before, x.uci);
  if (!made) return null;
  const then = made.next, line = m.refutation || [], better = m.best_pv || [];
  const at = placeOf(facts, m.fen), lastMove = at > 0 ? moves[at - 1] : null;
  let best = null;
  if (better[0] && after(before, better[0])) best = { uci: better[0], san: after(before, better[0]).made.san };
  else if (m.best) { const b = new Position(m.fen).move(m.best); best = { uci: b.from + b.to + (b.promotion || ""), san: m.best }; }
  const answer = line[0] && after(then, line[0]);
  const scene = { me: facts.me, x, fen: m.fen, then: then.fen(), turned: "", no: numberOf(m.fen), ply: at == null ? -1 : at,
    last: m.last_move ? { uci: m.last_move, san: m.last_san || (lastMove ? lastMove.san : ""), no: lastMove ? numberOf(lastMove.before) : "" } : null,
    mine: { uci: x.uci, san: made.made.san, piece: made.made.piece, from: made.made.from, to: made.made.to },
    best, answer: answer ? { uci: line[0], san: answer.made.san } : null, came: Boolean(x.reply) && x.reply === line[0], blow: null };
  const hit = x.blow;
  if (!hit) return scene;
  if (x.kind === "threat") {
    const turned = passed(before, (hit.first || hit).from), stood = x.stood;
    scene.turned = turned.fen();
    scene.blow = told(turned, [stood.uci], stood, "your", stood.two || (stood.proof && stood.how === "mate") ? "two" : stood.proof ? "proof" : "one");
  } else if (x.side === "theirs") {
    scene.blow = hit.two ? told(then, [line[0]], hit, "your", "two") : hit.first ? told(then, line.slice(0, 3), hit, "your", "line") : told(then, [line[0]], hit, "your", "one");
  } else {
    scene.blow = hit.first ? told(before, better.slice(0, 3), hit, "their", "line") : told(before, [better[0]], hit, "their", "one");
  }
  return scene;
}

const ORANGE = "#e8913a", RED = "#d1524b", GREEN = "#2e9e5b", GOLD = "#d9a441", SLIP = "#c94f4f";
const squares = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);
const AFTER = { winning: "you are still winning, but by less", ahead: "you are only a little better", level: "the game is level", behind: "you are behind", losing: "you are losing" };

/**
 * The frames that show one moment of a habit, in order: [{fen, last, arrows, say, move, chances, seconds, left}].
 * `say` is what the coach says under the board; what it says about the board is checked by
 * tools/check_words.mjs, the rest is the clock and the engine's number. `move` is the move it is about,
 * `chances` your winning chances there (0 to 100), `seconds` {spent, pace}, `left` the seconds on your clock.
 * `row`: {m, game, n}, `key`: the habit.
 */
export function framesOf(row, key) {
  const { m, game } = row, s = sceneOf(m, game);
  if (!s) return [];
  const x = s.x, blow = s.blow, frames = [];
  const theirs = s.last ? [{ uci: s.last.uci, color: ORANGE }] : [], slip = { uci: s.mine.uci, color: SLIP, label: "1" };
  const answer = s.answer ? [{ uci: s.answer.uci, color: GOLD, dashed: true, label: "2" }] : [];
  const before = (say, arrows = theirs, more = {}) => frames.push({ fen: s.fen, last: squares(s.last && s.last.uci), arrows, say, move: s.last ? `${s.last.no}${s.last.san}` : "", ...more });
  const mine = (say, arrows = [slip, ...answer], more = {}) => frames.push({ fen: s.then, last: squares(s.mine.uci), arrows, say, move: `${s.no}${s.mine.san}`, ...more });
  const piece = NAME[s.mine.piece], stands = NAME[s.mine.uci[4] || s.mine.piece];      // a pawn that queens stands there as a queen

  if (key === "threat" && blow) {
    before(s.last && x.fresh ? `**${s.last.san}** threatens ${what(blow)}.` : `They threaten ${what(blow)}.`, [...theirs, { uci: blow.moves[0].uci, color: RED }]);
    if (s.answer) mine(s.came ? `You played **${s.mine.san}**, and **${s.answer.san}** followed.` : `You played **${s.mine.san}**. They could play **${s.answer.san}**.`);
  } else if (key === "own" && blow) {
    mine(`You played **${s.mine.san}**.`, [slip]);
    mine(x.let === "into" ? (blow.kind === "one" && blow.how === "takes" ? `**${blow.moves[0].san}** takes the ${stands} there.` : `On ${s.mine.to} the ${stands} runs into ${what(blow)}.`)
      : x.let === "guard" ? `The ${piece} guarded ${blow.square}. Now they have ${what(blow)}.`
      : `The ${piece} stood in the way. Now they have ${what(blow)}.`);
  } else if (key === "chance" && blow) {
    before(s.last && x.fresh ? `**${s.last.san}** allows ${what(blow)}.` : `You have ${what(blow)}.`, [...theirs, { uci: blow.moves[0].uci, color: GREEN }]);
    mine(`You played **${s.mine.san}**.`, [slip]);
  } else if (key === "ahead") {
    const now = Math.max(0, Math.round(m.wp_before - m.drop));
    before("You are winning.", theirs, { chances: Math.round(m.wp_before) });
    const mates = s.answer && s.answer.san.endsWith("#");
    mine(mates ? `You played **${s.mine.san}**, and **${s.answer.san}** is mate.`
      : `You played **${s.mine.san}**${s.answer ? `, and after **${s.answer.san}**` : ". Now"} ${AFTER[stateOf(now)]}.`, [slip, ...answer], { chances: mates ? 0 : now });
  } else if (key === "again") {
    const prior = (game.mistakes || []).filter((o) => o.move_no < m.move_no).sort((a, b) => b.move_no - a.move_no)[0];
    const was = prior && sceneOf(prior, game);
    if (was) frames.push({ fen: was.then, last: squares(was.mine.uci), arrows: [{ uci: was.mine.uci, color: SLIP }], say: `**${was.no}${was.mine.san}** was a mistake.`, move: `${was.no}${was.mine.san}` });
    mine(`${x.since === 1 ? "The very next move" : "Two moves later"}, **${s.no}${s.mine.san}**, was another.`);
  } else if (key === "rush") {
    before(s.last ? `They played **${s.last.san}**.` : "");
    mine(`You answered in ${secs(x.spent)}. Your usual move took ${secs(x.pace)}.`, [slip, ...answer], { seconds: { spent: x.spent, pace: x.pace } });
  } else if (key === "clock") {
    before(`${secs(x.left)} left on your clock.`, theirs, { left: x.left });
    mine(`You played **${s.mine.san}**.`, [slip, ...answer], { left: x.left });
  } else if (key === "repeat") {
    frames.push({ fen: s.fen, last: squares(s.last && s.last.uci), arrows: [{ uci: s.mine.uci, color: SLIP }, ...(s.best ? [{ uci: s.best.uci, color: GREEN }] : [])],
      say: `${row.n > 1 ? `In ${row.n} games you played` : "You played"} **${s.mine.san}** here.${s.best ? ` Stockfish plays **${s.best.san}**.` : ""}`, move: `${s.no}${s.mine.san}` });
  }
  return frames.filter((f) => f.say || f.arrows.length);
}

/** One still picture of a moment for a habit: {fen, side, last, marks}, the frame that tells most. */
export function pictureOf(row, key) {
  const frames = framesOf(row, key), s = sceneOf(row.m, row.game);
  if (!frames.length || !s) return null;
  const f = key === "threat" || key === "chance" ? frames[0] : frames[frames.length - 1];
  return { fen: f.fen, side: s.me, last: f.last || [], marks: f.arrows.map(({ uci, color, dashed }) => ({ uci, color, dashed })) };
}

const BOARD = new Set(["threat", "own", "chance"]);

/** The moments of a habit that show it best: the costliest, one a game, and where one move tells it those first. */
export function examplesOf(h, n = 5) {
  if (h.key === "repeat") return (h.places || []).slice(0, n).map((set) => ({ ...set[0], n: new Set(set.map((r) => r.game)).size }));
  const plain = (r) => { const s = sceneOf(r.m, r.game); return Boolean(s && s.blow && s.blow.kind === "one"); };
  const able = h.own.filter((r) => framesOf(r, h.key).length);
  const pool = BOARD.has(h.key) ? [...able.filter(plain), ...able.filter((r) => !plain(r))] : able;
  const seen = new Set(), out = [];
  for (const r of pool) {
    if (seen.has(r.game)) continue;
    seen.add(r.game); out.push(r);
    if (out.length === n) break;
  }
  return out;
}

/** What `uci` wins for the side to move, by the rules above (100: mate), 0 when it wins nothing at once. */
export function strikes(fen, uci) {
  const hit = strike(new Position(fen), uci);
  return hit ? hit.gain : 0;
}

/**
 * All of it without holding the page up: the moments are worked out a few at a time. `pause()` hands the page
 * back for a moment (a promise). The answer is that of habits().
 */
export async function habitsSoon(games, usual = null, pause = () => new Promise((done) => setTimeout(done))) {
  let since = Date.now();
  for (const game of games) {
    if (!game || !Array.isArray(game.mistakes)) continue;
    for (const m of game.mistakes) {
      if (m.lichess || moments.has(m)) continue;
      momentOf(m, game);
      if (Date.now() - since > 12) { await pause(); since = Date.now(); }
    }
  }
  return habits(games, usual);
}
