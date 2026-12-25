// The middlegame tactics path (tacticspath.js): what you can learn, under the names that Puzzles
// uses (THEMES), and how the pick page groups it (GROUPS).
//
// A theme: { id, name, say (one line), from: [[course id, chapter title]] (the
// tactics course lines you practise; none: only fresh puzzles), set (its Lichess puzzles: a key of
// puzzles/themes.json), demo (a small position that shows the idea:
// { fen, me, moves: [[san, note, draw, also]] }, where `also`
// lists other moves that are just as good as the last one; without a demo the
// easiest course line is shown), classic (an id in CLASSICS), course (true: it has a
// full course, courses/tactics/<id>.json, in place of these steps) }.
//
// A classic: a famous game played up to its moment, then you find the moves.
// { name, who, where, me, moves (the game in SAN, from `fen` when it has one),
// from (the ply of your first move), ask ([the coach's words at that moment, their drawings]),
// notes: { ply: [note, draw] } }. A note is at most 95 characters: three lines
// beside the coach on a phone.
// tools/check_tactics.mjs plays every move and asks Stockfish about yours.

export const THEMES = [
  { id: "fork", name: "Fork", say: "One piece attacks two things at once.", course: true,
    from: [["tactics-double", "Forks"]], set: "fork", classic: "fork-trick",
    demo: { fen: "r3k3/8/8/P2N4/8/8/8/4K3 w - - 0 1", me: "w", moves: [
      ["Nc7+", "Check, and the rook on a8 is attacked too. One knight, two targets.", ["w:c7e8", "w:c7a8"]],
      ["Kd7"],
      ["Nxa8", "The king had to move, so the rook could not. A whole rook won.", ["s:a8"]]] } },
  { id: "pin", name: "Pin", say: "A piece cannot move: something bigger stands behind it.", course: true,
    from: [["tactics-double", "Pins"]], set: "pin", classic: "opera",
    demo: { fen: "4k3/5ppp/2n5/8/3P4/8/5PPP/5BK1 w - - 0 1", me: "w", moves: [
      ["Bb5", "The knight may not move: its king is behind it.", ["w:b5e8", "s:c6"]],
      ["Kd7"],
      ["d5", "Attack the pinned piece with a pawn. It cannot run.", ["w:d5c6", "w:b5d7"]],
      ["Kd6"],
      ["dxc6", "A knight won for nothing.", ["s:c6"], ["Bxc6"]]] } },
  { id: "skewer", name: "Skewer", say: "The big piece stands in front. It steps away and the one behind falls.", course: true,
    from: [["tactics-double", "Skewers"]], set: "skewer", classic: "a-pawn",
    demo: { fen: "r7/5p1p/8/3k4/8/8/5P1P/5BK1 w - - 0 1", me: "w", moves: [
      ["Bg2+", "King and rook stand on one diagonal. Check: the king must leave the line.", ["w:g2d5", "xw:d5a8"]],
      ["Kd6"],
      ["Bxa8", "The rook behind it is won.", ["s:a8"]]] } },
  { id: "discovered", name: "Discovered attack", say: "One piece steps aside and the piece behind it attacks.", course: true,
    from: [["tactics-double", "Discovered attacks"]], set: "discoveredAttack", classic: "century",
    demo: { fen: "3q2k1/5ppp/8/8/8/3B4/5PPP/3R2K1 w - - 0 1", me: "w", moves: [
      ["Bxh7+", "The bishop leaves the d-file with check. Behind it the rook now looks at the queen.", ["w:d1d8", "s:d8"]],
      ["Kxh7"],
      ["Rxd8", "The king had to answer the check first. The queen is won.", ["s:d8"]]] } },
  { id: "doublecheck", name: "Double check", say: "Two pieces give check at once. Only the king can move.", course: true,
    from: [["tactics-surprise", "Double check"]], set: "doubleCheck", classic: "evergreen",
    demo: { fen: "4k3/5q1p/8/6P1/4N3/8/5PP1/4R1K1 w - - 0 1", me: "w", moves: [
      ["Nd6+", "Check from the rook and from the knight. Black cannot stop both, so the king must move.", ["w:e1e8", "w:d6e8", "w:d6f7"]],
      ["Kd7"],
      ["Nxf7", "And the knight takes the queen.", ["s:f7"]]] } },
  { id: "deflect", course: true, name: "Deflection", say: "Pull a defender away from its job.",
    from: [["tactics-lure", "Deflection"]], set: "deflection", classic: "adams-torre",
    demo: { fen: "r7/pp4k1/5qp1/8/8/8/PP5R/5Q1K w - - 0 1", me: "w", moves: [
      ["Rh7+", "The king is the only guard of the queen. The rook check drags it away.", ["b:g7f6", "w:f1f6", "s:f6"]],
      ["Kxh7"],
      ["Qxf6", "The guard is gone. The queen is won for a rook.", ["s:f6"]]] } },
  { id: "lure", course: true, name: "Attraction", say: "Force a piece onto the square where the tactic works.",
    from: [["tactics-lure", "Lure"], ["tactics-king", "Lure the king out"]], set: "attraction", classic: "reti",
    demo: { fen: "3q2k1/pp3pp1/8/4N3/8/8/PP3PP1/6KR w - - 0 1", me: "w", moves: [
      ["Rh8+", "The rook gives itself up to pull the king onto h8.", ["b:g8h8", "xw:e5f7"]],
      ["Kxh8"],
      ["Nxf7+", "On h8 the king stands where the fork works: check, and the queen is attacked too.", ["w:f7h8", "w:f7d8"]],
      ["Kg8"],
      ["Nxd8", "A queen and a pawn for the rook.", ["s:d8"]]] } },
  { id: "defender", name: "Capture the defender", say: "Take the piece that guards the target.", course: true,
    from: [["tactics-lure", "Take the defender"], ["tactics-king", "Remove the defender"]], set: "capturingDefender",
    demo: { fen: "2b2rk1/pp2qppp/5n2/6N1/8/3Q4/PB3PPP/5RK1 w - - 0 1", me: "w", moves: [
      ["Bxf6", "Besides the king, only the knight on f6 guards h7. Take it.", ["b:f6h7", "w:d3h7", "s:h7"]],
      ["Qxf6"],
      ["Qxh7#", "The guard is gone, and the knight on g5 backs the queen: mate.", ["w:g5h7"]]] } },
  { id: "between", course: true, name: "In-between move", say: "Before you take back, play a stronger move first.",
    from: [["tactics-surprise", "In-between moves"]], set: "intermezzo", classic: "lichtenhein",
    demo: { fen: "3qr1k1/p4pp1/7p/8/8/7P/Pr3PPK/R2QR3 b - - 0 1", me: "w", moves: [
      ["Qxd1"],
      ["Rxe8+", "Black expects you to take back. First take the rook with check: nothing guards e8 now.", ["w:e1e8", "xw:a1d1"]],
      ["Kh7"],
      ["Rxd1", "Now take the queen back. The move in between won a whole rook.", ["s:d1"]]] } },
  { id: "clear", course: true, name: "Clearance", say: "Move your own piece out of the way, with a threat.",
    from: [["tactics-surprise", "Clear the way"]], set: "clearance",
    demo: { fen: "5rk1/pp2qppp/8/8/4N3/3Q4/PPB2PPP/6K1 w - - 0 1", me: "w", moves: [
      ["Nf6+", "The knight stands in the queen's way. It leaves with check: no time to guard h7.", ["w:d3h7", "s:h7"]],
      ["gxf6"],
      ["Qxh7#", "The diagonal is clear. The bishop on c2 backs the queen: mate.", ["w:c2h7"]]] } },
  { id: "cut", course: true, name: "Interference", say: "Put a piece between a defender and what it guards.",
    from: [["tactics-surprise", "Cut the line"]], set: "interference",
    demo: { fen: "7r/P6p/4k1p1/8/5B2/6P1/6KP/8 w - - 0 1", me: "w", moves: [
      ["Bb8", "The rook guards a8. The bishop steps in between, and the pawn guards the bishop.", ["b:h8a8", "w:a7b8", "s:a8"]],
      ["Rxb8"],
      ["axb8=Q", "The rook took, so the pawn takes back and queens.", ["s:b8"]]] } },
  { id: "xray", name: "X-ray attack", say: "A piece attacks or defends through another piece.", course: true,
    from: [["tactics-surprise", "X-ray"]], set: "xRayAttack",
    demo: { fen: "6k1/p4ppp/4p3/Q2r4/8/8/2q2PPP/3R2K1 w - - 0 1", me: "w", moves: [
      ["Qd8+", "The rook on d1 looks through the black rook at d8, so the queen is guarded there.", ["w:d1d8", "s:d8"]],
      ["Rxd8"],
      ["Rxd8#", "The rook takes back on the file it was already watching: mate.", ["w:d8g8"]]] } },
  { id: "discovered-check", name: "Discovered check", say: "One piece steps aside and the king is in check. That piece may go anywhere.", course: true,
    from: [], set: "discoveredCheck",
    demo: { fen: "5k2/3K3R/4B2p/4b2r/8/8/8/8 w - - 0 1", me: "w", moves: [
      ["Rf7+", "The bishop guards the rook, so the king has to step onto the bishop's line.", ["w:e6f7", "xw:e6g8"]],
      ["Kg8"],
      ["Rf5+", "The rook steps aside, and the bishop gives check. The rook is free to look for something.", ["w:e6g8", "w:f5h5", "w:f5e5"]],
      ["Kg7"],
      ["Rxh5", "The king had to answer the check, so nobody saved the rook.", ["s:h5"]]] } },
  { id: "hanging", name: "Hanging piece", say: "A piece that nobody guards.", course: true,
    from: [], set: "hangingPiece",
    demo: { fen: "6k1/5pp1/p6p/1b1n4/8/3Q4/5PPP/3R2K1 w - - 0 1", me: "w", moves: [
      ["Qxd5", "The pawn on a6 guards the bishop. Nobody guards the knight.", ["b:a6b5", "s:d5"]]] } },
  { id: "trapped", name: "Trapped piece", say: "A piece without a safe square is lost. Close the door, then attack it.", course: true,
    from: [], set: "trappedPiece",
    demo: { fen: "8/6p1/3k4/7p/7P/5P2/4NK2/7b w - - 0 1", me: "w", moves: [
      ["Ng3", "Your pawn closes the diagonal, your king watches g2. Now attack the bishop.", ["w:g3h1", "s:f3", "w:f2g2"]],
      ["Ke5"],
      ["Nxh1", "It had no square to go to.", ["s:h1"]]] } },
  { id: "sacrifice", course: true, name: "Sacrifice", say: "Give something up, because you get more back by force.",
    from: [], set: "sacrifice",
    demo: { fen: "r2q1rk1/ppp2ppp/3p4/3N4/3PQ3/4R3/PPP2PPP/6K1 w - - 0 1", me: "w", moves: [
      ["Ne7+", "Check. The knight takes g8 and g6 away from the king.", ["w:e7g8", "w:e7g6"]],
      ["Kh8"],
      ["Qxh7+", "The queen gives herself up to open the h-file.", ["w:e4h7", "yw:h3h7"]],
      ["Kxh7"],
      ["Rh3#", "The rook has the open file, the knight has the squares beside it.", ["w:h3h7", "w:e7g8", "w:e7g6"]]] } },
  { id: "quiet", course: true, name: "Quiet move", say: "No check, no capture, and nothing can be done about it.",
    from: [], set: "quietMove",
    demo: { fen: "r6k/1p3R2/1p2p2p/7N/8/p7/6PP/7K w - - 0 1", me: "w", moves: [
      ["Nf6", "No check. The knight guards h7 and g8, and now the rook threatens mate.", ["w:f7h7", "w:f6h7", "w:f6g8"]],
      ["a2"],
      ["Rh7#", "The pawn was one move short.", ["w:h7h8", "w:f6h7"]]] } },
  { id: "defence", course: true, name: "Defensive move", say: "The one move that stops the threat.",
    from: [], set: "defensiveMove",
    demo: { fen: "1R6/5ppk/1P5p/2r5/8/q7/6PP/1Q5K b - - 0 1", me: "b", moves: [
      ["g6", "The pawn stops the check, and your own rook is ready for c1.", ["b:g7g6", "xw:b1h7", "xb:c5c1"]],
      ["Re8"],
      ["Rc1+", "Now it is White who has to answer, and the queen cannot get away.", ["b:c1h1", "s:b1"]],
      ["Re1"],
      ["Rxb1", "One calm move, and the attack has changed sides.", ["s:b1"], ["Rxe1+"]]] } },
  { id: "zugzwang", course: true, name: "Zugzwang", say: "Every move makes it worse, and somebody has to move.",
    from: [], set: "zugzwang",
    demo: { fen: "8/8/5p2/7k/4P2p/5P1K/8/8 w - - 0 1", me: "w", moves: [
      ["f4", "The black king has to guard his pawn. It is his move, and he cannot stay.", ["b:h5h4", "s:h4"]],
      ["Kg6"],
      ["Kxh4", "If Black could pass, nothing would hang.", ["s:h4"]]] } },
  { id: "advanced-pawn", course: true, name: "Advanced pawn", say: "A pawn close to the last rank is worth more than a piece.",
    from: [], set: "advancedPawn",
    demo: { fen: "8/1RP3pp/5n2/2r1k3/4p3/4N2P/6P1/6K1 w - - 0 1", me: "w", moves: [
      ["Rb5", "The rook on c5 is the only one that stops the pawn. Attack it.", ["w:b5c5", "b:c5c7", "xw:c7c8"]],
      ["Rxb5"],
      ["c8=Q", "A rook for a queen.", ["s:c8"]]] } },
  { id: "f7", name: "Attack on f2 or f7", say: "At the start only the king guards that pawn.", course: true,
    from: [], set: "attackingF2F7",
    demo: { fen: "rnbqk1nr/pppp1ppp/8/2b1p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 3", me: "w", moves: [
      ["Nf6"],
      ["Qxf7#", "Two pieces look at f7, and only the king guards it.", ["w:h5f7", "w:c4f7", "s:f7"]]] } },
  { id: "exposed-king", course: true, name: "Exposed king", say: "A king without cover: every check wins time for something else.",
    from: [], set: "exposedKing",
    demo: { fen: "8/1p5p/6k1/8/2q3P1/1p2R2P/1R3K2/8 b - - 0 1", me: "b", moves: [
      ["Qf4+", "Nothing stands around the king, so the queen can keep giving check.", ["b:f4f2"]],
      ["Ke2"],
      ["Qh2+", "The king has to step out of the way, and he uncovers the rook.", ["b:h2e2", "xb:h2b2"]],
      ["Kd3"],
      ["Qxb2", "The checks did the work.", ["s:b2"]]] } },
  { id: "kingside", course: true, name: "Kingside attack", say: "More pieces near the castled king than he has guards.",
    from: [], set: "kingsideAttack",
    demo: { fen: "6k1/5p1p/2p2pr1/8/n2N3b/P3R3/2P2PP1/4K3 w - - 0 1", me: "w", moves: [
      ["Re8+", "The rook takes the whole last rank. The king has one way out.", ["w:e8g8", "s:g7"]],
      ["Kg7"],
      ["Nf5#", "Rook and knight hold the squares that his own pieces do not fill.", ["w:f5g7", "w:f5h6", "w:e8h8"]]] } },
  { id: "queenside", course: true, name: "Queenside attack", say: "A king castled long has one more door to watch.",
    from: [], set: "queensideAttack",
    demo: { fen: "1k4nr/2p5/1pP2p2/1Q1r4/R5pN/6P1/PP3K1P/3q4 w - - 0 1", me: "w", moves: [
      ["Ra8+", "The pawn on c6 guards b7. Pull the king to the a-file.", ["w:c6b7", "w:a8b8"]],
      ["Kxa8"],
      ["Qa6+", "Check on the open file. The king has one square.", ["w:a6a8"]],
      ["Kb8"],
      ["Qb7#", "The pawn guards the queen.", ["w:c6b7"]]] } },
  { id: "backrank", course: true, name: "Back-rank mate", say: "A king shut in by its own pawns, and a rook or queen lands on the last rank.",
    from: [["tactics-king", "The back rank"]], set: "backRankMate", classic: "bernstein",
    demo: { fen: "r3r1k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1", me: "w", moves: [
      ["Rxe8+", "Two rooks attack e8, and only one black rook can take back. The pawns shut the king in.", ["s:f7", "s:g7", "s:h7", "w:e1e8"]],
      ["Rxe8"],
      ["Rxe8#", "Nothing can block, and the king cannot step up.", ["w:e8g8"]]] } },
  { id: "mates", course: true, name: "Mating patterns", say: "Pictures that end the game. Know the picture and you find it faster.",
    from: [["tactics-king", "Mating patterns"], ["tactics-mates", "Knight mates"], ["tactics-mates", "Bishop mates"], ["tactics-mates", "Rooks, queens and king hunts"]],
    set: "mateIn2", classic: "legal",
    demo: { fen: "3q1r1k/pp4pp/7N/8/2Q5/8/PP3PPP/6K1 w - - 0 1", me: "w", moves: [
      ["Qg8+", "Only the rook can take, and then the king's own pieces fill every square around it.", ["w:h6g8", "s:g8"]],
      ["Rxg8"],
      ["Nf7#", "Smothered mate: the king has no square, and the knight is safe.", ["s:g8", "s:g7", "s:h7"]]] } },
];

// The pick page, group by group, in the order you would learn them. Three tiles stand in a row on a
// phone and six on a computer: a group of 3, 5 or 6 leaves no tile alone.
export const GROUPS = [
  { id: "trouble", short: "In trouble", icon: "n", name: "Pieces in trouble", themes: ["hanging", "pin", "trapped"] },
  { id: "threats", short: "Two threats", icon: "N", name: "Two threats in one move", themes: ["fork", "skewer", "discovered", "discovered-check", "doublecheck", "xray"] },
  { id: "force", short: "Force them", icon: "R", name: "Force their hand", themes: ["defender", "deflect", "lure", "sacrifice", "clear", "cut"] },
  { id: "surprise", short: "Unexpected", icon: "B", name: "The move nobody expects", themes: ["between", "quiet", "defence", "zugzwang", "advanced-pawn"] },
  { id: "king", short: "The king", icon: "k", name: "Go for the king", themes: ["f7", "exposed-king", "kingside", "queenside", "backrank", "mates"] },
];

export const CLASSICS = {
  opera: { name: "The Opera Game", who: "Morphy against the Duke of Brunswick and Count Isouard", where: "Paris 1858", me: "w", from: 24,
    ask: ["Both black knights are pinned, and the king is still in the middle.", ["w:b5e8", "w:g5e7", "s:d7", "s:f6"]],
    moves: "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#",
    notes: {
      24: ["Take the pinned knight: whatever takes back on d7 is pinned in its place.", ["w:b5e8", "s:d7"]],
      26: ["The rook cannot leave the pin, and the pinned knight on f6 cannot help. Bring the last rook.", ["w:b5e8", "w:g5e7", "w:d1d7"]],
      28: ["The pinned rook falls with check.", ["s:d7"]],
      30: ["The knight on d7 stands in the rook's way. The queen makes it take on b8.", ["b:d7b8", "xw:d1d8"]],
      32: ["Mate with the last two pieces: the bishop on g5 covers d8.", ["w:g5d8"]] } },
  reti: { name: "Réti's queen sacrifice", who: "Réti against Tartakower", where: "Vienna 1910", me: "w", from: 16,
    ask: ["Tartakower has just taken the knight on e4. His king is still in the middle.", ["s:e8"]],
    moves: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4 Qd8+ Kxd8 Bg5+ Kc7 Bd8#",
    notes: {
      16: ["The queen gives itself up to pull the king onto d8, into the line of the rook.", ["b:e8d8", "w:d1d8"]],
      18: ["The bishop steps aside: rook and bishop give check at once, so the king must move.", ["w:d1d8", "w:g5d8"]],
      20: ["Mate: the rook guards the bishop and the d-file, and Black's own pieces do the rest.", ["w:d1d8"]] } },
  evergreen: { name: "The Evergreen Game", who: "Anderssen against Dufresne", where: "Berlin 1852", me: "w", from: 40,
    ask: ["Black threatens mate on g2.", ["b:f3g2"]],
    moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#",
    notes: {
      40: ["Every move must be a check. The queen pulls the king onto d7, into the line of the rook.", ["b:f3g2", "b:e8d7", "w:d1d7"]],
      42: ["The bishop leaves the d-file: rook and bishop give check at once. The king must move.", ["w:d1d7", "w:f5d7"]],
      44: ["Check again. The bishop on a3 and the pawn on f6 hold the net.", ["w:a3e7", "s:f6"]],
      46: ["Mate. The pawn on f6 guards the bishop.", ["w:f6e7"]] } },
  century: { name: "The Game of the Century", who: "Donald Byrne against Bobby Fischer, 13 years old", where: "New York 1956", me: "b", from: 33,
    ask: ["The bishop on c5 attacks your queen.", ["w:c5b6"]],
    moves: "Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6",
    notes: {
      33: ["Fischer lets the queen go. If the bishop takes on e6, Qb5+ leads to a smothered mate.", ["b:e6c4", "xw:c5b6"]],
      35: ["The bishop takes with check. Now the knight can jump in and out, with check every time.", ["b:c4f1"]],
      37: ["Check from the knight. Each time it moves away again, the bishop on c4 gives check.", ["b:c4f1", "b:e2g1"]],
      39: ["The knight takes a pawn, and the check comes from the bishop behind it.", ["b:c4f1", "s:d4"]],
      41: ["Back with check.", ["b:e2g1"]],
      43: ["Check from the bishop again, and the knight now attacks the rook on d1.", ["b:c4f1", "b:c3d1"]],
      45: ["Take the bishop: now the rook attacks the queen, and the knight the rook on d1.", ["b:a8a3", "b:c3d1"]] } },
  "adams-torre": { name: "The queen that could not be taken", who: "Adams against Torre", where: "New Orleans 1920", me: "w", from: 34,
    ask: ["Your queen is attacked. The rook on e8 has two guards: the queen and the rook on c8.", ["b:f6d4", "b:d7e8", "b:c8e8", "s:e8"]],
    moves: "e4 e5 Nf3 d6 d4 exd4 Qxd4 Nc6 Bb5 Bd7 Bxc6 Bxc6 Nc3 Nf6 O-O Be7 Nd5 Bxd5 exd5 O-O Bg5 c6 c4 cxd5 cxd5 Re8 Rfe1 a5 Re2 Rc8 Rae1 Qd7 Bxf6 Bxf6 Qg4 Qb5 Qc4 Qd7 Qc7 Qb5 a4 Qxa4 Re4 Qb5 Qxb7",
    notes: {
      34: ["The queen goes where it can be taken. If Black takes, Rxe8+ mates on the last rank.", ["w:e2e8", "b:d7e8", "b:c8e8"]],
      36: ["Offered again. Take with queen or rook and the last rank falls.", ["b:b5e8", "b:c8e8"]],
      38: ["And again. The black queen has to keep watching e8.", ["b:d7e8"]],
      40: ["The pawn chases the queen, which may only move along the diagonal to e8.", ["w:a4b5", "b:b5e8"]],
      42: ["Now the rook attacks the queen, and again it may not leave the diagonal.", ["w:e4a4", "b:a4e8"]],
      44: ["The black queen has no square left from which it guards e8.", ["w:b7b5", "s:e8"]] } },
  bernstein: { name: "Capablanca's last-rank shot", who: "Bernstein against Capablanca", where: "Moscow 1914", me: "b", from: 53,
    ask: ["White has just taken the pawn on c3.", []],
    moves: "d4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 Bg5 O-O e3 Nbd7 Rc1 b6 cxd5 exd5 Qa4 Bb7 Ba6 Bxa6 Qxa6 c5 Bxf6 Nxf6 dxc5 bxc5 O-O Qb6 Qe2 c4 Rfd1 Rfd8 Nd4 Bb4 b3 Rac8 bxc4 dxc4 Rc2 Bxc3 Rxc3 Nd5 Rc2 c3 Rdc1 Rc5 Nb3 Rc6 Nd4 Rc7 Nb5 Rc5 Nxc3 Nxc3 Rxc3 Rxc3 Rxc3 Qb2",
    notes: {
      53: ["Take back: every trade on c3 leaves White's last rank with fewer guards.", ["b:d5c3"]],
      55: ["Trade the rooks too.", ["b:c5c3"]],
      57: ["Queen and rook are attacked at once. If the white queen takes, Rd1 is mate.", ["b:b2e2", "b:b2c3", "xb:d8d1"]] } },
  lichtenhein: { name: "Morphy's move in between", who: "Lichtenhein against Morphy", where: "New York 1857", me: "b", from: 19,
    ask: ["White has just taken the knight on e4 and waits for the pawn to take back.", ["xb:d5e4"]],
    moves: "e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 e5 d5 Bb5 Ne4 Nxd4 Bd7 Nxc6 bxc6 Bd3 Bc5 Bxe4 Qh4 Qe2 dxe4 Be3 Bg4 Qc4 Bxe3 g3 Qd8 fxe3 Qd1+ Kf2 Qf3+ Kg1 Bh3",
    notes: {
      19: ["First the queen comes out, with a threat of mate on f2.", ["b:h4f2", "b:c5f2", "xb:d5e4"]],
      21: ["White had to spend a move on f2. Now take the bishop back.", ["b:d5e4"]],
      23: ["A second threat in between: the queen must leave, and it was the guard of e3 and f2.", ["b:g4e2"]],
      25: ["The bishop takes, and f2 is under fire from queen and bishop again.", ["b:h4f2", "b:e3f2"]],
      27: ["The queen is attacked and steps back to the open d-file, where it threatens mate on d1.", ["b:d8d1"]],
      29: ["Check on the open file.", ["b:d1e1"]],
      31: ["Check again. The king is driven into the corner.", ["b:f3f2"]],
      33: ["Mate on g2 cannot be stopped.", ["b:f3g2", "b:h3g2"]] } },
  legal: { name: "Légal's mate", who: "Légal against Saint Brie", where: "Paris 1750", me: "w", from: 8,
    ask: ["The bishop on g4 pins the knight to your queen. Or does it?", ["b:g4d1", "s:f3"]],
    moves: "e4 e5 Bc4 d6 Nf3 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#",
    notes: {
      8: ["The knight moves anyway. If the pawn takes it, the queen takes the bishop on g4.", ["w:d1g4", "w:c4f7"]],
      10: ["Black took the queen. Three small pieces now do the work, starting with check.", ["w:e5f7"]],
      12: ["Mate. Bishop and two knights cover every square.", ["s:d6", "s:f6", "s:e8"]] } },
  "fork-trick": { name: "The fork trick", who: "An opening classic", where: "Four Knights", me: "b", from: 7,
    ask: ["The white bishop came to c4. A pawn on d5 would attack it.", ["s:d5", "xb:d5c4"]],
    moves: "e4 e5 Nf3 Nc6 Nc3 Nf6 Bc4 Nxe4 Nxe4 d5 Bd3 dxe4 Bxe4 Bd6",
    notes: {
      7: ["Give the knight for a moment: after White takes it, a pawn forks bishop and knight.", ["b:d7d5"]],
      9: ["The pawn attacks bishop and knight. One of them falls.", ["b:d5c4", "b:d5e4"]],
      11: ["The piece is back, and Black has a pawn in the centre.", ["s:e4"]],
      13: ["Develop. Black has the freer game.", []] } },
  "a-pawn": { name: "The a-pawn trick", who: "A rook ending classic", where: "", me: "w", from: 0,
    fen: "R7/P4k2/8/8/8/8/7K/r7 w - - 0 1",
    ask: ["The rook is stuck in front of its own pawn.", ["w:a7a8"]],
    moves: "Rh8 Rxa7 Rh7+ Ke6 Rxa7",
    notes: {
      0: ["The rook leaves with a threat: the pawn will queen, so Black has to take it.", ["w:a7a8"]],
      2: ["King and rook stand on one rank. Check: the king steps away and the rook behind it falls.", ["w:h7f7", "xw:f7a7"]],
      4: ["A whole rook won.", ["s:a7"]] } },
};
