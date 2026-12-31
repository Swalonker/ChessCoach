// Every address of the site that can be shared or found, with its own title, line and picture.
// build_pages.mjs makes the small pages and sitemap.xml from it, share_pictures.mjs the pictures.
//
//   path      the address
//   title     in the browser tab and in search
//   name      over a shared link and in its picture
//   about     the line under it
//   picture   share/<picture>.jpg, from what follows; without it the home page's picture
//   kicker    the small line over the name, facts: the one under it
//   board     {fen, side, last: [from, to], arrows: ["e2e4"]}, art: a picture instead, face: a portrait
//   chapters  their titles, for a reader without scripts
//   hidden    only yours (your profile, your stats): not for search
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { BOOKS } from "../authors.js";
import { SCENARIOS } from "../endgames.js";
import { OPENINGS } from "../openingsdata.js";
import { STAGES } from "../roaddata.js";
import { THEMES } from "../tacticsdata.js";
import { SERIES, VIDEOS } from "../videosdata.js";
import { Chess } from "../chess.js";

const read = (file) => JSON.parse(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
const count = (n) => n.toLocaleString("en-US");
const many = (n, word) => `${count(n)} ${word}${n === 1 ? "" : "s"}`;

// As much of a text as a preview shows: whole sentences, or else up to a colon or comma.
function line(text, most = 200) {
  if (text.length <= most) return text;
  const cut = text.slice(0, most);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "));
  if (end > 60) return cut.slice(0, end + 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(", "), cut.lastIndexOf(": "))) + ".";
}

// What is on a page's picture, in short: share/drawn.json holds it for every picture there is.
export const drawing = (p) => createHash("sha256").update(JSON.stringify([p.kicker, p.name, p.facts, p.board, p.art, p.face, p.faces])).digest("hex").slice(0, 10);

// The address of a puzzle theme, as puzzlesview.js makes it from the name.
export const slug = (name) => name.normalize("NFD").replace(/[^a-zA-Z0-9]+/g, (c) => (/^['’\u0300-\u036f]+$/.test(c) ? "" : "-")).toLowerCase().replace(/^-|-$/g, "");

export function pages() {
  const courses = read("courses/index.json"), themes = read("puzzles/themes.json"), packs = read("puzzles/index.json");
  const of = (group) => courses.filter((c) => c.group === group);
  const cover = (id) => { const c = courses.find((x) => x.id === id); return { fen: c.cover, side: c.side }; };
  const tile = (key) => themes.flatMap((g) => g.tiles).find((t) => t.key === key);
  // A theme's example: White to move, or an opening from the side that plays it, with its last move lit.
  const example = (t, opening) => ({ fen: t.fen, side: t.black ? "b" : "w", last: opening ? [t.move.slice(0, 2), t.move.slice(2, 4)] : [] });
  const sideName = (side) => (side === "w" ? "White" : "Black");
  const books = of("book"), face = (book) => (book.teacher === "morphy" ? null : BOOKS[book.teacher].face);   // of Morphy there are only initials

  const main = [
    { path: "/", name: "Your online chess school", title: "e4c5 chess school: learn chess from openings to endgames", picture: "home", kicker: "Chess school",
      about: "Learn to play better chess, step by step: openings, tactics, endgames and the classic chess books, all on a board, with a coach who explains why every move is played.",
      facts: "Openings, tactics, endgames and books", board: { fen: "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", side: "w", arrows: ["e2e4"], theirs: ["c7c5"] } },
    { path: "/road", name: "Road to 2000", title: "The road to 2000: what to learn at your chess rating · e4c5", picture: "road", kicker: "Quest",
      about: `One path from your first games to a rating of 2000: ${STAGES.reduce((n, stage) => n + stage.stops.length, 0)} stops through openings, tactics, endgames and chess books, in the order to learn them. It starts where your Lichess or Chess.com rating puts you.`,
      facts: "What to learn at your rating", art: "art/recommend-banner-phone.webp" },
    { path: "/openings", name: "Openings", title: "Learn chess openings on a board · e4c5", picture: "openings", kicker: "Learn",
      about: `Pick one of ${OPENINGS.length} openings on a board. Learn its ideas, play through master games, try it against a bot and see where your own games left the book.`,
      facts: `${OPENINGS.length} openings for White and Black`, board: cover("rep-open-sicilian") },
    { path: "/middlegame", name: "Middlegame", title: "Chess middlegame: tactics and attacks · e4c5", picture: "middlegame", kicker: "Learn",
      about: `${THEMES.length} tactics, from the hanging piece to the mating patterns. See what causes each of them, the openings where it comes up, a famous game, and the moments you missed it yourself.`,
      facts: "Tactics and attacks", board: cover("tactics-lure") },
    { path: "/endgames", name: "Endgames", title: "Learn chess endgames on a board · e4c5", picture: "endgames", kicker: "Learn",
      about: `Pick one of ${SCENARIOS.length} endings on a board. See its idea move by move, play it out against the engine and find it in your own games.`,
      facts: `${SCENARIOS.length} endings to play out`, board: cover("endgame-essentials") },
    { path: "/books", name: "Books", title: "Chess books on a board · e4c5", picture: "books", kicker: "Learn",
      about: `${books.length} chess books to play through in reading order, from ${books[0].title} to ${books.at(-1).title}. Every position in them is on the board.`,
      facts: `${books.length} chess books on a board`, board: cover((books.find((c) => c.id === "book-nimzowitsch") || books[0]).id),
      faces: [...new Set(books.map(face).filter(Boolean))].slice(0, 6) },
    { path: "/videos", name: "Videos", title: "Chess video lessons with drills · e4c5", picture: "videos", kicker: "Learn",
      about: `${VIDEOS.length} video lessons by chess teachers on tactics and on how to think in a game. After each one you solve puzzles on what it showed.`,
      facts: "Watch a lesson, solve its puzzles", board: example(tile("fork")) },
    { path: "/story", name: "Story", title: "Chess history, one champion at a time · e4c5", picture: "story", kicker: "Chess history",
      about: "Travel through chess history and learn from the world champions, from Steinitz to Fischer: their openings, their endgames and their best ideas.",
      facts: "One champion at a time", art: "art/scene-1-1.webp" },
    { path: "/puzzles", name: "Puzzles", title: "Chess puzzles by theme · e4c5", picture: "puzzles", kicker: "Train",
      about: `${count(Math.floor(packs.puzzles / 1000) * 1000)} chess puzzles from Lichess by theme and at your level, beside the ones from your own games.`,
      facts: `${count(Math.floor(packs.puzzles / 1000) * 1000)} by theme, at your level`, board: example(tile("sacrifice")) },
    { path: "/woodpecker", name: "Woodpecker", title: "Woodpecker method: one set of chess puzzles, seven rounds · e4c5", picture: "woodpecker", kicker: "Train",
      about: "100, 250 or 500 chess puzzles on the tactics your own games ask for. Solve the same set seven times, each round in half the days.",
      facts: "One set, seven rounds, faster each time", board: example(tile("fork")) },
    { path: "/drill", name: "Opening drill", title: "Opening drill: play your openings from memory · e4c5", picture: "drill", kicker: "Train",
      about: "Pick White or Black and play one opening after another from the first move. Only the right move plays, and the coach says why.",
      facts: "White or Black, six openings a round", board: { fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", side: "w", last: ["b8", "c6"] } },
    { path: "/winning", name: "Who is winning?", title: "Who is winning? A chess quiz · e4c5", picture: "winning", kicker: "Train",
      about: "Look at the board and say who is winning. Then the board shows why: the pieces, the kings, the room and the pawns.",
      facts: "Winning, even or losing?", board: { fen: "rn1q1rk1/pb3ppp/1ppb4/4N2Q/3PB3/6P1/PP1B1P1P/R3R1K1 b - - 2 15", side: "w" } },
    { path: "/squares", name: "Learn the squares", title: "Learn the squares of the chessboard · e4c5", picture: "squares", kicker: "Train",
      about: "A square's name shows and you tap it: half a minute, from the four squares in the centre to all 64. The ones you miss come back.",
      facts: "From e4 to all 64", board: { fen: "8/8/8/8/8/8/8/8 w - - 0 1", side: "w", last: ["d4", "e4", "d5", "e5"] } },
    { path: "/routine", name: "Daily routine", title: "A daily chess routine · e4c5", picture: "routine", kicker: "Train",
      about: "A little chess every day at your level: an opening line, tactics, a mixed quiz on everything from openings to endgames, and a game against the coach.",
      facts: "A little chess every day", board: example(tile("deflection")) },
    { path: "/analysis", name: "Analysis board", title: "Chess analysis board · e4c5", picture: "analysis", kicker: "Train",
      about: "Move both sides and see the name of the opening, the book moves, the engine's best lines and what the coach thinks of them.",
      facts: "Book moves, engine lines, the coach's view", board: { fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", side: "w", last: ["b8", "c6"], arrows: ["f1b5", "d2d4"] } },
    { path: "/coach", name: "Play the coach", title: "Play chess against a coach · e4c5", picture: "coach", kicker: "Train",
      about: "A game against a coach who plays at your level, and who stops you when a move really matters.",
      facts: "A game at your level", art: "art/champ-jose-capablanca.webp" },
    { path: "/scout", name: "Scout your opponent", title: "Scout your next chess opponent · e4c5", picture: "scout", kicker: "Scout",
      about: "Type the username of your next opponent and see their openings, their results and where they go wrong.",
      facts: "Their openings, their mistakes", board: { ...cover("sicilian-dragon"), side: "w" } },
    { path: "/warmup", name: "Quick warm up", title: "A quick chess warm up before your game · e4c5", picture: "warmup", kicker: "Scout",
      about: "Two minutes before a game: your own biggest mistakes on the board, one by one, and the idea to take along against each.",
      facts: "Your mistakes, before the next game", board: { fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3", side: "b", last: ["d1", "h5"], arrows: ["g7g6"] } },
    { path: "/media", name: "Chess live", title: "Chess live: tournaments and streamers · e4c5", picture: "media", kicker: "Media",
      about: "Tournament boards move by move, and the chess streamers who are on air now.",
      facts: "Tournament boards and streamers", board: { ...cover("rep-qgd"), side: "w" } },
    { path: "/improve", name: "What to improve", title: "What to improve · e4c5", hidden: true },
    { path: "/recap", name: "Your week", title: "Your week · e4c5", hidden: true },
    { path: "/profile", name: "Profile", title: "Profile · e4c5", hidden: true },
    { path: "/stats", name: "Profile", title: "Profile · e4c5", hidden: true },
    { path: "/strategy", name: "Your openings", title: "Your openings · e4c5", hidden: true },
    { path: "/account", name: "Account", title: "Account · e4c5", hidden: true },
    { path: "/settings", name: "Settings", title: "Settings · e4c5", hidden: true },
  ];
  for (const page of main) if (page.hidden) page.about = main[0].about;

  const course = (c) => {
    const text = read(`courses/${c.id}.json`), lines = c.lines.length;
    const page = { path: `/${c.group === "book" ? "books" : "courses"}/${c.id}`, name: c.title, about: line(text.blurb), picture: c.id,
      board: { fen: c.cover, side: c.side }, chapters: text.chapters.map((chapter) => chapter.title) };
    if (c.group === "book") {
      return { ...page, title: `${c.title}, an interactive chess book · e4c5`, kicker: "Interactive book", facts: "Every position on the board", face: face(c) };
    }
    const kind = /endgame/i.test(`${c.kind} ${c.id}`) ? ["Endgame course", "chess endgames"] : c.group === "tactics" ? [c.kind, "chess tactics"]
      : [`Opening for ${sideName(c.side)}`, `chess opening for ${sideName(c.side)}`];
    if (/White|Black/.test(c.title)) kind[1] = "chess opening repertoire";
    return { ...page, title: `${c.title}: ${kind[1]} · e4c5`, kicker: kind[0], facts: `${many(lines, "line")} to learn` };
  };

  const theme = (group, t) => {
    let n = 0;
    for (const [key, held] of Object.entries(packs.packs)) if (key.replace(/-\d\d$/, "") === t.key) n += held;
    const what = { mates: `${count(n)} checkmate puzzles: ${t.name}.`, endgames: `${count(n)} endgame puzzles: ${t.name}.`, openings: `${count(n)} chess puzzles from games with the ${t.name}.` };
    return { path: `/puzzles/${slug(t.name)}`, name: t.name, title: `${t.name}: chess puzzles · e4c5`, picture: `puzzle-${slug(t.name)}`,
      about: `${what[group.id] || `${count(n)} chess puzzles on one theme: ${t.name}.`} They start at your level and get harder as you solve them.`,
      ...(group.id === "openings" ? { kicker: "Chess puzzles", facts: `${count(n)} from real games` } : { kicker: "Chess puzzle", facts: "White to move" }),
      board: example(t, group.id === "openings") };
  };

  // A tactic of the middlegame page: its small position after the move that shows the idea.
  const tactic = (t) => {
    const { fen, me, moves } = t.demo, chess = new Chess(fen);
    let move = null;
    for (const [san, note, draw = []] of moves) {
      move = chess.move(san);
      if (move.color !== me || !note) continue;
      const by = (side) => draw.filter((d) => d.replace("x", "").startsWith(`${side}:`)).map((d) => d.split(":")[1]);
      return { path: `/middlegame/${t.id}`, name: t.name, title: `${t.name}: chess tactics · e4c5`, picture: `tactic-${t.id}`, kicker: "Chess tactic", facts: t.say,
        about: t.course ? `${t.say} A full course: the theory behind it, the openings where it comes up, a famous game and a test.`
          : `${t.say} See it on a board, ${t.classic ? "find it in a famous game, " : ""}then practise it until you spot it by yourself.`,
        board: { fen: chess.fen(), side: me, last: [move.from, move.to], arrows: by(me), theirs: by(me === "w" ? "b" : "w") } };
    }
    throw new Error(`${t.id}: no move with a note`);
  };

  // A pawn structure of the plans page (courses/plans/index.json, made by tools/build_plans.mjs):
  // the position its opening leads to, with the arrows of its plans.
  const plans = read("courses/plans/index.json");
  const plan = (s) => {
    const by = (side) => s.draw.filter((d) => d.replace(/^[xy]/, "").startsWith(`${side}:`)).map((d) => d.split(":")[1].split("#")[0]);
    return { path: `/middlegame/plan-${s.id}`, name: s.name, title: `${s.name}: chess middlegame plans · e4c5`, picture: `plan-${s.id}`, kicker: "Middlegame plan", facts: s.say,
      about: `${s.say} Read the pawns, learn the plans of both sides from ${count(s.games)} games of strong players, follow a famous game, take the test and play it against a bot.`,
      board: { fen: s.fen, side: s.me, arrows: by(s.me), theirs: by(s.me === "w" ? "b" : "w") } };
  };

  // An ending of the endgames page: its first position with the marks of its idea ("Ga1a5", an arrow of yours).
  const ending = (sc) => {
    const win = sc.goal === "win", side = sc.fen.split(" ")[1];
    return { path: `/endgames/${sc.id}`, name: sc.name, title: `${sc.name}: chess endgames · e4c5`, picture: `endgame-${sc.id}`, kicker: "Chess endgame", facts: `${side === "w" ? "White" : "Black"} to move and ${win ? "win" : "draw"}`,
      about: `${line(sc.ideas[0], 125)} See it on a board, then play it out against the engine.`,
      board: { fen: sc.fen, side, arrows: (sc.marks || []).filter((m) => m[0] === "G" && m.length === 5).map((m) => m.slice(1)) } };
  };

  // An opening of the openings page: its position after the moves that make it this opening.
  const opening = (o) => {
    const chess = new Chess(), moves = o.line[0].split(" ").map((san) => chess.move(san)), last = moves.at(-1), mine = last.color === o.side;
    const said = moves.map((m, i) => (i % 2 ? m.san : `${i / 2 + 1}.${m.san}`)).join(" "), arrow = [last.from + last.to];
    return { path: `/openings/${o.id}`, name: o.name, title: `${o.name} (${said}): learn the opening · e4c5`, picture: `opening-${o.id}`, kicker: `Opening for ${sideName(o.side)}`, facts: said,
      about: `Learn ${/^\d/.test(o.name) ? "" : "the "}${o.name} as ${sideName(o.side)}: every line and variation on a board, the ideas behind the moves, three master games, a bot that plays the book, and where your own games left it.`,
      board: { fen: chess.fen(), side: o.side, last: [last.from, last.to], arrows: mine ? arrow : [], theirs: mine ? [] : arrow } };
  };

  // A video lesson: the board of its puzzles.
  const video = (v) => ({ path: `/videos/${v.id}`, name: v.title, title: `${v.title}: chess video lesson · e4c5`, picture: `video-${v.id}`, kicker: "Video lesson", facts: v.by,
    about: `${v.title}, a video lesson by ${v.by} (${v.on}). Then solve puzzles on it at your level. Part ${SERIES.find((s) => s.videos.includes(v)).videos.indexOf(v) + 1} of “${SERIES.find((s) => s.videos.includes(v)).name}”.`,
    board: example(tile(v.pic || v.set)) });

  const all = [...main, ...OPENINGS.map(opening), ...THEMES.map(tactic),
    { path: "/middlegame/plans", name: "Middlegame plans", title: "Chess middlegame plans by pawn structure · e4c5", picture: "plans", kicker: "Learn", facts: "Read the pawns, find the plan",
      about: "What to do when the opening is over: read the pawn structure, find your plan, and see it as arrows and heat maps counted from games of strong players.", board: plan(plans.list[0]).board },
    ...plans.list.map(plan),
    ...SCENARIOS.map(ending), ...VIDEOS.map(video),
    ...courses.map(course), ...themes.flatMap((g) => g.tiles.map((t) => theme(g, t))),
    { path: "/puzzles/mixed", name: "Mixed puzzles", title: "Mixed chess puzzles · e4c5", picture: "puzzles", kicker: "Train", board: example(tile("sacrifice")), facts: main.find((p) => p.path === "/puzzles").facts,
      about: "Chess puzzles from every theme, one after the other. They start at your level and get harder as you solve them." }];
  // Addresses that became part of another page: they show that page, under its own address.
  all.moved = { "/courses": "/openings", "/middlegame/courses": "/middlegame", "/endgames/courses": "/endgames" };
  // about.html is a page of its own, not one of the app's.
  all.about = { path: "/about", name: "About e4c5", title: "About e4c5", picture: "about", kicker: "Chess training", facts: "Made by Sebastian Walonker", board: main[0].board,
    about: "e4c5 analyzes your chess games, finds what costs you points and builds your training around it. Made by Sebastian Walonker." };
  return all;
}
