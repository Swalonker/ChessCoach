// "New" labels for what changed in recent updates.
//
// To mark something new in a release, add one entry to NEW below:
//   id    a short name, never reused (it is what "seen" is stored under)
//   date  the day it went live, YYYY-MM-DD; the label goes away by itself DAYS later
//   title (optional) one short line for the Updates list on the home page
//   view  the page it lives on (a data-view of a #nav button: home, routine,
//         courses, books, endgames, board, coach, quest, scout, strategy, profile, news). That menu item and,
//         for Train pages, the Train tab show "New" until the user opens the page.
// On the page itself, put newTag("<id>") after a heading to label the new part for
// that first visit. Nothing else is needed. A new course: id "course-<course id>" labels its card.
//
// People visiting for the first time see no labels: everything is new to them.

export const NEW = [
  { id: "daily-routine", date: "2026-12-14", view: "routine" },
  { id: "routine-varied", date: "2026-12-14", view: "routine" },
  { id: "routine-again", date: "2026-12-14", view: "routine" },
  { id: "tactics-courses", date: "2026-12-14", view: "courses" },
  { id: "your-repertoire", date: "2026-12-14", view: "courses" },
  { id: "streamers", date: "2026-12-14", view: "news" },
  { id: "style-openings", date: "2026-12-14", view: "courses" },
  { id: "media-player", date: "2026-12-14", view: "news" },
  { id: "quest-campaign", date: "2026-12-14", view: "quest" },
  { id: "quest-time-travel", date: "2026-12-14", view: "quest" },
  { id: "quest-intro", date: "2026-12-14", view: "quest" },
  { id: "quest-london", date: "2026-12-14", view: "quest" },
  { id: "quest-your-level", date: "2026-12-14", view: "quest" },
  { id: "quest-coach-questions", date: "2026-12-14", view: "quest" },
  { id: "quest-era-players", date: "2026-12-15", view: "quest" },
  { id: "routine-opening-steps", date: "2026-12-15", view: "routine" },
  { id: "quest-era-maps", date: "2026-12-15", view: "quest" },
  { id: "routine-hint", date: "2026-12-15", view: "routine" },
  { id: "quest-scenes", date: "2026-12-15", view: "quest" },
  { id: "analysis-board", date: "2026-12-15", view: "board" },
  { id: "course-rep-e5", date: "2026-12-15", view: "courses" },
  { id: "course-rep-scandi", date: "2026-12-15", view: "courses" },
  { id: "course-rep-english", date: "2026-12-15", view: "courses" },
  { id: "course-tactics-mates", date: "2026-12-15", view: "courses" },
  { id: "quest-legend-openings", date: "2026-12-15", view: "quest" },
  { id: "quest-opening-lines", date: "2026-12-15", view: "quest" },
  { id: "quest-face-offs", date: "2026-12-15", view: "quest" },
  { id: "course-rep-ruy", date: "2026-12-16", view: "courses" },
  { id: "quest-greats", date: "2026-12-16", view: "quest" },
  { id: "course-positions", date: "2026-12-16", view: "courses" },
  { id: "quest-coach-why", date: "2026-12-16", view: "quest" },
  { id: "quest-opening-board", date: "2026-12-16", view: "quest" },
  { id: "board-openings", date: "2026-12-16", view: "board" },
  { id: "quest-endgames", date: "2026-12-16", view: "quest" },
  { id: "course-endgame-rooks", date: "2026-12-16", view: "courses" },
  { id: "story-home", date: "2026-12-17", view: "home" },
  { id: "story-off-book", date: "2026-12-17", view: "quest" },
  { id: "punish-mistakes", date: "2026-12-17", view: "courses" , title: "Punish their mistakes: a chapter in every opening course" },
  { id: "story-hint", date: "2026-12-17", view: "quest" },
  { id: "plan-steps", date: "2026-12-17", view: "courses" },
  { id: "story-board-fold", date: "2026-12-17", view: "quest" },
  { id: "story-era-banner", date: "2026-12-17", view: "quest" },
  { id: "story-board-plays", date: "2026-12-17", view: "quest" },
  { id: "course-quiz", date: "2026-12-17", view: "courses" , title: "Opening quizzes on board pictures" },
  { id: "book-principles", date: "2026-12-18", view: "board" , title: "Book principles on the analysis board" },
  { id: "books", date: "2026-12-18", view: "books" , title: "Books: chess classics on a playable board" },
  { id: "course-book-capablanca", date: "2026-12-18", view: "books" },
  { id: "course-book-nimzowitsch", date: "2026-12-18", view: "books" },
  { id: "book-reader", date: "2026-12-19", view: "books" },
  { id: "course-rep-open-sicilian", date: "2026-12-19", view: "courses" , title: "New course: The Open Sicilian" },
  { id: "reply-tree", date: "2026-12-21", view: "courses" , title: "Black's replies: a board for every answer" },
  { id: "spar", date: "2026-12-21", view: "coach" , title: "Spar against your own opponents' openings" },
  { id: "chapter-pictures", date: "2026-12-21", view: "courses" , title: "Course chapters with a board for every line" },
  { id: "board-tree", date: "2026-12-21", view: "board" , title: "Move tree on the analysis board" },
  { id: "review-phases", date: "2026-12-21", view: "home" , title: "Game review shows opening, middlegame and endgame" },
  { id: "course-endgame-five-pawns", date: "2026-12-21", view: "courses" , title: "New course: Five-pawn endings" },
  { id: "review-play", date: "2026-12-21", view: "home" , title: "Try again from any move in a game review" },
  { id: "books-menu", date: "2026-12-19", view: "books" },
  { id: "book-puzzles", date: "2026-12-19", view: "books" },
  { id: "book-nimzowitsch-whole", date: "2026-12-21", view: "books" },
  { id: "book-pages", date: "2026-12-21", view: "books" },
  { id: "course-book-lasker", date: "2026-12-21", view: "books" },
  { id: "recommend", date: "2026-12-21", view: "home" , title: "Recommended for you" },
  { id: "book-move-links", date: "2026-12-21", view: "books" },
  { id: "puzzles-page", date: "2026-12-21", view: "puzzles" , title: "All puzzles on one page" },
  { id: "endgame-library", date: "2026-12-21", view: "endgames" , title: "Endgames: 45 endings to play out" },
  { id: "course-book-staunton", date: "2026-12-21", view: "books" , title: "Ten new books, from Philidor to Lasker" },
  { id: "course-book-philidor", date: "2026-12-21", view: "books" },
  { id: "course-book-capablanca-career", date: "2026-12-21", view: "books" },
  { id: "course-book-mason", date: "2026-12-21", view: "books" },
  { id: "course-book-lasker-manual", date: "2026-12-21", view: "books" },
  { id: "course-book-kling-horwitz", date: "2026-12-21", view: "books" },
  { id: "course-book-steinitz", date: "2026-12-21", view: "books" },
  { id: "book-big-board", date: "2026-12-21", view: "books" },
  { id: "course-book-capablanca-primer", date: "2026-12-21", view: "books" },
  { id: "course-book-mason-principles", date: "2026-12-21", view: "books" },
  { id: "course-book-morphy", date: "2026-12-21", view: "books" },
  { id: "learn-tab", date: "2026-12-21", view: "courses" , title: "Learn and Train menus" },
  { id: "book-diagrams", date: "2026-12-21", view: "books" },
  { id: "book-read-along", date: "2026-12-21", view: "books" , title: "Listen: books read aloud" },
  { id: "book-pictures", date: "2026-12-21", view: "books" },
  { id: "stats-page", date: "2026-12-22", view: "stats" , title: "Stats page" },
  { id: "stats-plan", date: "2026-12-22", view: "stats" },
  { id: "plan-home", date: "2026-12-22", view: "home" , title: "Your plan on the home page" },
  { id: "stats-forecast", date: "2026-12-23", view: "stats", title: "Rating chart: when you started each course, and a forecast" },
  { id: "book-free-play", date: "2026-12-22", view: "books" , title: "Books: play the positions yourself" },
  { id: "book-aids", date: "2026-12-22", view: "books" , title: "Books: board aids you can switch on (attackers, king safety, pins and more)" },
  { id: "book-pace", date: "2026-12-23", view: "books" , title: "Books: the board plays along as you read, at your own reading speed" },
  { id: "faster-site", date: "2026-12-22", view: "home", title: "Faster: the site opens from your phone's own copy" },
  { id: "learn-phases", date: "2026-12-22", view: "middlegame", title: "Learn by phase: Openings, Middlegame, Endgames" },
  { id: "stats-in-profile", date: "2026-12-22", view: "stats", title: "Stats now sits under Profile" },
  { id: "course-tactics-lure", date: "2026-12-23", view: "middlegame", title: "New middlegame tactics: Lure and deflect, Surprise moves" },
  { id: "course-tactics-surprise", date: "2026-12-23", view: "middlegame" },
  { id: "books-listen-all", date: "2026-12-23", view: "books", title: "Listen: every book is read aloud" },
  { id: "book-board-puzzles", date: "2026-12-23", view: "books", title: "My System: puzzles on the board after every chapter" },
  { id: "course-book-endgame", date: "2026-12-23", view: "books", title: "New book: The Endgame Handbook, with puzzles after every chapter" },
  { id: "course-book-plan", date: "2026-12-23", view: "books", title: "New book: What Do I Do Now?" },
];

const DAYS = 21;
const SEEN_KEY = "chess-coach.new-seen";      // { id: "YYYY-MM-DD" }, follows the account
const SINCE_KEY = "chess-coach.new-since";    // first day this device ran the app

const today = () => new Date().toISOString().slice(0, 10);
const read = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (err) { return fallback; }
};
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* private mode */ } };

// Someone who already used the site before labels existed has other chess-coach keys.
// A first visit has none: from then on only later features count as new.
const since = (() => {
  let value = read(SINCE_KEY, "");
  if (!value) {
    let returning = false;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith("chess-coach.") && key !== SEEN_KEY) { returning = true; break; }
      }
    } catch (err) { returning = false; }
    value = returning ? "2000-01-01" : today();
    write(SINCE_KEY, value);
  }
  return value;
})();

const openedNow = new Set();   // opened during this visit: the page keeps its labels until the next one

function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const current = (f) => f.date > since && today() < addDays(f.date, DAYS);
const unseen = (f) => current(f) && !read(SEEN_KEY, {})[f.id];

/** Is any feature on this page still unopened? (menu items, tabs) */
export function viewIsNew(view) {
  return NEW.some((f) => f.view === view && unseen(f));
}

/** The small label for a heading, while the feature is new to this user. */
export function newTag(id) {
  const f = NEW.find((x) => x.id === id);
  if (!f || !current(f)) return "";
  return unseen(f) || openedNow.has(id) ? `<span class="new-tag">New</span>` : "";
}

/** The user opened this page: its features stop being new after this visit. */
export function opened(view) {
  const fresh = NEW.filter((f) => f.view === view && unseen(f));
  if (!fresh.length) return;
  const seen = read(SEEN_KEY, {});
  for (const f of fresh) { seen[f.id] = today(); openedNow.add(f.id); }
  write(SEEN_KEY, seen);
}

/** The Updates list on the home page: entries with a title, newest first. */
export function updates() {
  return NEW.filter((f) => f.title).slice().reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((f) => ({ ...f, fresh: unseen(f) }));
}
