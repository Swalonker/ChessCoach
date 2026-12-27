// Three more parts of the game, told from whole games instead of moves (Sebastian, 2026-12-25: "sometimes I do lose
// a game that I'm already winning. And it's actually a big fear of mine"): how many of the games you were winning you
// won, how many of the games you were losing you saved, and how often you had time to think. Each stands beside
// what players of your rating manage at the same speed (skillsgamesusual.js, counted on Lichess).

import { gameMoves } from "./position.js?v=2026123131m";
import { categoryOf } from "./weakspots.js?v=2026123131m";
import { clockRun, gameFacts, lowClock, stateOf } from "./habits.js?v=2026123131m";
import { USUAL } from "./habitsusual.js?v=2026123131m";
import { planOf } from "./planskinds.js?v=2026123131m";
import { onLichess, siteOf, speedOf, tag } from "./sites.js?v=2026123131m";
import { GAMES_USUAL } from "./skillsgamesusual.js?v=2026123131m";

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const PIECE = 3;             // points of material: a knight or bishop

/** White's lead in points of material. */
export function leadOf(fen) {
  let lead = 0;
  for (const c of fen.slice(0, fen.indexOf(" "))) { const worth = VALUE[c.toLowerCase()]; if (worth) lead += c < "a" ? worth : -worth; }
  return lead;
}

/**
 * Were you a piece ahead or behind in a game: { ahead, behind }. It has to last from one of your moves to the
 * next, so that a trade that is half done does not count.
 */
export function stoodIn(moves, me) {
  const out = { ahead: false, behind: false };
  let before = 0;
  for (const m of moves) {
    if (m.color !== me) continue;
    const lead = (me === "w" ? 1 : -1) * leadOf(m.before);
    if (Math.min(lead, before) >= PIECE) out.ahead = true;
    if (Math.max(lead, before) <= -PIECE) out.behind = true;
    before = lead;
  }
  return out;
}

/** The three parts, the one that matters most to Sebastian first. */
export const GAME_PARTS = [["winning", "Winning won games"], ["saving", "Saving bad games"], ["time", "Time to think"]].map(([key, name]) => ({ key, name }));

const NEWEST = 200;          // games: only one in three has a piece more or less in it
const LEAST = 8;             // games like that before there is a number
const SURE = 1.3;            // how many times what luck does before a part turns red (nine in ten)
const BELOW = 5;             // and the least it has to be under the usual, in points of 100

const at = (g) => String(g.when || g.date || "");
export const gamesNow = (games) => games.filter((g) => g.pgn).sort((a, b) => (at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : 0)).slice(0, NEWEST);

const read = new WeakMap();
function factsOf(game) {
  if (!read.has(game)) {
    const me = game.colour === "Black" ? "b" : "w", facts = gameFacts(game), site = siteOf(game.pgn);
    const elo = onLichess(Number(tag(game.pgn, me === "w" ? "WhiteElo" : "BlackElo")) || 0, site), speed = speedOf(tag(game.pgn, "TimeControl"), "lichess");
    const row = elo ? `${["bullet", "blitz"].includes(speed) ? speed : "rapid"}.${Math.max(8, Math.min(22, Math.floor(elo / 200) * 2))}` : "";
    read.set(game, { ...stoodIn(gameMoves(game), me), run: clockRun(facts), out: facts.ranOut, row });
  }
  return read.get(game);
}
const mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;

/**
 * The three parts: [{ key, name, value (0 to 100, or null: too few games), usual (the same for players of your rating, or
 * null), of, hit, weak, games }]. `of` and `hit` are games ("you won `hit` of the `of` games"); `games` the ones to look
 * at: those that got away, those you saved, those you lost on time, the newest first.
 */
export function gameParts(games) {
  const list = gamesNow(games).map((game) => ({ game, f: factsOf(game) }));
  const part = (those, good, usual, look) => {
    const known = those.map((x) => GAMES_USUAL[x.f.row]).filter(Boolean), hit = those.filter(good).length, value = those.length >= LEAST ? (100 * hit) / those.length : null;
    const beside = value !== null && known.length >= those.length * 0.6 ? mean(known.map(usual)) : null;
    const luck = beside === null ? 0 : Math.sqrt((beside * (100 - beside)) / those.length);
    return { value, usual: beside, of: those.length, hit, weak: beside !== null && beside - value >= Math.max(BELOW, SURE * luck), games: those.filter(look).map((x) => x.game) };
  };
  const won = (x) => x.game.result === "Win", lost = (x) => x.game.result === "Loss";
  const winning = part(list.filter((x) => x.f.ahead), won, (row) => row.won, (x) => !won(x));
  const saving = part(list.filter((x) => x.f.behind), (x) => !lost(x), (row) => row.saved, (x) => !lost(x));
  // Time: of the moves after the opening, how many you had more than a last bit of clock for. Bullet stays out, everyone runs short there.
  const timed = list.filter((x) => x.f.run && !x.f.row.startsWith("bullet")), moves = timed.reduce((sum, x) => sum + x.f.run.moves, 0), low = timed.reduce((sum, x) => sum + x.f.run.low, 0);
  const rated = timed.filter((x) => USUAL.rates[x.f.row]), theirs = rated.reduce((sum, x) => sum + x.f.run.moves, 0);
  const value = timed.length >= LEAST && moves ? 100 - (100 * low) / moves : null;
  const usual = value !== null && theirs >= moves * 0.6 ? 100 - rated.reduce((sum, x) => sum + USUAL.rates[x.f.row].short * x.f.run.moves, 0) / theirs : null;
  const time = { value, usual, of: timed.length, hit: timed.filter((x) => x.f.out).length, weak: usual !== null && timed.length >= 20 && usual - value >= BELOW, games: timed.filter((x) => x.f.out).map((x) => x.game) };
  const by = { winning, saving, time }, round = (x) => (x === null ? null : Math.round(x));
  return GAME_PARTS.map(({ key, name }) => ({ key, name, ...by[key], value: round(by[key].value), usual: round(by[key].usual) }));
}

/** What a part says in a sentence. */
export function gameWords(p) {
  if (p.value === null) return p.key === "time" ? "Not enough games with a clock yet" : "Not enough games yet";
  const like = p.usual === null ? "" : p.key === "time" ? ` Players of your rating: ${p.usual}%.` : ` Players of your rating: ${p.usual} of 100.`;
  if (p.key === "winning") return `You were a piece ahead in ${p.of} games and won ${p.hit}.${like}`;
  if (p.key === "saving") return `You were a piece behind in ${p.of} games and still won or drew ${p.hit}.${like}`;
  return `You had enough time for ${p.value}% of your moves, and ran out of it in ${p.hit} of ${p.of} games.${like}`;
}

/** What a part comes to, short: "7 of 14", or for the clock the share of your moves. */
export const gameScore = (p) => (p.value === null ? "–" : p.key === "time" ? `${p.value}%` : `${p.hit} of ${p.of}`);

/** The three parts side by side, for the Profile page. The line in a bar is where players of your rating are. */
export function gamesHtml(games) {
  const beside = (p) => (p.value === null ? gameWords(p) : p.key === "time" ? `of your moves · ${p.hit} of ${p.of} games lost on time` : p.usual === null ? "" : `Players of your rating: ${Math.round((p.usual * p.of) / 100)} of ${p.of}`);
  return `<h3>Your games</h3><div class="me-games">${gameParts(games).map((p) => `<button class="me-game" data-part="${p.key}">
      <span class="line"><b>${p.name}</b><strong${p.weak ? ` class="weak"` : ""}>${gameScore(p)}</strong></span>
      <span class="skill-bar${p.weak ? " weak" : ""}" aria-hidden="true"><i style="width:${p.value || 0}%"></i>${p.usual === null ? "" : `<u style="left:${p.usual}%"></u>`}</span>
      <small>${beside(p)}</small></button>`).join("")}</div>`;
}

const MISSED = new Set(["fork", "pin", "tactic", "free", "takeback"]);
/** Which piece of a part a mistake belongs to, or null when it is not one of that part. */
export function gamePieceOf(part, m, game) {
  if (part === "time") {
    const facts = gameFacts(game), n = facts.plies.indexOf(facts.where.get(m.fen) ?? -1), had = facts.had[n], spent = facts.spent[n];
    if (n < 6 || had == null || !facts.clock) return null;
    if (had <= lowClock(facts.clock)) return "short";
    if (spent == null || facts.pace == null) return null;
    return spent <= Math.max(1, facts.pace * 0.4) ? "rush" : spent >= Math.max(10, facts.pace * 3) ? "long" : null;
  }
  const state = stateOf(m.wp_before);
  if (part === "winning" ? state !== "winning" : state !== "behind" && state !== "losing") return null;
  const kind = categoryOf(m, game.colour === "White" ? "w" : "b");
  if (kind === "missedMate") return part === "winning" ? "mate" : "chance";
  if (kind === "allowedMate") return "king";
  if (m.phase === "Endgame") return "ending";
  if (kind === "hanging") return "guard";
  if (MISSED.has(kind)) return part === "winning" ? "more" : "chance";
  return part === "winning" && planOf(m).id === "trade" ? "trade" : "calm";
}

/** Where a game was worth looking at: { fen, ply, uci: the move you played there when it was your costliest mistake while you were winning, else "" }. */
export function momentIn(part, game) {
  const moves = gameMoves(game), me = game.colour === "Black" ? "b" : "w", own = moves.map((m, ply) => ({ m, ply })).filter((x) => x.m.color === me);
  if (part === "winning") {
    const m = game.mistakes.filter((x) => !x.lichess && x.wp_before >= 65).sort((a, b) => b.drop - a.drop)[0], ply = m ? moves.findIndex((x) => x.before === m.fen) : -1;
    if (ply >= 0) return { uci: moves[ply].uci, fen: m.fen, ply };
  }
  if (!own.length) return null;
  const lead = (x) => (me === "w" ? 1 : -1) * leadOf(x.m.before);
  const x = part === "time" ? own[own.length - 1] : own.slice(1).reduce((best, y) => ((part === "winning" ? lead(y) > lead(best) : lead(y) < lead(best)) ? y : best), own[Math.min(1, own.length - 1)]);
  return { uci: "", fen: x.m.before, ply: x.ply };
}
