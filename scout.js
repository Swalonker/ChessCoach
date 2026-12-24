// Scout: what an opponent plays and where they go wrong, from their public games.
//
// Two reports. openingsReport needs no engine: first moves, openings with their
// results and the line they play most, for each colour. mistakesReport takes
// games the engine has been through (core.analyseGame) and sorts the opponent's
// mistakes into the weak-spot categories, each with examples to show on a board.

import { Position } from "./position.js?v=20261225b";
import { gameId } from "./core.js?v=20261225b";
import { openingName, speedOf } from "./bots.js?v=20261225b";
import { weakSpots, categoryOf } from "./weakspots.js?v=20261225b";

export const SCOUT_GAMES = 200;      // games read for the openings
const LINE_PLIES = 16;               // the common line is followed for 8 moves at most
const STORE_KEY = "chess-coach.scouts";
const MAX_SAVED = 6;

const when = (h) => ((h.UTCDate || h.Date || "") + " " + (h.UTCTime || h.StartTime || "")).trim();
const median = (xs) => (xs.length ? xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)] : null);
const scoreOf = (r) => (r.games ? Math.round((100 * (r.wins + r.draws / 2)) / r.games) : 0);
const blank = () => ({ games: 0, wins: 0, draws: 0, losses: 0 });

/** The newest `max` games of a PGN download, without reading the rest. */
export function newestChunks(text, max = SCOUT_GAMES) {
  const chunks = text.replace(/\r/g, "").split(/\n\s*\n(?=\[)/).filter((c) => c.trim());
  if (chunks.length <= max) return chunks.join("\n\n");
  const stamp = (c) => {
    const d = /\[(?:UTCDate|Date) "([^"]+)"\]/.exec(c), t = /\[(?:UTCTime|StartTime) "([^"]+)"\]/.exec(c);
    return (d ? d[1] : "") + " " + (t ? t[1] : "");
  };
  return chunks.map((c) => ({ c, s: stamp(c) })).sort((a, b) => b.s.localeCompare(a.s)).slice(0, max)
    .map((x) => x.c).join("\n\n");
}

// The line most of these games follow: at every move the most played one, for
// as long as enough games are still on it.
function commonLine(games) {
  const line = [];
  let left = games;
  const need = Math.max(2, Math.ceil(games.length * 0.3));
  for (let ply = 0; ply < LINE_PLIES; ply++) {
    const counts = new Map();
    for (const g of left) {
      const m = g.moves[ply];
      if (m) counts.set(m.uci, (counts.get(m.uci) || 0) + 1);
    }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (!top || (top[1] < need && ply >= 2) || (top[1] < 2 && games.length > 1 && ply >= 2)) break;
    const sample = left.find((g) => g.moves[ply] && g.moves[ply].uci === top[0]).moves[ply];
    line.push({ uci: top[0], san: sample.san, count: top[1], of: left.length });
    left = left.filter((g) => g.moves[ply] && g.moves[ply].uci === top[0]);
  }
  return line;
}

function sideReport(own, colour) {
  const total = blank();
  const groups = new Map(), firsts = new Map(), answers = new Map();
  for (const x of own) {
    const g = x.g;
    tally(total, x.result);
    const name = openingOf(g.headers);
    if (!groups.has(name)) groups.set(name, { name, ...blank(), list: [] });
    const group = groups.get(name);
    tally(group, x.result);
    group.list.push(g);
    const first = g.moves[0], reply = g.moves[1];
    if (colour === "w" && first) firsts.set(first.san, (firsts.get(first.san) || 0) + 1);
    if (colour === "b" && first && reply) {
      if (!answers.has(first.san)) answers.set(first.san, { to: first.san, games: 0, replies: new Map() });
      const a = answers.get(first.san);
      a.games += 1;
      a.replies.set(reply.san, (a.replies.get(reply.san) || 0) + 1);
    }
  }
  const share = (n, of) => Math.round((100 * n) / Math.max(1, of));
  const openings = [...groups.values()].sort((a, b) => b.games - a.games).slice(0, 8).map((o) => ({
    name: o.name, games: o.games, wins: o.wins, draws: o.draws, losses: o.losses,
    score: scoreOf(o), share: share(o.games, total.games), line: commonLine(o.list),
  }));
  // Where they score worst: an opening they play often enough for it to mean something.
  const floor = Math.max(4, Math.ceil(total.games * 0.06));
  const worst = openings.filter((o) => o.name !== OTHER && o.games >= floor && o.score <= 45 && o.score <= scoreOf(total) - 8)
    .sort((a, b) => a.score - b.score)[0] || null;
  return {
    ...total, score: scoreOf(total),
    first: [...firsts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([san, count]) => ({ san, count, share: share(count, total.games) })),
    answers: [...answers.values()].sort((a, b) => b.games - a.games).filter((a, i) => i < 3 && a.games >= (total.games < 12 ? 1 : 3))
      .map((a) => ({ to: a.to, games: a.games,
        replies: [...a.replies.entries()].sort((x, y) => y[1] - x[1]).slice(0, 2)
          .map(([san, count]) => ({ san, count, share: share(count, a.games) })) })),
    openings, worst: worst ? worst.name : null,
  };
}

// Chess.com names an opening in a link, where apostrophes and hyphens are lost.
const tidy = (name) => name.replace(/\b(King|Queen|Bishop|Alekhine|Bird|Petrov|Philidor|Larsen|Grob|Owen|Anderssen|Van t Kruij)s\b/g, "$1's")
  .replace(/\bCaro Kann\b/, "Caro-Kann").replace(/\b(Nimzo|Bogo|Old|Anglo|Neo) (Indian|Larsen|Grunfeld)\b/g, "$1-$2")
  .replace(/\bKings Fianchetto\b/, "King's Fianchetto").replace(/\bNimzowitsch Larsen\b/, "Nimzowitsch-Larsen");

/** The opening's family name from a game's headers, as shown on the page. */
export const OTHER = "Other openings";       // games without a name for it
export const openingOf = (headers) => tidy(openingName(headers) || headers.ECO || OTHER);

function tally(r, result) {
  r.games += 1;
  if (result === "win") r.wins += 1; else if (result === "loss") r.losses += 1; else r.draws += 1;
}

/**
 * The opponent's openings from games read by core.readGames (finished, standard).
 * Returns null when none of the games are theirs. The second value lists their
 * games newest first, for the engine: [{ g, colour }].
 */
export function openingsReport(games, username, site) {
  const who = String(username).toLowerCase();
  const own = games.map((g) => {
    const h = g.headers;
    const colour = (h.White || "").toLowerCase() === who ? "w" : (h.Black || "").toLowerCase() === who ? "b" : null;
    if (!colour || !g.moves.length) return null;
    const won = (h.Result === "1-0" && colour === "w") || (h.Result === "0-1" && colour === "b");
    const result = h.Result === "1/2-1/2" ? "draw" : won ? "win" : "loss";
    return { g, colour, result, when: when(h) };
  }).filter(Boolean).sort((a, b) => b.when.localeCompare(a.when));
  if (!own.length) return [null, []];

  const newest = own[0].g.headers;
  const name = (own[0].colour === "w" ? newest.White : newest.Black) || username;
  const speeds = {}, ratings = {};
  let timeLosses = 0, quickLosses = 0, plies = 0;
  for (const x of own) {
    const h = x.g.headers, speed = speedOf(h.TimeControl);
    speeds[speed] = (speeds[speed] || 0) + 1;
    const elo = Number(x.colour === "w" ? h.WhiteElo : h.BlackElo);
    if (Number.isFinite(elo) && elo > 0) (ratings[speed] || (ratings[speed] = [])).push(elo);
    plies += x.g.moves.length;
    if (x.result === "loss") {
      if (/time/i.test(h.Termination || "")) timeLosses += 1;
      if (x.g.moves.length < 50) quickLosses += 1;
    }
  }
  const speed = Object.entries(speeds).sort((a, b) => b[1] - a[1])[0][0];
  const white = own.filter((x) => x.colour === "w"), black = own.filter((x) => x.colour === "b");
  const w = sideReport(white, "w"), b = sideReport(black, "b");
  const report = {
    id: `${site}:${who}`, site, username: String(username), name,
    rating: Math.round(median((ratings[speed] || []).slice(0, 30)) || 0) || null, speed,
    made: new Date().toISOString(),
    games: own.length,
    wins: w.wins + b.wins, draws: w.draws + b.draws, losses: w.losses + b.losses,
    timeLosses, quickLosses, length: Math.round(plies / own.length / 2),
    sides: { w, b },
    analysed: [],            // trimmed records from the engine, see trimRecord
  };
  return [report, own];
}

/** What is kept of an analysed game: enough to sort and show its mistakes. */
export function trimRecord(record, headers) {
  return {
    id: record.id, colour: record.colour, result: record.result, date: record.date,
    opponent: record.opponent, opening: headers ? openingOf(headers) : record.opening, moves: record.moves,
    mistakes: record.mistakes.map((m) => ({
      id: m.id, move_no: m.move_no, fen: m.fen, played: m.played, best: m.best, drop: m.drop,
      severity: m.severity, phase: m.phase, tag: m.tag, clock: m.clock, last_move: m.last_move,
      refutation: m.refutation,
    })),
  };
}

/** The games the engine should look at next: the newest ones not done yet, long enough to say something. */
export function toAnalyse(own, done, count) {
  const seen = new Set(done.map((r) => r.id));
  return own.filter((x) => x.g.moves.length >= 16 && !seen.has(gameId(x.g))).slice(0, count).map((x) => x.g);
}

// The weak-spot categories, said about someone else, each with what to do about it.
export const SPOTS = {
  missedMate: { name: "Misses checkmates", tip: "A bad position against them is not lost yet. Keep playing." },
  allowedMate: { name: "Walks into mate", tip: "Aim pieces at their king. They overlook mate threats." },
  hanging: { name: "Leaves pieces hanging", tip: "After each of their moves, look for what is no longer defended." },
  free: { name: "Misses captures that win", tip: "What you leave loose often survives. Still, do not count on it." },
  takeback: { name: "Forgets to take back", tip: "After you take something, they do not always take back." },
  fork: { name: "Misses forks", tip: "They rarely punish two loose pieces. Set up your own forks instead." },
  pin: { name: "Misses pins and skewers", tip: "Put rooks and bishops on lines with two of their pieces." },
  tactic: { name: "Misses tactics", tip: "Keep the position sharp. Checks and captures go unnoticed." },
  opening: { name: "Slips in the opening", tip: "Develop fast and open the centre before they have castled." },
  middlegame: { name: "Drifts in quiet positions", tip: "Stay calm and improve your pieces. Theirs end up on worse squares." },
  endgame: { name: "Gives away endgames", tip: "Trade pieces. Their endgames lose points." },
};

/**
 * The opponent's mistakes by category, most frequent first, or null without any.
 * { cats: [{ key, name, tip, count, share, examples: [{ m, g }] }], phases, games, mistakes, rushed }
 */
export function mistakesReport(records) {
  const spots = weakSpots(records);
  if (!spots) return null;
  const all = records.flatMap((g) => g.mistakes.map((m) => ({ m, g })));
  const cats = spots.cats.map((c) => {
    const own = all.filter((x) => categoryOf(x.m, x.g.colour === "White" ? "w" : "b") === c.key);
    // The clearest examples first: the biggest drops, one per game where possible.
    const picked = [], games = new Set();
    for (const x of own.slice().sort((a, b) => b.m.drop - a.m.drop)) {
      if (games.has(x.g.id) && own.length > 3) continue;
      games.add(x.g.id);
      picked.push(x);
      if (picked.length === 3) break;
    }
    return { key: c.key, ...SPOTS[c.key], count: c.count, share: c.share, lost: c.lost, examples: picked };
  }).sort((a, b) => b.count - a.count || b.lost - a.lost);
  const timed = all.filter((x) => x.m.clock !== null && x.m.clock !== undefined);
  const rushed = timed.length >= 6 ? Math.round((100 * timed.filter((x) => x.m.clock < 30).length) / timed.length) : null;
  return { cats, phases: spots.phases, games: records.length, mistakes: all.length, rushed };
}

const squares = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);

function step(fen, move) {
  try {
    const board = new Position(fen);
    const m = typeof move === "string" && /^[a-h][1-8][a-h][1-8]/.test(move)
      ? board.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
      : board.move(move);
    return { fen: board.fen(), san: m.san, last: [m.from, m.to], mate: board.isCheckmate() };
  } catch (err) { return null; }
}

/**
 * One mistake as frames for a small board: the position, the move they played,
 * how it is punished, and the move that was better. `ink` holds the colours.
 */
export function exampleFrames(m, ink) {
  const frames = [{ fen: m.fen, last: squares(m.last_move), label: `Move ${m.move_no}`, arrows: [],
    caption: `Move ${m.move_no}, ${m.fen.split(" ")[1] === "w" ? "White" : "Black"} to move.` }];
  const played = step(m.fen, m.played);
  if (played) {
    const mark = m.severity === "Blunder" ? "??" : "?";
    frames.push({ fen: played.fen, last: played.last, label: m.played + mark,
      arrows: [{ from: played.last[0], to: played.last[1], color: ink.played }],
      caption: m.tag === "Missed mate" ? `They played **${m.played}** and missed a mate.` : `They played **${m.played}${mark}**` });
    let at = played.fen;
    for (const [i, uci] of (m.refutation || []).slice(0, 3).entries()) {
      const next = step(at, uci);
      if (!next) break;
      const punisher = i % 2 === 0;
      frames.push({ fen: next.fen, last: next.last, label: next.san,
        arrows: [{ from: next.last[0], to: next.last[1], color: punisher ? ink.best : ink.reply }],
        caption: i === 0 ? (next.mate ? `**${next.san}** is checkmate.` : `**${next.san}** punishes it.`)
          : next.mate ? `**${next.san}** is checkmate.` : `**${next.san}**` });
      at = next.fen;
      if (next.mate) break;
    }
  }
  const best = step(m.fen, m.best);
  if (best) {
    frames.push({ fen: m.fen, last: squares(m.last_move), label: "Better",
      arrows: [{ from: best.last[0], to: best.last[1], color: ink.best }],
      caption: m.tag === "Missed mate" ? `**${m.best}** ${best.mate ? "was checkmate" : "led to mate"}.` : `**${m.best}** was the move.` });
  }
  return frames;
}

/** An opening's common line as frames, with how many games followed each move. */
export function lineFrames(line) {
  const frames = [{ fen: new Position().fen(), last: null, label: "Start", caption: "" }];
  line.forEach((mv, i) => {
    const next = step(frames[frames.length - 1].fen, mv.uci);
    if (!next) return;
    const no = Math.floor(i / 2) + 1;
    frames.push({ fen: next.fen, last: next.last, label: (i % 2 ? "" : no + ".") + next.san,
      caption: `**${no}${i % 2 ? "…" : "."}${next.san}** · ${mv.count} of ${mv.of} games` });
  });
  return frames;
}

// ------------------------------------------------------------ saved scouts
// Kept in this browser: the reports, not the games.
export const scoutStore = {
  list() {
    try {
      const got = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
      return Array.isArray(got) ? got.filter((r) => r && r.id && r.sides) : [];
    } catch (err) { return []; }
  },
  get(id) { return this.list().find((r) => r.id === id) || null; },
  save(report) {
    const rest = this.list().filter((r) => r.id !== report.id);
    let all = [report, ...rest].slice(0, MAX_SAVED);
    // Room is limited: drop the oldest until it fits.
    while (all.length) {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(all)); return true; } catch (err) { all = all.slice(0, -1); }
    }
    return false;
  },
  remove(id) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.list().filter((r) => r.id !== id))); } catch (err) { /* nothing to do */ }
  },
};
