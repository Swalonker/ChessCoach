// Player profile: what kind of player the archive shows, where the points go,
// and puzzle sets chosen to fit.
//
// The style reading comes from the moves themselves, compared with the
// opponents' moves in the same games. It is a heuristic, not an engine verdict,
// and it firms up as more games are imported.

import { gameMoves } from "./position.js?v=20261228o";
import { drillIds } from "./strategy.js?v=20261228o";

const FROM_MOVE = 8;          // moves before this are mostly opening routine
const cache = new Map();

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
    strength: "attack", stretch: "defence",
    strengthWhy: "You create attacking chances. These are the ones you did not finish.",
    stretchWhy: "Attackers lose games to the threats they overlook while attacking.",
    themes: ["kingsideAttack", "sacrifice", "attackingF2F7"], stretchThemes: ["defensiveMove", "quietMove"],
  },
  tactician: {
    name: "Tactical player", article: "a",
    text: "You play concrete, forcing chess. You are the one who starts the captures and keeps the position sharp, and your games are decided by calculation more than by slow plans.",
    strength: "attack", stretch: "positional",
    strengthWhy: "Sharp positions are where you live. These are the shots you missed in them.",
    stretchWhy: "When nothing can be calculated, a tactical player needs a plan instead.",
    themes: ["fork", "discoveredAttack", "deflection"], stretchThemes: ["quietMove", "endgame"],
  },
  positional: {
    name: "Positional player", article: "a",
    text: "You build up quietly. You make fewer forcing moves than the players you face, keep the position under control and let the pressure grow move by move.",
    strength: "positional", stretch: "attack",
    strengthWhy: "Quiet positions are your ground. These are the ones where your move let the grip slip.",
    stretchWhy: "A good position still has to be cashed in. These are forcing wins you passed by.",
    themes: ["quietMove", "trappedPiece", "advantage"], stretchThemes: ["mateIn2", "kingsideAttack", "sacrifice"],
  },
  strategist: {
    name: "Strategist", article: "a",
    text: "You play the long game. Queens come off early in your games and many of them are decided in the endgame, where a plan is worth more than a trick.",
    strength: "endgame", stretch: "attack",
    strengthWhy: "You steer for endings. These are the endgame moves that cost you.",
    stretchWhy: "Before the ending there is a middlegame. These are attacking chances you passed by.",
    themes: ["endgame", "rookEndgame", "zugzwang"], stretchThemes: ["kingsideAttack", "mateIn2"],
  },
  allrounder: {
    name: "All-rounder", article: "an",
    text: "No strong lean either way. You mix quiet moves and forcing play in about the same proportion as the players you face.",
    strength: null, stretch: null, strengthWhy: "", stretchWhy: "",
    themes: ["mix"], stretchThemes: [],
  },
};

// The world champions, placed on the three style meters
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
  ["anatoly-karpov", "Anatoly Karpov", [40, 35, 60], "positional"],
  ["garry-kasparov", "Garry Kasparov", [88, 80, 35], "attacker"],
  ["vladimir-kramnik", "Vladimir Kramnik", [40, 40, 75], "strategist"],
  ["viswanathan-anand", "Viswanathan Anand", [65, 80, 45], "tactician"],
  ["magnus-carlsen", "Magnus Carlsen", [52, 48, 80], "strategist"],
  ["ding-liren", "Ding Liren", [45, 50, 55], "allrounder"],
  ["gukesh-dommaraju", "Gukesh Dommaraju", [62, 75, 45], "tactician"],
  ["javokhir-sindarov", "Javokhir Sindarov", [70, 78, 40], "tactician"],
].map(([id, name, at, type]) => ({ id, name, at, type }));

/** The world champion closest to these meter values; a shared style label counts. */
export function closestGm(values, key) {
  const far = (gm) => gm.at.reduce((d, v, i) => d + (v - values[i]) ** 2, 0)
    + (key !== "allrounder" && gm.type !== key ? 400 : 0);
  return CHAMPIONS.reduce((best, gm) => (far(gm) < far(best) ? gm : best));
}

const THEME_NAMES = {
  kingsideAttack: "Kingside attack", sacrifice: "Sacrifice", attackingF2F7: "Attacking f2 or f7",
  defensiveMove: "Defensive move", quietMove: "Quiet move", fork: "Fork", discoveredAttack: "Discovered attack",
  deflection: "Deflection", endgame: "Endgame", trappedPiece: "Trapped piece", advantage: "Convert an advantage",
  mateIn2: "Mate in 2", rookEndgame: "Rook endgame", zugzwang: "Zugzwang", mix: "Healthy mix",
};

/**
 * The profile of the player whose games are in the archive, or null without games.
 * {games, firm, type, meters, evidence, skills, blind, sets, themes}
 */
export function playerProfile(games) {
  const read = games.map(features).filter((f) => f.ok);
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
  const bySkill = Object.fromEntries(skills.map((s) => [s.key, s]));

  // Puzzle sets from your own games, chosen for the type. No skill appears twice.
  const sets = [];
  const used = new Set();
  const add = (label, skill, why) => {
    if (!skill || used.has(skill.key) || !skill.ids.length) return;
    used.add(skill.key);
    sets.push({ label, skill: skill.name, ids: skill.ids, why,
      title: `${label} · ${skill.name}` });
  };
  if (blind) add("Fix your blind spot", blind, `${blind.share}% of the winning chances you lose go here: ${blind.what}.`);
  add("Sharpen your strength", bySkill[type.strength], type.strengthWhy);
  add("Train against your style", bySkill[type.stretch] || skills.find((s) => !used.has(s.key) && s.ids.length), 
    type.stretchWhy || "The second place where your points go.");

  const link = (theme, reason) => ({ name: THEME_NAMES[theme], url: "https://lichess.org/training/" + theme, reason });
  const themes = [
    ...type.themes.map((t) => link(t, key === "allrounder" ? "A bit of everything, to match how you play" : "Fits how you play")),
    ...type.stretchThemes.map((t) => link(t, "Against your style, to round you out")),
  ];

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
    skills, blind, sets, themes,
  };
}
