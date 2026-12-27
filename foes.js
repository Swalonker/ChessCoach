// What your opponents play, for the Road to 2000 (roadview.js): the openings and variations that
// come on your board at each stage, and the lines of the courses that answer them.
//
// Two sources make one picture of a stage:
//   - your own games: every move an opponent played in the first twelve half-moves, an opponent of that
//     stage's rating counting most;
//   - what players of that rating play in general (courses/replies.json, counted in Lichess games by
//     tools/replies/count.py). It weighs as much as USUAL games of your own, so it decides only where you
//     have few games, as at a stage you have not reached yet.
// Your own moves are always the ones you play: someone who never opens 1.d4 is not told about the King's Indian.
//
// The page shows the deepest moves of theirs that still come often enough (LEAST). Each goes to the course that has
// the position; a variation no course has yet goes with the one it belongs to, or is played out against the bot.

import { Position } from "./position.js?v=2026123131m";
import { known } from "./courses.js?v=2026123131m";
import { onChesscom, siteOf, tag } from "./sites.js?v=2026123131m";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const PLIES = 12;            // how far into a game is looked
const NEWEST = 200;          // your games of now
const USUAL = 12;            // the games that the general picture counts for
const LEAST = 0.04;          // a variation is shown when at least one game in 25 of that colour goes there
const SHOWN = 4;             // variations per colour
const NEAR = [1, 0.4, 0.15];  // what a game counts for a stage: played there, one stage off, further

const spot = (fen) => fen.split(" ").slice(0, 3).join(" ");
const bare = (san) => san.replace(/[+#?!]+$/, "");
const uciOf = (m) => m.from + m.to + (m.promotion || "");
const lineFens = new Map();                // "e2e4 c7c5" -> the position after those moves; the courses share most of them
function fenOf(ucis) {
  const key = ucis.join(" ");
  if (!lineFens.has(key)) {
    let fen = START;
    if (ucis.length) {
      const board = new Position(fenOf(ucis.slice(0, -1))), uci = ucis[ucis.length - 1];
      board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      fen = board.fen();
    }
    lineFens.set(key, fen);
  }
  return lineFens.get(key);
}

// ------------------------------------------------------------ your games
const node = (stages) => ({ n: 0, by: new Array(stages).fill(0), points: 0, kids: new Map() });
/**
 * Your games with each colour as a tree of moves: { w, b }, a node = { n: games, by: [games per stage of the
 * opponent], points, kids: Map(san -> node) }. `sans(pgn)` gives a game's first moves, `edges` where the stages end
 * (Chess.com's numbers), `yours` = your own stage, for an opponent without a rating.
 */
export function yourTree(games, { sans, edges, yours }) {
  const trees = { w: node(edges.length), b: node(edges.length) };
  const at = (g) => String(g.when || g.date || "");
  for (const g of games.filter((x) => x.pgn).sort((a, b) => (at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : 0)).slice(0, NEWEST)) {
    if (tag(g.pgn, "FEN")) continue;
    const me = g.colour === "Black" ? "b" : "w", elo = onChesscom(Number(tag(g.pgn, me === "w" ? "BlackElo" : "WhiteElo")) || 0, siteOf(g.pgn));
    const over = edges.findIndex((edge) => elo < edge), stage = elo ? (over < 0 ? edges.length - 1 : over) : yours;
    const points = g.result === "Win" ? 1 : g.result === "Loss" ? 0 : 0.5;
    let here = trees[me];
    const count = () => { here.n += 1; here.by[stage] += 1; here.points += points; };
    count();
    for (const word of sans(g.pgn).slice(0, PLIES)) {
      const san = bare(word);
      if (!here.kids.has(san)) here.kids.set(san, node(edges.length));
      here = here.kids.get(san);
      count();
    }
  }
  return trees;
}

// ------------------------------------------------------------ the courses
/** Where each opening course has been: { id, side, lines: [{ id, ucis }], at: Map(position -> [line, ...]) }, from courses/book.json and the index. */
export function coursesOf(index, book) {
  const out = [];
  for (const course of index.values()) {
    const moves = course.group === "repertoire" ? book[course.id] : null;
    if (!moves || moves.length !== course.lines.length) continue;
    const at = new Map(), lines = moves.map((line, i) => ({ id: course.lines[i].id, ucis: line.split(" ") }));
    for (const line of lines) for (let k = 1; k <= Math.min(PLIES + 1, line.ucis.length); k++) {
      const key = spot(fenOf(line.ucis.slice(0, k)));
      if (!at.has(key)) at.set(key, []);
      at.get(key).push({ line, ply: k });
    }
    out.push({ id: course.id, side: course.side, lines, at });
  }
  return out;
}

// ------------------------------------------------------------ what comes on your board
const near = (own, stage) => own.by.reduce((sum, n, i) => sum + n * NEAR[Math.min(NEAR.length - 1, Math.abs(i - stage))], 0);
// The other side's moves from a place: Map(san -> how often, 0 to 1).
function theirs(own, usual, stage) {
  const seen = own ? [...own.kids].map(([san, kid]) => [san, near(kid, stage)]) : [], total = seen.reduce((sum, [, n]) => sum + n, 0);
  const all = usual ? usual.kids.reduce((sum, kid) => sum + kid[1][stage], 0) : 0, weight = all ? USUAL : 0, out = new Map();
  if (!(total + weight)) return out;
  for (const [san, n] of seen) out.set(san, n / (total + weight));
  if (all) for (const kid of usual.kids) out.set(kid[0], (out.get(kid[0]) || 0) + (weight * kid[1][stage]) / all / (total + weight));
  return out;
}
// Your moves from a place: the ones you play, once at least two games say so.
function yours(own) {
  const all = own ? [...own.kids].sort((a, b) => b[1].n - a[1].n) : [], total = all.reduce((sum, [, kid]) => sum + kid.n, 0);
  return new Map(all.filter(([, kid]) => kid.n >= 2 && kid.n >= 0.15 * total).map(([san, kid]) => [san, kid.n / total]));
}
const next = (own, usual, san) => {
  const kid = usual && usual.kids.find((k) => k[0] === san);
  return [own && own.kids.get(san), kid && { kids: kid[3] || [], name: kid[2] }];
};

// The deepest moves of theirs that come often enough: [{ path: [{ san, uci, fen, name, own, usual, theirs }], share }].
function walk(me, own, usual, stage, fen, path, share) {
  const mine = (path.length % 2 === 0) === (me === "w");
  if (path.length >= PLIES || share < LEAST) return [];
  const out = [];
  for (const [san, part] of mine ? yours(own) : theirs(own, usual, stage)) {
    if (share * part < LEAST) continue;
    const board = new Position(fen);
    let m = null;
    try { m = board.move(san); } catch (err) { m = null; }
    if (!m) continue;
    const [a, b] = next(own, usual, san), was = path[path.length - 1];
    const step = { san: m.san, uci: uciOf(m), before: fen, fen: board.fen(), name: (b && b.name) || (was ? was.name : ""), own: a, usual: b, theirs: !mine };
    const here = [...path, step], deeper = walk(me, a, b, stage, step.fen, here, share * part);
    if (deeper.length) out.push(...deeper);
    else if (!mine) out.push({ path: here, share: share * part });
  }
  return out;
}

// How likely a line's moves are after the variation's own.
function chance(line, from, step, stage) {
  let { own, usual, fen } = step, p = 1;
  for (let k = from; k < Math.min(line.ucis.length, PLIES); k++) {
    const board = new Position(fen), uci = line.ucis[k], m = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    if (!m) break;
    const san = bare(m.san);
    if ((k - from) % 2 === 1) p *= theirs(own, usual, stage).get(san) || 0.02;
    [own, usual] = next(own, usual, san);
    fen = board.fen();
  }
  return p;
}

// "Caro-Kann Defense: Advance Variation, Short Variation" is "Caro-Kann: Advance, Short" under a small board.
const title = (name) => {
  const short = name.replace(/^(Queen's|King's) Pawn Game: /, "");
  return short.includes(":") ? short.replace(/ (Defense|Variations?|Game)\b/g, "") : short;
};
/**
 * What you meet at `stage`: { w: [...], b: [...] } by your colour, what matters most first. Each:
 *   { id, side, name, label ("3...Nf6"), fen, move (theirs, UCI), reply (the course's answer, UCI, or ""),
 *     share (of your games with that colour, 0 to 1), games, score (yours, 0 to 100),
 *     course, lines (the ids of the course's lines through it, the likeliest first), moves (UCI, from the first) }
 */
export function foes(trees, usual, courses, stage) {
  const out = {};
  for (const me of ["w", "b"]) {
    const found = new Map(), own = trees[me];
    out[me] = [];
    if (own.n < 3) continue;
    // Of the courses that have a position the one you study or play most comes first.
    const mine = courses.filter((c) => c.side === me).map((c) => ({ c, begun: c.lines.filter((l) => known(l.id)).length, fit: fitOf(c, own, me) }));
    for (const { path, share } of walk(me, own, { kids: usual, name: "" }, stage, START, [], 1)) {
      // From the variation back to the opening it belongs to, until a course knows the place.
      let at = path.length - 1, pick = null;
      for (; at >= (me === "w" ? 1 : 2) && !pick; at -= 2) {
        const key = spot(path[at].fen);
        const has = mine.filter((x) => x.c.at.has(key) && x.c.at.get(key).some((l) => l.line.ucis.length > l.ply)).sort((a, b) => (b.begun > 0) - (a.begun > 0) || b.fit - a.fit || b.c.at.get(key).length - a.c.at.get(key).length)[0];
        if (has) pick = { step: path[at], ply: at + 1, course: has.c, through: has.c.at.get(key) };
      }
      const step = pick ? pick.step : path[path.length - 1], ply = pick ? pick.ply : path.length, id = `${me}:${spot(step.fen)}`;
      if (found.has(id)) { found.get(id).share += share; continue; }
      const lines = pick ? pick.through.filter((l) => l.line.ucis.length > l.ply).map((l) => ({ ...l, p: chance(l.line, l.ply, step, stage) })).sort((a, b) => b.p - a.p) : [];
      found.set(id, { id, side: me, name: title(step.name), label: `${Math.ceil(ply / 2)}${ply % 2 ? "." : "..."}${step.san}`, fen: step.fen, move: step.uci,
        reply: lines.length ? lines[0].line.ucis[lines[0].ply] : "", share, games: step.own ? step.own.n : 0, score: step.own ? Math.round((100 * step.own.points) / step.own.n) : 0,
        course: pick ? pick.course.id : "", lines: [...new Set(lines.map((l) => l.line.id))], moves: path.slice(0, ply).map((s) => s.uci) });
    }
    // What comes often and costs you points comes first.
    const worth = (f) => f.share * (1 + (Math.max(0, 50 - f.score) / 50) * Math.min(1, f.games / 6));
    // Each opening more than once only when it weighs more than another one: 1.e4 does not push out 1.d4.
    const rest = [...found.values()], family = (f) => f.moves.slice(0, me === "w" ? 2 : 1).join(" ");
    while (rest.length && out[me].length < SHOWN) {
      const now = (f) => worth(f) * 0.6 ** out[me].filter((x) => family(x) === family(f)).length;
      out[me].push(...rest.splice(rest.reduce((top, f, k) => (now(f) > now(rest[top]) ? k : top), 0), 1));
    }
  }
  return out;
}
// How many of your games go at least two moves of yours into a course.
function fitOf(course, own, me) {
  const deep = me === "w" ? 3 : 4;
  const go = (here, fen, ply) => {
    if (ply && !course.at.has(spot(fen))) return 0;
    if (ply === deep) return here.n;
    let n = 0;
    for (const [san, kid] of here.kids) {
      const board = new Position(fen);
      let m = null;
      try { m = board.move(san); } catch (err) { m = null; }
      if (m) n += go(kid, board.fen(), ply + 1);
    }
    return n;
  };
  return go(own, START, 0);
}
