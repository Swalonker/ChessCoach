// What is learnt on the Road to 2000 (road.js), stage by stage, in the order to learn it.
// roadview.js draws it; tools/build_road.mjs checks every name in here against the site.
//
// A stop is one thing to do, or a few small ones of a kind:
//   T(theme)                  a tactic of the Middlegame page (its id in tacticsdata.js)
//   E(name, ...endings)       endings of the Endgames page (their ids in endgames.js)
//   B(name, book, ...parts)   chapters of a book, by the titles of its parts (courses/<book>.json)
//   P(theme, name)            Lichess puzzles of one theme (its key in puzzles/themes.json); done at 20 solved at the first try
//   C(course)                 a whole course or book of courses/index.json
// and two kinds of fork, where one of the openings (their ids in openingsdata.js) is enough:
//   O(name, ...openings)      learn one of them: three steps of its page on Openings
//   L(name, ...openings)      know every line of the course of one of them
// A fork with `first: "e4"` is only for players who open with that move.
//
// To put something new on the road, add its stop to a stage. What no stop names still gets a
// place (REST below), so a new ending, tactic, opening, book or chapter shows up on its own.
// After a change to a book's chapters: node tools/build_road.mjs

const T = (id) => ({ kind: "tactic", id });
const E = (name, ...ids) => ({ kind: "endings", name, ids });
const B = (name, book, ...parts) => ({ kind: "book", name, book, parts });
const P = (id, name) => ({ kind: "puzzles", id, name, goal: 20 });
const C = (id) => ({ kind: "course", id });
const O = (name, ...ids) => ({ kind: "openings", name, ids });
const L = (name, ...ids) => ({ kind: "lines", name, ids });

const FUNDAMENTALS = "book-capablanca", HANDBOOK = "book-endgame", PLAN = "book-plan", SYSTEM = "book-nimzowitsch";
const SENSE = "book-lasker", MANUAL = "book-lasker-manual";

/** The six stages. A stage ends at the rating of the same place in EDGES (road.js). */
export const STAGES = [
  { name: "Loose pieces", stops: [
    P("hangingPiece", "Hanging pieces"),
    E("First checkmates", "ladder-mate", "queen-mate", "rook-mate"),
    O("As White", "italian", "london"),
    B("Bring your pieces out", SENSE, "The first lecture: mobilise"),
    P("mateIn1", "Mate in 1"),
    T("fork"),
    O("Against 1.e4", "e5", "scandi"),
    T("pin"),
    B("First principles", FUNDAMENTALS, "First principles: endings, middle-game and openings"),
    E("King and pawn", "pawn-win", "pawn-draw", "square"),
  ] },
  { name: "Tactics", stops: [
    T("skewer"),
    T("discovered"),
    O("Against 1.d4", "qgd", "kid"),
    B("The lone king", HANDBOOK, "The lone king"),
    T("backrank"),
    P("mateIn2", "Mate in 2"),
    E("More king and pawn", "lock-in", "outside-passer", "two-v-one"),
    T("mates"),
    B("King and one pawn", HANDBOOK, "King and one pawn"),
    T("doublecheck"),
    E("Queen against pawn", "queen-v-pawn"),
    B("Endgame principles", FUNDAMENTALS, "Further principles in end-game play"),
  ] },
  { name: "Combinations", stops: [
    T("defender"),
    T("deflect"),
    { ...O("Against the Sicilian", "alapin", "open-sicilian"), first: "e4" },
    B("Planning a win", FUNDAMENTALS, "Planning a win in middle-game play"),
    T("lure"),
    B("Lasker on the Ruy Lopez", SENSE, "The second lecture: the Ruy Lopez", "The third lecture: 3...a6"),
    E("Pawn majorities", "breakthrough", "majority", "three-v-two"),
    T("between"),
    B("Races and passed pawns", HANDBOOK, "Races and passed pawns"),
    P("trappedPiece", "Trapped pieces"),
    B("Two gambits", SENSE, "The fourth lecture: the Evans Gambit", "The fifth lecture: the King's Bishop's Gambit"),
    E("Rooks: the first rules", "rook-behind", "rook-v-pawn", "rook-trade"),
    B("General theory", FUNDAMENTALS, "General theory"),
    E("Bishops and corners", "wrong-pawn", "two-bishops"),
    B("Lasker on the French", SENSE, "The sixth lecture: the French Defence"),
    B("Draws worth knowing", HANDBOOK, "Draws worth knowing"),
  ] },
  { name: "Plans", stops: [
    B("Read the pawns", PLAN, "Read the pawns", "The empty file", "The lonely pawn"),
    T("clear"),
    L("As White: every line", "italian", "london", "ruy", "queens-gambit", "english"),
    E("Lucena and Philidor", "lucena", "philidor"),
    B("The pawn left behind", PLAN, "The pawn left behind", "The locked chain", "Two against three"),
    T("cut"),
    E("The king cut off", "cut-off", "short-side"),
    B("End-game strategy", FUNDAMENTALS, "End-game strategy"),
    T("xray"),
    E("Good and bad bishops", "opp-bishops", "bad-bishop"),
    B("Kings on opposite sides", PLAN, "Kings on opposite sides", "The bigger half", "A piece shut out"),
    P("mateIn3", "Mate in 3"),
    B("The attack", SENSE, "The seventh lecture: the attack at a quick pace", "The eighth lecture: the attack at a slow pace"),
    B("Rook and pawn", HANDBOOK, "Rook and pawn"),
    E("Knight against bishop", "good-knight", "trap-knight"),
    B("The defence", SENSE, "The ninth lecture: the defence"),
    B("Openings and middle-games", FUNDAMENTALS, "Further openings and middle-games"),
    E("Pawns on both wings", "both-wings"),
    B("Lasker's endgames", SENSE, "The tenth lecture: the end game and the principle of exhaustion", "The eleventh lecture: the king and the rook in the ending", "The twelfth lecture: rook, bishop and knight in the ending"),
    B("Your move", PLAN, "When the pawns say nothing", "Your move"),
    B("Capablanca's games 1 to 6", FUNDAMENTALS, "Games 1 to 3: Marshall, Rubinstein, Janowski", "Games 4 to 6: Znosko-Borovsky, Lasker, Chajes"),
  ] },
  { name: "Strategy", stops: [
    B("The centre and development", SYSTEM, "The centre and development"),
    E("Rook endings that draw", "vancura", "four-three"),
    L("Against 1.e4: every line", "e5", "scandi", "caro", "french", "accelerated-dragon"),
    B("The open file", SYSTEM, "The open file"),
    P("quietMove", "Quiet moves"),
    B("What a combination is", MANUAL, "What a combination is", "The motifs"),
    B("The seventh and eighth ranks", SYSTEM, "The seventh and eighth ranks"),
    E("King walks", "reti", "mined"),
    L("Against 1.d4: every line", "qgd", "kid", "nimzo"),
    B("The passed pawn", SYSTEM, "The passed pawn"),
    E("Knight endings", "knight-pawn", "knight-corner", "knight-outside"),
    B("Threats and patterns", MANUAL, "Desperadoes, intentions and threats", "Combinations that recur"),
    B("Exchanging", SYSTEM, "Exchanging"),
    B("Bishops and knights", HANDBOOK, "Bishops and knights"),
    B("Endgame strategy", SYSTEM, "The elements of endgame strategy"),
    E("A pawn up", "five-bb", "five-bn", "five-two"),
    B("The pin", SYSTEM, "The pin"),
    P("defensiveMove", "Defensive moves"),
    B("Power and prey", MANUAL, "The critic of combinations", "Power and prey"),
    B("Discovered check", SYSTEM, "Discovered check"),
    E("Bishop and pawn", "bishop-pawn"),
    B("The pawn chain", SYSTEM, "The pawn chain"),
    B("Capablanca's games 7 to 14", FUNDAMENTALS, "Games 7 to 9: Burn, Mieses, Teichmann", "Games 10 to 12: Marshall, Janowski, Chajes", "Games 13 and 14: Morrison, Marshall"),
  ] },
  { name: "Endgames", stops: [
    B("Prophylaxis and the centre", SYSTEM, "Prophylaxis and the centre"),
    E("Rook against a piece", "rook-v-bishop-hold", "rook-v-bishop-win", "rook-v-knight-hold"),
    { ...L("Against the Sicilian: every line", "alapin", "open-sicilian"), first: "e4" },
    B("Rook against bishop or knight", HANDBOOK, "Rook against bishop or knight"),
    B("Doubled pawns and restraint", SYSTEM, "Doubled pawns and restraint"),
    E("The exchange up", "exchange-up"),
    P("zugzwang", "Zugzwang"),
    B("Zugzwang and stalemate", MANUAL, "Zugzwang, stalemate and the pawn", "Breaking through, and made-up combinations"),
    B("The isolated queen's pawn", SYSTEM, "The isolated queen's pawn and its descendants"),
    E("Queen endings", "queen-v-cpawn", "queen-v-rook"),
    B("Queens", HANDBOOK, "Queens"),
    B("Overprotection and weak pawns", SYSTEM, "Overprotection and weak pawns"),
    P("rookEndgame", "Rook endgames"),
    B("Manoeuvring", SYSTEM, "Manoeuvring"),
    E("Mate with bishop and knight", "bishop-knight"),
    B("Finding the plan", HANDBOOK, "Finding the plan"),
    B("The chess revolution", SYSTEM, "The chess revolution of 1911 to 1914"),
  ] },
];

/**
 * The stage (0 to 5) of what no stop names. A chapter of a book that has stops comes after
 * the last of them; an ending goes by its kind.
 */
export const REST = {
  tactic: 3,
  opening: 3,
  book: 3,
  endings: { mates: 0, pawns: 2, rooks: 3, bishops: 4, knights: 4, "bishop-knight": 4, "rook-minor": 5, queens: 5 },
};

/** The picture of a puzzle theme: the position (pieces only) and the move its tile on the Puzzles page shows. */
export const PUZZLE_PICS = {
  hangingPiece: ["6k1/2r5/4Nbp1/5p1p/7P/5P2/2pK1BP1/8", "e6c7"],
  mateIn1: ["8/6pk/P3p3/1Pqp3p/K1b1p3/2Q5/1B6/8", "c3g7"],
  mateIn2: ["7k/7p/6pP/1B2p3/P2pr3/4b1K1/5r2/2R5", "c1c8"],
  mateIn3: ["5k2/5p1p/2n1pPp1/3p4/8/R6P/2r3PK/8", "a3a8"],
  trappedPiece: ["8/5p1p/4p1p1/4P1P1/2k1r2P/2P3B1/3K1P2/8", "f2f3"],
  quietMove: ["8/2p5/pb2pp2/2p5/4Pk1P/5N2/PP4K1/8", "h4h5"],
  defensiveMove: ["6k1/p5pp/8/1P6/P2p3P/B4RP1/8/1q4K1", "f3f1"],
  zugzwang: ["4n3/3k3p/2pB2pP/1pP2pP1/1P1K1P2/8/8/8", "d4e5"],
  rookEndgame: ["8/3k3p/p2r4/1p2K1P1/7R/8/8/8", "h4h7"],
};
