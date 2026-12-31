// What to improve (e4c5.org/improve): a page for each part of your game (skills.js), opened from the
// ratings on the home page. Sebastian, 2026-12-25: "if you click it, then it'll take you to a page where
// it shows all the pieces that you have to improve on. With the most important one first."
//
// A part is cut into pieces: your openings, the kinds of slips, the kinds of plans, the kinds of endings. Each shows a
// position of yours with the move you played in red, how much of the part's lost points it holds, and the
// ways to study it: a course, puzzles, a book, a lesson, an ending to play out. The way that works for you
// stands first (skills.js methods: "if your endgame still isn't working" after puzzles but it is after
// courses, "then recommend the endgame courses over the puzzles").

import { CATEGORIES, categoryOf } from "./weakspots.js?v=20261233z";
import { drillIds, openingOf } from "./strategy.js?v=20261233z";
import { example, openingCourse } from "./recommend.js?v=20261233z";
import { OPENINGS } from "./openingsdata.js?v=20261233z";
import { THEMES } from "./tacticsdata.js?v=20261233z";
import { SCENARIOS } from "./endgames.js?v=20261233z";
import { kindOf } from "./endpath.js?v=20261233z";
import { puzzleThemes } from "./quest.js?v=20261233z";
import { loadIndex } from "./courses.js?v=20261233z";
import { shapesOf } from "./planshape.js?v=20261233z";
import { planOf } from "./planskinds.js?v=20261233z";
import { miniArrow, stillBoard } from "./pieces.js?v=20261233z";
import { GAME_PARTS, gameParts, gamePieceOf, gameScore, gameWords, gamesNow, momentIn } from "./skillsgames.js?v=20261233z";
import { changes } from "./changes.js?v=20261233z";
import { HABITS } from "./habits.js?v=20261233z";
import { changeCard, ratingTiles } from "./skilltiles.js?v=20261233z";
import { newTag } from "./whatsnew.js?v=20261233z";
import { METHODS, PARTS, approach, behind, methods, newestGames, partOf, partOfMistake, ranked, skills, studied, trends } from "./skills.js?v=20261233z";

const V = "20261233z";
const WRONG = "#c94f4f", RIGHT = "#2e9e5b";
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const times = (n) => (n === 1 ? "1 mistake" : `${n} mistakes`);

// ------------------------------------------------------------ the pieces of a part
// Which tactic of the Middlegame page and which courses teach a kind of slip (weakspots.js).
const SLIPS = {
  hanging: { theme: "hanging", courses: ["tactics-hanging", "tactics-double"], book: ["book-capablanca", 0] },
  free: { theme: "hanging", courses: ["tactics-hanging", "tactics-double"], book: ["book-capablanca", 0] },
  takeback: { theme: "between", courses: ["tactics-hanging", "tactics-double"], book: ["book-capablanca", 0] },
  fork: { theme: "fork", courses: ["tactics-double"], book: ["book-lasker-manual"] },
  pin: { theme: "pin", courses: ["tactics-double"], book: ["book-nimzowitsch", "The pin"] },
  tactic: { theme: "discovered", courses: ["tactics-lure", "tactics-surprise"], book: ["book-nimzowitsch", "Discovered check"] },
  missedMate: { theme: "mates", courses: ["tactics-mates", "tactics-king"], book: ["book-lasker", "The seventh lecture: the attack at a quick pace"] },
  allowedMate: { theme: "backrank", courses: ["tactics-king", "tactics-mates"], book: ["book-lasker", "The ninth lecture: the defence"] },
};
// The plans a quiet slip was about (planskinds.js). `theme` = a lesson of the Middlegame page made for it, `about` = what it is,
// `puzzles` = a
// set of the Puzzles page: Lichess's puzzles sorted by the same kinds (tools/plan_kinds.mjs), or its nearest theme.
const PLANS = {
  file: { name: "Open files", about: "A file without your own pawns on it. A rook there looks straight into their position.", puzzles: "plan-file", book: ["book-nimzowitsch", "The open file"] },
  seventh: { name: "A rook on the seventh", about: "The row where their pawns start. A rook there attacks them from the side, and often keeps the king in.", puzzles: "plan-seventh", book: ["book-nimzowitsch", "The seventh and eighth ranks"] },
  outpost: { name: "Strong squares", about: "A square in their half that no pawn of theirs can attack any more. A knight or bishop there is hard to chase away.", puzzles: "plan-outpost", book: ["book-plan", "The pawn left behind"] },
  centre: { name: "Pieces in the centre", about: "From d4, e4, d5 and e5 a piece reaches both sides of the board.", puzzles: "plan-centre", book: ["book-nimzowitsch", "The centre and development"] },
  wake: { name: "Wake up a sleeping piece", about: "A piece that still stands at home does nothing. Find it, and give it a job.", puzzles: "plan-wake", book: ["book-plan", "A piece shut out"] },
  rook: { name: "Rooks into the game", about: "A rook behind its own pawns sees nothing. Bring it to a line where something happens.", puzzles: "plan-file", book: ["book-plan", "The empty file"] },
  queen: { name: "A better place for the queen", about: "A square where the queen sees more and cannot be chased.", puzzles: "quietMove", book: ["book-plan", "When the pawns say nothing"] },
  improve: { name: "One piece to a better square", about: "Nothing to win right now? Take your worst piece and find it a better square.", puzzles: "quietMove", book: ["book-nimzowitsch", "Manoeuvring"] },
  attack: { name: "Attack the king", about: "Bring more pieces to their king than there are defenders.", puzzles: "kingsideAttack", theme: "kingside", courses: ["tactics-king"], book: ["book-attack", "A proverb, turned around"] },
  king: { name: "Keep your king safe", about: "Castle in time, step off an open line, and think twice before you move the pawns in front of your king.", puzzles: "plan-king", theme: "exposed-king", book: ["book-lasker", "The ninth lecture: the defence"] },
  trade: { name: "Trade the right pieces", about: "Swap your bad piece for their good one. A trade that helps them can wait.", puzzles: "plan-trade", book: ["book-nimzowitsch", "Exchanging"] },
  break: { name: "Pawn breaks", about: "A pawn move that hits their pawns, to open the position for your pieces.", puzzles: "plan-break", book: ["book-plan", "The locked chain"] },
  tension: { name: "When pawns should take", about: "Two pawns can take each other. Taking opens lines, waiting keeps the choice: the moment decides.", puzzles: "plan-tension", book: ["book-nimzowitsch", "The pawn chain"] },
  drive: { name: "Push their pieces back", about: "Attack a piece with a pawn. It has to go, and you win time.", puzzles: "plan-drive", book: ["book-nimzowitsch", "The centre and development"] },
  space: { name: "Take space", about: "Pawns that move up give your pieces room and take squares from theirs.", puzzles: "plan-drive", book: ["book-plan", "Read the pawns"] },
  small: { name: "Small pawn moves", about: "A quiet pawn move that guards a square or gives your king air.", puzzles: "quietMove", book: ["book-plan", "When the pawns say nothing"] },
  weak: { name: "Weak pawns", about: "A pawn that no other pawn can guard. Attack theirs, and look after your own.", puzzles: "plan-weak", book: ["book-nimzowitsch", "Overprotection and weak pawns"] },
  passed: { name: "Passed pawns", about: "No enemy pawn can stop it any more. Push yours, and block theirs.", puzzles: "plan-passed", theme: "advanced-pawn", book: ["book-nimzowitsch", "The passed pawn"] },
  stop: { name: "Stop their plan", about: "Ask what they want to do next, and take it away before it comes.", puzzles: "defensiveMove", book: ["book-nimzowitsch", "Prophylaxis and the centre"] },
};
// The puzzles from games with an opening, by the name of its family; the first that fits.
const OPENING_PUZZLES = [[/sicilian/i, "Sicilian_Defense"], [/ruy|spanish/i, "Ruy_Lopez"], [/italian|giuoco/i, "Italian_Game"], [/queen.?s gambit/i, "Queens_Gambit"],
  [/london/i, "London_System"], [/nimzo-indian/i, "Nimzo-Indian_Defense"], [/king.?s indian/i, "Kings_Indian_Defense"], [/english/i, "English_Opening"], [/french/i, "French_Defense"],
  [/caro/i, "Caro-Kann_Defense"], [/scandinavian/i, "Scandinavian_Defense"], [/slav/i, "Slav_Defense"], [/scotch/i, "Scotch_Game"], [/vienna/i, "Vienna_Game"],
  [/king.?s gambit/i, "Kings_Gambit"], [/four knights/i, "Four_Knights_Game"], [/petrov|russian/i, "Petrovs_Defense"], [/philidor/i, "Philidor_Defense"], [/pirc/i, "Pirc_Defense"],
  [/modern/i, "Modern_Defense"], [/alekhine/i, "Alekhine_Defense"], [/dutch/i, "Dutch_Defense"], [/gr(ü|u|ue)nfeld/i, "Grunfeld_Defense"]];
const endingOf = (fen) => kindOf(fen) || (/q/i.test(fen.split(" ")[0]) ? "more-queens" : /r/i.test(fen.split(" ")[0]) ? "more-rooks" : "more-minor");
// The kinds of endings (endpath.js kindOf); what has more pieces than those goes by its biggest one.
const ENDS = {
  mates: { name: "Checkmates", about: "Their king is alone. Drive it to the edge, with your own king to help.", puzzles: "endgame", courses: ["endgame-essentials"], chapter: "The lone king" },
  pawns: { name: "Pawn endings", about: "Only kings and pawns are left. Every step of the king counts.", puzzles: "pawnEndgame", courses: ["endgame-pawns", "endgame-essentials"], chapter: "King and one pawn" },
  rooks: { name: "Rook endings", about: "Rooks and pawns, the ending that comes up most. Keep your rook active.", puzzles: "rookEndgame", courses: ["endgame-rooks"], chapter: "Rook and pawn" },
  bishops: { name: "Bishop endings", about: "Only bishops and pawns. What matters is on which colour the pawns stand.", puzzles: "bishopEndgame", courses: ["endgame-pieces", "endgame-five-pawns"], chapter: "Bishops and knights" },
  knights: { name: "Knight endings", about: "Only knights and pawns. A knight is slow, so a passed pawn far from it is strong.", puzzles: "knightEndgame", courses: ["endgame-pieces", "endgame-five-pawns"], chapter: "Bishops and knights" },
  "bishop-knight": { name: "Bishop against knight", about: "A bishop likes open lines, a knight likes a closed position. Know which one you have.", puzzles: "endgame", courses: ["endgame-five-pawns", "endgame-pieces"], chapter: "Bishops and knights" },
  "rook-minor": { name: "Rook against bishop or knight", about: "A rook against a bishop or knight. The rook is stronger, and needs open lines to show it.", puzzles: "endgame", courses: ["endgame-pieces"], chapter: "Rook against bishop or knight" },
  queens: { name: "Queen endings", about: "Queens and pawns. Watch out for endless checks, and push the passed pawn.", puzzles: "queenEndgame", courses: ["endgame-pieces"], chapter: "Queens" },
  "more-queens": { name: "Queens with other pieces", about: "Few pieces, but the queens are still there. King safety comes first.", puzzles: "queenEndgame", courses: ["endgame-pieces"], chapter: "Queen and pawn" },
  "more-rooks": { name: "Rooks with other pieces", about: "Rooks and a few other pieces. Activity counts more than a pawn.", puzzles: "rookEndgame", courses: ["endgame-rooks"], play: "rook-trade", chapter: "Rooks and many pawns" },
  "more-minor": { name: "Two pieces or more each", about: "Knights and bishops with pawns. Bring your king to the centre.", puzzles: "endgame", courses: ["endgame-five-pawns", "endgame-pieces"], play: "five-two", chapter: "Knights and bishops, deeper" },
};

// The parts told from whole games (skillsgames.js). `habit` = the lesson of a habit (habitsview.js), offered to who has it.
const GAMES = {
  winning: {
    guard: { name: "Their last tricks", about: "They are losing, so they try everything. Before you move, look at what their last move attacks.", puzzles: "defensiveMove", courses: ["tactics-hanging"], habit: "ahead", book: ["book-endgame", "Winning a won game"] },
    king: { name: "Your own king", about: "An attack on your king is their best way back. Close that door first, then go on winning.", puzzles: "defensiveMove", courses: ["tactics-king"], theme: "backrank", book: ["book-lasker", "The ninth lecture: the defence"] },
    mate: { name: "Finish with checkmate", about: "The mate was there. When you are far ahead, look at every check first.", puzzles: "mateIn2", courses: ["tactics-mates"], theme: "mates", book: ["book-lasker", "The seventh lecture: the attack at a quick pace"] },
    more: { name: "Win even more", about: "They left something else to take. Winning a second thing ends most games.", puzzles: "hangingPiece", courses: ["tactics-double"], theme: "fork", book: ["book-lasker-manual"] },
    trade: { name: "Trade when you are ahead", about: "With fewer pieces on the board, your extra one counts for more. Trade pieces, and keep your pawns.", puzzles: "plan-trade", habit: "ahead", book: ["book-nimzowitsch", "Exchanging"] },
    calm: { name: "Keep it simple", about: "You are winning, so there is no hurry. Bring in your worst piece, and give them nothing to attack.", puzzles: "quietMove", habit: "ahead", book: ["book-endgame", "Winning a won game"] },
    ending: { name: "Winning endings", about: "Few pieces are left and you are ahead. Walk your king to the centre and push your passed pawn.", puzzles: "endgame", courses: ["endgame-essentials"], book: ["book-endgame", "Winning a won game"] },
  },
  saving: {
    guard: { name: "Don't lose more", about: "One thing is gone. Guard the rest before you look for a way back.", puzzles: "defensiveMove", courses: ["tactics-hanging"], habit: "again", book: ["book-lasker", "The ninth lecture: the defence"] },
    king: { name: "Guard your king", about: "They want to end it with an attack. Trade their attackers, and give your king a way out.", puzzles: "defensiveMove", courses: ["tactics-king"], theme: "backrank", book: ["book-lasker", "The ninth lecture: the defence"] },
    chance: { name: "Take your chance", about: "They think it is over and get careless. After each move of theirs, look at what it left behind.", puzzles: "behind", courses: ["tactics-double"], theme: "fork", habit: "chance", book: ["book-lasker-manual"] },
    calm: { name: "Make it hard for them", about: "Keep pieces on the board and make threats. They still have to find the good moves.", puzzles: "behind", book: ["book-lasker", "The ninth lecture: the defence"] },
    ending: { name: "Hold the ending", about: "A pawn down is often still a draw. Trade pawns, and keep your king and rook active.", puzzles: "endgame", courses: ["endgame-rooks"], book: ["book-endgame", "Draws you can build"] },
  },
  time: {
    rush: { name: "Moves played at once", about: "You had time, and moved much faster than you usually do. Look for a second move before you play the first.", puzzles: "defensiveMove", habit: "rush" },
    short: { name: "Short of time", about: "Your clock was almost empty. Play the first moves faster, so that half your time is left at move 20.", puzzles: "mateIn1", habit: "clock" },
    long: { name: "Long thinks", about: "You thought long and it still went wrong. When two moves look equally good, pick one and keep the time.", puzzles: "quietMove", habit: "clock" },
  },
};
const anyPart = (key) => partOf(key) || GAME_PARTS.find((p) => p.key === key) || null;

/**
 * The pieces of a part, the one that costs you most first:
 * [{ id, name, count, lost, share, pic, ids, side, ways: { method: { label, open } } }]. `open` names what app.js opens.
 */
function piecesOf(part, games, index, books, shapes = [], habits = []) {
  const groups = new Map(), whole = GAMES[part];
  for (const game of whole ? gamesNow(games) : newestGames(games)) for (const m of game.mistakes) {
    if (m.lichess || (!whole && partOfMistake(m, game.colour) !== part)) continue;
    const me = game.colour === "White" ? "w" : "b";
    const id = whole ? gamePieceOf(part, m, game) : part === "openings" ? `${openingOf(game).family.name}|${game.colour}` : part === "plans" ? planOf(m).id : part === "endgames" ? endingOf(m.fen) : categoryOf(m, me);
    if (!id) continue;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push({ m, me, game });
  }
  const course = new Map(index.map((c) => [c.id, c]));
  const toCourse = (ids) => { const c = ids.map((id) => course.get(id)).find(Boolean); return c ? { label: c.title, open: ["course", c.id] } : null; };
  const toBook = ([id, title]) => {
    const book = course.get(id), chapters = books[id] || [], at = typeof title === "number" ? title : (chapters.find((c) => c.title === title) || { at: 0 }).at;
    const chapter = chapters.find((c) => c.at === at);
    return book ? { label: chapter && title !== undefined ? `${book.title}: ${chapter.title}` : book.title, open: ["book", id, at] } : null;
  };
  const toTheme = (id) => { const t = THEMES.find((x) => x.id === id); return t ? { label: t.name, open: ["tactic", t.id] } : null; };
  const total = [...groups.values()].flat().reduce((sum, { m }) => sum + m.drop, 0);
  return [...groups].map(([id, found]) => {
    const mistakes = found.map((x) => x.m), side = new Map(found.map((x) => [x.m, x.me])), lost = mistakes.reduce((sum, m) => sum + m.drop, 0);
    const piece = { id, count: mistakes.length, lost, share: Math.round((100 * lost) / total), pic: example(mistakes, (m) => side.get(m)), about: "", set: "", ids: drillIds(mistakes, 10), ways: {} };
    // One run of puzzles on it: Lichess's at your level, with the clear ones from your own games in between.
    const ways = piece.ways, own = piece.ids.length, puzzles = (key) => ({ label: own ? `Lichess, with ${own} from your games` : "From Lichess", open: ["puzzles", key, piece.ids] });
    if (whole) {
      const g = whole[id];
      Object.assign(piece, { name: g.name, about: g.about, set: g.puzzles });
      const from = piece.pic && found.find((x) => x.m.id === piece.pic.id);
      ways.play = from && part !== "time" && { label: part === "winning" ? "Win this position against a bot" : "Save this position against a bot", open: ["playOn", from.game.key, piece.pic.fen] };
      ways.puzzles = puzzles(g.puzzles);
      ways.path = (g.habit && habits.includes(g.habit) && { label: `Your habit: ${HABITS[g.habit].name.toLowerCase()}`, open: ["habit", g.habit] }) || (g.theme && toTheme(g.theme));
      ways.course = toCourse(g.courses || []);
      ways.book = g.book && toBook(g.book);
    } else if (part === "openings") {
      const [family, colour] = id.split("|"), c = openingCourse(family, colour), path = c && OPENINGS.find((o) => o.course === c.id);
      Object.assign(piece, { name: family, side: colour, about: openingOf(found[0].game).family[colour.toLowerCase()][0], set: (OPENING_PUZZLES.find(([re]) => re.test(family)) || [0, "opening"])[1] });
      ways.course = c && toCourse([c.id]);
      ways.path = path && { label: `${path.name}: ideas and master games`, open: ["opening", path.id] };
      ways.puzzles = puzzles(piece.set);
      ways.book = toBook(["book-lasker", 0]);
    } else if (part === "endgames") {
      const e = ENDS[id], play = SCENARIOS.find((sc) => (e.play ? sc.id === e.play : sc.type.id === id));
      Object.assign(piece, { name: e.name, about: e.about, set: e.puzzles });
      ways.course = toCourse(e.courses);
      ways.play = play && { label: play.name, open: ["ending", play.id] };
      ways.puzzles = puzzles(e.puzzles);
      ways.book = toBook(["book-endgame", e.chapter]);
    } else if (part === "plans") {
      const q = PLANS[id], shape = shapes.map((s) => ({ s, n: mistakes.filter((m) => shapesOf(m.fen).some((x) => x.id === s.id)).length })).sort((a, b) => b.n - a.n)[0];
      Object.assign(piece, { name: q.name, about: q.about, set: q.puzzles });
      piece.lit = piece.pic && planOf(mistakes.find((m) => m.id === piece.pic.id)).squares;
      ways.course = toCourse(q.courses || []);
      // A lesson on the plan itself, else on the pawns these positions had most; without either, the Plans page comes last.
      ways.path = (q.theme && toTheme(q.theme)) || (shape && shape.n ? { label: shape.s.name, open: ["plans", `plan-${shape.s.id}`] } : { label: "Pawn structures and their plans", open: ["plans"], wide: true });
      ways.puzzles = puzzles(q.puzzles);
      ways.book = toBook(q.book);
    } else {
      const s = SLIPS[id];
      Object.assign(piece, { name: CATEGORIES[id].name, about: `${CATEGORIES[id].what} ${CATEGORIES[id].habit}`, set: CATEGORIES[id].theme });
      ways.course = toCourse(s.courses);
      ways.path = toTheme(s.theme);
      ways.puzzles = puzzles(CATEGORIES[id].theme);
      ways.book = toBook(s.book);
    }
    for (const k of Object.keys(ways)) if (!ways[k]) delete ways[k];
    return piece;
  }).sort((a, b) => b.lost - a.lost);
}

let chapters = null;
const bookChapters = () => (chapters = chapters || fetch(new URL(`./courses/road.json?v=${V}`, import.meta.url)).then((res) => (res.ok ? res.json() : {})).catch(() => { chapters = null; return {}; }));
let structures = null;
/** The pawn structures that have a course (courses/plans/index.json), or none when they do not load. */
const planShapes = () => (structures = structures || fetch(new URL(`./courses/plans/index.json?v=${V}`, import.meta.url)).then((res) => (res.ok ? res.json() : { list: [] })).then((d) => d.list).catch(() => { structures = null; return []; }));
/** The order in which a part's kinds of study are offered before your results say anything: how the part is learnt, then practice, then reading. */
const ORDER = { openings: ["course", "path", "puzzles", "book"], loose: ["puzzles", "path", "course", "book"], tactics: ["course", "path", "puzzles", "book"],
  plans: ["course", "path", "book", "puzzles"], endgames: ["course", "play", "puzzles", "book"],
  winning: ["play", "puzzles", "path", "course", "book"], saving: ["play", "puzzles", "path", "course", "book"], time: ["path", "puzzles"] };
const orderFor = (part, piece, results) => {
  const wide = (k) => piece.ways[k].wide, kinds = ORDER[part].filter((k) => piece.ways[k]), order = ranked(kinds, results);
  return [...order.filter((k) => !wide(k)), ...order.filter(wide)];
};

// ------------------------------------------------------------ what changed, and another approach
const day = (t) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const WAY = { course: "a course", puzzles: "puzzles", book: "a book", play: "playing endings out", path: "a lesson" };
// Why another part comes first when one does not move: what the button says of it.
const ROUTE = { plans: "Positional play", tactics: "Tactics", loose: "Loose pieces", endgames: "Endgames", openings: "Openings" };
const WAITS = { openings: ["opening"], loose: ["hanging", "free", "takeback"], tactics: ["fork", "pin", "tactic", "missedMate", "allowedMate"], plans: ["middlegame"], endgames: ["endgame"] };
const LOW_NAME = { openings: "openings are", loose: "eye for loose pieces is", tactics: "tactics are", plans: "plans are", endgames: "endgames are" };

/**
 * The cards of what changed, and what they mean for the recommendations: { cards: [{ ...changeCard(), parts, home (belongs on the home page) }],
 * next (recommend.js picks), done: the parts that got better }. `pieces(key)` = piecesOf() of a part.
 */
function changeCards(games, now, index, pieces) {
  const course = new Map(index.map((c) => [c.id, c])), all = trends(games), cards = [], next = { first: null, also: null, skip: [], not: [] }, better = [];
  const order = now.parts.filter((p) => p.rating !== null).sort((a, b) => a.exact - b.exact);
  const round = (x) => Math.round(x * 10) / 10;
  for (const p of order) {
    const t = all[p.key], weak = p.key === now.weakest || p.exact <= now.base - 50;
    const rows = t.was === null ? [] : [{ name: "Winning chances lost per 10 moves", was: round(t.was), now: t.now === null ? null : round(t.now), unit: "%", note: t.state === "better" ? "up" : t.state === "stuck" ? "down" : "" }];
    const note = `${t.done} exercises since ${day(t.since)} · ${t.games} games since${p.key === "endgames" ? " with an ending" : ""}`;
    if (t.state === "better") {
      better.push(p.key);
      next.skip.push(...WAITS[p.key]);
      const then = order.find((q) => q.key !== p.key && all[q.key].state !== "better");
      cards.push({ id: `part:${p.key}`, parts: [p.key], home: 2, tone: "up", badge: "Getting better", title: `Your ${LOW_NAME[p.key]} getting better`, rows, note, does: then ? [{ label: `Next: ${then.name.toLowerCase()}`, open: ["part", then.key] }] : [] });
    } else if (t.state === "stuck" && weak) {
      const own = pieces(p.key), kinds = ORDER[p.key].filter((k) => own.some((x) => x.ways[k])), to = approach(p.key, all, kinds);
      const its = to.way === "part" ? pieces(to.part) : own, how = its.find((x) => (to.way === "part" ? Object.keys(x.ways).length : x.ways[to.method])) || null;
      const label = to.way === "part" ? ROUTE[to.part] : how ? how.ways[to.method].label : "", tried = t.failed.map((m) => WAY[m]).join(" and ");
      const ids = its.flatMap((x) => (to.way === "part" ? [x.ways.course, x.ways.book] : [x.ways[to.method]])).filter((w) => w && (w.open[0] === "course" || w.open[0] === "book")).map((w) => w.open[1]);
      cards.push({ id: `part:${p.key}`, parts: [p.key], home: 0, tone: "anew", badge: "Try another way", title: `${p.name}: no gain yet from ${tried}`, rows, note, pic: how && how.pic, wrong: true,
        does: to.way === "part" ? [{ label: `Try ${label.toLowerCase()} instead`, open: ["part", to.part] }] : how ? [{ label: `Try ${WAY[to.method]}: ${label}`, open: [...how.ways[to.method].open], name: how.name }] : [] });
      next.skip.push(...WAITS[p.key]);
      // What did not help stays out of the picks: with another part everything of this one, else the kinds that were tried.
      next.not.push(...index.filter((c) => { const w = studied({ k: "course", r: `${c.id}/` }); return w && w.part === p.key && (to.way === "part" || t.failed.includes(w.method)); }).map((c) => c.id));
      if (!next.first && ids.length) next.first = { why: to.way === "part" ? `Instead of ${p.name.toLowerCase()}` : "Another way", ids: [...new Set(ids)] };
    }
  }
  for (const c of changes(games)) {
    const title = course.get(c.course), told = c.way === "more" || c.way === "less", r = c.result, v = r ? r.verdict : "";
    const words = title ? { more: `You play ${title.title} more`, less: `You play ${title.title} less`, same: title.title } : c;
    const since = c.trained && (c.trained.course ? (course.get(c.trained.course) || { title: "your course" }).title : { puzzles: "puzzles on it", path: "lessons on it", play: "playing endings out", book: "a book on it", course: "a course on it" }[c.trained.method]);
    const then = c.next.map((id) => course.get(id)).filter((x) => x && !(c.trained && c.trained.course === x.id && c.next.length > 1) && !next.not.includes(x.id))[0];
    const rows = [{ name: title ? `Share ${c.unit}` : c.unit[0].toUpperCase() + c.unit.slice(1), was: c.was, now: c.now, unit: "%", note: "" }];
    if (r) rows.push({ name: `Your score ${c.on}`, was: r.was, now: r.now, unit: "%", note: v === "better" ? "up" : v === "worse" ? "down" : "" });
    cards.push({ id: c.key, parts: c.parts, home: told ? 1 : 9, tone: v === "better" ? "up" : v === "worse" ? "down" : told ? "" : "quiet", badge: told ? "New in your games" : c.way === "early" ? `Too early to say: ${c.games[1]} of 12 games` : "No change yet",
      title: words[told ? c.way : "same"], pic: c.pic, look: c.pic && { key: c.pic.key, ply: c.pic.ply }, rows,
      note: c.trained ? `Since you started ${since} (${day(c.since)}): ${c.games[1]} games, set against ${c.games[0]} before` : `Your last ${c.games[1]} games, set against ${c.games[0]} before`,
      does: then && told ? [{ label: `Next: ${then.title}`, open: [then.group === "book" ? "book" : "course", then.id, ...(then.group === "book" ? [0] : [])] }] : [] });
    if (told && !next.also && c.next.length) next.also = { why: words[c.way], ids: c.next };
  }
  return { cards, next, better };
}

const DO = { course: (x) => `study ${x} (course)`, path: (x) => `study ${x} (lesson)`, book: (x) => `read ${x}`, play: (x) => `play out ${x}`,
  puzzles: () => "practise puzzles" };
/**
 * What the home page shows of all this: skills() with, per part, `tip` (what to study to get better at it) and
 * `courses` (ids of what teaches it), `works`, the three things that cost most there, for the training of a day: { name, side, set (its puzzles), ids (of your
 * own mistakes), courses, pic }, `work`, the first of them, and `trend`, whether training helps there: trends() of skills.js.
 */
export async function forHome(games) {
  const now = skills(games);
  if (!now) return null;
  const [index, books, shapes] = await Promise.all([loadIndex(), bookChapters(), planShapes()]);
  const all = trends(games);
  for (const p of now.parts) {
    const pieces = piecesOf(p.key, games, index, books, shapes), results = methods(p.key, games), top = pieces[0];
    const teaches = (x) => orderFor(p.key, x, results).map((k) => x.ways[k].open).filter(([what]) => what === "course" || what === "book").map(([, id]) => id);
    // The days of a week go through the three that cost most (week.js).
    p.works = !p.rating ? [] : pieces.slice(0, 3).map((x) => ({ name: x.name, side: x.side || "", set: x.set, ids: x.ids.slice(0, 20), courses: teaches(x), pic: x.pic && { fen: x.pic.fen, side: x.pic.side, uci: x.pic.uci } }));
    p.work = p.works[0] || null;
    const { state, done, games: since } = all[p.key], to = approach(p.key, all, []);
    p.trend = { state, done, games: since, instead: state === "stuck" ? (to && to.part) || behind(p.key) : null };
    const way = top && orderFor(p.key, top, results)[0];
    p.tip = !p.rating ? "Not enough moves yet" : !top ? "Nothing lost here lately" : `To improve your ${p.key === "loose" ? "eye for loose pieces" : p.name.toLowerCase()}, ${DO[way](top.ways[way].label)}.\nMost lost on: ${top.name}${top.side ? ` as ${top.side}` : ""}`;
    p.courses = [...new Set(pieces.flatMap(teaches))];
  }
  const { cards, next, better } = changeCards(games, now, index, (key) => piecesOf(key, games, index, books, shapes));
  // Training that works moves the advice on to the next part; what stands on the home page is the one card that asks for something.
  now.focus = (now.parts.filter((p) => p.rating !== null && !better.includes(p.key)).sort((a, b) => a.exact - b.exact)[0] || { key: now.weakest }).key;
  now.next = next;
  now.change = cards.filter((c) => c.home < 9).sort((a, b) => a.home - b.home)[0] || null;
  return now;
}

/** Every card of what changed in your games, as What to improve shows them, for the recap of a week (recapview.js). */
export async function changesNow(games) {
  const now = skills(games);
  if (!now) return [];
  const [index, books, shapes] = await Promise.all([loadIndex(), bookChapters(), planShapes()]);
  return changeCards(games, now, index, (key) => piecesOf(key, games, index, books, shapes)).cards;
}

const LOW = 600, HIGH = 2200;

// ------------------------------------------------------------ the page
function resultRows(part, results, now) {
  const rows = ranked(Object.keys(results), results);
  if (!rows.length) return "";
  const scale = (r) => Math.max(4, Math.min(100, (100 * (r - LOW)) / (HIGH - LOW)));
  return `<div class="card imp-works"><h3 class="section">What works for you</h3>
    ${rows.map((k) => {
      const r = results[k], sign = r.verdict === "works" ? `<em class="up">▲ ${r.gain}</em>` : r.verdict === "flat" ? `<em class="flat">no gain</em>` : "";
      return `<div class="imp-work ${r.verdict}"><b>${METHODS[k].name}</b><span class="count">${r.done} done</span>
        ${r.rating ? `<div class="bar"><i style="width:${scale(r.rating)}%"></i></div><strong>${r.rating}</strong>${sign}`
          : `<div class="bar"><i style="width:0"></i></div><small class="muted">${Math.min(r.games, 8)} of 8 games since</small>`}</div>`;
    }).join("")}</div>`;
}

/** The top of a part told from whole games: how it goes, beside players of your rating, and the games to look at. */
function gamesCard(p) {
  const head = p.key === "winning" ? "Got away" : p.key === "saving" ? "You saved these" : "Lost on time";
  const shown = p.value === null ? [] : p.games.map((game) => ({ game, at: momentIn(p.key, game) })).filter((x) => x.at).slice(0, 6);
  return `<div class="card imp-games">
    <div class="imp-sum"><strong>${gameScore(p)}</strong><span>${esc(gameWords(p))}</span></div>
    ${shown.length ? `<div class="imp-got"><h3 class="section">${head}</h3>
    <div class="imp-boards">${shown.map(({ game, at }) => {
      const side = game.colour === "Black" ? "b" : "w";
      return `<button class="imp-game" data-look="${esc(game.key)}" data-ply="${at.ply}"><span class="imp-board">${stillBoard(at.fen, side)}${at.uci ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(at.uci, WRONG, side === "b")}</svg>` : ""}</span>
        <b>${esc(game.opponent || "")}</b></button>`;
    }).join("")}</div></div>` : ""}</div>`;
}

/** The page. `key` = a part, or null for the one that needs you most. */
export async function showImprove(deps, key = null) {
  const games = deps.games(), now = games.length ? skills(games) : null, part = anyPart(key) || (now && partOf(now.weakest)) || PARTS[0];
  deps.setNav("improve", { sub: key ? part.key : null, name: key ? part.name : "What to improve" });
  deps.track("view-improve");
  if (!now) {
    deps.view.innerHTML = deps.noGames("Load your games to see your rating in each part.");
    deps.wireNoGames();
    return;
  }
  const nav = deps.nav();
  deps.loading();
  const [index, books, shapes, sets] = await Promise.all([loadIndex(), bookChapters(), planShapes(), puzzleThemes().catch(() => [])]);
  if (deps.nav() !== nav) return;
  const whole = GAMES[part.key] ? gameParts(games) : null, mine = whole && whole.find((p) => p.key === part.key);
  const pieces = piecesOf(part.key, games, index, books, shapes, deps.habits()), results = whole ? {} : methods(part.key, games);
  const changed = whole ? [] : changeCards(games, now, index, (key) => (key === part.key ? pieces : piecesOf(key, games, index, books, shapes))).cards.filter((c) => c.parts.includes(part.key));
  // What a piece is: words, and the board of its puzzles with the move to find (puzzles/themes.json).
  const tiles = new Map(sets.flatMap((g) => g.tiles.map((t) => [t.key, { ...t, right: g.id !== "openings" }])));
  const about = (p, i) => {
    const t = tiles.get(p.set), side = t && t.black ? "b" : "w";
    return `<span class="imp-tip" id="imp-tip-${i}" role="tooltip">${t ? `<span class="imp-board">${stillBoard(t.fen, side)}${t.right ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(t.move, RIGHT, side === "b")}</svg>` : ""}</span>` : ""}<span>${esc(p.about)}</span></span>`;
  };
  const board = (p) => (p.pic ? `<span class="imp-board">${stillBoard(p.pic.fen, p.pic.side, p.lit)}<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(p.pic.uci, WRONG, p.pic.side === "b")}</svg></span>` : "");
  deps.view.innerHTML = `${whole ? `<div class="pz-tabs imp-tabs wide">${GAME_PARTS.map((p) => `<button class="side-pick${p.key === part.key ? " on" : ""}" data-skill="${p.key}" aria-pressed="${p.key === part.key}">${p.name}</button>`).join("")}</div>` : `<div class="card wide imp-top">${ratingTiles(now, part.key)}</div>`}
    <section class="imp wide" data-part="${part.key}">
      ${mine ? gamesCard(mine) : ""}
      ${changed.length ? `<div class="card imp-changes"><h2>Your games before and now${newTag("changes")}</h2><div class="changes">${changed.map((c) => changeCard(c, changeBoard)).join("")}</div></div>` : ""}
      <div class="imp-list">${pieces.length ? pieces.map((p, i) => {
        const order = orderFor(part.key, p, results);
        return `<article class="card imp-piece">${board(p)}
          <div class="imp-what"><h2><button class="imp-name" data-about aria-expanded="false" aria-describedby="imp-tip-${i}"><i class="imp-no${i ? "" : " first"}">${i + 1}</i><span>${esc(p.name)}${p.side ? ` <small>as ${p.side}</small>` : ""}</span><i class="imp-ask" aria-hidden="true">?</i></button>${about(p, i)}</h2>
            <span class="count">${p.share || "&lt;1"}% of your lost points · ${times(p.count)}</span>
            <div class="bar"><i style="width:${Math.max(2, p.share)}%"></i></div></div>
          <div class="imp-ways">${order.map((k, n) => {
            const works = !n && (results[k] || {}).verdict === "works";
            return `<button class="imp-way${n ? "" : " best"}" data-way="${i}:${k}" title="${esc(p.ways[k].label)}" aria-label="${METHODS[k].one}: ${esc(p.ways[k].label)}">${METHODS[k].one}${works ? " · works for you" : ""}</button>`;
          }).join("")}</div></article>`;
      }).join("") : `<div class="card"><h2>${part.key === "time" && !mine.of ? "Your games have no clock times" : `No mistakes here in your last ${whole ? gamesNow(games).length : now.games} games`}</h2></div>`}</div>
      ${resultRows(part.key, results, now)}
    </section>`;
  for (const b of deps.view.querySelectorAll("[data-skill]")) b.onclick = () => { if (b.dataset.skill !== part.key) deps.part(b.dataset.skill); };
  // A mouse only has to rest on a name; a finger taps it, and taps anywhere to close it.
  const names = [...deps.view.querySelectorAll("[data-about]")];
  const only = (one) => { for (const b of names) b.setAttribute("aria-expanded", String(b === one && b.getAttribute("aria-expanded") !== "true")); };
  // Under the name, or above it where the screen ends first.
  const place = (b) => { const tip = b.nextElementSibling; tip.classList.remove("up"); tip.classList.toggle("up", tip.getBoundingClientRect().bottom > innerHeight); };
  for (const b of names) {
    b.onclick = (e) => { e.stopPropagation(); only(b); place(b); };
    b.onpointerenter = b.onfocus = () => place(b);
  }
  deps.view.querySelector(".imp").onclick = () => only(null);
  for (const box of deps.view.querySelectorAll("[data-change]")) {
    const c = changed.find((x) => x.id === box.dataset.change);
    wireChange(box, c, deps);
  }
  for (const b of deps.view.querySelectorAll("[data-look]")) b.onclick = () => { deps.track("improve-game"); deps.open.game(b.dataset.look, Number(b.dataset.ply)); };
  for (const b of deps.view.querySelectorAll("[data-way]")) b.onclick = () => {
    const [i, k] = b.dataset.way.split(":"), p = pieces[Number(i)], [what, ...rest] = p.ways[k].open;
    deps.track(`improve-${k}`);
    window.scrollTo(0, 0);
    deps.open[what](p.name, ...rest);
  };
}

/** The small board on a changeCard(). */
export const changeBoard = (pic, wrong) => `${stillBoard(pic.fen, pic.side)}<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(pic.uci, wrong ? WRONG : RIGHT, pic.side === "b")}</svg>`;

/** The buttons of a changeCard(), and its board, which opens the game it is from. */
export function wireChange(box, c, deps) {
  for (const b of box.querySelectorAll("[data-do]")) b.onclick = () => {
    const { open: [what, ...rest], name = c.title } = c.does[Number(b.dataset.do)];
    deps.track("change-next");
    window.scrollTo(0, 0);
    if (what === "part") deps.part(rest[0]); else deps.open[what](name, ...rest);
  };
  const board = c.look && box.querySelector(".imp-board");
  if (board) { board.classList.add("opens"); board.onclick = () => { deps.track("change-game"); deps.open.game(c.look.key, c.look.ply); }; }
}
