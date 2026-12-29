// Lessons from your own games: a few boards with advice, each one taken from a
// position you actually had, and a look at what went well in your newest games.
//
// Everything here is read from the archive: the engine's verdicts stored with
// each mistake (its move, its line, and what punished the move you played) and
// the moves of each game. Nothing is searched again, so it is instant.
//
// A lesson is a list of frames to step through. Each frame is a position with
// the move that led to it, arrows, and rings around pieces:
//   { fen, last: [from, to] | null, arrows: [{from, to, color, label?, dashed?}],
//     rings: [{square, color}], tint: [squares], caption }

import { Position, replay, gameMoves } from "./position.js?v=20261232o";
import { isAttack, openingOf } from "./strategy.js?v=20261232o";
import { VALUE, exchange, forkBy, linesBy, risk } from "./facts.js?v=20261232o";

export const INK = {
  best: "#2e9e5b",     // the right move, and your moves in a good line
  played: "#c94f4f",   // the move you played, and danger
  reply: "#d9a441",    // the opponent's moves
  plan: "#cfa85a",     // the plan: where the pieces are heading
  queen: "#f0c04a",
  attacker: "#6fa8dc",
};

const NAME = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const FILES = "abcdefgh";
const other = (c) => (c === "w" ? "b" : "w");
const colourOf = (game) => (game.colour === "White" ? "w" : "b");
const plural = (n, word, many = word + "s") => `${n} ${n === 1 ? word : many}`;
const uciParts = (uci) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

function load(fen) {
  try { return new Position(fen); } catch (err) { return null; }
}

/** Play a move (UCI or SAN) on a copy of the position; null if it is not legal. */
function play(fen, move) {
  const board = load(fen);
  if (!board) return null;
  try {
    const made = board.move(/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move) ? uciParts(move) : move);
    return { board, move: made, uci: made.from + made.to + (made.promotion || "") };
  } catch (err) {
    return null;
  }
}

const piecesOf = (board, colour) => board.pieces(colour);

const material = (board, colour) => piecesOf(board, colour).reduce((s, p) => s + VALUE[p.type], 0);
const balance = (board, me) => material(board, me) - material(board, other(me));

function kingSquare(board, colour) {
  const found = piecesOf(board, colour).find((p) => p.type === "k");
  return found ? found.square : null;
}

/** The squares around a king, and two more in front of it. */
function kingZone(square, colour) {
  const f = FILES.indexOf(square[0]), r = Number(square[1]);
  const ahead = colour === "w" ? 1 : -1;
  const out = [];
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 2; dr++) {
      if (dr === 2 && df !== 0) continue;
      const nf = f + df, nr = r + dr * ahead;
      if (nf >= 0 && nf < 8 && nr >= 1 && nr <= 8) out.push(FILES[nf] + nr);
    }
  }
  return out;
}

/** Your pieces (not the king, not pawns) that hit at least one square of the zone. */
function zoneAttackers(board, me, zone) {
  const found = new Set();
  for (const sq of zone) {
    for (const from of board.attackers(sq, me)) {
      const p = board.get(from);
      if (p && p.type !== "k" && p.type !== "p") found.add(from);
    }
  }
  return [...found];
}

const queenOf = (board, colour) => {
  const q = piecesOf(board, colour).find((p) => p.type === "q");
  return q ? q.square : null;
};

/** Labelled moves for a line from `fen`: ["12. Nf3", "Nc6", ...]. */
function labels(fen, ucis) {
  const board = load(fen);
  const out = [];
  for (let i = 0; i < ucis.length; i++) {
    const number = board.moveNumber(), white = board.turn() === "w";
    let made;
    try { made = board.move(uciParts(ucis[i])); } catch (err) { break; }
    out.push(white ? `${number}. ${made.san}` : (i === 0 ? `${number}…${made.san}` : made.san));
  }
  return out;
}

/** Plain words for one move, e.g. "your knight takes the bishop on f7, with check". */
export function describe(fen, uci, me) {
  const made = play(fen, uci);
  if (!made) return "";
  const m = made.move;
  const who = m.color === me ? "your" : "their";
  let text = `${who} ${NAME[m.piece]} `;
  if (m.san.startsWith("O-O")) text = `${m.color === me ? "you castle" : "they castle"} ${m.san === "O-O" ? "short" : "long"}`;
  else if (m.captured) text += `takes the ${NAME[m.captured]} on ${m.to}`;
  else text += `goes to ${m.to}`;
  if (m.promotion) text += ` and becomes a ${NAME[m.promotion]}`;
  if (made.board.isCheckmate()) text += ", checkmate";
  else if (made.board.inCheck()) text += ", with check";
  return text;
}

// ----------------------------------------------------------------- ideas
// What a move is *for*, drawn as thin dotted lines from the piece that moved:
// the piece it now attacks, the piece pinned behind that one, the friend it
// protects, the line it opened for a piece behind it, and the open diagonal or
// file it now looks down. Move arrows say where a piece went; these say why.
export const IDEA = { aim: "#7fb6ea", guard: "#63c7a2" };

const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]], STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const RAYS = { b: DIAGONAL, r: STRAIGHT, q: DIAGONAL.concat(STRAIGHT) };
const JUMPS = { n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]],
  k: DIAGONAL.concat(STRAIGHT) };
const step = (sq, [df, dr], n = 1) => {
  const f = FILES.indexOf(sq[0]) + df * n, r = Number(sq[1]) + dr * n;
  return f >= 0 && f < 8 && r >= 1 && r <= 8 ? FILES[f] + r : null;
};

/** Walk from `sq` in one direction: the empty squares, the first piece met, and the piece behind that. */
function ray(board, sq, dir) {
  const empty = [];
  let hit = null, behind = null;
  for (let n = 1; n < 8; n++) {
    const at = step(sq, dir, n);
    if (!at) break;
    const piece = board.get(at);
    if (!piece) { if (!hit) empty.push(at); continue; }
    if (!hit) hit = { ...piece, square: at };
    else { behind = { ...piece, square: at }; break; }
  }
  return { empty, hit, behind };
}

/**
 * The ideas behind `uci`, played from `fen`: up to four lines to draw, rings
 * for the pieces they point at, and a sentence.
 */
export function ideas(fen, uci, me) {
  const none = { lines: [], rings: [], items: [], words: "" };
  const made = play(fen, uci);
  if (!made) return none;
  const board = made.board, m = made.move, mine = m.color, theirs = other(mine);
  const who = mine === me ? "your" : "their", whose = mine === me ? "their" : "your";
  const found = [];     // {score, from, to, color, ring, words}
  const add = (score, from, to, color, ring, words) => found.push({ score, from, to, color, ring, words });
  const attacked = (sq, by) => board.attackers(sq, by).length > 0;

  // What one piece on `sq` does from there. `opened` marks a piece behind the mover.
  const look = (sq, type, opened) => {
    const name = opened ? `${who} ${NAME[type]}` : "it";
    const tactics = RAYS[type] ? linesBy(board, sq) : [];
    const onEnemy = (target, viaRay) => {
      if (target.type === "k") {
        if (!opened && !board.isCheckmate()) add(100, sq, target.square, IDEA.aim, INK.played, `${name} checks the king`);
        if (opened) add(95, sq, target.square, IDEA.aim, INK.played, `it uncovers a check from ${who} ${NAME[type]}`);
        return;
      }
      const loose = !attacked(target.square, theirs);
      const worth = VALUE[target.type];
      if (target.type === "p" && !loose) {
        const twice = board.attackers(target.square, mine).length >= 2;
        if (twice && !opened) add(34, sq, target.square, IDEA.aim, INK.played, `${name} adds a second attacker on the pawn on ${target.square}`);
        return;
      }
      const score = (opened ? 70 : 40) + worth * 5 + (loose ? 8 : 0) + (worth > VALUE[type] ? 10 : 0);
      add(score, sq, target.square, IDEA.aim, INK.played,
        opened ? `it opens ${who} ${NAME[type]}'s line to the ${NAME[target.type]} on ${target.square}`
          : `${name} attacks the ${loose ? "unprotected " : ""}${NAME[target.type]} on ${target.square}`);
    };
    if (RAYS[type]) {
      for (const dir of RAYS[type]) {
        if (opened && !opened(dir)) continue;
        const { empty, hit, behind } = ray(board, sq, dir);
        if (hit && hit.color === theirs) {
          // A pin or a skewer, where it works (facts.js).
          const tactic = behind && tactics.find((t) => t.front.square === hit.square && t.back.square === behind.square);
          if (tactic && tactic.kind === "pin") {
            add(90, sq, behind.square, IDEA.aim, INK.played,
              `${name} pins the ${NAME[hit.type]} on ${hit.square} to the ${NAME[behind.type]}`);
            found[found.length - 1].also = hit.square;
          } else if (tactic && hit.type !== "k") {
            add(85, sq, behind.square, IDEA.aim, INK.played,
              `${name} skewers the ${NAME[hit.type]} on ${hit.square}, with the ${NAME[behind.type]} behind it`);
            found[found.length - 1].also = hit.square;
          } else onEnemy(hit, true);
        } else if (hit && hit.color === mine && !opened) {
          if (hit.type !== "k" && attacked(hit.square, theirs)) {
            add(30 + VALUE[hit.type], sq, hit.square, IDEA.guard, IDEA.guard, `it protects ${who} ${NAME[hit.type]} on ${hit.square}`);
          }
        }
        // The diagonal or file it now looks down, toward the other side.
        const ahead = mine === "w" ? dir[1] >= 0 : dir[1] <= 0;
        const backwards = step(sq, dir) === m.from || (m.from[0] === sq[0] || m.from[1] === sq[1]
          || Math.abs(FILES.indexOf(m.from[0]) - FILES.indexOf(sq[0])) === Math.abs(Number(m.from[1]) - Number(sq[1])))
          && Math.sign(FILES.indexOf(m.from[0]) - FILES.indexOf(sq[0])) === dir[0]
          && Math.sign(Number(m.from[1]) - Number(sq[1])) === dir[1];
        const pawn = hit && hit.color === theirs && hit.type === "p" && attacked(hit.square, theirs) ? hit : null;
        const reach = empty.length + (pawn ? 1 : 0);
        // A file with a pawn of your own on it is not open.
        const pawns = dir[0] ? [] : [1, 2, 3, 4, 5, 6, 7, 8].map((r) => board.get(sq[0] + r)).filter((p) => p && p.type === "p");
        if (pawns.some((p) => p.color === mine)) continue;
        if (!opened && ahead && !backwards && reach >= 3 && (pawn || !(hit && hit.color === theirs))) {
          const end = pawn ? pawn.square : empty[empty.length - 1];
          const king = kingSquare(board, theirs);
          const close = (e) => king && Math.abs(FILES.indexOf(e[0]) - FILES.indexOf(king[0])) <= 1
            && Math.abs(Number(e[1]) - Number(king[1])) <= 1;
          const near = empty.some(close) || (pawn && close(pawn.square));
          const line = dir[0] && dir[1] ? "diagonal" : dir[0] ? "rank" : "file";
          const double = pawn && board.attackers(pawn.square, mine).length >= 2;
          add(12 + reach * 2 + (near ? 25 : 0) + (double ? 15 : 0), sq, end, IDEA.aim, pawn && near ? INK.played : null,
            pawn ? `it eyes the pawn on ${end}${near ? `, next to ${whose} king` : ""}${double ? ", now attacked twice" : ""}`
              : near ? `it looks down the ${line} at ${whose} king`
                : line === "rank" ? `it controls the rank as far as ${end}` : `it takes the ${pawns.length ? "half-open" : "open"} ${line} to ${end}`);
        }
      }
    } else if (!opened) {
      const targets = type === "p"
        ? [[1, mine === "w" ? 1 : -1], [-1, mine === "w" ? 1 : -1]] : JUMPS[type];
      for (const jump of targets) {
        const at = step(sq, jump);
        const piece = at && board.get(at);
        if (!piece) continue;
        if (piece.color === theirs) onEnemy({ ...piece, square: at });
        else if (type !== "p" && piece.type !== "k" && piece.type !== "p" && attacked(at, theirs)) {
          add(30 + VALUE[piece.type], sq, at, IDEA.guard, IDEA.guard, `it protects ${who} ${NAME[piece.type]} on ${at}`);
        }
      }
    }
  };

  const landed = m.promotion || m.piece;
  look(m.to, landed, null);
  // Pieces behind the square it left: a line that the move opened.
  for (const dir of DIAGONAL.concat(STRAIGHT)) {
    const back = ray(board, m.from, dir).hit;
    if (!back || back.color !== mine || !RAYS[back.type] || back.square === m.to) continue;
    const toward = [-dir[0], -dir[1]];
    if (!RAYS[back.type].some((d) => d[0] === toward[0] && d[1] === toward[1])) continue;
    // Only count it when the line now runs on past the vacated square.
    const onward = ray(board, m.from, toward);
    if (step(m.from, toward) === m.to && !m.captured) continue;
    if (onward.hit && onward.hit.color === theirs) {
      look(back.square, back.type, (d) => d[0] === toward[0] && d[1] === toward[1]);
    }
  }
  // A castled rook comes to an open file.
  if (m.san.startsWith("O-O")) {
    const rookAt = (m.san === "O-O" ? "f" : "d") + m.to[1];
    const up = ray(board, rookAt, [0, mine === "w" ? 1 : -1]);
    if (up.empty.length >= 3) add(20, rookAt, up.empty[up.empty.length - 1], IDEA.aim, null, `${who} rook comes to the ${rookAt[0]}-file`);
  }
  // A passed pawn's road to promotion.
  if (m.piece === "p" && !m.promotion) {
    const forward = mine === "w" ? 1 : -1, file = FILES.indexOf(m.to[0]);
    let free = true;
    for (let r = Number(m.to[1]) + forward; r >= 1 && r <= 8 && free; r += forward) {
      for (const f of [file - 1, file, file + 1]) {
        const piece = f >= 0 && f < 8 && board.get(FILES[f] + r);
        if (piece && piece.type === "p" && piece.color === theirs) free = false;
        if (piece && f === file) free = false;
      }
    }
    const left = mine === "w" ? 8 - Number(m.to[1]) : Number(m.to[1]) - 1;
    if (free && left >= 1 && left <= 4) {
      add(60 - left * 5, m.to, m.to[0] + (mine === "w" ? 8 : 1), IDEA.aim, null,
        `the pawn is passed: ${left === 1 ? "one step" : `${left} steps`} from becoming a queen`);
    }
  }

  found.sort((a, b) => b.score - a.score);
  const seen = new Set(), lines = [], rings = [], words = [], items = [];
  for (const f of found) {
    const key = f.from + f.to;
    if (seen.has(key) || lines.length >= 4) continue;
    seen.add(key);
    lines.push({ from: f.from, to: f.to, color: f.color, thin: true });
    if (f.ring) rings.push({ square: f.to, color: f.ring });
    if (f.also) rings.push({ square: f.also, color: f.ring });
    if (words.length < 2) words.push(f.words);
    // The same idea as something to point at on the board: what kind it is,
    // the squares it runs over, and a sentence of its own.
    const kind = f.color === IDEA.guard ? "guard" : !f.ring ? "line"
      : /checks|uncovers a check/.test(f.words) ? "check" : /pins|skewers/.test(f.words) ? "pin" : "attack";
    const path = [];
    const df = Math.sign(FILES.indexOf(f.to[0]) - FILES.indexOf(f.from[0])), dr = Math.sign(Number(f.to[1]) - Number(f.from[1]));
    const straight = f.from[0] === f.to[0] || f.from[1] === f.to[1]
      || Math.abs(FILES.indexOf(f.to[0]) - FILES.indexOf(f.from[0])) === Math.abs(Number(f.to[1]) - Number(f.from[1]));
    if (straight) for (let at = step(f.from, [df, dr]); at; at = step(at, [df, dr])) { path.push(at); if (at === f.to) break; }
    const subject = `${who === "your" ? "Your" : "Their"} ${NAME[landed]} `;
    items.push({ kind, from: f.from, to: f.to, also: f.also || null, path,
      words: `${f.words.charAt(0).toUpperCase()}${f.words.slice(1)}`.replace(/^It /, subject) });
  }
  let text = words.join(", and ");
  if (text) text = `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
  return { lines, rings, items, words: text.replace(/^It /, `${who === "your" ? "Your" : "Their"} ${NAME[landed]} `) };
}

/**
 * Step through `ucis` from `fen`. `extra(board, i)` adds arrows, rings and a
 * tint to each frame; `captions[i]` (0 = the start) explains it.
 */
function frames(fen, ucis, me, captions, extra) {
  const out = [];
  const names = labels(fen, ucis);
  let board = load(fen);
  const add = (i, last) => {
    const more = extra ? extra(board, i) : {};
    out.push({ fen: board.fen(), last, arrows: more.arrows || [], rings: more.rings || [],
      tint: more.tint || [], caption: captions[i] || "", label: i ? names[i - 1] : "Start",
      ideas: idea || null });
  };
  let idea = null;
  add(0, null);
  for (let i = 0; i < ucis.length && i < names.length; i++) {
    const before = board.fen();
    const made = play(before, ucis[i]);
    if (!made) break;
    board = made.board;
    idea = ideas(before, ucis[i], me);
    if (!captions[i + 1]) {
      const words = describe(before, ucis[i], me);
      captions[i + 1] = `${names[i]}: ${words.charAt(0).toUpperCase() + words.slice(1)}.${idea.words ? ` **Idea:** ${idea.words}` : ""}`;
    }
    add(i + 1, [made.move.from, made.move.to]);
  }
  return out;
}

/** Rings for the move just played: what it took, or the king it checks. */
function impactRings(board, last) {
  if (!last) return [];
  const rings = [];
  if (board.inCheck()) rings.push({ square: kingSquare(board, board.turn()), color: INK.played });
  return rings;
}

const arrow = (uci, color, more = {}) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), color, ...more });
const where = (game, mistake) => `against **${game.opponent}**, move ${mistake.move_no}`;

// ----------------------------------------------------------- 1. attack
// You missed attacking chances against a king castled on the kingside.

function attackLesson(games) {
  const found = [];
  for (const game of games) {
    const me = colourOf(game);
    for (const m of game.mistakes) {
      if (m.phase === "Endgame" || !isAttack(m) || !(m.best_pv || []).length) continue;
      const board = load(m.fen);
      const king = board && kingSquare(board, other(me));
      if (!king || "gh".indexOf(king[0]) < 0 || Math.abs(rankOf(king) - backRank(other(me))) > 1) continue;
      const first = play(m.fen, m.best_pv[0]);
      if (!first || first.move.piece === "k") continue;
      const zone = kingZone(king, other(me));
      const aims = zone.some((sq) => first.board.attackers(sq, me).includes(first.move.to));
      if (!aims && !/[+#]/.test(first.move.san)) continue;
      found.push({ game, m, first, zone, king, piece: first.move.piece });
    }
  }
  if (!found.length) return null;

  const byPiece = {};
  for (const f of found) byPiece[f.piece] = (byPiece[f.piece] || 0) + 1;
  const piece = Object.keys(byPiece).sort((a, b) => byPiece[b] - byPiece[a])[0];
  const pick = found.filter((f) => f.piece === piece).sort((a, b) => b.m.drop - a.m.drop)[0];
  const { game, m, first, zone, king } = pick;
  const me = colourOf(game);
  const games_ = new Set(found.map((f) => f.game.id)).size;
  const cost = Math.round(found.reduce((s, f) => s + f.m.drop, 0));
  const line = m.best_pv.slice(0, 5);

  const decorate = (board, i) => {
    const k = kingSquare(board, other(me)) || king;
    const z = kingZone(k, other(me));
    const rings = zoneAttackers(board, me, z).map((sq) => ({ square: sq, color: INK.attacker }));
    const q = queenOf(board, me);
    if (q) rings.push({ square: q, color: INK.queen });
    const arrows = [];
    if (i === 0) {
      arrows.push(arrow(m.best_pv[0], INK.best, { label: "1" }));
      if (first.move.to !== k) arrows.push({ from: first.move.to, to: k, color: INK.plan, dashed: true });
      const played = play(m.fen, m.played);
      if (played && played.uci !== first.uci) arrows.push(arrow(played.uci, INK.played));
    }
    return { arrows, rings: rings.concat(impactRings(board, i)), tint: z };
  };
  const at = load(m.fen), queen = queenOf(at, me);
  const helpers = zoneAttackers(at, me, zone).filter((sq) => sq !== queen && sq !== first.move.from);
  const captions = [
    `The king's corner is shaded. The **green** arrow is the attacking move, the dashed **gold** arrow is where it aims, and the **red** arrow is what you played.${queen ? " Gold ring: your queen." : ""}${helpers.length ? " Blue rings: your pieces already aiming at the king." : ""}`,
  ];
  const pieceName = NAME[piece];
  const ready = [queen && piece !== "q" && "your queen", helpers.length && `the ${helpers.length === 1 ? "piece" : "pieces"} ringed in blue`].filter(Boolean).join(" and ");
  return {
    kind: "attack",
    id: m.id,
    eyebrow: "Attack · from your games",
    title: piece === "q" ? "Swing your queen toward the king" : `Think of your ${pieceName} to start the attack`,
    text: `In ${plural(games_, "game")}, the enemy king sat castled on the kingside and the best move was an attack on it. You missed ${plural(found.length, "chance")} like that. ${found.length > 1 ? "Each cost you about" : "It cost you"} **${Math.round(cost / found.length)} points** of winning chances, and ${byPiece[piece] === found.length ? "every one" : `${byPiece[piece]} of them`} started with a **${pieceName} move**.`,
    example: `Here, ${where(game, m)}, you played **${m.played}**. **${m.best}** brings the ${pieceName} into the attack${ready ? `, with ${ready} ready to follow` : ""}.`,
    habit: `Before a quiet move, look at the enemy king and ask: which of my pieces could point at it, and which one is not helping yet?`,
    orientation: me,
    frames: frames(m.fen, line, me, captions, decorate),
  };
}

// ----------------------------------------------------------- 2. queens
// Trading queens was the right call, and you kept them on.

function bothQueens(board) {
  return Boolean(queenOf(board, "w") && queenOf(board, "b"));
}
function noQueens(board) {
  return !queenOf(board, "w") && !queenOf(board, "b");
}

/** Where in a game both queens came off the board, as a ply index, or -1. */
function queenTradePly(moves) {
  const queens = (fen) => fen.split(" ")[0].replace(/[^qQ]/g, "");
  const both = (fen) => /q/.test(queens(fen)) && /Q/.test(queens(fen));
  const i = moves.findIndex((m) => m.captured === "q" && !queens(m.after));
  return i >= 0 && (both(moves[i].before) || (i > 0 && both(moves[i - 1].before))) ? i : -1;
}

const points = (g) => (g.result === "Win" ? 1 : g.result === "Draw" ? 0.5 : 0);

function queenStats(games) {
  const off = [], on = [];
  for (const game of games) {
    const moves = gameMoves(game);
    const ply = queenTradePly(moves);
    (ply >= 0 && ply < 60 ? off : on).push(game);
  }
  const score = (list) => (list.length ? Math.round((100 * list.reduce((s, g) => s + points(g), 0)) / list.length) : null);
  return { off, on, offScore: score(off), onScore: score(on) };
}

function queenLesson(games) {
  const stats = queenStats(games);
  const statLine = stats.off.length >= 3 && stats.on.length >= 3 && stats.offScore >= stats.onScore + 10
    ? ` In your games you scored **${stats.offScore}%** when the queens came off before move 30, and **${stats.onScore}%** when they stayed on longer.`
    : "";

  // First choice: a mistake where the engine's line trades queens and you avoided it.
  const found = [];
  for (const game of games) {
    for (const m of game.mistakes) {
      const pv = (m.best_pv || []).slice(0, 4);
      const start = pv.length < 2 ? null : load(m.fen);
      if (!start || !bothQueens(start)) continue;
      const board = load(m.fen);
      try { for (const uci of pv) board.move(uciParts(uci)); } catch (err) { continue; }
      if (!noQueens(board)) continue;
      const played = play(m.fen, m.played);
      if (!played || played.move.captured === "q") continue;            // you did trade them, only in another way
      found.push({ game, m, pv, played, ahead: balance(start, colourOf(game)) });
    }
  }

  const decorate = (me, startArrows) => (board, i) => {
    const rings = [];
    const mine = queenOf(board, me), theirs = queenOf(board, other(me));
    if (mine) rings.push({ square: mine, color: INK.queen });
    if (theirs) rings.push({ square: theirs, color: INK.played });
    return { arrows: i === 0 ? startArrows : [], rings: rings.concat(impactRings(board, i)) };
  };

  if (found.length) {
    found.sort((a, b) => (b.ahead > 0) - (a.ahead > 0) || b.m.drop - a.m.drop);
    const { game, m, pv, played, ahead } = found[0];
    const me = colourOf(game);
    const cost = Math.round(found.reduce((s, f) => s + f.m.drop, 0));
    const startArrows = [arrow(pv[0], INK.best, { label: "1" }), arrow(pv[1], INK.reply, { label: "2", dashed: true })];
    if (played.uci !== pv[0]) startArrows.push(arrow(played.uci, INK.played));
    const takes = play(m.fen, pv[0]).move.captured === "q";
    const why = ahead > 0
      ? `You were **${plural(ahead, "point")}** up in material: with the queens gone, your opponent has fewer chances to hit back, and the extra material counts for more.`
      : "With the queens gone, the danger to your king disappears and the position becomes easy to play.";
    return {
      kind: "queens",
      id: m.id,
      eyebrow: "Queen trades · from your games",
      title: "Trading queens is sometimes the best move",
      text: `In ${plural(found.length, "position")} from your games, the engine's move led to a queen trade and you kept the queens on, costing **${cost} points**.${statLine}`,
      example: `Here, ${where(game, m)}, you played **${m.played}**. **${m.best}** ${takes ? "takes the queen, and yours goes with her" : "offers the trade"}. ${why} Step through the moves to see the queens come off.`,
      habit: "When you are ahead, or your king is the less safe one, ask before every queen move: can I trade queens here?",
      orientation: me,
      frames: frames(m.fen, pv, me, [
        `Gold ring: your queen. Red ring: theirs. **Green**: the move the engine wanted. **Gold dashed**: the reply. **Red**: what you played.`,
      ], decorate(me, startArrows)),
    };
  }

  // Otherwise: a queen trade you made yourself in a game you went on to win.
  const won = stats.off.filter((g) => g.result === "Win");
  for (const game of won) {
    const moves = gameMoves(game);
    const ply = queenTradePly(moves);
    if (ply < 1) continue;
    const startPly = Math.max(0, ply - 1);
    const me = colourOf(game);
    const startFen = moves[startPly].before;
    const ucis = moves.slice(startPly, startPly + 3).map((m) => m.uci);
    const ahead = balance(load(moves[Math.min(moves.length - 1, ply)].after), me);
    const startArrows = [arrow(ucis[0], moves[startPly].color === me ? INK.best : INK.reply, { label: "1" })];
    if (ucis[1]) startArrows.push(arrow(ucis[1], moves[startPly + 1].color === me ? INK.best : INK.reply, { label: "2", dashed: true }));
    const move = Number(startFen.split(" ")[5]);
    return {
      kind: "queens",
      eyebrow: "Queen trades · from your games",
      title: "Trading queens is sometimes the best move",
      text: `You traded queens in ${plural(won.length, "game")} that you went on to win.${statLine}`,
      example: `Here, against **${game.opponent}** on move ${move}, the queens came off${ahead > 0 ? ` while you were ${plural(ahead, "point")} of material up` : ""}. Without queens there are no sudden attacks on your king, and ${ahead > 0 ? "the extra material wins the endgame" : "the better pieces and pawns decide the game"}.`,
      habit: "When you are ahead in material, trade pieces, and the queens first of all.",
      orientation: me,
      frames: frames(startFen, ucis, me, [
        "Gold ring: your queen. Red ring: theirs. The numbered arrows are the trade, in order.",
      ], decorate(me, startArrows)),
    };
  }
  return null;
}

// ------------------------------------------------------------- 3. traps
// An opening blunder that was punished at once, from your games; or else a
// well-known trap in an opening you play.

const TRAPS = [
  { name: "the Blackburne Shilling trap", victim: "w", entry: 5, bad: 6, better: "O-O",
    line: "e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#",
    lesson: "Taking the e5 pawn looks free, but it lets the queen into g2 and the knight lands on f3 with mate." },
  { name: "Legal's mate", victim: "b", entry: 4, bad: 9, better: "dxe5",
    line: "e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#",
    lesson: "The queen is offered as bait. Taking it lets White's minor pieces mate the king in the middle." },
  { name: "the four-move mate", victim: "b", entry: 2, bad: 5, better: "g6",
    line: "e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#",
    lesson: "Queen and bishop both hit f7, the square only your king defends. Block the queen first, then chase her." },
  { name: "the Fried Liver attack", victim: "b", entry: 6, bad: 9, better: "Na5",
    line: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3",
    lesson: "Taking back on d5 with the knight lets White sacrifice on f7 and drag your king into the open." },
  { name: "the Caro-Kann smothered mate", victim: "b", entry: 2, bad: 9, better: "Ndf6",
    line: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ngf6 Nd6#",
    lesson: "With the queen on e2 and your e-pawn still home, Nd6 is mate. Develop the other knight first." },
  { name: "the Elephant trap", victim: "w", entry: 4, bad: 10, better: "e3",
    line: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8 Bb4+ Qd2 Bxd2+ Kxd2 Kxd8",
    lesson: "The d5 pawn looks loose, but grabbing it costs a piece: the bishop check on b4 wins your queen back with interest." },
  { name: "the Englund Gambit trap", victim: "w", entry: 2, bad: 10, better: "Nc3",
    line: "d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3 Bb4 Qd2 Bxc3 Qxc3 Qc1#",
    lesson: "Defending the rook with Bc3 walks into a pin, and the queen mates on c1." },
  { name: "the Lasker trap", victim: "w", entry: 4, bad: 10, better: "fxe3",
    line: "d4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4 exf2+ Ke2 fxg1=N+",
    lesson: "Taking the bishop lets the pawn run all the way: it takes f2 with check and promotes to a knight with check." },
  { name: "the Stafford Gambit trap", victim: "w", entry: 4, bad: 10, better: "Be2",
    line: "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Bg5 Nxe4 Bxd8 Bxf2+ Ke2 Bg4#",
    lesson: "Pinning the knight looks natural, but Black gives up the queen and mates with the two bishops." },
  { name: "the Siberian trap", victim: "w", entry: 5, bad: 16, better: "g3",
    line: "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4 h3 Nd4 Nxd4 Qh2#",
    lesson: "Chasing the knight with h3 opens the door: ...Nd4 hits your queen, and the queen mates on h2." },
  { name: "the Queen's Gambit pawn grab", victim: "b", entry: 4, bad: 5, better: "Nf6",
    line: "d4 d5 c4 dxc4 e3 b5 a4 c6 axb5 cxb5 Qf3",
    lesson: "Holding on to the extra pawn with ...b5 leaves the long diagonal open: Qf3 wins the rook on a8." },
];

/** Check each trap line once, and keep its moves in UCI. */
const traps = TRAPS.map((t) => {
  const board = new Position();
  const ucis = [];
  for (const san of t.line.split(" ")) {
    try {
      const m = board.move(san);
      ucis.push(m.from + m.to + (m.promotion || ""));
    } catch (err) { return null; }
  }
  return { ...t, sans: t.line.split(" "), ucis };
}).filter(Boolean);

function ownTrapLesson(games) {
  const found = new Map();
  for (const game of games) {
    for (const m of game.mistakes) {
      if (m.move_no > 12 || m.drop < 15 || !(m.refutation || []).length) continue;
      if (!["Lost material", "Allowed mate"].includes(m.tag) && m.severity !== "Blunder") continue;
      const key = m.fen.split(" ").slice(0, 4).join(" ") + "|" + m.played;
      if (!found.has(key)) found.set(key, []);
      found.get(key).push({ game, m });
    }
  }
  if (!found.size) return null;
  const groups = [...found.values()].sort((a, b) =>
    b.length - a.length || Math.max(...b.map((x) => x.m.drop)) - Math.max(...a.map((x) => x.m.drop)));
  const group = groups[0];
  const { game, m } = group.sort((a, b) => b.m.drop - a.m.drop)[0];
  const me = colourOf(game);
  const played = play(m.fen, m.played);
  if (!played) return null;
  const line = [played.uci, ...m.refutation.slice(0, 3)];
  // What the punishment costs: material, or mate.
  let board = load(m.fen), legal = true;
  for (const uci of line) {
    const made = play(board.fen(), uci);
    if (!made) { legal = false; break; }
    board = made.board;
  }
  // Your last piece may still be taken back: what the exchange returns is not lost.
  const lost = legal ? balance(load(m.fen), me) - balance(board, me) - (line.length > 1 && !board.isCheckmate() ? exchange(board, line[line.length - 1].slice(2, 4)) : 0) : 0;
  const gone = (type) => piecesOf(load(m.fen), me).filter((p) => p.type === type).length - piecesOf(board, me).filter((p) => p.type === type).length;
  const what = m.tag === "Allowed mate" || (legal && board.isCheckmate())
    ? "it leads to mate"
    : lost >= 2 ? `it costs you ${gone("q") > 0 && lost >= 4 ? "your queen" : gone("r") > 0 && lost >= 5 ? "a rook" : gone("n") + gone("b") > 0 && lost >= 3 ? "a piece" : `${lost} points of material`}`
      : `it costs you ${Math.round(m.drop)} points of winning chances`;
  const opening = openingOf(game).name, known = opening !== "Other openings";
  const replyMade = play(played.board.fen(), m.refutation[0]);
  const reply = replyMade ? replyMade.move.san : "the reply";

  const startArrows = [arrow(played.uci, INK.played, { label: "1" })];
  if (m.refutation[0]) startArrows.push(arrow(m.refutation[0], INK.reply, { label: "2", dashed: true }));
  const best = play(m.fen, m.best);
  if (best) startArrows.push(arrow(best.uci, INK.best));
  const decorate = (b, i) => ({
    arrows: i === 0 ? startArrows : [],
    rings: impactRings(b, i).concat(i % 2 === 0 && i > 0 && line[i - 1]
      ? [{ square: line[i - 1].slice(2, 4), color: INK.played }] : []),
  });
  return {
    kind: "trap",
    id: m.id,
    eyebrow: known ? `Opening trap · ${opening}` : "Opening trap · from your games",
    title: known ? `In your ${opening}, beware of this` : "In the opening, beware of this",
    text: `${group.length > 1 ? `This happened in **${plural(group.length, "game")}**. ` : ""}${where(game, m).charAt(0).toUpperCase() + where(game, m).slice(1)}, you played **${m.played}**, and after **${reply}** ${what}.`,
    example: `Play **${m.best}** instead. Step through to see how the trap works, so you spot it next time.`,
    habit: "In the opening, before you move, check what your opponent's checks and captures would be after your move.",
    orientation: me,
    frames: frames(m.fen, line, me, [
      `**Red (1)**: your move in the game. **Gold dashed (2)**: the reply that punished it. **Green**: the safe move.`,
    ], decorate),
  };
}

function knownTrapLesson(games) {
  let bestFit = null;
  for (const trap of traps) {
    const mine = games.filter((g) => colourOf(g) === trap.victim);
    let fits = 0, fell = null;
    for (const game of mine) {
      const sans = gameMoves(game).map((m) => m.san);
      if (trap.sans.slice(0, trap.entry).every((s, i) => sans[i] === s)) fits += 1;
      if (trap.sans.slice(0, trap.bad + 1).every((s, i) => sans[i] === s)) fell = game;
    }
    if (!fits) continue;
    const score = (fell ? 1000 : 0) + fits * 10 + trap.entry;
    if (!bestFit || score > bestFit.score) bestFit = { trap, fits, fell, score };
  }
  if (!bestFit) return null;
  const { trap, fits, fell } = bestFit;
  const start = new Position();
  for (const uci of trap.ucis.slice(0, trap.bad)) start.move(uciParts(uci));
  const fen = start.fen();
  const line = trap.ucis.slice(trap.bad);
  const better = play(fen, trap.better);
  const startArrows = [arrow(line[0], INK.played, { label: "1" }), arrow(line[1], INK.reply, { label: "2", dashed: true })];
  if (better) startArrows.push(arrow(better.uci, INK.best));
  const decorate = (b, i) => ({ arrows: i === 0 ? startArrows : [], rings: impactRings(b, i) });
  const side = trap.victim === "w" ? "White" : "Black";
  const opening = openingOf({ pgn: "", opening: "" }).name;
  void opening;
  return {
    kind: "trap",
    eyebrow: `Opening trap · ${trap.name}`,
    title: "In your openings, beware of this trap",
    text: fell
      ? `You fell for ${trap.name} against **${fell.opponent}**. ${trap.lesson}`
      : `You reached the start of this line as ${side} in **${plural(fits, "game")}**, so it can happen to you: ${trap.name}. ${trap.lesson}`,
    example: `The **red** move is the mistake. Play **${trap.better}** instead (green). Step through to see the punishment.`,
    habit: "When a pawn or piece looks free in the opening, look for the check or the fork it allows first.",
    orientation: trap.victim,
    frames: frames(fen, line, trap.victim, [
      "**Red (1)**: the tempting mistake. **Gold dashed (2)**: the reply that springs the trap. **Green**: the safe move.",
    ], decorate),
  };
}

// ------------------------------------------------------ more lesson types
// Each one looks for one pattern among your mistakes and appears only when
// your games show it. The board example is the costliest case, and no
// position is used twice.

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const rankOf = (sq) => Number(sq[1]);
const backRank = (colour) => (colour === "w" ? 1 : 8);

/** The fork, and the pin or skewer, made by a move as play() returns it (facts.js), or null. `next`: your next move in the line. */
const forkOf = (made, next) => (made ? forkBy(made.board, made.move.to, next) : null);
const lineTactic = (made) => (made && linesBy(made.board, made.move.to)[0]) || null;
const nextOwn = (m) => (m.best_pv || [])[2] || "";

/** Did your opponent play the reply that punishes this mistake? */
function punished({ game, m }) {
  const moves = gameMoves(game), i = moves.findIndex((x) => x.before === m.fen && x.san === m.played);
  return i >= 0 && moves[i + 1] !== undefined && moves[i + 1].uci === (m.refutation || [])[0];
}

function isPassedPawnPush(made, me) {
  if (!made || made.move.piece !== "p" || made.move.captured) return false;
  const board = made.board, f = FILES.indexOf(made.move.to[0]), r = rankOf(made.move.to);
  const ahead = me === "w" ? 1 : -1;
  for (let rr = r + ahead; rr >= 1 && rr <= 8; rr += ahead) {
    for (const ff of [f - 1, f, f + 1]) {
      if (ff < 0 || ff > 7) continue;
      const p = board.get(FILES[ff] + rr);
      if (p && p.type === "p" && p.color !== me) return false;
    }
  }
  return true;
}

/** The checkmate at the end of a line: the mating move, or null. */
function mateIn(fen, ucis) {
  const board = load(fen);
  let made = null;
  try { for (const uci of ucis) made = board.move(uciParts(uci)); } catch (err) { /* the line stops here */ }
  return made && made.san.endsWith("#") ? made : null;
}

/** Every mistake with its moves on the board, as play() returns them: the one you played, the reply to it, the best one. */
function allMistakes(games) {
  return games.flatMap((game) => game.mistakes.map((m) => {
    const played = play(m.fen, m.played), answer = (m.refutation || [])[0];
    return { game, m, me: colourOf(game), played, best: play(m.fen, m.best), reply: played && answer ? play(played.board.fen(), answer) : null };
  }));
}

/**
 * Build a lesson from detector hits. `line` is "best" (what you should have
 * played) or "played" (what you played and how it was punished). `rings(hit)`
 * returns rings for the frame after the first move.
 */
function patternLesson(hits, used, { kind, eyebrow, title, intro, example, habit, line, rings, tint }) {
  if (!hits.length) return null;
  const sorted = hits.slice().sort((a, b) => b.m.drop - a.m.drop);
  const hit = sorted.find((h) => !used.has(h.m.id));
  if (!hit) return null;
  used.add(hit.m.id);
  const { game, m, me, played, best } = hit;
  if (!played || !best) return null;
  const cost = Math.round(hits.reduce((s, h) => s + h.m.drop, 0));
  const games_ = new Set(hits.map((h) => h.game.id)).size;
  let ucis, startArrows;
  if (line === "played") {
    ucis = [played.uci, ...(m.refutation || []).slice(0, 3)];
    startArrows = [arrow(played.uci, INK.played, { label: "1" })];
    if (m.refutation && m.refutation[0]) startArrows.push(arrow(m.refutation[0], INK.reply, { label: "2", dashed: true }));
    startArrows.push(arrow(best.uci, INK.best));
  } else {
    ucis = (m.best_pv || [best.uci]).slice(0, 5);
    startArrows = [arrow(ucis[0], INK.best, { label: "1" })];
    if (ucis[1]) startArrows.push(arrow(ucis[1], INK.reply, { label: "2", dashed: true }));
    if (played.uci !== ucis[0]) startArrows.push(arrow(played.uci, INK.played));
  }
  const extra = rings ? rings(hit) : [];
  const decorate = (b, i) => ({
    arrows: i === 0 ? startArrows : [],
    rings: (i === 1 ? extra.map((sq) => ({ square: sq, color: INK.played })) : []).concat(impactRings(b, i)),
    tint: tint && i === 0 ? tint(hit) : [],
  });
  const legend = line === "played"
    ? "**Red (1)**: your move in the game. **Gold dashed (2)**: the reply that punished it. **Green**: the better move."
    : "**Green (1)**: the move you missed. **Gold dashed (2)**: the likely reply. **Red**: what you played.";
  return {
    kind, eyebrow, title,
    cost,
    text: `${intro(hits.length, games_, hits)} ${hits.length > 1 ? "Each time that cost you about" : "That cost you"} **${Math.round(cost / hits.length)} points** of winning chances.`,
    example: `Here, ${where(game, m)}, you played **${m.played}**. ${example(hit, played, best)}`,
    habit: typeof habit === "function" ? habit(hit) : habit,
    orientation: me,
    frames: frames(m.fen, ucis, me, [legend], decorate),
  };
}

const times = (n) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

function moreLessons(games, used) {
  const all = allMistakes(games);
  const out = [];
  const add = (lesson) => { if (lesson && lesson.frames.length > 1) out.push(lesson); };

  // Hanging pieces: your move left a piece undefended and it was taken at once.
  add(patternLesson(all.filter(({ me, played, reply }) => {
    if (!reply || !reply.move.captured || VALUE[reply.move.captured] < 3) return false;
    // A trade is not a loose piece: what you took must be worth clearly less.
    if (played.move.captured && VALUE[played.move.captured] >= VALUE[reply.move.captured] - 1) return false;
    return !played.board.attackers(reply.move.to, me).length;
  }), used, {
    kind: "hanging", eyebrow: "Loose pieces · from your games", title: "Keep your pieces protected",
    intro: (n, g, hits) => {
      const taken = hits.filter(punished).length;
      return `You left a piece undefended ${times(n)}, in ${plural(g, "game")}${taken === n ? ", and lost it straight away" : taken ? `, and lost it straight away ${times(taken)}` : ""}.`;
    },
    example: (hit) => `That left the ${NAME[hit.reply.move.captured]} on **${hit.reply.move.to}** (ringed after your move) with no defender, and ${punished(hit) ? "it was taken" : `**${hit.reply.move.san}** could take it for nothing`}.`,
    habit: "After choosing a move, check every piece: is it defended, and can it be taken?",
    line: "played", rings: (hit) => [hit.reply.move.to],
  }));

  // Missed forks.
  add(patternLesson(all.map((h) => ({ ...h, fork: forkOf(h.best, nextOwn(h.m)) }))
    .filter((h) => h.fork && (h.fork.sure || !nextOwn(h.m))), used, {
    kind: "fork", eyebrow: "Forks · from your games", title: "Look for forks",
    intro: (n, g) => `You missed a fork ${times(n)}, in ${plural(g, "game")}: one move that attacks two things at once.`,
    example: (hit, played, best) => `**${hit.m.best}** puts your ${NAME[hit.fork.piece]} where it attacks ${hit.fork.targets.map((p) => (p.type === "k" ? "the king" : `the ${NAME[p.type]}`)).join(" and ")} (ringed).${hit.fork.sure ? " Only one can be saved." : ""}`,
    habit: "Look for squares where one of your pieces would attack two enemy pieces, especially with check.",
    line: "best", rings: (hit) => hit.fork.targets.map((p) => p.square),
  }));

  // Pins and skewers.
  add(patternLesson(all.map((h) => ({ ...h, tactic: lineTactic(h.best) }))
    .filter((h) => h.tactic), used, {
    kind: "pin", eyebrow: "Pins and skewers · from your games", title: "Use pins and skewers",
    intro: (n, g) => `You missed a pin or a skewer ${times(n)}, in ${plural(g, "game")}: a piece stuck in front of a more valuable one, or the other way round.`,
    example: (hit) => hit.tactic.kind === "pin"
      ? `**${hit.m.best}** pins the ${NAME[hit.tactic.front.type]} to the ${NAME[hit.tactic.back.type]} behind it (both ringed): ${hit.tactic.back.type === "k" ? "it cannot leave the line" : `when it moves, the ${NAME[hit.tactic.back.type]} falls`}.`
      : `**${hit.m.best}** skewers the ${NAME[hit.tactic.front.type]}: it has to move, and the ${NAME[hit.tactic.back.type]} behind it falls (both ringed).`,
    habit: "When two enemy pieces stand on one line, ask if a bishop, rook or queen can attack through them.",
    line: "best", rings: (hit) => [hit.tactic.front.square, hit.tactic.back.square],
  }));

  // Back rank: a mate on the back rank, allowed or missed.
  add(patternLesson(all.filter(({ m, me, played }) => {
    if (!played || !(m.refutation || []).some((uci) => rankOf(uci.slice(2, 4)) === backRank(me))) return false;
    const mate = mateIn(played.board.fen(), m.refutation);
    if (!mate || rankOf(mate.to) !== backRank(me) || !"rq".includes(mate.piece)) return false;
    // Behind its own pawns: at least one of them stands right in front of the king.
    const king = kingSquare(played.board, me), f = FILES.indexOf(king[0]), up = me === "w" ? 2 : 7;
    return rankOf(king) === backRank(me) && [f - 1, f, f + 1].some((x) => { const p = x >= 0 && x < 8 && played.board.get(FILES[x] + up); return p && p.type === "p" && p.color === me; });
  }), used, {
    kind: "backrank", eyebrow: "Back rank · from your games", title: "Give your king an escape square",
    intro: (n, g) => `You were mated, or could have been, on your back rank ${times(n)}, in ${plural(g, "game")}.`,
    example: () => "Your king is stuck behind its own pawns, so a rook or queen on the back rank is mate. The back rank is shaded.",
    habit: ({ me, played }) => {
      const files = "abcd".includes(kingSquare(played.board, me)[0]) ? ["a", "b"] : ["h", "g"], rank = me === "w" ? 3 : 6;
      return `Once the queens and rooks are active, make a little room for your king, such as ${files.map((f) => f + rank).join(" or ")}, before it is too late.`;
    },
    line: "played", tint: (hit) => FILES.split("").map((f) => f + backRank(hit.me)),
  }));

  // Missed mates.
  add(patternLesson(all.filter(({ m }) => m.tag === "Missed mate"), used, {
    kind: "mate", eyebrow: "Checkmates · from your games", title: "You had a checkmate",
    intro: (n, g) => `There was a forced mate on the board ${times(n)} and you played something else, in ${plural(g, "game")}.`,
    example: (hit) => `**${hit.m.best}** ${hit.best.board.isCheckmate() ? "is mate." : `starts the mate.${mateIn(hit.m.fen, (hit.m.best_pv || []).slice(0, 5)) ? " Step through to the end." : " Step through its first moves."}`}`,
    habit: "When the enemy king has few squares, check every check: one of them may be mate.",
    line: "best",
  }));

  // Free material you did not take.
  add(patternLesson(all.filter(({ m, me, best }) => best && best.move.captured && VALUE[best.move.captured] >= 3
    && !best.board.attackers(best.move.to, other(me)).length
    && (m.last_move || "").slice(2, 4) !== best.move.to)          // not a plain recapture
  , used, {
    kind: "free", eyebrow: "Free material · from your games", title: "Take what your opponent gives you",
    intro: (n, g) => `Your opponent left a piece hanging and you did not take it ${times(n)}, in ${plural(g, "game")}.`,
    example: (hit, played, best) => `**${hit.m.best}** takes the ${NAME[best.move.captured]} for free: nothing can take back on ${best.move.to}.`,
    habit: "At the start of every move, ask: what did my opponent's last move leave undefended?",
    line: "best", rings: (hit) => [hit.best.move.to],
  }));

  // Passed pawns.
  add(patternLesson(all.filter(({ m, me, best }) => m.phase !== "Opening" && isPassedPawnPush(best, me)), used, {
    kind: "passer", eyebrow: "Passed pawns · from your games", title: "Push your passed pawn",
    intro: (n, g) => `The best move was to push a passed pawn ${times(n)}, in ${plural(g, "game")}, and you played something else.`,
    example: (hit) => `**${hit.m.best}**: no enemy pawn can stop this pawn, so every step forward ties down more of your opponent's pieces.`,
    habit: "Passed pawns must be pushed. Count the squares to promotion every time it can move.",
    line: "best", rings: (hit) => [hit.best.move.to],
  }));

  // The king in the endgame.
  const centre = (sq) => Math.max(Math.abs(FILES.indexOf(sq[0]) - 3.5), Math.abs(rankOf(sq) - 4.5));
  add(patternLesson(all.filter(({ m, best }) => m.phase === "Endgame" && best && best.move.piece === "k"
    && centre(best.move.to) < centre(best.move.from)), used, {
    kind: "king-endgame", eyebrow: "Endgames · from your games", title: "Use your king in the endgame",
    intro: (n, g) => `In the endgame, a king move was best ${times(n)}, in ${plural(g, "game")}, and you moved something else.`,
    example: (hit) => `**${hit.m.best}** brings the king forward. With few pieces left, the king is a strong fighter and should head for the centre and the pawns.`,
    habit: "When the queens are off, bring your king toward the centre and the action.",
    line: "best", rings: (hit) => [hit.best.move.to],
  }));

  // King safety: checks against an uncastled king in the middlegame.
  add(patternLesson(all.filter(({ m, me, reply }) => m.phase === "Middlegame" && reply && reply.board.inCheck()
    && "de".includes(kingSquare(reply.board, me)[0]) && Math.abs(rankOf(kingSquare(reply.board, me)) - backRank(me)) <= 1), used, {
    kind: "king-safety", eyebrow: "King safety · from your games", title: "Get your king to safety",
    intro: (n, g) => `Your king stood in the middle and your move allowed a strong check ${times(n)}, in ${plural(g, "game")}.`,
    example: (hit) => `It allowed **${hit.reply.move.san}**. With the king still in the centre, your opponent wins time with every check.`,
    habit: "Castle before the centre opens, and do not open lines in front of your own king.",
    line: "played", rings: (hit) => [kingSquare(load(hit.m.fen), hit.me)],
  }));

  // Opening development: the best move developed a knight or bishop and you did something else.
  add(patternLesson(all.filter(({ m, me, best, played }) => {
    if (m.phase !== "Opening" || !best || !played) return false;
    const develops = "nb".includes(best.move.piece) && rankOf(best.move.from) === backRank(me) && !best.move.captured;
    const wasted = played.move.piece === "q" || (played.move.piece === "p" && "abgh".includes(played.move.from[0]));
    return develops && wasted;
  }), used, {
    kind: "develop", eyebrow: "Openings · from your games", title: "Develop your pieces first",
    intro: (n, g) => `In the opening you moved your queen or a pawn on the wing when a knight or bishop should come out, ${times(n)}, in ${plural(g, "game")}.`,
    example: (hit) => `**${hit.m.best}** brings a new piece into play. Early queen trips and pawn moves on the wing lose time.`,
    habit: "In the first ten moves: knights and bishops out, castle, then connect the rooks.",
    line: "best",
  }));

  // Time trouble.
  const timed = all.filter(({ m }) => m.clock !== null && m.clock !== undefined);
  const rushed = timed.filter(({ m }) => m.clock < 30);
  if (rushed.length >= 3 && rushed.length / Math.max(1, timed.length) >= 0.2) {
    add(patternLesson(rushed, used, {
      kind: "time", eyebrow: "The clock · from your games", title: "Save time for the end",
      intro: (n) => `**${n} of your ${timed.length} mistakes** came with less than 30 seconds on your clock.`,
      example: (hit) => `You had ${hit.m.clock} seconds left. With more time, **${hit.m.best}** is easier to find.`,
      habit: "Play the opening quicker and keep a reserve: about a third of your time for the last part of the game.",
      line: "best",
    }));
  }
  return out.sort((a, b) => b.cost - a.cost);
}

// Lessons and good moves come from your newest games: that is how you play now, and years of games would keep a phone busy for seconds.
export const LATEST = 300;
const latest = (games) => (games.length > LATEST ? games.slice().sort(byDate).slice(0, LATEST) : games);

/** Lessons with boards, drawn from your latest games: the main three, then every other pattern they show. */
export function lessons(all) {
  const games = latest(all);
  if (!games.length) return [];
  const out = [];
  for (const make of [attackLesson, queenLesson, (g) => ownTrapLesson(g) || knownTrapLesson(g)]) {
    try {
      const lesson = make(games);
      if (lesson && lesson.frames.length) out.push(lesson);
    } catch (err) {
      console.warn("Chess Coach lesson skipped:", err && err.message ? err.message : err);
    }
  }
  try {
    out.push(...moreLessons(games, new Set(out.map((l) => l.id).filter(Boolean))));
  } catch (err) {
    console.warn("Chess Coach lessons skipped:", err && err.message ? err.message : err);
  }
  return out;
}

// ------------------------------------------------------- since last time
// What went well in the games that are new since your last visit.

const blunders = (g) => g.mistakes.filter((m) => m.severity === "Blunder").length;
const average = (list, f) => (list.length ? list.reduce((s, x) => s + f(x), 0) / list.length : 0);
const cleanOpening = (g) => !g.mistakes.some((m) => m.phase === "Opening");
const byDate = (a, b) => (b.date || "").localeCompare(a.date || "") || (b.when || "").localeCompare(a.when || "");

/**
 * `seen` is the set of game ids from your last visit, or null on a first look.
 * Returns null when nothing is new.
 */
export function sinceLastTime(games, seen) {
  if (!games.length) return null;
  let fresh, older, firstLook = false;
  if (seen) {
    const had = (g) => seen.has(g.id) || Boolean(g.back);      // back: an old game, analysed in the background (backfill.js)
    fresh = games.filter((g) => !had(g));
    older = games.filter(had);
  } else {
    firstLook = true;
    const sorted = games.slice().sort(byDate);
    fresh = sorted.slice(0, Math.min(5, Math.ceil(sorted.length / 2)));
    older = sorted.slice(fresh.length);
  }
  if (!fresh.length) return null;

  const wins = fresh.filter((g) => g.result === "Win").length;
  const draws = fresh.filter((g) => g.result === "Draw").length;
  const losses = fresh.length - wins - draws;
  const good = [];
  const compare = older.length >= 3;

  const lossNew = average(fresh, (g) => g.avg_loss), lossOld = average(older, (g) => g.avg_loss);
  if (compare && lossOld > 0 && lossNew < lossOld * 0.92) {
    good.push(`You played more accurately: **${Math.round(100 * (1 - lossNew / lossOld))}% less** winning chances lost per move than in your earlier games.`);
  }
  const bNew = average(fresh, blunders), bOld = average(older, blunders);
  if (compare && bNew < bOld - 0.15) {
    good.push(bNew === 0
      ? "**No blunders at all.** Earlier you averaged " + (Math.round(bOld * 10) / 10) + " a game."
      : `Fewer blunders: **${Math.round(bNew * 10) / 10}** a game, down from ${Math.round(bOld * 10) / 10}.`);
  } else if (fresh.length >= 2 && fresh.every((g) => !blunders(g))) {
    good.push("**No blunders** in any of these games.");
  }
  const cNew = fresh.filter(cleanOpening).length;
  if (cNew && (!compare || cNew / fresh.length > older.filter(cleanOpening).length / older.length + 0.1)) {
    good.push(`You came out of the opening without a mistake in **${cNew} of ${fresh.length}** games.`);
  }
  // A weakness that faded: the mistake type that went down most.
  if (compare) {
    const rate = (list, tag) => average(list, (g) => g.mistakes.filter((m) => m.tag === tag).length);
    const tags = [...new Set(older.flatMap((g) => g.mistakes.map((m) => m.tag)))];
    const faded = tags.map((tag) => ({ tag, before: rate(older, tag), now: rate(fresh, tag) }))
      .filter((t) => t.before >= 0.4 && t.now <= t.before / 2)
      .sort((a, b) => (b.before - b.now) - (a.before - a.now))[0];
    if (faded) {
      const per = (x) => (x === 0 ? "none" : `${Math.round(x * 10) / 10} a game`);
      good.push(`**${faded.tag}** is fading: ${per(faded.before)} before, ${per(faded.now)} now.`);
    }
  }
  const conversions = fresh.filter((g) => g.result === "Win" && g.mistakes.length <= 1).length;
  if (conversions) good.push(`**${plural(conversions, "clean win")}**, with at most one mistake.`);
  if (!good.length && wins) good.push(`You won **${plural(wins, "game")}**. Keep it up.`);
  if (!good.length) good.push("You kept playing and importing. Every game here becomes training.");

  // The best game: wins first, then the fewest winning chances lost per move.
  const bestGame = fresh.slice().sort((a, b) => points(b) - points(a) || a.avg_loss - b.avg_loss)[0];
  let board = null;
  const moves = gameMoves(bestGame);
  if (moves.length) {
    const me = colourOf(bestGame);
    const ending = load(moves[moves.length - 1].after);
    const mate = ending && ending.isCheckmate();
    // What to show: the mate when you gave one, else the move that won you the
    // most material (counted after the reply), else the last moves.
    let at = -1, gain = 0;
    if (!(mate && bestGame.result === "Win")) {
      const bad = new Set(bestGame.mistakes.map((m) => m.fen));
      const lead = (fen) => { const b = load(fen); return b ? balance(b, me) : 0; };
      moves.forEach((m, i) => {
        if (m.color !== me || bad.has(m.before)) return;
        const won = lead((moves[i + 1] || m).after) - lead(m.before);
        if (won >= 2 && won >= gain) { at = i; gain = won; }
      });
    }
    const from = at >= 0 ? Math.max(0, at - 1) : Math.max(0, moves.length - 3);
    const ucis = moves.slice(from, from + 3).map((m) => m.uci);
    const last = from + ucis.length === moves.length;
    const decorate = (b, i) => {
      const rings = impactRings(b, i);
      if (i === ucis.length && last && mate) rings.push({ square: kingSquare(b, b.turn()), color: INK.played });
      return { arrows: [], rings };
    };
    const word = bestGame.result === "Win" ? "win" : bestGame.result === "Draw" ? "draw" : "game";
    const took = at >= 0 ? moves[at].captured : "";
    const won = at >= 0 && moves[at].promotion ? `your pawn became a ${NAME[moves[at].promotion]}` : took === "q" ? "you won the queen" : took === "r" && gain >= 4 ? "you won a rook"
      : took && took !== "p" && gain >= 3 ? "you won a piece" : "you won material";
    board = {
      orientation: me,
      key: bestGame.key,
      title: `Your best ${word}: against ${bestGame.opponent}`,
      caption: `${bestGame.mistakes.length ? plural(bestGame.mistakes.length, "mistake") : "No mistakes"} in ${plural(bestGame.moves, "move")}${mate && bestGame.result === "Win" ? ", finished with mate" : ""}.`,
      frames: frames(moves[from].before, ucis, me, [
        at >= 0 ? `Move ${Math.floor(at / 2) + 1}: ${won}.` : "The last moves of the game.",
      ], decorate),
    };
  }
  return { firstLook, count: fresh.length, wins, draws, losses, good: good.slice(0, 4), board };
}

// ---------------------------------------------------- good moves of the day
// Moves you played well that match what your puzzles train. Every puzzle and
// every move you played is sorted into the same themes (a fork, a pin, taking
// a loose piece, saving a piece under attack, ...). The good moves of the day
// are your own moves in the themes you have practised, never plain mates. The
// page then has the engine confirm each one before it is shown.

export const THEMES = {
  fork: { name: "forks", one: "a fork" },
  pin: { name: "pins and skewers", one: "a pin or skewer" },
  free: { name: "taking loose pieces", one: "taking a loose piece" },
  defend: { name: "saving pieces under attack", one: "saving a piece under attack" },
  queens: { name: "trading queens", one: "a queen trade" },
  passer: { name: "passed pawns", one: "pushing a passed pawn" },
  king: { name: "the king in the endgame", one: "an active king" },
  develop: { name: "developing your pieces", one: "developing a piece" },
};

/**
 * The theme of a move (UCI or SAN): {theme, text, targets} or null. `phase` is
 * Opening, Middlegame or Endgame; `lastUci` is the opponent's move just before.
 */
export function moveTheme(fen, move, me, phase, lastUci = "") {
  const made = play(fen, move);
  if (!made) return null;
  const m = made.move, after = made.board;
  if (after.isCheckmate()) return null;                      // mates are not a lesson
  const fork = forkOf(made);
  if (fork) {
    const named = fork.targets.map((p) => (p.type === "k" ? "the king" : `the ${NAME[p.type]} on ${p.square}`));
    return { theme: "fork", targets: fork.targets.map((p) => p.square),
      text: `your ${NAME[fork.piece]} attacks ${named.slice(0, -1).join(", ")} and ${named[named.length - 1]} at once` };
  }
  const line = lineTactic(made);
  if (line) {
    return { theme: "pin", targets: [line.front.square, line.back.square],
      text: line.kind === "pin"
        ? `it pins the ${NAME[line.front.type]} to the ${NAME[line.back.type]} behind it`
        : `it skewers the ${NAME[line.front.type]}, and the ${NAME[line.back.type]} behind it falls` };
  }
  if (m.captured === "q" && m.piece === "q") {
    return { theme: "queens", targets: [m.to], text: "the queens come off the board" };
  }
  if (m.captured && VALUE[m.captured] >= 3 && !after.attackers(m.to, other(me)).length
      && lastUci.slice(2, 4) !== m.to) {
    return { theme: "free", targets: [m.to], text: `you take the ${NAME[m.captured]} for free: nothing can take back on ${m.to}` };
  }
  // Saving a piece: it could be won where it stood, and now nothing attacks it.
  if (VALUE[m.piece] >= 3 && !m.captured && !after.attackers(m.to, other(me)).length && risk(load(fen), m.from)) {
    return { theme: "defend", targets: [m.to], text: `your ${NAME[m.piece]} was under attack on ${m.from}, and you moved it to safety` };
  }
  if (phase !== "Opening" && isPassedPawnPush(made, me)) {
    return { theme: "passer", targets: [m.to], text: "you push your passed pawn, and no enemy pawn can stop it" };
  }
  const centre = (sq) => Math.max(Math.abs(FILES.indexOf(sq[0]) - 3.5), Math.abs(rankOf(sq) - 4.5));
  if (phase === "Endgame" && m.piece === "k" && centre(m.to) < centre(m.from)) {
    return { theme: "king", targets: [m.to], text: "your king walks toward the centre, where it fights in the endgame" };
  }
  if (phase === "Opening" && "nb".includes(m.piece) && rankOf(m.from) === backRank(me) && !m.captured) {
    return { theme: "develop", targets: [m.to], text: `your ${NAME[m.piece]} comes into play` };
  }
  return null;
}

const phaseOfFen = (fen) => {
  const [placement, , , , , full] = fen.split(" ");
  if (Number(full) <= 10) return "Opening";
  return (placement.match(/[nbrq]/gi) || []).length <= 6 ? "Endgame" : "Middlegame";
};

/**
 * Themes you practised in puzzles, with counts, from the puzzles you tried
 * (or, before any, from all your puzzles). {counts, tried: boolean}.
 */
export function practisedThemes(games) {
  const mistakes = latest(games).flatMap((g) => g.mistakes.map((m) => ({ m, me: colourOf(g) })));
  const tried = mistakes.filter((x) => x.m.seen);
  const pool = tried.length ? tried : mistakes;
  const counts = {};
  for (const { m, me } of pool) {
    const t = moveTheme(m.fen, m.best, me, m.phase, m.last_move || "");
    if (t) counts[t.theme] = (counts[t.theme] || 0) + 1;
  }
  return { counts, tried: tried.length > 0 };
}

function seeded(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
}

/**
 * Your moves in the themes you practised, for the engine to confirm. New
 * games first, then a daily shuffle weighted toward the themes you practised
 * most, at most two of one theme in a row. Each: {key, game, ply, uci, san,
 * before, theme, text, targets, practised}.
 */
export function goodMoveCandidates(games, day, skip = new Set(), limit = 24, prefer = new Set()) {
  const { counts } = practisedThemes(games);
  if (!Object.keys(counts).length) return [];
  const found = [];
  for (const game of games.slice().sort(byDate).slice(0, 60)) {
    const me = colourOf(game);
    const moves = gameMoves(game);
    moves.forEach((move, ply) => {
      if (move.color !== me || ply < 4) return;
      const key = `${game.id}.${ply}`;
      if (skip.has(key)) return;
      const t = moveTheme(move.before, move.uci, me, phaseOfFen(move.before), ply ? moves[ply - 1].uci : "");
      if (t && counts[t.theme]) {
        found.push({ key, game, ply, uci: move.uci, san: move.san, before: move.before, ...t, practised: counts[t.theme] });
      }
    });
  }
  const rand = seeded(day);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const keyed = found.map((c) => ({ c, k: (prefer.has(c.game.id) ? -10 : 0) - 2 * (c.practised / total) + rand() * 1.5 }))
    .sort((a, b) => a.k - b.k);
  const out = [], count = {};
  for (const { c } of keyed) {
    if ((count[c.theme] || 0) >= 2 && keyed.some((x) => !count[x.c.theme])) continue;
    count[c.theme] = (count[c.theme] || 0) + 1;
    out.push(c);
    if (out.length >= limit) break;
  }
  return out;
}

export function goodMoveBoard(c, badge) {
  const me = colourOf(c.game);
  const moves = gameMoves(c.game);
  const ucis = moves.slice(c.ply, c.ply + 3).map((m) => m.uci);
  const decorate = (b, i) => {
    const arrows = [];
    if (i === 0) {
      arrows.push(arrow(c.uci, INK.best, { label: "1" }));
      if (badge) arrows.push({ badge: c.uci.slice(2, 4), icon: badge.icon, color: badge.color });
    }
    const rings = i === 1 ? c.targets.filter(Boolean).map((sq) => ({ square: sq, color: INK.played })) : [];
    if (i === 1 && badge) arrows.push({ from: c.uci.slice(0, 2), to: c.uci.slice(2, 4), color: INK.best, label: "1" },
      { badge: c.uci.slice(2, 4), icon: badge.icon, color: badge.color });
    return { arrows, rings: rings.concat(impactRings(b, i)) };
  };
  const move = Number(c.before.split(" ")[5]);
  return {
    orientation: me,
    title: `${move}${me === "w" ? "." : "…"} ${c.san} against ${c.game.opponent}`,
    motif: c.theme,
    practised: c.practised,
    frames: frames(c.before, ucis, me, [
      `Your move in the game, **${c.san}** (green).`,
      `**${c.san}**: ${cap(c.text)}.${badge ? ` The engine rates it **${badge.name.toLowerCase()}**.` : ""}`,
    ], decorate),
  };
}

// ------------------------------------------------------------------ news
// A game from a live broadcast, cut down to its turning point: the mistake, and
// the move that punished it, as a board to step through. The broadcast's PGN
// carries an engine score after every move, so nothing is searched here.

const surname = (name) => String(name || "").split(",")[0].trim().split(" ")[0] || "The player";

// Captions are written as "your" and "their"; here the players have names.
const names = (text, hero, villain) => text
  .replace(/\bYou castle\b/g, `${hero} castles`).replace(/\bThey castle\b/g, `${villain} castles`)
  .replace(/\bYour\b/g, `${hero}'s`).replace(/\byour\b/g, `${hero}'s`)
  .replace(/\bTheir\b/g, `${villain}'s`).replace(/\btheir\b/g, `${villain}'s`);

// Lichess can put several comments after one move; chess.js wants one.
const firstGame = (pgn) => String(pgn || "").split(/\n\s*\n(?=\[Event )/)[0].replace(/\}\s*\{/g, " ");

/**
 * The game being played right now, from a broadcast round's PGN: the last few
 * moves as a board that opens on the newest one. Null if it cannot be read.
 */
export function liveGame(pgn, last = 10) {
  let game;
  try { game = replay(firstGame(pgn), { notes: true }); } catch (err) { return null; }
  const { headers: head, moves } = game;
  const white = surname(head.White), black = surname(head.Black);
  const result = head.Result && head.Result !== "*" ? head.Result.replace("1/2-1/2", "½-½") : "";
  const base = { white, black, result, plies: moves.length, opening: head.Opening || "",
    url: head.GameURL || head.BroadcastURL || "" };
  if (!moves.length) return { ...base, board: null, clocks: {}, toMove: "w" };
  const clocks = {};
  for (const m of moves) {
    const found = /%clk\s+([\d:]+)/.exec(m.note);
    if (found) clocks[m.color] = found[1].replace(/^0:/, "");
  }
  const from = Math.max(0, moves.length - last);
  const shown = frames(moves[from].before, moves.slice(from).map((m) => m.from + m.to + (m.promotion || "")), "w",
    [from ? `The position ${last} moves ago. Step forward to catch up.` : "The starting position."]);
  for (let i = 1; i < shown.length; i++) shown[i].caption = names(shown[i].caption, white, black);
  return { ...base, clocks, toMove: other(moves[moves.length - 1].color),
    move: Math.ceil(moves.length / 2), board: { orientation: "w", frames: shown } };
}

/** The first game of a broadcast round's PGN, as a board at its turning point; null if it cannot be read. */
export function featuredGame(pgn) {
  let game;
  try { game = replay(firstGame(pgn), { notes: true }); } catch (err) { return null; }
  const { headers: head, moves } = game;
  if (moves.length < 8) return null;
  // The score after each move, in pawns, from White's side. A mate counts as ten.
  const scores = moves.map((m) => {
    const found = /%eval\s+(#?)(-?[\d.]+)/.exec(m.note);
    if (!found) return null;
    return found[1] ? (Number(found[2]) < 0 ? -10 : 10) : Math.max(-10, Math.min(10, Number(found[2])));
  });
  const white = surname(head.White), black = surname(head.Black);
  const result = head.Result || "*";
  const winner = result === "1-0" ? "w" : result === "0-1" ? "b" : null;

  // The turning point: the move that gave away the most, by the loser if there is one.
  let at = -1, worst = 0.6;
  for (let i = 1; i < moves.length - 1; i++) {
    if (scores[i] === null || scores[i - 1] === null) continue;
    const mover = moves[i].color;
    if (winner && mover === winner) continue;
    const lost = (scores[i - 1] - scores[i]) * (mover === "w" ? 1 : -1);
    if (lost > worst) { worst = lost; at = i; }
  }
  const title = `${white} ${result === "1/2-1/2" ? "½-½" : result} ${black}`;
  const facts = [head.Opening, `${Math.ceil(moves.length / 2)} moves`].filter(Boolean).join(" · ");

  if (at < 0) {
    // No real mistake: show how the game ended.
    const from = Math.max(0, moves.length - 6), me = moves[moves.length - 1].color;
    const hero = me === "w" ? white : black, villain = me === "w" ? black : white;
    const shown = frames(moves[from].before, moves.slice(from).map((m) => m.from + m.to + (m.promotion || "")), me,
      [`A steady game: neither side made a real mistake. Here are the last moves.`]);
    for (const f of shown) f.caption = names(f.caption, hero, villain);
    return { title, facts, url: head.GameURL || head.BroadcastURL || "", quiet: true,
      board: { orientation: "w", frames: shown } };
  }
  const slip = moves[at], heroColour = other(slip.color);
  const hero = heroColour === "w" ? white : black, villain = heroColour === "w" ? black : white;
  const number = Math.floor(at / 2) + 1;
  const line = moves.slice(at + 1, at + 6).map((m) => m.from + m.to + (m.promotion || ""));
  const shown = frames(slip.after, line, heroColour, [
    `**${villain} has just played ${number}${slip.color === "w" ? "." : "…"} ${slip.san}**, and the engine's score swings by `
      + `**${worst.toFixed(1)} pawns**. ${hero} to move: what would you play? Press › to see what ${hero} did.`,
  ]);
  shown[0].last = [slip.from, slip.to];
  for (let i = 1; i < shown.length; i++) shown[i].caption = names(shown[i].caption, hero, villain);
  return { title, facts, url: head.GameURL || head.BroadcastURL || "", quiet: false, hero, villain,
    moment: `Move ${number}`, board: { orientation: heroColour, frames: shown } };
}
