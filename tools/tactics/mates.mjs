// The course on mating patterns (Learn > Middlegame > Mating patterns). The id is mates.
// node tools/build_tactics.mjs turns it into courses/tactics/mates.json; the fields of a page
// are explained in tools/lessons.mjs. The thread through it: a mate is a sum. Count the squares round the king: his own pieces take
// some, yours have to take the rest. The names come only after the sum. The back rank has a course of its own.
//
// Where the numbers and names come from:
// - Lichess puzzle database (CC0, database.lichess.org), counted on 2026-12-25 over 6,157,341 puzzles: 1,957,166 (32%) end in mate;
//   backRankMate 208,093, pillsburysMate 67,644, operaMate 63,940, smotheredMate 24,332, anastasiaMate 7,524, arabianMate 7,560.
// - The books on this site, at the chapter each link opens. The smothered king: Lasker's Manual of Chess (book-lasker-manual:0).
//   The simple mates come first: Chess Fundamentals (book-capablanca:0).
// - Anderssen against Dufresne, Berlin 1852, the Evergreen Game. Verdicts are Stockfish's, looked at on 2026-12-25.

const CARO = "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2";
const BUDA = "d4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7";
const GREEN = "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3";

const theory = [
  { head: "Count his squares", fen: "6rk/6pp/8/4N3/8/8/6PP/6K1 w - - 0 1", draw: ["s:h8"],
    say: "A king in the corner has three squares. Look at what stands on them. How many can he go to?",
    ask: { pick: ["None", "One"], right: 0, draw: ["s:h8"],
      yes: "None. A rook and two pawns, all his own. So you do not have to take a single square. Any check that he cannot stop is mate.",
      no: "On g8, g7 and h7 stand his own pieces. He cannot move at all." } },
  { head: "Then any check will do", fen: "6rk/6pp/8/4N3/8/8/6PP/6K1 w - - 0 1", draw: ["s:e5", "s:h8"],
    say: "You have one knight. Give the check.",
    ask: { play: "Nf7#", draw: ["w:f7h8"],
      yes: "Mate with one knight. His own pieces did the work. It is called a smothered mate, and there is a way to force him into it.",
      no: { "*": "From which square does a knight look at h8?" } } },
  { head: "Build it yourself", fen: "5r1k/6pp/8/4N3/8/1Q6/6PP/6K1 w - - 0 1", draw: ["w:b3g8", "s:g8"],
    say: "Now his rook stands on f8, so g8 is empty. You want something of his on it. Four checks, and the last one you know.",
    ask: { play: "Nf7+ Kg8 Nh6+ Kh8 Qg8+ Rxg8 Nf7#", draw: ["s:g8", "w:f7h8"],
      yes: "The queen is worth less than one blocked square. [[book-lasker-manual:0|Lasker]] uses this to explain what a combination is: you see the last picture first.",
      no: { "*": "He gets time to breathe. The knight can check on f7, and the rook may not take it, because of the back rank.", "*@2": "Both the knight and the queen can give check at once.", "*@3": "Which piece of his do you want on g8? Make it go there.", "*@4": "The board from the beginning." } } },
  { head: "What the knight takes", fen: "8/4Nppk/8/8/8/3R4/6PP/6K1 w - - 0 1", draw: ["s:e7", "s:h7"],
    say: "Here his own pawn blocks only g7. Your knight on e7 takes two more squares. Which two? Tap them.",
    ask: { find: ["g8", "g6"], draw: ["w:e7g8", "w:e7g6"],
      yes: "g8 and g6. Together with his pawn that shuts the whole g-file for him. Now he has only the h-file, and that is where the rook goes.",
      no: "The jumps of the knight from e7: which of them land next to the king?" } },
  { head: "And the rook does the rest", fen: "8/4Nppk/8/8/8/3R4/6PP/6K1 w - - 0 1", draw: ["w:e7g8", "w:e7g6"],
    say: "Knight and pawn hold the g-file. Finish it.",
    ask: { play: "Rh3#", draw: ["w:h3h7"],
      yes: "This one is called Anastasia's mate, after an old novel. The name does not matter. Knight on e7, pawn on g7, rook on the h-file: that does.",
      no: { "*": "He gets out. Which file is left for him?" } } },
  { head: "Guard and take at once", fen: "7k/R7/5N2/8/8/8/6PP/6K1 w - - 0 1", draw: ["w:f6g8", "w:f6h7"],
    say: "No black piece helps you here. But the knight on f6 does two things: it takes g8, and it guards h7. Use both.",
    ask: { play: "Rh7#", draw: ["w:h7h8", "w:f6h7"],
      yes: "The Arabian mate. Rook next to the king, knight behind it. The rook takes g7 itself. Three squares, two pieces, and the sum is right.",
      no: { "*": "You win anyway, but there is mate. Where can the rook go next to the king, with a guard?" } } },
  { head: "Where it happens", fen: "5r1k/6pp/8/4N3/8/1Q6/6PP/6K1 w - - 0 1", draw: ["s:h8"],
    say: "Of six million puzzles on Lichess, 32 in 100 end in mate. In real games these pictures come up all the time. If you know the last one, you find the way there." },
  { head: "Three questions", fen: "8/4Nppk/8/8/8/3R4/6PP/6K1 w - - 0 1", draw: ["s:h7", "s:g7"],
    say: "Which squares does the king have? Which of them do his own pieces block? And which of mine takes the rest and still leaves me a check?" },
];

const caro = [
  { head: "Five moves", me: "w", play: CARO, draw: ["s:e2", "s:e8"],
    say: "The Caro-Kann. The queen on e2 is not the best move, but a sly one. He wants to play the knight to f6. Which square can your knight use then?",
    ask: { tap: "d6", draw: ["w:e4d6", "xw:e2e7"],
      yes: "A knight check on d6. His king has no square: queen, bishop and pawns stand round it. And the pawn on e7 may not take, because your queen pins it.",
      no: "Where can your knight on e4 give check, on a square that only the e-pawn could take?" } },
  { head: "He plays it", me: "w", play: "Ngf6", draw: ["b:f6e4"],
    say: "It looks so normal, he attacks your knight. Now?",
    ask: { play: "Nd6#", draw: ["w:d6e8", "w:e2e7"],
      yes: "Smothered on move six. When you play the Caro-Kann yourself: look at the queen on e2 first, then develop.",
      no: { "*": "You had mate. All his pieces stand round the king." } } },
  { head: "Without queens", me: "w", fen: "r4rk1/pp1n1ppp/2p5/5N2/4P3/2P3P1/PP2K1P1/R6R w - - 3 18", draw: ["s:f5", "w:h1h7"],
    say: "[[https://lichess.org/lj5TjWd0/black#34|A Caro-Kann]], queens gone, and he has just castled. Your rook looks down the h-file. Which picture is this?",
    ask: { play: "Ne7+ Kh8 Rxh7+ Kxh7 Rh1#", draw: ["w:h1h7", "s:e7"],
      yes: "Anastasia again. The first rook pulled him onto the h-file, and the second one was waiting on a1. People relax when the queens are off.",
      no: { "*": "He is safe then. Where does the knight take g8 and g6?", "*@2": "There is a pawn on h7. Take it away.", "*@3": "You have one more rook." } } },
  { head: "Without castling", me: "w", fen: "r3kb1r/pb3p2/4p2p/1p2P1p1/2p1N3/6B1/PP3PPP/R2R2K1 w kq - 1 16", draw: ["s:e4", "w:d1d8"],
    say: "[[https://lichess.org/O3H0yhJy/black#30|Another Caro-Kann]]. His king stayed in the middle. Rook, knight and the pawn on e5. Two moves.",
    ask: { play: "Nf6+ Ke7 Rd7#", draw: ["w:f6d7", "w:e5f6"],
      yes: "A chain: the rook gives mate, the knight guards the rook, the pawn guards the knight. Pawns on e6 and f7 blocked two squares for you.",
      no: { "Nd6+": "He takes it with the bishop. The knight has another check, where the pawn guards it.", "*": "He castles or trades. Your knight has a check on which the pawn protects it.", "*@2": "The knight guards a square on the d-file now." } } },
  { head: "In your own games", me: "w", setup: CARO.split(" ").slice(0, -1).join(" "), play: "Qe2", draw: ["w:e4d6", "s:e7"],
    say: "Pay attention when his pieces are still at home and stand round the king. That is not a shelter. A single knight check can be the end." },
];

const sicilian = [
  { head: "Four moves", me: "b", play: "e4 c5 Ne2 Nc6 Nbc3 Nd4 g3", draw: ["s:d4", "s:e1"],
    say: "Your Sicilian. White has a knight on e2 and wants the bishop on g2. Look at his king: how many squares does it have?",
    ask: { play: "Nf3#", draw: ["b:f3e1", "s:e2"],
      yes: "None, and the g-pawn no longer guards f3. The knight on e2, in front of his own king, took the last square.",
      no: { "*": "Count the squares round his king. All of them are full. You need one check." } } },
  { head: "Queen, rook and knight", me: "b", fen: "r3kb1r/pp2pp2/3p2p1/2pNn3/4P3/3PB1Pq/PPP2R1P/R4QK1 b kq - 4 16", draw: ["w:f1h3", "b:h8h3"],
    say: "[[https://lichess.org/VGpl9Cu1#31|A Sicilian from a real game]]. He offers to trade queens, and he also threatens a fork on c7. Your rook stands behind your queen. Which picture do you want?",
    ask: { play: "Nf3+ Kh1 Qxh2+ Rxh2 Rxh2#", draw: ["b:h2h1", "b:f3h2"],
      yes: "The Arabian mate: rook next to the king, knight behind it. The queen was only there to bring his rook to h2, where yours could take it.",
      no: { "Qxf1+": "He takes back, and the game goes on. Bring the knight in first, with check.", "*": "He trades, or his knight comes to c7. Which check puts your knight behind h2?", "*@2": "Count on h2: queen, rook and knight.", "*@3": "The knight guards that square." } } },
  { head: "The opera on d1", me: "b", fen: "2kr1b1r/ppp2ppp/5n2/3qN3/6b1/2P1B3/PP2BPPP/RN1QK2R b KQ - 0 9", draw: ["w:e5g4", "xb:d8d1"],
    say: "[[https://lichess.org/5QXxjyA5#17|You castled long]] and have the d-file. He took on e5 with the knight, and it attacks your bishop on g4. Two moves.",
    ask: { play: "Qxd1+ Bxd1 Rxd1#", draw: ["b:d1e1", "b:g4d1"],
      yes: "Rook on d1, bishop on g4 behind it, his king still at home. Morphy ended his game at the opera like this, and so it got its name.",
      no: { "*": "He castles, and it is over. Count on d1: queen, rook, and the bishop on g4 looks there too.", "*@2": "The bishop came back. Is it guarding, or did it only step in?" } } },
  { head: "In your own games", me: "b", setup: "e4 c5 Ne2 Nc6", play: "Nbc3", draw: ["s:e2", "b:c6d4"],
    say: "Pay attention when White puts a knight on e2 and the bishop has not left f1. His king is full then. The squares to look at are d3 and f3." },
];

const queen = [
  { head: "A gambit for you", me: "b", play: BUDA + " a3", draw: ["w:a3b4", "s:g4"],
    say: "The Budapest Gambit. You gave a pawn and want it back. He attacks your bishop. Do you save it?",
    ask: { play: "Ngxe5", also: { Ncxe5: "Good as well, and the trap stays the same: that knight looks at d3 too." }, draw: ["b:e5d3", "xb:e7e1"],
      yes: "Leave it there. The knight wins the pawn back, and it looks at d3. Look at the knight on d2: it stands in front of his king and takes a square away.",
      no: { "*": "You can, but there is something better: win the pawn back now and leave the bishop. What would happen if he takes it?" } } },
  { head: "He takes it", me: "b", play: "axb4", draw: ["s:b4", "s:e1"],
    say: "A free bishop, he thinks. Count the squares round his king.",
    ask: { play: "Nd3#", draw: ["b:d3e1", "xb:e7e2"],
      yes: "The same as on d6 in the Caro-Kann, from the other side. The pawn on e2 may not take: your queen on e7 pins it.",
      no: { "*": "You are a piece down, and you had mate. Which check may the e-pawn not take?" } } },
  { head: "Queen's Gambit: the four checks", me: "b", fen: "rn3rk1/1p2Bppp/pq2p3/1N2P3/Q7/2N5/PP3nPP/R4RK1 b - - 1 16", draw: ["xb:b6g1", "s:f2"],
    say: "[[https://lichess.org/2ew2rZnr#31|A Queen's Gambit, Exchange Variation]]. Your knight stands between your queen and his king. You have seen this from White's side.",
    ask: { play: "Nh3+ Kh1 Qg1+ Rxg1 Nf2#", draw: ["b:f2h1", "s:g1"],
      yes: "Double check, queen, knight. In the mirror it looks strange at first. The picture is the same: rook on g1, pawns on g2 and h2.",
      no: { "*": "He takes your knight or gets out. Which knight check opens the queen's line as well?", "*@2": "Which piece of his do you want on g1?", "*@3": "He is shut in." } } },
  { head: "Albin: two pieces on one square", me: "b", fen: "2kr2nr/pppq1ppp/4N3/4P3/1nP5/1N6/PP2PPPP/R2QKB1R b KQ - 0 10", draw: ["w:e6d8", "b:d7d1"],
    say: "[[https://lichess.org/YaHUDkMp#19|An Albin Gambit]]. His knight attacks your rook, and the queens look at each other. You can take the knight. Or is there more?",
    ask: { play: "Qxd1+ Rxd1 Nc2#", draw: ["b:c2e1", "s:d1"],
      yes: "Again one of his own pieces took the last square: the rook on d1. And your rook on d8 looks at d2.",
      no: { "Qxe6": "You win the knight, and that is good. But there was mate.", "*": "Your knight on b4 looks at c2. What must be on d1 so that a check there is mate?", "*@2": "Now the knight." } } },
  { head: "In your own games", me: "b", setup: BUDA.split(" ").slice(0, -2).join(" "), play: "Nbd2 Qe7", draw: ["s:e7", "s:d2"],
    say: "Pay attention after 1.d4 when his knight stands on d2 and your queen can come to e7. The square d3 is then only guarded on paper." },
];

const classic = [
  { head: "Berlin, 1852", me: "w", setup: GREEN.split(" ").slice(0, -2).join(" "), play: "Rad1 Qxf3", draw: ["b:f3g2", "s:e8"],
    say: "Adolf Anderssen against Jean Dufresne, [[book-lasker:3|the Evergreen Game]]. Black threatens mate on g2. You need a check. Which piece of yours points at his king?",
    ask: { play: "Rxe7+", draw: ["o:e7", "w:e7e8"],
      yes: "The rook takes the knight on e7. The knight on c6 can take back, and then it no longer blocks the way of your queen from a4.",
      no: { "*": "He gives mate on g2, and his queen may not be taken: the rook on g8 pins your g-pawn. It has to be a check. What stands between your rook on e1 and his king?" } } },
  { head: "The queen as well", me: "w", play: "Nxe7", draw: ["w:a4d7", "s:e8"],
    say: "He took with the knight. With the king to d8 he would have held out longer. Now your queen sees d7, and his king is almost full. What now?",
    ask: { play: "Qxd7+", draw: ["o:d7", "w:d3f5"],
      yes: "You give the queen, so that the king has to come out. On d7 he stands on the line of your rook, and the bishop on d3 is in between.",
      no: { "*": "He gives mate on g2. Which check does he have to take with the king?" } } },
  { head: "Two checks at once", me: "w", play: "Kxd7", draw: ["xw:d1d7", "s:d3"],
    say: "The bishop on d3 hides your rook. Move it away, and give check with it too.",
    ask: { play: "Bf5+ Ke8 Bd7+", draw: ["w:d7e8", "w:d1d7"],
      yes: "Nobody can take on f5 or d7 in time. The bishop came back to d7, guarded by the rook. Now he has two squares left, d8 and f8.",
      no: { "*": "A check alone is not enough. He gets away over c8 or e8. The bishop has a square from where it looks at him as well.", "*@2": "Keep checking. The bishop can go next to him, and the rook guards it." } } },
  { head: "The last picture", me: "w", play: "Kf8", draw: ["s:f8", "s:f6"],
    say: "Look at your pawn on f6. It has stood there since move 18, and nobody noticed. Which squares does it take? And who gives mate?",
    ask: { play: "Bxe7#", draw: ["w:f6g7", "w:f6e7"],
      yes: "The pawn guards the bishop on e7 and takes g7. The other bishop takes e8. His own rook stands on g8, his own pawn on f7. The sum is right.",
      no: { "*": "The other bishop, on a3, has looked at this diagonal all the time." } } },
  { head: "What was it worth?", me: "w", draw: ["s:d7", "s:e7"],
    say: "Two bishops and a pawn are enough. Anderssen gave the queen, a rook and both knights for it. He saw the last picture first, and then paid whatever it cost." },
];

const test = [
  { head: "In the corner a8", me: "w", fen: "1k1r2nr/pp1nb2p/6p1/3N1q2/1P3p2/B1Q5/P2P2PP/2R2R1K w - - 6 18", draw: ["w:c1c3", "s:d5"],
    say: "[[https://lichess.org/0OtgMxQf/black#34|A Caro-Kann]]. The other corner, but the same idea: fill the squares round his king with his own pieces.",
    ask: { play: "Qc7+ Ka8 Qc8+ Rxc8 Rxc8+ Nb8 Nc7#", draw: ["w:c7a8", "s:b8"],
      yes: "This time a knight filled the last square. Pawns on a7 and b7, a piece on b8: that is smothered, whichever corner it is.",
      no: { "*": "He gets his pieces together. Send the king into the corner first.", "*@2": "Which of his pieces guards the rank? Pull it away.", "*@3": "Take back.", "*@4": "He blocked b8 himself." } } },
  { head: "Does it work?", me: "w", fen: "5r1k/6p1/7p/4N3/8/1Q6/6PP/6K1 w - - 0 1", draw: ["s:h6", "s:e5"],
    say: "The four checks. But he has played the pawn to h6. Will you still smother him?",
    ask: { pick: ["Yes", "No"], right: 1, after: "Nf7+ Kh7", draw: ["s:h7"],
      yes: "No. The king goes to h7. One square is open, and the sum is wrong. The knight to g6 was the right check here.",
      no: "The king goes to h7. One square is open, and the sum is wrong. The knight to g6 was the right check here." } },
  { head: "A double check", me: "w", fen: "r1b2rk1/6bp/p2p2p1/1ppN4/3pP3/P2P4/BPP2KP1/R6R w - - 0 19", draw: ["xw:a2g8", "s:d5"],
    say: "[[https://lichess.org/kuHz362t/black#36|An Italian Game]]. Your knight stands in front of your bishop, and the h-file is open. Two moves.",
    ask: { play: "Nf6+ Kh8 Rxh7#", draw: ["w:h7h8", "w:f6h7"],
      yes: "Rook on h7, knight on f6: the Arabian mate, and this time the bishop took g8.",
      no: { "*": "He gets away. The knight should give check and open the bishop at once. And then it should guard h7.", "*@2": "The knight guards h7." } } },
  { head: "On the g-file", me: "b", fen: "r3rnk1/ppb2pp1/2p2p2/1PP5/P2P1Pqp/3B4/2Q1NK2/R1B2R2 b - - 2 19", draw: ["s:e2", "s:f2"],
    say: "[[https://lichess.org/GEUFS7TA#37|A Caro-Kann, you are Black]]. His king is out in the open, but the knight on e2 guards g3. What do you do about it?",
    ask: { play: "Rxe2+ Bxe2 Qg3#", draw: ["b:g3f2", "s:e2"],
      yes: "The guard is gone, and his bishop blocks e2 in its place. The h-pawn guards the queen. Every other square she takes herself.",
      no: { "*": "He gets his pieces round the king. Which square would your queen like, and who guards it?", "*@2": "Nobody guards g3 now." } } },
  { head: "Everything he has is home", me: "w", fen: "r4k1r/1b1nbppp/p1q5/3N4/8/6P1/PPP1QP1P/R3R1K1 w - - 0 18", draw: ["b:c6d5", "s:e7"],
    say: "[[https://lichess.org/xStX8JWh/black#34|A Sicilian]]. He attacks your knight twice, and his rook on h8 is shut in. What is the last picture here?",
    ask: { play: "Qxe7+ Kg8 Qe8+ Rxe8 Rxe8+ Nf8 Ne7#", draw: ["w:e7g8", "s:f8"],
      yes: "Knight on f8, rook on h8, three pawns: five of his own round him. You did not need a single piece to take squares away. Only the check.",
      no: { "*": "He takes your knight. Which check comes first?", "*@2": "Clear the e-file for the rook, with check.", "*@3": "Take back.", "*@4": "He has blocked his last square." } } },
];

export default {
  id: "mates",
  chapters: [
    { id: "theory", step: "theory", name: "The theory", me: "w", key: 2, pages: theory },
    { id: "caro", step: "openings", name: "Caro-Kann", sub: "Mate on move six, and two without queens", as: "White", me: "w", key: 1, pages: caro },
    { id: "sicilian", step: "openings", name: "Sicilian and Scandinavian", sub: "f3, h2 and d1", as: "Black", me: "b", key: 0, pages: sicilian },
    { id: "queen", step: "openings", name: "Queen's pawn", sub: "Budapest, Exchange, Albin", as: "Black", me: "b", key: 1, pages: queen },
    { id: "classic", step: "classic", name: "The Evergreen Game", me: "w", key: 1, pages: classic },
    { id: "test", step: "test", name: "Test", me: "w", pages: test },
  ],
};
