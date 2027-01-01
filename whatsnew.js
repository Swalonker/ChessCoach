// "New" labels for what changed in recent updates, and the day by day list of
// What's new on the home page.
//
// To mark something new in a release, add one entry to the end of NEW below:
//   id    a short name, never reused (it is what "seen" is stored under)
//   date  the day it went live, YYYY-MM-DD; the label goes away by itself DAYS later
//   view  the page it lives on (a data-view of a #nav button: road, puzzles, woodpecker, drill, winning, squares, routine, openings, courses,
//         middlegame, endgames, books, quest, board, coach, scout, warmup, profile, news; or
//         home). That menu item and the tab it sits in show "New" until the user opens the page.
//   title one short line for What's new, where it is listed under its day. Several entries
//         for one change: give only one of them a title.
// On the page itself, put newTag("<id>") after a heading to label the new part for
// that first visit. Nothing else is needed. A new course: id "course-<course id>" labels its card.
// A change that needs no label (a fix, a new chapter): add a line to ALSO instead.
//
// People visiting for the first time see no labels: everything is new to them.

export const NEW = [
  { id: "daily-routine", date: "2026-12-14", view: "routine", title: "Daily routine: a short session picked for you" },
  { id: "routine-varied", date: "2026-12-14", view: "routine" },
  { id: "routine-again", date: "2026-12-14", view: "routine" },
  { id: "tactics-courses", date: "2026-12-14", view: "middlegame", title: "Four tactics courses" },
  { id: "your-repertoire", date: "2026-12-14", view: "courses", title: "Your repertoire: practice and games for each opening" },
  { id: "streamers", date: "2026-12-14", view: "news", title: "Media: chess streamers who are live now" },
  { id: "style-openings", date: "2026-12-14", view: "courses", title: "Openings that fit how you play" },
  { id: "media-player", date: "2026-12-14", view: "news", title: "Media: watch a live stream on the page" },
  { id: "quest-campaign", date: "2026-12-14", view: "quest" },
  { id: "quest-time-travel", date: "2026-12-14", view: "quest", title: "Story: travel through chess history, era by era" },
  { id: "quest-intro", date: "2026-12-14", view: "quest" },
  { id: "quest-london", date: "2026-12-14", view: "quest" },
  { id: "quest-your-level", date: "2026-12-14", view: "quest" },
  { id: "quest-coach-questions", date: "2026-12-14", view: "quest" },
  { id: "quest-era-players", date: "2026-12-15", view: "quest", title: "Story: every opponent is a player of that era" },
  { id: "routine-opening-steps", date: "2026-12-15", view: "routine", title: "Daily routine: its opening is taught like a course" },
  { id: "quest-era-maps", date: "2026-12-15", view: "quest", title: "Story: a map for every era" },
  { id: "routine-hint", date: "2026-12-15", view: "routine", title: "Daily routine: a hint rings the piece to move" },
  { id: "quest-scenes", date: "2026-12-15", view: "quest", title: "Story: arrival scenes where the champion speaks" },
  { id: "analysis-board", date: "2026-12-15", view: "board", title: "Analysis board: move both sides, with the opening's name" },
  { id: "course-rep-e5", date: "2026-12-15", view: "courses", title: "New courses: 1...e5, the Scandinavian and the English" },
  { id: "course-rep-scandi", date: "2026-12-15", view: "courses" },
  { id: "course-rep-english", date: "2026-12-15", view: "courses" },
  { id: "course-tactics-mates", date: "2026-12-15", view: "middlegame", title: "New course: Checkmate patterns" },
  { id: "quest-legend-openings", date: "2026-12-15", view: "quest" },
  { id: "quest-opening-lines", date: "2026-12-15", view: "quest", title: "Story: opening lessons on every map" },
  { id: "quest-face-offs", date: "2026-12-15", view: "quest" },
  { id: "course-rep-ruy", date: "2026-12-16", view: "courses", title: "New course: The Ruy Lopez" },
  { id: "quest-greats", date: "2026-12-16", view: "quest", title: "Story: learn from the greats, a champion in every era" },
  { id: "course-positions", date: "2026-12-16", view: "courses", title: "Courses: random positions after every line" },
  { id: "quest-coach-why", date: "2026-12-16", view: "quest", title: "Story: the coach says why a move is played" },
  { id: "quest-opening-board", date: "2026-12-16", view: "quest", title: "Story: an opening board you can play on" },
  { id: "board-openings", date: "2026-12-16", view: "board", title: "Analysis board: pick an opening and see its moves" },
  { id: "quest-endgames", date: "2026-12-16", view: "quest", title: "Story: endgame lessons on the path" },
  { id: "course-endgame-rooks", date: "2026-12-16", view: "endgames", title: "New course: Rook endings" },
  { id: "story-home", date: "2026-12-17", view: "home" },
  { id: "story-off-book", date: "2026-12-17", view: "quest", title: "Story: a hint, and ideas for moves outside the book" },
  { id: "punish-mistakes", date: "2026-12-17", view: "courses", title: "Punish their mistakes: a chapter in every opening course" },
  { id: "story-hint", date: "2026-12-17", view: "quest" },
  { id: "plan-steps", date: "2026-12-17", view: "courses", title: "Courses: tick off an opening's plan step by step" },
  { id: "story-board-fold", date: "2026-12-17", view: "quest" },
  { id: "story-era-banner", date: "2026-12-17", view: "quest", title: "Story: a painting for every era" },
  { id: "story-board-plays", date: "2026-12-17", view: "quest", title: "Story: every era open, its opening on a board" },
  { id: "course-quiz", date: "2026-12-17", view: "courses", title: "Opening quizzes on board pictures" },
  { id: "book-principles", date: "2026-12-18", view: "board", title: "Book principles on the analysis board" },
  { id: "books", date: "2026-12-18", view: "books", title: "Books: chess classics on a playable board" },
  { id: "course-book-capablanca", date: "2026-12-18", view: "books" },
  { id: "course-book-nimzowitsch", date: "2026-12-18", view: "books" },
  { id: "book-reader", date: "2026-12-19", view: "books", title: "Books: the examples play on the page as you read" },
  { id: "course-rep-open-sicilian", date: "2026-12-19", view: "courses", title: "New course: The Open Sicilian" },
  { id: "reply-tree", date: "2026-12-21", view: "courses", title: "Black's replies: a board for every answer" },
  { id: "spar", date: "2026-12-21", view: "coach", title: "Spar against your own opponents' openings" },
  { id: "chapter-pictures", date: "2026-12-21", view: "courses", title: "Course chapters with a board for every line" },
  { id: "board-tree", date: "2026-12-21", view: "board", title: "Move tree on the analysis board" },
  { id: "review-phases", date: "2026-12-21", view: "home", title: "Game review shows opening, middlegame and endgame" },
  { id: "course-endgame-five-pawns", date: "2026-12-21", view: "endgames", title: "New course: Five-pawn endings" },
  { id: "review-play", date: "2026-12-21", view: "home", title: "Try again from any move in a game review" },
  { id: "books-menu", date: "2026-12-19", view: "books" },
  { id: "book-puzzles", date: "2026-12-19", view: "books" },
  { id: "book-nimzowitsch-whole", date: "2026-12-21", view: "books", title: "My System: chapter one, every diagram on a board" },
  { id: "book-pages", date: "2026-12-21", view: "books" },
  { id: "course-book-lasker", date: "2026-12-21", view: "books" },
  { id: "recommend", date: "2026-12-21", view: "home", title: "Recommended for you" },
  { id: "book-move-links", date: "2026-12-21", view: "books", title: "Books: tap a move in the text to see it on the board" },
  { id: "puzzles-page", date: "2026-12-21", view: "puzzles", title: "All puzzles on one page" },
  { id: "endgame-library", date: "2026-12-21", view: "endgames", title: "Endgames: 45 endings to play out" },
  { id: "course-book-staunton", date: "2026-12-21", view: "books", title: "Eleven new books, from Philidor to Capablanca" },
  { id: "course-book-philidor", date: "2026-12-21", view: "books" },
  { id: "course-book-capablanca-career", date: "2026-12-21", view: "books" },
  { id: "course-book-mason", date: "2026-12-21", view: "books" },
  { id: "course-book-lasker-manual", date: "2026-12-21", view: "books" },
  { id: "course-book-kling-horwitz", date: "2026-12-21", view: "books" },
  { id: "course-book-steinitz", date: "2026-12-21", view: "books" },
  { id: "book-big-board", date: "2026-12-21", view: "books", title: "Books: pages you turn, with one big board beside them" },
  { id: "course-book-capablanca-primer", date: "2026-12-21", view: "books" },
  { id: "course-book-mason-principles", date: "2026-12-21", view: "books" },
  { id: "course-book-morphy", date: "2026-12-21", view: "books" },
  { id: "learn-tab", date: "2026-12-21", view: "courses", title: "Learn and Train menus" },
  { id: "book-diagrams", date: "2026-12-21", view: "books" },
  { id: "book-read-along", date: "2026-12-21", view: "books", title: "Listen: books read aloud" },
  { id: "book-pictures", date: "2026-12-21", view: "books" },
  { id: "stats-page", date: "2026-12-22", view: "profile", title: "Stats page" },
  { id: "stats-plan", date: "2026-12-22", view: "profile", title: "Stats: a plan for the coming days" },
  { id: "plan-home", date: "2026-12-22", view: "home", title: "Your plan on the home page" },
  { id: "stats-forecast", date: "2026-12-23", view: "profile", title: "Rating chart: your course starts and a forecast" },
  { id: "book-free-play", date: "2026-12-22", view: "books", title: "Books: play the positions yourself" },
  { id: "book-aids", date: "2026-12-22", view: "books", title: "Books: board aids you can switch on" },
  { id: "book-pace", date: "2026-12-23", view: "books", title: "Books: the board plays along as you read" },
  { id: "faster-site", date: "2026-12-22", view: "home", title: "Faster: the site opens from your own copy" },
  { id: "learn-phases", date: "2026-12-22", view: "middlegame", title: "Learn by phase: Openings, Middlegame, Endgames" },
  { id: "stats-in-profile", date: "2026-12-22", view: "profile", title: "Stats now sits under Profile" },
  { id: "course-tactics-lure", date: "2026-12-23", view: "middlegame", title: "New tactics: Lure and deflect, Surprise moves" },
  { id: "course-tactics-surprise", date: "2026-12-23", view: "middlegame" },
  { id: "books-listen-all", date: "2026-12-23", view: "books", title: "Listen: every book is read aloud" },
  { id: "books-essential", date: "2026-12-23", view: "books", title: "Books: an essential collection in reading order" },
  { id: "books-six", date: "2026-12-24", view: "books", title: "Books: Common Sense in Chess and Lasker's Manual join the shelf" },
  { id: "books-voice-moves", date: "2026-12-24", view: "books", title: "Books: the voice says what happens on the board, and what it names lights up" },
  { id: "book-board-puzzles", date: "2026-12-23", view: "books", title: "My System: puzzles after every chapter" },
  { id: "course-book-endgame", date: "2026-12-23", view: "books", title: "New book: The Endgame Handbook, with puzzles after every chapter" },
  { id: "history-scroll", date: "2026-12-23", view: "home", title: "Game history: scroll through all your games" },
  { id: "updates-by-day", date: "2026-12-23", view: "home", title: "What's new, day by day" },
  { id: "lichess-themes", date: "2026-12-23", view: "puzzles", title: "Puzzles: over 200,000 from Lichess, by theme and at your level" },
  { id: "hint-rings", date: "2026-12-23", view: "puzzles", title: "Hints you can see: rings on the pieces" },
  { id: "course-book-plan", date: "2026-12-23", view: "books", title: "New book: What Do I Do Now?" },
  { id: "tactics-path", date: "2026-12-23", view: "middlegame", title: "Middlegame: learn a tactic from its idea, a famous game and your games" },
  { id: "home-screen-app", date: "2026-12-23", view: "home", title: "e4c5 on your home screen: install it from Settings" },
  { id: "openings-path", date: "2026-12-23", view: "openings", title: "Openings: pick one on a board, then learn it in five steps" },
  { id: "endgame-path", date: "2026-12-24", view: "endgames", title: "Endgames: see the idea, play it out, find it in your games" },
  { id: "coach-on-board", date: "2026-12-24", view: "courses", title: "Courses: the coach talks on the board, and The slow Italian is taught idea first" },
  { id: "course-e4-ideas", date: "2026-12-24", view: "courses", title: "1.e4 for White: find every move from its idea" },
  { id: "tactic-course", date: "2026-12-24", view: "middlegame", title: "Middlegame: the discovered attack as a full course, from the theory to your openings" },
  { id: "stats-sites", date: "2026-12-24", view: "profile", title: "Stats: Lichess and Chess.com together, with a rating chart for each" },
  { id: "coach-face", date: "2026-12-24", view: "courses", title: "On your phone the coach steps aside once you have read him: drag his face anywhere on the board, tap it to read again" },
  { id: "profile-import", date: "2026-12-24", view: "profile", title: "Import your games from the Profile menu" },
  { id: "both-sites", date: "2026-12-24", view: "home", title: "You play on Lichess, or on both sites? New games from both accounts arrive every day" },
  { id: "books-board-follows", date: "2026-12-24", view: "books", title: "Books: the board plays the moves by itself as the voice tells them" },
  { id: "road-2000", date: "2026-12-24", view: "road", title: "Road to 2000: what to learn next at your rating" },
  { id: "road-daily", date: "2026-12-25", view: "road", title: "Road to 2000, a day at a time: three steps a day and your days in a row" },
  { id: "review-try", date: "2026-12-24", view: "home", title: "Game review: play your own move on the board and see what it is worth" },
  { id: "fair-play", date: "2026-12-24", view: "home", title: "Game review: the chance your opponent cheated, in this game and their last games, with a report link" },
  { id: "board-paste", date: "2026-12-24", view: "board", title: "Analysis board: paste a game, a position or a link from Lichess or Chess.com" },
  { id: "vibration", date: "2026-12-24", view: "home", title: "Vibration on your phone: tap a move and you feel it. You can switch it off under Settings" },
  { id: "coach-drag", date: "2026-12-25", view: "courses", title: "On your phone: drag the coach's words anywhere, see-through over the board, a tap hides them, a tap brings them back" },
  { id: "course-dragon-ideas", date: "2026-12-25", view: "courses", title: "Accelerated Dragon: find every move from its idea" },
  { id: "course-qgd-ideas", date: "2026-12-25", view: "courses", title: "Nimzo-Indian and QGD: find every move from its idea" },
  { id: "unseen-moves", date: "2026-12-25", view: "courses", title: "Every opening course: they leave the book, you find the answer" },
  { id: "board-share", date: "2026-12-25", view: "board", title: "Analysis board: share your position as a link, or copy it for Lichess and Chess.com" },
  { id: "endgame-classics", date: "2026-12-25", view: "endgames", title: "Endgames: a famous game for every ending, you find the moves" },
  { id: "habits", date: "2026-12-25", view: "puzzles", title: "Your habits: the thinking mistake behind your lost points, with a lesson from your own games" },
  { id: "book-endgame-part3", date: "2026-12-24", view: "books", title: "The Endgame Handbook: eight new chapters, from queen endings to winning a won game" },
  { id: "endgame-tests", date: "2026-12-25", view: "endgames", title: "Endgames: test yourself on boards you have not seen, in all 45 endings" },
  { id: "plans-course", date: "2026-12-25", view: "middlegame", title: "Middlegame plans: what to do when the opening is over, first with the isolated pawn" },
  { id: "squares", date: "2026-12-25", view: "squares", title: "Learn the squares: a name shows, you tap it, half a minute at a time" },
  { id: "tactic-courses-2", date: "2026-12-25", view: "middlegame", title: "Middlegame: all 26 tactics on one page, and full courses on the hanging piece, the trapped piece and the attack on f2 or f7" },
  { id: "books-stockfish", date: "2026-12-25", view: "books", title: "Books: where Stockfish knows a better move, the note under the board says so" },
  { id: "plans-carlsbad", date: "2026-12-25", view: "middlegame", title: "Middlegame plans: the Carlsbad pawns, both sides of your Queen's Gambit" },
  { id: "plans-french", date: "2026-12-25", view: "middlegame", title: "Middlegame plans: the pawn chain, from your French and Caro-Kann Advance" },
  { id: "skill-ratings", date: "2026-12-25", view: "home", title: "Your rating in openings, loose pieces, tactics, plans and endgames, and what to study to improve each" },
  { id: "won-games", date: "2026-12-25", view: "profile", title: "How many of your won games you win, how many bad ones you save, and how often you have time to think" },
  { id: "mixed-run", date: "2026-12-25", view: "home", title: "What to improve: puzzles from Lichess and your games mixed, and every piece explained" },
  { id: "plan-kinds", date: "2026-12-25", view: "home", title: "Your plans, sorted by what they were about: open files, pawn breaks, strong squares, trades, the king and more" },
  { id: "tactic-courses-3", date: "2026-12-25", view: "middlegame", title: "Middlegame: five more full courses, on the fork, the pin, the skewer, the double check and capturing the defender" },
  { id: "plans-maroczy", date: "2026-12-25", view: "middlegame", title: "Middlegame plans: the Maroczy bind, against your Accelerated Dragon" },
  { id: "tactic-courses-4", date: "2026-12-25", view: "middlegame", title: "Middlegame: eight more full courses, on the discovered check, the X-ray attack, deflection, attraction, the sacrifice, clearance, interference and the in-between move" },
  { id: "opening-courses", date: "2026-12-25", view: "openings", title: "Openings: tap one and its course opens, with ideas, master games, your games and play beside it" },
  { id: "tactic-courses-5", date: "2026-12-25", view: "middlegame", title: "Middlegame: a full course for all 26 tactics now, with nine new ones, from the quiet move and zugzwang to the back rank and checkmates" },
  { id: "plans-dragon", date: "2026-12-25", view: "middlegame", title: "Middlegame plans: the Dragon pawns, a race or ...d5 from your Accelerated Dragon" },
  { id: "plans-hole", date: "2026-12-25", view: "middlegame", title: "Middlegame plans: the hole on d5, trade its guards and sit there" },
  { id: "plans-caro", date: "2026-12-25", view: "middlegame", title: "Middlegame plans: the Caro structure, hold d5 and free yourself with ...c5" },
  { id: "plans-nimzo", date: "2026-12-25", view: "middlegame", title: "Middlegame plans: the doubled c-pawns, hunt c4 and shut out his two bishops" },
  { id: "plans-kid", date: "2026-12-25", view: "middlegame", title: "Middlegame plans: the King's Indian chain, your storm against his c5" },
  { id: "plans-italian", date: "2026-12-25", view: "middlegame", title: "Middlegame plans: the quiet Italian, your knight on f5 and the right moment for d4" },
  { id: "who-is-winning", date: "2026-12-25", view: "winning", title: "Who is winning? Look at a board, say it, see why" },
  { id: "routine-quiz", date: "2026-12-25", view: "routine", title: "Daily routine: a mixed quiz at your level, and you can stop and go on later" },
  { id: "profile-stats", date: "2026-12-25", view: "profile", title: "Profile and Stats are one page now, with Import my games, and it fills a computer screen" },
  { id: "profile-slips", date: "2026-12-25", view: "profile", title: "Profile: your inaccuracies, mistakes, misses and blunders, for each part of the game" },
  { id: "openings-bar", date: "2026-12-25", view: "openings", title: "Openings: every course and your repertoire on one page, with a bar to pick by first move and your results" },
  { id: "middlegame-bar", date: "2026-12-25", view: "middlegame", title: "Middlegame: tactics, plans and mixed courses on one page, with a bar to pick a kind and what you missed of it" },
  { id: "books-bar", date: "2026-12-25", view: "books", title: "Books: pick by what they teach" },
  { id: "quest-tab", date: "2026-12-25", view: "road", title: "A new Quest tab, with the Road to 2000 and the Story" },
  { id: "coach-desktop", date: "2026-12-25", view: "coach", title: "Coach: a page made for a computer, with your games as boards" },
  { id: "routine-tiles", date: "2026-12-25", view: "routine", title: "Daily routine: a new look, with today's six steps on boards, in any order you like" },
  { id: "course-rep-scotch", date: "2026-12-25", view: "openings", title: "Eight new openings: Scotch, Vienna, King's Gambit and Catalan for White, Najdorf, Slav, Grünfeld and Dutch for Black" },
  { id: "course-rep-vienna", date: "2026-12-25", view: "openings" },
  { id: "course-rep-najdorf", date: "2026-12-25", view: "openings" },
  { id: "course-rep-slav", date: "2026-12-25", view: "openings" },
  { id: "road-foes", date: "2026-12-25", view: "road", title: "Road to 2000: what your opponents play, and every skill at every stage" },
  { id: "course-rep-kings-gambit", date: "2026-12-25", view: "openings" },
  { id: "course-rep-catalan", date: "2026-12-25", view: "openings" },
  { id: "course-rep-grunfeld", date: "2026-12-25", view: "openings" },
  { id: "course-rep-dutch", date: "2026-12-25", view: "openings" },
  { id: "best-time", date: "2026-12-26", view: "profile", title: "Profile: when you play your best, and which opponents are worth playing" },
  { id: "coach-pick", date: "2026-12-26", view: "coach", title: "Choose your coach: eleven world champions, from Steinitz to Fischer" },
  { id: "changes", date: "2026-12-26", view: "home", title: "See what changed in your games since you trained, and what to try when it does not help" },
  { id: "profile-look", date: "2026-12-26", view: "profile", title: "A new profile page: your rating graphs with a forecast, your games, your stats and insights" },
  { id: "log-in-with", date: "2026-12-26", view: "home", title: "Log in with Google and other accounts you have" },
  { id: "settings-page", date: "2026-12-26", view: "home", title: "Settings have a page of their own, with a search box" },
  { id: "one-plan", date: "2026-12-26", view: "profile", title: "Your plan follows your weakest parts, plans and openings included" },
  { id: "your-week", date: "2026-12-26", view: "home", title: "Home: Onward and Play, and a week of training that changes with what helps you" },
  { id: "recap", date: "2026-12-27", view: "home", title: "Your week, looked back on: what you trained and what your games show" },
  { id: "one-button", date: "2026-12-26", view: "home", title: "Home: one button for today's training, then your game, with your plan and the reason for each step" },
  { id: "gems", date: "2026-12-26", view: "profile", title: "Your brilliant and tricky moves have a sign, in Recent games and in the game review" },
  { id: "profile-look", date: "2026-12-26", view: "profile", title: "Profile: your own cover, a character or your photo, a bio and your favourites" },
  { id: "mid-win", date: "2026-12-27", view: "coach", title: "Middlegames from your own games: play until you are winning" },
  { id: "opening-drill", date: "2026-12-27", view: "drill", title: "Opening drill: pick White or Black and play one opening after another; only the right move plays" },  { id: "openings-drill", date: "2026-12-29", view: "openings", title: "Openings: the move tree stands above the board, an opening is found in any move order, and the Opening drill moved here from Train" },
  { id: "lesson-meter", date: "2026-12-29", view: "openings", title: "Opening lessons: a meter of who is better, and \"5 more moves\" after a move of your own" },
  { id: "opening-levels", date: "2026-12-29", view: "openings", title: "A level for every opening, Beginner to Master; master games open at Club player" },
  { id: "course-rep-vs-caro", date: "2026-12-29", view: "openings", title: "New opening for White: Against the Caro-Kann, with the mistakes Caro-Kann players make most" },
  { id: "routine-book", date: "2026-12-29", view: "routine", title: "Daily routine: it ends with the next section of your book, which you can skip" },
  { id: "book-quiz", date: "2026-12-30", view: "books", title: "Books: a quiz of six questions ends every chapter and opens the next one; the daily routine brings it too" },
  { id: "book-listen", date: "2026-12-30", view: "books", title: "Books: listen while the board plays, step through the moves, ask the coach; the pages are one tap away" },
  { id: "woodpecker", date: "2026-12-30", view: "woodpecker", title: "Woodpecker: one set of puzzles on what your games ask for, solved seven times, faster each round" },
  { id: "home-woodpecker", date: "2026-12-31", view: "woodpecker", title: "Home: slide to the Woodpecker, with a board that counts the days of your rounds" },
  { id: "woodpecker-hint", date: "2026-12-31", view: "woodpecker", title: "Woodpecker: a hint button, and the rating of every puzzle" },
  { id: "woodpecker-again", date: "2027-01-01", view: "woodpecker", title: "Woodpecker: do a puzzle again after a miss or a hint" },
  { id: "appearance", date: "2027-01-01", view: "profile", title: "Profile: choose your board, your pieces, your coach and what the board shows" },
  { id: "videos", date: "2026-12-31", view: "videos", title: "Videos: lessons by chess teachers, each with a drill" },
  { id: "course-book-fischer", date: "2026-12-31", view: "books", title: "New book: Fischer in Sixty Games, told aloud while the board plays" },
  { id: "course-book-every-move", date: "2026-12-31", view: "books", title: "New book: Every Move Has a Reason, eleven whole games read aloud" },
  { id: "course-book-engine", date: "2026-12-31", view: "books", title: "New book: Think Like an Engine" },
  { id: "course-book-attack", date: "2026-12-31", view: "books", title: "New book: Attack on the One-Eyed King, twelve chapters to listen to while the board plays" },
  { id: "warmup", date: "2026-12-30", view: "warmup", title: "Quick warm up, under Scout: your biggest mistakes and the idea against each, right before a game" },
  { id: "coach-hint-top", date: "2026-12-31", view: "coach", title: "Coach games: a hint on every move, with a circle around the pieces of the three best moves" },
  { id: "study-session", date: "2026-12-31", view: "home", title: "Home: slide to a study session of about 45 minutes, with your book, a whole opening lesson and your own mistakes" },
];

// Everything else that changed, for What's new only: [day, page, line]. The lines about the AI
// coach (a last true) show to the accounts that have it.
const ALSO = [
  ["2026-12-31", "winning", "Train menu: \"Who is winning?\" and \"Learn the squares\" now sit together under Quiz"],
  ["2026-12-30", "books", "My System: Nimzowitsch stands at the right of the title bar, so he looks and points at the page"],
  ["2026-12-29", "routine", "Daily quiz: \"What is the idea here?\" on crowded positions (a tactic or a plan), then the moves play out; the \"tap the free piece\" question is gone"],
  ["2026-12-29", "winning", "Who is winning? Four levels, yours from your highest puzzle rating. Hard and Expert: a reason of technique decides, and the endings a strong player knows"],
  ["2026-12-29", "board", "Analysis board: the Open Sicilian is in the list of openings"],
  ["2026-12-28", "coach", "Coach game: one Visual aids button after the game ends, not two"],
  ["2026-12-28", "books", "Books: Capablanca and Lasker have their new plain pictures on the shelf, and Lasker speaks in his two books while the voice reads"],
  ["2026-12-28", "coach", "Your coach: Steinitz, Lasker and Alekhine stand beside their words in a new plain picture too"],
  ["2026-12-28", "coach", "Your coach: Capablanca, Euwe, Botvinnik, Smyslov and Tal stand beside their words in a new plain picture; the cards stay where you choose"],
  ["2026-12-28", "books", "My System: Nimzowitsch has a new portrait and speaks, thinks and points above the book while the voice reads"],
  ["2026-12-28", "books", "Chess Fundamentals: Capablanca stands larger above the book and speaks, points and counts while the voice reads"],
  ["2026-12-28", "drill", "Opening drill: a line you slipped in comes again until you play it in one go"],
  ["2026-12-28", "drill", "Opening drill: choose one opening and go through its variations; the other side is a switch, and the move that starts a variation turns red"],
  ["2026-12-27", "drill", "Opening drill: every variation of your own repertoire, six a round"],
  ["2026-12-27", "routine", "The bar of today's training shows the step you are on as one light bar"],
  ["2026-12-27", "coach", "On a computer your coach is a bigger picture"],
  ["2026-12-27", "profile", "All your older games are analysed in the background while the site is open, the newest first (Settings: Games)"],
  ["2026-12-27", "home", "On a phone: tidier rating tiles, and an iPhone no longer zooms in when you tap a text field"],
  ["2026-12-27", "routine", "Today's training fits itself to you: more of the part you slip in, and what you miss comes back the next day"],
  ["2026-12-27", "profile", "The champion you play like is a bigger picture"],
  ["2026-12-27", "profile", "A tap on a game in your list opens its review at once"],
  ["2026-12-27", "books", "New voices read Chess Fundamentals (the whole book) and part one of My System"],
  ["2026-12-27", "home", "The pieces make a sound when they move, with a small bell on the first move of a game (Settings: Sound)"],
  ["2026-12-27", "profile", "Stats is your play from the outside, Insights looks inside your games: the cards are sorted again"],
  ["2026-12-27", "coach", "Your coach is always his whole square picture, never a round cut"],
  ["2026-12-26", "profile", "Brilliant and tricky signs: every one of your games is checked, and a few more good sacrifices count"],
  ["2026-12-26", "home", "Settings, Account: the frames sit right again"],
  ["2026-12-26", "profile", "The champions show as their whole cards, and no head is cut"],
  ["2026-12-26", "profile", "A little flag beside your country, and beside the players you met"],
  ["2026-12-26", "profile", "Import your games at the top of your profile"],
  ["2026-12-26", "profile", "Insights: your games first, then when you play your best"],
  ["2026-12-26", "home", "The site opens on your home page, also on the first visit of the day"],
  ["2026-12-26", "coach", "Your coach is always a champion now: Capablanca, until you choose another"],
  ["2026-12-26", "home", "A tour of the site: Show me around, in Settings under About"],
  ["2026-12-26", "home", "The colours and the headings are the old ones again"],
  ["2026-12-26", "profile", "Insights: who is worth playing stands beside where your points go"],
  ["2026-12-26", "home", "Try puzzles, a lesson, a game and your own games before you make an account"],
  ["2026-12-26", "profile", "Importing your games from Lichess works again"],
  ["2026-12-26", "home", "Settings: move the pieces by tapping squares, by dragging, or both"],
  ["2026-12-26", "profile", "Your rating chart shows every speed you play: rapid, blitz and bullet, each on its own line"],
  ["2026-12-26", "profile", "Your profile has your own picture, your name, your country and a few words about you"],
  ["2026-12-26", "home", "A free account keeps your games and progress, and opens every lesson, puzzle, book and game"],
  ["2026-12-25", "squares", "Learn the squares: no letters and numbers beside the board any more, they gave the answer away"],
  ["2026-12-25", "courses", "Courses: a small red circle on the move that makes the line, then you play the whole line, single positions, and the whole line again"],
  ["2026-12-25", "endgames", "Endgames: every kind lists its courses and books, and on a computer you choose the ending on the big board"],
  ["2026-12-25", "courses", "On a computer the coach talks in the box beside the board again, on every page: his bubble on the board is for your phone"],
  ["2026-12-25", "books", "Books: the letters a to h and the numbers 1 to 8 stand beside every board"],
  ["2026-12-25", "books", "My System and Lasker's Manual: a few wrong boards and moves now match the printed book"],
  ["2026-12-25", "board", "Analysis board on a phone: the button for the visual aids is no longer half hidden"],
  ["2026-12-25", "courses", "Lesson boards with far fewer arrows and rings, and only for what the coach names"],
  ["2026-12-24", "books", "Books: a square turns red when the voice says it, not before, and the board shows far fewer arrows"],
  ["2026-12-24", "puzzles", "Puzzles go on only with the best move, and Play the solution plays best moves only"],
  ["2026-12-24", "home", "e4c5 on your Android home screen: share a game with it from the Lichess or Chess.com app, and its review opens"],
  ["2026-12-24", "home", "Game review on a phone: the board stays in view while you read on, and a move you tap shows on it at once"],
  ["2026-12-24", "home", "Your game history says where each game was played, if you play on Lichess and on Chess.com"],
  ["2026-12-24", "home", "Type the link of a game where your username goes, from Lichess or Chess.com, and its review opens"],
  ["2026-12-24", "home", "From a review one tap brings you to that game on Lichess, at the same move, or on Chess.com"],
  ["2026-12-24", "home", "Lichess ratings are counted as Lichess ratings: in the ladder, the courses picked for you and the reviews"],
  ["2026-12-24", "home", "Loading games from Lichess: you see how many are in, and a name from the other site is found there"],
  ["2026-12-24", "puzzles", "Your puzzles start at your puzzle rating on Lichess"],
  ["2026-12-24", "", "On a computer: the arrow keys step through every board, and the space bar goes on to the next puzzle"],
  ["2026-12-24", "quest", "Story: the card of a lesson stands beside the map on a computer and covers nothing of it"],
  ["2026-12-24", "", "Bigger boards on every computer: the page grows with your screen, and the logo, the tabs and the buttons share one row"],
  ["2026-12-24", "quest", "Story on a computer: every scene is one big picture, with the words beside it"],
  ["2026-12-24", "home", "Logged in: the home page opens at once, and Back from a game brings you to that game again"],
  ["2026-12-24", "home", "Game history on a phone: room for the names, with the puzzles under the accuracy"],
  ["2026-12-24", "", "A double tap on a button counts once: after Next puzzle it no longer shows you the answer of the next one"],
  ["2026-12-24", "puzzles", "A wrong move in a puzzle says why: your move and the answer to it stand on the board until you touch it"],
  ["2026-12-24", "puzzles", "After every puzzle, your own or from Lichess: play the solution on the board move by move, and your own move too"],
  ["2026-12-24", "courses", "Courses, books and the Story say what is wrong with a move too, and one that is just as good as the line's is called that"],
  ["2026-12-24", "home", "Game review: tap After or Better under a slip, and the board plays that line move by move"],
  ["2026-12-24", "home", "Game review: it opens at once, for the games you import from now on and for a game against the coach"],
  ["2026-12-24", "home", "Game review: Stockfish names the best moves and the mistakes, the same ones as in your puzzles and your game history"],
  ["2026-12-24", "home", "Game review on a phone: what went wrong stands in view under the board while you go through the moves"],
  ["2026-12-24", "home", "Game review: every slip says what it cost or gave away, such as You miss the chance to win a knight, or Your queen comes out while three knights and bishops still wait at home"],
  ["2026-12-24", "puzzles", "The coach's words about a position are checked against the board: loose pieces, forks, pins and threats"],
  ["2026-12-24", "puzzles", "Weak spots: captures you did not make and not taking back have their own place"],
  ["2026-12-24", "puzzles", "Your best move: the one that wins the most by force, and why"],
  ["2026-12-24", "", "Look around the whole site while your games are being analysed"],
  ["2026-12-24", "", "First visit: your first own puzzle is there a second or two after you load your games, from a PGN file too"],
  ["2026-12-24", "", "On a phone on its side every page is as wide as the screen: one low row of tabs, boards with their words beside them"],
  ["2026-12-24", "books", "Books on a phone on its side: the board, its moves and the page in one view"],
  ["2026-12-24", "books", "Books on a computer: the whole shelf in one view"],
  ["2026-12-24", "", "Turn your phone on its side: the whole board stays in view, with the words and the buttons beside it"],
  ["2026-12-24", "", "On a phone the screen stays on while you think about a move"],
  ["2026-12-24", "", "Import: a PGN file from any chess program, also a game without names"],
  ["2026-12-24", "", "On an older iPhone or iPad the boards show their pieces again, and Openings opens"],
  ["2026-12-24", "", "Back brings you to the place on a page where you were, not to its top"],
  ["2026-12-24", "coach", "Leave a game any time, against the coach or out of a review: it waits for you on the Coach page"],
  ["2026-12-24", "coach", "Resign asks once more, so one wrong tap no longer ends your game"],
  ["2026-12-24", "board", "Analysis board: Reset can be undone"],
  ["2026-12-24", "account", "Changed your username on one device? The others show it too now"],
  ["2026-12-24", "coach", "After a game: your key moments as small boards, and a tap opens the review at that move"],
  ["2026-12-24", "quest", "Story: every line of an opening is a small board now, and a tap makes it big"],
  ["2026-12-24", "quest", "Story games on a phone: both clocks stay in view"],
  ["2026-12-24", "", "The small signs in the buttons are the site's own now, the same on every phone"],
  ["2026-12-24", "scout", "Small boards on a phone: the moves stand on one row that slides along"],
  ["2026-12-24", "puzzles", "While your game plays up to a puzzle, one button says so and skips it"],
  ["2026-12-24", "puzzles", "Weak spots: tidier on a phone, the three weakest side by side on a computer"],
  ["2026-12-24", "puzzles", "The puzzles you missed stand at the end as small boards, with a button to try them again"],
  ["2026-12-24", "courses", "A lesson and a quiz end with boards: the lines you learned, the questions you missed"],
  ["2026-12-24", "", "An open tab, and the app on your phone, get the newest version by themselves"],
  ["2026-12-24", "board", "Analysis board on a computer: board, coach and engine in one view"],
  ["2026-12-24", "news", "Media on a computer: who else is live stands under the stream"],
  ["2026-12-24", "profile", "Profile on a computer: cards in pairs, nothing behind a button"],
  ["2026-12-24", "profile", "Stats: an example to look at before you log in"],
  ["2026-12-23", "openings", "Openings: a mistake you repeat is one card, with how often you made it"],
  ["2026-12-23", "openings", "Openings on a phone: the coach's words stay in view in master games"],
  ["2026-12-23", "", "Quicker after a tap: courses, lessons and the analysis board"],
  ["2026-12-23", "", "Easier with a screen reader: every page has its heading, every game its button"],
  ["2026-12-23", "", "Links open at once: a course, a book or a puzzle"],
  ["2026-12-23", "courses", "Courses you opened before work without internet"],
  ["2026-12-23", "", "Share a page: its link shows a board and a title"],
  ["2026-12-23", "books", "Books open faster, and their chapters almost at once"],
  ["2026-12-23", "", "Faster on a phone: the first page, and every page with many games"],
  ["2026-12-23", "home", "Loading many games: up to ten times faster"],
  ["2026-12-23", "board", "Analysis board: the whole board in view on a small phone"],
  ["2026-12-23", "", "Small buttons are easier to hit on a phone"],
  ["2026-12-23", "books", "My System: every chapter, up to the Postscript"],
  ["2026-12-23", "home", "The e4c5 logo takes you home"],
  ["2026-12-23", "puzzles", "A pawn that promotes can become a knight, rook or bishop"],
  ["2026-12-23", "", "First visit: a puzzle from your own game within seconds"],
  ["2026-12-23", "courses", "On a phone: the coach speaks right under the board"],
  ["2026-12-23", "", "On a computer: the tabs stay put, boards and text line up"],
  ["2026-12-22", "home", "What's new on the home page"],
  ["2026-12-22", "courses", "Lessons on a phone: the coach's words stay in view"],
  ["2026-12-22", "books", "My System: chapters 2 and 3"],
  ["2026-12-22", "books", "Books: puzzles after a section"],
  ["2026-12-21", "home", "A compact home page, your games first"],
  ["2026-12-21", "home", "Game review: the better line opens under a slip"],
  ["2026-12-21", "home", "The review bot plays at your opponent's real rating"],
  ["2026-12-21", "home", "Import remembers your username for each site"],
  ["2026-12-21", "home", "Every page has an address, and Back works"],
  ["2026-12-19", "books", "My System: chapter one on a playable board"],
  ["2026-12-19", "home", "What went well: your best moment on a board"],
  ["2026-12-18", "courses", "The coach asks the quiz question himself"],
  ["2026-12-18", "courses", "Lessons: take back your last move"],
  ["2026-12-14", "courses", "Courses: the whole line from memory, and what-if moves"],
  ["2026-12-14", "coach", "One coach on screen, and a red ring for danger"],
  ["2026-12-14", "home", "New labels show what changed"],
  ["2026-12-13", "courses", "Eight repertoire courses, from 1.e4 to the King's Indian"],
  ["2026-12-13", "courses", "Courses: typical mistakes, ideas and plans"],
  ["2026-12-13", "courses", "A streak for your courses"],
  ["2026-12-13", "quest", "Story: meet the world champions"],
  ["2026-12-13", "profile", "You play like: the champion closest to your style"],
  ["2026-12-13", "coach", "A bigger coach who speaks in bubbles"],
  ["2026-12-13", "courses", "Ask the AI coach during a course", true],
  ["2026-12-12", "courses", "Courses: learn a line, then review it on the right day"],
  ["2026-12-12", "scout", "Scout: an opponent's openings and mistakes"],
  ["2026-12-12", "home", "Stockfish 19 checks your games"],
  ["2026-12-12", "puzzles", "Drop-in run: set the puzzle level"],
  ["2026-12-12", "home", "Calmer animations"],
  ["2026-12-12", "coach", "A new portrait for the coach"],
  ["2026-12-12", "home", "The AI coach in game reviews", true],
  ["2026-12-12", "coach", "The AI coach draws arrows and teaches ideas", true],
  ["2026-12-11", "coach", "Cut your own puzzles from Coach games"],
  ["2026-12-11", "puzzles", "Weak spots: Lichess puzzles at your rating"],
  ["2026-12-11", "coach", "Coach games: a hint you see on the board"],
  ["2026-12-11", "home", "Less text across the site"],
  ["2026-12-11", "coach", "Ask the AI coach during a game", true],
  ["2026-12-10", "account", "Accounts: your games follow you to every device"],
  ["2026-12-10", "home", "Full game review, every move labelled"],
  ["2026-12-10", "home", "Replay your games, with a puzzle at each mistake"],
  ["2026-12-10", "coach", "Play the coach, who steps in at crucial moments"],
  ["2026-12-10", "coach", "Visual aids on the board"],
  ["2026-12-10", "puzzles", "Weak spots: your mistakes by kind"],
  ["2026-12-10", "puzzles", "Drop-in run: pick your opening, middlegame and endgame"],
  ["2026-12-10", "news", "You vs the top board: your bot against theirs"],
  ["2026-12-10", "home", "Captured pieces beside every board"],
  ["2026-12-10", "home", "A new logo: 1.e4 c5"],
  ["2026-12-09", "puzzles", "Drop-in run: from the opening to the endgame in one game"],
  ["2026-12-09", "home", "Options menu"],
  ["2026-12-08", "home", "A morning greeting with your good moves"],
  ["2026-12-08", "puzzles", "Favourite puzzles"],
  ["2026-12-08", "puzzles", "Solutions that say why a move is good"],
  ["2026-12-08", "endgames", "Endings to practise against the engine"],
  ["2026-12-08", "news", "Media: the top games on a live board"],
  ["2026-12-06", "home", "e4c5.org goes online"],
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

/** What's new, day by day, newest first: [{ date, items: [{ title, view }], fresh }]; fresh: something
    in it still has its "New" label. `ai`: this account has the AI coach. */
export function updateDays(ai = false) {
  const days = new Map();
  const put = (date, title, view, fresh) => {
    if (!days.has(date)) days.set(date, { date, items: [], fresh: false });
    const day = days.get(date);
    day.items.push({ title, view });
    day.fresh = day.fresh || fresh;
  };
  // The page with this list is the home page, so what is new on it has just been marked as seen.
  for (const f of NEW.slice().reverse()) if (f.title) put(f.date, f.title, f.view, unseen(f) || (f.view === "home" && openedNow.has(f.id)));
  for (const [date, view, title, needsAi] of ALSO) if (ai || !needsAi) put(date, title, view, false);
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}
