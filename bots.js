// Player bots: a bot built from one player's public games, and bot-vs-bot battles.
//
// A bot is plain data (see buildBot) so it can be saved anywhere: today in this
// browser's localStorage, later on a server under a user account. Only botStore
// knows where bots are kept; swap it for an API client when accounts arrive.
//
// How a bot chooses a move:
//   1. Its book: in a position the player has reached in their own games (first
//      15 moves), it plays one of the moves they played there, as often as they did.
//   2. Otherwise it thinks: the engine lists its best few moves and the bot picks
//      among them with a spread that fits the player's rating (stronger players
//      stick closer to the best move). Its style nudges the pick: a player who
//      captures and checks a lot prefers sharp moves when they are close.
//   3. Now and then it slips, about as often as players of that rating do: it
//      plays a natural-looking move without checking it.

import { Chess } from "./chess.js?v=2026123131m";
import { Engine, legalMoves, winPct, MISTAKE_DROP, BLUNDER_DROP } from "./core.js?v=2026123131m";
import { onChesscom, openingWords, siteOf, speedOf } from "./sites.js?v=2026123131m";

export const BOT_VERSION = 1;
const BOOK_PLIES = 30;            // the book covers the first 15 moves
const MAX_PLIES = 240;            // a battle longer than this is called a draw
const JUDGE_NODES = 40000;        // the neutral look that grades every move
const STORE_KEY = "chess-coach.bots";
const MAX_BOTS = 24;

const spot = (fen) => fen.split(" ").slice(0, 4).join(" ");
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const median = (xs) => {
  if (!xs.length) return null;
  const s = xs.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

// ------------------------------------------------------------ building a bot

// Lichess puts the opening's name in the PGN, Chess.com a link to it.
export function openingName(h) {
  if (h.Opening && h.Opening !== "?") return h.Opening.split(":")[0].trim();
  const url = h.ECOUrl || "";
  const m = /\/openings\/([^?#]+)/.exec(url);
  if (!m) return null;
  return openingWords(decodeURIComponent(m[1]).replace(/-\d.*$/, "").replace(/-/g, " ").split(" with ")[0]
    .replace(/\s+(Defense|Opening|Game|Attack|Gambit)\b.*$/, " $1").trim()) || null;
}

/**
 * Build a bot from games read by core.readGames. `names` is the player's username, or a list for someone who
 * plays under several; they are matched against the White and Black names, ignoring case. Returns null when none
 * of the games are the player's.
 */
export function buildBot(games, names, site) {
  const [username] = [names].flat(), all = new Set([names].flat().map((name) => String(name).toLowerCase()));
  const plays = (name) => all.has((name || "").toLowerCase());
  const mine = games
    .filter((g) => (g.headers.Variant || "Standard").toLowerCase() === "standard")
    .map((g) => ({ g, colour: plays(g.headers.White) ? "w" : plays(g.headers.Black) ? "b" : null }))
    .filter((x) => x.colour)
    .sort((a, b) => when(b.g).localeCompare(when(a.g)));
  if (!mine.length) return null;

  const book = {}, depth = {};
  const openings = { w: {}, b: {} };
  const firstMoves = { w: {}, b: {} };
  const kinds = new Map();             // "lichess blitz": how often it was played, and the newest ratings
  let moves = 0, captures = 0, checks = 0, castled = 0, castleMove = 0, plies = 0;
  let wins = 0, losses = 0, draws = 0, resigned = 0;
  let name = username;

  for (const { g, colour } of mine) {
    const h = g.headers;
    name = (colour === "w" ? h.White : h.Black) || name;
    const elo = Number(colour === "w" ? h.WhiteElo : h.BlackElo);
    const from = siteOf(g.pgn), speed = speedOf(h.TimeControl, from), key = `${from} ${speed}`;
    if (!kinds.has(key)) kinds.set(key, { from, speed, games: 0, ratings: [] });
    const kind = kinds.get(key);
    kind.games += 1;
    if (Number.isFinite(elo) && elo > 0 && kind.ratings.length < 40) kind.ratings.push(elo);
    const op = openingName(h);
    if (op) openings[colour][op] = (openings[colour][op] || 0) + 1;
    const result = h.Result;
    const won = (result === "1-0" && colour === "w") || (result === "0-1" && colour === "b");
    const lost = (result === "1-0" && colour === "b") || (result === "0-1" && colour === "w");
    if (won) wins++; else if (lost) losses++; else if (result === "1/2-1/2") draws++;
    const last = g.moves[g.moves.length - 1];
    if (lost && last && !/#$/.test(last.san) && /resign|normal/i.test(h.Termination || "normal")) resigned++;
    plies += g.moves.length;

    let didCastle = false;
    g.moves.forEach((m, i) => {
      if (m.color !== colour) return;
      moves++;
      if (/x/.test(m.san)) captures++;
      if (/[+#]$/.test(m.san)) checks++;
      if (!didCastle && /^O-O/.test(m.san)) { didCastle = true; castled++; castleMove += Math.floor(i / 2) + 1; }
      if (i < 2) {
        // Their first move as White, or their answer to White's first move as Black.
        const key = colour === "w" ? m.san : `${g.moves[0].san} ${m.san}`;
        firstMoves[colour][key] = (firstMoves[colour][key] || 0) + 1;
      }
      if (i < BOOK_PLIES) {
        const k = spot(m.before);
        const entry = book[k] || (book[k] = {});
        entry[m.uci] = (entry[m.uci] || 0) + 1;
        depth[k] = Math.min(depth[k] ?? i, i);
      }
    });
  }

  // Positions seen only once deep in the opening are noise; keep the first few
  // moves always, deeper ones only when the player has been there twice.
  for (const [k, entry] of Object.entries(book)) {
    const total = Object.values(entry).reduce((a, b) => a + b, 0);
    if (total < 2 && depth[k] >= 12) delete book[k];
  }

  // The rating at the speed they play most, on the site they play it on: a middle of blitz and bullet, or of two sites, is nobody's.
  const most = [...kinds.values()].sort((a, b) => b.games - a.games), usual = most.find((kind) => kind.ratings.length) || most[0];
  const top = (counts, n) => Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, n)
    .map(([what, count]) => ({ what, count }));
  const games_ = mine.length;
  return {
    version: BOT_VERSION,
    id: `${site}:${String(username).toLowerCase()}`,
    owner: null,                       // the account that made it, once there are accounts
    source: { site, username: String(username) },
    name,
    rating: Math.round(median(usual.ratings) || 1500),
    scale: usual.from,                 // the site whose number that is, for strengthOf
    built: new Date().toISOString(),
    games: games_,
    speed: usual.speed,
    record: { wins, losses, draws },
    openings: { w: top(openings.w, 3), b: top(openings.b, 3) },
    firstMoves: { w: top(firstMoves.w, 3), b: top(firstMoves.b, 4) },
    style: {
      captures: moves ? captures / moves : 0.18,
      checks: moves ? checks / moves : 0.05,
      castles: games_ ? castled / games_ : 0.8,
      castleMove: castled ? Math.round(castleMove / castled) : null,
      length: games_ ? Math.round(plies / games_ / 2) : 40,
      resigns: losses ? resigned / losses : 0.7,
    },
    book,
  };
}

const when = (g) => ((g.headers.UTCDate || g.headers.Date || "") + " " + (g.headers.UTCTime || "")).trim();

// ------------------------------------------------------------ how it plays

/**
 * Playing strength from the rating: how far from the best move it strays, how often it slips. The ratings are
 * Chess.com's: over 40 games against itself a bot of 1300 lost as much per move as 1150 there, one of 1700 as 1850.
 */
export function strength(rating) {
  const r = clamp(rating, 400, 3000);
  return {
    spread: clamp(230 - 0.095 * r, 18, 190),                 // centipawns: softmax temperature
    slip: clamp(0.13 * Math.exp(-(r - 800) / 520), 0.004, 0.16),
    nodes: Math.round(clamp(1500 * Math.exp((r - 800) / 420), 1500, 120000)),
    resignAt: clamp(380 + (2500 - r) * 0.55, 450, 1300),       // gives up when this far behind
  };
}

/** The strength of a bot: its rating is a number of the site its games are from. */
export const strengthOf = (bot) => strength(onChesscom(bot.rating, bot.scale || (bot.source && bot.source.site) || ""));

/** One line a person can read about the bot's style. */
export function styleNotes(bot) {
  const s = bot.style, notes = [];
  if (s.captures > 0.24 || s.checks > 0.075) notes.push("Sharp: captures and checks a lot");
  else if (s.captures < 0.16 && s.checks < 0.045) notes.push("Calm: builds up before striking");
  if (s.castles > 0.85 && s.castleMove && s.castleMove <= 9) notes.push(`Castles early (move ${s.castleMove} on average)`);
  else if (s.castles < 0.55) notes.push("Often leaves the king in the centre");
  if (s.resigns < 0.35) notes.push("Never gives up: plays lost games to the end");
  if (s.length > 48) notes.push("Long games: likes to grind");
  else if (s.length < 30) notes.push("Short games: decided early");
  const st = strengthOf(bot);
  notes.push(`Slips about once every ${Math.round(1 / st.slip)} moves, like most ${bot.rating} players`);
  return notes;
}

/** The book move for this position, picked as often as the player picked it. */
function bookMove(bot, fen, rnd) {
  const entry = bot.book[spot(fen)];
  if (!entry) return null;
  const legal = new Set(legalMoves(fen));
  const options = Object.entries(entry).filter(([uci]) => legal.has(uci));
  const total = options.reduce((a, [, n]) => a + n, 0);
  if (!total) return null;
  let pick = rnd() * total;
  for (const [uci, n] of options) {
    pick -= n;
    if (pick < 0) return { uci, times: n, total };
  }
  return { uci: options[0][0], times: options[0][1], total };
}

// A slip: a move a hurried player might play. Captures, checks and forward moves
// come to mind first. Never the engine's best move.
function slipMove(fen, avoid, rnd) {
  const all = new Chess(fen).moves({ verbose: true });
  const queens = /q/.test(fen.split(" ")[0]) && /Q/.test(fen.split(" ")[0]);
  const weighted = all.map((m) => {
    const uci = m.from + m.to + (m.promotion || "");
    if (uci === avoid) return null;
    let w = 1;
    if (m.captured) w += 3;
    if (/\+/.test(m.san)) w += 2;
    const up = m.color === "w" ? Number(m.to[1]) - Number(m.from[1]) : Number(m.from[1]) - Number(m.to[1]);
    if (up > 0) w += 1;
    // Nobody walks their king about while the queens are on, however rushed.
    if (m.piece === "k" && !m.flags.includes("k") && !m.flags.includes("q")) w *= queens ? 0 : 0.5;
    if (m.promotion && m.promotion !== "q") w *= 0.1;
    return { uci, w };
  }).filter((m) => m && m.w > 0);
  const total = weighted.reduce((a, b) => a + b.w, 0);
  let pick = rnd() * total;
  for (const m of weighted) { pick -= m.w; if (pick < 0) return m.uci; }
  return weighted.length ? weighted[0].uci : avoid;
}

/** An engine that can list several candidate moves at once (MultiPV). Scores are from the mover's side. */
export class BotEngine extends Engine {
  candidates(fen, nodes, count = 5) {
    const run = async () => {
      await this.start();
      if (this.multi !== count) { this.worker.postMessage(`setoption name MultiPV value ${count}`); this.multi = count; }
      return new Promise((resolve) => {
        const lines = new Map();
        this.listener = (line) => {
          if (line.startsWith("info") && line.includes(" pv ") && line.includes(" score ")) {
            const score = line.match(/ score (cp|mate) (-?\d+)/);
            const k = Number((line.match(/ multipv (\d+)/) || [0, 1])[1]);
            const pv = line.match(/ pv (.+)$/);
            if (!score || !pv) return;
            const value = Number(score[2]);
            const cp = score[1] === "mate" ? (value > 0 ? 10000 - value : -10000 - value) : value;
            lines.set(k, { uci: pv[1].trim().split(/\s+/)[0], cp, mate: score[1] === "mate" ? value : null });
          } else if (line.startsWith("bestmove")) {
            this.listener = null;
            const best = line.split(/\s+/)[1];
            const list = [...lines.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
            if (!list.length && best && best !== "(none)") list.push({ uci: best, cp: 0, mate: null });
            resolve(list);
          }
        };
        this.worker.postMessage("ucinewgame");
        this.worker.postMessage("position fen " + fen);
        this.worker.postMessage("go nodes " + nodes);
      });
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }
}

/** A small seeded random generator, so a battle can be replayed exactly. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Choose the bot's move. Returns { uci, kind: "book" | "think" | "slip", ...details, eval }.
 * `eval` is the engine's view (centipawns, the mover's side) of the best move, when it looked.
 */
export async function chooseMove(bot, fen, engine, rnd, { ply = 0 } = {}) {
  if (ply < BOOK_PLIES) {
    const b = bookMove(bot, fen, rnd);
    if (b) return { ...b, kind: "book" };
  }
  const st = strengthOf(bot);
  const list = await engine.candidates(fen, st.nodes, 5);
  if (!list.length) return null;
  const best = list[0];
  // A forced mate on the board is not missed by anyone above beginner level.
  if (best.mate !== null && best.mate > 0 && best.mate <= 2 && bot.rating >= 1000) {
    return { uci: best.uci, kind: "think", rank: 1, eval: best.cp, best: best.uci };
  }
  if (list.length > 1 && rnd() < st.slip) {
    return { uci: slipMove(fen, best.uci, rnd), kind: "slip", eval: best.cp, best: best.uci };
  }
  const board = new Chess(fen);
  const sharp = clamp((bot.style.captures - 0.19) * 300 + (bot.style.checks - 0.055) * 600, -35, 35);
  const weights = list.map((c) => {
    let score = c.cp;
    try {
      const m = board.move({ from: c.uci.slice(0, 2), to: c.uci.slice(2, 4), promotion: c.uci[4] });
      if (m.captured || /\+/.test(m.san)) score += sharp;
      board.undo();
    } catch (err) { /* skip the nudge */ }
    return Math.exp((score - best.cp) / st.spread);
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let pick = rnd() * total, i = 0;
  for (; i < weights.length - 1; i++) { pick -= weights[i]; if (pick < 0) break; }
  return { uci: list[i].uci, kind: "think", rank: i + 1, of: list.length, eval: best.cp, chosen: list[i].cp, best: best.uci };
}

/**
 * Play a whole game between two bots. Calls onMove for every move as soon as it
 * is chosen and resolves with the result. `shouldStop()` ends it early.
 *
 * Each move carries `grade` ("mistake", "blunder" or null) and `chances` (the
 * mover's winning chances before and after), judged by the engine's look at the
 * next position. Book moves and the last move are not judged.
 */
export async function battle(white, black, engine, { seed = Date.now(), onMove = () => {}, shouldStop = () => false } = {}) {
  const rnd = seeded(seed);
  const board = new Chess();
  const moves = [];
  const behind = { w: 0, b: 0 };
  let judge = 20;   // the start position, from White's side
  // At least as deep as the stronger bot looks, so its own moves are judged fairly.
  const judgeNodes = Math.max(JUDGE_NODES, strengthOf(white).nodes, strengthOf(black).nodes);
  let result = null;
  while (!result) {
    if (shouldStop()) return { result: "*", reason: "stopped", moves };
    const fen = board.fen(), turn = board.turn(), bot = turn === "w" ? white : black;
    const ply = moves.length;
    const choice = await chooseMove(bot, fen, engine, rnd, { ply });
    if (shouldStop()) return { result: "*", reason: "stopped", moves };
    if (!choice) break;
    // Resigning: well behind for two of its own moves in a row, after move 20.
    if (choice.eval !== undefined) {
      const st = strengthOf(bot);
      behind[turn] = choice.eval < -st.resignAt ? behind[turn] + 1 : 0;
      if (behind[turn] >= 2 && ply >= 40 && bot.style.resigns >= 0.2) {
        result = { result: turn === "w" ? "0-1" : "1-0", reason: "resigns", loser: turn };
        break;
      }
    }
    const made = board.move({ from: choice.uci.slice(0, 2), to: choice.uci.slice(2, 4), promotion: choice.uci[4] || "q" });
    const move = {
      ...choice, uci: made.from + made.to + (made.promotion || ""), san: made.san, color: turn,
      fen: board.fen(), last: [made.from, made.to], no: Math.floor(ply / 2) + 1,
      loss: null, grade: null,
    };
    moves.push(move);
    if (board.isCheckmate()) result = { result: turn === "w" ? "1-0" : "0-1", reason: "checkmate", loser: turn === "w" ? "b" : "w" };
    else if (board.isStalemate()) result = { result: "1/2-1/2", reason: "stalemate" };
    else if (board.isInsufficientMaterial()) result = { result: "1/2-1/2", reason: "not enough pieces left to mate" };
    else if (board.isThreefoldRepetition()) result = { result: "1/2-1/2", reason: "repetition" };
    else if (board.isDraw()) result = { result: "1/2-1/2", reason: "the 50-move rule" };
    else if (moves.length >= MAX_PLIES) result = { result: "1/2-1/2", reason: "a very long game, agreed drawn" };
    // A neutral judge looks at every position with the same budget, so a weak bot's
    // shallow search never makes the strong bot's moves look bad. Scores from the mover's side.
    const judged = board.isCheckmate() ? -10000 : board.isGameOver() ? 0
      : ((await engine.candidates(board.fen(), judgeNodes, 1))[0] || { cp: 0 }).cp;
    move.before = judge;
    move.after = -judged;
    move.loss = Math.max(0, move.before - move.after);
    // Graded like the coach grades your games: by winning chances lost.
    move.chances = [Math.round(winPct(move.before)), Math.round(winPct(move.after))];
    const drop = move.chances[0] - move.chances[1];
    move.grade = drop >= BLUNDER_DROP ? "blunder" : drop >= MISTAKE_DROP ? "mistake" : null;
    judge = judged;
    await onMove(move, moves);
  }
  return { ...(result || { result: "1/2-1/2", reason: "no moves" }), moves };
}

/** The battle as PGN, ready to paste into Lichess or Chess.com. */
export function battlePgn(white, black, game) {
  const tags = [["Event", "Chess Coach bot battle"], ["Site", "e4c5.org"], ["Date", new Date().toISOString().slice(0, 10).replace(/-/g, ".")],
    ["White", `${white.name} (bot)`], ["Black", `${black.name} (bot)`], ["Result", game.result],
    ["WhiteElo", String(white.rating)], ["BlackElo", String(black.rating)]];
  let text = tags.map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join("\n") + "\n\n";
  game.moves.forEach((m, i) => { text += (i % 2 === 0 ? `${m.no}. ` : "") + m.san + " "; });
  return text + game.result + "\n";
}

// ------------------------------------------------------------ where bots live

/**
 * Today: this browser. Later: the user's account on the server. Everything else
 * goes through these four functions, so only this object has to change.
 */
export const botStore = {
  list() {
    try {
      const all = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
      return Array.isArray(all) ? all.filter((b) => b && b.version === BOT_VERSION) : [];
    } catch (err) { return []; }
  },
  get(id) { return this.list().find((b) => b.id === id) || null; },
  save(bot) {
    const rest = this.list().filter((b) => b.id !== bot.id);
    const all = [bot, ...rest].slice(0, MAX_BOTS);
    // A full browser store drops the oldest bots first.
    for (let n = all.length; n > 0; n--) {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(all.slice(0, n))); return true; } catch (err) { /* try fewer */ }
    }
    return false;
  },
  remove(id) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.list().filter((b) => b.id !== id))); } catch (err) { /* nothing to do */ }
  },
};
