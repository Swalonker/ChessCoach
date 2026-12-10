// Strategy: the openings in your archive, the standard plans for each, and the
// attacking chances you missed in them.
//
// The plans are general ideas for an opening family, written for study. They are
// not engine analysis of your games; the drills built from your mistakes are.

import { varied } from "./core.js?v=20261210s";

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
    name = slug.replace(/-\d.*$/, "").replace(/-/g, " ").trim();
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
    group.names.set(name, (group.names.get(name) || 0) + 1);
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
      lines: [...group.names.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([line]) => line),
      games: n,
      score: Math.round((100 * points) / n),
      avgLoss: Math.round((100 * group.games.reduce((s, g) => s + g.avg_loss, 0)) / n) / 100,
      mistakesPerGame: Math.round((10 * mistakes.length) / n) / 10,
      firstMistake: firsts.length ? Math.round(firsts.reduce((a, b) => a + b, 0) / firsts.length) : null,
      weakest: Object.entries(byTag).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([tag]) => tag),
      plan: mine,
      opponentPlan: theirs[0],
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
      reason: `Positions from the opening that costs you most (${worst.g.avgLoss} lost per move as ${worst.g.colour})` });
  }
  return top;
}
