// Player profile: what kind of player the archive shows, and where the points go.
//
// The style reading comes from the moves themselves, compared with the
// opponents' moves in the same games. It is a heuristic, not an engine verdict,
// and it firms up as more games are imported.

import { gameMoves } from "./position.js?v=20261234a";
import { drillIds } from "./strategy.js?v=20261234a";

const FROM_MOVE = 8;          // moves before this are mostly opening routine
const cache = new Map();
const STYLE_GAMES = 500;

function tally() { return { moves: 0, checks: 0, takes: 0, forward: 0 }; }

/** Counts for one archived game, from its PGN. An unreadable game counts for nothing. */
function features(game) {
  if (cache.has(game.id)) return cache.get(game.id);
  const history = gameMoves(game);
  const me = game.colour === "White" ? "w" : "b";
  const f = { me: tally(), opp: tally(), castle: {}, queensOff: null, endgameAt: null,
    moves: Math.ceil(history.length / 2), ok: history.length > 0 };
  // Pieces on the board without kings and pawns: an endgame begins at six.
  let prev = null, queens = 0, pieces = history.length ? (history[0].before.split(" ")[0].match(/[nbrq]/gi) || []).length : 0;
  history.forEach((m, i) => {
    const no = Math.floor(i / 2) + 1;
    if (m.san.startsWith("O-O")) f.castle[m.color] = m.san.startsWith("O-O-O") ? "long" : "short";
    if (m.captured === "q" && ++queens === 2 && f.queensOff === null) f.queensOff = no;
    pieces += (m.promotion ? 1 : 0) - (m.captured && m.captured !== "p" ? 1 : 0);
    if (f.endgameAt === null && pieces <= 6) f.endgameAt = no;
    if (no >= FROM_MOVE) {
      const side = m.color === me ? f.me : f.opp;
      side.moves += 1;
      if (/[+#]/.test(m.san)) side.checks += 1;
      // A capture you start, not a recapture on the same square.
      if (m.captured && !(prev && prev.captured && prev.to === m.to)) side.takes += 1;
      const rank = Number(m.to[1]);
      if (m.color === "w" ? rank >= 5 : rank <= 4) side.forward += 1;
    }
    prev = m;
  });
  cache.set(game.id, f);
  return f;
}

const clamp = (x) => Math.max(0, Math.min(100, Math.round(x)));
const rel = (a, b) => (a + b ? (a - b) / (a + b) : 0);
const pct = (x) => Math.round(100 * x);

// ----------------------------------------------------------------- skills
export const SKILLS = {
  attack: { name: "Attack", what: "seeing your own chances: mates, checks and captures" },
  defence: { name: "Defence", what: "seeing your opponent's threats before they land" },
  positional: { name: "Positional play", what: "quiet middlegame moves: piece placement, pawns and trades" },
  opening: { name: "Opening play", what: "quiet moves in the first ten moves: development and the centre" },
  endgame: { name: "Endgame technique", what: "quiet endgame moves: king activity and passed pawns" },
};

export function skillOf(m) {
  if (m.tag === "Missed mate" || m.tag === "Missed tactic") return "attack";
  if (m.tag === "Allowed mate" || m.tag === "Lost material") return "defence";
  return m.phase === "Opening" ? "opening" : m.phase === "Endgame" ? "endgame" : "positional";
}

// ------------------------------------------------------------------ types
const TYPES = {
  attacker: {
    name: "Attacker", article: "an",
    text: "You play for the initiative. Your pieces head for your opponent's half of the board and for the king, and you would rather decide the game in the middlegame than nurse it into an ending.",
  },
  tactician: {
    name: "Tactical player", article: "a",
    text: "You play concrete, forcing chess. You are the one who starts the captures and keeps the position sharp, and your games are decided by calculation more than by slow plans.",
  },
  positional: {
    name: "Positional player", article: "a",
    text: "You build up quietly. You make fewer forcing moves than the players you face, keep the position under control and let the pressure grow move by move.",
  },
  strategist: {
    name: "Strategist", article: "a",
    text: "You play the long game. Queens come off early in your games and many of them are decided in the endgame, where a plan is worth more than a trick.",
  },
  allrounder: {
    name: "All-rounder", article: "an",
    text: "No strong lean either way. You mix quiet moves and forcing play in about the same proportion as the players you face.",
  },
};

// The world champions from Steinitz to Fischer (nobody who is alive), placed on the three style meters
// (initiative, sharpness, simplifying) and given the style they stand for.
const CHAMPIONS = [
  ["wilhelm-steinitz", "Wilhelm Steinitz", [40, 45, 55], "positional"],
  ["emanuel-lasker", "Emanuel Lasker", [55, 55, 60], "allrounder"],
  ["jose-capablanca", "José Capablanca", [45, 30, 85], "strategist"],
  ["alexander-alekhine", "Alexander Alekhine", [85, 75, 30], "attacker"],
  ["max-euwe", "Max Euwe", [50, 55, 50], "allrounder"],
  ["mikhail-botvinnik", "Mikhail Botvinnik", [55, 45, 65], "strategist"],
  ["vasily-smyslov", "Vasily Smyslov", [45, 35, 80], "strategist"],
  ["mikhail-tal", "Mikhail Tal", [92, 90, 20], "attacker"],
  ["tigran-petrosian", "Tigran Petrosian", [25, 30, 50], "positional"],
  ["boris-spassky", "Boris Spassky", [70, 60, 45], "attacker"],
  ["bobby-fischer", "Bobby Fischer", [68, 65, 55], "tactician"],
].map(([id, name, at, type]) => ({ id, name, at, type }));

/** The world champion closest to these meter values; a shared style label counts. */
export function closestGm(values, key) {
  const far = (gm) => gm.at.reduce((d, v, i) => d + (v - values[i]) ** 2, 0)
    + (key !== "allrounder" && gm.type !== key ? 400 : 0);
  return CHAMPIONS.reduce((best, gm) => (far(gm) < far(best) ? gm : best));
}

/**
 * The profile of the player whose games are in the archive, or null without games.
 * {games, firm, type, meters, evidence, skills, blind}
 */
export function playerProfile(games) {
  // How you play is read from your newest games: enough to be sure, and thousands of old ones would only take time.
  const newest = games.length > STYLE_GAMES ? games.slice().sort((a, b) => String(b.when || b.date || "").localeCompare(String(a.when || a.date || ""))).slice(0, STYLE_GAMES) : games;
  const read = newest.map(features).filter((f) => f.ok);
  const n = read.length;
  if (!n) return null;

  const sum = (side, key) => read.reduce((total, f) => total + f[side][key], 0);
  const rate = (side, key) => (sum(side, "moves") ? sum(side, key) / sum(side, "moves") : 0);
  const share = (test) => read.filter(test).length / n;
  const checks = [rate("me", "checks"), rate("opp", "checks")];
  const forward = [rate("me", "forward"), rate("opp", "forward")];
  const takes = [rate("me", "takes"), rate("opp", "takes")];
  const opposite = share((f) => f.castle.w && f.castle.b && f.castle.w !== f.castle.b);
  const short = share((f) => f.moves < 30);
  const endings = share((f) => f.endgameAt !== null);
  const earlyQueens = share((f) => f.queensOff !== null && f.queensOff <= 25);
  const length = Math.round(read.reduce((total, f) => total + f.moves, 0) / n);

  const initiative = clamp(50 + 75 * rel(...checks) + 150 * rel(...forward) + 40 * (opposite - 0.08));
  const sharpness = clamp(50 + 150 * rel(...takes) + 40 * (short - 0.3));
  const simplify = clamp(50 + 60 * (endings - 0.4) + 40 * (earlyQueens - 0.3));

  const scores = {
    attacker: initiative - 0.5 * (simplify - 50),
    tactician: sharpness,
    strategist: simplify,
    positional: 100 - (initiative + sharpness) / 2,
  };
  const [best, bestScore] = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  // With only a handful of moves to go on, no lean is claimed.
  const enough = sum("me", "moves") >= 60;
  const key = enough && bestScore >= 58 ? best : "allrounder";
  const type = TYPES[key];

  // Where the points go, by skill.
  const mistakes = games.flatMap((g) => g.mistakes);
  const total = mistakes.reduce((s, m) => s + m.drop, 0);
  const skills = Object.keys(SKILLS).map((skill) => {
    const own = mistakes.filter((m) => skillOf(m) === skill);
    const lost = own.reduce((s, m) => s + m.drop, 0);
    return { key: skill, ...SKILLS[skill], count: own.length, lost,
      share: total ? Math.round((100 * lost) / total) : 0, ids: drillIds(own) };
  }).sort((a, b) => b.lost - a.lost);
  const blind = skills[0] && skills[0].lost > 0 ? skills[0] : null;

  return {
    games: n,
    enough,
    firm: enough && n >= 10,
    key, type,
    gm: closestGm([initiative, sharpness, simplify], key),
    meters: [
      { name: "Initiative", value: initiative, low: "waits", high: "attacks",
        note: "Checks and pieces in the enemy half, against your opponents." },
      { name: "Sharpness", value: sharpness, low: "quiet", high: "forcing",
        note: "Captures you start, and how often your games end early." },
      { name: "Simplifying", value: simplify, low: "keeps pieces on", high: "heads for endings",
        note: "Early queen trades and games that reach an endgame." },
    ],
    evidence: [
      `You give check on ${pct(checks[0])}% of your moves; your opponents on ${pct(checks[1])}%.`,
      `${pct(forward[0])}% of your moves land in the enemy half; theirs ${pct(forward[1])}%.`,
      `You start ${pct(takes[0])} captures per 100 moves; they start ${pct(takes[1])}.`,
      `${pct(endings)}% of your games reach an endgame, and the queens are off by move 25 in ${pct(earlyQueens)}%.`,
      `Your average game lasts ${length} moves; ${pct(short)}% are over before move 30.`,
    ],
    skills, blind,
  };
}
