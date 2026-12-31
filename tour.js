// The tour: once for a new account, and again from the Settings page (About). It goes through the site itself: every step
// opens the page behind it, rings its tab, and says in small pictures what is under it. The last step asks where to start.
//   startTour(app)  app: go(view) opens a page, start: { games, lines, road } do what the last step offers,
//                   hasGames, track, done() (closed on the way)
import { boardRow } from "./pieces.js?v=20261233l";

const V = "20261233l";
const BLUE = "#5b9ae0", ORANGE = "#e9963e", GREEN = "#74b37d";
const board = (name, what, fen, marks = [], more = {}) => ({ fen: `${fen} w - - 0 1`, side: "w", marks, word: `<b>${name}</b>${what}`, ...more });
const picture = (name, what, src) => ({ src, name, what });

const MATE = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR", ROAD = "8/4P1k1/4K3/8/8/8/8/8";
const E4C5 = ["rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR", [{ uci: "e2e4", color: BLUE }, { uci: "c7c5", color: ORANGE }]];

// view: the page behind it; at: what the ring goes around, the first of these that is in view.
const STEPS = [
  { view: "home", at: ".main-load, #today-go, #home-button", title: "Your games", tiles: [
    board("Your mistakes become puzzles", "Load your games from Chess.com or Lichess. Where you missed something, you get to find it. The logo brings you back here.", MATE, [{ uci: "h5f7", color: BLUE }]) ] },
  { view: "openings", at: "#learn-tab", title: "Learn", tiles: [
    board("Openings", "The first moves, and why", ...E4C5),
    board("Middlegame", "Tactics and plans", "r3k2r/pp3ppp/2n5/3N4/8/8/PPP2PPP/R3K2R", [{ uci: "d5c7", color: BLUE }, { square: "e8", color: ORANGE }, { square: "a8", color: ORANGE }]),
    board("Endgames", "Few pieces left: how to win", ROAD, [{ uci: "e7e8", color: BLUE }]),
    picture("Books", "The classics, on a board you can play on", "champ-jose-capablanca-s"),
    board("Videos", "Watch a lesson, then solve its puzzles", "8/8/8/4k3/8/2N5/8/6r1", [{ uci: "c3e2", color: BLUE }, { square: "g1", color: ORANGE }]) ] },
  { view: "puzzles", at: "#train-tab", title: "Train", tiles: [
    board("Puzzles, Woodpecker", "Find the best move", "6k1/5ppp/8/8/8/8/5PPP/3R2K1", [{ uci: "d1d8", color: BLUE }]),
    board("Who is winning?", "White, Black or equal", "r4rk1/ppp2ppp/2n5/4p3/4P3/2NQ4/PPP2PPP/R4RK1"),
    board("Learn the squares", "Find e4 without thinking", "8/8/8/8/8/8/8/8", [{ square: "e4", color: ORANGE }]),
    board("Daily routine", "A short session for today", "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R", [], { last: ["f1", "c4"] }),
    board("Analysis board", "Try any move, the engine answers", "rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR", [{ uci: "c2c4", color: GREEN }, { uci: "g1f3", color: BLUE }, { uci: "c1f4", color: BLUE }]),
    picture("Coach", "A game at your level, with help", "ai-coach") ] },
  { view: "road", at: "#quest-tab", title: "Quest", tiles: [
    board("Road to 2000", "What to learn next, step by step, up to a rating of 2000", ROAD, [{ uci: "e7e8", color: BLUE }]),
    picture("Story", "Travel through chess history and learn from every champion", "champ-wilhelm-steinitz") ] },
  { view: "scout", at: "#scout-tab", title: "Scout", tiles: [
    board("Know your opponent", "Type a username and see which openings that player plays and where they go wrong.", "rnbqkbnr/ppp1pppp/8/3p4/3P1B2/8/PPP1PPPP/RN1QKBNR", [{ uci: "c1f4", color: ORANGE }], { side: "b" }),
    board("Quick warm up", "Right before a game: your own biggest mistakes, and the idea against each.", "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR", [{ uci: "g8f6", color: "#c94f4f" }, { uci: "g7g6", color: GREEN }], { side: "b" }) ] },
  { view: "profile", at: '#nav > [data-view="profile"]', title: "Profile", tiles: [
    picture("How you play", "Your rating in every part of the game, your habits, and the champion you play like. It fills up with your games.", "champ-mikhail-tal") ] },
  { view: "news", at: '#nav > [data-view="news"]', title: "Media", tiles: [
    board("Chess live", "Top games move by move, and the streamers who are on now.", "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1", [], { last: ["e8", "g8"] }) ] },
  { view: "home", at: "#home-button", title: "Where do you want to start?" },
];

const tile = (t) => t.src
  ? `<figure><img src="art/${t.src}.webp?v=${V}" width="240" height="240" alt=""><figcaption><b>${t.name}</b>${t.what}</figcaption></figure>`
  : boardRow([t]);
const tiles = (list) => `<div class="tour-tiles n${list.length}">${list.map(tile).join("")}</div>`;
const starts = (hasGames) => tiles([
  board(hasGames ? "Your games" : "Load your games", hasGames ? "Look at your mistakes" : "From Chess.com or Lichess", MATE, [{ uci: "h5f7", color: BLUE }], { act: 'data-start="games"' }),
  board("An opening", "Learn your first lines", ...E4C5, { act: 'data-start="lines"' }),
  board("Road to 2000", "Step by step", ROAD, [{ uci: "e7e8", color: BLUE }], { act: 'data-start="road"' }) ]);

let running = false;

export function startTour(app) {
  if (running) return;
  running = true;
  const el = document.createElement("dialog"), view = document.getElementById("view");
  let i = -1;
  el.className = "tour";
  el.setAttribute("aria-labelledby", "tour-title");
  el.innerHTML = `<div class="tour-ring" aria-hidden="true"></div>
    <div class="card tour-card"><button class="link" data-tour="skip">Skip</button><div class="tour-body" aria-live="polite"></div>
      <div class="tour-dots" aria-hidden="true">${STEPS.map(() => "<i></i>").join("")}</div>
      <div class="tour-foot"><button class="btn quiet" data-tour="back">Back</button><button class="btn" data-tour="next">Next</button></div></div>`;
  const ring = el.querySelector(".tour-ring"), card = el.querySelector(".tour-card"), body = el.querySelector(".tour-body");
  const button = (name) => el.querySelector(`[data-tour="${name}"]`);

  // The ring around the tab; the card under it, or at the bottom of a phone (style.css).
  const place = () => {
    // What the card itself covers on a small phone is no place for the ring.
    const free = (one) => one && one.getClientRects().length && (innerWidth >= 700 && innerHeight > 500 || one.getBoundingClientRect().bottom < card.getBoundingClientRect().top || one.closest("header, #nav"));
    const at = STEPS[i].at.split(", ").map((what) => document.querySelector(what)).find(free);
    ring.hidden = !at;
    if (!at) return;
    const box = at.getBoundingClientRect(), wide = document.documentElement.clientWidth, room = 5;
    Object.assign(ring.style, { left: `${box.left - room}px`, top: `${box.top - room}px`, width: `${box.width + 2 * room}px`, height: `${box.height + 2 * room}px` });
    card.style.setProperty("--left", `${Math.max(12, Math.min(box.left - room, wide - card.offsetWidth - 12))}px`);
    // Under the ring, or over it where there is no room left below.
    const below = box.bottom + 18;
    card.style.setProperty("--top", `${below + card.offsetHeight <= innerHeight - 12 ? below : Math.max(12, box.top - 18 - card.offsetHeight)}px`);
  };
  const show = (n) => {
    const step = STEPS[n], moved = i < 0 || step.view !== STEPS[i].view, last = n === STEPS.length - 1;
    i = n;
    if (moved) { app.go(step.view); window.scrollTo(0, 0); }
    body.innerHTML = `<h2 id="tour-title">${step.title}</h2>${step.tiles ? tiles(step.tiles) : starts(app.hasGames())}`;
    el.querySelectorAll(".tour-dots i").forEach((dot, k) => dot.classList.toggle("on", k === n));
    button("skip").hidden = last;
    button("back").hidden = n === 0;
    button("next").textContent = last ? "Finish" : "Next";
    card.scrollTop = 0;
    place();
  };
  const close = (then) => {
    if (!running) return;
    running = false;
    watcher.disconnect();
    removeEventListener("resize", place);
    removeEventListener("scroll", place);
    removeEventListener("popstate", leave);
    el.close();
    el.remove();
    then();
  };
  const leave = () => close(() => {});                            // the browser's Back: that page stays
  const out = () => { app.track(`tour-left-${i + 1}`); close(app.done); };
  const watcher = new MutationObserver(place);                    // the page behind it is drawn, or drawn again
  const turn = (by) => {
    if (i + by >= STEPS.length) { app.track("tour-finished"); close(app.done); } else if (i + by >= 0) show(i + by);
  };
  el.onclick = (event) => {
    const start = event.target.closest("[data-start]"), pressed = event.target.closest("[data-tour]");
    if (start) { app.track(`tour-start-${start.dataset.start}`); return close(app.start[start.dataset.start]); }
    if (!pressed) return;
    if (pressed.dataset.tour === "skip") out();
    else turn(pressed.dataset.tour === "next" ? 1 : -1);
  };
  el.onkeydown = (event) => {
    if (event.key === "ArrowRight" && i < STEPS.length - 1) turn(1);
    else if (event.key === "ArrowLeft") turn(-1);
  };
  el.oncancel = (event) => { event.preventDefault(); out(); };
  document.body.append(el);
  el.showModal();
  show(0);
  button("next").focus({ preventScroll: true });
  watcher.observe(view, { childList: true });
  addEventListener("resize", place);
  addEventListener("scroll", place, { passive: true });
  addEventListener("popstate", leave);
  app.track("tour");
}
