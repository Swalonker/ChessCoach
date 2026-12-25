// The course on zugzwang (Learn > Middlegame > Zugzwang).
// node tools/build_tactics.mjs turns it into courses/tactics/zugzwang.json; the fields of a page
// are explained in tools/lessons.mjs. The thread through it: count the moves he has left that cost him nothing. When there are none and it
// is his turn, he has to spoil something himself. A move of yours that changes nothing is then the strongest one on the board.
//
// Where the numbers and names come from:
// - Lichess puzzle database (CC0, database.lichess.org), counted on 2026-12-25 over 6,157,341 puzzles: 64,450 have the theme zugzwang,
//   and not one of the 1,224,915 that carry the name of an opening. 77.0% are pawn endings, 53.3% have eight pieces or fewer on the
//   board, kings and pawns included, and in 66.0% the winner makes at least one pawn move.
// - The books on this site, at the chapter each link opens. The first board and the triangle (examples 1 and 3) and "the right to move may
//   become very irksome": Lasker's Manual (book-lasker-manual:7). Saemisch against Nimzowitsch: My System, game 8 (book-nimzowitsch:36).
// - Saemisch against Nimzowitsch, Copenhagen 1923. Verdicts are Stockfish's, looked at on 2026-12-25.

const LASKER = "4k3/8/3PK3/8/8/8/8/8";
const QUIET = "8/8/2pk4/p5p1/2KP2P1/8/P7/8 w - - 0 35";
const SPARE = "8/7p/2pk4/p5p1/2KP2P1/8/P7/8 w - - 0 35";
const IMMORTAL = "d4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 Nc3 O-O O-O d5 Ne5 c6 cxd5 cxd5 Bf4 a6 Rc1 b5 Qb3 Nc6 Nxc6 Bxc6 h3 Qd7 Kh2 Nh5 Bd2 f5 Qd1 b4 Nb1 Bb5 Rg1 Bd6";

const theory = [
  { head: "Is it good to be on move?", fen: LASKER + " b - - 0 1", draw: ["s:e8", "s:d6"],
    say: "Black's king holds your pawn. Nothing attacks him and nothing hangs. It is Black's turn. Would he rather skip it?",
    ask: { pick: ["Yes, skip", "No, move"], right: 0, after: "Kd8", draw: ["w:d6d7"],
      yes: "He would love to. But in chess you have to move, so his king leaves the best square it had. Now it is your turn.",
      no: "Look at what he has to do: his king leaves the only good square. He would love to skip, but in chess you have to move." } },
  { head: "Now walk in", draw: ["s:d8", "s:d6"],
    say: "He had to step aside. How do you bring the pawn home?",
    ask: { play: "d7 Kc7 Ke7", draw: ["w:d7d8", "w:e7d8"],
      yes: "The pawn stepped up, he had to give way again, and your king guards the last square. You attacked nothing. He had to open the door himself.",
      no: { "*": "It gives him his square back. Which move takes e8 from him?", "d8=Q+@2": "He takes the queen. First guard the square where she arrives.", "*@2": "He takes the pawn. Which king move guards it and the square in front of it?" } } },
  { head: "The same board, your turn", fen: LASKER + " w - - 0 1", draw: ["s:e8", "s:d6"],
    say: "Not a piece has moved. Only now it is your turn. Do you still win?",
    ask: { pick: ["Still a win", "A draw"], right: 1, after: "d7+ Kd8", draw: ["s:e6", "s:d7"],
      yes: "Now you are the one who has to give something up. If your king steps to d6 to hold the pawn, he is stalemated. If not, he takes it.",
      no: "The pawn goes to d7, he goes in front of it. If your king holds it from d6, that is stalemate. If not, he takes it. A draw." } },
  { head: "It has a name", fen: LASKER + " b - - 0 1", draw: ["s:e8"],
    say: "Zugzwang: you have to move, and every move makes it worse. [[book-lasker-manual:7|Lasker]] says that the right to move can become very irksome. Here it costs the game." },
  { head: "Count his spare moves", fen: QUIET, draw: ["s:d6", "s:c4"],
    say: "Both kings want forward, and the one who has to step aside loses ground. You need a move that changes nothing for you. Which one?",
    ask: { play: "a4", draw: ["s:a4", "s:a5"],
      yes: "Now no pawn of his can move without a loss, and his king must go. You go round it and collect the pawns.",
      no: { a3: "Now he plays a4 himself, and it is you who has to step aside. One square made the difference.",
        "Kd3": "You stepped aside yourself, and his king comes to d5. Do you have a move that leaves your king where it is?",
        "*": "Your king is needed where it stands. Which pawn move leaves his pawn on a5 no move?" } } },
  { head: "One pawn more for him", fen: SPARE, draw: ["s:h7"],
    say: "Exactly the same, but Black also has a pawn on h7. If you play a4 now, who is in trouble?",
    ask: { pick: ["Black still", "White"], right: 1, after: "a4 h6", draw: ["s:h6", "s:c4"],
      yes: "He pushes the h-pawn, and your king has to leave. A pawn that can wait is worth more here than a pawn that attacks.",
      no: "He has one spare move: the h-pawn goes to h6, and your king has to leave. One waiting move turns the whole game round." } },
  { head: "Losing a move", fen: "8/1p1k4/1P6/2PK4/8/8/8/8 w - - 0 1", play: "Ke5 Kc6", draw: ["s:c5", "s:d5"],
    say: "A king can also wait. You stood on d5 and would like the same board with him to move. He attacks c5. Which way back?",
    ask: { play: "Kd4", after: "Kd7 Kd5", draw: ["s:d5", "s:d7"],
      yes: "d5, e5, d4, d5: three steps, and he only had two. [[book-lasker-manual:7|Lasker]] calls it the triangle. The board is the same, and now he has to give way.",
      no: { "*": "He takes on c5, and the win is gone. Guard the pawn, from a square that is next to d5." } } },
  { head: "Where it happens", fen: QUIET, play: "a4", draw: ["s:a4", "s:d6"],
    say: "64,450 of these positions on Lichess, and 77 in 100 are pawn endings. The fewer pieces, the fewer moves to wait with. In 66 of 100 the winner needs a pawn move." },
  { head: "Three questions", fen: QUIET, draw: ["s:d6", "s:a2"],
    say: "What can he still move without a loss? If nothing: whose turn is it? And if it is yours: which of your moves changes nothing? Keep one of those for the end." },
];

const spare = [
  { head: "All the pieces off", me: "w", fen: "4k3/1pp2ppp/p1p5/8/4P3/8/PPP2PPP/4K3 w - - 0 1", draw: ["s:c6", "s:c7"],
    say: "The Ruy Lopez, Exchange Variation: you took on c6, and the d-pawns went. Imagine every piece gone. Seven pawns each. Who is better?",
    ask: { pick: ["White", "Equal"], right: 0, draw: ["s:e4", "s:c6"],
      yes: "You have four against three on the right and can make a free pawn. His four on the left have a doubled one, and make none if you stay calm.",
      no: "Count each side: you have four against three on the right. His four on the left have a doubled pawn, and make no free pawn if you stay calm." } },
  { head: "The move that holds three", me: "w", fen: "8/8/p1p2k2/3p3p/3P1KpP/1PP3P1/8/8 w - - 0 41", draw: ["s:f4", "s:f6"],
    say: "[[https://lichess.org/kjed5qxW/black#80|Such an ending in a real game]]. If your king leaves, he gets f5. Make the waiting move, and take the most away from him.",
    ask: { play: "b4", draw: ["s:a6", "s:c6"],
      yes: "One pawn stops two: neither a5 nor c5 works any more. So his king has to go, and yours walks in on e5 or g5.",
      no: { c4: "It opens the board just when he had no moves. You want everything to stay shut.",
        "*": "His king comes to f5. Leave yours where it is: which pawn move also stops a5 and c5?" } } },
  { head: "The other way round", me: "b", fen: "8/8/8/p1p1k1p1/2P3P1/PP3K2/8/8 b - - 1 35", draw: ["s:a3", "s:b3"],
    say: "[[https://lichess.org/g1tEg8ZB#69|You are Black here]]. White has two pawn moves left on the left side, you have one. So do not wait. Which way does your king go?",
    ask: { play: "Kd4 Ke2 Kc3 b4 axb4 axb4 Kxb4", draw: ["b:b4c4", "s:c5"],
      yes: "You did not wait at all: your king went where the pawns are. If you have fewer spare moves than he has, do something before they count.",
      no: { a4: "He takes, and his a-pawn runs. That was your only spare move, and it opened the board.",
        "*": "Then he comes to e4, and you are the one who has to give way. Go to the pawns.",
        "a4@2": "He takes and has a free pawn. Go on with the king.", "*@2": "You were nearly there. Which square attacks b3?",
        "cxb4@3": "Then his c-pawn runs. Take the other way.", "*@3": "Take back first. With which pawn, so that c4 stays blocked?", "*@4": "Take with the king, and all his pawns are weak." } } },
  { head: "In your own games", me: "w", fen: QUIET, draw: ["s:a2", "s:a5"],
    say: "Pay attention in every ending to pawns that still stand at home: they can go one step or two. Do not push them early. They are your waiting moves." },
];

const kings = [
  { head: "Face to face", me: "w", fen: "8/5p2/5kp1/7p/7P/4K1P1/5P2/8 w - - 1 60", draw: ["s:f6", "s:e3"],
    say: "[[https://lichess.org/w7ls5clt/black#118|From a Lichess game]]. Two kings want forward. The one who stands opposite when the other has to move gets through. Where does yours go?",
    ask: { play: "Kf4 Ke6 Kg5", draw: ["s:g6", "s:f6"],
      yes: "One square between the kings, and he was on move: that is called the opposition. He went left, so you went right.",
      no: { "g4": "You trade your own spare moves away. The king first.", "*": "Then he comes to f5 or e5 himself. Stand right opposite him.", "*@2": "He went to one side. So you go to the other." } } },
  { head: "Two pawns of his are stuck", me: "b", fen: "8/8/7p/3pk1pP/1p4P1/1P2P3/P3K3/8 b - - 3 40", draw: ["s:g4", "s:e3"],
    say: "[[https://lichess.org/WZhNZfU6#79|You are Black]]. White's king guards e3, and it is your turn. Can your king find a way round?",
    ask: { play: "Ke4 Kd2 Kf3 Kd3 Kxg4", draw: ["s:g4", "b:g4h5"],
      yes: "Opposite his king, and he had to go. He went left, you went right, and the pawns on g4 and h5 were alone.",
      no: { "d4": "He takes, and has a free pawn himself. Your king can do it without that.", "*": "Backwards is what he wants. Stand opposite his king.",
        "d4@2": "That gives him a free pawn. Your king is nearly there.", "*@2": "He guards e3. So go to the other side, where nobody stands.", "*@3": "First take what stands there." } } },
  { head: "Who goes to f4 last?", me: "b", fen: "8/4k1p1/7p/5P1P/5K2/8/8/8 b - - 4 52", draw: ["s:f5", "s:f4"],
    say: "[[https://lichess.org/Yi809abo#103|Black again]]. You want the pawn on f5. If your king attacks it at the wrong moment, White holds. Which square, now that his king stands on f4?",
    ask: { play: "Kf6 Kg4 Ke5", draw: ["b:e5f5", "s:g4"],
      yes: "He had to leave f4. He went right, so you came by way of e5. Had he gone left, you had g5. The pawn falls either way.",
      no: { "Kf7": "Now he can wait too, and as soon as you come to f6, he is on f4. It is a draw.", "*": "Too far away: he can wait as well. Which square looks at e5 and at g5?",
        "g5@2": "He takes in passing and gets a free pawn.", "*@2": "He guards f5 from the right. Come from the left." } } },
  { head: "In your own games", me: "w", fen: "8/5p2/5kp1/7p/5K1P/6P1/5P2/8 b - - 2 60", draw: ["s:f4", "s:f6"],
    say: "Pay attention when only kings and pawns are left: do not ask where your king wants to go. Ask who has to move when the kings stand opposite each other." },
];

const pieces = [
  { head: "Trade into it", me: "w", fen: "8/6p1/1R2rk2/6pP/8/7K/6P1/8 w - - 4 50", draw: ["s:e6", "s:g2"],
    say: "[[https://lichess.org/gHhl9cBh/black#98|A rook ending]]. Rooks always have a waiting move. So who gains if they go? Look at your g-pawn before you decide.",
    ask: { play: "Rxe6+ Kxe6 Kg4 Kf6 g3", draw: ["s:g3", "s:g5"],
      yes: "Without rooks there is one spare move on the board, and it was yours. His king has to leave the pawn on g5.",
      no: { "*": "With rooks he can wait for ever. What happens if they go?", "h6@2": "That gives away your best pawn. The king first.", "*@2": "He guards g5 and even goes forward. Where does your king attack g5?",
        "*@3": "He holds g5 and it is your turn. You have one move left that changes nothing." } } },
  { head: "Everything guarded", me: "w", fen: "8/8/2N5/3pKp2/3PbPk1/8/8/8 w - - 11 58", draw: ["s:d5", "s:f5"],
    say: "[[https://lichess.org/BDF598Ib/black#114|Knight against bishop]]. His pawns on d5 and f5 are guarded. Your knight can attack both at once. From where?",
    ask: { play: "Ne7 Kf3 Nxf5", draw: ["o:f5"],
      yes: "Bishop and king held both pawns, and that was all they could do. Any move let one go. He would have been happy to skip his turn.",
      no: { "*": "He can wait with his king. Which square attacks d5 and f5 at the same time?", "*@2": "His king has left one of the pawns. Which one?" } } },
  { head: "The knight that may not leave", me: "w", fen: "8/3P1k1p/2n2P2/4p1P1/4P1K1/8/8/8 w - - 3 52", draw: ["s:c6", "s:e5"],
    say: "[[https://lichess.org/PCrQB0jH/black#102|Pawn against knight]]. His knight guards d8 and e5, his king your f-pawn. Everything has a job. Which quiet move asks the question?",
    ask: { play: "Kf5 Nd8 Kxe5", draw: ["o:e5"],
      yes: "He had to let something go, and it was e5. Your king walks on to d6 and helps the pawn. Two jobs are too many when you have to move.",
      no: { "*": "Your king has to come in now, or his does. Which square attacks e5?", "g6+@2": "Not needed, and it breaks up your own pawns.", "*@2": "What did the knight let go of?" } } },
  { head: "In your own games", me: "w", fen: "8/8/2N5/3pKp2/3PbPk1/8/8/8 w - - 11 58", draw: ["s:e4", "s:g4"],
    say: "Pay attention when each of his pieces has one job. Do not look for a threat then. Look for the calm move after which it is his turn." },
];

const mates = [
  { head: "He has one move left", me: "b", fen: "8/8/6pp/8/4k1PK/7P/8/8 b - - 1 41", draw: ["s:h4", "s:g4"],
    say: "[[https://lichess.org/gSgzwXm7#81|Kings and four pawns]]. White's king stands at the edge. Take his last squares away, but leave him one move, or it is stalemate.",
    ask: { play: "Kf4 g5 hxg5#", draw: ["b:g5h4", "s:f4"],
      yes: "Mate by a pawn. His only move was the one that opened the door. Without it, it would have been a draw.",
      no: { "g5+": "Then he goes to g3 or h5, and he is out. Let him move.", "*": "He gets out by way of g3. Which square takes that away from him?", "*@2": "He has just given you a check: can a pawn mate him?" } } },
  { head: "The same, a square higher", me: "b", fen: "8/6pp/4k3/7K/6PP/8/8/8 b - - 0 43", draw: ["s:h5", "s:g7"],
    say: "[[https://lichess.org/Oega4b2A#85|Another game]]. White's king went too far up. Your pawns on g7 and h7 have not moved yet, and that is the good thing about them.",
    ask: { play: "Kf6 g5+ Kf5 g6 hxg6#", draw: ["b:g6h5", "s:f5"],
      yes: "Your king took his squares, and his own pawns had to run into yours. Two pawns at home were enough.",
      no: { "*": "He comes back by way of g5. Which square of your king stops that?", "*@2": "You are in check. Where does your king take g4 and g5?", "h6@3": "That is stalemate. Take instead.", "*@3": "Take the pawn, and look at what your pawn attacks then." } } },
  { head: "In your own games", me: "b", fen: "8/8/6pp/8/4k1PK/7P/8/8 b - - 1 41", draw: ["s:h4", "s:h5"],
    say: "Pay attention when a king stands at the edge between his own pawns. For you it is a chance. If it is your king, leave the edge while you still can." },
];

const classic = [
  { head: "Copenhagen, 1923", me: "b", play: IMMORTAL, draw: ["s:g1", "s:c1"],
    say: "Friedrich Sämisch against [[book-nimzowitsch:36|Aron Nimzowitsch]]. The board is full, and still White has little room: look where his rooks stand. Now he hits out with e4." },
  { head: "The knight may go", me: "b", play: "e4", draw: ["w:d1h5", "s:e4"],
    say: "The pawn opens the line from d1 to h5: if you take, his queen takes your knight. Do you take?",
    ask: { play: "fxe4", draw: ["b:f8f2", "s:h5"],
      yes: "Yes. The knight goes, and the rook looks down the f-file. In return you get two pawns and his second rank.",
      no: { "Nxg3": "You save something, but the big thing was the f-file. Which move opens it?", "*": "You save the knight and he gets the middle. What opens if you take on e4?" } } },
  { head: "Where the rook belongs", me: "b", play: "Qxh5", draw: ["s:h5", "s:f2"],
    say: "He took the knight. What do you get for it?",
    ask: { play: "Rxf2", draw: ["b:f2d2", "b:f2g2"],
      yes: "The rook stands on his second rank, right between his pieces. He is a knight ahead for two pawns, but his pieces stand in each other's way.",
      also: { Rf5: "It works too: you hit the queen first and take on f2 next. Nimzowitsch took at once." },
      no: { "*": "You gave a knight. Take what the open line offers." } } },
  { head: "The room gets smaller", me: "b", play: "Qg5 Raf8 Kh1 R8f5 Qe3 Bd3", draw: ["b:d3b1", "s:e3"],
    say: "The second rook came, the bishop went to d3. Your next idea is a rook on f3, and his queen has no way out. Whose pieces can still move freely?",
    ask: { pick: ["Mine", "His"], right: 0, draw: ["b:f5f3", "s:e3"],
      yes: "Yours. His queen is surrounded, his knight is stuck on b1, and his rooks stand behind their own pieces.",
      no: "Look at his side: the queen is surrounded, the knight is stuck on b1, the rooks stand behind their own pieces." } },
  { head: "One quiet pawn", me: "b", play: "Rce1", draw: ["w:e3h6", "s:g8"],
    say: "He guards his queen. It is your turn, and nobody has to be attacked. Which small move takes away his last good squares, and lets him move?",
    ask: { play: "h6", soft: true, draw: ["s:h6", "b:f5f3"],
      yes: "Sämisch resigned. He is a knight ahead for two pawns, but every move loses something. If his king steps to h2, the rook on f3 catches the queen.",
      no: { R5f3: "Too early: his bishop takes, and his king has air on g2. Let him spoil it himself.", "*": "It is good as well. Nimzowitsch wanted to let White move, with nothing for his queen on g5 or h6." } } },
  { head: "The immortal zugzwang", me: "b", draw: ["s:e3", "s:h1"],
    say: "That is what this game has been called ever since. With a full board it hardly ever happens: here a whole army ran out of moves." },
];

const test = [
  { head: "Which pawn takes?", me: "w", fen: "8/8/6p1/1p1k1p1p/1pp2P2/P1P1K1PP/8/8 w - - 0 45", draw: ["s:d5", "s:c3"],
    say: "[[https://lichess.org/XCVnQ9uP/black#88|From a Lichess game]]. He took on b4. Two pawns can take back. After one of them his king has to give way, after the other it does not. Which one?",
    ask: { play: "axb4 Kd6 Kd4", draw: ["s:d4", "s:c3"],
      yes: "The pawn on c3 keeps his king out of d4, so it had to go back, and yours came in. And you still have a spare move with the h-pawn.",
      no: { cxb4: "Then d4 is free for his king too, and he does not have to go back.", "*": "He takes one more. Take back first.", "*@2": "His king went back. Take the square it left to you." } } },
  { head: "No name for this one", me: "w", fen: "8/8/8/5k2/3np3/4P1K1/5P2/8 w - - 0 70", draw: ["s:d4", "s:f5"],
    say: "[[https://lichess.org/T3mzUdoV/black#138|He gave a knight]] because he hopes to get to your king's pawns. Take it, and then ask yourself what he can still move.",
    ask: { play: "exd4 Kg5 d5 Kf5 d6", draw: ["w:d6d7", "s:e4"],
      yes: "His king wanted to hold e4 and stop the d-pawn. One king, two jobs, and it was his turn.",
      no: { "*": "The knight jumps away and he is ahead. Take it.", "*@2": "Your d-pawn is what he cannot stop. Do you see why his king may not leave?", "*@3": "The pawn hangs. Where does it go?" } } },
  { head: "Count the rooks away", me: "w", fen: "8/8/6p1/6k1/R4r1p/5P1K/6P1/8 w - - 6 53", draw: ["s:f4", "s:h4"],
    say: "[[https://lichess.org/hnC0b1oU/black#104|His rook stands opposite yours]]. If you trade, his king comes to f4. Is that good for him?",
    ask: { play: "Rxf4 Kxf4 Kxh4", draw: ["o:h4", "s:g2"],
      yes: "Two pawns against one, and your g-pawn is still at home: it can go one step or two, whichever you need.",
      no: { "*": "With rooks on he holds it. Count what is left after the trade: who takes the next pawn?", "*@2": "Which pawn hangs now?" } } },
  { head: "Mate, but let him move", me: "w", fen: "8/8/7p/4K1pk/8/6PP/8/8 w - - 4 63", draw: ["s:h5", "s:g5"],
    say: "[[https://lichess.org/LlYqeRHO/black#124|His king went to h5]]. Your turn, and there is mate in two.",
    ask: { play: "Kf5 g4 hxg4#", draw: ["w:g4h5", "s:f5"],
      yes: "You took his squares and left him one pawn move. That was the one that lost.",
      no: { "g4+": "He steps back, and nothing comes of it. Do not give a check. Take his squares.", "*": "He gets back by way of g6. Which square of your king stops that?", "*@2": "Take, and it is mate." } } },
  { head: "Will this one work?", me: "w", fen: SPARE, draw: ["s:a5", "s:c4"],
    say: "You know this board. You want to play a4 and let him move. Before you do it: has he got a spare move?",
    ask: { tap: "h7", draw: ["s:h7"],
      yes: "The h-pawn. It can wait for him, once or twice. So a4 does not put him in zugzwang here, it puts you in it.",
      no: "Look for a pawn that can move and that costs him nothing. It stands far from the kings." } },
];

export default {
  id: "zugzwang",
  chapters: [
    { id: "theory", step: "theory", name: "The theory", me: "w", key: 4, pages: theory },
    { id: "spare", step: "openings", name: "Spare moves", sub: "From the Ruy Lopez Exchange on", as: "White", me: "w", key: 1, pages: spare },
    { id: "kings", step: "openings", name: "King against king", sub: "Who has to step aside?", as: "Black", me: "b", key: 1, pages: kings },
    { id: "pieces", step: "openings", name: "Rook, knight and bishop", sub: "One piece, one job", as: "White", me: "w", key: 1, pages: pieces },
    { id: "mates", step: "openings", name: "Mate at the edge", sub: "Leave him one move", as: "Black", me: "b", key: 0, pages: mates },
    { id: "classic", step: "classic", name: "Sämisch against Nimzowitsch", me: "b", key: 4, pages: classic },
    { id: "test", step: "test", name: "Test", me: "w", pages: test },
  ],
};
