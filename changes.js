// What changed in how you play (Sebastian, 2026-12-26: "since I've been doing this ... I've been attacking the king
// more. Or endgame essentials ... I've really tried to push the endgame. So is it possible that you could see the
// patterns in the games that you've played?"): do you go for their king more than before, reach more endings, castle
// sooner, play the opening you studied, and do those games go better?
//
// What you trained sets the date: the games before you started stand against the ones after it. Without training the
// last thirty games stand against the ones before them. Only games of the speed you play most now are compared, a
// result counts beside what the ratings of both players promised, and a change is only told when luck hardly explains
// it. That the training did it is never said: the two only happened at the same time.
//
// How well a part of the game goes (and when to try another approach) is trends() in skills.js.

import { gameMoves } from "./position.js?v=2026123131m";
import { siteOf, speedOf, tag } from "./sites.js?v=2026123131m";
import { openingOf } from "./strategy.js?v=2026123131m";
import { openingCourse } from "./recommend.js?v=2026123131m";
import { attempts } from "./traininglog.js?v=2026123131m";
import { METHODS, newestGames, studied, timeOf } from "./skills.js?v=2026123131m";

const OPENING = 8, FEW = 6;        // moves of the opening, and pieces (no pawns, no kings) from which it is an ending
const piecesIn = (fen) => (fen.slice(0, fen.indexOf(" ")).match(/[nbrq]/gi) || []).length;

/** Where a king stands: [file, row], both from 0. */
function kingOf(fen, colour) {
  let row = 7, file = 0;
  for (const c of fen) {
    if (c === "/") { row -= 1; file = 0; }
    else if (c >= "1" && c <= "8") file += Number(c);
    else if (c === (colour === "w" ? "K" : "k")) return [file, row];
    else file += 1;
  }
  return null;
}
/** Does a move go at their king: a check, or a piece or pawn to a square at most two steps from it? */
export function atKing(move) {
  if (/[+#]/.test(move.san)) return true;
  const king = kingOf(move.before, move.color === "w" ? "b" : "w");
  return Boolean(king) && Math.max(Math.abs(move.to.charCodeAt(0) - 97 - king[0]), Math.abs(Number(move.to[1]) - 1 - king[1])) <= 2;
}

// What one game shows. Kept with the game.
const read = new WeakMap();
function factsOf(game) {
  if (read.has(game)) return read.get(game);
  const me = game.colour === "Black" ? "b" : "w", moves = gameMoves(game), f = { middle: 0, at: [], ending: -1, castled: -1, queens: -1, moves: moves.length };
  let traded = 0;
  moves.forEach((m, ply) => {
    const few = piecesIn(m.before) <= FEW;
    if (few && f.ending < 0) f.ending = ply;
    if (m.captured === "q" && ++traded === 2) f.queens = ply;
    if (m.color !== me) return;
    if (m.san.startsWith("O-O") && f.castled < 0) f.castled = ply;
    if (ply < 2 * OPENING || few) return;
    f.middle += 1;
    if (atKing(m)) f.at.push(ply);
  });
  const mine = Number(tag(game.pgn, me === "w" ? "WhiteElo" : "BlackElo")), theirs = Number(tag(game.pgn, me === "w" ? "BlackElo" : "WhiteElo"));
  f.score = { Win: 1, Draw: 0.5, Loss: 0 }[game.result] ?? null;
  f.due = mine && theirs ? 1 / (1 + 10 ** ((theirs - mine) / 400)) : 0.5;
  read.set(game, f);
  return f;
}

/**
 * The things looked at. `of` = what a game says about it (a number from 0 to 1, or null: nothing), `least` = the
 * smallest change worth telling, `trains` = does an entry of the training log belong to it, `in` = was it that kind
 * of game (for the results), `pic` = the half-move that shows it, `parts` = the pages of What to improve it stands on,
 * `next` = the courses that come after it: when those games go well, and when they do not.
 */
const SIGNS = [
  { key: "attack", parts: ["plans", "tactics"], more: "You attack the king more", less: "You attack the king less", same: "Attacking the king", unit: "moves at their king", games: "when you attack", least: 0.03,
    of: (f) => (f.middle >= 8 ? f.at.length / f.middle : null), in: (f, usual) => f.middle >= 8 && f.at.length / f.middle > usual, pic: (f) => f.at[f.at.length - 1] ?? -1,
    trains: (e) => /^tactics-(king|mates)\b/.test(e.r) || /^tactics\/(king|kingside|queenside|exposed-king|mates|f7)\//.test(e.r) || /^lichess\/(kingsideAttack|queensideAttack|exposedKing|attackingF2F7|.*[mM]ate.*)\//.test(e.r),
    next: { good: ["tactics-mates", "tactics-surprise", "tactics-king"], bad: ["tactics-king", "tactics-mates", "tactics-lure"] } },
  { key: "endings", parts: ["endgames"], more: "You reach more endings", less: "You reach fewer endings", same: "Reaching endings", unit: "games with an ending", games: "in endings", least: 0.1,
    of: (f) => (f.moves >= 20 ? (f.ending >= 0 ? 1 : 0) : null), in: (f) => f.ending >= 0, pic: (f) => f.ending,
    trains: (e, what) => Boolean(what) && what.part === "endgames",
    next: { good: ["endgame-rooks", "endgame-five-pawns", "endgame-pieces"], bad: ["endgame-essentials", "endgame-pawns", "endgame-rooks", "book-endgame"] } },
  { key: "castle", parts: ["openings"], more: "You castle in time more often", less: "You castle in time less often", same: "Castling in time", unit: "games castled by move 10", games: "after castling", least: 0.12,
    of: (f) => (f.moves >= 20 ? (f.castled >= 0 && f.castled < 20 ? 1 : 0) : null), in: (f) => f.castled >= 0 && f.castled < 20, pic: (f) => (f.castled < 20 ? f.castled : -1),
    trains: (e) => /^lichess\/plan-king\//.test(e.r), next: { good: [], bad: [] } },
  { key: "queens", parts: ["endgames", "plans"], more: "You trade queens early more often", less: "You keep the queens on longer", same: "Trading queens", unit: "games without queens by move 25", games: "without queens", least: 0.12,
    of: (f) => (f.moves >= 50 || f.queens >= 0 ? (f.queens >= 0 && f.queens < 50 ? 1 : 0) : null), in: (f) => f.queens >= 0 && f.queens < 50, pic: (f) => f.queens,
    trains: (e) => /^lichess\/plan-trade\//.test(e.r), next: { good: ["endgame-rooks", "endgame-pieces"], bad: ["endgame-essentials", "endgame-rooks"] } },
];

const TRAINED = 5;                   // exercises before a kind of training sets a date
const BEFORE = 100, LATELY = 30;     // games
const LEAST = 12, RESULTS = 8;       // games on each side before a change, or a result, is told
const SURE = 1.8, VERY = 2.4, WON = 2;   // times what luck does: when you trained for it, when four things are looked at unasked, and for a result

const mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;
/** How far two groups of numbers lie apart, in times what luck does. The spread is that of both together: six games out of six alike would else seem certain. */
function apart(a, b) {
  const all = [...a, ...b], ma = mean(a), mb = mean(b), m = mean(all);
  const inside = [...a.map((x) => x - ma), ...b.map((x) => x - mb)].reduce((sum, x) => sum + x * x, 0), whole = all.reduce((sum, x) => sum + (x - m) ** 2, 0);
  const spread = Math.max(inside, whole * 0.9) / Math.max(1, all.length - 2);
  return spread ? (mb - ma) / Math.sqrt(spread * (1 / a.length + 1 / b.length)) : 0;
}

/** Your score in the games of that kind, before and since, in points of 100, and whether it went up ("better"), down ("worse") or can't be told (""). */
function resultsOf(before, since) {
  const known = (list) => list.map(factsOf).filter((f) => f.score !== null), a = known(before), b = known(since);
  if (a.length < RESULTS || b.length < RESULTS) return null;
  const was = mean(a.map((f) => f.score)), now = mean(b.map((f) => f.score)), over = (list) => list.map((f) => f.score - f.due), z = apart(over(a), over(b));
  return { was: Math.round(100 * was), now: Math.round(100 * now), verdict: z >= WON && now > was ? "better" : z <= -WON && now < was ? "worse" : "" };
}

const speed = (game) => speedOf(tag(game.pgn, "TimeControl"), siteOf(game.pgn));
/** The games of the speed you play most now, the newest first. */
export function sameSpeed(games) {
  const list = newestGames(games, 400), count = {};
  for (const g of list.slice(0, LATELY)) { const s = speed(g); count[s] = (count[s] || 0) + 1; }
  const [top] = Object.entries(count).sort((a, b) => b[1] - a[1])[0] || [];
  return list.filter((g) => speed(g) === top);
}

/** What was trained most of these entries: the id of a course, or a kind of study (skills.js METHODS). */
function mostly(entries) {
  const count = {};
  for (const { e, what } of entries) { const id = ["learn", "course", "quiz", "book", "read"].includes(e.k) ? e.r.split("/")[0] : what ? what.method : "puzzles"; count[id] = (count[id] || 0) + 1; }
  const [id] = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  return METHODS[id] ? { method: id } : { course: id };
}

/** The openings you studied: a sign each, "you play the London more". */
function openingSigns(list, log) {
  const studiedIds = new Set(log.map((e) => e.r.split("/")[0]).filter((id) => /^(rep-|sicilian)/.test(id))), found = new Map();
  for (const game of list) {
    const name = openingOf(game).family.name, course = openingCourse(name, game.colour), key = course && `${course.id}|${game.colour}`;
    if (!key || !studiedIds.has(course.id) || found.has(key)) continue;
    found.set(key, { key: `opening:${key}`, course: course.id, colour: game.colour, parts: ["openings"], unit: `of your games as ${game.colour}`, games: "in those games", least: 0.1,
      of: (f, g) => (g.colour === game.colour ? (is(g) ? 1 : 0) : null), in: (f, usual, g) => is(g), pic: (f) => Math.min(9, f.moves - 1),
      trains: (e) => e.r.split("/")[0] === course.id, next: { good: [course.id], bad: [course.id] } });
    const is = (g) => g.colour === game.colour && (openingCourse(openingOf(g).family.name, g.colour) || {}).id === course.id;
  }
  return [...found.values()];
}

/**
 * What changed: [{ key, parts, way: "more" | "less" | "same" | "early", was, now (of 100), games: [before, since], since (ms, or null:
 * nothing trained), trained: { course } | { method } | null, done (exercises), result: { was, now, verdict } | null, next: course ids, pic:
 * { fen, side, uci, key, ply } | null, more, less, same, unit, on (what the result is of), course, colour }]. What you trained for stands first, then the clearest change.
 * "same" and "early" (too few games yet) are only there for what you trained.
 */
export function changes(games, log = attempts()) {
  const list = sameSpeed(games), out = [];
  if (list.length < 2 * LEAST) return out;
  const entries = log.map((e) => ({ e, what: studied(e) }));
  for (const sign of [...SIGNS, ...openingSigns(list, log)]) {
    const own = entries.filter(({ e, what }) => sign.trains(e, what)), dated = own.length >= TRAINED;
    const first = dated ? own[0].e.t : null, start = dated ? own[TRAINED - 1].e.t : null;
    const says = list.map((g) => ({ g, t: timeOf(g), x: sign.of(factsOf(g), g) })).filter((r) => r.x !== null);
    const since = (dated ? says.filter((r) => r.t > start) : says.slice(0, LATELY)).slice(0, BEFORE);
    const before = (dated ? says.filter((r) => r.t && r.t < first) : says.slice(LATELY)).slice(0, BEFORE);
    if (before.length < LEAST || (!dated && since.length < LEAST)) continue;
    const was = mean(before.map((r) => r.x)), now = since.length ? mean(since.map((r) => r.x)) : null;
    let way = "early", z = 0;
    if (since.length >= LEAST) {
      z = apart(before.map((r) => r.x), since.map((r) => r.x));
      way = Math.abs(now - was) >= sign.least && Math.abs(z) >= (dated ? SURE : VERY) ? (now > was ? "more" : "less") : "same";
    }
    if (!dated && way === "same") continue;
    const kind = (rows) => rows.filter((r) => sign.in(factsOf(r.g), was, r.g)).map((r) => r.g), result = resultsOf(kind(before), kind(since));
    const shown = kind(since).sort((a, b) => (b.result === "Win") - (a.result === "Win"))[0], all = shown ? gameMoves(shown) : [];
    // The move that shows it, or your own one next to it.
    let ply = shown ? sign.pic(factsOf(shown)) : -1;
    if (ply >= 0 && all[ply] && (all[ply].color === "b") !== (shown.colour === "Black")) ply += all[ply + 1] ? 1 : -1;
    const move = all[ply];
    out.push({ key: sign.key, parts: sign.parts, way, z, was: Math.round(100 * was), now: now === null ? null : Math.round(100 * now), games: [before.length, since.length], since: first,
      trained: dated ? mostly(own) : null, done: own.length, result, next: sign.next[result && result.verdict === "worse" ? "bad" : "good"],
      pic: !move ? null : { fen: move.before, side: shown.colour === "Black" ? "b" : "w", uci: move.uci, key: shown.key, ply },
      more: sign.more, less: sign.less, same: sign.same, unit: sign.unit, on: sign.games, course: sign.course || null, colour: sign.colour || null });
  }
  const told = (c) => (c.way === "more" || c.way === "less" ? 1 : 0);
  return out.sort((a, b) => told(b) - told(a) || Boolean(b.trained) - Boolean(a.trained) || Math.abs(b.z) - Math.abs(a.z)).map(({ z, ...c }) => c);
}
