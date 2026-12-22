// "New" labels for what changed in recent updates.
//
// To mark something new in a release, add one entry to NEW below:
//   id    a short name, never reused (it is what "seen" is stored under)
//   date  the day it went live, YYYY-MM-DD; the label goes away by itself DAYS later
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
  { id: "punish-mistakes", date: "2026-12-17", view: "courses" },
  { id: "story-hint", date: "2026-12-17", view: "quest" },
  { id: "plan-steps", date: "2026-12-17", view: "courses" },
  { id: "story-board-fold", date: "2026-12-17", view: "quest" },
  { id: "story-era-banner", date: "2026-12-17", view: "quest" },
  { id: "story-board-plays", date: "2026-12-17", view: "quest" },
  { id: "course-quiz", date: "2026-12-17", view: "courses" },
  { id: "book-principles", date: "2026-12-18", view: "board" },
  { id: "books", date: "2026-12-18", view: "books" },
  { id: "course-book-capablanca", date: "2026-12-18", view: "books" },
  { id: "course-book-nimzowitsch", date: "2026-12-18", view: "books" },
  { id: "book-reader", date: "2026-12-19", view: "books" },
  { id: "course-rep-open-sicilian", date: "2026-12-19", view: "courses" },
  { id: "reply-tree", date: "2026-12-21", view: "courses" },
  { id: "spar", date: "2026-12-21", view: "coach" },
  { id: "chapter-pictures", date: "2026-12-21", view: "courses" },
  { id: "board-tree", date: "2026-12-21", view: "board" },
  { id: "review-phases", date: "2026-12-21", view: "home" },
  { id: "course-endgame-five-pawns", date: "2026-12-21", view: "courses" },
  { id: "review-play", date: "2026-12-21", view: "home" },
  { id: "books-menu", date: "2026-12-19", view: "books" },
  { id: "book-puzzles", date: "2026-12-19", view: "books" },
  { id: "book-nimzowitsch-whole", date: "2026-12-21", view: "books" },
  { id: "book-pages", date: "2026-12-21", view: "books" },
  { id: "course-book-lasker", date: "2026-12-21", view: "books" },
  { id: "recommend", date: "2026-12-21", view: "home" },
  { id: "book-move-links", date: "2026-12-21", view: "books" },
  { id: "puzzles-page", date: "2026-12-21", view: "puzzles" },
  { id: "endgame-library", date: "2026-12-21", view: "endgames" },
  { id: "course-book-staunton", date: "2026-12-21", view: "books" },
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
  { id: "learn-tab", date: "2026-12-21", view: "courses" },
  { id: "book-diagrams", date: "2026-12-21", view: "books" },
  { id: "book-read-along", date: "2026-12-21", view: "books" },
  { id: "book-pictures", date: "2026-12-21", view: "books" },
  { id: "stats-page", date: "2026-12-22", view: "stats" },
  { id: "stats-plan", date: "2026-12-22", view: "stats" },
  { id: "plan-home", date: "2026-12-22", view: "home" },
  { id: "book-free-play", date: "2026-12-22", view: "books" },
  { id: "book-page-turn", date: "2026-12-22", view: "books" },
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
