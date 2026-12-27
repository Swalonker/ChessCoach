// What someone puts on the Analysis board (board.js) by pasting it: the moves of a game (PGN), a position (FEN), or a
// link from Lichess or Chess.com with one of them behind it.

import { nameFrom, listAnyGames } from "./core.js?v=2026123131m";
import { Position, replay } from "./position.js?v=2026123131m";

export const START = new Position().fen();
const FEN = /(?:^|[^A-Za-z0-9])((?:[1-8pnbrqk]{1,8}\/){7}[1-8pnbrqk]{1,8})(?![A-Za-z0-9/])(?:[ _+]+([wb])(?![A-Za-z0-9])(?:[ _+]+([KQkq]{1,4}|-)(?:[ _+]+([a-h][36]|-)(?:[ _+]+(\d{1,3})(?:[ _+]+(\d{1,3}))?)?)?)?)?/i;

/**
 * The position in a text: a FEN by itself, in a link (lichess.org/analysis/…, chess.com/analysis?fen=…) or between other
 * words. It comes back complete: White to move if nothing is said, castling only where king and rook still stand at home.
 * "" if there is none, or one that no game can reach, which the engine would not survive.
 */
export function fenFrom(text) {
  let plain = String(text || "");
  try { plain = decodeURIComponent(plain); } catch (err) { /* a "%" that is only a per cent */ }
  const found = FEN.exec(plain);
  if (!found) return "";
  const [, places, turn, castling, ep, half, full] = found, rows = places.split("/");
  const count = (piece) => places.split(piece).length - 1, men = (kind) => (places.match(kind) || []).length;
  if (rows.some((row) => [...row].reduce((sum, c) => sum + (Number(c) || 1), 0) !== 8) || /p/i.test(rows[0] + rows[7])) return "";
  if (count("K") !== 1 || count("k") !== 1 || count("P") > 8 || count("p") > 8 || men(/[A-Z]/g) > 16 || men(/[a-z]/g) > 16) return "";
  const board = new Position(`${places} w - - 0 1`);
  const has = (square, piece) => { const p = board.get(square); return Boolean(p) && (p.color === "w" ? p.type.toUpperCase() : p.type) === piece; };
  // The king of the side that has just moved cannot stand in check.
  const possible = (side) => !new Position(`${places} ${side === "w" ? "b" : "w"} - - 0 1`).inCheck();
  const side = turn ? turn.toLowerCase() : possible("w") ? "w" : "b";
  if (!possible(side)) return "";
  const home = [["K", "e1", "h1"], ["Q", "e1", "a1"], ["k", "e8", "h8"], ["q", "e8", "a8"]];
  const rights = home.filter(([right, king, rook]) => (!castling || castling.includes(right))
    && has(king, right < "a" ? "K" : "k") && has(rook, right < "a" ? "R" : "r")).map(([right]) => right).join("");
  // En passant: a pawn has just gone two squares, past that one.
  const [file, rank] = (ep || "").toLowerCase(), white = side === "w";
  const passed = rank === (white ? "6" : "3") && has(file + (white ? "5" : "4"), white ? "p" : "P")
    && !board.get(file + rank) && !board.get(file + (white ? "7" : "2"));
  return new Position(`${places} ${side} ${rights || "-"} ${passed ? file + rank : "-"} ${Math.min(Number(half) || 0, 99)} ${Math.max(Number(full) || 1, 1)}`).fen();
}

const NOTHING = "There is no game and no position in that. PGN, FEN and links from Lichess or Chess.com work.";
const IMPOSSIBLE = "That position cannot happen in a game of chess.";

// The moves of a game, or what is the matter with them.
function movesOf(pgn) {
  try { return { moves: replay(pgn).moves.map((m) => m.uci) }; } catch (err) {
    const bad = /Invalid move[^:]*: *([a-z]?[a-h1-8]?x?[a-h][1-8]\S*|[O0]-\S+)/i.exec(err.message || "");
    return { wrong: bad ? `${bad[1]} cannot be played in that game.` : "The moves of that game cannot be read." };
  }
}

// What a link leads to that has to be fetched: a game (core.nameFrom), or by its `path` in Lichess's API a chapter of a study,
// to be played through, or the game of a puzzle up to the position to solve.
function linkIn(plain) {
  const [, study] = /lichess\.org\/study\/(\w{8}(?:\/\w{8})?)(?!\w)/i.exec(plain) || [], [, puzzle] = /lichess\.org\/training\/(?:[\w-]+\/)?(\w{5})(?!\w)/i.exec(plain) || [];
  if (study) return { site: "lichess", path: `study/${study}.pgn?orientation=true`, at: 0 };
  if (puzzle) return { site: "lichess", path: `puzzle/${puzzle}` };
  const link = nameFrom(plain), ply = /#(\d{1,3})(?!\w)/.exec(plain);
  return link.game ? { ...link, ...(ply && { at: Number(ply[1]) }) } : null;
}

/**
 * Reads a pasted text. { link }: something that has to be fetched first. { wrong }: what is the matter with it. Otherwise
 * what goes on the board: { start, moves (uci), at, title, white, black, side, finished, games }. A game stands at its
 * beginning, to be played through; an opening line at its end, where the thinking starts.
 */
export function read(text) {
  const plain = String(text || ""), tagged = /^\s*\[\w+\s+"/m.test(plain);
  const link = !tagged && linkIn(plain);                  // the tags of a game name its own link as well
  if (link) return { link };
  const first = tagged ? 0 : Math.max(0, plain.search(/(^|\s)1 ?\. ?[a-z]/i));      // "What about 1. e4 e5"
  const games = listAnyGames(plain.slice(first));
  if (games.length) {
    const { headers, pgn } = games[0], start = headers.FEN ? fenFrom(headers.FEN) : START;
    if (!/^(standard|chess|from position)$/i.test(headers.Variant || "standard")) return { wrong: `Only standard chess works here, not ${headers.Variant}.` };
    if (!start) return { wrong: IMPOSSIBLE };
    const { moves, wrong } = movesOf(pgn), { White: white, Black: black } = headers;
    if (wrong) return { wrong };
    if (moves.length || headers.FEN) {
      const finished = /^(1-0|0-1|1\/2-1\/2)$/.test(headers.Result), named = white !== "?" && black !== "?" && white !== "White";
      return { start, moves, at: finished || headers.FEN ? 0 : moves.length, title: named ? `${white} – ${black}` : headers.ChapterName || "", white, black,
        side: /^black$/i.test(headers.Orientation || "") ? "Black" : /^white$/i.test(headers.Orientation || "") ? "White" : null, finished, games: games.length };
    }
  }
  const start = fenFrom(plain);
  if (start) return { start, moves: [], at: 0, title: "", finished: false, games: 0 };
  if (FEN.test(plain)) return { wrong: IMPOSSIBLE };
  return { wrong: (/^\s*1 ?\./.test(plain.slice(first)) && movesOf(plain.slice(first)).wrong) || NOTHING };
}
