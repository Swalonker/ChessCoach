// Fair play: how likely it is that the opponent in an imported game had engine help.
//
// Stockfish looks at every move the opponent made once the opening is over and
// the game is not yet decided, and counts two things: how often they played
// Stockfish's first choice, and how many centipawns they lost per move. Both
// are compared with what is usual at the opponent's own rating, and with what
// a player copying an engine looks like. Cheaters are rare and strong honest
// games are common, so the answer starts from a low base rate and one game
// can only move it so far. It is an estimate for deciding whether a report is
// worth sending, not proof.
import { Chess } from "./chess.js?v=2026123131m";
import { siteOf, tag, onChesscom, gamesOf } from "./sites.js?v=2026123131m";

const STORE_KEY = "chess-coach.fair-play";
const KEEP = 80;
const NODES = 90000;
const SKIP_PLIES = 12;          // the first 6 moves of each side are mostly book
const DECIDED = 600;            // a side this far ahead (cp) has many good moves: skip
const CAP = 300;                // one blunder counts at most this much
export const MIN_MOVES = 10;    // fewer counted moves than this: too little to tell
const PRIOR = 0.02;             // share of online opponents who use engine help
const DAMP = 0.6;               // the two measures overlap, so their evidence is not counted twice

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** What an honest player of this rating (Chess.com's scale) usually shows in one game. */
export function usual(elo) {
  return { match: clamp(0.20 + 0.00015 * elo, 0.30, 0.62), acpl: clamp(150 - 0.05 * elo, 18, 110) };
}
const ENGINE = { match: 0.72, acpl: 10 };

const logPdf = (x, mean, sd) => -0.5 * ((x - mean) / sd) ** 2 - Math.log(sd);

/**
 * The chance of engine help, from the counted moves of `games` games together; elo on Chess.com's scale.
 * How well someone plays swings from game to game, so more games narrow it down, more moves only up to a point.
 */
export function estimate({ moves, matched, loss, games = 1 }, elo) {
  if (moves < MIN_MOVES) return null;
  const match = matched / moves, acpl = loss / moves;
  const u = usual(elo), spread = Math.sqrt(Math.max(30 / moves, 0.72 / games));
  const sdMatch = (p) => Math.sqrt(p * (1 - p) / moves + 0.07 ** 2 / games);
  const llr = logPdf(match, ENGINE.match, sdMatch(ENGINE.match)) - logPdf(match, u.match, sdMatch(u.match))
    // Loss per move is skewed (a few bad moves pull it up), so it is compared on a log scale.
    + logPdf(Math.log(acpl + 5), Math.log(ENGINE.acpl + 5), 0.4 * spread) - logPdf(Math.log(acpl + 5), Math.log(u.acpl + 5), 0.45 * spread);
  const odds = PRIOR / (1 - PRIOR) * Math.exp(clamp(DAMP * llr, -30, 30));
  return { chance: odds / (1 + odds), match, acpl, usual: u };
}

/** The chance as a range people can act on, never a precise number. */
export const BANDS = [
  { max: 0.05, range: "under 5%", word: "Very unlikely", tone: "ok" },
  { max: 0.2, range: "5–20%", word: "Unlikely", tone: "ok" },
  { max: 0.5, range: "20–50%", word: "Possible", tone: "warn" },
  { max: 0.8, range: "50–80%", word: "Likely", tone: "bad" },
  { max: 1.01, range: "over 80%", word: "Very likely", tone: "bad" },
];
export const bandOf = (chance) => BANDS.findIndex((b) => chance < b.max);

/** The site and opponent of an imported game, or null when it is not from Lichess or Chess.com. */
export function sourceOf(game) {
  const pgn = game && game.pgn || "";
  const where = siteOf(pgn);
  const them = game.colour === "Black" ? "White" : "Black";
  const name = tag(pgn, them), elo = Number(tag(pgn, `${them}Elo`)) || null;
  if (!where || !name || !elo) return null;
  return { where, name, elo, key: game.key || game.id, id: gameId(pgn) };
}
const gameId = (pgn) => `${tag(pgn, "Site")} ${tag(pgn, "Link")}`.trim();
/** A rating on Chess.com's scale, which usual() is written for. */
export const scaled = (elo, where) => onChesscom(elo, where);

/**
 * The opponent's newest other games, as [{ plies, side, elo }]: `count` at most, finished, standard chess,
 * long enough to say something.
 */
export async function recentGames(download, readGames, src, count = 5) {
  const text = await gamesOf(download, src.where, src.name, { max: count + 3, months: 1 }, () => {});
  const out = [];
  const games = readGames(text).filter((g) => g.pgn && !/\[Variant "(?!Standard)/.test(g.pgn) && gameId(g.pgn) !== src.id);
  // Chess.com gives a month oldest first, Lichess newest first: newest first either way.
  games.sort((a, b) => `${tag(b.pgn, "UTCDate") || tag(b.pgn, "Date")} ${tag(b.pgn, "UTCTime") || tag(b.pgn, "EndTime")}`
    .localeCompare(`${tag(a.pgn, "UTCDate") || tag(a.pgn, "Date")} ${tag(a.pgn, "UTCTime") || tag(a.pgn, "EndTime")}`));
  for (const g of games) {
    const side = tag(g.pgn, "White").toLowerCase() === src.name.toLowerCase() ? "w"
      : tag(g.pgn, "Black").toLowerCase() === src.name.toLowerCase() ? "b" : null;
    const elo = side && Number(tag(g.pgn, side === "w" ? "WhiteElo" : "BlackElo"));
    if (!side || !elo) continue;
    const plies = [];
    try {
      const board = new Chess();
      board.loadPgn(g.pgn);
      for (const m of board.history({ verbose: true })) plies.push({ uci: m.from + m.to + (m.promotion || ""), before: m.before, after: m.after });
    } catch (err) { continue; }
    if (plies.length < 30) continue;
    out.push({ plies, side, elo });
    if (out.length >= count) break;
  }
  return out;
}

/** Where to report the opponent. */
export function reportUrl(src) {
  const name = encodeURIComponent(src.name);
  return src.where === "lichess" ? `https://lichess.org/report?username=${name}&reason=cheat`
    : `https://www.chess.com/member/${name}`;
}

/** Has the site already closed or marked the account for breaking its fair-play rules? */
export async function accountFlag(src) {
  try {
    const name = encodeURIComponent(src.name);
    if (src.where === "lichess") {
      const res = await fetch(`https://lichess.org/api/user/${name}`);
      if (!res.ok) return null;
      const u = await res.json();
      return u.tosViolation ? "Lichess has marked this account for breaking its rules" : null;
    }
    const res = await fetch(`https://api.chess.com/pub/player/${name.toLowerCase()}`);
    if (!res.ok) return null;
    const u = await res.json();
    return /fair_play/.test(u.status || "") ? "Chess.com closed this account for fair play" : null;
  } catch (err) { return null; }
}

/**
 * Counts the opponent's moves against Stockfish. plies: [{uci, before, after}]; side "w"/"b"
 * is the opponent's colour. stop() ends early; onStep(done, total) reports progress.
 */
export async function measure(engine, plies, side, { stop = () => false, onStep = () => {} } = {}) {
  const sign = side === "w" ? 1 : -1;
  const todo = plies.map((p, i) => ({ p, i })).filter(({ p, i }) => i >= SKIP_PLIES && p.before.split(" ")[1] === side
    && new Chess(p.before).moves().length > 1);
  const out = { moves: 0, matched: 0, loss: 0 };
  let done = 0;
  for (const { p } of todo) {
    if (stop()) return null;
    const lines = await engine.lines(p.before, NODES, 2);
    done += 1;
    onStep(done, todo.length);
    if (!lines.length) continue;
    const best = sign * lines[0].cp;
    if (Math.abs(best) > DECIDED) continue;
    let mine;
    if (lines[0].pv[0] === p.uci) mine = best;
    else {
      const other = lines.find((l) => l.pv[0] === p.uci);
      mine = other ? sign * other.cp : sign * (await engine.evaluate(p.after, NODES)).cp;
    }
    out.moves += 1;
    if (lines[0].pv[0] === p.uci) out.matched += 1;
    out.loss += clamp(best - mine, 0, CAP);
  }
  return out;
}

export function remembered(key) {
  try { return (JSON.parse(localStorage.getItem(STORE_KEY)) || {})[key] || null; } catch (err) { return null; }
}
export function remember(key, result) {
  try {
    const all = JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    delete all[key];
    all[key] = result;
    const keys = Object.keys(all);
    for (const k of keys.slice(0, Math.max(0, keys.length - KEEP))) delete all[k];
    localStorage.setItem(STORE_KEY, JSON.stringify(all));
  } catch (err) { /* storage full or blocked */ }
}
