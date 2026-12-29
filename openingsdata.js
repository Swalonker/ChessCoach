// The openings of the Openings page (openpath.js); tools/pages.mjs makes their addresses from this list.
//
// What you can learn. `course` = the course its moves come from, `key` = the moves
// (UCI) its lines start with ("" = the whole course), `line` = the moves that make
// it this opening (several ways in = several lines; the first is its picture),
// `enter` = how many moves of a game must be in the book before the game counts as
// this opening, `main` = the start of the line shown as its main line (else the
// course's first line).
export const OPENINGS = [
  { id: "italian", name: "Italian Game", side: "w", course: "rep-e4", key: "e2e4 e7e5", line: ["e4 e5 Nf3 Nc6 Bc4"], enter: 5 },
  { id: "ruy", name: "Ruy Lopez", side: "w", course: "rep-ruy", key: "", line: ["e4 e5 Nf3 Nc6 Bb5"], enter: 5,
    main: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3" },
  { id: "scotch", name: "Scotch Game", side: "w", course: "rep-scotch", key: "", line: ["e4 e5 Nf3 Nc6 d4"], enter: 5 },
  { id: "vienna", name: "Vienna Game", side: "w", course: "rep-vienna", key: "", line: ["e4 e5 Nc3"], enter: 3 },
  { id: "kings-gambit", name: "King's Gambit", side: "w", course: "rep-kings-gambit", key: "", line: ["e4 e5 f4"], enter: 3 },
  { id: "open-sicilian", name: "Open Sicilian", side: "w", course: "rep-open-sicilian", key: "", line: ["e4 c5 Nf3"], enter: 3 },
  { id: "vs-caro", name: "Against the Caro-Kann", side: "w", course: "rep-vs-caro", key: "", line: ["e4 c6 d4 d5 e5", "e4 c6"], enter: 2 },
  { id: "alapin", name: "Alapin Sicilian", side: "w", course: "rep-e4", key: "e2e4 c7c5", line: ["e4 c5 c3"], enter: 3 },
  { id: "london", name: "London System", side: "w", course: "rep-london", key: "", line: ["d4 d5 Bf4", "d4 Nf6 Bf4"], enter: 3 },
  { id: "queens-gambit", name: "Queen's Gambit", side: "w", course: "rep-d4", key: "d2d4 d7d5", line: ["d4 d5 c4"], enter: 3 },
  { id: "catalan", name: "Catalan", side: "w", course: "rep-catalan", key: "", line: ["d4 Nf6 c4 e6 g3", "d4 d5 c4 e6 Nf3 Nf6 g3"], enter: 5 },
  { id: "english", name: "English Opening", side: "w", course: "rep-english", key: "", line: ["c4"], enter: 1 },
  { id: "e5", name: "1...e5", side: "b", course: "rep-e5", key: "", line: ["e4 e5"], enter: 2 },
  { id: "najdorf", name: "Najdorf Sicilian", side: "b", course: "rep-najdorf", key: "", line: ["e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6", "e4 c5 Nf3 d6"], enter: 4 },
  { id: "accelerated-dragon", name: "Accelerated Dragon", side: "b", course: "sicilian-dragon", key: "", line: ["e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6", "e4 c5"], enter: 2 },
  { id: "french", name: "French Defence", side: "b", course: "rep-french", key: "", line: ["e4 e6 d4 d5", "e4 e6"], enter: 2 },
  { id: "caro", name: "Caro-Kann", side: "b", course: "rep-caro", key: "", line: ["e4 c6 d4 d5", "e4 c6"], enter: 2 },
  { id: "scandi", name: "Scandinavian", side: "b", course: "rep-scandi", key: "", line: ["e4 d5 exd5 Qxd5", "e4 d5"], enter: 2 },
  { id: "slav", name: "Slav Defence", side: "b", course: "rep-slav", key: "", line: ["d4 d5 c4 c6", "d4 d5"], enter: 4 },
  { id: "kid", name: "King's Indian", side: "b", course: "rep-kid", key: "", line: ["d4 Nf6 c4 g6 Nc3 Bg7", "d4 Nf6 c4 g6"], enter: 4 },
  { id: "grunfeld", name: "Grünfeld Defence", side: "b", course: "rep-grunfeld", key: "", line: ["d4 Nf6 c4 g6 Nc3 d5"], enter: 6 },
  { id: "nimzo", name: "Nimzo-Indian", side: "b", course: "rep-qgd", key: "d2d4 g8f6 c2c4 e7e6 b1c3", line: ["d4 Nf6 c4 e6 Nc3 Bb4"], enter: 6 },
  { id: "qgd", name: "Queen's Gambit Declined", side: "b", course: "rep-qgd", key: "d2d4 g8f6 c2c4 e7e6 g1f3", line: ["d4 Nf6 c4 e6 Nf3 d5", "d4 d5 c4 e6"], enter: 6 },
  { id: "dutch", name: "Dutch Defence", side: "b", course: "rep-dutch", key: "", line: ["d4 f5"], enter: 2 },
];
