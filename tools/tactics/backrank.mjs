// The course on the back rank (Learn > Middlegame > Back rank). The id is backrank.
// node tools/build_tactics.mjs turns it into courses/tactics/backrank.json; the fields of a page
// are explained in tools/lessons.mjs. The thread through it: his own pawns are the wall, one piece guards the rank, and that
// guard can be counted out, pulled away or taken from behind.
//
// Where the numbers and names come from:
// - Lichess puzzle database (CC0, database.lichess.org), counted on 2026-12-25 over 6,157,341 puzzles: 208,093 have the theme
//   backRankMate, 145,952 of them (70%) in an ending. The Berlin Defence of the Ruy Lopez has it 3.4 times as often as the average
//   opening, the Petrov 2.4 times.
// - The books on this site, at the chapter each link opens. The eighth rank as the object of a combination: Lasker's Manual of Chess
//   (book-lasker-manual:4). Every operation on a file aims at the seventh or eighth rank: My System (book-nimzowitsch:10).
// - Bernstein against Capablanca, Moscow 1914. Verdicts are Stockfish's, looked at on 2026-12-25.

const WALL = "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1";
const DOOR = "4r1k1/5ppp/8/8/8/7P/1R3PP1/6K1 b - - 0 1";
const BERLIN = "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 Re1 Nd6 Nxe5 Nxe5 Rxe5+ Be7 Bf1 O-O d4 Bf6 Re1 Re8 c3 Rxe1 Qxe1";
const MOSCOW = "d4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 Bg5 O-O e3 Nbd7 Rc1 b6 cxd5 exd5 Qa4 Bb7 Ba6 Bxa6 Qxa6 c5 Bxf6 Nxf6 dxc5 bxc5 O-O Qb6 Qe2 c4 Rfd1 Rfd8 Nd4 Bb4 b3 Rac8 bxc4 dxc4 Rc2 Bxc3 Rxc3 Nd5 Rc2 c3 Rdc1 Rc5 Nb3 Rc6 Nd4 Rc7 Nb5 Rc5";

const theory = [
  { head: "Safe, or shut in?", fen: WALL, draw: ["s:g8"],
    say: "This king looks well protected. But if a check came along his own rank, who would stop him from running away? Tap all three.",
    ask: { find: ["f7", "g7", "h7"], draw: ["s:g8", "s:g7"],
      yes: "His own pawns. The same wall that keeps you out keeps him in. That is the whole idea of this course.",
      no: "Imagine a rook check on d8. Which squares would the king like to go to, and who stands on them?" } },
  { head: "Then one check is enough", fen: WALL, draw: ["s:g8", "s:d1"],
    say: "Nobody guards the rank. You know what to do.",
    ask: { play: "Rd8#", draw: ["w:d8g8"],
      yes: "Mate with a single rook. So in a real game there is nearly always a guard on that rank. From now on it is all about him.",
      no: { "*": "There is something much better. How far can your rook go?" } } },
  { head: "Count", fen: "2r3k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1", draw: ["s:c8", "s:d8"],
    say: "Now there is a guard, the rook on c8. Count: how many of yours can go to d8, and how many of his can take there?",
    ask: { play: "Rd8+ Rxd8 Rxd8#", draw: ["w:d8g8"],
      yes: "Two against one. The first is taken, the second gives mate. You only have to be one more than he is.",
      no: { "*": "He gets time to open a door for his king. You have two rooks on the file, he has one guard. Do it now.", "*@2": "The guard is gone." } } },
  { head: "The price does not matter", fen: "2r3k1/1p3ppp/8/8/4Q3/8/5PPP/4R1K1 w - - 0 1", draw: ["s:e4", "s:c8"],
    say: "The same count, but now your queen stands in front and the rook behind her. Does it still work?",
    ask: { play: "Qe8+ Rxe8 Rxe8#", draw: ["w:e8g8"],
      yes: "What you give is not important, only the count is. That is why strong players see these: they count first, and look at the price later.",
      no: { "*": "He gets his door open. Count on e8: two of yours, one of his.", "*@2": "Two against one." } } },
  { head: "A door", me: "w", fen: "3r2k1/5ppp/8/8/8/8/R4PPP/6K1 w - - 0 1", draw: ["b:d8d1", "s:g1"],
    say: "Now it is about your king. He threatens mate on d1. The rook back to a1 stops it, the pawn to h3 stops it too. Which one leaves your rook free?",
    ask: { pick: ["Rook to a1", "Pawn to h3"], right: 1, after: "h3", draw: ["s:h2", "s:g1"],
      yes: "The pawn. It costs one move and gives the king a door for the rest of the game. A rook on a1 has to stay there and watch.",
      no: "The rook would have to stay on a1 and watch. The pawn costs one move and gives the king a door for the rest of the game." } },
  { head: "Is it really open?", me: "b", fen: "4r1k1/2b2ppp/8/8/8/7P/1R3PP1/6K1 b - - 0 1", draw: ["s:h2", "s:c7"],
    say: "You are Black. White has made his door, the pawn stands on h3. Look at your bishop before you believe in it.",
    ask: { play: "Re1#", draw: ["b:e1g1", "b:c7h2"],
      yes: "The door was there, but your bishop stood in it. So look twice: is there a door, and does anybody look at it?",
      no: { "*": "He is just alive then. Follow the diagonal from your bishop. Which square does it take from the king?" } } },
  { head: "Where it happens", fen: DOOR, me: "b", draw: ["s:e8", "s:g1"],
    say: "Of 208,000 of these on Lichess, seven in ten came in an ending. [[book-lasker-manual:4|Lasker]] named the eighth rank among the combinations that come back again and again." },
  { head: "Three questions", fen: "2r3k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1", draw: ["s:g8", "s:c8"],
    say: "Does the king have a door? Who guards the rank? And can I be one more than the guards, or pull the guard away?" },
];

const berlin = [
  { head: "The e-file opens early", me: "w", setup: BERLIN, play: "Nf5", draw: ["w:e1e8", "s:g8"],
    say: "The Ruy Lopez with the Berlin Defence. The first rooks are already gone, and your queen looks down the e-file. Who is his last guard on that rank?",
    ask: { tap: "d8", draw: ["s:d8", "w:e1e8"],
      yes: "The queen, all alone. The rook on a8 does not help: its own bishop stands in the way. So his queen cannot go anywhere. Remember that.",
      no: "A guard must be able to take on e8. Is there something between the rook on a8 and that square?" } },
  { head: "Give her a task", me: "w", play: "Bf4 d5", draw: ["b:d8e8", "s:c7"],
    say: "A normal move for him, it frees his bishop. But his queen has two things to look after now: e8, and the pawn on c7. What do you do?",
    ask: { play: "Bxc7 Qxc7 Qe8#", draw: ["w:e8g8"],
      yes: "Only the queen could take, and then nobody guarded e8. In a real game he sees it and just loses the pawn. That is how this pays: often not with mate.",
      no: { "*": "He gets his pieces out, and the chance is gone. His queen has to stay on the back rank. What does she guard that you can take?", "*@2": "She has left." } } },
  { head: "Pull the knight away", me: "w", fen: "2r3k1/pppQ1ppp/2pn4/8/8/3P1N2/PqP2PPP/4R1K1 w - - 3 19", draw: ["w:e1e8", "s:d6"],
    say: "[[https://lichess.org/aQjYesyy/black#36|The Berlin, in a real game]]. On e8 he has two guards: the rook on c8 and the knight on d6. You have two as well. So you need something extra.",
    ask: { play: "Qxc8+ Nxc8 Re8#", draw: ["w:e8g8"],
      yes: "You took one guard, and the other one had to take back. The knight went to c8 and could not see e8 any more. Two guards gone with one move.",
      no: { "Qe8+": "His knight takes, or his rook, and he still has one left. Take a guard, not the square.", "*": "He gets time for a door. Can you take one of the two guards with check?", "*@2": "From c8 the knight does not see e8." } } },
  { head: "Everything on e8", me: "w", fen: "r1b3k1/p1p1rppp/2p2n2/5qB1/8/2P2N2/PP3PPP/3RR1K1 w - - 0 17", draw: ["s:d1", "s:c8"],
    say: "[[https://lichess.org/X07t8LDW/black#32|Again a Berlin]]. You are a queen down. But his bishop on c8 shuts his rook in, and you have two open files.",
    ask: { play: "Rd8+ Ne8 Rxe8+ Rxe8 Rxe8#", draw: ["w:e8g8"],
      yes: "Rook, rook, mate. A bishop on c8 that has not moved cuts off the rook on a8. That is why undeveloped pieces and a weak back rank go together.",
      no: { "*": "You are a queen down, so it needs a check. Which of the two files is free up to the last rank?", "*@2": "He blocked with the knight. Count on e8: yours and his.", "*@3": "One more." } } },
  { head: "Italian: the bishop in the way", me: "w", fen: "2r3k1/pQ3ppp/4bq2/3pR3/3n4/5N2/PP3PPP/5NK1 w - - 0 20", draw: ["b:d4f3", "s:e6"],
    say: "[[https://lichess.org/y1AcFgzw/black#38|An Italian Game]]. His bishop on e6 stands in front of your rook. How do you make it leave?",
    ask: { play: "Qxc8+ Bxc8 Re8#", draw: ["w:e8g8"],
      yes: "The bishop had to take back, and in doing so it opened the e-file. Guard gone, blocker gone.",
      no: { "*": "Not enough. His rook on c8 is the only guard, and who takes back if you take it?", "*@2": "The file is open now." } } },
  { head: "In your own games", me: "w", setup: BERLIN.split(" ").slice(0, -1).join(" "), play: "Qxe1", draw: ["w:e1e8", "s:c8"],
    say: "Pay attention when the e-file opens early and his bishop is still on c8. Then the queen is the only guard. Attack something that she also has to look after." },
];

const late = [
  { head: "Caro-Kann: he has not castled", me: "w", fen: "r3k2r/pp2ppbp/6p1/2q5/5B2/3Q1n2/PP3PPP/1K1R3R w kq - 0 15", draw: ["xw:d1d8", "s:e8"],
    say: "[[https://lichess.org/oMwYMi6P/black#28|A Caro-Kann, Panov Attack]]. His knight on f3 can be taken. But his king is still in the middle, and the d-file is yours.",
    ask: { play: "Qd7+ Kf8 Qd8+ Rxd8 Rxd8#", draw: ["w:d8f8"],
      yes: "The king went to f8, behind his own pawns and his own bishop. That is a back rank too. It does not need a castled king.",
      no: { "gxf3": "Then he castles, and nothing is left. You had two checks on the d-file first.", "*": "He castles and is safe. Which check forces his king to one square?", "*@2": "He stands on f8 and has no move. Give another check.", "*@3": "The rook behind you." } } },
  { head: "Accelerated Dragon: the same", me: "w", fen: "r3k2r/1b1pppb1/p5pp/1N2P3/2q5/2N1nP2/PPPQ2PP/2RR2K1 w kq - 0 17", draw: ["b:e3d1", "s:d7"],
    say: "[[https://lichess.org/mkEMMVIF/black#32|An Accelerated Dragon]], seen from White. The black knight attacks your rook on d1, and your queen attacks it. Take it?",
    ask: { play: "Qxd7+ Kf8 Qd8+ Rxd8 Rxd8#", draw: ["w:d8f8"],
      yes: "His bishop on g7 looks so good there. But together with the pawns on e7 and f7 it leaves the king on f8 not a single square.",
      no: { "Qxe3": "Then his queen takes your knight on b5. There was more. His king is still on e8.", "*": "Your king still stands well, his does not. Which pawn can your queen take with check?", "*@2": "Again a check.", "*@3": "The rook on the d-file." } } },
  { head: "First clear the d-file", me: "w", fen: "r3k2r/pp2ppbp/2n3p1/1B6/8/1b2B3/qPPQ1PPP/2KR3R w kq - 0 13", draw: ["b:a2a1", "s:c6"],
    say: "[[https://lichess.org/LV5I4K1C/black#24|Another Accelerated Dragon]]. He threatens mate on a1. Your queen can go to d7 and d8, but his knight on c6 guards d8. So?",
    ask: { play: "Bxc6+ bxc6 Qd7+ Kf8 Qd8+ Rxd8 Rxd8#", draw: ["w:d8f8"],
      yes: "First the guard, then the two checks you know. He was one move away from mate himself. With checks you are always first.",
      no: { "Qd7+": "Right idea, wrong order. The knight on c6 still guards d8. Take it away first, with check.", "*": "He gives mate on a1. You need checks, and the knight guards d8. Take it.", "*@2": "Now the two checks.", "*@3": "And the next.", "*@4": "The rook." } } },
  { head: "In your own games", me: "b", setup: "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4", play: "O-O", draw: ["s:g8", "s:f8"],
    say: "Now your side: in the Accelerated Dragon the d-file can open at any time. Castle first, then take things. As White, look for a king that is late." },
];

const gambit = [
  { head: "Queen's Gambit: two rooks", me: "b", fen: "2kr4/p1b2p2/2p1Nn2/6pp/1P6/P3P3/4NPPP/R1Br1RK1 b - - 0 18", draw: ["w:e6d8", "s:c1"],
    say: "[[https://lichess.org/8ok7OllM#35|You are Black in a Queen's Gambit]]. His knight attacks your rook and your bishop. His rook on a1 is shut in by his own bishop. What do you play?",
    ask: { play: "Rxf1+ Kxf1 Rd1#", draw: ["b:d1f1"],
      yes: "The bishop on c1 again, the mirror of the one on c8. In the Queen's Gambit it often stays at home behind the e3 pawn, and the back rank pays for it.",
      no: { "Bxh2+": "A pawn with check, but then he takes one of your rooks. You can finish it at once.", "*": "He takes a piece. Your two rooks stand on one file. Who guards d1 on his side?", "*@2": "The second rook." } } },
  { head: "The rook in the corner", me: "b", fen: "6k1/p4ppp/4rn2/8/1Q6/8/1P3PPP/RNBqNK1R b - - 2 18", draw: ["b:e6e1", "w:b4b8"],
    say: "[[https://lichess.org/FRB0cvs1#35|A Queen's Gambit Accepted]]. He could not castle, and his rook on h1 is out of play. But he threatens mate as well. What now?",
    ask: { play: "Qe2+ Kg1 Qxe1+ Qxe1 Rxe1#", draw: ["b:e1g1"],
      yes: "The queen drove the king to g1, between his own rook and his own pawns. Then the count on e1: two against one.",
      no: { "Qxe1+": "His queen takes, your rook takes, and his king takes the rook. He must stand on g1 first.", "*": "He gives mate on b8. Yours has to come first, and with check.", "*@2": "Now he is shut in. Count on e1.", "*@3": "Take back, and it is mate." } } },
  { head: "Nimzo: the same corner", me: "b", fen: "rnb1r1k1/ppp1q2p/3p1BBQ/8/2Pp4/P1P5/5PPP/R4K1R b - - 0 15", draw: ["w:h6h7", "w:f6e7"],
    say: "[[https://lichess.org/PTDEbsLW#29|A Nimzo-Indian]]. It looks lost for you: your queen is attacked and your own king has little cover. But look where his king stands.",
    ask: { play: "Qe2+ Kg1 Qe1+ Rxe1 Rxe1#", draw: ["b:e1g1"],
      yes: "King g1, rook h1, three pawns: he built the box himself. When White's king has gone to f1, look for this first.",
      no: { "*": "He is faster then. You need a check that sends the king to g1.", "*@2": "Two of yours look at e1.", "*@3": "One more." } } },
  { head: "In your own games", me: "b", fen: "rnb1r1k1/ppp1q2p/3p1BBQ/8/2Pp4/P1P5/5PPP/R4K1R b - - 0 15", draw: ["s:f1", "s:h1"],
    say: "Pay attention when White loses the right to castle and his king goes to f1. The rook on h1 is not a guard then, it is part of the wall." },
];

const classic = [
  { head: "Moscow, 1914", me: "b", setup: MOSCOW, draw: ["s:c3", "s:c5"],
    say: "Bernstein against Capablanca. The black pawn on c3 is far from home. Three white pieces attack it. How many black ones guard it?",
    ask: { pick: ["Two", "Three"], right: 0, draw: ["b:d5c3", "b:c5c3"],
      yes: "Two, the knight and the rook. Three against two: so he can win it. He counted well, up to here.",
      no: "The knight on d5 and the rook on c5. Three against two: so he can win it. He counted well, up to here." } },
  { head: "He takes it", me: "b", play: "Nxc3 Nxc3 Rxc3 Rxc3 Rxc3", draw: ["s:g1", "s:d8"],
    say: "The pawn is gone, and everything on c3 is traded. White is a pawn up. But look at his king, and at your rook on d8. What did he not count?",
    ask: { play: "Qb2", draw: ["b:b2c3", "b:b2e2"],
      yes: "One of the most famous moves on this theme. She attacks his queen and his rook, and she may not be taken. Bernstein gave up.",
      no: { "Qb1+": "He puts his queen on f1. And when your rook leaves d8, his comes to c8: your king has no door either.",
        "Rd1+": "His queen takes the rook. She guards that square. You have to give her something else to do.",
        "*": "His queen guards d1, and his rook guards c1. Which move attacks both of them at once?" } } },
  { head: "Why not take her?", me: "b", play: "Qxb2", draw: ["s:b2", "s:d8"],
    say: "Suppose he does.",
    ask: { play: "Rd1#", draw: ["b:d1g1"],
      yes: "His queen was the guard. Now you see the wall again, f2, g2, h2, as on the first board of this course.",
      no: { "*": "Who guards the back rank now?" } } },
  { head: "Or guard everything?", me: "b", setup: MOSCOW + " Nxc3 Nxc3 Rxc3 Rxc3 Rxc3 Qb2", play: "Qe1", draw: ["w:e1c3", "s:d8"],
    say: "The best try: the queen stays on the rank and guards the rook too. What now?",
    ask: { play: "Qxc3 Qxc3 Rd1+ Qe1 Rxe1#", draw: ["b:e1g1"],
      yes: "Two tasks for one queen, the rook and the rank. Take the one, and she fails at the other.",
      no: { "*": "He holds then. His queen has two tasks. Which one do you take from her?", "*@2": "She has left the rank.", "*@3": "She came back, but alone." } } },
  { head: "Or move the rook?", me: "b", setup: MOSCOW + " Nxc3 Nxc3 Rxc3 Rxc3 Rxc3 Qb2", play: "Rc2", draw: ["w:c2b2", "s:e2"],
    say: "The rook attacks your queen, and it is guarded. One check, and it is not.",
    ask: { play: "Qb1+ Qf1 Qxc2", draw: ["o:c2"],
      yes: "Now you are a whole rook up. Every answer lost. A single pawn move, h3, some moves earlier, and none of this would have been there.",
      no: { "Qxc2": "His queen takes yours. Drive her away first, with check.", "Rd1+": "His queen takes the rook, and it is over for you. Which check makes her leave the rook on c2?", "*": "He takes your queen. Which check makes his queen leave the rook on c2 alone?", "*@2": "Nobody guards it now." } } },
];

const test = [
  { head: "Through the queen", me: "b", fen: "2r3k1/1R3ppp/8/N3p3/1q6/4PQ2/5PPP/1r1R2K1 b - - 0 24", draw: ["w:b7b4", "s:b1"],
    say: "[[https://lichess.org/dRcqo343#47|You are Black]]. His rook attacks your queen, and your own rook on b1 is pushing against his on d1. What do you play?",
    ask: { play: "Qe1+ Rxe1 Rxe1#", draw: ["b:e1g1"],
      yes: "The queen stepped in between. His rook had to take her, and yours stood right behind.",
      no: { "Rxd1+": "His queen takes, and she guards. You need his rook on e1, not hers on d1.", "Qxb7": "His knight takes your queen, and he is safe. You had mate.", "*": "Count on the back rank: queen and rook against one rook. Which square?", "*@2": "Your rook was behind her." } } },
  { head: "Is it mate?", me: "w", fen: "6k1/5pp1/7p/8/5B2/8/5PPP/3R2K1 w - - 0 1", draw: ["s:g8", "w:d1d8"],
    say: "He has played the pawn to h6. Your bishop stands on f4. You give check on d8. Is it mate?",
    ask: { pick: ["Yes", "No"], right: 1, after: "Rd8+ Kh7", draw: ["s:h7"],
      yes: "The king goes to h7. Your bishop is on the wrong colour: on d3 it would look at h7, and then it would be mate.",
      no: "The king goes to h7. Your bishop is on the wrong colour: on d3 it would look at h7, and then it would be mate." } },
  { head: "One guard, two ranks", me: "w", fen: "1r3rk1/1R3ppp/p1p5/3nP3/8/P4Q1B/2q2PPP/5RK1 w - - 1 21", draw: ["b:b8b7", "w:f3f7"],
    say: "[[https://lichess.org/EwqO4Kcs/black#40|From a real game]]. He attacks your rook with his own. His rook on f8 guards f7 and the back rank. Which of the two do you hit?",
    ask: { play: "Qxf7+ Rxf7 Rxb8+ Rf8 Be6+ Kh8 Rxf8#", draw: ["w:f8h8"],
      yes: "The guard was pulled to f7 and came back too late. The bishop check sent the king to h8, where he can no longer take on f8.",
      no: { "Rxb8": "He takes back, and the rank is guarded. First pull the other rook away from the rank.", "*": "He takes your rook on b7. His rook on f8 has two tasks. Take one from it.", "*@2": "Now the rank.", "*@3": "He blocks with the rook, and it is pinned there. A check from the side?", "*@4": "Take it." } } },
  { head: "The h-file is a rank too", me: "w", fen: "r2qr1kn/p3bpp1/1pn1p3/2p1P1PQ/2PpPP2/1P4P1/PB3R2/RN4K1 w - - 3 19", draw: ["s:h8", "s:f2"],
    say: "[[https://lichess.org/9t4VgHen/black#36|A French]]. The knight on h8 holds his king together. Your queen alone does not get through. Who can stand behind her?",
    ask: { play: "Rh2 Ng6 Qh7+ Kf8 Qh8+ Nxh8 Rxh8#", draw: ["w:h8f8"],
      yes: "From the side this time. First a quiet move that brings the second piece, then the same count: queen, knight takes, rook takes.",
      no: { "Qh7+": "He goes to f8, and you have nobody to help. First bring the second piece.", "*": "He gets his king out. You want two on the h-file. Which rook can go there?", "*@2": "Now go in.", "*@3": "The knight guards h8. Count.", "*@4": "The rook." } } },
  { head: "Everything at once", me: "b", fen: "2r1r1k1/pb3ppp/2nQ4/1q6/3P4/1NP5/PP3PPP/R1B2RK1 b - - 3 16", draw: ["b:e8e1", "s:f1"],
    say: "[[https://lichess.org/gktg1pSy#31|A Scandinavian, you are Black]]. His bishop never left c1. The e-file is yours, and only one rook guards the rank.",
    ask: { play: "Qxf1+ Kxf1 Ba6+ c4 Bxc4+ Kg1 Re1#", draw: ["b:e1g1"],
      yes: "Take the guard, keep the king busy with the bishop, and then the rook. You found the guard first. That is all you need.",
      no: { "*": "He gets his bishop out, and the chance is over. Which piece guards e1? Take it.", "*@2": "Keep him in the box with a check from the diagonal.", "*@3": "Again.", "*@4": "And the rank." } } },
];

export default {
  id: "backrank",
  chapters: [
    { id: "theory", step: "theory", name: "The theory", me: "w", key: 2, pages: theory },
    { id: "berlin", step: "openings", name: "Ruy Lopez, Berlin", sub: "An open e-file and a bishop on c8", as: "White", me: "w", key: 1, pages: berlin },
    { id: "gambit", step: "openings", name: "Queen's Gambit and Nimzo", sub: "The bishop on c1, the king on f1", as: "Black", me: "b", key: 0, pages: gambit },
    { id: "late", step: "openings", name: "Dragon and Caro-Kann", sub: "A king that did not castle", as: "White", me: "w", key: 0, pages: late },
    { id: "classic", step: "classic", name: "Bernstein against Capablanca", me: "b", key: 1, pages: classic },
    { id: "test", step: "test", name: "Test", me: "w", pages: test },
  ],
};
