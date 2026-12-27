// Play the coach: games against e4c5, a coaching engine (github.com/Swalonker/e4c5-engine)
// that runs here as WebAssembly in a worker. It plays at your level, sets you the
// kinds of problems you tend to miss, announces "puzzle moments" when a position
// holds the idea of a puzzle you practised, and reviews the game afterwards.
//
// This module is the plumbing: the worker, what is remembered between games
// (localStorage chess-coach.coach), and the player profile the engine reads.

import { Position } from "./position.js?v=2026123131m";
import { counted } from "./facts.js?v=2026123131m";

const KEY = "chess-coach.coach";
const V = "2026123131m";
const MAX_PUZZLES = 150;

let worker = null;
let seq = 0;
const pending = new Map();

function startWorker() {
  worker = new Worker(new URL(`./engine/worker.js?v=${V}`, import.meta.url), { type: "module" });
  worker.onmessage = (e) => {
    const job = pending.get(e.data.id);
    if (!job) return;
    pending.delete(e.data.id);
    if (e.data.error) job.reject(new Error(e.data.error));
    else job.resolve(e.data.result);
  };
  worker.onerror = (e) => {
    if (globalThis.e4c5Fault) globalThis.e4c5Fault("coach-engine");
    for (const job of pending.values()) job.reject(new Error(e.message || "The coach engine failed to load."));
    pending.clear();
    worker = null;
  };
}

/** Sends one request to the engine (see src/api.rs in e4c5-engine). */
export function ask(request) {
  if (!worker) startWorker();
  const id = ++seq;
  const answer = new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, request });
  });
  if (request.cmd !== "insight") return answer;
  return answer.then((insight) => {
    const board = new Position(request.fen);
    for (const uci of request.moves || []) board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return counted(insight, board);
  });
}

/** What the coach remembers: rating, weak themes, past games. */
export function loadCoach() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { return {}; }
}

export function saveCoach(saved) {
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (err) { /* a convenience only */ }
}

/** A first guess at your strength from the ratings in your imported games. */
export function guessRating(games, player) {
  const seen = [];
  for (const g of games) {
    const pgn = g.pgn || "";
    const side = g.colour === "Black" ? "BlackElo" : "WhiteElo";
    const m = new RegExp(`\\[${side} "(\\d+)"\\]`).exec(pgn);
    if (m) seen.push(Number(m[1]));
  }
  if (!seen.length) return 1200;
  seen.sort((a, b) => a - b);
  return seen[Math.floor(seen.length / 2)];
}

/** The profile the engine reads: your rating, weaknesses and practised puzzles. */
export function buildProfile(games, mistakes, player) {
  const saved = loadCoach();
  const puzzles = mistakes
    .filter((m) => m.best_pv && m.best_pv.length)
    .slice(-MAX_PUZZLES)
    .map((m) => ({ id: m.id, fen: m.fen, moves: m.best_pv.slice(0, 3), themes: [] }));
  return {
    name: player || "you",
    rating: saved.rating || guessRating(games, player),
    weaknesses: saved.weaknesses || {},
    puzzles,
    games: saved.games || [],
    remembered: saved.remembered || [],
  };
}

/** Keeps what the engine learned about you (it returns the updated profile). */
export function rememberProfile(profile) {
  const saved = loadCoach();
  saveCoach({
    ...saved,
    rating: Math.round(profile.rating),
    weaknesses: profile.weaknesses,
    games: (profile.games || []).slice(-50),
    remembered: profile.remembered || [],
  });
}

/** Motif keys from the engine, in words. */
export const MOTIF = {
  mate: "checkmate",
  back_rank_mate: "back-rank mate",
  fork: "fork",
  pin: "pin",
  skewer: "skewer",
  discovered_attack: "discovered attack",
  hanging_piece: "hanging piece",
  promotion: "pawn promotion",
  trapped_piece: "trapped piece",
  wins_material: "winning material",
};
