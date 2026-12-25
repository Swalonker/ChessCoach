// Which pawn structure is on the board, and when a game "has" one. Used by the plans course
// (planspath.js) to find a structure in your own games, and by tools/plancount/count.mjs to count
// them in Lichess games: one definition for both, so the numbers in the course are about exactly
// what the page shows.
//
// A structure is told by the pawns alone, seen from its owner: the side whose pawns give it
// its name (the isolated pawn, the minority on the queenside, the head of the chain).
//   own / their   what each side's pawns must look like, squares as the owner sees them:
//     "d4"   a pawn stands on d4
//     "!c"   no pawn on the c-file
//     "e67"  there is a pawn on the e-file, and all of them stand on the 6th or 7th rank
// When Black is the owner the board is turned round first, so "d4" is then Black's pawn on d5.

export const SHAPES = {
  iqp: { own: "d4 !c !e", their: "!d !c e67" },
  carlsbad: { own: "d4 !c e23", their: "d5 !e c67" },
  french: { own: "d4 e5", their: "d5 e6" },
  kid: { own: "d5 e4", their: "d6 e5" },
  maroczy: { own: "c4 e4 !d", their: "!c d67 e67" },
  dragon: { own: "e4 !d c23", their: "!c d67 e7 g6" },
  italian: { own: "e4 d3 c23", their: "e5 d6 c67" },
  nimzo: { own: "c3 c4 !b d45", their: "" },
  caro: { own: "d4 !e", their: "c6 e6 !d" },
  hanging: { own: "c4 d4 !b !e", their: "!c !d e67 b67" },
  scheveningen: { own: "e4 !d c23", their: "!c d6 e6" },
  hole: { own: "e4 !d c23", their: "!c d6 e5" },
};

// The same on both sides: counted once, with White as the owner.
const BOTH = new Set(["italian"]);

const tests = Object.fromEntries(Object.entries(SHAPES).map(([id, s]) => [id, { own: parse(s.own), their: parse(s.their) }]));
function parse(text) {
  return text.split(" ").filter(Boolean).map((t) => {
    if (t[0] === "!") return { file: t.charCodeAt(1) - 97, none: true };
    const file = t.charCodeAt(0) - 97, ranks = [...t.slice(1)].reduce((m, r) => m | (1 << Number(r)), 0);
    return { file, ranks, only: t.length > 2 };
  });
}
const holds = (files, list) => list.every((t) => (t.none ? !files[t.file] : t.only ? files[t.file] && !(files[t.file] & ~t.ranks) : files[t.file] & t.ranks));

/**
 * The pawns of a position: { w, b }, each eight numbers (files a to h) with bit r set for a pawn on rank r.
 * `fen` may be the whole FEN or its first part.
 */
export function pawnsOf(fen) {
  const w = [0, 0, 0, 0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0, 0, 0, 0];
  let rank = 8, file = 0;
  for (let i = 0; i < fen.length; i++) {
    const c = fen.charCodeAt(i);
    if (c === 32) break;
    if (c === 47) { rank -= 1; file = 0; } else if (c < 58) file += c - 48;
    else { if (c === 80) w[file] |= 1 << rank; else if (c === 112) b[file] |= 1 << rank; file += 1; }
  }
  return { w, b };
}
// The pawns as the other side sees them: rank r becomes 9 - r.
const turned = (files) => files.map((m) => { let out = 0; for (let r = 1; r <= 8; r++) if (m & (1 << r)) out |= 1 << (9 - r); return out; });

/** The structures of a position: [{ id, owner: "w" | "b" }]. `pawns` = pawnsOf(fen), or a FEN. */
export function shapesOf(pawns) {
  const p = typeof pawns === "string" ? pawnsOf(pawns) : pawns, found = [];
  let tw = null, tb = null;
  for (const id in tests) {
    const t = tests[id];
    if (holds(p.w, t.own) && holds(p.b, t.their)) { found.push({ id, owner: "w" }); if (BOTH.has(id)) continue; }
    if (BOTH.has(id)) continue;
    tw = tw || turned(p.w); tb = tb || turned(p.b);
    if (holds(tb, t.own) && holds(tw, t.their)) found.push({ id, owner: "b" });
  }
  return found;
}
/** A square as the owner sees it: for Black the board is turned round. */
export const seenBy = (square, owner) => (owner === "b" ? square[0] + (9 - Number(square[1])) : square);

// ---- A structure in a game
// A game has a structure when its pawns show it for LONG half-moves or more somewhere between
// half-move FIRST and half-move LAST (move 8 to move 35).
export const FIRST = 16, LAST = 70, LONG = 10;

/** The keys ("iqp:w") of the structures of a position. */
export const keysOf = (fen) => shapesOf(pawnsOf(fen)).map((s) => `${s.id}:${s.owner}`);

/**
 * The first long enough stretch of every structure in a game. on[k] = the keys after k half-moves
 * (k from 1 to n). Gives [{ key, from, to }]: it stood from half-move `from` to half-move `to`.
 */
export function runs(on, n) {
  const found = [], seen = new Set();
  for (let k = 1; k <= n; k++) for (const key of on[k]) {
    if (seen.has(key) || (k > 1 && on[k - 1].includes(key))) continue;
    let e = k;
    while (e + 1 <= n && on[e + 1].includes(key)) e += 1;
    if (Math.min(e, LAST) - Math.max(k, FIRST) + 1 < LONG) continue;
    seen.add(key);
    found.push({ key, from: k, to: e });
  }
  return found;
}
/** A pawn move as its structure's owner would write it: for Black the ranks are turned round ("d4" becomes "d5"). */
export const asOwner = (san, owner) => { const move = san.replace(/[+#]|=./g, ""); return owner === "b" ? move.replace(/\d/g, (d) => 9 - Number(d)) : move; };

/**
 * The pawn moves of both sides while a structure stood, and the one that ended it, each once:
 * { own: Set, their: Set } in the owner's writing. sans = the game's moves, run = one of runs().
 */
export function pawnMoves(sans, run) {
  const owner = run.key.split(":")[1], played = { own: new Set(), their: new Set() };
  for (let p = run.from + 1; p <= Math.min(run.to + 1, sans.length); p++) {
    const san = sans[p - 1];
    if (san.charCodeAt(0) < 97) continue;
    played[(p % 2 === 1) === (owner === "w") ? "own" : "their"].add(asOwner(san, owner));
  }
  return played;
}

/** Which squares each side's pawns attack: { e5: "w", d5: "b", c4: "wb" }. */
export function pawnCover(fen) {
  const p = pawnsOf(fen), out = {};
  for (const [side, files] of [["w", p.w], ["b", p.b]]) files.forEach((ranks, f) => {
    for (let r = 2; r <= 7; r++) if (ranks & (1 << r)) for (const g of [f - 1, f + 1]) {
      if (g < 0 || g > 7) continue;
      const sq = "abcdefgh"[g] + (r + (side === "w" ? 1 : -1));
      if (!(out[sq] || "").includes(side)) out[sq] = (out[sq] || "") + side;
    }
  });
  return out;
}
