// Endgame scenarios: set positions to play out against the engine.
//
// Each scenario has a goal. "win" means deliver mate (or, where `until` is
// "promote", queen the pawn safely); "draw" means hold the position for `hold`
// moves or reach a drawn ending. `cap` is how many of your moves a win may take.
// Every position here was checked with Stockfish: the goal can be reached.

export const SCENARIOS = [
  { id: "queen-mate", name: "Mate with the queen", goal: "win", cap: 25,
    fen: "8/8/8/4k3/8/8/1Q6/4K3 w - - 0 1",
    task: "Checkmate the lone king with king and queen.",
    ideas: [
      "Use the queen to shrink the box the king can move in. A knight's move away from the king is the ideal distance.",
      "No checks are needed until the end. Once the king is on the edge, bring your own king next to it.",
      "Watch for stalemate: before every move, check that the king still has a square to go to.",
    ] },
  { id: "rook-mate", name: "Mate with the rook", goal: "win", cap: 40,
    fen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1",
    task: "Checkmate the lone king with king and rook.",
    ideas: [
      "The rook cuts the king off along a rank or file, like a wall.",
      "Your king does the pushing. When the two kings face each other with one square between, a rook check drives the king back a row.",
      "If the kings do not face each other, make a waiting move with the rook along its wall.",
    ] },
  { id: "ladder-mate", name: "The ladder mate with two rooks", goal: "win", cap: 14,
    fen: "8/8/4k3/8/8/8/R7/1R4K1 w - - 0 1",
    task: "Checkmate with two rooks. Your king is not needed.",
    ideas: [
      "One rook holds a rank so the king cannot come forward; the other checks on the next rank.",
      "The rooks take turns, like climbing a ladder, until the king is on the edge.",
      "If the king attacks a rook, swing it to the far side of the board first.",
    ] },
  { id: "pawn-win", name: "King and pawn: escort it home", goal: "win", until: "promote", cap: 20,
    fen: "8/8/4k3/8/4K3/8/4P3/8 w - - 0 1",
    task: "Queen the pawn. Their king is in the way.",
    ideas: [
      "The king goes first, the pawn follows. A king in front of its pawn wins the squares the pawn needs.",
      "Opposition: kings facing each other with one square between. The side that does not have to move has it.",
      "Your pawn still has a spare move. Use it at the moment it hands your opponent the move.",
    ] },
  { id: "pawn-draw", name: "King against pawn: hold the draw", goal: "draw", hold: 6,
    fen: "8/8/8/8/8/3kp3/8/4K3 w - - 0 1",
    task: "Stop the pawn from queening. Only one first move holds.",
    ideas: [
      "Stay in front of the pawn, and when you must step back, step straight back.",
      "When their king comes beside the pawn, take the opposition: face it with one square between.",
      "If it works, the pawn reaches the seventh rank with check and you are stalemated, or the pawn is lost.",
    ] },
  { id: "lucena", name: "Rook ending: build the bridge (Lucena)", goal: "win", until: "promote", cap: 22,
    fen: "1K6/1P2k3/8/8/8/8/r7/3R4 w - - 0 1",
    task: "Your king is stuck in front of its pawn. Get it out and queen the pawn.",
    ideas: [
      "Your rook goes to the fourth rank first. That is the bridge.",
      "Then your king steps out from in front of the pawn, and walks toward the rook while it is checked.",
      "When the checks reach the fourth rank, your rook blocks them, and the pawn queens.",
    ] },
  { id: "philidor", name: "Rook ending: hold the draw (Philidor)", goal: "draw", hold: 12,
    fen: "8/8/8/8/3kp3/R7/7r/4K3 w - - 0 1",
    task: "A pawn down in a rook ending. Hold the draw.",
    ideas: [
      "Keep your rook on your third rank, so their king cannot come forward.",
      "The moment the pawn steps onto that rank, send your rook all the way to the back.",
      "From there you check the king from behind. With the pawn advanced, it has nowhere to hide.",
    ] },
];

const KEY = "chess-coach.endgames";

export function endgameProgress() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { return {}; }
}

/** Remember that a scenario was completed; `clean` means without a wrong move or a shown move. */
export function recordEndgame(id, clean) {
  const all = endgameProgress();
  all[id] = { done: true, clean: Boolean(clean || (all[id] && all[id].clean)) };
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (err) { /* a convenience only */ }
}
