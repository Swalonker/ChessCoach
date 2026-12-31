// Chess Coach core: engine, game analysis, the coach, session planning and grading.
// A browser port of the Python modules in src/ (analysis, coach, session, training).

import { Chess } from "./chess.js?v=20261233o";
import { Position, replay, headersOf } from "./position.js?v=20261233o";
import { VALUE, atRisk, due, exchange, forkBy, gainOf, linesBy, passed, playedOut, swing, takers, targets } from "./facts.js?v=20261233o";
import { GEM_RULES, confirmGems, gemsIn } from "./gems.js?v=20261233o";

export const MISTAKE_DROP = 10;   // percentage points of winning chances lost
export const BLUNDER_DROP = 20;
const MATE_CP = 10000;
const CONFIRM_FACTOR = 4;        // extra search budget for confirming a suspected mistake

/** Convert a centipawn score into winning chances (0-100), Lichess formula. */
export function winPct(cp) {
  cp = Math.max(-MATE_CP, Math.min(MATE_CP, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

const other = (colour) => (colour === "w" ? "b" : "w");
const toMove = (fen) => fen.split(" ")[1];
const uciParts = (uci) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
const moveParts = (move) => (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move) ? uciParts(move) : move);
/** A board to play moves on, many times faster than chess.js. chess.js itself for a position it cannot read. */
export const quickBoard = (fen) => { try { return new Position(fen); } catch (err) { return new Chess(fen); } };

/** Play a move (UCI or SAN) on a copy of the position; null if it is not legal. */
function play(fen, move) {
  const board = new Chess(fen);
  try {
    const made = board.move(moveParts(move));
    return { board, move: made, uci: made.from + made.to + (made.promotion || "") };
  } catch (err) {
    return null;
  }
}

// ---------------------------------------------------------------- engine
// Stockfish 19 as WebAssembly: the "lite, single-threaded" build of stockfish.js
// (npm stockfish 19.0.1), served from vendor/ beside this file and run inside a
// Web Worker. It needs no special server headers, so it also works on a plain
// static host. A browser too old for it falls back on Stockfish 10 compiled to
// JavaScript from a public script CDN. Searches are limited by node count, not
// depth or time, so a position gets the same verdict on a fast PC and on a phone.
const STOCKFISH = "19.0.1";      // the engine files in vendor/; change it when they change
const ENGINE_SOURCES = [
  { local: "./engine/stockfish.js", wasm: "./vendor/stockfish-19-lite-single.wasm" },
  { remote: "https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js" },
  { remote: "https://unpkg.com/stockfish.js@10.0.2/stockfish.js" },
  { remote: "https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js" },
];

/** A worker for one engine source, and what to tidy up once it has started or failed. */
function engineWorker(source) {
  if (source.local) {
    // The engine reads the address of its .wasm file from the worker's own "#...".
    const wasm = new URL(`${source.wasm}?v=${STOCKFISH}`, import.meta.url).href;
    const script = new URL(`${source.local}?v=${STOCKFISH}`, import.meta.url);
    script.hash = encodeURIComponent(wasm);
    return { worker: new Worker(script), tidy: () => {} };
  }
  const blobUrl = URL.createObjectURL(
    new Blob([`importScripts(${JSON.stringify(source.remote)});`], { type: "text/javascript" }));
  return { worker: new Worker(blobUrl), tidy: () => URL.revokeObjectURL(blobUrl) };
}

// A running engine holds some 85 MB. The site has several (the coach's own, one per
// spare core for an import, the analysis board's, a bot's), and a phone reloads a page
// that holds too much. So an engine that nobody asks anything for `restAfter` ms gives
// its memory back, and on a phone every idle one does when the page goes to the
// background. The next question starts it again, which takes a fraction of a second.
const engines = new Set();
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && matchMedia("(pointer: coarse)").matches) for (const engine of engines) engine.rest();
  });
}

export class Engine {
  constructor(restAfter = 60000) {
    this.worker = null;
    this.listener = null;
    this.queue = Promise.resolve();
    this.starting = null;
    this.name = "";             // what the engine calls itself, once it has started
    this.multi = 0;             // the MultiPV it was last told to use (subclasses), 0 = not told yet
    this.restAfter = restAfter;
    this.restTimer = null;
  }

  /** Every question begins with this: the engine is running, or starts now. */
  start() {
    this.restLater();
    if (!this.starting) {
      this.starting = ENGINE_SOURCES.reduce(
        (attempt, source) => attempt.catch(() => this.spawn(source, 25000)),
        Promise.reject(new Error("no engine source tried")));
      this.starting.catch(() => {});
    }
    return this.starting;
  }

  spawn(source, timeoutMs) {
    return new Promise((resolve, reject) => {
      let worker, tidy;
      try {
        ({ worker, tidy } = engineWorker(source));
      } catch (err) {
        return reject(err);
      }
      let name = "";
      const done = () => { clearTimeout(timer); tidy(); };
      const fail = (err) => { done(); worker.terminate(); reject(err); };
      const timer = setTimeout(() => fail(new Error("engine start timed out")), timeoutMs);
      worker.onerror = (event) => fail(new Error(event.message || "engine failed to load"));
      worker.onmessage = (event) => {
        const line = String(event.data).trim();
        if (line.startsWith("id name ")) name = line.slice(8);
        if (line.startsWith("engine failed")) return fail(new Error(line));
        if (line !== "uciok") return;
        done();
        worker.onerror = null;
        worker.onmessage = (ev) => { if (this.listener) this.listener(String(ev.data)); };
        this.worker = worker;
        this.name = name;
        engines.add(this);
        this.restLater();
        resolve();
      };
      worker.postMessage("uci");
    });
  }

  /**
   * Evaluate a position with a fixed node budget; the score is from White's point of view.
   * A search that never reports back would hold up every later one, so each has
   * a time limit (`maxMs`, or one that grows with the budget): the engine is then
   * told to stop and its answer so far is used. If it still says nothing it is
   * taken to have died: the call fails and the next one starts a fresh engine.
   */
  evaluate(fen, nodes, maxMs = 0) {
    const run = async () => {
      await this.start();
      const sign = toMove(fen) === "w" ? 1 : -1;
      const worker = this.worker;
      return new Promise((resolve, reject) => {
        let exact = null, any = null, kill = null;
        const nudge = setTimeout(() => {
          try { worker.postMessage("stop"); } catch (err) { /* the worker is gone */ }
          kill = setTimeout(() => {
            if (this.listener === listener) this.listener = null;
            if (this.worker === worker) this.stop();
            reject(new Error("the engine did not answer"));
          }, 2500);
        }, maxMs || Math.max(15000, nodes / 10));
        const listener = (line) => {
          if (line.startsWith("info") && line.includes(" score ")) {
            const score = line.match(/ score (cp|mate) (-?\d+)/);
            const pv = line.match(/ pv (.+)$/);
            if (!score || !pv) return;
            const value = Number(score[2]);
            const mate = score[1] === "mate" ? sign * value : null;
            const parsed = {
              cp: mate === null ? sign * value : (mate > 0 ? MATE_CP : -MATE_CP),
              mate,
              pv: pv[1].trim().split(/\s+/),
            };
            any = parsed;
            if (!/ (lower|upper)bound/.test(line)) exact = parsed;
          } else if (line.startsWith("bestmove")) {
            const best = line.split(/\s+/)[1];
            clearTimeout(nudge);
            clearTimeout(kill);
            this.listener = null;
            resolve(exact || any || { cp: 0, mate: null, pv: best && best !== "(none)" ? [best] : [] });
          }
        };
        this.listener = listener;
        worker.postMessage("position fen " + fen);
        worker.postMessage("go nodes " + nodes);
      });
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }

  /**
   * The `count` best moves of a position, best first: [{cp, mate, pv}], scores
   * from White's point of view. `halt()` ends the search early with what it has;
   * `skip()`, checked when the search's turn comes, drops it unsearched.
   */
  lines(fen, nodes, count = 3, skip = null) {
    const run = async () => {
      await this.start();
      if (skip && skip()) return [];
      const sign = toMove(fen) === "w" ? 1 : -1;
      const worker = this.worker;
      return new Promise((resolve, reject) => {
        const found = [];
        const kill = setTimeout(() => {
          if (this.listener === listener) this.listener = null;
          if (this.worker === worker) this.stop();
          reject(new Error("the engine did not answer"));
        }, Math.max(20000, nodes / 8));
        const listener = (line) => {
          if (line.startsWith("info") && line.includes(" score ") && line.includes(" pv ")) {
            const score = line.match(/ score (cp|mate) (-?\d+)/);
            const k = Number((line.match(/ multipv (\d+)/) || [0, 1])[1]) - 1;
            if (!score || / (lower|upper)bound/.test(line)) return;
            const value = Number(score[2]);
            const mate = score[1] === "mate" ? sign * value : null;
            found[k] = { cp: mate === null ? sign * value : (mate > 0 ? MATE_CP : -MATE_CP), mate,
              pv: line.match(/ pv (.+)$/)[1].trim().split(/\s+/) };
          } else if (line.startsWith("bestmove")) {
            clearTimeout(kill);
            this.listener = null;
            worker.postMessage("setoption name MultiPV value 1");
            // A search cut short can leave a line from the depth before: one entry per move.
            const seen = new Set();
            resolve(found.filter((l) => l && !seen.has(l.pv[0]) && seen.add(l.pv[0])));
          }
        };
        this.listener = listener;
        worker.postMessage(`setoption name MultiPV value ${count}`);
        worker.postMessage("position fen " + fen);
        worker.postMessage("go nodes " + nodes);
      });
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }

  halt() {
    if (this.worker && this.listener) this.worker.postMessage("stop");
  }

  stop() {
    clearTimeout(this.restTimer);
    engines.delete(this);
    if (this.worker) this.worker.terminate();
    this.worker = null;
    this.starting = null;
    this.multi = 0;
  }

  restLater() {
    clearTimeout(this.restTimer);
    this.restTimer = setTimeout(() => this.rest(), this.restAfter);
  }

  /** Give the memory back; in the middle of a search: a while after it. */
  rest() {
    if (!this.worker) return;
    if (this.listener) this.restLater();
    else this.stop();
  }
}

/** Score a position from White's point of view, without the engine when the game is over. */
export async function evaluatePosition(engine, fen, nodes, maxMs = 0) {
  const board = new Chess(fen);
  if (board.isCheckmate()) return { cp: board.turn() === "w" ? -MATE_CP : MATE_CP, mate: 0, pv: [] };
  if (board.isStalemate() || board.isInsufficientMaterial()) return { cp: 0, mate: null, pv: [] };
  return engine.evaluate(fen, nodes, maxMs);
}

// ------------------------------------------------------------------ PGN
const FINISHED = new Set(["1-0", "0-1", "1/2-1/2"]);

const splitGames = (text) => text.replace(/\r/g, "").split(/\n\s*\n(?=\[)/).filter((chunk) => chunk.trim());

/** Parse a PGN file with any number of games. Unreadable games are skipped. */
export function readGames(text) {
  const games = [];
  for (const chunk of splitGames(text)) {
    try {
      const { headers, moves } = replay(chunk);
      if (moves.length) games.push({ headers, pgn: chunk.trim(), moves });
    } catch (err) { /* the next one */ }
  }
  return games;
}

/**
 * The games of a PGN file with only their headers read, enough to count, date and choose them.
 * Going through every move of a month of games takes a phone a while, so choose from this list
 * and read only the games you need (readMany).
 */
export function listGames(text) {
  // Moves without headers: the result stands behind the last one.
  return splitGames(text).flatMap((chunk) => (/^\s*\[Result\s+"[^"]/m.test(chunk) ? [{ headers: headersOf(chunk), pgn: chunk.trim() }] : readGames(chunk)));
}

/**
 * listGames for a file or a pasted text out of any chess program: comments that run to the end of their line are
 * left out, and a game without names has the players "White" and "Black".
 */
export function listAnyGames(text) {
  const plain = text.replace(/^\ufeff/, "").replace(/\{[^}]*\}|^\[.*$|^%.*$|;.*$/gm, (part) => ("{[".includes(part[0]) ? part : ""));
  const named = (name) => Boolean(name) && name !== "?";
  return listGames(plain).map((game) => {
    if (named(game.headers.White) || named(game.headers.Black)) return game;
    // gameId goes by the names, the date and the round: the moves stand in for the round, or two such games would be one.
    const rest = game.pgn.replace(/^\[(White|Black|Round) .*\n?/gm, "");
    const Round = [...rest].reduce((sum, c) => (Math.imul(sum, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36);
    return { headers: { ...game.headers, White: "White", Black: "Black", Round },
      pgn: `[White "White"]\n[Black "Black"]\n[Round "${Round}"]\n${rest.startsWith("[") ? "" : "\n"}${rest}` };
  });
}

/**
 * readGames for many games, a few at a time, so that the page can still be used meanwhile.
 * `source` is a PGN text or a list of games' PGNs (the chosen ones of listGames).
 */
export async function readMany(source, onProgress = () => {}) {
  const chunks = Array.isArray(source) ? source : splitGames(source), games = [];
  for (let i = 0; i < chunks.length;) {
    for (const until = performance.now() + 40; i < chunks.length && performance.now() < until; i++) games.push(...readGames(chunks[i]));
    onProgress(i, chunks.length);
    await new Promise((resolve) => setTimeout(resolve));
  }
  return games;
}

/**
 * A username as it was typed, or out of a pasted profile link, which also names the site. A link to one game gives
 * its id as `game` and, when it says so, the `side` whoever copied it had (Lichess) or their `name` (Chess.com).
 */
export function nameFrom(typed) {
  // The first eight letters are the game; a player's own link has four more, which are nobody else's business.
  const lichess = /lichess\.org\/(?!(?:training|analysis|practice|streamer|timeline|insights|features)\b)(\w{8})(?:\w{4})?(?:\/(white|black))?\/?(?![\w/])/i.exec(typed);
  if (lichess) return { name: "", site: "lichess", game: lichess[1], side: /black/i.test(lichess[2]) ? "Black" : lichess[2] ? "White" : null };
  const chesscom = /chess\.com\/(?:[a-z-]+\/)*(?:game|live|daily)\/(?:[a-z-]+\/)*(\d+)(?:\S*?[?&]username=([\w-]{2,30}))?/i.exec(typed);
  if (chesscom) return { name: chesscom[2] || "", site: "chesscom", game: chesscom[1], side: null };
  const link = /chess\.com\/member\/([\w-]{2,30})|lichess\.org\/@\/([\w-]{2,30})/i.exec(typed);
  if (link) return { name: link[1] || link[2], site: link[1] ? "chesscom" : "lichess" };
  return { name: typed.trim().replace(/^@/, ""), site: null };
}

/** Fair play: only finished games of standard chess are analysed. */
export function isFinished(game) {
  const variant = (game.headers.Variant || "Standard").toLowerCase();
  return FINISHED.has(game.headers.Result) && variant === "standard";
}

/** Names in the games, most frequent first. The uploader is usually the first. */
export function playerNames(games) {
  const counts = new Map();
  for (const game of games) {
    for (const side of ["White", "Black"]) {
      const name = game.headers[side] || "?";
      counts.set(name, (counts.get(name) || 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

/** A short, stable id for a game, safe to use as a storage key. */
export function gameId(game) {
  const h = game.headers;
  const key = ["White", "Black", "Date", "Site", "Round", "UTCTime"].map((k) => h[k] || "?").join("|");
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < key.length; i++) {
    a = Math.imul(a ^ key.charCodeAt(i), 0x01000193) >>> 0;
    b = Math.imul(b + key.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return "g" + a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

export function gameWhen(game) {
  const h = game.headers;
  return ((h.UTCDate || h.Date || "") + " " + (h.UTCTime || "")).trim();
}

function isoDate(raw) {
  return raw && !raw.includes("?") ? raw.replace(/\./g, "-") : "";
}

export function today() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// ------------------------------------------------------------- analysis
function phaseOf(fen) {
  const [placement, , , , , fullmove] = fen.split(" ");
  if (Number(fullmove) <= 10) return "Opening";
  return (placement.match(/[nbrq]/gi) || []).length <= 6 ? "Endgame" : "Middlegame";
}

/**
 * What kind of mistake it was. A mate the engine saw comes first; then the material counts:
 * what the line after your move loses, and what the line after the best move wins.
 */
export function kindOf(m, mate = "") {
  if (mate || / mate$/.test(m.tag || "")) return mate || m.tag;
  const lost = -swing(m.fen, [play(m.fen, m.played).uci, ...(m.refutation || [])]), won = swing(m.fen, m.best_pv || []);
  if (lost >= 1 && lost >= won) return "Lost material";
  if (won >= 1 || (/[x+#]/.test(m.best) && m.drop >= BLUNDER_DROP)) return "Missed tactic";
  return "Positional / other";
}

// Up to 2026-12-24 a mistake was "Lost material" as soon as the reply took anything, even in
// an even trade. A game with this mark has the kinds that kindOf() gives.
export const KINDS = 2;

/**
 * Analyse one finished game. Returns the archive record (summary plus the
 * player's mistakes), or null if `player` did not play in it.
 * `onPosition(done, total)` reports progress; `signal` aborts.
 * `onMistake(record)` is called for each mistake as soon as it is sure: the record is the one
 * returned at the end, still without `moves` and `avg_loss`.
 */
export async function analyseGame(game, player, engine, nodes, { onPosition, onMistake, onLooks, signal } = {}) {
  const h = game.headers;
  const colour = h.White === player ? "w" : h.Black === player ? "b" : null;
  if (!colour) return null;
  const sign = colour === "w" ? 1 : -1;
  const id = gameId(game);
  const won = colour === "w" ? "1-0" : "0-1";
  const mistakes = [], losses = [];
  const record = {
    id,
    key: id,
    date: isoDate(h.UTCDate || h.Date || ""),
    when: gameWhen(game),
    opponent: (colour === "w" ? h.Black : h.White) || "?",
    colour: colour === "w" ? "White" : "Black",
    result: h.Result === "1/2-1/2" ? "Draw" : h.Result === won ? "Win" : "Loss",
    opening: h.Opening || h.ECO || "",
    time_control: h.TimeControl || "",
    pgn: game.pgn,
    kinds: KINDS,
    mistakes,
  };

  // What was seen in every position, for the review of this game (lookAtGame).
  const looks = [];
  const look = async (i, fen, budget) => (looks[i] = { ...await evaluatePosition(engine, fen, budget), budget });
  let before = await look(0, game.moves[0].before, nodes);
  let last = { uci: "", san: "" };
  for (let i = 0; i < game.moves.length; i++) {
    if (signal && signal.aborted) throw new DOMException("Analysis stopped", "AbortError");
    const mv = game.moves[i];
    const after = await look(i + 1, mv.after, nodes);
    if (mv.color === colour && before.pv.length) {
      const wpBefore = winPct(sign * before.cp);
      const drop = wpBefore - winPct(sign * after.cp);
      losses.push(Math.max(0, drop));
      const first = play(mv.before, before.pv[0]);
      if (drop >= MISTAKE_DROP && first && first.uci !== mv.uci) {
        // A cheap search can misjudge a position. Before calling the move a mistake,
        // look at both positions again with four times the budget.
        const deepBefore = await look(i, mv.before, nodes * CONFIRM_FACTOR);
        const deepAfter = await look(i + 1, mv.after, nodes * CONFIRM_FACTOR);
        const wpDeep = winPct(sign * deepBefore.cp);
        const dropDeep = wpDeep - winPct(sign * deepAfter.cp);
        const best = deepBefore.pv.length ? play(mv.before, deepBefore.pv[0]) : null;
        if (dropDeep >= MISTAKE_DROP && best && best.uci !== mv.uci) {
          const mateFor = (ev) => ev.mate !== null && ev.mate * sign > 0, mateAgainst = (ev) => ev.mate !== null && ev.mate * sign < 0;
          const mistake = {
            id: `${id}.${mistakes.length}`,
            move_no: Number(mv.before.split(" ")[5]),
            fen: mv.before,
            played: mv.san,
            best: best.move.san,
            wp_before: Math.round(wpDeep * 10) / 10,
            drop: Math.round(dropDeep * 10) / 10,
            severity: dropDeep >= BLUNDER_DROP ? "Blunder" : "Mistake",
            phase: phaseOf(mv.before),
            clock: mv.clock,
            last_move: last.uci,
            last_san: last.san,
            best_pv: deepBefore.pv.slice(0, 4),        // the engine's line, starting with its move
            refutation: deepAfter.pv.slice(0, 3),      // what punishes the move played
            box: 1,
            due: today(),
          };
          mistake.tag = kindOf(mistake, mateFor(deepBefore) && !mateFor(deepAfter) ? "Missed mate" : mateAgainst(deepAfter) ? "Allowed mate" : "");
          mistakes.push(mistake);
          if (onMistake) onMistake(record);
        }
      }
    }
    last = { uci: mv.uci, san: mv.san };
    before = after;
    if (onPosition) onPosition(i + 1, game.moves.length);
  }
  await sureGems(game.moves, looks, nodes, async (list) => {
    if (signal && signal.aborted) throw new DOMException("Analysis stopped", "AbortError");
    for (const k of list) await look(k, k ? game.moves[k - 1].after : game.moves[0].before, nodes * CONFIRM_FACTOR);
  });
  if (onLooks) onLooks(looks);

  // Average winning chances lost per move: lower is better.
  Object.assign(record, {
    moves: losses.length,
    avg_loss: losses.length ? Math.round((100 * losses.reduce((a, b) => a + b, 0)) / losses.length) / 100 : 0,
  });
  record.gems = gemsOf(game.moves, record, looks);
  record.gemsBy = GEM_RULES;
  return record;
}

// --------------------------------------------------------- game review
/** Accuracy (0-100) from the winning chances lost per move, on average: the usual curve. */
export const accuracyOf = (loss) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));

/**
 * The rating that usually goes with what a side lost per move, in centipawns: a curve fitted to games on
 * Lichess. 82 games of the coach's own levels lay on it too: from 1100 up to 2300 within about 200 points.
 * One game says little, so it is rounded to a hundred, and a short one (mostly opening) says nothing.
 */
function playedLike(losses) {
  if (losses.length < 12) return null;
  const mean = losses.reduce((a, b) => a + b, 0) / losses.length;
  return Math.round(Math.max(600, Math.min(2700, 3100 * Math.exp(-0.01 * mean))) / 100) * 100;
}

const REVIEW_BLOCK = 8;          // positions in a row for one engine: it remembers the one before
const LABEL = { Best: "best", Excellent: "good", Good: "good", Inaccuracy: "inaccuracy", Mistake: "mistake", Blunder: "blunder" };
export const SLIPS = ["inaccuracy", "mistake", "blunder"];

/**
 * Looks at every position of a game, at a suspected mistake twice. `plies` are its moves ({before, after,
 * uci, san}), `me` is "w" or "b". `share(jobs, work)` lends engines (withEngines in app.js), which work side
 * by side. `looks` are the evaluations that are there already, one per position ({cp from White's view, mate,
 * pv, budget}); the others are filled in as they come, and the full list is returned. `known` is the record
 * analyseGame() made of this game, if there is one. `onProgress(fraction)` reports, `signal` aborts. `gems`: the second
 * look is only for the brilliant and tricky moves.
 */
export async function lookAtGame(plies, me, share, nodes, { known, looks = [], onProgress = () => {}, signal, gems = false } = {}) {
  if (!plies.length) throw new Error("There are no moves in this game.");
  const fens = [plies[0].before, ...plies.map((p) => p.after)];
  const stop = () => { if (signal && signal.aborted) throw new DOMException("Review stopped", "AbortError"); };
  const look = async (list, budget, tell) => {
    if (!list.length) return;
    let next = 0, done = 0;
    const seen = new Set();
    const outcomes = await share(Math.ceil(list.length / REVIEW_BLOCK), async (engine) => {
      while (next < list.length) {
        const from = next;
        next += REVIEW_BLOCK;
        for (const i of list.slice(from, from + REVIEW_BLOCK)) {
          stop();
          looks[i] = { ...await evaluatePosition(engine, fens[i], budget), budget };
          seen.add(i);
          tell((done += 1) / list.length);
        }
      }
    });
    stop();
    const failure = outcomes.find((o) => o.status === "rejected");
    if (seen.size < list.length && failure) throw failure.reason;
  };
  await look([...fens.keys()].filter((i) => !looks[i]), nodes, (part) => onProgress(part * 0.75));
  // A cheap search can misjudge a position: a move that looks like a mistake is looked at again, as in
  // analyseGame(). Yours were already, if the game was analysed before.
  const again = nodes * CONFIRM_FACTOR, sure = (i) => looks[i].budget >= again || !looks[i].pv.length;
  for (let round = 0; round < 3 && !gems; round++) {
    const doubts = new Set();
    plies.forEach((p, i) => {
      if ((known && toMove(p.before) === me) || looks[i].pv[0] === p.uci || lossOf(looks, i, p) < MISTAKE_DROP) return;
      for (const k of [i, i + 1]) if (!sure(k)) doubts.add(k);
    });
    if (!doubts.size) break;
    await look([...doubts].sort((a, b) => a - b), again, (part) => onProgress(0.75 + 0.25 * (round + part) / (round + 1)));
  }
  await sureGems(plies, looks, nodes, (list) => look(list, again, () => {}));
  onProgress(1);
  return looks;
}

/** What was seen in a game as text, to keep it: per position the thousands of nodes, the score and ten half-moves, a mate to its end. */
export const packLooks = (looks) => looks.map((e) => [Math.round(e.budget / 1000), e.mate == null ? e.cp : `${e.cp}#${e.mate}`,
  ...e.pv.slice(0, e.mate ? 15 : 10)].join(" ")).join(";");

/** The same back from the text, null when it does not belong to a game of `count` moves. */
export function openLooks(text, count) {
  const looks = String(text || "").split(";").map((row) => {
    const [budget, score = "", ...pv] = row.split(" "), [cp, mate] = score.split("#");
    return { cp: cp ? Number(cp) : NaN, mate: mate === undefined ? null : Number(mate), pv, budget: budget * 1000 };
  });
  return looks.length === count + 1 && looks.every((e) => Number.isFinite(e.cp)) ? looks : null;
}

/** Winning chances as centipawns again: winPct() the other way round. */
const cpFrom = (chances) => (chances >= 99.95 ? MATE_CP : chances <= 0.05 ? -MATE_CP : Math.round(-Math.log(100 / chances - 1) / 0.00368208));

/** What the engine saw, in SAN: six half-moves, and on while something can still be taken (ten at most); a mate to its end. */
export function lineFrom(fen, { pv, mate }) {
  const board = quickBoard(fen), sans = [];
  for (const uci of pv.slice(0, mate ? 15 : 10)) {
    if (!mate && sans.length >= 6 && !due(board).length) break;
    try { sans.push(board.move(uciParts(uci)).san); } catch (err) { break; }
  }
  return sans;
}

/** Winning chances that move `i` gave up, seen from the side that played it. */
function lossOf(evs, i, ply) {
  const sign = toMove(ply.before) === "w" ? 1 : -1;
  return Math.max(0, winPct(sign * evs[i].cp) - winPct(sign * evs[i + 1].cp));
}

/** How many inaccuracies of yours the engine saw in a game, per part of it. `looks` as in reviewFrom(). */
export function inaccuraciesIn(plies, game, looks) {
  const n = { Opening: 0, Middlegame: 0, Endgame: 0 };
  for (const m of reviewFrom(plies, game.colour === "Black" ? "b" : "w", looks, game).moves) if (m.mine && m.class === "inaccuracy") n[phaseOf(m.fen_before)] += 1;
  return n;
}

const gemsFrom = (plies, evs) => gemsIn(plies, {
  loss: (i) => lossOf(evs, i, plies[i]),
  chances: (i) => winPct((toMove(plies[i].before) === "w" ? 1 : -1) * evs[i + 1].cp),
  best: (i) => evs[i].pv[0] === plies[i].uci,
});

/** Looks again at the brilliant and tricky moves (gems.js) in `looks`. `look(places)` does it, with `nodes` times CONFIRM_FACTOR. */
export const sureGems = (plies, looks, nodes, look) => confirmGems(plies, looks, () => gemsFrom(plies, looks), nodes * CONFIRM_FACTOR, look);

/** Your brilliant and tricky moves in a game, for the list of games: [{ply, kind}]. `looks` as in reviewFrom(). */
/** True when the game's signs were found by today's rules. */
export const gemsKnown = (game) => Boolean(game.gems) && game.gemsBy === GEM_RULES;
export const gemRules = GEM_RULES;

export const gemsOf = (plies, game, looks) => reviewFrom(plies, game.colour === "Black" ? "b" : "w", looks, game).moves
  .filter((m) => m.mine && m.gem).map((m) => ({ ply: m.ply, kind: m.gem }));

/**
 * The review of a game, move by move, for both sides: what each move was worth, the better line, the accuracy.
 * `evs` are the evaluations from lookAtGame(). What `known` (the record of the game) calls a mistake is one of
 * your puzzles, so it stands here too.
 */
export function reviewFrom(plies, me, evs, known = null) {
  // Written out when somebody asks: a game has a hundred of them.
  const line = (fen, seen) => {
    let sans = null;
    return () => (sans = sans || lineFrom(fen, seen));
  };
  const list = evs.map((e) => ({ ...e })), found = new Map();
  // Your puzzles from this game: the same moves, as bad as they are there.
  const place = (fen) => { const [men, turn, , , , no] = fen.split(" "); return `${men} ${turn} ${no}`; };
  if (known) for (const m of known.mistakes || []) {
    const i = plies.findIndex((p, k) => p.san === m.played && place(p.before) === place(m.fen)), sign = me === "w" ? 1 : -1;
    if (i < 0) continue;
    found.set(i, m);
    const say = (k, chances, mate, ucis) => {
      const pv = ucis && ucis.length && list[k].pv[0] !== ucis[0] ? ucis : list[k].pv;
      list[k] = { cp: sign * (mate || cpFrom(chances)), mate: mate ? sign * Math.sign(mate) : null, pv };
    };
    say(i, m.wp_before, m.tag === "Missed mate" ? MATE_CP : 0, m.best_pv);
    say(i + 1, m.wp_before - m.drop, m.tag === "Allowed mate" ? -MATE_CP : 0, m.refutation);
  }
  const loss = { w: [], b: [] }, pawns = { w: [], b: [] }, gems = new Map(gemsFrom(plies, list).map((x) => [x.ply, x]));
  const capped = (cp) => Math.max(-1000, Math.min(1000, cp));
  const moves = plies.map((p, i) => {
    const mover = toMove(p.before), sign = mover === "w" ? 1 : -1, mine = mover === me, drop = lossOf(list, i, p), puzzle = found.get(i);
    loss[mover].push(drop);
    pawns[mover].push(Math.max(0, capped(sign * list[i].cp) - capped(sign * list[i + 1].cp)));
    let label = LABEL[moveBadge(drop, list[i].pv[0] === p.uci)];
    if (puzzle) label = puzzle.severity.toLowerCase();
    else if (known && mine && drop >= MISTAKE_DROP && label !== "best") label = "inaccuracy";
    const best = line(p.before, list[i]), no = p.before.split(" ")[5], gem = SLIPS.includes(label) ? null : gems.get(i);
    return { ply: i, number: `${no}${mover === "w" ? "." : "..."}`, san: `${p.san}${{ inaccuracy: "?!", mistake: "?", blunder: "??" }[label] || ""}`, uci: p.uci, fen_before: p.before,
      eval_before: sign * list[i].cp, eval_after: sign * list[i + 1].cp, drop: puzzle ? puzzle.drop : drop, class: label,
      gem: gem ? gem.kind : "", take: gem ? gem.take : "",        // brilliant or tricky, and the move that takes what it offers
      get best_san() { return best()[0] || ""; }, get best_line() { return best(); },
      mover: mover === "w" ? "white" : "black", mine };
  });
  const slips = moves.filter((m) => m.mine && SLIPS.includes(m.class)), counts = {};
  // What your slips cost you, kind by kind: only the end of a game against the coach asks for it.
  let themes = null;
  const costs = () => {
    if (themes) return themes;
    themes = {};
    for (const m of slips) for (const theme of slipOf(m, moves[m.ply + 1], true, false).themes) themes[theme] = (themes[theme] || 0) + 1;
    return themes;
  };
  for (const m of moves) if (m.mine) counts[m.class] = (counts[m.class] || 0) + 1;
  const mean = (all) => (all.length ? all.reduce((a, b) => a + b, 0) / all.length : null);
  const lost = { white: mean(loss.w), black: mean(loss.b) }, mine = me === "w" ? "white" : "black";
  if (known && known.moves) lost[mine] = known.avg_loss;
  const accuracy = (side) => (lost[side] == null ? null : Math.round(accuracyOf(lost[side])));
  return { moves, counts, get themes() { return costs(); }, accuracy: accuracy(mine), accuracy_by_side: { white: accuracy("white"), black: accuracy("black") },
    rating_by_side: { white: playedLike(pawns.w), black: playedLike(pawns.b) },
    key_moments: [...slips].sort((a, b) => b.drop - a.drop).slice(0, 3).map((m) => m.ply).sort((a, b) => a - b),
    // For the graph: White's view, a mate as 2000.
    evals: list.map((e) => (e.mate != null || Math.abs(e.cp) >= MATE_CP ? Math.sign(e.cp) * 2000 : Math.max(-1800, Math.min(1800, e.cp)))) };
}

/**
 * One move judged as in reviewFrom(): `before` and `after` are what the engine saw in the position it is played in and in the
 * one it leads to. Returns { m, next, from, to }: the record of the move, that of the answer to it (its best line is
 * what the move allows; none when the game is over) and the evaluation before and after.
 */
export function judgeMove(ply, me, before, after) {
  const plies = [ply], evs = [before, after];
  if (after.pv.length) {
    const made = quickBoard(ply.after).move(uciParts(after.pv[0]));
    plies.push({ uci: after.pv[0], san: made.san, before: ply.after, after: made.after });
    evs.push({ ...after, pv: [] });
  }
  const { moves: [m, next], evals: [from, to] } = reviewFrom(plies, me, evs);
  return { m, next, from, to };
}

/** The same from the review of the site's own engine, for a browser in which Stockfish does not run. */
export function reviewByOwn(plies, me, review, known = null) {
  return reviewFrom(plies, me, review.evals.map((cp, i) => {
    const mate = Math.abs(cp) >= 2000, pv = [], board = plies[i] ? quickBoard(plies[i].before) : null;
    for (const san of (board && review.moves[i].best_line) || []) {
      try { const made = board.move(san); pv.push(made.from + made.to + (made.promotion || "")); } catch (err) { break; }
    }
    return { cp: mate ? Math.sign(cp) * MATE_CP : cp, mate: mate ? Math.sign(cp) : null, pv };
  }), known);
}

/**
 * Winning chances a training answer gives up, compared with the engine's move in the same run, and why it is not the move
 * (whyNot). `now`: what the engine sees after the answer. `maxMs`: the engine answers with what it has by then.
 */
export async function scoreAttempt(engine, fen, san, bestSan, nodes, maxMs = 0) {
  if (san === bestSan) return { loss: 0 };
  const sign = toMove(fen) === "w" ? 1 : -1, right = play(fen, bestSan), tried = play(fen, san);
  const there = await evaluatePosition(engine, right.board.fen(), nodes, maxMs);
  const now = await evaluatePosition(engine, tried.board.fen(), nodes, maxMs);
  // `slower`: the right move forces mate, this one does not, or takes longer.
  const slower = there.mate !== null && sign * there.cp > 0 && !(now.mate !== null && sign * now.cp > 0 && Math.abs(now.mate) <= Math.abs(there.mate));
  return { loss: Math.max(0, winPct(sign * there.cp) - winPct(sign * now.cp)), slower, now, get why() { return whyNot(fen, tried.uci, now, right.uci, there); } };
}

// ---------------------------------------------------------------- coach
const NAME = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

export const ROUTINE = {
  Opening: {
    title: "Before you move, ask three things.",
    items: [
      "What did my opponent's last move threaten?",
      "Does my move develop a piece, fight for the centre or get my king safe?",
      "After my move, what are their checks, captures and threats?",
    ],
  },
  Middlegame: {
    title: "Before you move, run the checklist.",
    items: [
      "What did my opponent's last move threaten?",
      "Checks, captures, threats: list them for both sides.",
      "Which of my pieces are undefended?",
      "After my move, what is their best reply?",
    ],
  },
  Endgame: {
    title: "Before you move, ask three things.",
    items: [
      "Where are the passed pawns, and who stops them?",
      "Is my king as active as it can be?",
      "Checks, captures, threats: have I counted the pawn race exactly?",
    ],
  },
};

const THEORY = {
  "Allowed mate": {
    title: "King safety and the blunder check",
    idea: "Checkmate ends the game whatever the material count, so threats to the king outrank everything else. Most mates at club level follow a few patterns: the queen and a helper attacking f7 or f2 (the square only the king defends at the start), the back-rank mate against a king boxed in by its own pawns, and the smothered mate by a knight. The cure is a fixed habit called the blunder check: before you release a piece, list every check your opponent can give in reply.",
    habit: "Next time, ask: after my move, can my opponent give a check that I cannot answer?",
  },
  "Missed mate": {
    title: "Forcing moves first",
    idea: "A check limits your opponent to a handful of replies, which makes the position easy to calculate. Strong players therefore look at forcing moves in a fixed order: checks, then captures, then threats. A mating attack usually needs two ingredients, more attackers than defenders near the king and a king with no escape squares. When both are present, calculate every check to the end before you consider anything quieter.",
    habit: "Next time, ask: have I looked at every check, including the ones that look absurd?",
  },
  "Lost material": {
    title: "Loose pieces drop off",
    idea: "John Nunn's rule: loose pieces drop off. A piece with no defender is a target for forks, pins and double attacks, even when nothing attacks it yet. To judge whether a piece is safe, count attackers and defenders on its square, then compare values: a defended piece is still lost when a cheaper piece attacks it. The standard scale is pawn 1, knight 3, bishop 3, rook 5, queen 9.",
    habit: "Next time, ask: which of my pieces are undefended, and does my move leave another one loose?",
  },
  "Missed tactic": {
    title: "Tactical motifs",
    idea: "Tactics appear when a position has targets: loose pieces, an exposed king, or pieces lined up on a file, rank or diagonal. The main motifs are the fork (one piece attacks two), the pin (a piece cannot move without exposing a more valuable one), the skewer (the valuable piece is in front), the discovered attack (a piece moves away and unmasks another) and removing the defender. You find them by scanning forcing moves in order: checks, captures, threats.",
    habit: "Next time, ask: what are my checks and captures, and does my opponent have a loose piece?",
  },
  "Positional / other": {
    title: "Improving your position",
    idea: "When no tactic is available, the position is decided by small advantages: active pieces, a safe king, a sound pawn structure and control of open files. A useful method is to find your worst-placed piece and improve it. Also compare each trade before you make it: exchange your passive pieces for your opponent's active ones, not the reverse.",
    habit: "Next time, ask: which of my pieces is doing the least, and how do I improve it?",
  },
};

const PHASE_NOTE = {
  Opening: "Opening principles: develop knights and bishops before moving a piece twice, control the centre with pawns and pieces, castle early, and keep the queen back until the minor pieces are out.",
  Middlegame: "Middlegame principles: coordinate your pieces before you attack, put rooks on open files, and open the position only when your king is the safer one.",
  Endgame: "Endgame principles: the king becomes a fighting piece and belongs in the centre, passed pawns must be pushed, and rooks belong behind passed pawns, yours or theirs.",
};

function pieces(board, colour) {
  return board.board().flat().filter((p) => p && p.color === colour);
}

/** The opponent's mating move if the side to move did nothing, else null. */
function mateThreat(board) {
  if (board.inCheck()) return null;
  const parts = board.fen().split(" ");
  parts[1] = other(parts[1]);
  parts[3] = "-";
  let probe;
  try { probe = new Chess(parts.join(" ")); } catch (err) { return null; }
  return probe.moves({ verbose: true }).find((m) => m.san.endsWith("#")) || null;
}

function pinned(board, colour) {
  if (board.inCheck()) return [];
  const king = pieces(board, colour).find((p) => p.type === "k");
  return pieces(board, colour).filter((piece) => {
    if (piece.type === "k") return false;
    const probe = new Chess(board.fen());
    probe.remove(piece.square);
    return probe.isAttacked(king.square, other(colour));
  });
}

function listed(items) {
  return items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
}

/** Second-level hint: facts about the position, without naming the move. */
export function observations(fen) {
  const board = new Chess(fen), plain = new Position(fen);
  const me = board.turn(), them = other(me);
  const notes = [];

  if (board.inCheck()) notes.push("You are in check, so only moves that answer the check are legal.");

  const threat = mateThreat(board);
  if (threat) {
    const aimed = [...new Set(board.attackers(threat.to, them).map((sq) => NAME[board.get(sq).type]))].sort();
    notes.push(`Your opponent threatens checkmate on the next move. Look at **${threat.to}**: ` +
      `their ${listed(aimed)} ${aimed.length === 1 ? "aims" : "aim"} at it. Stop it, or keep giving checks.`);
  }

  for (const { type, square, by, why } of atRisk(plain, me).slice(0, 2)) {
    notes.push(`Your ${NAME[type]} on **${square}** is ${why === "loose" ? "attacked and has no defender"
      : why === "cheap" ? `attacked by a cheaper piece, the ${NAME[by.type]} on ${by.square}`
        : "attacked more often than it is protected"}.`);
  }

  for (const { type, square, by, why } of atRisk(plain, them).slice(0, 2)) {
    notes.push(`Your opponent's ${NAME[type]} on **${square}** ${why === "loose" ? "has no defender"
      : why === "cheap" ? `is worth more than your ${NAME[by.type]} on ${by.square}, which attacks it`
        : "is attacked more often than it is protected"}. Can you take it?`);
  }

  const legal = board.moves({ verbose: true });
  const checks = legal.filter((m) => /[+#]/.test(m.san)).length;
  const captures = legal.filter((m) => m.captured).length;
  if (checks || captures) {
    const both = [checks && `${checks} check${checks === 1 ? "" : "s"}`, captures && `${captures} capture${captures === 1 ? "" : "s"}`].filter(Boolean);
    notes.push(`You have ${both.join(" and ")} available. Calculate ${checks + captures === 1 ? "it" : "each one"} before a quiet move.`);
  }

  for (const piece of pinned(board, me).slice(0, 1)) {
    notes.push(`Your ${NAME[piece.type]} on **${piece.square}** is pinned to your king and cannot leave its line.`);
  }

  const king = pieces(board, me).find((p) => p.type === "k");
  const rights = fen.split(" ")[2];
  const canCastle = me === "w" ? /[KQ]/.test(rights) : /[kq]/.test(rights);
  if (board.moveNumber() >= 8 && canCastle && king.square[0] === "e") {
    notes.push("Your king is still in the centre, and you can still castle.");
  }

  if (!notes.length) notes.push("There is no check here and nothing to take. Look for a quiet move that makes a threat.");
  return notes.slice(0, 4);
}

/** Third-level hint: the type of the best move, without the move itself. */
export function nudge(fen, bestSan) {
  const best = play(fen, bestSan).move;
  if (best.isKingsideCastle() || best.isQueensideCastle()) {
    return "The strongest move is a king move that also brings a rook into play.";
  }
  let kind = "and it is a quiet move: no check, no capture";
  if (/[+#]/.test(best.san)) kind = "and it gives check";
  else if (best.captured) kind = "and it captures something";
  return `The strongest move is a **${NAME[best.piece]}** move, ${kind}.`;
}

const matesAt = (fen, ucis) => { try { return ucis.length > 0 && new Chess(fenAfter(fen, ucis)).isCheckmate(); } catch (err) { return false; } };

/** What the best move does, only things that are so on the board. */
function whyBestWorks({ fen, best: bestSan, best_pv: line = [], wp_before: chances, drop }) {
  const board = new Chess(fen);
  const me = board.turn();
  const best = play(fen, bestSan), { from, to } = best.move;
  const after = new Position(best.board.fen()), free = !takers(after, to).length;
  const danger = atRisk(new Position(fen), me), left = atRisk(after, me);
  const reasons = [];
  if (best.board.isCheckmate()) return "It is checkmate.";
  if (best.move.isKingsideCastle() || best.move.isQueensideCastle()) {
    reasons.push("gets your king to safety and brings a rook into the game");
  }
  if (best.move.captured) reasons.push(`takes the ${NAME[best.move.captured]} on ${to}`);
  if (best.move.promotion) reasons.push(`makes a new ${NAME[best.move.promotion]}`);
  if (best.board.inCheck()) reasons.push("gives check");
  if (free && danger.some((p) => p.square === from)) {
    reasons.push(`moves your attacked ${NAME[best.move.piece]} out of danger`);
  }
  const saved = danger.find((p) => p.square !== from && p.type !== "p" && !left.some((x) => x.square === p.square));
  if (saved && !best.board.inCheck()) reasons.push(`saves your ${NAME[saved.type]} on ${saved.square}`);
  if (mateThreat(board)) {
    // After the move it is the opponent's turn: is a mate in one still on?
    const still = best.board.moves({ verbose: true }).some((m) => m.san.endsWith("#"));
    if (!still) reasons.push("stops the checkmate threat");
  }
  if (line.length > 1 && matesAt(fen, line)) reasons.push(`leads to checkmate in ${Math.ceil(line.length / 2)}`);
  if (reasons.length < 2 && free) {
    const [target] = targets(after, to).filter((t) => t.type !== "k");
    if (target) reasons.push(`attacks the ${NAME[target.type]} on ${target.square}`);
  }
  if (!reasons.length) {
    return drop > 0 ? `It is a quiet move that keeps your winning chances at ${Math.round(chances)}%.` : "It is a quiet move: no check and no capture.";
  }
  return `It ${listed(reasons)}.${best.move.captured && free ? " Nothing can take back." : ""}`;
}

/** What the engine sees before and after the move from your game: whyWrong() turns it into words. */
export async function seeMistake(engine, puzzle, nodes) {
  if (!puzzle.played) return [];
  return [await evaluatePosition(engine, puzzle.fen, nodes), await evaluatePosition(engine, fenAfter(puzzle.fen, [play(puzzle.fen, puzzle.played).uci]), nodes)];
}

/**
 * Why the move from your game was wrong, in the words of its review, and the line it allowed (UCI, that move first).
 * `seen` comes from seeMistake(); without it the short lines kept with the puzzle have to do.
 */
export function whyWrong(puzzle, seen = []) {
  const slip = play(puzzle.fen, puzzle.played), kept = [puzzle.best_pv || [], puzzle.refutation || []];
  // The puzzle's own move and answer stay what they are: a new look that starts another way is not used.
  const [there, now] = kept.map((pv, i) => (seen[i] && (!pv.length || seen[i].pv[0] === pv[0]) ? seen[i] : { pv, mate: null }));
  const answer = lineFrom(slip.board.fen(), now);
  return { line: [slip.uci, ...now.pv.slice(0, answer.length)],
    ...slipOf({ fen_before: puzzle.fen, uci: slip.uci, best_line: lineFrom(puzzle.fen, there),
      eval_before: cpFrom(puzzle.wp_before), eval_after: cpFrom(puzzle.wp_before - puzzle.drop) }, { best_line: answer }, true) };
}

/** Everything the coach says after an answer, as separate paragraphs, and the line that the move from your game allowed. */
export function explain(puzzle, seen) {
  const theory = THEORY[puzzle.tag] || THEORY["Positional / other"];
  // A Lichess puzzle has no move of yours from the game.
  const slip = puzzle.played ? whyWrong(puzzle, seen) : { line: [], allows: "", better: "" };
  return {
    slip,
    game: slip.allows ? `In the game you played **${puzzle.played}**. ${slip.allows}` : "",
    best: `The engine prefers **${puzzle.best}**. ${slip.better || whyBestWorks(puzzle)}`,
    theory_title: theory.title,
    theory: theory.idea,
    phase_note: PHASE_NOTE[puzzle.phase] || "",
    habit: theory.habit,
  };
}

// -------------------------------------------------------------- session
export const SESSION_SIZE = 10;
const MASTERED_BOX = 5;                       // puzzles in the last review box are left out
const INTERVALS = { 1: 3, 2: 3, 3: 5, 4: 9, 5: 14 };   // days until a box comes back

export const categoryOf = (mistake) => `${mistake.phase} · ${mistake.tag}`;

const DAY_MS = 24 * 3600 * 1000;

/**
 * Is a mistake of yours a good puzzle: does its best move have an idea that a player can find? How many moves of the
 * engine's line show that idea (1 or 3), or 0 when there is none: a quiet move that only an engine sees the point of.
 * Sebastian, 2026-12-25: "I don't think I'm learning that much from it because sometimes there's these little bit
 * difficult engine moves". So the line has to give mate, win two points or more of material, or the move brings a piece
 * to safety that would have been taken.
 */
const WINS = 2;
const clear = new WeakMap();
export const IDEA_RULES = 1;          // raise it when ideaPlies changes: what a game keeps (m.idea) is then worked out anew
export function clearIdea(m) {
  if (Array.isArray(m.idea) && m.idea[0] === IDEA_RULES) return m.idea[1];       // kept with a game analysed in the background
  if (!clear.has(m)) {
    let plies = 0;
    try { plies = ideaPlies(m); } catch (err) { /* a position that cannot be read is no puzzle */ }
    clear.set(m, plies);
  }
  return clear.get(m);
}
function ideaPlies(m) {
  const board = new Position(m.fen), me = board.turn(), first = new Position(m.fen).move(m.best), stored = m.best_pv || [];
  const uci = first.from + first.to + (first.promotion || ""), line = stored[0] === uci ? stored : [uci];
  const at = new Position(m.fen);
  for (const [i, u] of line.entries()) {
    at.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    if (at.isCheckmate()) return i % 2 ? 0 : i + 1;
  }
  const whole = swing(m.fen, line);
  for (const plies of [1, 3]) if (line.length >= plies && Math.min(whole, swing(m.fen, line.slice(0, plies))) >= WINS) return plies;
  const [answer] = m.refutation || [], man = answer && board.get(answer.slice(2, 4));
  const saves = man && man.color === me && man.type !== "p" && first.from === answer.slice(2, 4) && whole >= 0;
  return saves && gainOf(passed(board), answer.slice(0, 2), first.from) >= WINS ? 1 : 0;
}

/**
 * The order to offer puzzles in, so sessions keep bringing new positions:
 * puzzles you have never tried first, then ones that are due and that you have
 * not seen for longest, and last of all ones you saw in the past day. Within a
 * group the pick is random, weighted toward the costlier mistakes, so two
 * sessions in a row do not start with the same puzzles. To repeat a puzzle on
 * purpose, use the Retry button after it.
 */
export function varied(mistakes, size, now = Date.now()) {
  const day = today();
  const group = (m) => {
    if (!m.seen) return 0;
    if (now - m.seen < DAY_MS) return 3;
    return m.due <= day ? 1 : 2;
  };
  const key = (m) => -Math.log(Math.random() || 1e-9) / Math.max(1, m.drop);
  return mistakes
    .filter((m) => m.box < MASTERED_BOX && clearIdea(m))
    .map((m) => ({ m, g: group(m), k: key(m) }))
    .sort((a, b) => a.g - b.g || a.k - b.k)
    .slice(0, size)
    .map((x) => x.m);
}

/**
 * Choose the puzzles for a session. Each category gets puzzles in proportion to
 * the winning chances it costs; within a category the order is varied() above.
 */
export function planSession(mistakes, size = SESSION_SIZE) {
  const lost = {};
  for (const m of mistakes) lost[categoryOf(m)] = (lost[categoryOf(m)] || 0) + m.drop;
  const total = Object.values(lost).reduce((a, b) => a + b, 0) || 1;

  const pool = {};
  for (const m of varied(mistakes, Infinity)) (pool[categoryOf(m)] = pool[categoryOf(m)] || []).push(m);

  const cats = Object.keys(pool);
  const slots = Math.min(size, cats.reduce((n, c) => n + pool[c].length, 0));
  const poolWeight = cats.reduce((n, c) => n + lost[c], 0) || 1;
  const ideal = {}, quota = {};
  for (const c of cats) {
    ideal[c] = (slots * lost[c]) / poolWeight;
    quota[c] = Math.min(Math.floor(ideal[c]), pool[c].length);
  }
  const assigned = () => cats.reduce((n, c) => n + quota[c], 0);
  while (assigned() < slots) {
    const open = cats.filter((c) => quota[c] < pool[c].length);
    open.sort((a, b) => ((ideal[b] - quota[b]) - (ideal[a] - quota[a])) || (lost[b] - lost[a]));
    quota[open[0]] += 1;
  }

  // Mixed categories: take one from each in turn.
  const chosen = [];
  const lists = cats.map((c) => pool[c].slice(0, quota[c]));
  for (let i = 0; chosen.length < slots; i++) {
    for (const list of lists) if (list[i]) chosen.push(list[i]);
  }
  return {
    ids: chosen.map((m) => m.id),
    categories: Object.keys(lost).sort((a, b) => lost[b] - lost[a]).map((c) => ({
      name: c,
      share: Math.round((100 * lost[c]) / total),
      available: (pool[c] || []).length,
      chosen: quota[c] || 0,
    })),
  };
}

// ------------------------------------------------------------- training
// Points of winning chances. Up to BEST_LOSS a move is as good as the engine's own (the Best badge), up to GOOD it is still a
// good move; from 5 (the inaccuracy) on the badges below say what it is.
export const BEST_LOSS = 0.5;
const EXCELLENT = 2, GOOD = 5;

/**
 * Only the best move takes a puzzle on (Sebastian, 2026-12-24: "Only proceed with the puzzles when you make the best
 * move"). A try is the best when it is the engine's move `bestSan`, when it mates, or when Stockfish rates it as good (the
 * Best badge) and, if the engine's move forces mate, it mates as quickly. `close`: a good move all the same (under 5 points
 * lost), which is no wrong try but does not take the puzzle on either; `slowMate`: it mates too, only not as quickly. Also
 * gives scoreAttempt's answer.
 */
export async function bestTry(engine, fen, san, bestSan, nodes, maxMs = 0) {
  const scored = await scoreAttempt(engine, fen, san, bestSan, nodes, maxMs), sign = toMove(fen) === "w" ? 1 : -1;
  const best = scored.loss <= BEST_LOSS && !scored.slower, now = scored.now;
  return Object.assign(scored, { best, close: !best && scored.loss <= GOOD,
    slowMate: Boolean(scored.slower && now && now.mate !== null && sign * now.cp > 0) });
}

function grade(scored) {
  if (scored.best) return ["Best", true];
  if (scored.close) return ["Good", false];
  if (scored.loss < MISTAKE_DROP) return ["Inaccuracy", false];
  if (scored.loss < BLUNDER_DROP) return ["Mistake", false];
  return ["Blunder", false];
}

function verdict(puzzle, answer, scored, label, why) {
  const best = puzzle.best;
  if (label === "Best") return ["success", `**Best move.** ${answer} is ${answer === best ? "the engine's choice." : `as good as the engine's choice, ${best}.`}`];
  if (label === "Good") return ["info", `**${answer} is good, but not the best move.** ${scored.slowMate ? `${best} mates sooner.` : `${best} is better.`}`];
  if (label === "Same as the game") return ["error", `**${answer}, as in your game.** ${why.full}`];
  return [label === "Blunder" ? "error" : "warning", `**Not ${answer}.** ${why.full}`];
}

/** Reschedule a puzzle after an attempt. Returns the new {box, due}. */
export function reschedule(box, correct, promote) {
  // A missed puzzle is not served again straight away: it comes back after a
  // few days, and the Retry button repeats it now for whoever wants that.
  let next = box, wait = 2;
  if (!correct) { next = 1; wait = INTERVALS[1]; }
  else if (promote) { next = Math.min(box + 1, 5); wait = INTERVALS[next]; }
  const due = new Date();
  due.setDate(due.getDate() + wait);
  const pad = (n) => String(n).padStart(2, "0");
  return { box: next, due: `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}` };
}

/** Score an answer (UCI) and prepare what the coach says. Does not save anything. */
export async function checkAnswer(engine, puzzle, uci, nodes) {
  const made = play(puzzle.fen, uci);
  if (!made) throw new Error("That move is not legal in this position.");
  const answer = made.move.san;
  const scored = await bestTry(engine, puzzle.fen, answer, puzzle.best, nodes), { loss, slowMate } = scored;
  let [label, correct] = grade(scored), close = scored.close;
  if (answer === puzzle.played) { label = "Same as the game"; correct = false; close = false; }
  const why = correct ? null : scored.why, [level, message] = verdict(puzzle, answer, scored, label, why);
  return { answer, loss, correct, close, slowMate, why, grade: label, level, message, answer_uci: made.uci, best_uci: play(puzzle.fen, puzzle.best).uci };
}

/**
 * A move's quality from the winning chances it gives up (0-100 points), for
 * the badges on the board. `best` is true when it is the engine's own choice.
 */
export const BADGES = {
  Best:       { icon: "★",  color: "#2e9e5b" },
  Excellent:  { icon: "!!", color: "#3fae74" },
  Good:       { icon: "!",  color: "#74b37d" },
  Inaccuracy: { icon: "?!", color: "#dba24a" },
  Mistake:    { icon: "?",  color: "#e07b3c" },
  Blunder:    { icon: "??", color: "#c94f4f" },
  Forced:     { icon: "□",  color: "#84a9c8" },
};
export function moveBadge(loss, best, forced = false) {
  if (forced) return "Forced";
  if (best || loss <= BEST_LOSS) return "Best";
  if (loss <= EXCELLENT) return "Excellent";
  if (loss <= GOOD) return "Good";
  if (loss < MISTAKE_DROP) return "Inaccuracy";
  if (loss < BLUNDER_DROP) return "Mistake";
  return "Blunder";
}

/** Winning chances (0-100) for `colour` in a position, with the engine's move there. */
export async function chancesFor(engine, fen, colour, nodes) {
  const ev = await evaluatePosition(engine, fen, nodes);
  return { chances: winPct((colour === "w" ? 1 : -1) * ev.cp), best: ev.pv[0] || null };
}

/** Is the side to move in check? */
export function inCheck(fen) {
  try { return new Position(fen).inCheck(); } catch (err) { return false; }
}

/** Every legal move, as "e2e4" or "e7e8q". */
export function legalMoves(fen) {
  try { return new Position(fen).moves(); } catch (err) { /* no plain position: chess.js knows, or says why not */ }
  return new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion || ""));
}


// ---------------------------------------------------------- puzzle lines
// A puzzle runs for several moves: after a good move the opponent replies and
// the player carries on, so the point of the first move becomes visible.

/** The position after a list of UCI moves; stops at the first illegal one. */
export function fenAfter(fen, ucis) {
  const board = quickBoard(fen);
  for (const uci of ucis) {
    try { board.move(uciParts(uci)); } catch (err) { break; }
  }
  return board.fen();
}

/** Every position on the way: [fen, after one move, after two, ...]. After an illegal move it stays where it was. */
export function fensAlong(fen, ucis) {
  let board;
  try { board = new Position(fen); } catch (err) { return [...ucis, ""].map((_, i) => fenAfter(fen, ucis.slice(0, i))); }
  const list = [board.fen()];
  for (const uci of ucis) {
    try { board.move(uciParts(uci)); } catch (err) { break; }
    list.push(board.fen());
  }
  while (list.length <= ucis.length) list.push(list[list.length - 1]);
  return list;
}

export function sanOf(fen, uci) {
  const board = quickBoard(fen);
  try { return board.move(moveParts(uci)).san; } catch (err) { return ""; }
}

const isForcing = (move) => Boolean(move.captured || move.promotion || /[+#]/.test(move.san));

/**
 * The opponent's reply in `fen` (the opponent is to move) and the best move
 * after it. `hint` is [reply, next] from a stored engine line; whatever is
 * missing or illegal is searched for.
 * Returns {over} when the game has ended, else
 * {over, reply, replySan, fen, best, bestSan, forcing}.
 */
export async function followUp(engine, fen, nodes, hint = []) {
  if (new Chess(fen).isGameOver()) return { over: true, reply: null };
  let reply = hint[0] ? play(fen, hint[0]) : null;
  const hinted = Boolean(reply);
  if (!reply) {
    const found = await evaluatePosition(engine, fen, nodes);
    reply = found.pv.length ? play(fen, found.pv[0]) : null;
  }
  if (!reply) return { over: true, reply: null };
  const next = reply.board.fen();
  const base = { reply: reply.uci, replySan: reply.move.san, fen: next };
  if (reply.board.isGameOver()) return { over: true, ...base };
  let best = hinted && hint[1] ? play(next, hint[1]) : null;
  if (!best) {
    const found = await evaluatePosition(engine, next, nodes);
    best = found.pv.length ? play(next, found.pv[0]) : null;
  }
  if (!best) return { over: true, ...base };
  return { over: false, ...base, best: best.uci, bestSan: best.move.san,
    forcing: isForcing(reply.move) || isForcing(best.move) };
}

/** The stored engine line as a hint for the moves that follow `line`, if `line` is on it. */
export function storedHint(puzzle, line) {
  const pv = puzzle.best_pv || [];
  return line.every((uci, i) => pv[i] === uci) ? pv.slice(line.length, line.length + 2) : [];
}

/** Does the line go on after the player's move number `mine`? At least two moves, a third while it is forcing. */
export function lineContinues(mine, next, maxMoves) {
  return Boolean(next && !next.over && mine < maxMoves && (mine < 2 || next.forcing));
}

/** The engine's whole line for a puzzle: its move, the reply, and so on. */
export async function solutionLine(engine, puzzle, nodes, maxMoves = 3) {
  const first = play(puzzle.fen, puzzle.best);
  if (!first) return [];
  const line = [first.uci];
  for (;;) {
    const mine = Math.ceil(line.length / 2);
    if (mine >= maxMoves) break;
    let next = null;
    try {
      next = await followUp(engine, fenAfter(puzzle.fen, line), nodes, storedHint(puzzle, line));
    } catch (err) { break; }
    if (next.over && next.reply) line.push(next.reply);
    if (!lineContinues(mine, next, maxMoves)) break;
    line.push(next.reply, next.best);
  }
  return line;
}

/** The line as labelled moves: [{label: "12. Nf3", ply: 1}, {label: "Nc6", ply: 2}]. */
export function lineMoves(fen, ucis) {
  const board = quickBoard(fen);
  const out = [];
  for (let i = 0; i < ucis.length; i++) {
    const number = board.moveNumber();
    const white = board.turn() === "w";
    let made;
    try { made = board.move(uciParts(ucis[i])); } catch (err) { break; }
    out.push({ ply: i + 1, uci: ucis[i],
      label: white ? `${number}. ${made.san}` : (i === 0 ? `${number}...${made.san}` : made.san) });
  }
  return out;
}

// ------------------------------------------------------------- the idea
const material = (board, colour) => pieces(board, colour).reduce((sum, p) => sum + VALUE[p.type], 0);

/** How many moves `colour` would have if it were its turn. */
function mobility(board, colour) {
  if (board.turn() === colour) return board.moves().length;
  const parts = board.fen().split(" ");
  parts[1] = colour;
  parts[3] = "-";
  try { return new Chess(parts.join(" ")).moves().length; } catch (err) { return null; }
}

const isCastling = (move) => move.san.startsWith("O-O");
const withArticle = (type) => (type === "p" ? "a pawn" : `${type === "q" ? "the" : "a"} ${NAME[type]}`);

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];

/** What `me` took and what it cost, in words, without what was traded one for one: {won: "the queen", lost: "a bishop", points: 6}. `made` are captures from playedOut(). */
function spoils(made, me) {
  const won = made.filter((m) => m.color === me).map((m) => m.type), lost = made.filter((m) => m.color !== me).map((m) => m.type);
  for (let i = won.length - 1; i >= 0; i--) {
    const j = lost.indexOf(won[i]);
    if (j >= 0) { won.splice(i, 1); lost.splice(j, 1); }
  }
  const say = (types) => listed([...new Set(types.sort((a, b) => VALUE[b] - VALUE[a]))].map((type) => {
    const n = types.filter((t) => t === type).length;
    return n === 1 ? withArticle(type) : `${COUNT[n]} ${NAME[type]}s`;
  }));
  const sum = (types) => types.reduce((all, type) => all + VALUE[type], 0);
  return { points: sum(won) - sum(lost), won: say(won), lost: say(lost) };
}

/** The tactical device in the first move, as a sentence, or "". `next` is your next move in the line. */
const motif = (start, first, me, next) => device(start, first, me, next).text;

/** The same with its name: {kind, text}, both "" without one. */
function device(start, first, me, next) {
  const them = other(me), is = (kind, text) => ({ kind, text });
  const after = quickBoard(start.fen());
  after.move(first);
  const king = pieces(after, them).find((p) => p.type === "k");
  const direct = after.attackers(king.square, me).includes(first.to);
  if (after.inCheck() && !after.isCheckmate() && !direct) {
    return is("discoveredAttack", `**${first.san}** is a discovered check: the piece that moves is not the one giving check, so it is free to do damage.`);
  }
  if (after.isCheckmate()) return is("", "");
  const plain = new Position(after.fen()), mover = NAME[first.promotion || first.piece];
  const fork = forkBy(plain, first.to, next ? next.from + next.to : "");
  if (fork) {
    // The one that falls in the line has to be among the two it names.
    const falls = fork.sure && fork.targets.find((p) => p.square === next.to);
    const names = [...new Set([fork.targets[0], falls || fork.targets[1], fork.targets[1]])].slice(0, 2).map((p) => `the ${NAME[p.type]} on ${p.square}`);
    return is("fork", `**${first.san}** is a fork: the ${mover} attacks ${listed(names)} at once${fork.sure ? ", and only one can be saved" : ""}.`);
  }
  const [line] = linesBy(plain, first.to);
  if (line && line.kind === "pin") {
    return is("pin", `**${first.san}** pins the ${NAME[line.front.type]} on ${line.front.square} to the ${NAME[line.back.type]}${line.back.type === "k"
      ? ", so it cannot leave the line" : ` on ${line.back.square}: when it moves, the ${NAME[line.back.type]} falls`}.`);
  }
  if (line) return is("skewer", `**${first.san}** is a skewer: the ${NAME[line.front.type]} on ${line.front.square} has to move, and the ${NAME[line.back.type]} behind it falls.`);
  return is("", "");
}

/** Quiet gains from the line, as phrases. */
function quietGains(puzzle, start, end, mine, me) {
  const gains = [], first = mine[0], them = other(me);
  const relRank = (sq) => (me === "w" ? Number(sq[1]) : 9 - Number(sq[1]));
  const pawns = pieces(end, me).concat(pieces(end, them)).filter((p) => p.type === "p");
  const after = new Chess(start.fen());
  after.move(first);
  const next = new Position(after.fen());
  if (puzzle.tag === "Lost material" && !atRisk(next, me).length) {
    gains.push("it keeps your pieces safe, where the move in the game dropped material");
  }
  if (puzzle.tag === "Allowed mate") gains.push("it keeps your king safe, where the move in the game let a mating attack in");
  if (mine.some(isCastling)) {
    gains.push("your king gets safe and a rook comes into play");
  }
  if (first.piece === "p" && !first.promotion) {
    const hit = pieces(after, them).filter((p) => p.type !== "k" && next.attackers(p.square, me).includes(first.to)).sort((a, b) => VALUE[b.type] - VALUE[a.type])[0];
    if (first.captured) gains.push(`the capture opens the ${first.from[0]}-file`);
    else if (hit) gains.push(`the pawn attacks the ${NAME[hit.type]} on ${hit.square}`);
  }
  const runner = mine.find((m) => m.piece === "p" && relRank(m.to) >= 6);
  if (runner) gains.push(`the ${runner.to[0]}-pawn is ${relRank(runner.to) === 7 ? "one step" : "two steps"} from promotion`);
  if (puzzle.phase === "Opening" && mine.some((m) => "nb".includes(m.piece) && relRank(m.from) === 1)) {
    gains.push("a new piece comes into the game");
  }
  const rook = mine.find((m) => m.piece === "r" && !pawns.some((p) => p.color === me && p.square[0] === m.to[0]));
  if (rook) gains.push(`a rook takes the ${pawns.some((p) => p.square[0] === rook.to[0]) ? "half-open" : "open"} ${rook.to[0]}-file`);
  const central = mine.find((m) => "nbq".includes(m.piece) && "cdef".includes(m.to[0]) && "45".includes(m.to[1]) && !m.captured);
  if (central && puzzle.phase !== "Opening") gains.push(`your ${NAME[central.piece]} comes to the centre on ${central.to}`);
  const inward = (m) => [m.from, m.to].map((sq) => Math.max(Math.abs("abcdefgh".indexOf(sq[0]) - 3.5), Math.abs(Number(sq[1]) - 4.5)));
  if (puzzle.phase === "Endgame" && mine.some((m) => m.piece === "k" && inward(m)[1] < inward(m)[0])) {
    gains.push("your king comes closer to the centre, where it fights in the endgame");
  }
  const swaps = mine.filter((m) => m.captured && m.captured !== "p").length;
  if (swaps && puzzle.wp_before >= 65) gains.push("pieces come off while you are ahead, which makes the win simpler");
  const was = mobility(start, me), now = mobility(end, me);
  if (was !== null && now !== null && now - was >= 6) {
    gains.push(`your pieces get more room (${now} possible moves instead of ${was})`);
  }
  return gains.slice(0, 3);
}

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

/**
 * What a quiet slip gives away, when no material is won or missed: a sentence, or "" when nothing can be said for
 * sure. `slip` is the move, `answer` and `best` are the lines after it and instead of it ({board, made}), `me` made the slip.
 * `secret`: nothing about the better move itself.
 */
function quietCost(slip, answer, best, me, mine, secret) {
  const them = other(me), your = mine ? "your" : "their", Your = mine ? "Your" : "Their", their = mine ? "their" : "your";
  const reply = answer.made[0], second = answer.made[1], first = secret ? null : best.made[0], phase = phaseOf(slip.before);
  const castles = (x) => x.color === me && isCastling(x);
  const start = new Position(slip.before), after = new Position(slip.after);
  const forced = atRisk(start, me).some((x) => x.square === slip.from);
  const pawnsOn = (board, colour, file) => board.pieces(colour).filter((x) => x.type === "p" && x.square[0] === file).length;

  // The right square, the wrong piece.
  if (slip.captured && first && first.to === slip.to && first.from !== slip.from) {
    return `Taking on ${slip.to} is right, but with the ${NAME[first.piece]}${first.piece === slip.piece ? ` from ${first.from}` : ""}.`;
  }
  const rights = (fen) => fen.split(" ")[2].replace(me === "w" ? /[^KQ]/g : /[^kq]/g, "");
  if (rights(slip.before) && !rights(slip.after) && !castles(slip) && first && (rights(best.board.fen()) || best.made.some(castles))) {
    return `${mine ? "You" : "They"} can no longer castle${slip.piece === "k" && "cdef".includes(slip.to[0]) ? `, so ${your} king stays in the middle` : ""}.`;
  }

  // What the answer does, unless it comes after the better move as well.
  const fresh = reply && !best.made.some((x) => x.color === them && x.san === reply.san), then = fresh && new Position(reply.after);
  const seen = fresh ? targets(then, reply.to).filter((t) => t.type !== "k") : [], chased = second && seen.find((t) => t.square === second.from);
  if (chased) return `**${reply.san}** attacks ${your} ${NAME[chased.type]} on ${chased.square}, which has to move.`;
  if (fresh && !reply.captured) {
    const { kind, text } = device(after, reply, them, answer.made[2]);
    if (kind === "pin") return text;
  }

  // What the move itself does.
  const home = me === "w" ? "1" : "8", early = phase === "Opening" && !slip.captured && !castles(slip);
  const out = (board, colour) => board.pieces(colour).filter((x) => "nb".includes(x.type) && x.square[1] !== (colour === "w" ? "1" : "8")).length;
  const waiting = after.pieces(me).filter((x) => "nb".includes(x.type) && x.square[1] === home).length;
  const wait = `while ${waiting === 1 ? "a knight or a bishop still waits" : `${COUNT[waiting]} knights and bishops still wait`} at home`;
  const king = after.pieces(me).find((x) => x.type === "k").square;
  if (early) {
    if (slip.piece === "q" && waiting >= 3) return `${Your} queen comes out ${wait}.`;
    if ("nb".includes(slip.piece) && slip.from[1] !== home && waiting >= 2 && !forced) return `${Your} ${NAME[slip.piece]} moves again ${wait}.`;
    if (slip.piece === "p" && "ah".includes(slip.from[0]) && waiting >= 2) return `**${slip.san}** brings no piece into the game, ${wait}.`;
    if (slip.piece === "p" && slip.from[0] === "f" && slip.to[1] === (me === "w" ? "3" : "6") && king === `e${home}` && (after.get(`g${home}`) || {}).type === "n") {
      return `**${slip.san}** opens the diagonal to ${your} king and takes the best square from ${your} knight.`;
    }
  }
  if (slip.piece === "n" && !slip.captured) {
    const reach = (sq) => KNIGHT.filter(([df, dr]) => /^[a-h][1-8]$/.test(String.fromCharCode(sq.charCodeAt(0) + df) + (Number(sq[1]) + dr))).length;
    const now = reach(slip.to), could = first && first.from === slip.from ? reach(first.to) : 0;
    if (could > now + 1) return `From ${slip.to} ${your} knight reaches ${now} squares, from ${first.to} it is ${could}.`;
    if ("ah".includes(slip.to[0]) && !forced && phase !== "Endgame") return `On the edge, on ${slip.to}, ${your} knight reaches only ${now} squares.`;
  }
  if (slip.piece === "p" && phase !== "Endgame" && slip.from[1] === (me === "w" ? "2" : "7") && king[1] === home && !"de".includes(king[0])
    && Math.abs(king.charCodeAt(0) - slip.from.charCodeAt(0)) <= 1 && after.pieces(them).some((x) => x.type === "q")) {
    return `**${slip.san}** takes a pawn away from in front of ${your} king.`;
  }
  const middle = (sq) => Math.max(Math.abs("abcdefgh".indexOf(sq[0]) - 3.5), Math.abs(Number(sq[1]) - 4.5));
  if (phase === "Endgame" && slip.piece === "k" && first && first.piece === "k" && middle(first.to) < middle(slip.to) && middle(slip.to) >= middle(slip.from)) {
    return `In the endgame the king belongs in the middle: **${first.san}** goes there, **${slip.san}** does not.`;
  }

  if (fresh) {
    const san = `**${reply.san}**`, back = second && second.to === reply.to, seventh = them === "w" ? "7" : "2";
    if (seen.length) return `${san} attacks ${your} ${NAME[seen[0].type]} on ${seen[0].square}.`;
    if (reply.captured && back && second.piece === "p" && (me === "w" ? +reply.to[1] <= 5 : +reply.to[1] >= 4)) {
      const file = reply.to[0], many = pawnsOn(new Position(second.after), me, file);
      if (many >= 2 && many > pawnsOn(after, me, file)) return `After ${san} ${second.san} ${mine ? "you have" : "they have"} ${COUNT[many]} pawns on the ${file}-file, one behind the other.`;
    }
    // A pawn of theirs that nothing of yours can stop any more on its file or the ones beside it.
    const end = new Position(answer.board.fen()), step = them === "w" ? 1 : -1;
    const runner = (board) => board.pieces(them).find((p) => p.type === "p" && (them === "w" ? +p.square[1] >= 6 : +p.square[1] <= 3)
      && !board.pieces(me).some((x) => x.type === "p" && Math.abs(x.square.charCodeAt(0) - p.square.charCodeAt(0)) <= 1 && (Number(x.square[1]) - Number(p.square[1])) * step > 0));
    const runs = runner(end);
    if (runs && !runner(after)) return `After ${san} ${their} ${runs.square[0]}-pawn gets to ${runs.square}, ${runs.square[1] === seventh ? "one step" : "two steps"} from promotion.`;
    if (reply.piece === "r" && !back) {
      if (reply.to[1] === seventh && then.pieces(me).filter((x) => x.type === "p" && x.square[1] === seventh).length >= 2) return `${san} gets a rook in among ${your} pawns.`;
      if (reply.from[0] !== reply.to[0] && !pawnsOn(then, them, reply.to[0])) return `${san} takes the ${pawnsOn(then, me, reply.to[0]) ? "half-open" : "open"} ${reply.to[0]}-file.`;
    }
    if (reply.piece === "p" && /^[de][45]$/.test(reply.to) && phase === "Opening" && !back) return `${san} gives them a pawn in the centre.`.replace("them", mine ? "them" : "you");
    if ((phase === "Opening" ? "nb" : "nbq").includes(reply.piece) && /^[c-f][45]$/.test(reply.to) && !back) return `${san} brings ${their} ${NAME[reply.piece]} to the middle of the board.`;
    if (phase === "Opening") {
      const [lead, own] = [out(then, them), out(then, me)];
      if (lead >= own + 2) return `${mine ? "They have" : "You have"} ${COUNT[lead]} knights and bishops in the game, ${mine ? "you have" : "they have"} ${own ? COUNT[own] : "none"}.`;
    }
    if (isCastling(reply)) return `${san} gets ${their} king to safety and a rook into the game.`;
  }
  return "";
}

/**
 * A slip in the review of a game, in words: what it allows or misses, and what the better move does.
 * `m` is the move as the review has it (fen_before, uci, best_san, best_line, eval_before,
 * eval_after, seen from the side that moved), `next` the move after it, whose best line is
 * the answer it allows. {allows, better, themes}: `better` only for a move of yours (`mine`),
 * `themes` names what went wrong ("fork", "mate", "hangingPiece" ...), allowed or missed; without `words` only they come.
 * `secret`: the better move is still to be found, so nothing is said about it.
 */
export function slipOf(m, next, mine, words = true, secret = false) {
  const walk = (fen, sans) => {
    const board = quickBoard(fen), made = [];
    for (const san of sans || []) { try { made.push(board.move(san.replace(/[?!]+$/, ""))); } catch (err) { break; } }
    return { board, made, ucis: made.map((x) => x.from + x.to + (x.promotion || "")) };
  };
  const start = quickBoard(m.fen_before), after = quickBoard(m.fen_before), slip = after.move(uciParts(m.uci)), me = slip.color, them = other(me);
  const answer = walk(after.fen(), next && next.best_line), best = walk(m.fen_before, m.best_line);
  const [reply, , second] = answer.made, themes = new Set(), You = mine ? "You" : "They", your = mine ? "your" : "their";
  // In points: what the move costs in all (what it took itself is counted), and how far the better move is ahead.
  const took = slip.captured ? VALUE[slip.captured] : 0, taken = playedOut(after.fen(), answer.ucis), prizes = playedOut(m.fen_before, best.ucis);
  const lost = taken.points - took, won = prizes.points, ahead = won + lost;
  // This is counted at the end of a line that breaks off, so the engine has to agree: it sees at least half of it in the
  // position, and a third of it as the difference. Otherwise something makes up for it.
  const now = pieces(start, me).concat(pieces(start, them)).reduce((sum, p) => sum + (p.color === me ? 1 : -1) * VALUE[p.type], 0);
  const fits = m.eval_before - m.eval_after >= 30 * ahead, loses = fits && m.eval_after <= 100 * now - 50 * lost, misses = fits && m.eval_before >= 100 * now + 50 * won;
  // A pawn that becomes a queen in the line; one of each side says nothing about who wins what.
  const queen = answer.made.find((x) => x.promotion && x.color === them), even = answer.made.some((x) => x.promotion && x.color === me);
  const queens = queen && !even ? `${mine ? "their" : "your"} ${queen.from[0]}-pawn becomes ${queen.promotion === "q" ? "a queen" : withArticle(queen.promotion)}` : "";
  const mates = (line, side) => line.board.isCheckmate() && line.board.turn() !== side;
  // Nothing lost, but there was something to win: what the move brings instead.
  const less = () => {
    const bag = spoils([...(took ? [{ color: me, type: slip.captured }] : []), ...taken.made], me);
    return bag.points >= 1 ? `That wins ${bag.won}${bag.lost ? ` for ${bag.lost}` : ""}, but there is more to win.`
      : `${reply ? `After **${reply.san}** nothing` : "Nothing"} is won, and there is something to win here.`;
  };
  // What the answer takes there and then; a piece counts also when something comes back later in the line.
  const here = reply && reply.captured ? gainOf(new Position(after.fen()), reply.from, reply.to) : 0;
  const atOnce = here - took >= 2 && m.eval_before - m.eval_after >= 30 * (here - took) && !best.made.some((x) => x.color === them && x.san === reply.san);
  let allows = "";
  if (reply && mates(answer, them)) {
    themes.add("mate");
    allows = answer.made.length === 1 ? `**${reply.san}** is checkmate.` : `**${reply.san}** leads to checkmate in ${Math.ceil(answer.made.length / 2)}.`;
  } else if (reply && ((lost >= 1 && ahead >= 1) || atOnce)) {
    const san = `**${reply.san}**`;
    const { text: trick, kind } = device(after, reply, them, second);
    const bag = spoils([...(took ? [{ color: me, type: slip.captured }] : []), ...taken.made], them), sum = loses && bag.points >= 1 && !even;
    if (here > took && reply.to === slip.to && took) {
      allows = `${san} takes back: ${You.toLowerCase()} lose ${withArticle(reply.captured)} for ${withArticle(slip.captured)}.`;
      themes.add("hangingPiece");
    } else if (here >= 1 && !(reply.to === slip.to && took) && (trick || lost < here + 2 || !sum)) {
      const then = new Position(reply.after);
      allows = `${san} wins ${your} ${NAME[reply.captured]} on ${reply.to}${!takers(then, reply.to).length ? `: nothing ${mine ? "of yours" : "of theirs"} protects it`
        : VALUE[reply.piece] < VALUE[reply.captured] ? ` for ${withArticle(reply.piece)}` : ": it is attacked more often than it is protected"}.`;
      themes.add("hangingPiece");
      // And more is to come: "It is also a fork: ...", "It also pins ...".
      if (trick && lost >= here + 2) {
        allows += trick.replace(/^\*\*[^*]+\*\* (is )?/, (all, is) => (is ? " It is also " : " It also "));
        themes.add(kind);
      }
    } else if (trick) {
      allows = trick;
      themes.add(kind);
    } else if (sum) {
      allows = `After ${san} ${You.toLowerCase()} lose ${bag.won}${bag.lost ? ` for ${bag.lost}` : ""}${queens ? `, and ${queens}` : ""}.`;
    }
  }
  if (!allows && reply && queens) {
    allows = `After **${reply.san}** ${queens}.`;
    themes.add("promotion");
  }
  if (best.made.length) {
    const [first, , then] = best.made;
    if (mates(best, me)) {
      themes.add("mate");
      allows = allows || (secret ? less() : `${You} miss checkmate${best.made.length > 1 ? ` in ${Math.ceil(best.made.length / 2)}` : ""}.`);
    } else if (won >= 1) {
      if (first.captured && gainOf(new Position(m.fen_before), first.from, first.to) >= 1) themes.add("hangingPiece");
      const { kind } = device(start, first, me, then), prize = spoils(prizes.made, me);
      if (kind) themes.add(kind);
      if (!allows && misses && ahead >= 1 && prize.points >= 1) allows = secret ? less() : `${You} miss the chance to win ${prize.won}${prize.lost ? ` for ${prize.lost}` : ""}.`;
    }
  }
  if (!words) return { themes: [...themes] };
  const chances = winPct(m.eval_before), left = winPct(m.eval_after);
  allows = allows || quietCost(slip, answer, best, me, mine, secret)
    || `${reply ? `The answer is **${reply.san}**: ` : ""}${reply ? your : mine ? "Your" : "Their"} winning chances fall from ${Math.round(chances)}% to ${Math.round(left)}%.`;
  if (!mine || secret) return { allows, better: "", themes: [...themes] };
  let better = "";
  if (best.made.length) {
    better = whyBestWorks({ fen: m.fen_before, best: best.made[0].san, best_pv: best.ucis, wp_before: chances, drop: chances - left });
    if (better.startsWith("It is a quiet move")) {
      const cost = /checkmate/.test(allows) ? "Allowed mate" : / wins your | you lose /.test(allows) ? "Lost material" : "";
      const gains = quietGains({ tag: cost, phase: phaseOf(m.fen_before), wp_before: chances }, start, best.board, best.made.filter((x) => x.color === me), me);
      if (gains.length) better = `${gains.slice(0, 2).map((s, i) => (i ? s : s.charAt(0).toUpperCase() + s.slice(1))).join("; ")}.`;
    }
  }
  return { allows, better, themes: [...themes] };
}

/**
 * Why a try in a puzzle is not the move: {text, full, reply}. `text` is a sentence that keeps the right move a secret, `full`
 * says it all, `reply` is the answer to the try (UCI). `now` is what the engine sees after the try, `there` after the right move.
 */
export function whyNot(fen, uci, now, right, there) {
  const sign = toMove(fen) === "w" ? 1 : -1, after = play(fen, uci).board, plain = (text) => ({ text, full: text, reply: null });
  if (after.isStalemate()) return plain("That is stalemate: a draw.");
  if (after.isDraw()) return plain("That is only a draw.");
  const say = (secret) => slipOf({ fen_before: fen, uci, best_line: lineFrom(fen, { pv: [right, ...there.pv], mate: there.mate }), eval_before: sign * there.cp, eval_after: sign * now.cp },
    { best_line: lineFrom(after.fen(), now) }, true, true, secret).allows;
  return { text: say(true), get full() { return say(false); }, reply: now.pv[0] || null };
}

/**
 * What the line was for, in words. Always returns something, if only
 * "a better position". `ucis` starts with the player's move.
 */
export function ideaOf(puzzle, ucis) {
  const start = new Chess(puzzle.fen);
  const me = start.turn(), them = other(me);
  const end = new Chess(puzzle.fen);
  const made = [];
  let low = 0, running = 0;            // material balance along the line, from the player's side
  for (const uci of ucis) {
    let move;
    try { move = end.move(uciParts(uci)); } catch (err) { break; }
    made.push(move);
    const swing = (move.captured ? VALUE[move.captured] : 0) + (move.promotion ? VALUE[move.promotion] - 1 : 0);
    running += move.color === me ? swing : -swing;
    if (move.color === me) low = Math.min(low, running);   // after your move, so a plain trade is not a sacrifice
  }
  // A Lichess puzzle has no move of yours to compare with.
  const tail = puzzle.played && puzzle.drop > 0
    ? `Compared with **${puzzle.played}** in the game, this line keeps about ${Math.round(puzzle.drop)} more points of winning chances.` : "";
  const mine = made.filter((m) => m.color === me);
  if (!mine.length) return { title: "A better position", text: tail, short: "" };
  const last = made[made.length - 1];
  // If the line stops while something of yours can be taken, count that as well.
  let gain = material(end, me) - material(end, them) - (material(start, me) - material(start, them));
  let owed = null;                     // {square, type, points}
  if (end.turn() === them && !end.isGameOver()) {
    const stop = new Position(end.fen());
    [owed] = pieces(end, me).map((p) => ({ ...p, points: exchange(stop, p.square) }))
      .filter((p) => p.points > 0).sort((a, b) => b.points - a.points);
    if (owed) gain -= owed.points;
  }
  const trick = motif(start, mine[0], me, mine[1]);
  const sacrifice = low <= -2 && (gain >= 1 || end.isCheckmate()) ? " You give up material first and get more back." : "";
  const done = (title, text) => ({ title, text: [trick, text + sacrifice, tail].filter(Boolean).join(" "), short: (trick || text) + sacrifice });

  if (end.isCheckmate() && last.color === me) {
    return done("Checkmate", mine.length === 1 ? "The idea is mate on the spot."
      : `The idea is checkmate in ${mine.length}${mine.every((m) => /[+#]/.test(m.san)) ? ": every move is a check, so your opponent never gets a free move to defend" : ""}.`);
  }
  if (puzzle.tag === "Missed mate") {
    return done("A mating attack", "The idea is a mating attack: keep giving checks and threats, so your opponent has no time to organise a defence.");
  }
  const threat = mateThreat(start);
  if (threat && !/\+/.test(mine[0].san)) {
    const after = new Chess(start.fen());
    after.move(mine[0]);
    if (!after.moves({ verbose: true }).some((m) => m.san.endsWith("#"))) {
      const rest = gain >= 1 ? ` After that you come out about ${gain} point${gain === 1 ? "" : "s"} of material ahead.`
        : " Only after that do you carry on with your own plans.";
      return done("Defence first", `Your opponent threatened **${threat.san}**. The idea is to stop that first, and **${mine[0].san}** does.` + rest);
    }
  }
  const promoted = mine.find((m) => m.promotion);
  if (promoted) {
    return done("Promote the pawn", `The idea is to promote: the pawn reaches ${promoted.to} and becomes a ${NAME[promoted.promotion]}.`);
  }
  if (gain >= 1) {
    const { won, lost } = spoils(made.filter((m) => m.captured).map((m) => ({ color: m.color, type: m.captured })), me), points = `${gain} point${gain === 1 ? "" : "s"}`;
    const trade = won ? `you take ${won}${lost ? " for " + lost : owed ? "" : " for nothing"}` : "the material count shifts your way";
    return done(trick ? "Win material with a tactic" : "Win material",
      `The idea is to win material: ${trade}${!owed ? `, about ${points} net` : `, and ${last.captured && last.to === owed.square
        ? "after your opponent takes back" : `even if your opponent then takes ${withArticle(owed.type)}`} you are still about ${points} up`}.`);
  }
  const gains = quietGains(puzzle, start, end, mine, me);
  if (trick) return done("A tactical shot", `Nothing is won at once, but it keeps your opponent busy${puzzle.wp_before >= 60 && tail ? " and you keep the better game" : ""}.`);
  if (gains.length) {
    const text = gains.join("; ");
    return done("A better position", `Nothing is won by force here. The idea is a better position: ${text}.`);
  }
  return done("A better position", tail ? `Nothing is won by force here. It is simply the move that keeps your winning chances at ${Math.round(puzzle.wp_before)}%.`
    : "Nothing is won by force here. It is a quiet move that keeps everything together.");
}

// Who covers each square: { e4: [white attackers, black attackers] }, the squares of each.
export function coverage(fen) {
  const game = new Chess(fen), out = {};
  for (const f of "abcdefgh") for (let r = 1; r <= 8; r++) {
    const sq = f + r;
    out[sq] = [game.attackers(sq, "w"), game.attackers(sq, "b")];
  }
  return out;
}
