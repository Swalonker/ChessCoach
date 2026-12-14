// Quest: the campaign through chess history. Nineteen levels, one era for
// every world champion, in the order they held the title. Since 2026-12-14 a
// level is a trail of stages (puzzles, flawless course tactics, the champion's
// games), random matches against players of the era, and a tournament whose
// final is the champion: see "campaign" at the end. The older lessons, rounds
// and mini-boss bookkeeping below still carry saved progress over.
//
// This module is the data and the bookkeeping (localStorage chess-coach.quest,
// which the account sync picks up like every chess-coach.* key). The pages are
// in app.js. Puzzles come from puzzles/<theme>-<level>.json, built from the
// Lichess open puzzle database (CC0) by tools/build_puzzles.py.

export const QUEST_KEY = "chess-coach.quest";
const SEEN_KEY = "chess-coach.quest-seen";
const V = "20261213v";

export const LEVELS = 19;
export const PACKS = 12;                                // puzzle packs: puzzles/<theme>-01 … -12, rated 600 + 200 per pack
export const LESSON_PUZZLES = 6;
export const PUZZLE_CLEAN = 10, PUZZLE_HELPED = 5;      // points per puzzle
export const GAME_WIN = 40, GAME_DRAW = 20, GAME_LOSS = 5, ALERT_BONUS = 5;
export const LESSON_MAX = LESSON_PUZZLES * PUZZLE_CLEAN + GAME_WIN;   // 100
export const MINI_AT = 200, BOSS_AT = 400;              // points that open them
export const BASICS = 1;                                // the level that teaches the tactics one by one
export const HALF = 3;                                  // lessons before the mini-boss

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** The rating a level is built around: its puzzles and its opponents (600 at level 1, 2800 at level 19). */
export const levelRating = (n) => 600 + 10 * Math.round((220 * (n - 1)) / (LEVELS - 1));
/** The puzzle pack rated nearest to a level. */
export const packLevel = (n) => clamp(Math.round((levelRating(n) - 600) / 200) + 1, 1, PACKS);

/**
 * The world champions, one per level. Their cards are Sebastian's art:
 * art/champ-<slug>.webp is the whole card, art/champ-<slug>-s.webp the face.
 * `story` is the level's story card: how they took the title, and how they play.
 */
// How sharp each champion plays, 0 to 100 (the Profile style card's sharpness meter):
// a boss with a high number prefers captures and checks when moves are close.
const SHARP = [45, 55, 30, 75, 55, 45, 35, 90, 30, 60, 65, 35, 80, 40, 80, 48, 50, 75, 78];
export const CHAMPIONS = [
  ["wilhelm-steinitz", "Wilhelm Steinitz", 1886, "Beat Johannes Zukertort in a match played in New York, St. Louis and New Orleans, and became the first official world champion.", "He taught that an attack has to be earned: collect small advantages first."],
  ["emanuel-lasker", "Emanuel Lasker", 1894, "Took the title from Steinitz and kept it for 27 years, longer than anyone since.", "He played the person across the board as much as the position."],
  ["jose-capablanca", "José Capablanca", 1921, "Beat Lasker in Havana without losing a single game.", "Clear, simple moves, and endgames that seem to win themselves."],
  ["alexander-alekhine", "Alexander Alekhine", 1927, "Beat Capablanca in Buenos Aires over 34 games, the longest title match of its time.", "A fierce attacker who calculated deeper than anyone."],
  ["max-euwe", "Max Euwe", 1935, "A Dutch maths teacher and amateur, he beat Alekhine in the Netherlands.", "Logical and well prepared, with a sharp eye for tactics."],
  ["mikhail-botvinnik", "Mikhail Botvinnik", 1948, "Won the match tournament in The Hague and Moscow that filled the title after Alekhine's death.", "The patriarch of the Soviet school: deep preparation and iron discipline."],
  ["vasily-smyslov", "Vasily Smyslov", 1957, "Beat Botvinnik in Moscow after two matches against him.", "Harmony: every piece in its place, and endgames played like music."],
  ["mikhail-tal", "Mikhail Tal", 1960, "The Magician from Riga beat Botvinnik in Moscow at 23, the youngest champion then.", "Sacrifices everywhere. Be ready for the board to catch fire."],
  ["tigran-petrosian", "Tigran Petrosian", 1963, "Iron Tigran beat Botvinnik in Moscow.", "He stops your plans before you have them. Danger is gone before you see it."],
  ["boris-spassky", "Boris Spassky", 1969, "Beat Petrosian in Moscow at the second attempt.", "A universal player: attack, defence and endgames all come easily to him."],
  ["bobby-fischer", "Bobby Fischer", 1972, "Beat Spassky in Reykjavik in the Match of the Century and ended 24 years of Soviet champions.", "Precise, energetic, and never satisfied with a draw."],
  ["anatoly-karpov", "Anatoly Karpov", 1975, "Became champion when Fischer would not defend his title, then proved himself in ten years of tournaments.", "The boa constrictor: he takes away your space and squeezes."],
  ["garry-kasparov", "Garry Kasparov", 1985, "Beat Karpov in Moscow at 22, the youngest champion ever then.", "Dynamic attacks backed by enormous preparation."],
  ["vladimir-kramnik", "Vladimir Kramnik", 2000, "Beat Kasparov in London, with the Berlin Defence as his wall.", "Solid as a rock, and deadly once he gets a small edge."],
  ["viswanathan-anand", "Viswanathan Anand", 2007, "Won the title tournament in Mexico City and defended it against Kramnik, Topalov and Gelfand.", "The Tiger of Madras sees tactics faster than anyone."],
  ["magnus-carlsen", "Magnus Carlsen", 2013, "Beat Anand in Chennai and held the title for ten years.", "He keeps playing equal positions until you crack."],
  ["ding-liren", "Ding Liren", 2023, "Beat Ian Nepomniachtchi in Astana in a rapid tie-break, China's first world champion.", "Calm and deep, with a counterpunch when you overreach."],
  ["gukesh-dommaraju", "Gukesh Dommaraju", 2024, "Beat Ding in Singapore at 18, the youngest world champion in history.", "Fearless fighting chess and long, accurate calculation."],
  ["javokhir-sindarov", "Javokhir Sindarov", 2026, "Won the Candidates, then beat Gukesh 7½–5½ near Geneva at 21.", "The newest champion: sharp, quick and hard to stop."],
].map(([slug, name, year, title, style], i) => ({ id: `champ-${slug}`, slug, name, year, title, style, level: i + 1, sharp: SHARP[i] }));

/** The champion of a level. */
export const champion = (n) => CHAMPIONS[clamp(n, 1, LEVELS) - 1];
export const LEVEL_NAMES = CHAMPIONS.map((c) => c.name);
/** The Hall of Fame card, for the end of the quest. */
export const HALL_OF_FAME = { id: "champ-hall-of-fame", name: "Hall of Fame" };

// The cast is Sebastian's: his portraits and the names on their banners.
// art/<id>.webp is the whole card, art/<id>-s.webp the face for small spots.
const MINIS = [["speed-demon", "The Speed Demon"], ["blitz-phenom", "The Blitz Phenom"], ["time-master", "The Time Master"],
  ["tactical-phenom", "The Tactical Phenom"], ["gambit-duchess", "The Gambit Duchess"], ["blitz-emperor", "The Blitz Emperor"],
  ["maestro-of-chaos", "The Maestro of Chaos"], ["hyper-modern-rebel", "The Hyper-Modern Rebel"], ["sandstorm", "The Sandstorm"],
  ["tactical-pharaoh", "The Tactical Pharaoh"], ["mathematician", "The Mathematician"], ["calculation-machine", "The Calculation Machine"],
  // Levels 13 to 19: the cards that were the bosses before the champions took over.
  ["iron-veteran", "The Iron Veteran"], ["chess-tiger", "The Chess Tiger"], ["strategic-architect", "The Strategic Architect"],
  ["silent-assassin", "The Silent Assassin"], ["theory-king", "The Theory King"], ["endgame-wizard", "The Endgame Wizard"],
  ["grandmaster-queen", "The Grandmaster Queen"]];

const G = "#2e9e5b", R = "#c94f4f";     // the move, what it hits

/**
 * The tactics, in lesson order. `theme` names the puzzle pack (a Lichess theme),
 * `motif` is the coaching engine's key for the same idea, `who` the characters
 * you play after the lesson (levels 1-6, 7-13, 14-19). `frames` is the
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
 * six or seven levels, and they get stronger with every level. The boss is the
 * level's world champion, stronger than the level itself.
 */
export function cast(level) {
  const base = levelRating(level), tier = level <= 6 ? 0 : level <= 13 ? 1 : 2;
  const era = ERA_LEVELS[level] || [];
  const card = (k) => (era[k] ? eraCard(...era[k]) : null);
  return {
    lessons: TACTICS.map((t, i) => ({ kind: "character", id: t.who[tier].id, name: t.who[tier].name, ...card(i),
      elo: Math.max(600, base - 100 + 40 * i), tactic: t.id })),
    mini: { kind: "mini", id: MINIS[level - 1][0], name: MINIS[level - 1][1], ...card(TACTICS.length), elo: base + 100 },
    boss: { kind: "boss", id: champion(level).id, name: champion(level).name, elo: base + 200, champion: champion(level) },
  };
}

// ------------------------------------------------------------ era players
// Sebastian's Chess-Cards: players named after a city and a trait, drawn in the
// era they come from (the folder names). In the levels of the champions who held
// the title then, they take the place of the characters and the mini-boss, and
// they play that era's openings (eras/<era>.json, from the champions' games of
// those years: tools/eras/build_eras.py). art/era-<slug>.webp is the card.
const ERA_NAMES = {
  "1950s": ["The Leningrad Architect", "The Harlem Virtuoso", "The Tokyo Tactician", "The Havana Metronome", "The Bombay Calculator",
    "The Buenos Aires Duchess", "The Alexandria Oracle", "The Reykjavik Prodigy", "The Beirut Strategist", "The Melbourne Defender"],
  "1953-1962": ["The Riga Magician", "The Montevideo Prodigy", "The Moscow Patriarch", "The Curacao Contender", "The Kyoto Endgame Master",
    "The Warsaw Empress", "The Madras Tactician", "The Belgrade Virtuoso", "The Casablanca Strategist", "The Brooklyn Phenom"],
  "1991-2001": ["The Beijing Trailblazer", "The Baku Dominator", "The Budapest Phenom", "The Madras Lightning", "The Harlem Strategist",
    "The Riga Firebrand", "The Bogota Prodigy", "The Sofia Architect", "The Nairobi Defender", "The Amman Tactician"],
  "1991-2014": ["The Budapest Valkyrie", "The Novosibirsk Titan", "The Dakar Blitzmaster", "The Havana Virtuoso", "The Chennai Lightning",
    "The Tbilisi Tactician", "The Lima Prodigy", "The Cairo Architect", "The Reykjavik Maverick", "The Seoul Strategist"],
  "1996-1999": ["The Budapest Pioneer", "The St. Petersburg Wall", "The Toronto Speedster", "The Seoul Calculator", "The Seville Virtuoso",
    "The Accra Strategist", "The Minsk Tactician", "The Santiago Prodigy", "The Cairo Endgame Sage", "The Seattle Innovator"],
  "2001-2004": ["The Wenzhou Empress", "The Tula Fortress", "The Doha Tactician", "The Caracas Prodigy", "The Lviv Calculator",
    "The Hyderabad Phenom", "The Johannesburg Strategist", "The Bucharest Virtuoso", "The Montreal Architect", "The Oslo Maverick"],
  "2006-2008": ["The Jinhua Sovereign", "The Krasnoyarsk Engine", "The Nairobi Lightning", "The Monterrey Prodigy", "The Chennai Virtuoso",
    "The Tbilisi Strategist", "The Bamako Defender", "The Lviv Architect", "The Manila Tactician", "The Bergen Phenom"],
  "2010-2017": ["The Xinghua Prodigy", "The Oslo Dominator", "The Lviv Tactician", "The Baton Rouge Speedster", "The Accra Virtuoso",
    "The Havana Architect", "The Mumbai Calculator", "The Bari Strategist"],
};
// How sharp the trait on the banner sounds, 0 to 100 (as SHARP for the champions).
const TRAITS = { magician: 95, firebrand: 90, blitzmaster: 85, lightning: 80, speedster: 80, maverick: 80, tactician: 75,
  valkyrie: 70, phenom: 65, innovator: 65, dominator: 65, prodigy: 60, virtuoso: 60, trailblazer: 60, pioneer: 60, duchess: 60,
  titan: 55, sovereign: 55, calculator: 55, contender: 55, empress: 55, engine: 50, oracle: 50, metronome: 35, strategist: 35,
  architect: 30, patriarch: 30, master: 25, sage: 25, defender: 20, wall: 15, fortress: 15 };
const eraSlug = (name) => `era-${name.toLowerCase().replace(/^the /, "").replace(/\./g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
function eraCard(era, i) {
  const name = ERA_NAMES[era][i], trait = name.toLowerCase().split(" ").pop();
  return { id: eraSlug(name), name, era, sharp: TRAITS[trait] ?? 50 };
}
// Level -> its players in order (six, then the mini-boss): [era, card index].
const span = (era, from, to) => Array.from({ length: to - from + 1 }, (_, k) => [era, from + k]);
const ERA_LEVELS = {
  6: span("1950s", 0, 6),                                                      // Botvinnik
  7: [...span("1950s", 7, 9), ...span("1953-1962", 0, 3)],                    // Smyslov
  8: span("1953-1962", 4, 9),                                                  // Tal (his mini-boss stays)
  12: span("1996-1999", 0, 6),                                                 // Karpov, FIDE champion 1993-1999
  13: span("1991-2001", 0, 6),                                                 // Kasparov
  14: span("2001-2004", 0, 6),                                                 // Kramnik
  15: span("2006-2008", 0, 6),                                                 // Anand
  16: span("2010-2017", 0, 6),                                                 // Carlsen
  17: [...span("1996-1999", 7, 9), ...span("1991-2001", 7, 9), ["1991-2014", 0]],
  18: [...span("2001-2004", 7, 9), ...span("2006-2008", 7, 9), ["1991-2014", 1]],
  19: [["2010-2017", 7], ...span("1991-2014", 2, 7)],
};
// Not placed yet: 1991-2014 cards 9 and 10 (The Reykjavik Maverick, The Seoul Strategist).

// ---------------------------------------------------------------- progress
// { v, start, cells: { "5.fork": { p, g, won } }, mini: { "5": { won, tries } }, boss: { ... } }

export function loadQuest() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(QUEST_KEY)); } catch (err) { saved = null; }
  let q = saved && typeof saved === "object" ? saved : {};
  if (q.v !== 2 && (q.start || Object.keys(q.cells || {}).length)) {
    q = fromTwelve(q);
    saveQuest(q);
    try { localStorage.removeItem(RUN_KEY); } catch (err) { /* rounds in progress were rated for the old levels */ }
  }
  return { v: 2, start: q.start || null, reach: q.reach || null, cells: q.cells || {}, mini: q.mini || {}, boss: q.boss || {}, at: q.at || null,
    era: q.era || {}, day: q.day || null, challenge: q.challenge || null, equip: q.equip || null };
}

// Before the champions, the quest had 12 levels rated 600 + 200 per level.
// Saved progress moves to the level with the nearest rating; the levels you
// could play stay open (`reach`), and the medals you won stay yours.
export const fromOldLevel = (old) => clamp(Math.round(1 + ((old - 1) * 200 * (LEVELS - 1)) / 2200), 1, LEVELS);
function fromTwelve(old) {
  const move = (key) => String(fromOldLevel(Number(key)));
  const cells = {};
  for (const [key, cell] of Object.entries(old.cells || {})) {
    const [level, id] = key.split(".");
    const k = `${move(level)}.${id}`;
    const was = cells[k];
    cells[k] = was ? { p: Math.max(was.p || 0, cell.p || 0), g: Math.max(was.g || 0, cell.g || 0), won: was.won || cell.won, t: Math.max(was.t || 0, cell.t || 0) } : cell;
  }
  const slots = (o) => Object.fromEntries(Object.entries(o || {}).map(([level, v]) => [move(level), v]));
  let frontier = old.start || 1;
  while (frontier < PACKS && old.boss && old.boss[frontier] && old.boss[frontier].won) frontier += 1;
  return { v: 2, start: old.start ? fromOldLevel(old.start) : null, reach: fromOldLevel(frontier), cells,
    mini: slots(old.mini), boss: slots(old.boss), at: old.at ? { ...old.at, level: fromOldLevel(old.at.level) } : null };
}

export function saveQuest(q) {
  try { localStorage.setItem(QUEST_KEY, JSON.stringify(q)); } catch (err) { /* a convenience only */ }
}

/** The level to suggest to a player of this rating (null: unknown, start at the bottom). */
export function suggestLevel(rating) {
  if (!rating) return 1;
  let n = 1;
  while (n < LEVELS - 3 && levelRating(n + 1) <= rating - 100) n += 1;
  return n;
}

export const cellOf = (q, level, id) => q.cells[`${level}.${id}`] || {};
export const lessonPoints = (q, level, id) => { const c = cellOf(q, level, id); return (c.p || 0) + (c.g || 0); };
export const levelPoints = (q, level) => TACTICS.reduce((a, t) => a + lessonPoints(q, level, t.id), 0);
export const firstHalfPoints = (q, level) => TACTICS.slice(0, HALF).reduce((a, t) => a + lessonPoints(q, level, t.id), 0);
export const miniBeaten = (q, level) => Boolean(q.mini[level] && q.mini[level].won);
export const bossBeaten = (q, level) => Boolean(q.boss[level] && q.boss[level].won);

/** A level is open when you started at or above it, or beat the boss before it. */
export const levelOpen = (q, level) => level <= Math.max(q.start || 1, q.reach || 1) || bossBeaten(q, level - 1);
/** The highest level you can play. */
export function frontier(q) {
  let n = Math.max(q.start || 1, q.reach || 1);
  while (n < LEVELS && bossBeaten(q, n)) n += 1;
  return n;
}
/** The second half of a level waits for the mini-boss. */
export const lessonOpen = (q, level, index) => levelOpen(q, level) && (index < HALF || miniBeaten(q, level));
export const miniOpen = (q, level) => levelOpen(q, level) && (firstHalfPoints(q, level) >= MINI_AT || miniBeaten(q, level));
export const bossOpen = (q, level) => levelOpen(q, level) && (bossBeaten(q, level) || (miniBeaten(q, level) && levelPoints(q, level) >= BOSS_AT));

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
 * `count` puzzles of a tactic for a pack level (1 to PACKS, see packLevel), ones you have not had lately. Where a
 * level has too few of a tactic (back-rank mates at master level are rare), the
 * nearest easier level fills in. Each puzzle: { id, fen, moves, rating } with the
 * position before the opponent's last move, that move, then the solution.
 */
export async function lessonPuzzles(theme, level, count = LESSON_PUZZLES) {
  if (!index) index = await json("index.json");
  let n = clamp(level, 1, PACKS);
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

/** The round, after the basics, whose puzzles come from the level's champion's own games. */
export const CHAMP_ROUND = TACTICS.length - 1;
export const isChampRound = (level, id) => !isBasics(level) && TACTICS.findIndex((t) => t.id === id) === CHAMP_ROUND;
/** "Tal's games": the champion's surname, for the champion's round. */
export const champGames = (level) => `${champion(level).name.split(" ").pop()}'s games`;

/** What a stage of a level is called: the tactic in the basics, a round after that. */
export function stageName(level, id) {
  const i = TACTICS.findIndex((t) => t.id === id);
  return isBasics(level) ? TACTICS[i].name : i === CHAMP_ROUND ? champGames(level) : `Round ${i + 1}`;
}

// Puzzles from a champion's games (champions/<slug>-puzzles.json, found by
// tools/champions/mine_puzzles.py): moments where the champion found the one
// move that wins. Same shape as a pack's puzzles, plus the game they come from.
const champPacks = new Map();
async function championPuzzles(level, count) {
  const champ = champion(level);
  if (!champPacks.has(champ.slug)) {
    const res = await fetch(new URL(`./champions/${champ.slug}-puzzles.json?v=${V}`, import.meta.url));
    if (!res.ok) throw new Error(`${champ.slug} puzzles: ${res.status}`);
    champPacks.set(champ.slug, (await res.json()).map((p, i) => ({ id: `${champ.slug}-${i}`, fen: p.fen, moves: p.moves,
      rating: p.rating, themes: [], before: [], game: p.game, year: p.year, fast: Boolean(p.fast) })));
  }
  const all = champPacks.get(champ.slug), seen = new Set(seenIds());
  let pool = all.filter((p) => !seen.has(p.id));
  if (pool.length < count) pool = all.slice();
  // Moments from classical games come first, online blitz only to fill up.
  const picked = [];
  for (const fast of [false, true]) {
    const part = pool.filter((p) => p.fast === fast);
    while (picked.length < count && part.length) picked.push(part.splice(Math.floor(Math.random() * part.length), 1)[0]);
  }
  return picked.sort((a, b) => a.rating - b.rating);
}

/**
 * The puzzles of one stage. In the basics they are all of the stage's tactic.
 * After that they are of every kind, rated for the level, so nothing tells you
 * what to look for. Without a mixed pack for the level, one puzzle of each
 * tactic stands in.
 */
export async function stagePuzzles(level, id, count = LESSON_PUZZLES) {
  const pack = packLevel(level);
  if (isBasics(level)) return lessonPuzzles(tactic(id).theme, pack, count);
  if (isChampRound(level, id)) {
    try {
      const own = await championPuzzles(level, count);
      if (own.length >= count) return own;
    } catch (err) { /* the mixed pack stands in */ }
  }
  if (!index) index = await json("index.json");
  if ((index.packs[`mixed-${String(pack).padStart(2, "0")}`] || 0) >= count * 5) return lessonPuzzles("mixed", pack, count);
  const sets = await Promise.all(TACTICS.map((t) => lessonPuzzles(t.theme, pack, Math.ceil(count / TACTICS.length))));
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
  return { puzzles: r.puzzles, pos, results: r.results.slice(0, pos), title: r.title || null };
}
/** Save a round after each puzzle; `null` forgets it (the round is finished). */
export function saveRun(level, id, run) {
  const all = runs();
  for (const k of Object.keys(all)) if (Date.now() - ((all[k] && all[k].at) || 0) > RUN_DAYS * 86400000) delete all[k];
  if (run) all[`${level}.${id}`] = { puzzles: run.puzzles, pos: run.pos, results: run.results, title: run.title || null, at: Date.now() };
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

// ------------------------------------------------------------- campaign
// Since 2026-12-14 a level is an era of chess history (Sebastian: "you have to
// play for weeks ... even if its 10 minutes you will eventually be able to do
// the tournament"). It is a trail of stages: puzzles rated for the era, course
// tactics that only count when solved flawlessly, and moments from the
// champion's own games. After a stage a player of the era now and then
// challenges you to a match. Points (at most DAY_CAP a day) open the
// tournament: two rounds against the era's strongest players, then the final
// against the champion. Beating the champion wins a badge and a title that you
// can equip on your Profile.
export const TOURNEY_AT = 700, DAY_CAP = 100;
export const STAGE_PUZZLES = LESSON_PUZZLES, COURSE_LINES = 3;
export const PTS = { puzzle: 5, course: 30, win: 50, draw: 20 };
const CHALLENGE_CHANCE = 0.35, CHALLENGES_A_DAY = 2;

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** A level's campaign: { pts, stage, beat: [ids], t1 } — from the old rounds' points the first time. */
export function eraOf(q, level) {
  const e = (q.era && q.era[level]) || null;
  if (e) return { pts: e.pts || 0, stage: e.stage || 0, beat: e.beat || [], t1: Boolean(e.t1) };
  return { pts: Math.min(TOURNEY_AT, levelPoints(q, level)), stage: 0, beat: [], t1: miniBeaten(q, level) };
}
function saveEra(q, level, e) {
  q.era = { ...(q.era || {}), [level]: e };
  saveQuest(q);
}
/** Points earned today, everywhere in the quest. */
export const dayOf = (q) => (q.day && q.day.date === today() ? q.day : { date: today(), pts: 0, ch: 0 });
export const tourneyOpen = (q, level) => levelOpen(q, level) && (bossBeaten(q, level) || eraOf(q, level).pts >= TOURNEY_AT);

/** Add points to a level, as far as today's cap allows. Returns { gained, capped, opened }. */
export function addPoints(level, points) {
  const q = loadQuest(), e = eraOf(q, level), day = dayOf(q);
  const room = Math.max(0, DAY_CAP - day.pts), gained = Math.max(0, Math.min(points, room));
  const was = tourneyOpen(q, level);
  e.pts += gained;
  q.day = { ...day, pts: day.pts + gained };
  saveEra(q, level, e);
  return { gained, capped: gained < points, opened: !was && tourneyOpen(q, level) };
}

/** The kind of a stage on the trail. Level 1 teaches the six tactics first. */
export function stageKind(level, stage) {
  if (isBasics(level) && stage < TACTICS.length) return { kind: "lesson", tactic: TACTICS[stage].id };
  return [{ kind: "puzzles" }, { kind: "course" }, { kind: "puzzles" }, { kind: level > 1 ? "champion" : "puzzles" }][stage % 4];
}
export function stageLabel(level, stage) {
  const k = stageKind(level, stage);
  return k.kind === "lesson" ? tactic(k.tactic).name : k.kind === "course" ? "Course tactic" : k.kind === "champion" ? champGames(level) : "Puzzles";
}
/** A stage is passed: the trail moves on. */
export function passStage(level, stage) {
  const q = loadQuest(), e = eraOf(q, level);
  if (stage >= e.stage) e.stage = stage + 1;
  saveEra(q, level, e);
}

// Course tactics: the lines of the Tactics courses (courses/tactics-*.json,
// endgame-*.json), the first move the opponent's, as in a Lichess puzzle.
const COURSE_FILES = ["tactics-double", "tactics-king", "endgame-pawns", "endgame-pieces"];
let courseLines = null;
async function allCourseLines() {
  if (!courseLines) {
    const sets = await Promise.all(COURSE_FILES.map(async (id) => {
      const res = await fetch(new URL(`./courses/${id}.json?v=${V}`, import.meta.url));
      if (!res.ok) throw new Error(`${id}: ${res.status}`);
      const c = await res.json();
      return c.chapters.map((ch) => ({ title: ch.title, lines: ch.lines.map((l) => ({ id: `course-${l.id}`, fen: l.fen, moves: l.moves.map((m) => m.uci),
        rating: l.rating || 1200, themes: [], before: [], name: l.name })) }));
    }));
    courseLines = sets.flat().filter((ch) => ch.lines.length >= COURSE_LINES);
  }
  return courseLines;
}

/** The puzzles of a trail stage, and its title. */
export async function trailPuzzles(level, stage) {
  const k = stageKind(level, stage), pack = packLevel(level);
  if (k.kind === "lesson") return { title: tactic(k.tactic).name, puzzles: await lessonPuzzles(tactic(k.tactic).theme, pack, STAGE_PUZZLES) };
  if (k.kind === "course") {
    const chapters = await allCourseLines(), seen = new Set(seenIds()), want = levelRating(level);
    const ch = chapters[Math.floor(Math.random() * chapters.length)];
    const fresh = ch.lines.filter((l) => !seen.has(l.id));
    const pool = (fresh.length >= COURSE_LINES ? fresh : ch.lines).slice()
      .sort((a, b) => Math.abs(a.rating - want) - Math.abs(b.rating - want) || Math.random() - 0.5);
    return { title: ch.title, puzzles: pool.slice(0, COURSE_LINES).sort((a, b) => a.rating - b.rating) };
  }
  if (k.kind === "champion") {
    try {
      const own = await championPuzzles(level, STAGE_PUZZLES);
      if (own.length >= STAGE_PUZZLES) return { title: champGames(level), puzzles: own };
    } catch (err) { /* the mixed pack stands in */ }
  }
  if (!index) index = await json("index.json");
  if ((index.packs[`mixed-${String(pack).padStart(2, "0")}`] || 0) >= STAGE_PUZZLES * 5) return { title: "Puzzles", puzzles: await lessonPuzzles("mixed", pack, STAGE_PUZZLES) };
  const sets = await Promise.all(TACTICS.map((t) => lessonPuzzles(t.theme, pack, 1)));
  return { title: "Puzzles", puzzles: sets.flat().sort((a, b) => a.rating - b.rating) };
}

/** The players of an era you can meet in a match: the six of the level. */
export const players = (level) => cast(level).lessons;
/** The tournament: two rounds, then the champion. */
export function tournament(level) {
  const c = cast(level), base = levelRating(level);
  return [{ ...c.lessons[c.lessons.length - 1], kind: "t1", elo: base + 60 }, { ...c.mini, kind: "mini" }, c.boss];
}

/** After a stage, maybe a challenge: the player, or null. One waits at a time, CHALLENGES_A_DAY a day at most. */
export function rollChallenge(level, rnd = Math.random) {
  const q = loadQuest(), day = dayOf(q);
  if (q.challenge || day.ch >= CHALLENGES_A_DAY || rnd() >= CHALLENGE_CHANCE) return null;
  const list = players(level), e = eraOf(q, level);
  // Players you have not beaten yet come first.
  const fresh = list.filter((p) => !e.beat.includes(p.id));
  const pool = fresh.length ? fresh : list;
  const who = pool[Math.floor(rnd() * pool.length)];
  q.challenge = { level, id: who.id };
  q.day = { ...day, ch: day.ch + 1 };
  saveQuest(q);
  return who;
}
/** The challenge waiting for you in a level (its player), or null. */
export function challengeIn(q, level) {
  if (!q.challenge || q.challenge.level !== level) return null;
  return players(level).find((p) => p.id === q.challenge.id) || null;
}
export function dropChallenge() {
  const q = loadQuest();
  delete q.challenge;
  saveQuest(q);
}

/** A match is over: points for it, and the player goes on your list once beaten. */
export function recordMatch(level, id, score) {
  const q = loadQuest(), e = eraOf(q, level);
  if (q.challenge && q.challenge.level === level && q.challenge.id === id) delete q.challenge;
  if (score === 1 && !e.beat.includes(id)) e.beat = [...e.beat, id];
  saveEra(q, level, e);
  return addPoints(level, score === 1 ? PTS.win : score === 0.5 ? PTS.draw : 0);
}
/** The first tournament round won. (Round two is the mini-boss slot, the final the boss.) */
export function recordRoundOne(level) {
  const q = loadQuest(), e = eraOf(q, level);
  e.t1 = true;
  saveEra(q, level, e);
}

// Achievements: one per champion beaten, a badge (their card) and a title. You
// equip one; the Profile shows it. Kept in the quest (q.equip), so it syncs.
export const achievementTitle = (level) => `Conquered the ${champion(level).name.split(" ").pop()} era`;
export function achievements(q = loadQuest()) {
  const out = [];
  for (let n = 1; n <= LEVELS; n++) if (bossBeaten(q, n)) out.push({ level: n, id: champion(n).id, name: champion(n).name, title: achievementTitle(n), year: champion(n).year });
  return out;
}
export function equipped(q = loadQuest()) {
  const list = achievements(q);
  return list.find((a) => a.level === q.equip) || null;
}
export function equip(level) {
  const q = loadQuest();
  q.equip = level;
  saveQuest(q);
}
