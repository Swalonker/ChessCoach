// The page of the daily routine (e4c5.org/routine): the step you are at, the coach with your days in a row, and
// the steps of the day as boards. A step that is done shows the board it left; any step can be opened.
//
// Laid out like the Puzzles page, which Sebastian likes (2026-12-25: "the layout of puzzles I really like").
// routine.js decides what comes and keeps the day; app.js starts a step.
//
// Markup (style.css, block "the page of the daily routine"):
//   .rt-now     what comes next: its board, its name and the gold button
//   .rt-coach   the coach's greeting, the week, the switch for the names of the squares
//   .rt-steps   the steps

import { BOOK, GAME, OWN, STAGES, bookPicture, bookSkipped, didToday, greeting, halfWay, linePicture, minutesToday, roundsToday, stepsNow } from "./routine.js?v=20261233z";
import { miniArrow, stillBoard } from "./pieces.js?v=20261233z";
import { streak } from "./courses.js?v=20261233z";

const MINE = "#2e9e5b", HITS = "#c94f4f", SPOT = "#e0b93a";
const FLAME = `<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.6 3.2-1.2 5.1-2.8 6.9C7.6 10.7 6 12.5 6 15.2 6 18.9 8.7 22 12 22s6-3.1 6-6.8c0-2.4-1.1-4.3-2.4-5.6.1 1.5-.4 2.7-1.4 3.4.2-3.9-1-8.5-2.2-11z"/></svg>`;
// What a step looks like before it is done.
export const LOOK = [
  { fen: "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3", side: "w", last: ["f1", "b5"] },
  { fen: "r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1", side: "w", arrow: "d5c7", hits: ["c7e8", "c7a8"] },
  { fen: "8/8/8/4k3/8/4K3/4P3/8 w - - 0 1", side: "w", ring: "e4" },
  { fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", side: "w", arrow: "d1d8" },
  { fen: "8/8/8/8/8/8/8/8 w - - 0 1", side: "w", last: ["c6"], ask: true },
  { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", side: "w" },
  { fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", side: "w", arrow: "h5f7" },
  { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", side: "w" },
];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function board({ fen, side, last, arrow, hits = [], ring, ask }) {
  const over = hits.map((uci) => miniArrow(uci, HITS, side === "b")).join("") + (arrow ? miniArrow(arrow, MINE, side === "b") : "")
    + (ring ? `<circle cx="${"abcdefgh".indexOf(ring[0]) + 0.5}" cy="${8 - ring[1] + 0.5}" r="0.42" fill="none" stroke="${SPOT}" stroke-width="0.12"/>` : "")
    + (ask ? `<text x="2.5" y="2.87" text-anchor="middle" font-size="1" font-weight="700" fill="#2b2117">?</text>` : "");
  return stillBoard(fen, side, last || []) + (over ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${over}</svg>` : "");
}

/**
 * Draws the page. `deps`: { view, newTag, book (todaysBook), skip() leaves today's section of the book out, rounds (the lines of today per stage, adapt.js), opening (todaysOpening), mine (a position of your own mistakes), face (the coach's picture), squares (the switch is on),
 * learns() turns it and says how it stands, go(step) starts a step, again() starts another round }.
 */
export function drawRoutine(deps) {
  const { view, opening, book } = deps, did = didToday(), s = streak();
  const steps = stepsNow(), at = steps.find((i) => !did[i] && !(i === BOOK && bookSkipped())) ?? -1, over = at < 0 || at === GAME, begun = halfWay() > 0;
  const picture = (i) => (did[i] && did[i].fen ? did[i] : i === 0 && opening ? linePicture(opening) : i === OWN && deps.mine ? deps.mine : i === BOOK && book ? bookPicture(book) : LOOK[i]);
  // A stage that is behind gets more than one line today: the day says how many once it has begun, before that your games and your training.
  const rounds = roundsToday() || deps.rounds || [], lines = (i) => (rounds[i] > 1 ? `${rounds[i]} lines` : "");
  const small = (i) => (did[i] ? did[i].word || did[i].name : i === BOOK ? (book ? book.name : "") : i === 0 && opening ? [opening.course.title, lines(i)].filter(Boolean).join(", ") : lines(i));
  const now = at < 0 ? GAME : at, first = now === 0 && opening, reads = now === BOOK && book;

  view.innerHTML = `<div class="rt-page">
    <section class="card rt-now pz-half">
      <button class="pz-next" id="routine-board" tabindex="-1" aria-hidden="true">${board(picture(now))}</button>
      <div class="pz-what"><p class="eyebrow">Daily routine${deps.newTag("routine-tiles")}</p>
        <h2>${first ? esc(opening.course.title) : reads ? esc(book.title) : over ? "Done for today" : STAGES[now]}</h2>
        ${first ? `<p class="pz-level">${esc(opening.line.name)}</p>` : reads ? `<p class="pz-level">${esc(book.name)}</p>` : ""}</div>
      <button class="btn" id="routine-go">${at < 0 ? "Another round" : over ? "Play a game" : reads ? "Read" : begun ? "Continue" : "Start"}</button>
      ${begun || at === GAME || reads ? `<div class="pz-more">${reads ? `<button class="plan-chip" id="routine-skip">Skip</button>` : ""}${begun || at === GAME ? `<button class="plan-chip" id="routine-new">${begun ? "Start over" : "Another round"}</button>` : ""}</div>` : ""}
    </section>
    <section class="card rt-steps">
      <h2>Today</h2>
      <div class="path-tiles">${steps.map((i, k) => `<button class="path-tile${did[i] ? " done" : ""}${i === at ? " next" : ""}" data-step="${i}">
        <span class="path-tile-pic">${board(picture(i))}</span>
        <b><i class="rt-no" aria-hidden="true">${did[i] ? "✓" : k + 1}</i>${STAGES[i]}${did[i] ? `<span class="unseen">, done</span>` : ""}</b>${small(i) ? `<small>${esc(small(i))}</small>` : ""}</button>`).join("")}</div>
    </section>
    <section class="card rt-coach">
      <span class="rt-face"><img src="${deps.face}" alt="Coach" width="328" height="322"></span>
      <div class="routine-say"><p class="walk-say">${esc(begun ? "There you are. Shall we go on?" : over ? "Good work today." : greeting())}</p></div>
      <div class="rt-week${s.today ? " lit" : ""}">${s.count ? `<span class="road-flame">${FLAME}<b>${s.count}</b>${s.count === 1 ? "day" : "days"} in a row</span>` : ""}
        <ol class="streak-week">${s.week.map((w) => `<li class="${w.done ? "done" : ""}${w.today ? " today" : ""}${w.future ? " future" : ""}"><i></i><span>${w.letter}</span></li>`).join("")}</ol></div>
      <button class="switch-row" id="routine-squares" role="switch" aria-checked="${deps.squares}"><span>I'm still learning the squares</span><i></i></button>
    </section>
  </div>`;

  const start = at < 0 ? deps.again : () => deps.go(now), one = (id) => document.getElementById(id);
  one("routine-go").onclick = one("routine-board").onclick = start;
  if (one("routine-new")) one("routine-new").onclick = deps.again;
  if (one("routine-skip")) one("routine-skip").onclick = deps.skip;
  one("routine-squares").onclick = () => one("routine-squares").setAttribute("aria-checked", String(deps.learns()));
  view.querySelector(".rt-steps").onclick = (event) => { const tile = event.target.closest("[data-step]"); if (tile) deps.go(Number(tile.dataset.step)); };
}

/**
 * The study session as a side of the home page: its steps with their minutes, and one button. A row starts its own step.
 * `deps`: { opening, book, mine (as above), shares (adapt.js), why ({ step: what of your games it is about }) }.
 */
export function studySide({ opening, book, mine, shares, why = {} }) {
  const did = didToday(true), steps = stepsNow(true).filter((i) => i !== GAME), { mins, total } = minutesToday(shares);
  const at = steps.find((i) => !did[i] && !(i === BOOK && bookSkipped(true))) ?? -1, begun = halfWay(true) > 0;
  const picture = (i) => (did[i] && did[i].fen ? did[i] : i === 0 && opening ? linePicture(opening) : i === OWN && mine ? mine : i === BOOK && book ? bookPicture(book) : LOOK[i]);
  const small = (i) => (did[i] ? did[i].word || did[i].name : i === BOOK ? book && book.name : i === 0 ? opening && opening.course.title : why[i]) || "";
  return `<div class="card hs-study">
    <div class="hs-head"><h2>${at < 0 ? "Done for today" : "Study session"}</h2><span>${total} min</span></div>
    <ol>${steps.map((i) => `<li><button class="hs-step${did[i] ? " done" : ""}${i === at ? " next" : ""}" data-study="${i}">
      <span class="hs-pic" aria-hidden="true">${board(picture(i))}</span>
      <span class="hs-what"><b>${STAGES[i]}</b>${small(i) ? `<small>${esc(small(i))}</small>` : ""}</span>
      <span class="hs-min">${did[i] ? `✓<span class="unseen"> done</span>` : `${Math.round(mins[i])} min`}</span></button></li>`).join("")}</ol>
    <button class="btn" data-study="go">${at < 0 ? "Another session" : begun ? "Go on" : "Start studying"}</button></div>`;
}
