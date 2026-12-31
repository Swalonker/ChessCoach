// The videos of the Videos page (Learn menu, e4c5.org/videos): real lessons by chess teachers, played from their own
// place on YouTube, each with a drill of the site behind it (Sebastian, 2026-12-30: "I need there to be videos with the
// drills as well", and about his games: "how you can look at each move like you're looking at a new puzzle").
//
//   id      the end of its address; yt: the video on YouTube
//   title   as its maker calls it, without the name of the series; by: who teaches, on: the channel
//   set     the puzzles of its drill (puzzles/themes.json, or "mixed": you are not told what to look for)
//   pic     the theme whose board stands for it, when that is not `set`
//   theme   its page on Learn > Middlegame (tacticsdata.js); the ones you missed in your own games join the drill
//
// Every one was checked in the video library of lichess.org (lichess.org/video/<yt>), which names its maker and what
// it is about. A new video: a line here, then node tools/build_pages.mjs, share_pictures.mjs, build_pages.mjs.
export const SERIES = [
  { id: "every-move", name: "Every move is a puzzle", videos: [
    { id: "when-to-look", yt: "uIVjIxjr2F4", title: "When to look for tactics", by: "IM Alex Astaneh", on: "Chessfactor", set: "mixed", pic: "sacrifice" },
    { id: "signs-of-a-tactic", yt: "Jf87lQByoa4", title: "Key characteristics of tactics", by: "IM Alex Astaneh", on: "Chessfactor", set: "mixed", pic: "exposedKing" },
    { id: "tactical-awareness", yt: "fzGKPxJ5NYI", title: "How is your tactical awareness?", by: "Jerry", on: "ChessNetwork", set: "capturingDefender", theme: "defender" },
    { id: "chess-thinking", yt: "KxdZxKkdmHA", title: "An introduction to chess thinking", by: "Jerry", on: "ChessNetwork", set: "mixed", pic: "quietMove" },
    { id: "undefended-pieces", yt: "Ao9iOeK_jvU", title: "Undefended pieces", by: "IM John Bartholomew", on: "John Bartholomew", set: "hangingPiece", theme: "hanging" },
    { id: "checks-captures-threats", yt: "K_-Yt2NxTU4", title: "Checks, captures and threats", by: "IM Alex Astaneh", on: "Chessfactor", set: "mateIn2" },
    { id: "blunder-less", yt: "AYy2A6HIcU0", title: "How to blunder less", by: "IM Kostya Kavutskiy", on: "Chessfactor", set: "defensiveMove", theme: "defence" },
  ], read: [
    { title: "Puzzles vs. games", by: "CheckRaiseMate, Lichess", url: "https://lichess.org/@/CheckRaiseMate/blog/puzzles-vs-games/qMxdf3sp" },
    { title: "Spotting and avoiding tactics", by: "Dan Heisman, Chess.com", url: "https://www.chess.com/blog/danheisman/spotting-and-avoiding-tactics" },
  ] },
  { id: "tactics", name: "Middlegame tactics", videos: [
    { id: "forks", yt: "mbiR0tcdqBY", title: "Fork tactics", by: "IM Alex Astaneh", on: "Chessfactor", set: "fork", theme: "fork" },
    { id: "pins", yt: "VjwSudAqLn8", title: "The 4 most important pins", by: "IM Alex Astaneh", on: "Chessfactor", set: "pin", theme: "pin" },
    { id: "skewers", yt: "ZexQ1kow1MM", title: "The absolute and relative skewer", by: "IM Alex Astaneh", on: "Chessfactor", set: "skewer", theme: "skewer" },
    { id: "discovered-attacks", yt: "nMADfn1scbI", title: "Threats with the discovered attack", by: "IM Alex Astaneh", on: "Chessfactor", set: "discoveredAttack", theme: "discovered" },
    { id: "double-check", yt: "yaYdP9av-qU", title: "Force the king to run: double check", by: "IM Alex Astaneh", on: "Chessfactor", set: "doubleCheck", theme: "doublecheck" },
    { id: "deflection", yt: "ppoYhW9xhyc", title: "Win games with deflection", by: "IM Kostya Kavutskiy", on: "Chessfactor", set: "deflection", theme: "deflect" },
    { id: "decoy", yt: "fRKLAJ0YF-s", title: "Trap your opponent with a decoy", by: "IM Kostya Kavutskiy", on: "Chessfactor", set: "attraction", theme: "lure" },
    { id: "back-rank", yt: "spMQR31h0-0", title: "Back-rank combinations", by: "IM Kostya Kavutskiy", on: "Chessfactor", set: "backRankMate", theme: "backrank" },
    { id: "greek-gift", yt: "ndt60qkWfZ4", title: "The Greek gift sacrifice", by: "IM Kostya Kavutskiy", on: "Chessfactor", set: "kingsideAttack", theme: "kingside" },
  ] },
];
export const VIDEOS = SERIES.flatMap((s) => s.videos);
