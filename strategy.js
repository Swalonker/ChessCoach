// Strategy: the openings in your archive, the standard plans for each, and the
// attacking chances you missed in them.
//
// The plans are general ideas for an opening family, written for study. They are
// not engine analysis of your games; the drills built from your mistakes are.

import { varied } from "./core.js?v=2026123131m";
import { openingWords } from "./sites.js?v=2026123131m";

// Mistakes where the engine's move was a forcing one: a mate, a check or a capture.
const ATTACK_TAGS = new Set(["Missed mate", "Missed tactic"]);

/** A pawn break: the engine's move is a pawn advance that attacks an enemy pawn or piece. */
export function isPawnBreak(m) {
  const san = m.best || "";
  if (!/^[a-h]/.test(san)) return false;
  const squares = san.match(/[a-h][1-8]/g);
  if (!squares) return false;
  const to = squares[squares.length - 1];
  const [placement, turn] = m.fen.split(" ");
  const rows = placement.split("/").map((row) => row.replace(/\d/g, (d) => ".".repeat(Number(d))));
  const file = to.charCodeAt(0) - 97, rank = Number(to[1]);
  const ahead = rank + (turn === "w" ? 1 : -1);
  if (ahead < 1 || ahead > 8) return false;
  const enemy = turn === "w" ? /[pnbrq]/ : /[PNBRQ]/;
  return [file - 1, file + 1].some((f) => f >= 0 && f < 8 && enemy.test(rows[8 - ahead][f]));
}

/** An attacking chance: a mate, check, capture or pawn break was the right move. */
export const isAttack = (m) =>
  ATTACK_TAGS.has(m.tag) || /[x+#]/.test(m.best || "") || isPawnBreak(m);

// Opening families by ECO code range. Each has plans for both sides.
const FAMILIES = [
  { from: "A00", to: "A39", name: "English and flank openings",
    white: ["Take queenside space with Rb1 and b4, and let the fianchettoed bishop press on the long diagonal.",
            "Keep the centre flexible, then break with d4 or e4 once your pieces are out."],
    black: ["Set up a reversed Sicilian with ...e5 and expand on the kingside with ...f5.",
            "In symmetrical lines, free your game with the ...d5 break."] },
  { from: "A40", to: "A49", name: "Queen's pawn systems (London, Torre, Trompowsky)",
    white: ["Plant a knight on e5 and support it with f4; then Qf3 and Bd3 aim at h7.",
            "When the centre is closed, start a kingside pawn storm. Against a fianchetto, h4-h5 opens the h-file."],
    black: ["Hit the centre and b2 with ...c5 and ...Qb6 before White is coordinated.",
            "Trade off the active dark-squared bishop with ...Bd6, and break with ...e5."] },
  { from: "A50", to: "A79", name: "Benoni and related Indian defences",
    white: ["Use the central majority: prepare e4-e5 with f4 and a knight on c4.",
            "Restrain ...b5 with a4 so that Black's queenside play never starts."],
    black: ["Mobilise the queenside majority with ...a6 and ...b5.",
            "Press on the e-file and the long diagonal; the bishop on g7 is your best piece."] },
  { from: "A80", to: "A99", name: "Dutch Defence",
    white: ["Break with e4 to open the centre while Black's king is draughty.",
            "Target the weakened e6 and e5 squares; against the Leningrad, h4-h5 is a direct try."],
    black: ["Attack on the kingside: ...Qe8-h5, a knight to e4 or g4, and the ...f4 push.",
            "Keep control of e4; if White plays e4 under good conditions, the attack fades."] },
  { from: "B00", to: "B09", name: "Scandinavian, Alekhine, Pirc and Modern",
    white: ["Gain time by attacking the exposed queen or knight, and build a broad centre.",
            "Against the Pirc and Modern: Be3, Qd2, Bh6 and h4-h5 to trade the bishop and open the h-file."],
    black: ["Let White build the centre, then strike it with ...c5 or ...e5.",
            "Pressure d4 with pieces; an over-extended centre becomes a target."] },
  { from: "B10", to: "B19", name: "Caro-Kann Defence",
    white: ["In the Advance, use your space: g4 and h4 chase the bishop and start a kingside attack.",
            "In the Panov and Exchange, play for active pieces: Bd3, Ne5 and a queen swing to the kingside."],
    black: ["Undermine d4 with ...c5, usually after ...e6 and getting the bishop outside the pawn chain.",
            "Your structure is sound, so trades favour you; meet a premature attack with a central break."] },
  { from: "B20", to: "B99", name: "Sicilian Defence",
    white: ["In the Open Sicilian, castle long and storm with f3, g4 and h4 (the English Attack).",
            "Watch for Nd5 and for sacrifices on e6 or b5 while Black's king is still in the centre."],
    black: ["Use the half-open c-file: ...Rc8, ...b5-b4 to drive the knight, and the exchange sacrifice on c3.",
            "The ...d5 break at the right moment solves most of your problems at once."] },
  { from: "C00", to: "C19", name: "French Defence",
    white: ["After e5 you own the kingside: Qg4, h4-h5 and Bd3 aiming at h7.",
            "With no black knight on f6, check the Greek gift Bxh7+ followed by Ng5+ and Qh5."],
    black: ["Attack the pawn chain at its base with ...c5 and its head with ...f6.",
            "...Qb6 presses on d4 and b2; solve the bad light-squared bishop with ...b6 and ...Ba6."] },
  { from: "C20", to: "C39", name: "King's Gambit, Vienna and bishop's openings",
    white: ["Open the f-file and aim everything at f7: Bc4, O-O and a rook on f1.",
            "Development matters more than material here; every tempo counts."],
    black: ["Return the pawn with ...d5 to free your pieces.",
            "Use ...Qh4+ ideas only when they gain time; otherwise finish development first."] },
  { from: "C40", to: "C49", name: "Petrov, Philidor, Scotch and Four Knights",
    white: ["Open the centre with d4 while you are ahead in development.",
            "Use the e-file and the d5 square; simple piece activity is the attack."],
    black: ["Develop solidly and prepare the freeing ...d5 break.",
            "Trade a pair of pieces when cramped, and challenge the e-file."] },
  { from: "C50", to: "C59", name: "Italian Game and Two Knights",
    white: ["Build the centre with c3 and d4, with the bishop on c4 aimed at f7.",
            "In slow lines, route the knight Nbd2-f1-g3 and attack on the kingside; against the Two Knights, Ng5 hits f7 at once."],
    black: ["Strike back with ...d5 as soon as it works tactically.",
            "Chase or trade the c4 bishop with ...Na5 or ...Be6; it is White's main attacker."] },
  { from: "C60", to: "C99", name: "Ruy Lopez",
    white: ["Keep pressure on e5 and build the c3-d4 centre.",
            "Bring the knight Nbd2-f1-g3 to the kingside, and use a4 as a lever on the queenside."],
    black: ["Gain queenside space with ...b5, ...Na5 and ...c5.",
            "Know the ...d5 break: in the Marshall it is a pawn sacrifice for a direct kingside attack."] },
  { from: "D00", to: "D05", name: "Queen's pawn game (London, Colle, Stonewall)",
    white: ["Plant a knight on e5 and support it with f4; then Qf3 and Bd3 aim at h7.",
            "In the Colle, the e4 break opens the bishop's diagonal toward the king."],
    black: ["Hit the centre and b2 with ...c5 and ...Qb6 before White is coordinated.",
            "Trade off the active dark-squared bishop with ...Bd6, and break with ...e5."] },
  { from: "D06", to: "D69", name: "Queen's Gambit and Slav",
    white: ["In the Exchange structure, run the minority attack b4-b5 to create a weak pawn on c6.",
            "With an isolated d-pawn, attack with pieces: Bd3, Qd3, Ne5 and the d4-d5 break."],
    black: ["Free your game with ...c5 or ...e5; one of the two breaks decides the opening.",
            "In the Slav, develop the bishop to f5 or g4 before ...e6, and use ...Ne4 to trade pieces."] },
  { from: "D70", to: "D99", name: "Grünfeld Defence",
    white: ["Use the big centre: push d5 at the right moment, or attack with h4-h5 against the fianchetto.",
            "Keep the centre protected; if it survives, your space decides."],
    black: ["Attack the centre from the side with ...c5, ...Nc6 and the g7 bishop on d4.",
            "After trades, the queenside pawn majority is your long-term winning plan."] },
  { from: "E00", to: "E59", name: "Catalan, Queen's Indian and Nimzo-Indian",
    white: ["With the bishop pair, open the centre: f3 and e4 is the standard expansion.",
            "In the Catalan, the g2 bishop presses the long diagonal; win the c4 pawn back with tempo."],
    black: ["In the Nimzo, blockade the doubled c-pawns and attack c4 with ...Ba6 and ...Na5.",
            "Control e4: ...Bb7, ...Ne4 and ...f5 give you a kingside initiative."] },
  { from: "E60", to: "E99", name: "King's Indian Defence",
    white: ["Play on the queenside: the c5 break, b4 and a knight heading for c4 or d3.",
            "In the Sämisch: Be3, Qd2, Bh6 and h4-h5 turn the tables on the kingside."],
    black: ["Run the classic pawn storm: ...f5-f4, then ...g5-g4, with the pieces behind the pawns.",
            "Regroup with ...Ne8 or ...Nh5, ...Rf7 and ...Bf8; speed matters, since White attacks on the other wing."] },
];

const GENERIC = {
  name: "Other openings",
  white: ["Attack where you have more space and more pieces, and open lines there with a pawn break.",
          "Bring the last piece into play before you sacrifice anything."],
  black: ["Attack where you have more space and more pieces, and open lines there with a pawn break.",
          "Bring the last piece into play before you sacrifice anything."],
};

function header(pgn, name) {
  const found = new RegExp(`\\[${name} "([^"]*)"\\]`).exec(pgn || "");
  return found ? found[1] : "";
}

/** The ECO code, family and readable name of the opening of an archived game. */
export function openingOf(game) {
  const eco = (header(game.pgn, "ECO") || (/^[A-E]\d\d$/.test(game.opening) ? game.opening : "")).toUpperCase();
  const family = FAMILIES.find((f) => eco >= f.from && eco <= f.to) || GENERIC;

  // Lichess names the opening; Chess.com puts the name in the ECOUrl header.
  let name = header(game.pgn, "Opening") || (/^[A-E]\d\d$/.test(game.opening) ? "" : game.opening);
  if (!name) {
    const slug = header(game.pgn, "ECOUrl").split("/").pop() || "";
    name = openingWords(slug.replace(/-\d.*$/, "").replace(/-/g, " ").trim());
  }
  return { eco, family, name: name || family.name };
}

/**
 * Group the archive by opening family and the colour you played.
 * Returns one entry per group, most played first.
 */
export function openingReport(games) {
  const groups = new Map();
  for (const game of games) {
    const { family, name } = openingOf(game);
    const key = family.name + "|" + game.colour;
    if (!groups.has(key)) {
      groups.set(key, { key, family, colour: game.colour, games: [], names: new Map() });
    }
    const group = groups.get(key);
    group.games.push(game);
    // Lichess writes "Caro-Kann Defense: Advance Variation" and Chess.com the same words without the colon: one line, in Lichess's spelling.
    const line = name.toLowerCase().replace(/[^a-z]/g, ""), seen = group.names.get(line) || { name, games: 0 };
    group.names.set(line, { name: seen.name.includes(":") ? seen.name : name, games: seen.games + 1 });
  }

  return [...groups.values()].map((group) => {
    const n = group.games.length;
    const points = group.games.reduce((sum, g) => sum + (g.result === "Win" ? 1 : g.result === "Draw" ? 0.5 : 0), 0);
    const mistakes = group.games.flatMap((g) => g.mistakes);
    const firsts = group.games.filter((g) => g.mistakes.length)
      .map((g) => Math.min(...g.mistakes.map((m) => m.move_no)));
    const byTag = {};
    for (const m of mistakes) byTag[m.tag] = (byTag[m.tag] || 0) + m.drop;
    const mine = group.colour === "White" ? group.family.white : group.family.black;
    const theirs = group.colour === "White" ? group.family.black : group.family.white;
    return {
      key: group.key,
      name: group.family.name,
      colour: group.colour,
      lines: [...group.names.values()].sort((a, b) => b.games - a.games).slice(0, 3).map((line) => line.name),
      games: n,
      score: Math.round((100 * points) / n),
      avgLoss: Math.round((100 * group.games.reduce((s, g) => s + g.avg_loss, 0)) / n) / 100,
      mistakesPerGame: Math.round((10 * mistakes.length) / n) / 10,
      firstMistake: firsts.length ? Math.round(firsts.reduce((a, b) => a + b, 0) / firsts.length) : null,
      weakest: Object.entries(byTag).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([tag]) => tag),
      plan: mine,
      opponentPlan: mine.includes(theirs[0]) ? "" : theirs[0],
      attackIds: drillIds(mistakes.filter(isAttack)),
      allIds: drillIds(mistakes),
    };
  }).sort((a, b) => b.games - a.games);
}

/** Up to ten puzzle ids, new ones first and varied each time, leaving out mastered puzzles. */
export function drillIds(mistakes, size = 10) {
  return varied(mistakes, size).map((m) => m.id);
}

// ------------------------------------------------------ recommended puzzles
// Fresh puzzles for the things you get wrong. The page cannot load puzzles from
// other sites, so each recommendation links to the matching Lichess puzzle theme.
const THEMES = {
  mateIn1: "Mate in 1", mateIn2: "Mate in 2", backRankMate: "Back rank mate",
  defensiveMove: "Defensive move", hangingPiece: "Hanging piece", fork: "Fork", pin: "Pin",
  discoveredAttack: "Discovered attack", quietMove: "Quiet move", advancedPawn: "Advanced pawn",
  kingsideAttack: "Kingside attack", opening: "Opening", endgame: "Endgame",
  rookEndgame: "Rook endgame", pawnEndgame: "Pawn endgame",
};
const BY_TAG = {
  "Missed mate": ["mateIn2", "mateIn1"],
  "Allowed mate": ["defensiveMove", "backRankMate"],
  "Lost material": ["hangingPiece", "defensiveMove"],
  "Missed tactic": ["fork", "pin", "discoveredAttack"],
  "Positional / other": ["quietMove"],
};
const REASON = {
  "Missed mate": "missing mates", "Allowed mate": "allowing mates", "Lost material": "losing material",
  "Missed tactic": "missing tactics", "Positional / other": "misjudging quiet positions",
};
const BY_PHASE = { Opening: ["opening"], Endgame: ["endgame", "rookEndgame", "pawnEndgame"] };
const LICHESS_OPENINGS = [
  [/sicilian/i, "Sicilian_Defense"], [/french/i, "French_Defense"], [/caro.?kann/i, "Caro-Kann_Defense"],
  [/italian|giuoco/i, "Italian_Game"], [/ruy lopez|spanish/i, "Ruy_Lopez"], [/scandinavian/i, "Scandinavian_Defense"],
  [/scotch/i, "Scotch_Game"], [/philidor/i, "Philidor_Defense"], [/english/i, "English_Opening"],
  [/queen'?s gambit/i, "Queens_Gambit_Declined"], [/queen'?s pawn|london|colle/i, "Queens_Pawn_Game"],
];
const lichess = (key) => "https://lichess.org/training/" + key;

/**
 * Up to `size` puzzle themes, ranked by the winning chances each one's kind of
 * mistake cost you, plus the opening that costs you most per game.
 */
export function recommendations(games, size = 5) {
  const mistakes = games.flatMap((g) => g.mistakes);
  const total = mistakes.reduce((sum, m) => sum + m.drop, 0);
  if (!total) return [];
  const weight = {}, why = {}, linked = {};
  let current = null;   // the mistake being counted, so each counts once per theme
  const add = (key, m, reason) => {
    weight[key] = (weight[key] || 0) + m.drop;
    (linked[key] = linked[key] || new Set()).add(current);
    (why[key] = why[key] || {})[reason] = (why[key][reason] || 0) + m.drop;
  };
  for (const m of mistakes) {
    current = m;
    const themes = BY_TAG[m.tag] || BY_TAG["Positional / other"];
    themes.forEach((key, i) => add(key, { drop: m.drop / (i + 1) }, REASON[m.tag] || REASON["Positional / other"]));
    (BY_PHASE[m.phase] || []).forEach((key, i) => add(key, { drop: m.drop / (i + 1) }, "slipping in the " + m.phase.toLowerCase()));
    if (isPawnBreak(m)) add("advancedPawn", { drop: m.drop / 2 }, "missing pawn breaks");
    else if (isAttack(m) && m.phase === "Middlegame") add("kingsideAttack", { drop: m.drop / 2 }, "missing attacking moves");
  }
  const top = Object.entries(weight).sort((a, b) => b[1] - a[1]).slice(0, size).map(([key]) => {
    const reason = Object.entries(why[key]).sort((a, b) => b[1] - a[1])[0][0];
    return { name: THEMES[key], url: lichess(key), share: Math.round((100 * [...linked[key]].reduce((sum, m) => sum + m.drop, 0)) / total),
      reason: "You lose points by " + reason };
  });
  // The opening where you lose the most per game, if Lichess has puzzles for it.
  const worst = openingReport(games).filter((g) => g.mistakesPerGame > 0)
    .sort((a, b) => b.avgLoss - a.avgLoss)
    .map((g) => ({ g, hit: LICHESS_OPENINGS.find(([re]) => re.test(g.name + " " + g.lines.join(" "))) }))
    .find((x) => x.hit);
  if (worst) {
    top.push({ name: worst.g.name + " puzzles", url: lichess(worst.hit[1]), share: null,
      reason: `Positions from the opening that costs you most (${worst.g.avgLoss.toFixed(1)} points lost per move as ${worst.g.colour})` });
  }
  return top;
}

// ------------------------------------------------------------ plan puzzles
// Puzzles for each opening family, with the follow-up moves: you play a move,
// your opponent replies, you play on. Positions come from games in that
// opening; every move of each line was checked with Stockfish (depth 20): each
// of your moves is the only one that keeps the full advantage. The data is in
// RAW_PLANS below, generated offline; the hint and step texts are plain words.
const FAMILY_NAMES = [...FAMILIES.map((f) => f.name), GENERIC.name];

/** The opening families that have plan puzzles, in the Strategy page's order. */
export function planFamilies() {
  return FAMILY_NAMES.map((name) => {
    const list = PLAN_PUZZLES.filter((p) => p.family === name);
    const white = list.some((p) => p.side === "w"), black = list.some((p) => p.side === "b");
    return { name, count: list.length, sides: white && black ? "As White and as Black" : white ? "As White" : "As Black" };
  }).filter((f) => f.count);
}

const RAW_PLANS = [
  {"id": "plan-benoni-w-1", "family": "Benoni and related Indian defences", "side": "w", "fen": "1rb1r3/q1Nk1pbp/p2P2p1/1pn1P1Nn/2p5/4B3/PP2B1PP/R2Q1R1K w - - 8 20", "last": "h8e8", "lastSan": "Re8", "sol": ["e2g4", "f7f5", "e5f6", "c5e6", "f6f7"], "hint": "Think of your bishop to start the attack with a check.", "steps": ["Next: your e-pawn gives check.", "Next: your f-pawn."]},
  {"id": "plan-benoni-w-2", "family": "Benoni and related Indian defences", "side": "w", "fen": "1r2rqk1/ppnb1pbp/3p1np1/2pP4/P1N1PP1B/2N2B2/1P4PP/R2Q1R1K w - - 5 18", "last": "c8b8", "lastSan": "Rb8", "sol": ["e4e5", "d6e5", "f4e5"], "hint": "Think of your e-pawn: a sacrifice starts the attack.", "steps": ["Next: your f-pawn takes."]},
  {"id": "plan-caro-b-1", "family": "Caro-Kann Defence", "side": "b", "fen": "r3k2r/pp3p1p/1qn5/2bQ4/4p1b1/2P2N2/PP2BPPP/RN3RK1 b kq - 0 13", "last": "b3d5", "lastSan": "Qxd5", "sol": ["e4f3", "e2f3", "g4f3", "d5f3", "b6b2"], "hint": "Think of your e-pawn to start the attack.", "steps": ["Next: your bishop takes.", "Next: your queen takes."]},
  {"id": "plan-caro-b-2", "family": "Caro-Kann Defence", "side": "b", "fen": "r3kb1r/pp2nppp/2n1p3/3PPb2/1q1p4/2N1BN2/PP1QBPPP/R4RK1 b kq - 0 11", "last": "c4d5", "lastSan": "cxd5", "sol": ["d4e3", "d2e3", "e7d5", "c3d5", "e6d5"], "hint": "Think of your d-pawn to start the attack.", "steps": ["Next: your knight takes.", "Next: your e-pawn takes."]},
  {"id": "plan-caro-w-3", "family": "Caro-Kann Defence", "side": "w", "fen": "rn1qkbnr/pp3ppp/2p1p3/3pPb2/3P3P/8/PPP2PP1/RNBQKBNR w KQkq - 0 5", "last": "e7e6", "lastSan": "e6", "sol": ["g2g4", "f5e4", "f2f3", "e4c2", "d1c2"], "hint": "Think of your g-pawn: chase the bishop with your pawns.", "steps": ["Next: your f-pawn.", "Next: your queen takes."]},
  {"id": "plan-dutch-b-1", "family": "Dutch Defence", "side": "b", "fen": "3r1rk1/1b1p2pp/np2pbq1/B7/2p1p3/PB2PN2/1P2RPPP/2RQ2K1 b - - 0 19", "last": "d2a5", "lastSan": "Bxa5", "sol": ["e4f3", "g2g3", "f3e2", "d1e2", "c4b3"], "hint": "Think of your e-pawn to start the attack.", "steps": ["Next: your f-pawn takes.", "Next: your c-pawn takes."]},
  {"id": "plan-dutch-w-2", "family": "Dutch Defence", "side": "w", "fen": "rnbqkbn1/ppppp3/7r/6pp/3P1p2/3BP1B1/PPP2PPP/RN1QK1NR w KQq - 2 7", "last": "h8h6", "lastSan": "Rh6", "sol": ["d1h5", "h6h5", "d3g6"], "hint": "Think of your queen: a sacrifice opens the way to the king.", "steps": ["Next: your bishop finishes it."]},
  {"id": "plan-dutch-w-3", "family": "Dutch Defence", "side": "w", "fen": "r1b1k2r/ppBp2pp/4q3/5p1n/2P5/2NB4/PP2QPPP/R3R1K1 w kq - 1 14", "last": "f7e6", "lastSan": "Qe6", "sol": ["e2h5", "g7g6", "h5h6", "e8f7", "c7e5"], "hint": "Think of your queen to start the attack with a check.", "steps": ["Next: your queen.", "Next: your bishop."]},
  {"id": "plan-english-b-1", "family": "English and flank openings", "side": "b", "fen": "r4rk1/pp3ppp/8/1Qp5/1n1p1Pb1/4q1PB/PP2P1KP/RN5R b - - 10 19", "last": "f2g2", "lastSan": "Kg2", "sol": ["e3e4", "g2f2", "g4h3", "b1d2", "e4e3"], "hint": "Think of your queen to start the attack with a check.", "steps": ["Next: your bishop takes.", "Next: your queen gives check."]},
  {"id": "plan-french-w-1", "family": "French Defence", "side": "w", "fen": "r4b1r/1pq1kPp1/pn4Bp/2p1P3/6b1/P1P2N2/2P2BPP/1R1Q1RK1 w - - 1 19", "last": "c8g4", "lastSan": "Bg4", "sol": ["f2h4", "e7e6", "f3g5", "e6e7", "g5h7"], "hint": "Think of your bishop to start the attack with a check.", "steps": ["Next: your knight gives check.", "Next: your knight gives check."]},
  {"id": "plan-grunfeld-b-1", "family": "Grünfeld Defence", "side": "b", "fen": "rn2k2r/pp2ppbp/6p1/q7/3pP1b1/2P2N1P/P2B1PP1/1R1QKB1R b Kkq - 0 11", "last": "h2h3", "lastSan": "h3", "sol": ["g4f3", "c3d4", "f3d1"], "hint": "Think of your bishop to start the attack.", "steps": ["Next: your bishop takes."]},
  {"id": "plan-grunfeld-w-2", "family": "Grünfeld Defence", "side": "w", "fen": "r1bqk2r/pp1nppbp/6p1/8/2BNP3/2P5/P4PPP/R1BQK2R w KQkq - 1 10", "last": "b8d7", "lastSan": "Nd7", "sol": ["c4f7", "e8f7", "d1b3", "f7e8", "d4e6"], "hint": "Think of your bishop: a sacrifice starts the attack.", "steps": ["Next: your queen gives check.", "Next: your knight."]},
  {"id": "plan-grunfeld-w-3", "family": "Grünfeld Defence", "side": "w", "fen": "r2q1rk1/5pbp/1p3np1/p1pPp3/3NPB2/2N5/PP2QPPP/3RK2R w K e6 0 16", "last": "e7e5", "lastSan": "e5", "sol": ["d4c6", "e5f4", "c6d8"], "hint": "Think of your knight to start the attack.", "steps": ["Next: your knight takes."]},
  {"id": "plan-italian-b-1", "family": "Italian Game and Two Knights", "side": "b", "fen": "r3k2r/ppp2ppp/2nb4/3p4/3Nn2q/1BN2P1b/PPP3P1/R1BQ1RK1 b kq - 1 10", "last": "b1c3", "lastSan": "Nc3", "sol": ["h4g3", "f1f2", "g3f2", "g1h1", "f2g2"], "hint": "Think of your queen: it starts a mating attack.", "steps": ["Next: your queen takes.", "Next: your queen finishes it."]},
  {"id": "plan-italian-b-2", "family": "Italian Game and Two Knights", "side": "b", "fen": "r1bqkb1r/ppp2pp1/5n1p/n2Pp3/2B1N3/3P4/PPP2PPP/RNBQK2R b KQkq - 1 7", "last": "g5e4", "lastSan": "Ne4", "sol": ["f6e4", "c4b5", "c7c6", "b5c6", "b7c6"], "hint": "Think of your knight to start the attack.", "steps": ["Next: your c-pawn.", "Next: your b-pawn takes."]},
  {"id": "plan-italian-w-3", "family": "Italian Game and Two Knights", "side": "w", "fen": "r1bq1k1r/pp1p1Npp/3p1n2/n7/2B5/2P5/P4PPP/R1BQR1K1 w - - 1 15", "last": "c6a5", "lastSan": "Na5", "sol": ["d1d6", "d8e7", "d6e7", "f8g8", "f7h6"], "hint": "Think of your queen: it starts a mating attack.", "steps": ["Next: your queen takes.", "Next: your knight finishes it."]},
  {"id": "plan-italian-w-4", "family": "Italian Game and Two Knights", "side": "w", "fen": "r3kb1r/1p1b1ppp/p3q3/n2NQ3/7P/8/PPPP1PP1/RNB1K2R w KQkq - 0 15", "last": "c8d7", "lastSan": "Bxd7", "sol": ["d5c7", "e8e7", "c7e6"], "hint": "Think of your knight to start the attack with a check.", "steps": ["Next: your knight takes."]},
  {"id": "plan-kid-b-1", "family": "King's Indian Defence", "side": "b", "fen": "r1bq1rk1/ppp4p/3P2nb/3Pp2n/4Pp2/2NN1Pp1/PP2B1PP/2RQBR1K b - - 2 19", "last": "g1h1", "lastSan": "Kh1", "sol": ["d8h4", "h2h3", "c8h3", "e1g3", "f4g3"], "hint": "Think of your queen to start the attack.", "steps": ["Next: your bishop takes.", "Next: your f-pawn takes."]},
  {"id": "plan-kid-b-2", "family": "King's Indian Defence", "side": "b", "fen": "r1b2rk1/1pp3b1/3p1qpp/p1nP4/2P1pp1P/1PB2N2/P3BPP1/R1Q2K1R b - - 3 17", "last": "d2c3", "lastSan": "Bc3", "sol": ["f6c3", "c1c3", "g7c3"], "hint": "Think of your queen: a sacrifice starts the attack.", "steps": ["Next: your bishop takes."]},
  {"id": "plan-kid-w-3", "family": "King's Indian Defence", "side": "w", "fen": "r1nqnrk1/1ppb2bp/3P2p1/3Pp1N1/PQ2Pp2/2N1B3/4BPPP/1R3RK1 w - - 1 18", "last": "e7c8", "lastSan": "Nc8", "sol": ["g5e6", "d7e6", "d5e6"], "hint": "Think of your knight: a sacrifice starts the attack.", "steps": ["Next: your d-pawn takes."]},
  {"id": "plan-kid-w-4", "family": "King's Indian Defence", "side": "w", "fen": "r2q1rk1/ppp3bp/3p2p1/3Ppn2/PPP1N1b1/R4NPn/5P1P/2BQRBK1 w - - 1 16", "last": "f4h3", "lastSan": "Nh3+", "sol": ["f1h3", "g4h3", "f3g5"], "hint": "Think of your bishop to start the attack.", "steps": ["Next: your knight."]},
  {"id": "plan-kingsgambit-b-1", "family": "King's Gambit, Vienna and bishop's openings", "side": "b", "fen": "rnbqk1nr/pppp1ppp/8/2b1P3/4P3/8/PPPP2PP/RNBQKBNR b KQkq - 0 3", "last": "f4e5", "lastSan": "fxe5", "sol": ["d8h4", "g2g3", "h4e4", "d1e2", "e4h1"], "hint": "Think of your queen to start the attack with a check.", "steps": ["Next: your queen takes.", "Next: your queen takes."]},
  {"id": "plan-kingsgambit-b-2", "family": "King's Gambit, Vienna and bishop's openings", "side": "b", "fen": "r1bqk2r/pp3ppp/2n2n2/2b5/2B1pP2/2N4P/PPPP2P1/R1BQK1NR b KQkq - 0 8", "last": "h2h3", "lastSan": "h3", "sol": ["c5g1", "h1g1", "d8d4", "g1f1", "d4c4"], "hint": "Think of your bishop to start the attack.", "steps": ["Next: your queen.", "Next: your queen takes."]},
  {"id": "plan-kingsgambit-w-3", "family": "King's Gambit, Vienna and bishop's openings", "side": "w", "fen": "r1bb1kr1/ppNq1p2/2p4p/2n3pQ/2BN4/6PP/PPPB1P2/3RR1K1 w - - 3 18", "last": "d6d7", "lastSan": "Qd7", "sol": ["h5h6", "g8g7", "d4f5", "c5e6", "c7e6"], "hint": "Think of your queen to start the attack with a check.", "steps": ["Next: your knight.", "Next: your knight takes."]},
  {"id": "plan-kingsgambit-w-4", "family": "King's Gambit, Vienna and bishop's openings", "side": "w", "fen": "rnbq1rk1/4b1pp/2p2p2/pp6/3PQB2/3B1N2/PPP3PP/R4RK1 w - - 0 14", "last": "f7f6", "lastSan": "f6", "sol": ["e4h7", "g8f7", "h7h5", "f7g8", "d3h7"], "hint": "Think of your queen to start the attack with a check.", "steps": ["Next: your queen gives check.", "Next: your bishop gives check."]},
  {"id": "plan-london-b-1", "family": "Queen's pawn systems (London, Torre, Trompowsky)", "side": "b", "fen": "r1b1kbnr/pp3ppp/8/3pN3/2Pn1B2/1QN5/P3BKPP/R7 b kq - 0 12", "last": "g1f2", "lastSan": "Kxf2", "sol": ["d4b3", "a2b3", "f8c5"], "hint": "Think of your knight to start the attack.", "steps": ["Next: your bishop gives check."]},
  {"id": "plan-london-w-2", "family": "Queen's pawn systems (London, Torre, Trompowsky)", "side": "w", "fen": "r1bqkb1r/p2pnpp1/1p2pn1p/2pP4/7B/4PN2/PPP1BPPP/RN1QK2R w KQkq - 1 8", "last": "c6e7", "lastSan": "Ne7", "sol": ["d5e6", "d7e6", "d1d8", "e8d8", "f3e5"], "hint": "Think of your d-pawn to start the attack.", "steps": ["Next: your queen takes.", "Next: your knight."]},
  {"id": "plan-nimzo-w-1", "family": "Catalan, Queen's Indian and Nimzo-Indian", "side": "w", "fen": "rnqrk3/1bp1b1pp/1p6/p3N3/8/2N3P1/PP3PBP/R1BQ1RK1 w - - 1 15", "last": "f7e8", "lastSan": "Ke8", "sol": ["d1h5", "g7g6", "h5h7", "c8f5", "g2h3"], "hint": "Think of your queen to start the attack with a check.", "steps": ["Next: your queen takes.", "Next: your bishop."]},
  {"id": "plan-nimzo-w-2", "family": "Catalan, Queen's Indian and Nimzo-Indian", "side": "w", "fen": "r1bq1rk1/1p1nbpp1/p3pn1p/5N2/2N5/4P1P1/PPQ2PBP/R1BR2K1 w - - 2 16", "last": "b8d7", "lastSan": "Nbd7", "sol": ["f5e7", "d8e7", "b2b3"], "hint": "Think of your knight to start the attack with a check.", "steps": ["Next: your b-pawn."]},
  {"id": "plan-other-b-1", "family": "Other openings", "side": "b", "fen": "r4bk1/pp3ppp/2n2n2/3p1bB1/P1NP4/6PN/1q2rPBP/2RQ1K1R b - - 0 17", "last": "d2c4", "lastSan": "Nxc4", "sol": ["d5c4", "d1e2", "f5d3", "e2d3", "c4d3"], "hint": "Think of your d-pawn to start the attack.", "steps": ["Next: your bishop.", "Next: your c-pawn takes."]},
  {"id": "plan-other-b-2", "family": "Other openings", "side": "b", "fen": "3rkb1r/1pp2Np1/2n1b2p/pP6/8/P1q3PP/3B1PB1/R2QK2R b KQk - 0 15", "last": "c1d2", "lastSan": "Bxd2", "sol": ["d8d2", "d1d2", "c3a1"], "hint": "Think of your rook: a sacrifice starts the attack.", "steps": ["Next: your queen takes."]},
  {"id": "plan-other-w-3", "family": "Other openings", "side": "w", "fen": "rnbqkbnr/pppp2pp/8/4p3/4P3/8/PPPP1PPP/RNBQKB1R w KQkq - 0 4", "last": "f6e5", "lastSan": "fxe5", "sol": ["d1h5", "e8e7", "h5e5"], "hint": "Think of your queen to start the attack with a check.", "steps": ["Next: your queen takes."]},
  {"id": "plan-other-w-4", "family": "Other openings", "side": "w", "fen": "r1bqk1nr/pppn3p/5pNb/1B1p3Q/4P3/8/PPPP1PPP/RNB1K2R w KQkq - 1 7", "last": "f8h6", "lastSan": "Bh6", "sol": ["g6e5", "e8e7", "h5f7", "e7d6", "f7d5"], "hint": "Think of your knight to start the attack with a check.", "steps": ["Next: your queen gives check.", "Next: your queen takes."]},
  {"id": "plan-petrov-b-1", "family": "Petrov, Philidor, Scotch and Four Knights", "side": "b", "fen": "r1b1k1nr/ppp2ppp/2p2q2/1B1Q4/4P3/4b3/PPP2PPP/RN2K2R b KQkq - 1 8", "last": "f1b5", "lastSan": "Bb5", "sol": ["f6f2", "e1d1", "c8g4", "b5e2", "f2e2"], "hint": "Think of your queen: it starts a mating attack.", "steps": ["Next: your bishop gives check.", "Next: your queen finishes it."]},
  {"id": "plan-petrov-w-2", "family": "Petrov, Philidor, Scotch and Four Knights", "side": "w", "fen": "rnbqkb1r/pppp1ppp/5n2/4N3/8/8/PPPPQPPP/RNB1KB1R w KQkq - 2 5", "last": "e4f6", "lastSan": "Nf6", "sol": ["e5c6", "d8e7", "c6e7"], "hint": "Think of your knight: move it and uncover your queen on the e-file.", "steps": ["Next: your knight takes."]},
  {"id": "plan-petrov-w-3", "family": "Petrov, Philidor, Scotch and Four Knights", "side": "w", "fen": "r1bqr1k1/2p2ppp/p2p1n2/1p1nN3/4PP2/1B1P4/PPP3PP/R1BQ1RK1 w - - 0 13", "last": "d7d6", "lastSan": "d6", "sol": ["e5c6", "d8d7", "e4d5"], "hint": "Think of your knight to start the attack.", "steps": ["Next: your e-pawn takes."]},
  {"id": "plan-qgslav-b-1", "family": "Queen's Gambit and Slav", "side": "b", "fen": "r1bqkb1r/pppn1ppp/5n2/3N2B1/3P4/8/PP2PPPP/R2QKBNR b KQkq - 0 6", "last": "c3d5", "lastSan": "Nxd5", "sol": ["f6d5", "g5d8", "f8b4"], "hint": "Think of your knight: take back, even if it costs your queen.", "steps": ["Next: your bishop gives check."]},
  {"id": "plan-qgslav-b-2", "family": "Queen's Gambit and Slav", "side": "b", "fen": "r4rk1/p2nbpp1/b3pn1P/1Np5/3P4/4P1q1/PP2K1PN/2RQ1B1R b - - 3 17", "last": "c3b5", "lastSan": "Nb5", "sol": ["a6b5", "e2d2", "g3f2", "f1e2", "f6e4"], "hint": "Think of your bishop to start the attack with a check.", "steps": ["Next: your queen gives check.", "Next: your knight gives check."]},
  {"id": "plan-qgslav-w-3", "family": "Queen's Gambit and Slav", "side": "w", "fen": "rnbqkbnr/p3pppp/8/1p6/2pP4/4P3/1P3PPP/RNBQKBNR w KQkq - 0 6", "last": "c6b5", "lastSan": "cxb5", "sol": ["d1f3", "a7a6", "f3a8"], "hint": "Think of your queen: the long diagonal is open.", "steps": ["Next: your queen takes."]},
  {"id": "plan-qgslav-w-4", "family": "Queen's Gambit and Slav", "side": "w", "fen": "r4rk1/1p1b1ppp/2N5/p7/8/4n1P1/PP2PPBP/2R2RK1 w - - 0 17", "last": "c8d7", "lastSan": "Bxd7", "sol": ["c6e7", "g8h8", "f2e3"], "hint": "Think of your knight to start the attack with a check.", "steps": ["Next: your f-pawn takes."]},
  {"id": "plan-qpgame-b-1", "family": "Queen's pawn game (London, Colle, Stonewall)", "side": "b", "fen": "r2qkb1r/pp3ppp/2n1pn2/1B1p4/Q5b1/2P1pN2/PP1N1PPP/R1B2RK1 b kq - 1 9", "last": "d3b5", "lastSan": "Bb5", "sol": ["e3d2", "b5c6", "b7c6"], "hint": "Think of your e-pawn to start the attack.", "steps": ["Next: your b-pawn takes."]},
  {"id": "plan-qpgame-b-2", "family": "Queen's pawn game (London, Colle, Stonewall)", "side": "b", "fen": "2rq1rk1/pp4pp/2nbp3/5p1P/P2pp3/2P1P3/1PQ1NPP1/R1B1K2R b KQ - 0 15", "last": "h4h5", "lastSan": "h5", "sol": ["d4d3", "c2b3", "d3e2"], "hint": "Think of your d-pawn to start the attack.", "steps": ["Next: your d-pawn takes."]},
  {"id": "plan-qpgame-w-3", "family": "Queen's pawn game (London, Colle, Stonewall)", "side": "w", "fen": "r2q1rk1/1p1b1pbp/6p1/pBppP3/1n6/P4N2/1PPN1PPP/R1BQ1RK1 w - - 1 13", "last": "c8d7", "lastSan": "Bd7", "sol": ["b5d7", "d8d7", "a3b4"], "hint": "Think of your bishop to start the attack.", "steps": ["Next: your a-pawn takes."]},
  {"id": "plan-ruy-b-1", "family": "Ruy Lopez", "side": "b", "fen": "r1bqkbnr/2p2ppp/p2p4/1p6/3QP3/1B6/PPP2PPP/RNB1K2R b KQkq - 0 8", "last": "d1d4", "lastSan": "Qxd4", "sol": ["c7c5", "d4c3", "c5c4"], "hint": "Think of your c-pawn: trap the bishop on b3.", "steps": ["Next: your c-pawn."]},
  {"id": "plan-ruy-w-2", "family": "Ruy Lopez", "side": "w", "fen": "rq5r/pppk1pp1/2p4p/4PnB1/2Q5/2P2N2/PP3KPP/RN6 w - - 0 15", "last": "e8d7", "lastSan": "Kxd7", "sol": ["c4f7", "f5e7", "f7e7", "d7c8", "e7e6"], "hint": "Think of your queen: it starts a mating attack.", "steps": ["Next: your queen takes.", "Next: your queen finishes it."]},
  {"id": "plan-ruy-w-3", "family": "Ruy Lopez", "side": "w", "fen": "2k4r/p1pbbpp1/1pp5/4PnB1/3N3p/P4N1P/1PP2PP1/3R2K1 w - - 4 19", "last": "d8c8", "lastSan": "Kc8", "sol": ["d4f5", "e7g5", "d1d7", "c8d7", "f3g5"], "hint": "Think of your knight to start the attack.", "steps": ["Next: your rook takes.", "Next: your knight takes."]},
  {"id": "plan-scandi-b-1", "family": "Scandinavian, Alekhine, Pirc and Modern", "side": "b", "fen": "rn2kb1r/pp2pppp/2p2n2/q5B1/3P2b1/2N2N2/PPP1BPPP/R2QK2R b KQkq - 5 7", "last": "f1e2", "lastSan": "Be2", "sol": ["g4f3", "g5f6", "f3e2", "d1e2", "g7f6"], "hint": "Think of your bishop to start the attack.", "steps": ["Next: your bishop takes.", "Next: your g-pawn takes."]},
  {"id": "plan-scandi-b-2", "family": "Scandinavian, Alekhine, Pirc and Modern", "side": "b", "fen": "rn1q1rk1/ppp1ppbp/6p1/4pb2/3P1Pn1/2N1BN2/PPPQ2PP/R3KB1R b KQ - 5 9", "last": "d3d2", "lastSan": "Qd2", "sol": ["g4e3", "d2e3", "e5d4"], "hint": "Think of your knight to start the attack.", "steps": ["Next: your e-pawn takes."]},
  {"id": "plan-scandi-w-3", "family": "Scandinavian, Alekhine, Pirc and Modern", "side": "w", "fen": "r2qkb1r/ppp1pp2/2P2p1p/8/Q1P2n2/8/PP3PPP/RNB1KB1R w KQkq - 0 12", "last": "g7f6", "lastSan": "gxf6", "sol": ["c6b7", "c7c6", "a4c6", "d8d7", "b7a8q"], "hint": "Think of your c-pawn: it starts a mating attack.", "steps": ["Next: your queen takes.", "Next: your b-pawn finishes it."]},
  {"id": "plan-scandi-w-4", "family": "Scandinavian, Alekhine, Pirc and Modern", "side": "w", "fen": "r1q1kb1r/p2n1ppp/4p3/1p1B4/5B2/5NP1/PPb1QP1P/2KR3R w kq - 0 16", "last": "f5c2", "lastSan": "Bxc2", "sol": ["e2c2", "c8c2", "c1c2", "a8c8", "c2b1"], "hint": "Think of your queen: a sacrifice starts the attack.", "steps": ["Next: your king takes.", "Next: your king."]},
  {"id": "plan-sicilian-b-1", "family": "Sicilian Defence", "side": "b", "fen": "r1b1kb1r/ppqp1ppp/2n1p3/8/2B1P1n1/2N2N1P/PP2QPP1/R1B2RK1 b kq - 0 9", "last": "h2h3", "lastSan": "h3", "sol": ["c6d4", "h3g4", "d4e2"], "hint": "Think of your other knight to start the attack.", "steps": ["Next: your knight takes."]},
  {"id": "plan-sicilian-b-2", "family": "Sicilian Defence", "side": "b", "fen": "1r3r1k/1pN2ppp/p1np1N2/2b1p3/2B1P1b1/P2Q3P/1PP3q1/1K1R3R b - - 0 17", "last": "h2h3", "lastSan": "h3", "sol": ["g4d1", "h1d1", "g7f6"], "hint": "Think of your bishop to start the attack.", "steps": ["Next: your g-pawn takes."]},
  {"id": "plan-sicilian-w-3", "family": "Sicilian Defence", "side": "w", "fen": "r1b1kb1r/1q3ppp/p7/BN1np3/4P3/3Q4/PPP2PPP/R3KB1R w KQkq - 0 15", "last": "e7d5", "lastSan": "Nxd5", "sol": ["d3d5", "b7d5", "b5c7", "e8d7", "c7d5"], "hint": "Think of your queen: a sacrifice starts the attack.", "steps": ["Next: your knight gives check.", "Next: your knight takes."]},
  {"id": "plan-sicilian-w-4", "family": "Sicilian Defence", "side": "w", "fen": "r1bk1bnr/pp3ppp/3p4/1B6/1P2P3/2p3Q1/1PP2PPP/2KR3R w - - 0 14", "last": "d4c3", "lastSan": "dxc3", "sol": ["d1d6", "d8e7", "g3e5", "c8e6", "d6d7"], "hint": "Think of your rook to start the attack with a check.", "steps": ["Next: your queen gives check.", "Next: your rook gives check."]}
];

export const PLAN_PUZZLES = RAW_PLANS;
