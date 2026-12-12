// Quest: the campaign. Twelve levels, from beginner to full engine strength.
//
// A level holds one lesson per tactic (the idea on a board, puzzles rated for
// that level, then a game against that tactic's character), a mini-boss after
// the first three lessons and a boss at the end. Lessons earn points; points
// open the mini-boss and the boss; beating the boss opens the next level.
//
// Characters give you the coach's alerts (attack chances, danger) with hints
// and retries. A mini-boss gives the alert alone: no hint, and your move
// stands. A boss gives no help at all.
//
// This module is the data and the bookkeeping (localStorage chess-coach.quest,
// which the account sync picks up like every chess-coach.* key). The pages are
// in app.js. Puzzles come from puzzles/<theme>-<level>.json, built from the
// Lichess open puzzle database (CC0) by tools/build_puzzles.py.

export const QUEST_KEY = "chess-coach.quest";
const SEEN_KEY = "chess-coach.quest-seen";
const V = "20261211t";

export const LEVELS = 12;
export const LESSON_PUZZLES = 6;
export const PUZZLE_CLEAN = 10, PUZZLE_HELPED = 5;      // points per puzzle
export const GAME_WIN = 40, GAME_DRAW = 20, GAME_LOSS = 5, ALERT_BONUS = 5;
export const LESSON_MAX = LESSON_PUZZLES * PUZZLE_CLEAN + GAME_WIN;   // 100
export const MINI_AT = 200, BOSS_AT = 400;              // points that open them
export const BASICS = 1;                                // the level that teaches the tactics one by one
export const HALF = 3;                                  // lessons before the mini-boss

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** The rating a level is built around: its puzzles and its opponents. */
export const levelRating = (n) => 600 + 200 * (n - 1);

export const LEVEL_NAMES = ["Basics", "Novice", "Learner", "Improver", "Club player", "Strong club player",
  "Tournament player", "Expert", "Candidate master", "Master", "Grandmaster", "Legend"];

// The cast is Sebastian's: his portraits and the names on their banners.
// art/<id>.webp is the whole card, art/<id>-s.webp the face for small spots.
const MINIS = [["speed-demon", "The Speed Demon"], ["blitz-phenom", "The Blitz Phenom"], ["time-master", "The Time Master"],
  ["tactical-phenom", "The Tactical Phenom"], ["gambit-duchess", "The Gambit Duchess"], ["blitz-emperor", "The Blitz Emperor"],
  ["maestro-of-chaos", "The Maestro of Chaos"], ["hyper-modern-rebel", "The Hyper-Modern Rebel"], ["sandstorm", "The Sandstorm"],
  ["tactical-pharaoh", "The Tactical Pharaoh"], ["mathematician", "The Mathematician"], ["calculation-machine", "The Calculation Machine"]];
const BOSSES = [["storm-bringer", "The Storm Bringer"], ["unorthodox-general", "The Unorthodox General"], ["iron-veteran", "The Iron Veteran"],
  ["chess-tiger", "The Chess Tiger"], ["strategic-architect", "The Strategic Architect"], ["tactical-maestro", "The Tactical Maestro"],
  ["silent-dragon", "The Silent Dragon"], ["silent-assassin", "The Silent Assassin"], ["theory-king", "The Theory King"],
  ["endgame-wizard", "The Endgame Wizard"], ["endgame-sage", "The Endgame Sage"], ["grandmaster-queen", "The Grandmaster Queen"]];

const G = "#2e9e5b", R = "#c94f4f";     // the move, what it hits

/**
 * The tactics, in lesson order. `theme` names the puzzle pack (a Lichess theme),
 * `motif` is the coaching engine's key for the same idea, `who` the characters
 * you play after the lesson (levels 1-4, 5-8, 9-12). `frames` is the
 * example on the lesson page (see miniBoard in app.js).
 */
export const TACTICS = [
  {
    id: "fork", name: "Fork", theme: "fork", motif: "fork",
    who: [{ id: "trickster", name: "The Trickster" }, { id: "gambit-rogue", name: "The Gambit Rogue" }, { id: "silent-calculator", name: "The Silent Calculator" }],
    idea: "One piece attacks two things at once. Your opponent can only save one.",
    frames: [
      { fen: "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", label: "Start", caption: "The knight can reach a square that hits the king **and** the rook.",
        arrows: [{ from: "d5", to: "c7", color: G }] },
      { fen: "r3k3/2N5/8/8/8/8/8/4K3 b - - 1 1", label: "Nc7+", last: ["d5", "c7"], caption: "**Fork.** Check, and the rook is attacked too.",
        arrows: [{ from: "c7", to: "e8", color: R }, { from: "c7", to: "a8", color: R }] },
      { fen: "r7/2N2k2/8/8/8/8/8/4K3 w - - 2 2", label: "Kf7", last: ["e8", "f7"], caption: "The king has to move. The rook is left behind.",
        arrows: [{ from: "c7", to: "a8", color: G }] },
      { fen: "N7/5k2/8/8/8/8/8/4K3 b - - 0 2", label: "Nxa8", last: ["c7", "a8"], caption: "A whole rook won." },
    ],
  },
  {
    id: "pin", name: "Pin", theme: "pin", motif: "pin",
    who: [{ id: "ice-queen", name: "The Ice Queen" }, { id: "silent-tactician", name: "The Silent Tactician" }, { id: "positional-queen", name: "The Positional Queen" }],
    idea: "A pinned piece cannot move, because something more valuable stands behind it. Attack it again and it is lost.",
    frames: [
      { fen: "4k3/5ppp/2n5/8/3P4/8/5PPP/5BK1 w - - 0 1", label: "Start", caption: "The knight stands in front of its king.",
        arrows: [{ from: "f1", to: "b5", color: G }] },
      { fen: "4k3/5ppp/2n5/1B6/3P4/8/5PPP/6K1 b - - 1 1", label: "Bb5", last: ["f1", "b5"], caption: "**Pin.** The knight may not move: the king is behind it.",
        arrows: [{ from: "b5", to: "e8", color: R }], rings: [{ square: "c6", color: R }] },
      { fen: "8/3k1ppp/2n5/1B6/3P4/8/5PPP/6K1 w - - 2 2", label: "Kd7", last: ["e8", "d7"], caption: "The king defends the knight, but the pin stays.",
        arrows: [{ from: "d4", to: "d5", color: G }] },
      { fen: "8/3k1ppp/2n5/1B1P4/8/8/5PPP/6K1 b - - 0 2", label: "d5", last: ["d4", "d5"], caption: "Attack the pinned piece with a pawn. It cannot run away.",
        arrows: [{ from: "d5", to: "c6", color: R }] },
      { fen: "8/5ppp/2nk4/1B1P4/8/8/5PPP/6K1 w - - 1 3", label: "Kd6", last: ["d7", "d6"], caption: "Nothing helps.",
        arrows: [{ from: "d5", to: "c6", color: G }] },
      { fen: "8/5ppp/2Pk4/1B6/8/8/5PPP/6K1 b - - 0 3", label: "dxc6", last: ["d5", "c6"], caption: "A knight won for nothing." },
    ],
  },
  {
    id: "skewer", name: "Skewer", theme: "skewer", motif: "skewer",
    who: [{ id: "lightning-prodigy", name: "The Lightning Prodigy" }, { id: "phoenix-prodigy", name: "The Phoenix Prodigy" }, { id: "desert-oracle", name: "The Desert Oracle" }],
    idea: "A pin turned around: the valuable piece stands in front. It has to step aside, and the piece behind it falls.",
    frames: [
      { fen: "r7/8/8/3k4/8/8/8/5BK1 w - - 0 1", label: "Start", caption: "King and rook stand on the same diagonal.",
        arrows: [{ from: "f1", to: "g2", color: G }] },
      { fen: "r7/8/8/3k4/8/8/6B1/6K1 b - - 1 1", label: "Bg2+", last: ["f1", "g2"], caption: "**Skewer.** Check: the king must leave the line.",
        arrows: [{ from: "g2", to: "a8", color: R }] },
      { fen: "r7/8/3k4/8/8/8/6B1/6K1 w - - 2 2", label: "Kd6", last: ["d5", "d6"], caption: "Now the rook behind it is open.",
        arrows: [{ from: "g2", to: "a8", color: G }] },
      { fen: "B7/8/3k4/8/8/8/8/6K1 b - - 0 2", label: "Bxa8", last: ["g2", "a8"], caption: "The rook is won." },
    ],
  },
  {
    id: "discovered", name: "Discovered attack", theme: "discoveredAttack", motif: "discoveredAttack",
    who: [{ id: "stealth-maestro", name: "The Stealth Maestro" }, { id: "bullet-ace", name: "The Bullet Ace" }, { id: "rook-general", name: "The Rook General" }],
    idea: "Move one piece away and the piece behind it attacks. The piece that moved gets a free move: use it for a second threat.",
    frames: [
      { fen: "4k3/1rp2ppp/8/8/4N3/8/5PPP/4R1K1 w - - 0 1", label: "Start", caption: "The rook looks at the king, but its own knight is in the way.",
        arrows: [{ from: "e4", to: "c5", color: G }] },
      { fen: "4k3/1rp2ppp/8/2N5/8/8/5PPP/4R1K1 b - - 1 1", label: "Nc5+", last: ["e4", "c5"], caption: "**Discovered check** from the rook, and the knight hits the other rook.",
        arrows: [{ from: "e1", to: "e8", color: R }, { from: "c5", to: "b7", color: R }] },
      { fen: "5k2/1rp2ppp/8/2N5/8/8/5PPP/4R1K1 w - - 2 2", label: "Kf8", last: ["e8", "f8"], caption: "The king has to answer the check first.",
        arrows: [{ from: "c5", to: "b7", color: G }] },
      { fen: "5k2/1Np2ppp/8/8/8/8/5PPP/4R1K1 b - - 0 2", label: "Nxb7", last: ["c5", "b7"], caption: "The rook is won." },
    ],
  },
  {
    id: "backrank", name: "Back-rank mate", theme: "backRankMate", motif: "backRankMate",
    who: [{ id: "counterstriker", name: "The Counterstriker" }, { id: "knight-prodigy", name: "The Knight Prodigy" }, { id: "iron-defender", name: "The Iron Defender" }],
    idea: "A king shut in behind its own pawns has no way out. A rook or queen on the back rank is mate.",
    frames: [
      { fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", label: "Start", caption: "The king's own pawns take away every escape square.",
        arrows: [{ from: "d1", to: "d8", color: G }], rings: [{ square: "f7", color: R }, { square: "g7", color: R }, { square: "h7", color: R }] },
      { fen: "3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1", label: "Rd8#", last: ["d1", "d8"], caption: "**Checkmate.** Nothing can block, and the king cannot step up.",
        arrows: [{ from: "d8", to: "g8", color: R }] },
    ],
  },
  {
    id: "trapped", name: "Trapped piece", theme: "trappedPiece", motif: "trappedPiece",
    who: [{ id: "unbreakable-wall", name: "The Unbreakable Wall" }, { id: "sacrifice-artist", name: "The Sacrifice Artist" }, { id: "endgame-empress", name: "The Endgame Empress" }],
    idea: "A piece with no safe square to go to is lost as soon as you attack it.",
    frames: [
      { fen: "6k1/1p3ppp/2p5/n7/8/8/PP2BPPP/6K1 w - - 0 1", label: "Start", caption: "The knight on the edge has no safe square: its own pawns and your pieces cover them all.",
        arrows: [{ from: "b2", to: "b4", color: G }], rings: [{ square: "b3", color: R }, { square: "c4", color: R }] },
      { fen: "6k1/1p3ppp/2p5/n7/1P6/8/P3BPPP/6K1 b - - 0 1", label: "b4", last: ["b2", "b4"], caption: "**Trapped.** Attack it with a pawn. It has nowhere to go.",
        arrows: [{ from: "b4", to: "a5", color: R }] },
      { fen: "6k1/5ppp/2p5/np6/1P6/8/P3BPPP/6K1 w - b6 0 2", label: "b5", last: ["b7", "b5"], caption: "No move saves it.",
        arrows: [{ from: "b4", to: "a5", color: G }] },
      { fen: "6k1/5ppp/2p5/Pp6/8/8/P3BPPP/6K1 b - - 0 2", label: "bxa5", last: ["b4", "a5"], caption: "A knight for a pawn." },
    ],
  },
];

export const tactic = (id) => TACTICS.find((t) => t.id === id) || null;

/** The coach who explains each lesson, and the champion who hands out the medals. */
export const GUIDE = { id: "theory-professor", name: "The Theory Professor" };
export const HOST = { id: "old-champion", name: "The Old Champion" };
// Portraits not in the cast yet: speed-racer (a second card named "The Speed Demon"), old-guard.

/**
 * Who you meet at a level. Each tactic has three characters, a new one every
 * four levels, and they get stronger with every level. Bosses are stronger than
 * the level itself.
 */
export function cast(level) {
  const base = levelRating(level), tier = Math.min(2, Math.floor((level - 1) / 4));
  return {
    lessons: TACTICS.map((t, i) => ({ kind: "character", id: t.who[tier].id, name: t.who[tier].name,
      elo: Math.max(600, base - 100 + 40 * i), tactic: t.id })),
    mini: { kind: "mini", id: MINIS[level - 1][0], name: MINIS[level - 1][1], elo: base + 100 },
    boss: { kind: "boss", id: BOSSES[level - 1][0], name: BOSSES[level - 1][1], elo: base + 200 },
  };
}

// ---------------------------------------------------------------- progress
// { v, start, cells: { "5.fork": { p, g, won } }, mini: { "5": { won, tries } }, boss: { ... } }

export function loadQuest() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(QUEST_KEY)); } catch (err) { saved = null; }
  const q = saved && typeof saved === "object" ? saved : {};
  return { v: 1, start: q.start || null, cells: q.cells || {}, mini: q.mini || {}, boss: q.boss || {}, at: q.at || null };
}

export function saveQuest(q) {
  try { localStorage.setItem(QUEST_KEY, JSON.stringify(q)); } catch (err) { /* a convenience only */ }
}

/** The level to suggest to a player of this rating (null: unknown, start at the bottom). */
export function suggestLevel(rating) {
  if (!rating) return 1;
  return clamp(Math.floor((rating - 700) / 200) + 1, 1, LEVELS - 2);
}

export const cellOf = (q, level, id) => q.cells[`${level}.${id}`] || {};
export const lessonPoints = (q, level, id) => { const c = cellOf(q, level, id); return (c.p || 0) + (c.g || 0); };
export const levelPoints = (q, level) => TACTICS.reduce((a, t) => a + lessonPoints(q, level, t.id), 0);
export const firstHalfPoints = (q, level) => TACTICS.slice(0, HALF).reduce((a, t) => a + lessonPoints(q, level, t.id), 0);
export const miniBeaten = (q, level) => Boolean(q.mini[level] && q.mini[level].won);
export const bossBeaten = (q, level) => Boolean(q.boss[level] && q.boss[level].won);

/** A level is open when you started at or above it, or beat the boss before it. */
export const levelOpen = (q, level) => level <= (q.start || 1) || bossBeaten(q, level - 1);
/** The highest level you can play. */
export function frontier(q) {
  let n = q.start || 1;
  while (n < LEVELS && bossBeaten(q, n)) n += 1;
  return n;
}
/** The second half of a level waits for the mini-boss. */
export const lessonOpen = (q, level, index) => levelOpen(q, level) && (index < HALF || miniBeaten(q, level));
export const miniOpen = (q, level) => levelOpen(q, level) && (firstHalfPoints(q, level) >= MINI_AT || miniBeaten(q, level));
export const bossOpen = (q, level) => levelOpen(q, level) && miniBeaten(q, level) && (levelPoints(q, level) >= BOSS_AT || bossBeaten(q, level));

/** Points for a set of puzzle results ({clean}). */
export const puzzlePoints = (results) => results.reduce((a, r) => a + (r.clean ? PUZZLE_CLEAN : PUZZLE_HELPED), 0);
/** Points for a game: a win is the full score; otherwise the alerts you found count. */
export function gamePoints(score, alertsFound = 0) {
  const base = score === 1 ? GAME_WIN : score === 0.5 ? GAME_DRAW : GAME_LOSS;
  return Math.min(GAME_WIN, base + ALERT_BONUS * alertsFound);
}

/** Record a lesson's puzzles or game. The best score stands. Returns what changed. */
export function recordLesson(level, id, part, points, won = false) {
  const q = loadQuest(), key = `${level}.${id}`;
  const cell = { ...(q.cells[key] || {}) };
  const before = cell[part] ?? null;
  cell[part] = Math.max(before || 0, points);
  if (part === "g" && won) cell.won = true;
  cell.t = Date.now();
  q.cells[key] = cell;
  q.at = { level, id };
  saveQuest(q);
  return { before, best: cell[part], gained: cell[part] - (before || 0), quest: q };
}

/** Record a game against a mini-boss or boss. */
export function recordBoss(level, kind, won) {
  const q = loadQuest();
  const slot = kind === "boss" ? q.boss : q.mini;
  const was = slot[level] || {};
  slot[level] = { won: Boolean(was.won || won), tries: (was.tries || 0) + 1, t: Date.now() };
  saveQuest(q);
  return { first: won && !was.won, quest: q };
}

// ----------------------------------------------------------------- puzzles
let index = null;
const packs = new Map();

async function json(path) {
  const res = await fetch(new URL(`./puzzles/${path}?v=${V}`, import.meta.url));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

function seenIds() {
  try { const v = JSON.parse(localStorage.getItem(SEEN_KEY)); return Array.isArray(v) ? v : []; } catch (err) { return []; }
}

/**
 * `count` puzzles of a tactic for a level, ones you have not had lately. Where a
 * level has too few of a tactic (back-rank mates at master level are rare), the
 * nearest easier level fills in. Each puzzle: { id, fen, moves, rating } with the
 * position before the opponent's last move, that move, then the solution.
 */
export async function lessonPuzzles(theme, level, count = LESSON_PUZZLES) {
  if (!index) index = await json("index.json");
  let n = level;
  while (n > 1 && (index.packs[`${theme}-${String(n).padStart(2, "0")}`] || 0) < count * 5) n -= 1;
  const name = `${theme}-${String(n).padStart(2, "0")}`;
  if (!packs.has(name)) packs.set(name, await json(`${name}.json`));
  const all = packs.get(name).map((line) => {
    const [id, fen, moves, rating, themes, before] = line.split("|");
    return { id, fen, moves: moves.split(" "), rating: Number(rating), themes: themes ? themes.split(" ") : [theme],
      before: before ? before.split(" ") : [] };
  });
  const seen = new Set(seenIds());
  let pool = all.filter((p) => !seen.has(p.id));
  if (pool.length < count) pool = all;              // you have been through the whole pack: start over
  const picked = [];
  while (picked.length < count && pool.length) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return picked.sort((a, b) => a.rating - b.rating);
}

// ------------------------------------------------- the moves before a puzzle
// A pack can hold the game's last moves before a puzzle's position, written so
// that each can be taken back on the board alone: "e4d5:p" took a pawn,
// "e5d6:pe" took it en passant, "e7e8q" promoted, "e1g1" castled.
export const LEAD_PLIES = 3;        // of those, how many are shown (then the opponent's move: two moves each)

const placementOf = (fen) => {
  const out = {};
  fen.split(" ")[0].split("/").forEach((row, r) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { file += Number(ch); continue; }
      out["abcdefgh"[file] + (8 - r)] = ch;
      file += 1;
    }
  });
  return out;
};
const fenOf = (board, turn) => {
  const rows = [];
  for (let r = 8; r >= 1; r--) {
    let row = "", gap = 0;
    for (const f of "abcdefgh") {
      const piece = board[f + r];
      if (!piece) { gap += 1; continue; }
      row += (gap || "") + piece;
      gap = 0;
    }
    rows.push(row + (gap || ""));
  }
  return `${rows.join("/")} ${turn} - - 0 1`;
};
/** Take one move back on a board ({ square: piece }); false when the token does not fit the position. */
function takeBack(board, token) {
  const m = /^([a-h][1-8])([a-h][1-8])([qrbn])?(?::([pnbrq])(e)?)?$/.exec(token);
  if (!m) return false;
  const [, from, to, promo, taken, ep] = m;
  let piece = board[to];
  if (!piece || board[from]) return false;
  const white = piece === piece.toUpperCase();
  if (promo) piece = white ? "P" : "p";
  delete board[to];
  board[from] = piece;
  if (taken) board[ep ? to[0] + from[1] : to] = white ? taken : taken.toUpperCase();
  if (piece.toLowerCase() === "k" && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) {
    const rank = from[1], [rookNow, rookWas] = to[0] === "g" ? ["f", "h"] : ["d", "a"];
    if (!board[rookNow + rank] || board[rookWas + rank]) return false;
    board[rookWas + rank] = board[rookNow + rank];
    delete board[rookNow + rank];
  }
  return true;
}
/**
 * The positions to show before a puzzle, oldest first: [{ fen, last }], where
 * `last` is the move (UCI) that led to it, null for the first. `fen` is the
 * pack's position (before the opponent's last move), `before` the pack's
 * take-back moves. Only for display: the FENs carry no castling rights.
 */
export function leadFrames(fen, before = [], plies = LEAD_PLIES) {
  const turn = fen.split(" ")[1];
  const board = placementOf(fen), frames = [{ fen, last: null }];
  const moves = before.slice(-plies);
  let side = turn;
  for (let i = moves.length - 1; i >= 0; i--) {
    if (!takeBack(board, moves[i])) break;
    side = side === "w" ? "b" : "w";
    frames[0].last = moves[i].slice(0, 4);
    frames.unshift({ fen: fenOf(board, side), last: null });
  }
  return frames;
}

/** Is this the level that teaches the tactics one by one? Later levels mix every kind of puzzle. */
export const isBasics = (level) => level <= BASICS;

/** What a stage of a level is called: the tactic in the basics, a round after that. */
export function stageName(level, id) {
  const i = TACTICS.findIndex((t) => t.id === id);
  return isBasics(level) ? TACTICS[i].name : `Round ${i + 1}`;
}

/**
 * The puzzles of one stage. In the basics they are all of the stage's tactic.
 * After that they are of every kind, rated for the level, so nothing tells you
 * what to look for. Without a mixed pack for the level, one puzzle of each
 * tactic stands in.
 */
export async function stagePuzzles(level, id, count = LESSON_PUZZLES) {
  if (isBasics(level)) return lessonPuzzles(tactic(id).theme, level, count);
  if (!index) index = await json("index.json");
  if ((index.packs[`mixed-${String(level).padStart(2, "0")}`] || 0) >= count * 5) return lessonPuzzles("mixed", level, count);
  const sets = await Promise.all(TACTICS.map((t) => lessonPuzzles(t.theme, level, Math.ceil(count / TACTICS.length))));
  return sets.flat().sort(() => Math.random() - 0.5).slice(0, count).sort((a, b) => a.rating - b.rating);
}

// A round of puzzles in progress is kept per stage (on this device), so a
// reload or a closed tab picks it up at the puzzle you were on.
const RUN_KEY = "chess-coach.quest-run";
const RUN_DAYS = 14;
function runs() {
  try { const v = JSON.parse(localStorage.getItem(RUN_KEY)); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (err) { return {}; }
}
/** The saved round of a stage, or null: { puzzles, pos, results }. */
export function savedRun(level, id) {
  const r = runs()[`${level}.${id}`];
  if (!r || !Array.isArray(r.puzzles) || !r.puzzles.length || !Array.isArray(r.results)) return null;
  if (Date.now() - (r.at || 0) > RUN_DAYS * 86400000) return null;
  const pos = Math.max(0, Math.min(Number(r.pos) || 0, r.puzzles.length));
  return { puzzles: r.puzzles, pos, results: r.results.slice(0, pos) };
}
/** Save a round after each puzzle; `null` forgets it (the round is finished). */
export function saveRun(level, id, run) {
  const all = runs();
  for (const k of Object.keys(all)) if (Date.now() - ((all[k] && all[k].at) || 0) > RUN_DAYS * 86400000) delete all[k];
  if (run) all[`${level}.${id}`] = { puzzles: run.puzzles, pos: run.pos, results: run.results, at: Date.now() };
  else delete all[`${level}.${id}`];
  try { localStorage.setItem(RUN_KEY, JSON.stringify(all)); } catch (err) { /* a convenience only */ }
}

/** Remember that these puzzles were shown, so the next set is new. */
export function markSeen(ids) {
  const list = seenIds().filter((id) => !ids.includes(id)).concat(ids).slice(-4000);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(list)); } catch (err) { /* a convenience only */ }
}

/** The medals you hold: gold for a boss, silver for a mini-boss, lowest level first. */
export function medals(q = loadQuest()) {
  const out = [];
  for (let n = 1; n <= LEVELS; n++) {
    const c = cast(n);
    if (miniBeaten(q, n)) out.push({ kind: "mini", level: n, id: c.mini.id, name: c.mini.name });
    if (bossBeaten(q, n)) out.push({ kind: "boss", level: n, id: c.boss.id, name: c.boss.name });
  }
  return out;
}
