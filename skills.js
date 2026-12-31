// Your rating for each part of the game: openings, loose pieces, tactics, plans and endgames.
//
// Every mistake of the archive belongs to one part: the first ten moves are the opening, and
// once few pieces are left it is the endgame; what goes wrong between them is a loose piece, a
// tactic or a plan (weakspots.js says which). Only moves from a position where neither side is more than a
// pawn ahead count: what someone does in a decided game says little about their level. What a part costs you per move is set against what
// it costs players of every rating at the same speed (skillsusual.js, counted on Lichess), and
// where the two meet is your rating in that part. Few games say little: then it stays close to
// the rating you have.
//
// The page behind it is skillsview.js, and what works for you best (courses, puzzles, books or
// endings) is methods() below: how well a part went in the games after each kind of study.

import { gameMoves } from "./position.js?v=20261233q";
import { categoryOf } from "./weakspots.js?v=20261233q";
import { onChesscom, onLichess, siteOf, speedOf, tag, yourRating } from "./sites.js?v=20261233q";
import { attempts } from "./traininglog.js?v=20261233q";
import { SKILL_NAMES } from "./skilltiles.js?v=20261233q";
import { COST } from "./skillsusual.js?v=20261233q";

/** The parts, in the order of a game. */
export const PARTS = SKILL_NAMES.map(([key, name]) => ({ key, name }));
export const partOf = (key) => PARTS.find((p) => p.key === key) || null;

const NEWEST = 100;          // your game of today, not the one of years ago
const LEAST = 40;            // moves of yours, before a part gets a number

const phaseOf = (fen) => {
  const [placement, , , , , full] = fen.split(" ");
  if (Number(full) <= 10) return "Opening";
  return (placement.match(/[nbrq]/gi) || []).length <= 6 ? "Endgame" : "Middlegame";
};
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const FAR = 1;               // points of material: with more than a pawn between the sides the game may well be decided
function open(fen) {
  let lead = 0;
  for (const c of fen.slice(0, fen.indexOf(" "))) { const worth = VALUE[c.toLowerCase()]; if (worth) lead += c < "a" ? worth : -worth; }
  return Math.abs(lead) <= FAR;
}
const LOOSE = new Set(["hanging", "free", "takeback"]);
/** The part a mistake belongs to. `colour` is the game's: "White" or "Black". */
export function partOfMistake(m, colour) {
  if (m.phase === "Opening") return "openings";
  if (m.phase === "Endgame") return "endgames";
  const kind = categoryOf(m, colour === "White" ? "w" : "b");
  return LOOSE.has(kind) ? "loose" : kind === "middlegame" ? "plans" : "tactics";
}
const PHASE = { openings: "Opening", loose: "Middlegame", tactics: "Middlegame", plans: "Middlegame", endgames: "Endgame" };

const at = (g) => String(g.when || g.date || "");
export const newestGames = (games, most = NEWEST) => games.filter((g) => g.pgn).sort((a, b) => (at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : 0)).slice(0, most);

// What one game says: your moves per phase, and per part what your mistakes cost. Kept with the game.
const read = new WeakMap();
function factsOf(game) {
  const own = game.mistakes.filter((m) => !m.lichess), had = read.get(game);
  if (had && had.count === own.length) return had;
  const me = game.colour === "Black" ? "b" : "w", moves = { Opening: 0, Middlegame: 0, Endgame: 0 }, lost = {};
  for (const m of gameMoves(game)) if (m.color === me && open(m.before)) moves[phaseOf(m.before)] += 1;
  for (const m of own) if (open(m.fen)) { const part = partOfMistake(m, game.colour); lost[part] = (lost[part] || 0) + m.drop; }
  const site = siteOf(game.pgn), side = game.colour === "Black" ? "Black" : "White", speed = speedOf(tag(game.pgn, "TimeControl"), "lichess");
  const facts = { count: own.length, moves, lost, speed: COST[speed] ? speed : "classical", elo: onLichess(Number(tag(game.pgn, `${side}Elo`)) || 0, site) };
  read.set(game, facts);
  return facts;
}

// What a move costs a player of `elo` (Lichess) in a part, in points of winning chances.
const usual = (part, speed, elo) => Math.exp(COST[speed][part] + (COST.slope[part] * (Math.max(600, Math.min(2600, elo)) - 1500)) / 100);

const SPREAD = 250;          // how much the parts of one player differ (rating points): COST.weight is made with it

/**
 * Your rating in one part over some games, on Lichess's scale, and how far luck alone moves it (`give`, one
 * standard deviation, for games of the same strength), or null when they say too little.
 * `base` is the rating you have. Your cost and the usual one of your rating are compared after COST.weight
 * points of the usual cost were added to both, so a handful of moves cannot swing it.
 */
function ratingIn(part, games, base) {
  let moves = 0, lost = 0, due = 0;
  for (const game of games) {
    const f = factsOf(game), n = f.moves[PHASE[part]];
    moves += n;
    lost += f.lost[part] || 0;
    due += n * usual(part, f.speed, base);
  }
  if (moves < LEAST) return null;
  const weight = COST.weight[part];
  return {
    rating: base + Math.max(-700, Math.min(700, (100 * Math.log((lost + weight) / (due + weight))) / COST.slope[part])),
    give: (SPREAD * Math.sqrt(weight * due)) / (due + weight),
  };
}

/**
 * Your parts: { site, base (your rating there), games, parts: [{ key, name, rating | null, exact }], weakest: key | null }.
 * Ratings are the numbers of the site you play most on. Null without a rating or without games.
 */
export function skills(games) {
  const now = yourRating(games);
  if (!now) return null;
  const list = newestGames(games), base = onLichess(now.rating, now.site);
  const parts = PARTS.map(({ key, name }) => {
    const raw = ratingIn(key, list, base)?.rating ?? null;
    const exact = raw === null ? null : now.site === "chesscom" ? onChesscom(raw, "lichess") : raw;
    return { key, name, exact, rating: exact === null ? null : Math.max(100, Math.round(exact / 50) * 50) };
  });
  const known = parts.filter((p) => p.rating !== null).sort((a, b) => a.exact - b.exact);
  if (!known.length) return null;
  return { site: now.site, base: now.rating, games: list.length, parts, weakest: known.length > 1 ? known[0].key : null };
}

// ------------------------------------------------------- what works for you
/** The kinds of study the site has. */
export const METHODS = {
  course: { name: "Courses", one: "Course" },
  puzzles: { name: "Puzzles", one: "Puzzles" },
  book: { name: "Books", one: "Book" },
  play: { name: "Endings played out", one: "Play it out" },
  path: { name: "Lessons", one: "Lesson" },
};
const BOOK_PART = { "book-endgame": "endgames", "book-nimzowitsch": "plans", "book-plan": "plans", "book-engine": "tactics", "book-attack": "plans", "book-lasker": "openings" };
const THEME_PART = [[/^(hangingPiece|trappedPiece)$/, "loose"], [/endgame$|^(promotion|underPromotion|zugzwang|advancedPawn)$/i, "endgames"], [/^(quietMove|defensiveMove|kingsideAttack|middlegame)$|^plan-/, "plans"], [/^behind$/, "saving"], [/^opening$|_/, "openings"]];

/** What an entry of the training log was: { part, method }, or null. `mine(id)` is the part of one of your own puzzles. */
export function studied(entry, mine = () => null) {
  const [first, second] = entry.r.split("/");
  if (entry.k === "puzzle") {
    const part = first === "lichess" ? (second === "mixed" ? null : (THEME_PART.find(([re]) => re.test(second)) || [0, "tactics"])[1]) : mine(entry.r);
    return part && { part, method: "puzzles" };
  }
  if (entry.k === "endgame") return { part: "endgames", method: "play" };
  if (entry.k === "path") {
    const part = first === "openings" ? "openings" : first === "endgames" ? "endgames" : first === "plans" ? "plans" : first === "tactics" ? (second === "hanging" || second === "trapped" ? "loose" : "tactics") : null;
    return part && { part, method: "path" };
  }
  if (!["learn", "course", "quiz", "book", "read"].includes(entry.k)) return null;
  if (first.startsWith("book")) return BOOK_PART[first] ? { part: BOOK_PART[first], method: "book" } : null;
  const part = /^(rep-|sicilian|e4-)/.test(first) ? "openings" : /^endgame/.test(first) ? "endgames" : /^tactics-(hanging|trapped)/.test(first) ? "loose"
    : /^tactics/.test(first) ? "tactics" : /^(plan|middlegame|structure)/.test(first) ? "plans" : null;
  return part && { part, method: "course" };
}

const DAY = 86400000, WINDOW = 14 * DAY;          // study counts for the games of the two weeks after it
const ENOUGH = 10, TELLS = 8;                     // exercises of a kind, and games after it, before they say something
const CLEAR = 40, SURE = 1.3;                     // the least gain in rating that counts, and how many times what luck does (nine in ten)

/** When a game was played, in ms, or 0. */
export const timeOf = (game) => {
  const m = String(game.when || game.date || "").match(/(\d{4})\D(\d\d)\D(\d\d)(?:\D+(\d\d)\D(\d\d))?/);
  return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 23), +(m[5] || 59)) : 0;      // "2026.12.24 18:03:11", UTC
};

/**
 * What each kind of study did for a part: { course: { done (exercises), games, rating, gain, verdict } , ... } with
 * only the kinds you tried. A game counts for the kind you practised most in the two weeks before it, so a month of
 * puzzles and a month of courses stay apart. `gain` is the rating of the part in those games less the one in all the
 * others; verdict: "works", "flat" (no better after enough of it) or "" (too early to say).
 */
export function methods(part, games, log = attempts()) {
  const now = yourRating(games), out = {};
  const id = new Map();
  for (const g of games) for (const m of g.mistakes) if (!m.lichess) id.set(m.id, () => partOfMistake(m, g.colour));
  const mine = (key) => (id.has(key) ? id.get(key)() : null);
  const own = [];
  for (const entry of log) {
    const what = studied(entry, mine);
    if (!what || what.part !== part) continue;
    own.push({ t: entry.t, method: what.method });
    (out[what.method] = out[what.method] || { done: 0, games: 0, rating: null, gain: null, verdict: "" }).done += 1;
  }
  if (!now || !own.length) return out;
  const base = onLichess(now.rating, now.site), after = {}, rest = [], list = newestGames(games, 300);
  for (const game of list) {
    const t = timeOf(game), counts = {};
    for (const a of own) if (a.t < t && t - a.t < WINDOW) counts[a.method] = (counts[a.method] || 0) + 1;
    const [top] = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (top && top[1] >= ENOUGH) (after[top[0]] = after[top[0]] || []).push(game);
    else if (!top) rest.push(game);
  }
  const show = (raw) => (now.site === "chesscom" ? onChesscom(raw, "lichess") : raw);
  for (const [method, its] of Object.entries(after)) {
    const others = [...rest, ...Object.entries(after).filter(([k]) => k !== method).flatMap(([, list2]) => list2)];
    const row = out[method], then = ratingIn(part, its, base), was = ratingIn(part, others, base);
    row.games = its.length;
    if (then === null || its.length < TELLS) continue;
    row.rating = Math.round(show(then.rating) / 50) * 50;
    if (was === null || others.length < TELLS) continue;
    row.gain = Math.round(show(then.rating) - show(was.rating));
    row.verdict = row.gain >= Math.max(CLEAR, SURE * Math.hypot(then.give, was.give)) ? "works" : row.gain <= 0 ? "flat" : "";
  }
  return out;
}

/** The kinds of study in the order to try them: what works for you, what you have not tried, what is too early to say, what did not help. */
export function ranked(kinds, results) {
  const place = (k) => { const r = results[k]; return !r ? 1 : r.verdict === "works" ? 0 : r.verdict === "flat" ? 3 : 1; };
  return kinds.map((k, i) => ({ k, i })).sort((a, b) => place(a.k) - place(b.k)
    || (place(a.k) === 0 ? results[b.k].gain - results[a.k].gain : 0) || a.i - b.i).map((x) => x.k);
}

// ------------------------------------------------------- does it help, and when to try something else
// Sebastian, 2026-12-26: "if it's a consistency in it being bad, then just swap it to like, okay, maybe this doesn't
// work, so maybe you have to try it like this, maybe more positional play".
const RECENT = 60 * DAY;                          // training of longer ago says little about now
const FAIR = 30, SINCE = 8;                       // exercises before a part counts as really trained; games with that part in it, before and since
const BETTER = 0.85, STILL = 1, TOLD = 1.64;   // what a part costs you now, as a share of before: a clear gain (and how many times what luck does), no gain

// What a part cost you in some games beside what it costs your rating, how sure that is, and in points per ten moves.
function costIn(part, games, base) {
  const rows = games.map((g) => { const f = factsOf(g), n = f.moves[PHASE[part]]; return { n, lost: f.lost[part] || 0, due: n * usual(part, f.speed, base) }; }).filter((r) => r.n);
  const sum = (key) => rows.reduce((all, r) => all + r[key], 0), moves = sum("n"), due = sum("due");
  if (moves < LEAST || rows.length < SINCE || !due) return null;
  const share = sum("lost") / due;
  return { games: rows.length, share, spread: Math.sqrt(rows.reduce((all, r) => all + (r.lost - share * r.due) ** 2, 0)) / due, per: (10 * sum("lost")) / moves };
}

/**
 * Per part whether your training helps: { openings: { state, done, since (ms), games (since then, with that part in them), was, now, tried: [method], failed: [method] }, ... }.
 *   none    hardly trained, or no games from before it
 *   early   too few exercises or games to say
 *   better  you lose clearly less there than before you began
 *   stuck   really trained, enough games since, and every way you tried left it as it was
 * was and now: points of winning chances lost per ten moves in that part, before the training and since it (null: too few games).
 */
export function trends(games, log = attempts(), now = Date.now()) {
  const you = yourRating(games), out = {};
  const ids = new Map();
  for (const g of games) for (const m of g.mistakes) if (!m.lichess) ids.set(m.id, () => partOfMistake(m, g.colour));
  const mine = (key) => (ids.has(key) ? ids.get(key)() : null);
  const all = log.filter((e) => now - e.t < RECENT).map((e) => ({ t: e.t, what: studied(e, mine) })).filter((x) => x.what);
  const list = newestGames(games, 400).map((g) => ({ g, t: timeOf(g) }));
  const base = you ? onLichess(you.rating, you.site) : 0;
  for (const { key } of PARTS) {
    const own = all.filter((x) => x.what.part === key), row = { state: "none", done: own.length, since: own.length ? own[0].t : null, games: 0, was: null, now: null, tried: [], failed: [] };
    out[key] = row;
    if (!you || own.length < ENOUGH) continue;
    const before = list.filter((x) => x.t && x.t < own[0].t).slice(0, NEWEST).map((x) => x.g), was = costIn(key, before, base);
    if (!was || !was.share) continue;
    row.state = "early";
    row.was = was.per;
    const after = (t) => list.filter((x) => x.t > t).slice(0, NEWEST).map((x) => x.g);
    const against = (t) => {
      const c = costIn(key, after(t), base);
      if (!c) return "early";
      return c.share <= BETTER * was.share && was.share - c.share >= TOLD * Math.hypot(c.spread, was.spread) ? "better" : c.share > STILL * was.share ? "stuck" : "early";
    };
    const from = own[ENOUGH - 1].t, since = costIn(key, after(from), base);
    row.games = after(from).filter((g) => factsOf(g).moves[PHASE[key]]).length;
    row.now = since && since.per;
    const ways = new Map();
    for (const x of own) ways.set(x.what.method, [...(ways.get(x.what.method) || []), x.t]);
    row.tried = [...ways].filter(([, t]) => t.length >= ENOUGH).map(([method]) => method);
    row.failed = row.tried.filter((method) => against(ways.get(method)[ENOUGH - 1]) === "stuck");
    row.state = against(from) === "better" ? "better" : own.length >= FAIR && row.failed.length && row.failed.length === row.tried.length ? "stuck" : "early";
  }
  return out;
}

// Where a part that does not move may really be decided, the likeliest first.
/** The part that comes before one that does not move. */
export const behind = (part) => ROUND[part][0];
const ROUND = { openings: ["plans", "tactics"], loose: ["tactics", "plans"], tactics: ["loose", "plans"], plans: ["tactics", "endgames"], endgames: ["plans", "tactics"] };
/**
 * Another approach for a part that stays weak: { way: "method", method } first, another way to study the same thing; after two
 * of those { way: "part", part }, the part of the game that comes before it. Null when it is not stuck. `kinds` = how it can be studied.
 */
export function approach(part, all, kinds) {
  if (all[part].state !== "stuck") return null;
  const left = kinds.filter((k) => !all[part].tried.includes(k)), round = ROUND[part].find((p) => all[p].done < FAIR && all[p].state !== "stuck");
  if (left.length && (all[part].tried.length < 2 || !round)) return { way: "method", method: left[0] };
  return { way: "part", part: round || ROUND[part][0] };
}
