// The books of the site and who teaches them: the name and the portrait (`face`) that speak
// in the coach's place, and where the text comes from. A course says which with `teacher`.
// `poses`: square pictures of the author in the same clothes and place (art/poses/<name>/<file>.webp), which
// take turns in the book's title bar while the voice reads: `rest` mouth closed, `talk` speaking,
// `count` two fingers, `rule` a raised finger while he states a principle, `board` pointing at the board,
// `you` pointing at the reader, `idle` for a long pause. `side: "right"` puts him at the right end of the bar, for pictures that look and point to the left. Only `rest` and `talk` are needed.
// The build tools load this file in Node: nothing of the browser in here.

export const BOOKS = {
  coach: { author: "e4c5", name: "The coach", face: "art/coach-s.webp", title: "The Endgame Handbook", year: 2026, source: "Written for e4c5.org" },
  capablanca: { author: "Capablanca", name: "José Capablanca", face: "art/poses/capablanca/rest.webp", poses: { dir: "art/poses/capablanca", rest: "rest", talk: ["open"], count: "two", board: "board", you: "you", idle: "tie" }, title: "Chess Fundamentals", year: 1921, source: "Project Gutenberg ebook 33870 (public domain)" },
  nimzowitsch: { author: "Nimzowitsch", name: "Aron Nimzowitsch", face: "art/poses/nimzowitsch/rest.webp", poses: { dir: "art/poses/nimzowitsch", side: "right", rest: "rest", talk: ["talk"], rule: "rule", board: "board", you: "you", idle: "think" }, title: "My System", year: 1925, source: "Mein System (Berlin 1925), public domain: the author died in 1935" },
  lasker: { author: "Lasker", name: "Emanuel Lasker", face: "art/poses/lasker/rest.webp", poses: { dir: "art/poses/lasker", rest: "rest", talk: ["talk"], you: "you", idle: "think" }, title: "Common Sense in Chess", year: 1896, source: "Common Sense in Chess (London 1896), public domain: the author died in 1941" },
  staunton: { author: "Staunton", name: "Howard Staunton", face: "art/teacher-howard-staunton-s.webp", title: "The Blue Book of Chess", year: 1910, source: "The Blue Book of Chess (Philadelphia 1910, Project Gutenberg ebook 16377), public domain: Staunton died in 1874" },
  philidor: { author: "Philidor", name: "François-André Philidor", face: "art/teacher-philidor-s.webp", title: "Analysis of Chess", year: 1749, source: "Analysis of Chess in Studies of Chess (London 1803, Project Gutenberg ebook 78804), public domain: the author died in 1795" },
  klinghorwitz: { author: "Kling & Horwitz", name: "Kling and Horwitz", face: "art/teacher-kling-horwitz-s.webp", title: "Chess Studies", year: 1851, source: "Chess Studies; or, Endings of Games (London 1851), public domain: Josef Kling died in 1876, Bernhard Horwitz in 1885" },
  steinitz: { author: "Steinitz", name: "Wilhelm Steinitz", face: "art/poses/steinitz/rest.webp", poses: { dir: "art/poses/steinitz", rest: "rest", talk: ["talk"], rule: "rule", idle: "think" }, title: "The Modern Chess Instructor", year: 1889, source: "The Modern Chess Instructor, Part I (New York 1889), public domain: the author died in 1900" },
  mason: { author: "Mason", name: "James Mason", face: "art/teacher-james-mason-s.webp", title: "The Art of Chess", year: 1895, source: "The Art of Chess (London 1895), public domain: the author died in 1905" },
  morphy: { author: "Morphy", name: "Paul Morphy", face: "art/teacher-paul-morphy-s.webp", title: "Morphy's Games of Chess", year: 1860, source: "Morphy's Games of Chess, notes by J. Löwenthal (London 1860), public domain: Morphy died in 1884, Löwenthal in 1876" },
  e4c5: { author: "e4c5.org", name: "e4c5.org", face: "art/coach-s.webp", title: "What Do I Do Now?", year: 2026, source: "written for e4c5.org; the games are facts from the public record" },
  attack: { author: "e4c5.org", name: "The coach", face: "art/coach-s.webp", title: "Attack on the One-Eyed King", year: 2026, source: "written for e4c5.org; the games are facts from the public record" },
  engine: { author: "e4c5.org", name: "e4c5.org", face: "art/coach-s.webp", title: "Think Like an Engine", year: 2026, source: "written for e4c5.org; checked with Stockfish 19; the games are facts from the public record" },
  fischer60: { author: "e4c5.org", name: "e4c5.org", face: "art/coach-s.webp", title: "Fischer in Sixty Games", year: 2026, source: "written for e4c5.org; the games are facts from the public record" },
  reasons: { author: "e4c5.org", name: "e4c5.org", face: "art/coach-s.webp", title: "Every Move Has a Reason", year: 2026, source: "written for e4c5.org; the games are facts from the public record" },
};
