// What the chess books teach, as a knowledge base the coach reads from.
//
// Every entry is one principle from a book, rewritten in our own words, with
// the book and section it comes from and the kind of position it is about
// (`when`: tags that must all hold). situation() reads those tags from a
// position; pick() returns the principles that fit it.
//
// The engine has the last word. A principle that can be tested on a move
// (`fit`) is dropped when Stockfish's best move goes against it, and counts as
// "backed" when a move Stockfish rates among its best follows it. The pages
// that speak without the AI only show backed principles.
//
// Books so far: Capablanca, Chess Fundamentals (1921, public domain, text from
// Project Gutenberg ebook 33870). To add a book: add it to BOOKS and add its
// principles to PRINCIPLES; then run `node tools/build_principles.mjs`, which
// copies the texts into the coach function.
//
// No imports: the build tool and the tests load this file in Node.

export const BOOKS = {
  coach: { author: "e4c5", name: "The coach", face: "art/coach-s.webp", title: "The Endgame Handbook", year: 2026, source: "Written for e4c5.org" },
  capablanca: { author: "Capablanca", name: "José Capablanca", face: "art/champ-jose-capablanca-s.webp", title: "Chess Fundamentals", year: 1921, source: "Project Gutenberg ebook 33870 (public domain)" },
  nimzowitsch: { author: "Nimzowitsch", name: "Aron Nimzowitsch", face: "art/teacher-aron-nimzowitsch-s.webp", title: "My System", year: 1925, source: "Mein System (Berlin 1925), public domain: the author died in 1935" },
  lasker: { author: "Lasker", name: "Emanuel Lasker", face: "art/champ-emanuel-lasker-s.webp", title: "Common Sense in Chess", year: 1896, source: "Common Sense in Chess (London 1896), public domain: the author died in 1941" },
  staunton: { author: "Staunton", name: "Howard Staunton", face: "art/teacher-howard-staunton-s.webp", title: "The Blue Book of Chess", year: 1910, source: "The Blue Book of Chess (Philadelphia 1910, Project Gutenberg ebook 16377), public domain: Staunton died in 1874" },
  philidor: { author: "Philidor", name: "François-André Philidor", face: "art/teacher-philidor-s.webp", title: "Analysis of Chess", year: 1749, source: "Analysis of Chess in Studies of Chess (London 1803, Project Gutenberg ebook 78804), public domain: the author died in 1795" },
  klinghorwitz: { author: "Kling & Horwitz", name: "Kling and Horwitz", face: "art/teacher-kling-horwitz-s.webp", title: "Chess Studies", year: 1851, source: "Chess Studies; or, Endings of Games (London 1851), public domain: Josef Kling died in 1876, Bernhard Horwitz in 1885" },
  steinitz: { author: "Steinitz", name: "Wilhelm Steinitz", face: "art/champ-wilhelm-steinitz-s.webp", title: "The Modern Chess Instructor", year: 1889, source: "The Modern Chess Instructor, Part I (New York 1889), public domain: the author died in 1900" },
  mason: { author: "Mason", name: "James Mason", face: "art/teacher-james-mason-s.webp", title: "The Art of Chess", year: 1895, source: "The Art of Chess (London 1895), public domain: the author died in 1905" },
  morphy: { author: "Morphy", name: "Paul Morphy", face: "art/teacher-paul-morphy-s.webp", title: "Morphy's Games of Chess", year: 1860, source: "Morphy's Games of Chess, notes by J. Löwenthal (London 1860), public domain: Morphy died in 1884, Löwenthal in 1876" },
  e4c5: { author: "e4c5.org", name: "e4c5.org", face: "art/coach-s.webp", title: "What Do I Do Now?", year: 2026, source: "written for e4c5.org; the games are facts from the public record" },
};

// id      never reused; the browser sends ids to the coach function
// at      where in the book
// when    situation tags, all must hold (see situation())
// w       how specific it is: the most specific principles are picked first
// fit     name of a move test in FITS (optional)
export const PRINCIPLES = [
  // ------------------------------------------------------------ the opening
  { id: "cap-develop", book: "capablanca", at: "Part I, §6 General strategy of the opening", when: ["opening", "undeveloped"], w: 3, fit: "develop",
    text: "In the opening the main thing is to get your pieces out fast: a piece still on its first square is not in the game yet." },
  { id: "cap-knights-first", book: "capablanca", at: "Part I, §6 General strategy of the opening", when: ["opening", "knights-home"], w: 4, fit: "knightsFirst",
    text: "Bring out at least one knight before the bishops: the knight's best square is clear from the start, and the bishop can then choose its square with more information." },
  { id: "cap-once", book: "capablanca", at: "Part I, §6 General strategy of the opening", when: ["opening", "undeveloped", "moved-some"], w: 3, fit: "oncePerPiece",
    text: "Until your development is finished, do not move the same piece twice unless it wins material or frees your game: every repeat move leaves another piece waiting at home." },
  { id: "cap-pieces-not-pawns", book: "capablanca", at: "Part I, §7 Control of the centre", when: ["opening", "undeveloped"], w: 2, fit: "piecesNotPawns",
    text: "In the opening move pieces rather than pawns. Rook-pawn moves like h3 and a3 are the usual offenders: they cost a move and bring nothing into play." },
  { id: "cap-centre", book: "capablanca", at: "Part I, §7 Control of the centre", when: ["opening"], w: 2, fit: "centre",
    text: "Fight for the four centre squares: whoever controls them has room for their pieces and usually the initiative, and no attack succeeds without at least two of them." },
  { id: "cap-castle-rook", book: "capablanca", at: "Part I, §6 General strategy of the opening", when: ["opening", "can-castle", "nearly-developed"], w: 3, fit: "castle",
    text: "Castling is also a developing move: besides sheltering the king it brings a rook towards the centre, where the files will open." },
  { id: "cap-bishop-for-knight", book: "capablanca", at: "Part I, §7 Control of the centre (example 19)", when: ["opening", "has-bishop"], w: 1, fit: "keepBishop",
    text: "Giving a bishop for a knight in the opening is generally a bad trade unless you get something for it, such as damaged pawns or a lead in development." },
  { id: "cap-initiative", book: "capablanca", at: "Part I, §20 The initiative", when: ["opening", "developed"], w: 1,
    text: "The initiative is an advantage in itself: keep making the opponent answer your moves, and only give it up in return for material or a lasting positional gain." },

  // ------------------------------------------------------------ the middlegame
  { id: "cap-attack-all", book: "capablanca", at: "Part I, §21 Direct attacks en masse", when: ["middlegame", "attack"], w: 4,
    text: "An attack on the king must be made with every piece you have: it is often the last piece to arrive that breaks the defence, and an attack that stalls halfway usually loses." },
  { id: "cap-threat", book: "capablanca", at: "Part I, §22 The force of the threatened attack", when: ["middlegame"], w: 1,
    text: "A threat is often stronger kept than carried out: while it hangs there, the opponent's pieces stay tied to it. Cash it in only when it wins something at once." },
  { id: "cap-switch-wings", book: "capablanca", at: "Part I, §22 The force of the threatened attack; §26 The sudden attack from a different side", when: ["middlegame", "has-rook", "both-wings"], w: 1,
    text: "Press on one wing to draw the defenders there, then switch quickly to the other: the side with the more mobile pieces gets there first." },
  { id: "cap-weakness", book: "capablanca", at: "Part I, §22 The force of the threatened attack; §26 (example 57)", when: ["their-weak-pawn", "not-opening"], w: 3,
    text: "A weak pawn is something to tie the opponent down with: attack it so their big pieces have to guard it, and while they stand passive, improve your position elsewhere or create a second weakness." },
  { id: "cap-material-storm", book: "capablanca", at: "Part I, §23 Relinquishing the initiative", when: ["middlegame", "ahead"], w: 3,
    text: "When you have won material and the opponent attacks in return, first weather the storm, then use all your forces. Be ready to give some material back if that breaks the attack." },
  { id: "cap-cut-off", book: "capablanca", at: "Part I, §24 Cutting off pieces from the scene of action", when: ["their-shut-piece", "not-opening"], w: 4,
    text: "A piece shut out of play is as good as missing: play where it cannot help, and there you are in effect a piece up." },
  { id: "cap-g-pawn", book: "capablanca", at: "Part I, §4 Some winning positions in the middle-game (examples 11 and 12)", when: ["castled-short", "g-pawn-home", "not-endgame"], w: 1, fit: "gPawn",
    text: "After castling kingside, pushing the g-pawn one square leaves holes next to your king that enemy pieces can settle on. Keep that pawn at home unless a bishop fills the gap." },
  { id: "cap-outpost", book: "capablanca", at: "Part I, §31 Some salient points about pawns; §33 The influence of a \"hole\"", when: ["outpost", "not-opening"], w: 4, fit: "outpost",
    text: "A square in the opponent's camp that none of their pawns can ever attack is a hole. A knight planted there cannot be driven away and dominates the position." },
  { id: "cap-their-outpost", book: "capablanca", at: "Part I, §33 The influence of a \"hole\"", when: ["their-outpost-knight", "not-opening"], w: 4,
    text: "An enemy knight sitting on a hole in your camp only gets stronger with time: exchange it while you can. When you are cramped, fewer pieces on the board make the defence easier." },
  { id: "cap-backward", book: "capablanca", at: "Part I, §31 Some salient points about pawns; §32 Some possible developments from a Ruy Lopez", when: ["their-backward", "not-opening"], w: 4,
    text: "A backward pawn on an open file is a lasting target: control the square in front of it so it cannot advance, then bring your heavy pieces to the file." },
  { id: "cap-duo", book: "capablanca", at: "Part I, §31 Some salient points about pawns", when: ["centre-duo", "not-endgame"], w: 2,
    text: "Two pawns side by side are at their strongest: together they guard every square in front of them. Pushing one of a centre pair to the fifth rank fixes the character of the game, so do it only for a clear reason." },
  { id: "cap-passed-trade", book: "capablanca", at: "Part I, §31 Some salient points about pawns", when: ["my-passed", "pieces-on", "not-opening"], w: 3,
    text: "A passed pawn gains strength as pieces leave the board: with fewer defenders left to block it, it ties down more of the opponent's army. With one, exchanges tend to favour you." },
  { id: "cap-chain-defend", book: "capablanca", at: "Part I, §31 Some salient points about pawns (example 64)", when: ["chain-defend", "not-endgame"], w: 4, fit: "chainBreak",
    text: "Against an advanced pawn centre, strike at its base with the c-pawn and aim your pieces at the pawn left behind: pressure on the centre is the best answer to an attack on your king." },
  { id: "cap-chain-attack", book: "capablanca", at: "Part I, §31 Some salient points about pawns (example 64)", when: ["chain-attack", "not-endgame"], w: 3,
    text: "Your advanced centre pawns give you space on the kingside: the f-pawn's advance opens lines there. It only works while the centre holds, so keep the pawn behind the head of the chain well defended." },
  { id: "cap-pawn-wins", book: "capablanca", at: "Part I, §19 Winning by indirect attack", when: ["pawn-up", "not-opening"], w: 2,
    text: "Between players of equal strength an extra pawn is often enough to win. You do not need a mating attack: keep your pieces working together and make the pawn count." },
  { id: "cap-bishop-pair", book: "capablanca", at: "Part I, §5 Relative value of the pieces", when: ["bishop-pair", "not-opening"], w: 3,
    text: "Two bishops are almost always stronger than two knights or bishop and knight: together they cover squares of both colours from a distance. Keep the pair and give them open lines." },
  { id: "cap-open-file", book: "capablanca", at: "Part I, §26 The sudden attack from a different side (example 57); §31", when: ["open-file-free", "not-opening"], w: 2, fit: "openFile",
    text: "Holding the open file is an advantage: from it a rook can step forward and swing to either wing, while the enemy rooks stay tied to defence." },
  { id: "cap-plan", book: "capablanca", at: "Part I, §29 A difficult ending: two rooks and pawns", when: ["middlegame", "developed"], w: 1,
    text: "Play with a plan you can actually carry out with the pieces you have. The side that only answers the needs of the moment is usually the side that loses." },
  { id: "cap-pawn-needs-pieces", book: "capablanca", at: "Part I, §25 A player's motives criticised in a specimen game", when: ["middlegame", "attack"], w: 2,
    text: "A pawn advance in an attack is only strong when your pieces can follow it up. An advance on its own blocks your own lines and gives the defender time." },
  { id: "cap-stay-alert", book: "capablanca", at: "Part I, §27 The danger of a safe position", when: ["ahead", "not-opening"], w: 2,
    text: "A winning position still has to be won. Most games are thrown away just when everything looks safe, so check what the opponent threatens before every move." },

  // ------------------------------------------------------------ the endgame
  { id: "cap-king-active", book: "capablanca", at: "Part I, §5 Relative value of the pieces; §14", when: ["endgame", "king-back", "not-mating"], w: 3, fit: "kingCentre",
    text: "In the endgame the king turns from a piece to hide into a piece that fights: bring it to the centre, or towards the pawns that can be attacked or pushed." },
  { id: "cap-king-before-pawn", book: "capablanca", at: "Part I, §2 Pawn promotion", when: ["kp-k"], w: 6, fit: "kingFirst",
    text: "With king and pawn against king, the king goes first: get it in front of the pawn with a square between them, and advance the pawn only when it needs protection. A pawn that runs ahead of its king gets blocked." },
  { id: "cap-block-pawn", book: "capablanca", at: "Part I, §2 Pawn promotion (example 5)", when: ["k-kp"], w: 6,
    text: "Defending against king and pawn, keep your king directly in front of the pawn; when you cannot, stand in front of the enemy king. Stepping aside lets their king take the lead and the pawn queens." },
  { id: "cap-opposition", book: "capablanca", at: "Part I, §13 The opposition", when: ["pawn-ending"], w: 4, fit: "opposition",
    text: "In king and pawn endings the opposition decides: when the kings face each other with one square between, the side that has to move must give way. Arrange for it to be the opponent." },
  { id: "cap-count", book: "capablanca", at: "Part I, §12 How to find out which pawn will be first to queen", when: ["pawn-ending", "has-passed"], w: 4,
    text: "In a pawn race, count instead of guessing: how many moves does each pawn need, can a king catch it, and does the first new queen control the other pawn's queening square?" },
  { id: "cap-free-pawn", book: "capablanca", at: "Part I, §3 Pawn endings (example 9); §9 A cardinal principle", when: ["endgame", "majority"], w: 4, fit: "freePawn",
    text: "In a pawn majority, advance the pawn that has no enemy pawn in front of it first. Lead with another one and a single enemy pawn can hold two of yours." },
  { id: "cap-strong-side", book: "capablanca", at: "Part I, §3 Pawn endings (example 10)", when: ["endgame", "majority", "both-wings"], w: 3,
    text: "With pawns on both wings, act at once on the side where you have more: your majority makes a passed pawn that pulls the enemy king away, and your king wins the pawns on the other side." },
  { id: "cap-bishop-colour", book: "capablanca", at: "Part I, §14 The relative value of knight and bishop (example 33)", when: ["one-bishop", "late"], w: 3, fit: "bishopColour",
    text: "Keep your pawns on squares of the other colour than your bishop. Pawns on its own colour stand in its way, and the squares of the other colour are left to the enemy pieces." },
  { id: "cap-bishop-beats-knight", book: "capablanca", at: "Part I, §14 The relative value of knight and bishop (examples 35 to 38)", when: ["bishop-vs-knight", "both-wings", "late"], w: 5,
    text: "With pawns on both wings a bishop is better than a knight: it works on both sides at once from the middle of the board, while the knight needs several moves to cross. Keep play going on both wings, and a passed pawn makes the difference bigger." },
  { id: "cap-knight-needs-block", book: "capablanca", at: "Part I, §14 The relative value of knight and bishop (examples 33 to 35)", when: ["knight-vs-bishop", "late"], w: 4,
    text: "A knight only outplays a bishop when the position is blocked and the pawns are all on one wing. With knight against bishop, keep the position closed and avoid a fight on two fronts." },
  { id: "cap-wrong-bishop", book: "capablanca", at: "Part I, §14 The relative value of knight and bishop (example 30)", when: ["wrong-bishop"], w: 7,
    text: "Bishop and rook pawn cannot win when the queening square is not the bishop's colour and the defending king reaches that corner: the bishop can never drive it out. Everything depends on who gets to the corner first." },
  { id: "cap-two-knights", book: "capablanca", at: "Part I, §14 The relative value of knight and bishop (example 29)", when: ["two-knights"], w: 7,
    text: "Two knights alone cannot force mate: they can only stalemate the king. Keep a pawn on the board if you want to win." },
  { id: "cap-basic-mate", book: "capablanca", at: "Part I, §1 Some simple mates", when: ["lone-king"], w: 6,
    text: "To mate a lone king, drive it to the edge of the board, and use your own king: bring it close and keep it facing theirs, so the king takes away the squares the other piece cannot. Watch for stalemate at the end." },
  { id: "cap-bishop-knight-mate", book: "capablanca", at: "Part I, §15 How to mate with a knight and a bishop", when: ["mate-bn"], w: 8,
    text: "Bishop and knight can only mate in a corner of the bishop's colour. First drive the king to the edge, then walk it along to the right corner: your king follows closely while the knight guards the squares the bishop cannot." },
  { id: "cap-queen-vs-rook", book: "capablanca", at: "Part I, §16 Queen against rook", when: ["q-vs-r"], w: 8,
    text: "Queen against rook is won by forcing the rook away from its king: once they are apart, a queen check picks the rook up. Long checks along the diagonals do most of the work, and beware of stalemate tricks." },
  { id: "cap-rook-free", book: "capablanca", at: "Part I, §29 A difficult ending: two rooks and pawns", when: ["rook-ending"], w: 4,
    text: "In rook endings the active rook wins: keep your own rook free to move and tie the enemy rook to the defence of a pawn. A rook that only defends is half a rook." },
  { id: "cap-rook-counter", book: "capablanca", at: "Part I, §29 A difficult ending: two rooks and pawns (example 60)", when: ["rook-ending", "behind"], w: 5,
    text: "A worse rook ending is not held by waiting. Take the initiative: threaten something with your rook, so the opponent has to defend too." },
  { id: "cap-rook-cut", book: "capablanca", at: "Part I, §28 Endings with one rook and pawns (example 59)", when: ["rp-r"], w: 6,
    text: "Rook and pawn against rook is generally won when your rook cuts the enemy king off two files from the pawn and the pawn can reach the fourth rank before the enemy rook starts checking from the front." },
  { id: "cap-fix-pawns", book: "capablanca", at: "Part I, §29 A difficult ending: two rooks and pawns (example 61)", when: ["endgame", "their-doubled"], w: 3,
    text: "Doubled pawns cannot make a passed pawn by themselves once they are stopped. Fix them where they stand first, then create your own passed pawn on the other side." },
];

// ------------------------------------------------------------ reading a position
const FILES = "abcdefgh";
const fileOf = (sq) => FILES.indexOf(sq[0]);
const rankOf = (sq) => Number(sq[1]);
const sq = (f, r) => (f >= 0 && f < 8 && r >= 1 && r <= 8 ? FILES[f] + r : "");
const dark = (s) => (fileOf(s) + rankOf(s)) % 2 === 1;
const colourOf = (p) => (p === p.toUpperCase() ? "w" : "b");
const typeOf = (p) => p.toLowerCase();
const other = (c) => (c === "w" ? "b" : "w");
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function read(fen) {
  const parts = String(fen).split(" ");
  const at = new Map();
  parts[0].split("/").forEach((row, r) => {
    let f = 0;
    for (const c of row) {
      if (/\d/.test(c)) f += Number(c);
      else { at.set(FILES[f] + (8 - r), c); f += 1; }
    }
  });
  return { at, turn: parts[1] === "b" ? "b" : "w", rights: parts[2] || "-", fullmove: Number(parts[5]) || 1 };
}

/** The squares of one side's pieces of one type. */
const where = (pos, c, t) => [...pos.at.entries()].filter(([, p]) => colourOf(p) === c && typeOf(p) === t).map(([s]) => s);

/** Can a pawn of colour c ever attack square s (now, or after advancing)? */
function pawnCanHit(pos, c, s) {
  const f = fileOf(s), r = rankOf(s);
  return where(pos, c, "p").some((p) => Math.abs(fileOf(p) - f) === 1 && (c === "w" ? rankOf(p) < r : rankOf(p) > r));
}
/** Is square s defended by a pawn of colour c right now? */
function pawnGuards(pos, c, s) {
  const r = rankOf(s) + (c === "w" ? -1 : 1);
  return [fileOf(s) - 1, fileOf(s) + 1].some((f) => pos.at.get(sq(f, r)) === (c === "w" ? "P" : "p"));
}

/**
 * The kind of position this is for the side `me`: a set of tags, and the
 * details the move tests need. Everything is read from the FEN alone.
 */
export function situation(fen, me) {
  const pos = read(fen);
  const them = other(me);
  const tags = new Set();
  const rel = (r, c = me) => (c === "w" ? r : 9 - r);          // a rank seen from that side
  const P = { w: where(pos, "w", "p"), b: where(pos, "b", "p") };
  const count = (c, t) => where(pos, c, t).length;
  const pieces = (c) => ["q", "r", "b", "n"].map((t) => t.toUpperCase().repeat(count(c, t))).join("");
  const mine = pieces(me), theirs = pieces(them);
  const points = (c) => ["p", "n", "b", "r", "q"].reduce((n, t) => n + VALUE[t] * count(c, t), 0);
  const kingAt = (c) => where(pos, c, "k")[0] || "";
  const info = { holes: [], openFiles: [], bishop: "", majority: [] };

  // The stage of the game.
  const homeMinors = (c) => {
    const rank = c === "w" ? 1 : 8;
    return [["b", "n"], ["g", "n"], ["c", "b"], ["f", "b"]].filter(([f, t]) => {
      const p = pos.at.get(f + rank);
      return p && typeOf(p) === t && colourOf(p) === c;
    }).map(([f, t]) => ({ sq: f + rank, t }));
  };
  const home = { w: homeMinors("w"), b: homeMinors("b") };
  const big = mine.length + theirs.length, queens = count("w", "q") + count("b", "q");
  const endgame = big <= 6 || (!queens && big <= 8);
  const opening = !endgame && pos.fullmove <= 12 && home.w.length + home.b.length >= 3;
  tags.add(endgame ? "endgame" : opening ? "opening" : "middlegame");
  if (!opening) tags.add("not-opening");
  if (!endgame) tags.add("not-endgame");
  if (endgame || (!queens && big <= 10) || big <= 8) tags.add("late");

  // Development.
  if (home[me].length >= 2) tags.add("undeveloped");
  if (home[me].length <= 1) tags.add("nearly-developed");
  if (!home[me].length) tags.add("developed");
  if (home[me].length < 4) tags.add("moved-some");
  if (home[me].filter((x) => x.t === "n").length === 2 && home[me].some((x) => x.t === "b")) tags.add("knights-home");
  if (new RegExp(me === "w" ? "[KQ]" : "[kq]").test(pos.rights)) tags.add("can-castle");
  const king = kingAt(me), theirKing = kingAt(them);
  if (king && rel(rankOf(king)) === 1 && "gh".includes(king[0])) {
    tags.add("castled-short");
    if (pos.at.get(sq(6, me === "w" ? 2 : 7)) === (me === "w" ? "P" : "p")) tags.add("g-pawn-home");
  }

  // Material.
  const lead = points(me) - points(them);
  if (lead >= 3) tags.add("ahead");
  else if (lead >= 1) tags.add("pawn-up");
  else if (lead <= -1) tags.add("behind");
  if (count(me, "b")) tags.add("has-bishop");
  if (count(me, "r")) tags.add("has-rook");
  if (mine.length && theirs.length) tags.add("pieces-on");
  if (count(me, "b") >= 2 && count(them, "b") < 2) tags.add("bishop-pair");
  const minors = (c) => `${"B".repeat(count(c, "b"))}${"N".repeat(count(c, "n"))}`;
  if (minors(me) === "B" && minors(them) === "N") tags.add("bishop-vs-knight");
  if (minors(me) === "N" && minors(them) === "B") tags.add("knight-vs-bishop");
  if (count(me, "b") === 1) { tags.add("one-bishop"); info.bishop = where(pos, me, "b")[0]; }

  // Pawns.
  const onFile = (c, f) => P[c].filter((s) => fileOf(s) === f);
  const ahead = (c, s, t) => (c === "w" ? rankOf(t) > rankOf(s) : rankOf(t) < rankOf(s));
  const passed = (c) => P[c].filter((s) => [-1, 0, 1].every((d) => onFile(other(c), fileOf(s) + d).every((e) => !ahead(c, s, e))));
  const isolated = (c) => P[c].filter((s) => [-1, 1].every((d) => !onFile(c, fileOf(s) + d).length));
  const doubled = (c) => [0, 1, 2, 3, 4, 5, 6, 7].filter((f) => onFile(c, f).length > 1);
  // Backward: no pawn of its own beside or behind it on the next files, the
  // square in front is covered by an enemy pawn, and the file is half-open.
  const backward = (c) => P[c].filter((s) => {
    const f = fileOf(s), front = sq(f, rankOf(s) + (c === "w" ? 1 : -1));
    const helpers = [-1, 1].some((d) => onFile(c, f + d).some((t) => t[1] === s[1] || ahead(c, t, s)));
    return !helpers && front && pawnGuards(pos, other(c), front) && !onFile(other(c), f).length && [-1, 1].some((d) => onFile(c, f + d).length);
  });
  const myPassed = passed(me), theirPassed = passed(them);
  if (myPassed.length) tags.add("my-passed");
  if (theirPassed.length) tags.add("their-passed");
  if (myPassed.length || theirPassed.length) tags.add("has-passed");
  if (backward(them).length) tags.add("their-backward");
  if (doubled(them).length) tags.add("their-doubled");
  if (backward(them).length || isolated(them).length) tags.add("their-weak-pawn");
  const all = [...P.w, ...P.b];
  if (all.some((s) => fileOf(s) <= 2) && all.some((s) => fileOf(s) >= 5)) tags.add("both-wings");
  const centre = me === "w" ? ["d4", "e4"] : ["d5", "e5"];
  if (centre.every((s) => pos.at.get(s) === (me === "w" ? "P" : "p"))) tags.add("centre-duo");
  // The French centre: e5 and d4 against e6 and d5 (and the same for Black).
  const has = (s, p) => pos.at.get(s) === p;
  const whiteChain = has("e5", "P") && has("d4", "P") && has("e6", "p") && has("d5", "p");
  const blackChain = has("e4", "p") && has("d5", "p") && has("e3", "P") && has("d4", "P");
  if ((whiteChain && me === "w") || (blackChain && me === "b")) tags.add("chain-attack");
  if ((whiteChain && me === "b") || (blackChain && me === "w")) tags.add("chain-defend");
  // A wing where I have more pawns, with a pawn that has no enemy pawn in front of it.
  for (const wing of [[0, 1, 2, 3], [4, 5, 6, 7]]) {
    const a = P[me].filter((s) => wing.includes(fileOf(s))), b = P[them].filter((s) => wing.includes(fileOf(s)));
    if (a.length > b.length && b.length) info.majority.push(...a.map((s) => fileOf(s)));
  }
  if (info.majority.length) tags.add("majority");

  // Open files, and a rook of mine that is not on one yet.
  info.openFiles = [0, 1, 2, 3, 4, 5, 6, 7].filter((f) => !onFile("w", f).length && !onFile("b", f).length);
  const rooks = where(pos, me, "r");
  if (info.openFiles.length && rooks.length && !rooks.some((s) => info.openFiles.includes(fileOf(s)))) tags.add("open-file-free");

  // Holes: squares on my fifth or sixth rank, files c to f, that no enemy pawn
  // can ever attack and that a pawn of mine guards.
  const hole = (c, s) => !pawnCanHit(pos, other(c), s) && pawnGuards(pos, c, s);
  for (const r of [5, 6]) for (const f of [2, 3, 4, 5]) {
    const s = sq(f, rel(r));
    const p = pos.at.get(s);
    if (hole(me, s) && !(p && colourOf(p) === me && typeOf(p) !== "n")) info.holes.push(s);
  }
  const knights = where(pos, me, "n");
  const free = info.holes.filter((s) => !knights.includes(s));
  if (knights.length && free.length && !knights.some((s) => info.holes.includes(s))) tags.add("outpost");
  info.holes = free;
  if (where(pos, them, "n").some((s) => [5, 6].includes(rel(rankOf(s), them)) && [2, 3, 4, 5].includes(fileOf(s)) && hole(them, s))) tags.add("their-outpost-knight");

  // An enemy bishop walled in by its own pawns.
  const boxed = where(pos, them, "b").some((s) => {
    if (rel(rankOf(s), them) === 1) return false;
    const next = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([df, dr]) => sq(fileOf(s) + df, rankOf(s) + dr)).filter(Boolean);
    return next.length >= 2 && next.every((t) => pos.at.get(t) === (them === "w" ? "P" : "p"));
  });
  if (boxed) tags.add("their-shut-piece");

  // An attack: the queen and at least two more pieces near the enemy king.
  if (theirKing && count(me, "q")) {
    const near = [...pos.at.entries()].filter(([s, p]) => colourOf(p) === me && "qrbn".includes(typeOf(p))
      && Math.max(Math.abs(fileOf(s) - fileOf(theirKing)), Math.abs(rankOf(s) - rankOf(theirKing))) <= 3);
    if (near.length >= 3 && near.some(([, p]) => typeOf(p) === "q")) tags.add("attack");
  }

  // Kinds of ending.
  const bare = (c) => !pieces(c).length && !P[c].length;
  if (!big && all.length) tags.add("pawn-ending");
  if (!big && P[me].length === 1 && !P[them].length) tags.add("kp-k");
  if (!big && P[them].length === 1 && !P[me].length) tags.add("k-kp");
  if (bare(them) && /[QR]/.test(mine)) tags.add("lone-king");
  if (bare(them) && mine === "BN" && !P[me].length) tags.add("mate-bn");
  if (mine === "NN" && !P[me].length && !theirs.length) tags.add("two-knights");
  if (mine === "Q" && theirs === "R" && !all.length) tags.add("q-vs-r");
  if (/^R+$/.test(mine) && /^R+$/.test(theirs) && all.length) tags.add("rook-ending");
  if (mine === "R" && theirs === "R" && P[me].length === 1 && !P[them].length) tags.add("rp-r");
  if (bare(them) || tags.has("mate-bn") || tags.has("q-vs-r")) tags.add("mating");
  else tags.add("not-mating");
  // Bishop and rook pawn with the wrong corner, for either side.
  for (const c of [me, them]) {
    const bs = where(pos, c, "b");
    if (pieces(c) !== "B" || pieces(other(c)).length || !P[c].length) continue;
    const files = new Set(P[c].map((s) => fileOf(s)));
    if (files.size !== 1 || ![0, 7].includes([...files][0])) continue;
    const corner = sq([...files][0], c === "w" ? 8 : 1);
    if (dark(corner) !== dark(bs[0])) tags.add("wrong-bishop");
  }
  if (endgame && king && rel(rankOf(king)) <= 2) tags.add("king-back");

  return { tags, info, pos, me };
}

// ------------------------------------------------------------ testing a move
function moveOf(pos, uci) {
  if (typeof uci !== "string" || uci.length < 4) return null;
  const from = uci.slice(0, 2), to = uci.slice(2, 4), p = pos.at.get(from);
  if (!p) return null;
  const hit = pos.at.get(to);
  const piece = typeOf(p);
  return { from, to, piece, colour: colourOf(p), captured: hit ? typeOf(hit) : (piece === "p" && from[0] !== to[0] ? "p" : ""),
    castle: piece === "k" && Math.abs(fileOf(from) - fileOf(to)) === 2 };
}

const homeRank = (m) => (m.colour === "w" ? 1 : 8);
const develops = (m) => (m.piece === "n" || m.piece === "b") && rankOf(m.from) === homeRank(m);
const centreDistance = (s) => Math.max(Math.min(Math.abs(fileOf(s) - 3), Math.abs(fileOf(s) - 4)), Math.min(Math.abs(rankOf(s) - 4), Math.abs(rankOf(s) - 5)));

// true: the move follows the principle. false: it goes against it. undefined: it says nothing.
const FITS = {
  develop: (s, m) => (develops(m) ? true : undefined),
  knightsFirst: (s, m) => (develops(m) ? m.piece === "n" : undefined),
  oncePerPiece: (s, m) => (develops(m) ? true : (m.piece === "n" || m.piece === "b") && !m.captured ? false : undefined),
  piecesNotPawns: (s, m) => (develops(m) ? true
    : m.piece === "p" && "ah".includes(m.from[0]) && m.from[0] === m.to[0] && Math.abs(rankOf(m.to) - rankOf(m.from)) === 1 && rankOf(m.from) === (m.colour === "w" ? 2 : 7) ? false : undefined),
  centre: (s, m) => (m.piece === "p" && ["d4", "e4", "d5", "e5"].includes(m.to) ? true : undefined),
  castle: (s, m) => (m.castle ? true : undefined),
  keepBishop: (s, m) => (m.piece === "b" && m.captured === "n" ? false : undefined),
  gPawn: (s, m) => {
    if (m.piece !== "p" || m.from[0] !== "g" || m.to[0] !== "g" || Math.abs(rankOf(m.to) - rankOf(m.from)) !== 1) return undefined;
    const bishop = s.pos.at.get(`f${homeRank(m)}`);
    return bishop && typeOf(bishop) === "b" && colourOf(bishop) === m.colour ? undefined : false;
  },
  outpost: (s, m) => (m.piece === "n" && s.info.holes.includes(m.to) ? true : undefined),
  chainBreak: (s, m) => (m.piece === "p" && m.from[0] === "c" && m.to === (m.colour === "w" ? "c4" : "c5") ? true : undefined),
  openFile: (s, m) => (m.piece === "r" && s.info.openFiles.includes(fileOf(m.to)) && !s.info.openFiles.includes(fileOf(m.from)) ? true : undefined),
  kingCentre: (s, m) => (m.piece === "k" && !m.castle && centreDistance(m.to) < centreDistance(m.from) ? true : undefined),
  kingFirst: (s, m) => (m.piece === "k" ? true : undefined),
  opposition: (s, m) => {
    if (m.piece !== "k") return undefined;
    const their = where(s.pos, other(m.colour), "k")[0];
    if (!their) return undefined;
    const df = Math.abs(fileOf(their) - fileOf(m.to)), dr = Math.abs(rankOf(their) - rankOf(m.to));
    return (df === 0 && dr === 2) || (df === 2 && dr === 0) || (df === 2 && dr === 2) ? true : undefined;
  },
  freePawn: (s, m) => {
    if (m.piece !== "p" || m.captured || !s.info.majority.includes(fileOf(m.from))) return undefined;
    const enemy = where(s.pos, other(m.colour), "p").filter((t) => t[0] === m.from[0] && (m.colour === "w" ? rankOf(t) > rankOf(m.from) : rankOf(t) < rankOf(m.from)));
    return enemy.length ? undefined : true;
  },
  bishopColour: (s, m) => (m.piece === "p" && s.info.bishop ? dark(m.to) !== dark(s.info.bishop) : undefined),
};

/** Does the move (UCI) follow principle `id` in this position? true, false or undefined. */
export function fits(id, fen, uci, me) {
  const p = PRINCIPLES.find((x) => x.id === id);
  if (!p || !p.fit) return undefined;
  const s = situation(fen, me || read(fen).turn);
  const m = moveOf(s.pos, uci);
  return m ? FITS[p.fit](s, m) : undefined;
}

const NEAR_BEST = 50;       // centipawns: moves this close to the best count as "among the best"
const scoreOf = (l) => (l.mate != null && l.mate !== 0 ? (l.mate > 0 ? 100000 - l.mate : -100000 - l.mate) : (l.cp ?? 0));

/**
 * The principles that fit the position for the side `me`, most specific first.
 * With the engine's lines for the side to move ({cp, mate, pv: [uci]}, best
 * first), the engine decides: a principle the best move goes against is left
 * out, and one a near-best move follows comes back with `backed` (that move)
 * and `best` (true when it is the engine's first choice).
 */
export function pick(fen, me, { lines = [], max = 3 } = {}) {
  const s = situation(fen, me);
  const mover = s.pos.turn === me;
  const good = mover && lines.length ? lines.filter((l) => l.pv && l.pv[0] && scoreOf(lines[0]) - scoreOf(l) <= NEAR_BEST) : [];
  const out = [];
  for (const p of PRINCIPLES) {
    if (!p.when.every((t) => s.tags.has(t))) continue;
    const item = { id: p.id, text: p.text, book: p.book, at: p.at, w: p.w, backed: "", best: false };
    if (p.fit && good.length) {
      const verdicts = good.map((l) => { const m = moveOf(s.pos, l.pv[0]); return m ? FITS[p.fit](s, m) : undefined; });
      const yes = verdicts.indexOf(true);
      if (yes >= 0) { item.backed = good[yes].pv[0]; item.best = yes === 0; }
      else if (verdicts[0] === false) continue;                 // the engine overrules the book
    }
    out.push(item);
  }
  out.sort((a, b) => (Number(Boolean(b.backed)) - Number(Boolean(a.backed))) || (b.w - a.w));
  return out.slice(0, max);
}

/**
 * The principles a played move went against, when the engine agrees it was
 * not the best: for explaining a mistake. `best` is the engine's first choice.
 */
export function broken(fen, me, uci, best) {
  const s = situation(fen, me);
  const m = moveOf(s.pos, uci), b = moveOf(s.pos, best || "");
  if (!m || !b || uci === best) return [];
  return PRINCIPLES.filter((p) => p.fit && p.when.every((t) => s.tags.has(t)) && FITS[p.fit](s, m) === false && FITS[p.fit](s, b) !== false)
    .sort((x, y) => y.w - x.w).slice(0, 2).map((p) => ({ id: p.id, text: p.text, book: p.book, at: p.at }));
}

/** Whose principle it is, for the page: { author, name, face, ... }. */
export const bookOf = (item) => BOOKS[item.book] || null;
