// What is learnt on the Road to 2000 (road.js), stage by stage. roadview.js draws it;
// tools/build_road.mjs checks every name in here against the site.
//
// Every stage is a mix of the four skills in TRACKS, and what a stage adds stays on the road to
// its end (Sebastian, 2026-12-25: "don't keep it to one thing, just add things on the way ... from
// the literature"). Where each part begins comes from:
//   tactics      all the way, most of all below 1400: 70% of the study time at 1000 to 1500 (chessmood.com, study plan
//                1000-1500); below 1000 before everything else (chess.com, NM Ramirez's guide 600-1000); still named
//                first for 1800+ (GM Neiksans's guide)
//   endgames     from the first stage. Which ending when: Silman's Complete Endgame Course goes by rating (mates
//                below 1000, king and pawn 1000 to 1399, Lucena and Philidor 1400 to 1599, opposite bishops
//                1600 to 1799, queen and harder rook endings 1800 to 1999)
//   openings     principles first; WGM Belenkaya's guide 1000-1400 is against learning lines by heart there, and
//                CM Kabadayi's guide 1400-1800 drills a repertoire daily. So: choose your openings at 1200, every
//                line from 1400. Known opening moves go on rising with the rating (Chassy and Gobet 2011, 76,562
//                games: 14 half-moves at 1600 to 1800, 18 for masters)
//   strategy     from the start a little; weak squares, open files and pawn breaks from 1000 (Belenkaya); pawn
//                structures from 1400 (chess.com's plan for 1400-1799); prophylaxis from 1800 (Neiksans)
//
// A stop is one thing to do, or a few small ones of a kind:
//   T(theme)                  a tactic of the Middlegame page (its id in tacticsdata.js)
//   E(name, ...endings)       endings of the Endgames page (their ids in endgames.js)
//   B(name, book, ...parts)   chapters of a book, by the titles of its parts (courses/<book>.json)
//   P(theme, name)            Lichess puzzles of one theme (its key in puzzles/themes.json); done at 20 solved at the first try
//   S(structure)              a pawn structure of the Plans pages (its id in courses/plans/index.json)
//   C(course)                 a whole course or book of courses/index.json
// and two kinds of fork, where one of the openings (their ids in openingsdata.js) is enough:
//   O(name, ...openings)      learn one of them: three steps of its page on Openings
//   L(name, ...openings)      know every line of the course of one of them
// A fork with `first: "e4"` is only for players who open with that move.
//
// To put something new on the road, add its stop to a track of a stage. What no stop names still gets a
// place (REST below), so a new ending, tactic, opening, book or chapter shows up on its own.
// After a change to a book's chapters: node tools/build_road.mjs

const T = (id) => ({ kind: "tactic", id });
const E = (name, ...ids) => ({ kind: "endings", name, ids });
const B = (name, book, ...parts) => ({ kind: "book", name, book, parts });
const P = (id, name) => ({ kind: "puzzles", id, name, goal: 20 });
const S = (id) => ({ kind: "plan", id });
const O = (name, ...ids) => ({ kind: "openings", name, ids });
const L = (name, ...ids) => ({ kind: "lines", name, ids });

const FUNDAMENTALS = "book-capablanca", HANDBOOK = "book-endgame", PLAN = "book-plan", SYSTEM = "book-nimzowitsch";
const SENSE = "book-lasker", MANUAL = "book-lasker-manual";

/** The skills of the road, in the order of their bars. `parts` = the parts of your game (skills.js) they train. */
export const TRACKS = [
  { id: "tactics", name: "Tactics", parts: ["loose", "tactics"] },
  { id: "endgames", name: "Endgames", parts: ["endgames"] },
  { id: "strategy", name: "Strategy", parts: ["plans"] },
  { id: "openings", name: "Openings", parts: ["openings"] },
];
/** From this stage on (1200) the openings count, and with them what your opponents play. */
export const OPENINGS_FROM = 2;

// The six stages: what a stage adds to the ones before it, and its stops per skill, each in the order to learn them.
// A stage ends at the rating of the same place in EDGES (road.js).
const PLAN_OF_STAGES = [
  { adds: "Loose pieces, checkmates",
    tactics: [P("hangingPiece", "Hanging pieces"), P("mateIn1", "Mate in 1"), T("hanging"), T("fork"), T("pin"), T("mates")],
    endgames: [E("First checkmates", "ladder-mate", "queen-mate", "rook-mate"), E("King and pawn", "pawn-win", "pawn-draw", "square")],
    strategy: [B("Bring your pieces out", SENSE, "The first lecture: mobilise"), B("First principles", FUNDAMENTALS, "First principles: endings, middle-game and openings")],
    openings: [] },
  { adds: "Double attacks, open files",
    tactics: [T("skewer"), T("discovered"), T("backrank"), P("mateIn2", "Mate in 2"), T("doublecheck"), T("trapped"), T("f7")],
    endgames: [B("The lone king", HANDBOOK, "The lone king"), E("More king and pawn", "lock-in", "outside-passer", "two-v-one"), B("King and one pawn", HANDBOOK, "King and one pawn"),
      E("Queen against pawn", "queen-v-pawn"), B("Endgame principles", FUNDAMENTALS, "Further principles in end-game play")],
    strategy: [P("plan-file", "Open files"), P("plan-outpost", "Strong squares"), P("plan-king", "Keep your king safe"), B("Planning a win", FUNDAMENTALS, "Planning a win in middle-game play")],
    openings: [] },
  { adds: "Openings, combinations",
    tactics: [T("defender"), T("deflect"), T("discovered-check"), T("lure"), T("advanced-pawn"), T("between"), P("mateIn3", "Mate in 3")],
    endgames: [E("Pawn majorities", "breakthrough", "majority", "three-v-two"), E("Rooks: the first rules", "rook-behind", "rook-v-pawn", "rook-trade"), B("Races and passed pawns", HANDBOOK, "Races and passed pawns"),
      E("Bishops and corners", "wrong-pawn", "two-bishops")],
    strategy: [B("Read the pawns", PLAN, "Read the pawns", "The empty file", "The lonely pawn"), P("plan-weak", "Weak pawns"), P("plan-break", "Pawn breaks"), B("General theory", FUNDAMENTALS, "General theory")],
    openings: [O("As White", "italian", "london"), O("Against 1.e4", "e5", "scandi"), O("Against 1.d4", "qgd", "kid"), { ...O("Against the Sicilian", "alapin", "open-sicilian"), first: "e4" },
      B("Lasker on the Ruy Lopez", SENSE, "The second lecture: the Ruy Lopez", "The third lecture: 3...a6")] },
  { adds: "Pawn plans, rook endings",
    tactics: [T("sacrifice"), T("exposed-king"), T("clear"), B("What a combination is", MANUAL, "What a combination is", "The motifs"), T("xray"), T("kingside")],
    endgames: [E("Lucena and Philidor", "lucena", "philidor"), B("Rook and pawn", HANDBOOK, "Rook and pawn"), E("The king cut off", "cut-off", "short-side"), B("Draws worth knowing", HANDBOOK, "Draws worth knowing"),
      E("Good and bad bishops", "opp-bishops", "bad-bishop"), B("End-game strategy", FUNDAMENTALS, "End-game strategy")],
    strategy: [S("iqp"), B("The pawn left behind", PLAN, "The pawn left behind", "The locked chain", "Two against three"), S("french"), P("plan-trade", "Trade the right pieces"), S("italian"),
      B("The attack", SENSE, "The seventh lecture: the attack at a quick pace", "The eighth lecture: the attack at a slow pace")],
    openings: [L("As White: every line", "italian", "london", "ruy", "queens-gambit", "english"), B("Two gambits", SENSE, "The fourth lecture: the Evans Gambit", "The fifth lecture: the King's Bishop's Gambit"),
      B("Lasker on the French", SENSE, "The sixth lecture: the French Defence")] },
  { adds: "Defence, quiet moves",
    tactics: [T("cut"), T("quiet"), T("defence"), B("Threats and patterns", MANUAL, "Desperadoes, intentions and threats", "Combinations that recur"), T("queenside"), P("defensiveMove", "Defensive moves")],
    endgames: [E("Rook endings that draw", "vancura", "four-three"), E("Knight against bishop", "good-knight", "trap-knight"), E("King walks", "reti", "mined"), B("Bishops and knights", HANDBOOK, "Bishops and knights"),
      E("Pawns on both wings", "both-wings"), E("Knight endings", "knight-pawn", "knight-corner", "knight-outside"), B("The king cut off", HANDBOOK, "The king cut off", "Rook against pawns"),
      B("Lasker's endgames", SENSE, "The tenth lecture: the end game and the principle of exhaustion", "The eleventh lecture: the king and the rook in the ending", "The twelfth lecture: rook, bishop and knight in the ending")],
    strategy: [B("The centre and development", SYSTEM, "The centre and development"), S("carlsbad"), B("The open file", SYSTEM, "The open file"), S("hole"), B("Kings on opposite sides", PLAN, "Kings on opposite sides", "The bigger half", "A piece shut out"),
      B("The seventh and eighth ranks", SYSTEM, "The seventh and eighth ranks"), S("caro"), B("The defence", SENSE, "The ninth lecture: the defence"), B("The passed pawn", SYSTEM, "The passed pawn"), S("nimzo"),
      B("Your move", PLAN, "When the pawns say nothing", "Your move"), B("Capablanca's games 1 to 6", FUNDAMENTALS, "Games 1 to 3: Marshall, Rubinstein, Janowski", "Games 4 to 6: Znosko-Borovsky, Lasker, Chajes")],
    openings: [L("Against 1.e4: every line", "e5", "scandi", "caro", "french", "accelerated-dragon"), L("Against 1.d4: every line", "qgd", "kid", "nimzo"),
      B("Openings and middle-games", FUNDAMENTALS, "Further openings and middle-games")] },
  { adds: "Prophylaxis, hard endings",
    tactics: [B("Power and prey", MANUAL, "The critic of combinations", "Power and prey"), P("sacrifice", "Sacrifices"), B("The pin", SYSTEM, "The pin"), T("zugzwang"), B("Discovered check", SYSTEM, "Discovered check"), P("mateIn4", "Mate in 4"),
      B("Zugzwang and stalemate", MANUAL, "Zugzwang, stalemate and the pawn", "Breaking through, and made-up combinations")],
    endgames: [E("Rook against a piece", "rook-v-bishop-hold", "rook-v-bishop-win", "rook-v-knight-hold"), B("Endgame strategy", SYSTEM, "The elements of endgame strategy"), E("Queen endings", "queen-v-cpawn", "queen-v-rook"),
      B("Queens", HANDBOOK, "Queens", "Queen and pawn"), E("A pawn up", "five-bb", "five-bn", "five-two"), B("Rooks and many pawns", HANDBOOK, "Rooks and many pawns", "Rook against bishop or knight"), E("The exchange up", "exchange-up", "bishop-pawn"),
      P("rookEndgame", "Rook endgames"), B("Finding the plan", HANDBOOK, "Finding the plan", "Winning a won game"), B("Deeper endings", HANDBOOK, "Kings and pawns, deeper", "Knights and bishops, deeper", "Draws you can build"),
      E("Mate with bishop and knight", "bishop-knight")],
    strategy: [B("Prophylaxis and the centre", SYSTEM, "Prophylaxis and the centre"), S("maroczy"), B("Exchanging", SYSTEM, "Exchanging"), B("The pawn chain", SYSTEM, "The pawn chain"), S("kid"), B("Doubled pawns and restraint", SYSTEM, "Doubled pawns and restraint"),
      B("The isolated queen's pawn", SYSTEM, "The isolated queen's pawn and its descendants"), S("dragon"), B("Overprotection and weak pawns", SYSTEM, "Overprotection and weak pawns"), B("Manoeuvring", SYSTEM, "Manoeuvring"),
      B("Capablanca's games 7 to 14", FUNDAMENTALS, "Games 7 to 9: Burn, Mieses, Teichmann", "Games 10 to 12: Marshall, Janowski, Chajes", "Games 13 and 14: Morrison, Marshall")],
    openings: [{ ...L("Against the Sicilian: every line", "alapin", "open-sicilian"), first: "e4" }, B("The chess revolution", SYSTEM, "The chess revolution of 1911 to 1914")] },
];

/**
 * The skills of a stage mixed into one order: each is spread evenly over the stage. `stops` = { track: [stop, ...] }.
 * The skill in `first` (someone's weakest) comes round sooner.
 */
export function mixed(stops, first = "") {
  return TRACKS.flatMap(({ id }) => (stops[id] || []).map((stop, k, all) => ({ stop: { ...stop, track: id }, at: ((k + 0.5) / all.length) * (id === first ? 0.6 : 1) - (id === first ? 0.05 : 0) })))
    .sort((a, b) => a.at - b.at).map((x) => x.stop);
}

/** The six stages: { adds, tracks: { track: [stop, ...] }, stops: all of them in the order to learn them }. */
export const STAGES = PLAN_OF_STAGES.map(({ adds, ...tracks }) => ({ adds, tracks, stops: mixed(tracks) }));

/**
 * The stage (0 to 5) of what no stop names. A chapter of a book that has stops comes after
 * the last of them; an ending goes by its kind.
 */
export const REST = {
  tactic: 3,
  plan: 4,
  opening: 3,
  book: 3,
  endings: { mates: 0, pawns: 2, rooks: 3, bishops: 4, knights: 4, "bishop-knight": 4, "rook-minor": 5, queens: 5 },
};

/** The picture of a puzzle theme: the position (pieces only) and the move its tile on the Puzzles page shows ("b" = seen from Black's side). */
export const PUZZLE_PICS = {
  "plan-king": ["r1b1k2r/3p1ppp/p3pn2/8/1P2P3/1B3N2/2Q2PPP/q1B1K2R", "e1g1"],
  "plan-file": ["3r1rk1/pp3pb1/2n1b1pp/4p3/4N1P1/2P1PB2/PqN1Q2P/R4RK1", "f1b1"],
  "sacrifice": ["6rk/4Q1pp/1p6/8/5NP1/4P3/P2p3K/5q2", "f4g6"],
  "plan-break": ["r1b2rk1/4qpp1/p1p5/4p1PQ/P1p5/5R2/1PP3PP/5R1K", "g5g6"],
  "plan-weak": ["r1bqk2r/p2pbpQ1/2p1p2p/8/8/2P1B3/P1P1BPPP/R3K2R", "e7f6", "b"],
  "plan-outpost": ["r4rk1/2n1qppp/P3p3/3p4/1b1N4/1N2P1B1/5PPP/R4QK1", "d4c6"],
  "mateIn4": ["6k1/5pp1/4p3/n4rPP/3p1NK1/8/2p5/1R6", "b1b8"],
  "plan-trade": ["5rk1/1p1b3p/2n1p1p1/pBPpP3/Q5pq/P1RR1rN1/1P3P1P/6K1", "d3f3"],
  hangingPiece: ["6k1/2r5/4Nbp1/5p1p/7P/5P2/2pK1BP1/8", "e6c7"],
  mateIn1: ["8/6pk/P3p3/1Pqp3p/K1b1p3/2Q5/1B6/8", "c3g7"],
  mateIn2: ["7k/7p/6pP/1B2p3/P2pr3/4b1K1/5r2/2R5", "c1c8"],
  mateIn3: ["5k2/5p1p/2n1pPp1/3p4/8/R6P/2r3PK/8", "a3a8"],
  defensiveMove: ["6k1/p5pp/8/1P6/P2p3P/B4RP1/8/1q4K1", "f3f1"],
  rookEndgame: ["8/3k3p/p2r4/1p2K1P1/7R/8/8/8", "h4h7"],
};
