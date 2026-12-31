// A small, fast chess board for looking through games that were already played.
//
// chess.js checks and records far more than these pages need: going through a hundred
// games with it makes a phone stand still for seconds. This board knows the same rules and
// writes the same moves and positions, about twenty times faster. Where something is not
// plain (a position it cannot read, a move that is written in an unusual way), replay()
// hands the game to chess.js.
//
//   new Position(fen)    fen(), turn(), moveNumber(), get(), pieces(), board(), attackers(), can(), inCheck(), isCheckmate(), moves(), move()
//   headersOf(pgn)       the tags of a game: {White, Black, Date, Result, ...}
//   replay(pgn)          the tags, and every move of the game with the positions around it
//   gameMoves(game)      the moves of a game of the archive, read once per visit

import { Chess } from "./chess.js?v=20261233l";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const FILES = "abcdefgh", TYPE = " pnbrqk", LETTERS = " PNBRQK  pnbrqk";      // LETTERS[piece], as in a FEN
const PIECE = new Uint8Array(128);                                              // and back: PIECE[character code]
for (let p = 1; p < LETTERS.length; p++) if (LETTERS[p] !== " ") PIECE[LETTERS.charCodeAt(p)] = p;
const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const BLACK = 8;                          // a black piece is its type plus 8; white is 0

// Squares are numbered as in chess.js: a8 = 0, h8 = 7, a7 = 16, h1 = 119. A number with one
// of the bits 0x88 is off the board.
const nameOf = (i) => FILES[i & 7] + (8 - (i >> 4));
const indexOf = (square) => (56 - square.charCodeAt(1)) * 16 + square.charCodeAt(0) - 97;
const JUMPS = [-33, -31, -18, -14, 14, 18, 31, 33];
const RAYS = [-17, -15, 15, 17, -16, -1, 1, 16];           // four diagonals, then four straight lines
const WAYS = { 2: [-18, -33, -31, -14, 18, 33, 31, 14], 3: [-17, -15, 17, 15], 4: [-16, 1, 16, -1], 5: [-17, -16, -15, 1, 17, 16, 15, -1], 6: [-17, -16, -15, 1, 17, 16, 15, -1] };

// Which right to castle ends when something leaves or lands on a square: K 1, Q 2, k 4, q 8.
const RIGHTS = new Uint8Array(128).fill(15);
for (const [square, lost] of [["e1", 3], ["h1", 1], ["a1", 2], ["e8", 12], ["h8", 4], ["a8", 8]]) RIGHTS[indexOf(square)] = 15 ^ lost;

export class Position {
  constructor(fen = START) {
    const [places, turn, castling, ep, half, full] = fen.split(" ");
    const b = this.b = new Uint8Array(128);
    this.kings = [-1, -1];
    let i = 0;
    for (let at = 0; at < places.length; at++) {
      const code = places.charCodeAt(at), empty = code - 48;            // "/" is -1, "1" to "8" are themselves
      if (empty < 9) { i += empty < 0 ? 8 : empty; continue; }
      const p = PIECE[code];
      if (!p || i & 0x88) throw new Error("This position cannot be read: " + fen);
      if ((p & 7) === KING) this.kings[p >> 3] = i;
      b[i++] = p;
    }
    if (i !== 120 || this.kings[0] < 0 || this.kings[1] < 0 || !castling) throw new Error("This position cannot be read: " + fen);
    this.side = turn === "b" ? BLACK : 0;
    this.rights = (castling.includes("K") ? 1 : 0) | (castling.includes("Q") ? 2 : 0) | (castling.includes("k") ? 4 : 0) | (castling.includes("q") ? 8 : 0);
    this.ep = ep && ep !== "-" ? indexOf(ep) : -1;
    this.half = Number(half) || 0;
    this.full = Number(full) || 1;
    this.text = "";                       // fen() as it was last written, until the next move
  }

  turn() { return this.side ? "b" : "w"; }
  moveNumber() { return this.full; }

  get(square) {
    const p = this.b[indexOf(square)];
    return p ? { type: TYPE[p & 7], color: p & BLACK ? "b" : "w" } : undefined;
  }

  /** All pieces of one colour, from a8 to h1: {square, type, color}. */
  pieces(color) {
    const side = color === "b" ? BLACK : 0, list = [];
    for (let i = 0; i < 120; i++) {
      if (i & 0x88) { i += 7; continue; }
      const p = this.b[i];
      if (p && (p & BLACK) === side) list.push({ square: nameOf(i), type: TYPE[p & 7], color });
    }
    return list;
  }

  /** Eight rows from the eighth rank down: {square, type, color} or null. */
  board() {
    const rows = [];
    for (let r = 0; r < 128; r += 16) {
      const row = [];
      for (let i = r; i < r + 8; i++) {
        const p = this.b[i];
        row.push(p ? { square: nameOf(i), type: TYPE[p & 7], color: p & BLACK ? "b" : "w" } : null);
      }
      rows.push(row);
    }
    return rows;
  }

  fen() {
    if (this.text) return this.text;
    const b = this.b;
    let out = "";
    for (let r = 0; r < 128; r += 16) {
      let empty = 0;
      if (r) out += "/";
      for (let i = r; i < r + 8; i++) {
        const p = b[i];
        if (!p) { empty++; continue; }
        if (empty) { out += empty; empty = 0; }
        out += LETTERS[p];
      }
      if (empty) out += empty;
    }
    const c = this.rights;
    const castling = (c & 1 ? "K" : "") + (c & 2 ? "Q" : "") + (c & 4 ? "k" : "") + (c & 8 ? "q" : "") || "-";
    return (this.text = `${out} ${this.turn()} ${castling} ${this.canTakeEp() ? nameOf(this.ep) : "-"} ${this.half} ${this.full}`);
  }

  // The en passant square is only written down when a pawn can really take there.
  canTakeEp() {
    if (this.ep < 0) return false;
    const beside = this.ep + (this.side ? -16 : 16);
    return [beside + 1, beside - 1].some((i) => !(i & 0x88) && this.b[i] === PAWN + this.side && this.safe(i, this.ep));
  }

  /** Is square `i` attacked by `side` (0 or 8)? With `list`, all attackers are put into it. */
  hit(i, side, list = null) {
    const b = this.b, up = side ? -16 : 16;
    for (let d = up - 1; d <= up + 1; d += 2) {
      if (!((i + d) & 0x88) && b[i + d] === PAWN + side) { if (!list) return true; list.push(i + d); }
    }
    for (const d of JUMPS) {
      if (!((i + d) & 0x88) && b[i + d] === KNIGHT + side) { if (!list) return true; list.push(i + d); }
    }
    for (let k = 0; k < 8; k++) {
      const d = RAYS[k], slider = k < 4 ? BISHOP : ROOK;
      for (let j = i + d, first = true; !(j & 0x88); j += d, first = false) {
        const p = b[j];
        if (!p) continue;
        if ((p & BLACK) === side) {
          const type = p & 7;
          if (type === QUEEN || type === slider || (first && type === KING)) { if (!list) return true; list.push(j); }
        }
        break;
      }
    }
    return list ? list.length > 0 : false;
  }

  /** The squares from which `color` attacks `square`. */
  attackers(square, color = this.turn()) {
    const list = [];
    this.hit(indexOf(square), color === "b" ? BLACK : 0, list);
    return list.sort((a, b) => a - b).map(nameOf);
  }

  /** Can the side to move play from one square to the other? (A pawn that promotes as well.) */
  can(from, to) { return this.reaches(indexOf(from), indexOf(to)) && this.safe(indexOf(from), indexOf(to)); }

  inCheck() { return this.hit(this.kings[this.side >> 3], this.side ^ BLACK); }

  isCheckmate() { return this.inCheck() && !this.hasMove(); }

  // Can the piece on `from` go to `to`, leaving its own king out of the question?
  reaches(from, to) {
    const b = this.b, p = b[from], d = to - from, target = b[to];
    if (!p || (p & BLACK) !== this.side || from === to || to & 0x88 || (target && (target & BLACK) === this.side)) return false;
    switch (p & 7) {
      case PAWN: {
        const up = this.side ? 16 : -16;
        if (d === up) return !target;
        if (d === 2 * up) return !target && !b[from + up] && from >> 4 === (this.side ? 1 : 6);
        return (d === up - 1 || d === up + 1) && (target > 0 || to === this.ep);
      }
      case KNIGHT: return JUMPS.includes(d);
      case KING: return RAYS.includes(d) || this.castles(from, to);
      default: {
        const file = (to & 7) - (from & 7), rank = (to >> 4) - (from >> 4), straight = !file || !rank;
        if (!straight && file !== rank && file !== -rank) return false;
        if ((p & 7) === (straight ? BISHOP : ROOK)) return false;
        const step = Math.sign(rank) * 16 + Math.sign(file);
        for (let i = from + step; i !== to; i += step) if (b[i]) return false;
        return true;
      }
    }
  }

  castles(from, to) {
    const home = this.side ? 4 : 116, short = to === home + 2;
    if (from !== home || (!short && to !== home - 2) || !(this.rights & ((short ? 1 : 2) << (this.side ? 2 : 0)))) return false;
    const b = this.b, step = short ? 1 : -1, them = this.side ^ BLACK;
    return !b[home + step] && !b[to] && (short || !b[home - 3])
      && !this.hit(home, them) && !this.hit(home + step, them) && !this.hit(to, them);
  }

  // Is your own king safe after this move?
  safe(from, to) {
    const b = this.b, p = b[from], taken = b[to], us = this.side;
    const passed = (p & 7) === PAWN && to === this.ep && !taken ? to + (us ? -16 : 16) : -1, pawn = passed < 0 ? 0 : b[passed];
    b[to] = p; b[from] = 0;
    if (passed >= 0) b[passed] = 0;
    const ok = !this.hit((p & 7) === KING ? to : this.kings[us >> 3], us ^ BLACK);
    b[from] = p; b[to] = taken;
    if (passed >= 0) b[passed] = pawn;
    return ok;
  }

  hasMove() { return this.moves(true).length > 0; }

  /** Every move that can be played, as "e2e4" or "e7e8q", in the order of chess.js. With `any`, one is enough. */
  moves(any = false) {
    const b = this.b, us = this.side, up = us ? 16 : -16, list = [];
    const add = (from, to) => {
      if (!this.safe(from, to)) return;
      const uci = nameOf(from) + nameOf(to);
      if ((b[from] & 7) === PAWN && (to >> 4) % 7 === 0) for (const piece of "nbrq") list.push(uci + piece);
      else list.push(uci);
    };
    for (let from = 0; from < 120 && !(any && list.length); from++) {
      if (from & 0x88) { from += 7; continue; }
      const p = b[from], type = p & 7;
      if (!p || (p & BLACK) !== us) continue;
      if (type === PAWN) {
        if (!((from + up) & 0x88) && !b[from + up]) {
          add(from, from + up);
          if (from >> 4 === (us ? 1 : 6) && !b[from + 2 * up]) add(from, from + 2 * up);
        }
        for (const to of [from + up + (us ? 1 : -1), from + up + (us ? -1 : 1)]) {
          if (!(to & 0x88) && (b[to] ? (b[to] & BLACK) !== us : to === this.ep)) add(from, to);
        }
        continue;
      }
      for (const d of WAYS[type]) {
        for (let to = from + d; !(to & 0x88); to += d) {
          if (!b[to] || (b[to] & BLACK) !== us) add(from, to);
          if (b[to] || type === KNIGHT || type === KING) break;
        }
      }
    }
    const king = this.kings[us >> 3];
    for (const to of [king + 2, king - 2]) if (this.castles(king, to)) add(king, to);
    return list;
  }

  // The move in question as [from, to, promotion]; it throws when there is no such move.
  find(move) {
    if (typeof move !== "string") {
      const from = indexOf(move.from), to = indexOf(move.to);
      const last = (this.b[from] & 7) === PAWN && (to >> 4) % 7 === 0;
      if (this.reaches(from, to) && this.safe(from, to) && (!last || (move.promotion && "nbrq".includes(move.promotion)))) return [from, to, last ? move.promotion : ""];
      throw new Error("Invalid move: " + JSON.stringify(move));
    }
    const san = move.replace(/[+#]?[?!]*$/, "");
    if (/^[O0]-[O0](-[O0])?$/.test(san)) {
      const from = this.kings[this.side >> 3], to = from + (san.length > 3 ? -2 : 2);
      if (this.castles(from, to)) return [from, to, ""];
      throw new Error("Invalid move: " + move);
    }
    const m = /^([NBRQK])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([NBRQ]))?$/.exec(san);
    if (m) {
      const to = indexOf(m[4]), piece = (m[1] ? TYPE.indexOf(m[1].toLowerCase()) : PAWN) + this.side, last = piece === PAWN + this.side && (to >> 4) % 7 === 0;
      if (Boolean(m[5]) === last) {
        const found = [];
        for (let from = 0; from < 120; from++) {
          if (from & 0x88) { from += 7; continue; }
          if (this.b[from] !== piece || (m[2] && FILES[from & 7] !== m[2]) || (m[3] && 8 - (from >> 4) !== Number(m[3]))) continue;
          if ((piece & 7) === PAWN && !m[2] && (from & 7) !== (to & 7)) continue;       // a pawn that takes names its file
          if (this.reaches(from, to) && this.safe(from, to) && !((piece & 7) === KING && Math.abs(from - to) === 2)) found.push(from);
        }
        if (found.length === 1) return [found[0], to, last ? m[5].toLowerCase() : ""];
      }
    }
    throw new Error("Invalid move: " + move);
  }

  // The move as it is written down, before it is played; the + or # comes afterwards.
  write(from, to, promotion) {
    const b = this.b, type = b[from] & 7, takes = b[to] > 0 || (type === PAWN && to === this.ep && (from & 7) !== (to & 7));
    if (type === PAWN) return (takes ? FILES[from & 7] + "x" : "") + nameOf(to) + (promotion ? "=" + promotion.toUpperCase() : "");
    if (type === KING && Math.abs(from - to) === 2) return to > from ? "O-O" : "O-O-O";
    let others = 0, file = 0, rank = 0;
    if (type !== KING) {
      for (let i = 0; i < 120; i++) {
        if (i & 0x88) { i += 7; continue; }
        if (b[i] !== b[from] || i === from || !this.reaches(i, to) || !this.safe(i, to)) continue;
        others++;
        if ((i & 7) === (from & 7)) file++;
        if (i >> 4 === from >> 4) rank++;
      }
    }
    const which = !others ? "" : file && rank ? nameOf(from) : file ? nameOf(from)[1] : nameOf(from)[0];
    return LETTERS[type] + which + (takes ? "x" : "") + nameOf(to);
  }

  /** Play a move: SAN, or {from, to, promotion}. Returns what chess.js returns about it. */
  move(move) {
    const [from, to, promotion] = this.find(move);
    const b = this.b, us = this.side, p = b[from], type = p & 7;
    const made = { color: us ? "b" : "w", piece: TYPE[type], from: nameOf(from), to: nameOf(to), san: this.write(from, to, promotion), before: this.fen() };
    let taken = b[to];
    if (type === PAWN && to === this.ep && !taken && (from & 7) !== (to & 7)) {
      taken = PAWN;
      b[to + (us ? -16 : 16)] = 0;
    }
    if (taken) made.captured = TYPE[taken & 7];
    if (promotion) made.promotion = promotion;
    b[to] = promotion ? TYPE.indexOf(promotion) + us : p;
    b[from] = 0;
    if (type === KING) {
      this.kings[us >> 3] = to;
      if (to - from === 2) { b[to - 1] = b[to + 1]; b[to + 1] = 0; }
      if (from - to === 2) { b[to + 1] = b[to - 2]; b[to - 2] = 0; }
    }
    this.rights &= RIGHTS[from] & RIGHTS[to];
    this.ep = -1;
    if (type === PAWN && Math.abs(from - to) === 32) {
      const them = PAWN + (us ^ BLACK);
      if ((!((to - 1) & 0x88) && b[to - 1] === them) || (!((to + 1) & 0x88) && b[to + 1] === them)) this.ep = (from + to) / 2;
    }
    this.half = type === PAWN || taken ? 0 : this.half + 1;
    if (us) this.full++;
    this.side = us ^ BLACK;
    this.text = "";
    if (this.inCheck()) made.san += this.hasMove() ? "+" : "#";
    made.after = this.fen();
    return made;
  }
}

// ------------------------------------------------------------------ PGN
const TAG = /^\s*\[(\w+)\s+"([^"]*)"\s*\]/gm;
// The tags chess.js gives every game, with what it puts where one is missing.
const TAGS = { Event: "?", Site: "?", Date: "????.??.??", Round: "?", White: "?", Black: "?", Result: "*" };
const CLOCK = /\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/;
// What stands behind the tags: a comment, a remark up to the end of the line, a bracket, a mark ($1), a word.
const WORDS = /\{([^}]*)\}|;[^\n]*|[()]|\$\d+|[^\s{}();$]+/g;

const seconds = (note) => {
  const clock = CLOCK.exec(note || "");
  return clock && Math.floor(Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3]));
};

/** The tags of a game. */
export function headersOf(pgn) {
  const headers = { ...TAGS };
  for (const [, key, value] of pgn.matchAll(TAG)) headers[key] = value;
  return headers;
}

function read(pgn, notes) {
  const headers = headersOf(pgn), moves = [];
  const position = new Position(headers.FEN || START);
  let aside = 0;                                                    // inside a variation
  for (const [word, note] of pgn.replace(/^\s*\[\w+\s+"[^"]*"\s*\]\s*$/gm, "").matchAll(WORDS)) {
    if (word === "(") aside++;
    else if (word === ")") aside--;
    else if (aside || word[0] === ";" || word[0] === "$") continue;
    else if (word[0] === "{") {
      const last = moves[moves.length - 1];
      if (!last) continue;
      last.clock = seconds(note) ?? last.clock;
      if (notes) last.note += note + " ";
    } else if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(word)) { headers.Result = word; break; }
    else {
      const san = word.replace(/^\d+\.+/, "");
      if (!san || /^(\d+|\.+|[?!]+)$/.test(san)) continue;
      const m = position.move(san);
      m.uci = m.from + m.to + (m.promotion || "");
      m.clock = null;
      if (notes) m.note = "";
      moves.push(m);
    }
  }
  return { headers, moves };
}

/**
 * One game: {headers, moves}. Each move has san, uci, color, piece, from, to, captured, promotion, before, after,
 * clock (seconds left, or null) and with `notes` also note, what is written behind it. Throws when it is not a game.
 */
export function replay(pgn, { notes = false } = {}) {
  try { return read(pgn, notes); } catch (err) { /* written in a way only chess.js understands, or not a game */ }
  const board = new Chess(), written = {};
  board.loadPgn(pgn);
  for (const { fen, comment } of board.getComments()) written[fen] = comment || "";
  return { headers: board.getHeaders(), moves: board.history({ verbose: true }).map(({ color, piece, from, to, san, before, after, captured, promotion }) => ({
    color, piece, from, to, san, before, after, captured, promotion, uci: from + to + (promotion || ""),
    clock: seconds(written[after]), ...(notes && { note: written[after] || "" }) })) };
}

const known = new Map(), KEPT = 800;

/** The moves of a game of the archive, for every page the same list, so change nothing in it. An unreadable game has none. */
export function gameMoves(game) {
  const pgn = game.pgn || "";
  let moves = known.get(pgn);
  if (moves) { known.delete(pgn); known.set(pgn, moves); }       // used last, dropped last
  else {
    try { moves = replay(pgn).moves; } catch (err) { moves = []; }
    known.set(pgn, moves);
    // Someone with thousands of games: the moves of the ones looked at longest ago make room (about 25 KB a game).
    if (known.size > KEPT) known.delete(known.keys().next().value);
  }
  return moves;
}
