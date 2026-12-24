// Model lines for the endgame path, one per scenario in endgames.js: best play on
// both sides, checked with Stockfish. Built by tools/build_endlines.mjs from
// tools/endlines.json; do not edit by hand.
//   moves  the line (UCI) from the scenario's first position
//   end    how it stops: mate, draw, queen (a pawn queened), bare (only a basic mate left),
//          ahead (material won), held (the draw is clear), more (the rest is the same work)
//   say    which idea (from 1) the coach says once that many moves are played; else the ideas in turn
export const ENDLINES = {
 "queen-mate": {
  "moves": "a2f7 e5e4 e1d2 e4e5 f7e7 e5d4 e7e6 d4c5 d2c3 c5b5 e6d6 b5a5 c3c4 a5a4 d6a6",
  "end": "mate"
 },
 "rook-mate": {
  "moves": "a1a4 e5d5 e1e2 d5d6 e2e3 d6e5 a4e4 e5f5 e3d4 f5f6 d4d5 f6f5 e4a4 f5f6 a4f4 f6g5 d5e5 g5g6 e5e6 g6g5 f4b4 g5g6 b4g4 g6h5 e6f5 h5h6 f5f6",
  "end": "more"
 },
 "ladder-mate": {
  "moves": "b1b5 e6d6 a2a6 d6c7 b5b6 c7d8 a6a7 d8c8 a7h7 c8d8 b6b8",
  "end": "mate"
 },
 "two-bishops": {
  "moves": "e1d2 e5d4 f1d3 d4d5 d2c3 d5c5 d3c4 c5d6 c3d4 d6c6 c1f4 c6d7 d4d5 d7e8 d5e6 e8f8 f4h6 f8e8 h6g5 e8f8 g5e7 f8g7 c4e2 g7g6 e7f6 g6h7 e6f7",
  "end": "more"
 },
 "bishop-knight": {
  "moves": "e1f2 e5d6 f1c4 d6e7 b1d2 e7e8 f2f3 e8e7 f3e3 e7f6 e3f4 f6g6 d2e4 g6h7 f4g5 h7g7 c4b3 g7h7 g5f6 h7h8 e4d6 h8h7 d6f7 h7g8 b3c2 g8f8 c2h7",
  "end": "more"
 },
 "pawn-win": {
  "moves": "e2e3 e6f6 e4d5 f6e7 d5e5 e7d7 e5f6 d7c6 e3e4 c6d7 e4e5 d7e8 f6e6 e8d8 e6f7 d8c7 e5e6 c7b6 e6e7 b6c5 e7e8q",
  "end": "queen"
 },
 "pawn-draw": {
  "moves": "e1d1 e3e2 d1e1 d3e3",
  "end": "draw",
  "say": {
   "0": 2,
   "3": 1,
   "4": 3
  }
 },
 "square": {
  "moves": "f7e6 b4b5 e6d6 b5b6 d6c6 g1f2 c6b6",
  "end": "draw"
 },
 "lock-in": {
  "moves": "f1f2 h3h2 f2f1 h4h3 f1f2 h2h1 f2f1 h3h2 f1f2",
  "end": "draw",
  "say": {
   "1": 2
  }
 },
 "reti": {
  "moves": "h8g7 h5h4 g7f6 a6b6 f6e5 h4h3 e5d6 h3h2 c6c7 b6b7 d6d7 h2h1q c7c8q",
  "end": "held",
  "say": {
   "4": 2,
   "6": 3
  }
 },
 "mined": {
  "moves": "f6e6 b3c4 e6e5 c4b3 e5d5 b3c3 d5e5 c3b4 d4d5 b4c5 d5d6 c5c6 e5e6 c6b7 d6d7 b7c7 e6e7 c7b6 d7d8q",
  "end": "queen"
 },
 "breakthrough": {
  "moves": "b5b6 a7b6 c5c6 b7c6 a5a6 g5f6 a6a7 c6c5 a7a8q",
  "end": "queen"
 },
 "two-v-one": {
  "moves": "e6d7 f8g8 d7e7 g8h8 f5f6 g7f6 e7f7 f6f5 g6g7 h8h7 g7g8q",
  "end": "queen"
 },
 "three-v-two": {
  "moves": "f4f5 g7g6 f5f6 d6c7 d4e5 h7h6 f6f7 g6g5 h4g5 c7b6 f7f8q",
  "end": "queen"
 },
 "outside-passer": {
  "moves": "a4a5 e6e5 f4e5 d5e5 a5a6 f5f4 g3g4 f4f3 d3e3 f3f2 e3f2 e5f4 h2h3 f4e4 f2g3 e4d4 g3f4 d4c5 a6a7 c5c6 a7a8q",
  "end": "queen"
 },
 "both-wings": {
  "moves": "g2g4 e6d6 e4d4 d6e6 h2h4 e6d6 a2a4 d6e6 a4a5 a7a6 d4c5 h7h6 c5b6 e6e5 b6a6 e5f4 g4g5 h6g5 h4g5 f4g5 a6b5 g5f4 b5c6 f4e3 a5a6 e3d2 a6a7",
  "end": "more"
 },
 "majority": {
  "moves": "g1f1 h7h5 f1e2 g8f8 e2d3 f8e7 d3d4 a7a5 b2b4 a5a4 d4c5 e7d7 c5b6 h5h4 b4b5 g7g5 b6a6 f7f5 b5b6 d7d6 a2a3 d6e5 b6b7 e5f4 a6a5 f4e5 a5a4",
  "end": "more"
 },
 "lucena": {
  "moves": "d1d4 a2a1 b8c7 a1c1 c7b6 c1b1 b6c6 b1c1 c6b5 c1b1 d4b4 b1f1 b7b8q",
  "end": "queen",
  "say": {
   "3": 2,
   "11": 3
  }
 },
 "philidor": {
  "moves": "a3b3 h2g2 b3a3 e4e3 a3a8 d4d3 a8d8 d3e4 d8e8 e4f3 e8f8 f3e4 f8e8 e4f3 e8f8 f3e4 f8e8",
  "end": "draw",
  "say": {
   "4": 2,
   "7": 3
  }
 },
 "cut-off": {
  "moves": "e1f1 g6g7 d3c4 a8c8 c4b5 c8d8 b5c5 d8c8 c5b5 c8b8 b5c6 b8c8 c6d7 c8c3 d4d5 g7g6 d5d6 c3c2 d7d8 c2c3 d6d7 g6h5 f1f4 c3h3 f4d4 h5g6 d8e7",
  "end": "more"
 },
 "short-side": {
  "moves": "f8g8 a7a8 g8h7 a8e8 b1f1 e8e7 h7g8 e7e8 g8h7 e8e7 h7g8 f6g6 f1g1",
  "end": "held",
  "say": {
   "3": 2
  }
 },
 "vancura": {
  "moves": "g7h7 e2d3 h7g7 d3c4 f6f4 c4b5 f4f5 b5b6 f5f6 b6a7 f6f7 a7b6 f7f6 b6c5 f6f5 c5d4 f5f6 a8a7 g7g6",
  "end": "held",
  "say": {
   "1": 2,
   "5": 3
  }
 },
 "rook-v-pawn": {
  "moves": "g1b1 c6d5 h2g3 d5c4 g3f2 b4b3 f2e3 c4c3 b1c1 c3b4 e3d2 b3b2 c1b1 b4c4 b1b2",
  "end": "bare",
  "say": {
   "2": 2,
   "9": 3
  }
 },
 "rook-behind": {
  "moves": "a5a6 a8a7 g1f1 g8f8 f1e2 f8e7 e2d3 e7d6 d3d4 f7f6 h2h4 g7g6 a1a3 d6c6 d4c4 a7a8 a6a7 f6f5 f2f4 c6b7 c4d5 a8d8 d5e6 b7a8 h4h5 g6h5 e6f5",
  "end": "more"
 },
 "rook-trade": {
  "moves": "d1d8 e8d8 f2f3 d8c7 g1f2 c7d6 f2e3 d6e5 a2a4 g7g5 a4a5 e5d5 a5a6 f7f5 h2h4 h7h5 h4g5 d5c5 a6a7 f5f4 e3f4 h5h4 a7a8q",
  "end": "queen"
 },
 "four-three": {
  "moves": "b1b4 a3a2 b4b6 a2a7 g2f3 f7f6 f3g2 g7f7 g2g1 a7a2 g1g2 a2a7 g2f1 a7a1 f1g2",
  "end": "held",
  "say": {
   "1": 2,
   "10": 3
  }
 },
 "bishop-pawn": {
  "moves": "a7a8 d5e4 e1f2 e4f5 f2a7 f5e6 a7b8 h2g1 b8e5 g1f2 b7b8q",
  "end": "queen",
  "say": {
   "1": 2,
   "7": 3
  }
 },
 "wrong-pawn": {
  "moves": "d1e2 f2g3 e2f1 e5f4 f1g1 f4g4 g1h1 h4h3 h1g1 h3h2 g1h1 g4h3",
  "end": "draw",
  "say": {
   "1": 3,
   "7": 2
  }
 },
 "opp-bishops": {
  "moves": "c3c4 e6d6 g2e4 d6e6 e4d5 e6e7 c4d3 c5c4 d3c4 e5e4 d5e4 e7d6 e4b1 d6c6 b1e4",
  "end": "held",
  "say": {
   "1": 2,
   "4": 3
  }
 },
 "bad-bishop": {
  "moves": "d4c5 d5d4 c5b6 d7e8 b6a5 e8c6 a5b4 c6d5 b4c5 d5b3 a4a5 e7d7 c5d4 b3d5 d4c5 d7e7 d3b5 e7f8 a5a6 f8f7 a6a7 d5f3 b5c6 g6g5 c6f3",
  "end": "ahead"
 },
 "five-bb": {
  "moves": "g1f1 f8d6 h2h3 g8f8 f1e2 f8e8 e2d3 e8d7 d3c4 d7c6 b2b4 g7g6 a2a4 d6e7 e3c5 e7f6 b4b5 c6b7 c4d5 a6b5 a4b5 f6g7 c5e3",
  "end": "more",
  "say": {
   "11": 3
  }
 },
 "knight-pawn": {
  "moves": "e2c3 c5b4 b5b6 b4c3 h1g2 c3d4 b6b7 d4c5 g2f3 c5c6 b7b8q",
  "end": "queen"
 },
 "knight-corner": {
  "moves": "e1e2 c3b2 e2d2 b2a1 d2c1",
  "end": "draw",
  "say": {
   "1": 2,
   "4": 3
  }
 },
 "knight-outside": {
  "moves": "c3d5 e6c5 a4a5 c5a6 g2f3 f7f6 f3e4 a6c5 e4e3 c5a6 d5f4 a6b4 f4d3 b4c6 a5a6",
  "end": "more",
  "say": {
   "4": 2,
   "5": 3
  }
 },
 "five-bn": {
  "moves": "g1f1 g7g6 f1e2 g8f8 e2e3 f8e7 e3d4 e7d6 a2a4 e8f6 d3e2 f6d7 b2b4 d7e5 f2f4 e5c6 d4c4 c6b8 e2f3 b8a6 a4a5 a6c7 g2g3",
  "end": "more",
  "say": {
   "11": 2,
   "19": 3
  }
 },
 "good-knight": {
  "moves": "d4c5 d5g2 e2d4 e6d7 c5b5 g2e4 b5c5 e4b1 b4b5 b1a2 c5b6 a2c4 b6b7 c4d5 b7b8 d5f3 b5b6 f3d5 b6b7 g6g5 f4g5 d7e8 b8a7 d5b7 a7b7",
  "end": "ahead"
 },
 "trap-knight": {
  "moves": "b2e5 a4b5 f2f3 b5c6 f3g4 c6d7 g4h5",
  "end": "ahead",
  "say": {
   "1": 2,
   "3": 3
  }
 },
 "five-two": {
  "moves": "c3d5 e6d5 f2f3 g8f8 g1f2 f8e7 e2c4 d5c6 f2e3 f7f6 c4d3 h7h6 e3d4 e7d6 b3b4",
  "end": "more",
  "say": {
   "3": 2,
   "5": 3
  }
 },
 "rook-v-bishop-hold": {
  "moves": "d4e5 a2e2 e5d4 e2e4 d4b6 e4g4 g1h2 g4g2 h2h1 g2b2 b6d4 b2b4 d4a7 f3g3 a7c5 b4b1 c5g1 g3f4 h1g2",
  "end": "held"
 },
 "rook-v-bishop-win": {
  "moves": "a1a8 b6d8 a8d8",
  "end": "mate"
 },
 "rook-v-knight-hold": {
  "moves": "f1h2 f3g3 h2f1 g3f3 f1h2 f3f4 h2f1 f4e4 f1h2 a2e2 h2f1 e4f3 f1h2 f3f4 h2f1 f4f3 f1h2 f3g3 h2f1",
  "end": "held"
 },
 "exchange-up": {
  "moves": "c1c7 d5c6 a2a4 g7g6 a4a5 a7a6 f2f3 g8g7 g1f2 g6g5 b2b4 g7f8 f2e3 f8g7 c7c6",
  "end": "more",
  "say": {
   "6": 2,
   "11": 3
  }
 },
 "queen-v-pawn": {
  "moves": "g1g4 e2e1 g4e4 e1f2 e4d3 f2e1 d3e3 e1d1 b5c4 d1c2 e3c3 c2d1 c4d3 d1e1 c3d2",
  "end": "bare",
  "say": {
   "8": 2,
   "10": 3
  }
 },
 "queen-v-cpawn": {
  "moves": "b1a1 b3c2",
  "end": "draw",
  "say": {
   "2": 2
  }
 },
 "queen-v-rook": {
  "moves": "a5e5 b8a8 e5a1 a8b8 a1a5 b7b1 a5e5 b8a7 e5d4 a7b8 d4h8 b8a7 h8h7 a7b8 h7b1 b8c8 b1b7 c8d8 b7d7",
  "end": "mate"
 }
};
