// Bumped on each release, with the ?v= on every import, so browsers load the new files.
const VERSION = "2026.12.34a";
// The stylesheet carries the same version as the code, so a phone never pairs
// new code with an old cached style.css.
{
  const sheet = document.querySelector('link[rel="stylesheet"][href^="style.css"]');
  const want = `style.css?v=${VERSION.replace(/\./g, "")}`;
  if (sheet && sheet.getAttribute("href") !== want) sheet.setAttribute("href", want);
}

// Chess Coach, artifact version. Everything runs in the browser: the engine
// (Stockfish as WebAssembly), the analysis, the coach and the training sessions.

// First, so it sees the storage as the last visit left it.
import { GEMS, gemSays } from "./gems.js?v=20261234a";
import { logAttempt } from "./traininglog.js?v=20261234a";
import { viewIsNew, newTag, opened as openedView, updateDays } from "./whatsnew.js?v=20261234a";
import * as asApp from "./install.js?v=20261234a";
import { firstStep, setSounds, sounds } from "./firststep.js?v=20261234a";
import { buzz, feels, seat, setVibration, vibrates } from "./vibrate.js?v=20261234a";
import { moveSound, soundOf } from "./movesound.js?v=20261234a";
import * as core from "./core.js?v=20261234a";
import { openArchive } from "./store.js?v=20261234a";
import { PIECES, boardRow, british, dayText, miniArrow, stillBoard } from "./pieces.js?v=20261234a";
import { firstCard, loadForm, siteSwitch, demoBoard, FAMOUS, early } from "./first.js?v=20261234a";
import { isAttack, openingReport, drillIds, recommendations, PLAN_PUZZLES, planFamilies } from "./strategy.js?v=20261234a";
import { weakSpots, weekPlan } from "./weakspots.js?v=20261234a";
import { example } from "./recommend.js?v=20261234a";
import { USERNAME, accountsIn, chesscomById, chesscomMonths, elsewhere, gameLink, lichessById, lichessGames, lichessPath, lichessPlayer, lichessUrl, mixed, onChesscom, onLichess, otherSite, siteBox, siteName, siteOf, tag, yourNames, yourRating } from "./sites.js?v=20261234a";
import { changeCard, ratingTiles } from "./skilltiles.js?v=20261234a";
import { signs as roadSigns, standing as roadStanding, trainedToday, training as roadTraining } from "./road.js?v=20261234a";
import { playerProfile } from "./profile.js?v=20261234a";
import { Chess } from "./chess.js?v=20261234a";
import { Position, gameMoves } from "./position.js?v=20261234a";
import { findFlags, flagOf } from "./flags.js?v=20261234a";
import { threat, gainOf, swing } from "./facts.js?v=20261234a";
import { SCENARIOS, endgameProgress, recordEndgame } from "./endgames.js?v=20261234a";
import { repertoire, dueLines, recordLine, written } from "./openings.js?v=20261234a";
import { dropIn, finaleBanner, DROP_KEY } from "./dropin.js?v=20261234a";
import { buildBot, openingName } from "./bots.js?v=20261234a";
import * as account from "./account.js?v=20261234a";
import { drawAccount, showAccount, mountAccountButton } from "./accountview.js?v=20261234a";
import * as wall from "./wall.js?v=20261234a";
import { aboutMe, coverUrl, filled as aboutFilled, isNew as newAccount, mountAbout, openAbout } from "./aboutyou.js?v=20261234a";
import { ask, loadCoach, saveCoach, buildProfile, rememberProfile, guessRating, MOTIF } from "./coachgame.js?v=20261234a";
import { sparData, sparMove, kidsOf, theirTurn, pathTo, nodeAt, written as sparWritten, label as sparLabel, nameOf as sparName, scoreOf, SPAR_PLIES, middlegames } from "./spar.js?v=20261234a";
import * as quest from "./quest.js?v=20261234a";
import * as aiCoach from "./coachaccess.js?v=20261234a";
import * as own from "./mypuzzles.js?v=20261234a";
import { coach, drawPicker, cardUrl, faceImg } from "./coaches.js?v=20261234a";
import { BotEngine, chooseMove } from "./bots.js?v=20261234a";
import * as adapt from "./adapt.js?v=20261234a";
import { OWN as OWN_STEP, createRoutine, todaysBook, skipBook, doneToday, learnsSquares, linePicture, ownMistakes, halfWay, routineStrip, setLearnsSquares, startOver, todaysOpening, trainedOn } from "./routine.js?v=20261234a";
import { started as coursesStarted, loadIndex as courseIndex } from "./courses.js?v=20261234a";
import { LAYERS as AID_LAYERS, DEFAULT_LAYERS, drawAids, clearAids, walkthrough } from "./insight.js?v=20261234a";
import { lessons, sinceLastTime, describe, ideas, featuredGame, liveGame, INK, goodMoveCandidates, goodMoveBoard, practisedThemes, THEMES, LATEST } from "./advice.js?v=20261234a";

const kingOf = (board, colour) => {
  for (const row of board.board()) for (const p of row) if (p && p.type === "k" && p.color === colour) return p.square;
  return null;
};

// Search budgets in positions examined ("nodes"). A fixed budget gives the same
// verdict on every device; only the waiting time differs.
const ANSWER_NODES = 60000;
// A puzzle runs for up to this many of your moves, with the opponent replying in between.
const LINE_MOVES = 3;
const SPEEDS = { fast: 30000, thorough: 120000 };
// Games are analysed side by side, one engine per spare processor core.
const WORKERS = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

const view = document.getElementById("view");

// On wide screens the overview pages are a two-column grid. Cards sit in pairs,
// row by row, so their tops and bottoms line up. A card left alone at the end of
// a run takes the whole row instead of leaving a hole beside it.
const FULL = ".spar-fold, .wide, .progress-card, .lessons-teaser, .hero, .verdict";
// The overview pages open with their four most important cards. The rest wait
// behind a "Show more" button, and each page remembers whether it was opened.
const SHOWN = 4, OVERVIEWS = ["home", "strategy", "profile"];
const opened = {};
function trim() {
  const page = document.getElementById("app").dataset.view;
  const old = view.querySelector(":scope > .more-toggle");
  if (old) old.remove();
  for (const el of view.children) el.classList.remove("extra");
  if (!OVERVIEWS.includes(page)) return;
  // The Strategy page keeps its openings in view, so there
  // the limit falls on the lessons: the two that cost the most stay.
  const lessonsOnly = page === "strategy";
  const limit = lessonsOnly ? 2 : SHOWN;
  const cards = [...view.children].filter((el) => el.matches(lessonsOnly ? ".card.lesson" : ".card, details"));
  if (cards.length <= limit + 1) return;      // a button for one card takes as much room as the card
  const extras = cards.slice(limit);
  const button = document.createElement("button");
  button.className = "btn quiet more-toggle";
  const paint = () => {
    for (const el of extras) el.classList.toggle("extra", !opened[page]);
    // A heading with nothing visible under it goes too.
    for (const head of view.querySelectorAll(":scope > h3.section")) {
      let next = head.nextElementSibling, any = false, all = true;
      while (next && !next.matches("h3.section, .footnote")) {
        if (next.matches(".card, details")) { any = true; if (!next.classList.contains("extra")) all = false; }
        next = next.nextElementSibling;
      }
      head.classList.toggle("extra", any && all);
    }
    button.textContent = opened[page] ? "Show less" : `Show more${lessonsOnly ? " lessons" : ""} (${extras.length})`;
    button.setAttribute("aria-expanded", String(Boolean(opened[page])));
  };
  button.addEventListener("click", () => {
    opened[page] = !opened[page];
    paint();
    if (!opened[page]) button.scrollIntoView({ block: "center" });
  });
  cards[limit - 1].after(button);
  paint();
}
function balance() {
  watcher.disconnect();
  trim();
  let run = [];
  const close = () => {
    const last = run[run.length - 1];
    if (run.length % 2 && !last.matches(".lesson, details")) last.classList.add("span");
    run = [];
  };
  for (const el of view.children) {
    el.classList.remove("span");
    if (el.matches(".card, details, .beside") && !el.matches(FULL)) run.push(el);
    else if (run.length && !el.matches(".medals-card")) close();      // the medals go under the pair
  }
  if (run.length) close();
  watcher.observe(view, { childList: true });
}
const watcher = new MutationObserver(balance);
watcher.observe(view, { childList: true });
const calm = () => Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
// The arrow keys: -1 for left, 1 for right; 0 for every other key, in a field, and with Alt or Command, which make it the browser's Back.
const arrowKey = (e) => (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "") ? 0
  : e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0);
const toastEl = document.getElementById("toast");
const engineEl = document.getElementById("engine");

const state = {
  store: null,
  games: [],            // archive records, each with its mistakes
  stats: { attempts: 0, correct: 0, player: "" },
  engine: new core.Engine(300000),      // stays ready between two moves you think about
  pool: [],             // extra engines, see withEngines()
  engineState: "idle",      // idle (not asked for yet) | loading | ready | failed
  run: null,            // {ids, pos, results: [{category, correct}]}
  puzzle: null,
  hints: [],
  result: null,
  replay: null,         // {fens, lasts, moves, index, arrows} once a puzzle is over
  importing: null,      // AbortController while an import runs
  open: new Set(),      // games of a first visit still being analysed: their puzzles can be solved already
  desktop: null,        // the desktop-app API, where Claude offers one
  install: "unavailable", // available | installed | unavailable
};

// ------------------------------------------------------------ helpers
function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// The coach marks emphasis as **bold**; nothing else needs rendering.
function rich(text) {
  return esc(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

// Anonymous usage events for the visitor dashboard (GoatCounter on the website only).
function track(name) {
  try {
    if (window.goatcounter && window.goatcounter.count) {
      window.goatcounter.count({ path: "event/" + name, title: name, event: true });
    }
  } catch (err) { /* counting is optional */ }
}

let toastTimer = null;
/** A line at the bottom for a moment. `bad`: something went wrong, in red. */
function toast(message, bad = false) {
  toastEl.textContent = message;
  toastEl.classList.toggle("bad", Boolean(bad));
  toastEl.hidden = false;
  toastEl.onclick = () => { toastEl.hidden = true; };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 6000);
}

function saveRun() {
  if (state.run && (state.run.drop || state.run.walk)) return;    // a drop-in run or a game replay is not resumed
  try {
    if (state.run) localStorage.setItem("chess-coach.run", JSON.stringify(state.run));
    else localStorage.removeItem("chess-coach.run");
  } catch (err) { /* a convenience only */ }
}

function loadRun() {
  try {
    const saved = JSON.parse(localStorage.getItem("chess-coach.run"));
    if (saved && Array.isArray(saved.ids) && saved.pos < saved.ids.length
        && saved.ids.every((id) => findMistake(id))) return saved;
  } catch (err) { /* ignore */ }
  return null;
}

function allMistakes() {
  return state.games.flatMap((game) => game.mistakes);
}

function findMistake(id) {
  const drop = state.run && state.run.drop;
  if (drop && drop.extra[id]) return { game: (drop.games && drop.games[id]) || drop.game, mistake: drop.extra[id] };
  for (const games of [state.games, state.open]) {
    for (const game of games) {
      const mistake = game.mistakes.find((m) => m.id === id);
      if (mistake) return { game, mistake };
    }
  }
  return null;
}

// Save a game after something happened to one of its puzzles. One that is still being analysed
// is saved, with that, when its analysis is complete.
const keepGame = (game) => state.open.has(game) ? Promise.resolve(true) : persist(() => state.store.saveGame(game));

// The kinds of the mistakes in games from before 2026-12-24 (core.KINDS) are worked out anew,
// once and one game at a time, while nothing else happens.
async function renewKinds() {
  for (const game of state.games.filter((g) => g.kinds !== core.KINDS)) {
    await new Promise((go) => (window.requestIdleCallback || setTimeout)(() => go()));
    if (!state.games.includes(game)) return;          // another person logged in meanwhile
    for (const m of game.mistakes) {
      try { m.tag = core.kindOf(m); } catch (err) { /* it keeps the kind it has */ }
    }
    game.kinds = core.KINDS;
    await keepGame(game);
  }
}

async function persist(action) {
  try {
    await action();
    return true;
  } catch (err) {
    console.warn("Chess Coach save failed:", err && err.message ? err.message : err);
    return false;
  }
}

function showEngine() {
  const labels = { loading: "Engine loading…", ready: "Engine ready", failed: "Engine failed" };
  engineEl.hidden = false;
  engineEl.textContent = labels[state.engineState];
  engineEl.classList.toggle("missing", state.engineState === "failed");
  const name = document.getElementById("engine-name");
  if (name) name.textContent = engineName();
}

/** The engine in use: Stockfish 19, or Stockfish 10 in a browser too old for it. */
function engineName() {
  const name = state.engine.name;
  return !name || name.includes("Stockfish 19") ? "Stockfish 19" : "Stockfish 10";
}

// ------------------------------------------------------------ overlay
// Arrows and rings drawn over a board, in an SVG whose squares are 1 unit wide.
// Each item: {from, to, color, opacity?, label?, dashed?}; from === to draws a
// ring around the square. `centre(square)` gives the square's middle.
function overlay(list, centre, prefix) {
  const colors = [...new Set(list.filter((a) => !a.badge && !a.thin).map((a) => a.color))];
  const heads = colors.map((color, i) =>
    `<marker id="${prefix}head${i}" viewBox="0 0 10 10" refX="6" refY="5"
             markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse">
       <path d="M0,0 L10,5 L0,10 z" fill="${color}"/></marker>`);
  const shapes = list.map((a) => {
    const opacity = a.opacity || 0.9;
    if (a.badge) {
      // A move-quality badge in the top-right corner of the piece's square.
      const [cx, cy] = centre(a.badge);
      const bx = cx + 0.3, by = cy - 0.3, small = a.icon.length > 1;
      return `<g class="badge"><circle cx="${bx}" cy="${by}" r="0.21" fill="${a.color}" stroke="#fbf1da" stroke-width="0.04"/>
        <text x="${bx}" y="${by + (small ? 0.07 : 0.08)}" text-anchor="middle" font-size="${small ? 0.2 : 0.24}"
              font-weight="700" font-family="Karla, sans-serif" fill="#fff">${esc(a.icon)}</text></g>`;
    }
    const [x1, y1] = centre(a.from);
    if (a.from === a.to) {
      return `<circle cx="${x1}" cy="${y1}" r="0.44" fill="none" stroke="${a.color}"
                      stroke-width="0.09" opacity="${opacity}"/>`;
    }
    const [x2, y2] = centre(a.to);
    if (a.thin) {
      // An idea line: thin and dotted, from just outside the piece to a dot on its target.
      const len = Math.hypot(x2 - x1, y2 - y1) || 1, sx = x1 + (x2 - x1) * 0.3 / len, sy = y1 + (y2 - y1) * 0.3 / len;
      return `<g class="idea"><line x1="${sx}" y1="${sy}" x2="${x2}" y2="${y2}" stroke="#17130f" stroke-width="0.15"
                  stroke-linecap="round" opacity="0.7"/>
        <line x1="${sx}" y1="${sy}" x2="${x2}" y2="${y2}" stroke="${a.color}" stroke-width="0.08"
                  stroke-linecap="round" stroke-dasharray="0.14 0.14"/>
        <circle cx="${x2}" cy="${y2}" r="0.13" fill="${a.color}" stroke="#17130f" stroke-width="0.04"/></g>`;
    }
    // Stop a little short of the centre, so the head sits inside the square.
    const length = Math.hypot(x2 - x1, y2 - y1), cut = 0.22 / length;
    const ex = x2 - (x2 - x1) * cut, ey = y2 - (y2 - y1) * cut;
    let out = `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${a.color}"
                  stroke-width="0.17" stroke-linecap="round" opacity="${opacity}"
                  ${a.dashed ? 'stroke-dasharray="0.3 0.22"' : ""}
                  marker-end="url(#${prefix}head${colors.indexOf(a.color)})"/>`;
    if (a.label) {
      // A numbered badge at the start of the arrow: the order of the moves.
      const bx = x1 + (x2 - x1) * 0.18 / Math.max(1, length / 1.6), by = y1 + (y2 - y1) * 0.18 / Math.max(1, length / 1.6);
      out += `<circle cx="${bx}" cy="${by}" r="0.2" fill="${a.color}" stroke="#17130f" stroke-width="0.03"/>
        <text x="${bx}" y="${by + 0.075}" text-anchor="middle" font-size="0.22" font-weight="700"
              font-family="Karla, sans-serif" fill="#17130f">${esc(a.label)}</text>`;
    }
    return out;
  });
  return `<defs>${heads.join("")}</defs>${shapes.join("")}`;
}

// -------------------------------------------------------------- board
const Board = (() => {
  let boardEl = null, arrowsEl = null, config = null;
  let position = {}, targets = {}, selected = null, dragging = false, locked = false;
  let touch = false, hover = null;      // finger or mouse; the square under the pointer
  let held = null;                      // the square you touched
  let coachArrows = [];                 // drawn by the app: the engine's move, your move
  let passing = [];                     // on top of those, until you touch the board: a wrong try and the answer to it
  let coachMarks = [];                  // drawn by the AI coach for what it just said; go with the position
  let marks = [];                       // drawn by the player: {from, to, color}; from === to is a circle
  let sketch = null;                    // a right-button drag in progress
  let watcher = null;                   // watch(): told each position shown

  const dragEl = document.createElement("div");
  dragEl.id = "drag";
  document.body.appendChild(dragEl);

  function parseFen(fen) {
    const out = {};
    fen.split(" ")[0].split("/").forEach((row, r) => {
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) { file += Number(ch); continue; }
        out["abcdefgh"[file] + (8 - r)] = ch;
        file += 1;
      }
    });
    return out;
  }

  function mine(symbol) {
    if (config.both) return Boolean(symbol);       // either side's pieces may move (courses: "what if")
    const white = config.fen.split(" ")[1] === "w";
    return Boolean(symbol) && (white === (symbol === symbol.toUpperCase()));
  }

  // The board as it has to look now. Only the squares that look different are made again: two or three
  // after a move. Redrawing all 64 cost a slow phone a twentieth of a second for every move and every tap.
  function draw() {
    const files = config.flipped ? "hgfedcba" : "abcdefgh", goals = (selected && targets[selected]) || [];
    if (boardEl.children.length !== 64) boardEl.innerHTML = "";         // new, or with something laid over it
    // A piece picked up: the coach's words let the tap on its square through (style.css).
    if (boardEl.parentElement) boardEl.parentElement.classList.toggle("picking", Boolean(selected));
    for (let i = 0; i < 64; i++) {
      const row = i >> 3, col = i % 8, rank = config.flipped ? row + 1 : 8 - row, name = files[col] + rank;
      const symbol = position[name] || "", there = boardEl.children[i];
      const piece = symbol && "piece" + (dragging && name === selected ? " ghost" : "");
      const look = ["sq", (row + col) % 2 ? "dark" : "light", name === selected && "selected",
        config.last && config.last.includes(name) && "last", config.lane && config.lane.includes(name) && "lane",
        goals.includes(name) && (symbol ? "target occupied" : "target")].filter(Boolean).join(" ");
      if (there && there.dataset.sq === name && there.className === look && there.symbol === symbol
        && there.childElementCount === (row === 7) + (col === 0) + (symbol !== "")
        && (!symbol || (there.lastChild.className === piece && !there.lastChild.hasAttribute("style")))) continue;
      const sq = document.createElement("div");
      sq.className = look;
      sq.dataset.sq = name;
      sq.symbol = symbol;
      sq.innerHTML = (row === 7 ? `<span class="coord file">${files[col]}</span>` : "") + (col === 0 ? `<span class="coord rank">${rank}</span>` : "")
        + (symbol && `<div class="${piece}">${PIECES[symbol]}</div>`);
      if (there) there.replaceWith(sq); else boardEl.appendChild(sq);
    }
  }

  // Slide the pieces that moved between two positions, so moves (yours, the
  // opponent's replies, a wrong try being taken back) read as moves, not jumps.
  function slide(before) {
    if (calm() || !before) return;
    const changed = Object.keys({ ...before, ...position }).filter((sq) => before[sq] !== position[sq]);
    if (!changed.length || changed.length > 6) return;     // a new position, not a move
    const sources = changed.filter((sq) => before[sq] && before[sq] !== position[sq]);
    const xy = (sq) => {
      const file = "abcdefgh".indexOf(sq[0]), rank = Number(sq[1]);
      return config.flipped ? [7 - file, rank - 1] : [file, 8 - rank];
    };
    for (const to of changed.filter((sq) => position[sq])) {
      const white = (sym) => sym === sym.toUpperCase();
      // The same piece, or a pawn that promoted on the last rank.
      let i = sources.findIndex((from) => before[from] === position[to]);
      if (i < 0 && (to[1] === "8" || to[1] === "1")) {
        i = sources.findIndex((from) => before[from].toLowerCase() === "p" && white(before[from]) === white(position[to]));
      }
      if (i < 0) continue;
      const from = sources.splice(i, 1)[0];
      const piece = boardEl.querySelector(`[data-sq="${to}"] .piece`);
      if (!piece) continue;
      const [x1, y1] = xy(from), [x2, y2] = xy(to);
      piece.style.transform = `translate(${(x1 - x2) * 100}%, ${(y1 - y2) * 100}%)`;
      piece.style.zIndex = 4;
      piece.getBoundingClientRect();                          // start from the old square
      piece.style.transition = "transform 240ms cubic-bezier(.3,.7,.2,1)";
      piece.style.transform = "";
      piece.addEventListener("transitionend", () => { piece.style.zIndex = ""; piece.style.transition = ""; }, { once: true });
    }
  }

  // A short reaction of the board's edge: "good" glows softly once, "bad" shows red once.
  function react(kind) {
    if (kind === "bad") buzz("wrong");
    const wrap = boardEl && boardEl.closest(".board-wrap");
    if (!wrap || calm()) return;
    wrap.classList.remove("good", "bad");
    wrap.getBoundingClientRect();
    wrap.classList.add(kind);
    setTimeout(() => wrap.classList.remove(kind), 650);
  }

  // The coach's words and his face on the board (boardsay.js) let a piece through to the square under them.
  function squareAt(x, y) {
    const el = document.elementsFromPoint(x, y).find((e) => !(e.closest && e.closest(".board-say, .say-chip")));
    const sq = el && el.closest ? el.closest(".sq") : null;
    return sq && boardEl.contains(sq) ? sq.dataset.sq : null;
  }

  function squareSize() { return boardEl.offsetWidth / 8; }

  // Under a finger the dragged piece is drawn larger and above the finger, so it stays
  // visible. It lands on the square under the finger, which is ringed while dragging.
  function placeDrag(x, y) {
    const size = squareSize() * (touch ? 1.7 : 1);
    dragEl.style.width = dragEl.style.height = size + "px";
    dragEl.style.left = (x - size / 2) + "px";
    dragEl.style.top = (y - size / 2 - (touch ? squareSize() * 0.9 : 0)) + "px";
  }

  function setHover(square) {
    const legal = square && (targets[selected] || []).includes(square) ? square : null;
    if (legal === hover) return;
    for (const el of boardEl.querySelectorAll(".sq.hover")) el.classList.remove("hover");
    hover = legal;
    if (hover) boardEl.querySelector(`[data-sq="${hover}"]`).classList.add("hover");
  }

  function tryMove(from, to, animate) {
    if (!from || !to || !(targets[from] || []).includes(to)) return false;
    // Promotions are five-character moves, one for each piece the pawn can become.
    const pieces = config.legal.filter((uci) => uci.length > 4 && uci.startsWith(from + to)).map((uci) => uci[4]);
    if (pieces.length > 1) askPiece(from, to, pieces);
    else playMove(from, to, pieces[0] || "", animate);
    return true;
  }

  function playMove(from, to, piece, animate) {
    const before = { ...position }, moving = position[from];
    buzz(position[to] ? "take" : "move");
    position[to] = !piece ? moving : moving === moving.toUpperCase() ? piece.toUpperCase() : piece;
    delete position[from];
    config.last = [from, to];
    selected = null;
    locked = true;
    draw();
    moveSound(soundOf(before, position));
    if (animate) slide(before);
    config.onMove(from + to + piece);
  }

  // A pawn on the last rank: pick the piece it becomes, on its own file. A tap
  // beside the pieces takes the pawn back.
  const BECOMES = { q: "Queen", n: "Knight", r: "Rook", b: "Bishop" };
  function askPiece(from, to, pieces) {
    const before = { ...position }, pawn = position[from], white = pawn === pawn.toUpperCase();
    const file = "abcdefgh".indexOf(to[0]), edge = (to[1] === "8") !== Boolean(config.flipped) ? "top" : "bottom";
    position[to] = pawn;
    delete position[from];
    selected = null;
    locked = true;
    draw();
    const box = document.createElement("div");
    box.className = "promo";
    box.tabIndex = -1;
    box.innerHTML = Object.keys(BECOMES).filter((p) => pieces.includes(p)).map((p, i) =>
      `<button type="button" data-piece="${p}" aria-label="${BECOMES[p]}" style="left:${12.5 * (config.flipped ? 7 - file : file)}%;${edge}:${12.5 * i}%">${PIECES[white ? p.toUpperCase() : p]}</button>`).join("");
    const close = (piece) => {
      position = before;
      locked = false;
      if (piece) playMove(from, to, piece, false); else draw();
    };
    // The tap that moved the pawn can end in a click on the new buttons: only a new press counts (a key has detail 0).
    let pressed = false;
    box.onpointerdown = () => { pressed = true; };
    box.onclick = (e) => {
      if (!pressed && e.detail) return;
      const button = e.target.closest("button");
      close(button ? button.dataset.piece : "");
    };
    box.onkeydown = (e) => { if (e.key === "Escape") close(""); };
    boardEl.appendChild(box);
    box.focus({ preventScroll: true });
  }

  // ---- the player's own arrows: right-click and drag; right-click a square for a circle.
  // Shift draws red, Alt blue, both yellow. A left click on the board wipes them.
  function markColor(e) {
    if (e.shiftKey && e.altKey) return "#e0b93a";
    if (e.shiftKey) return "#d1524b";
    if (e.altKey || e.ctrlKey) return "#4a8fd6";
    return "#3fa765";
  }

  function onSketchDown(e) {
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    sketch = { from: sq, to: sq, color: markColor(e) };
    try { boardEl.setPointerCapture(e.pointerId); } catch (err) { /* not fatal */ }
    renderArrows();
    e.preventDefault();
  }

  function onSketchUp(e) {
    try { boardEl.releasePointerCapture(e.pointerId); } catch (err) { /* not fatal */ }
    const done = sketch;
    sketch = null;
    const to = squareAt(e.clientX, e.clientY);
    if (to) {
      done.to = to;
      // Drawing the same mark again removes it.
      const same = marks.findIndex((m) => m.from === done.from && m.to === done.to);
      if (same >= 0) {
        const old = marks.splice(same, 1)[0];
        if (old.color !== done.color) marks.push(done);
      } else {
        marks.push(done);
      }
    }
    renderArrows();
  }

  function onDown(e) {
    if (e.button === 2) return onSketchDown(e);
    if (e.button > 0) return;
    if (marks.length || passing.length) {
      marks = []; passing = [];
      renderArrows();
    }
    if (!config.interactive || locked) return;
    let sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    const how = moveHand();
    if (how !== "drag" && selected && sq !== selected && tryMove(selected, sq, true)) return;   // tap, then tap
    // A piece of the side that has just moved: a page can take that move back (onOther says where the piece stands then).
    held = sq;
    if (config.onOther && !selected && position[sq] && !mine(position[sq])) sq = config.onOther(sq) || sq;
    if (how === "tap" && sq === selected) {
      selected = null;                                                   // tapped again: put down
    } else if (mine(position[sq]) && targets[sq] && how === "tap") {
      selected = sq;
    } else if (mine(position[sq]) && targets[sq]) {
      selected = sq;
      dragging = true;
      touch = e.pointerType === "touch";
      hover = null;
      dragEl.innerHTML = PIECES[position[sq]];
      dragEl.style.display = "block";
      placeDrag(e.clientX, e.clientY);
      try { boardEl.setPointerCapture(e.pointerId); } catch (err) { /* not fatal */ }
    } else {
      selected = null;
    }
    draw();
    e.preventDefault();
  }

  function onMovePointer(e) {
    if (sketch) {
      const sq = squareAt(e.clientX, e.clientY);
      if (sq && sq !== sketch.to) { sketch.to = sq; renderArrows(); }
      return;
    }
    if (!dragging) return;
    placeDrag(e.clientX, e.clientY);
    setHover(squareAt(e.clientX, e.clientY));
  }

  function onUp(e) {
    if (sketch) return onSketchUp(e);
    if (!dragging) return;
    dragging = false;
    dragEl.style.display = "none";
    try { boardEl.releasePointerCapture(e.pointerId); } catch (err) { /* not fatal */ }
    hover = null;
    // Released on its own square, or where you touched it: the piece stays selected for tap-then-tap.
    const sq = squareAt(e.clientX, e.clientY);
    if (sq && sq !== selected && sq !== held && tryMove(selected, sq, false)) return;
    if (moveHand() === "drag") selected = null;                          // only a drag moves a piece: it goes back
    draw();
  }

  function onCancel(e) {
    if (sketch) { sketch = null; renderArrows(); return; }
    onUp(e);
  }

  function centre(square) {
    const file = "abcdefgh".indexOf(square[0]);
    const rank = Number(square[1]);
    return config.flipped ? [7 - file + 0.5, rank - 0.5] : [file + 0.5, 8.5 - rank];
  }

  function renderArrows() {
    const drawn = marks.concat(sketch ? [sketch] : []);
    const list = coachArrows.concat(coachMarks, passing).map((a) => (a.badge ? a : a.square
      ? { from: a.square, to: a.square, color: a.color, opacity: 0.95 }
      : { ...a, from: a.uci.slice(0, 2), to: a.uci.slice(2, 4), opacity: a.opacity || 0.9 }))
      .concat(drawn.map((m) => ({ ...m, opacity: 0.75 })));
    list.sort((a, b) => Boolean(a.badge) - Boolean(b.badge));
    arrowsEl.innerHTML = overlay(list, centre, "b");
  }

  function index(legal) {
    targets = {};
    for (const uci of legal) {
      const from = uci.slice(0, 2), to = uci.slice(2, 4);
      targets[from] = targets[from] || [];
      if (!targets[from].includes(to)) targets[from].push(to);
    }
  }

  function mount(options) {
    boardEl = document.getElementById("board");
    seat(boardEl);
    arrowsEl = document.getElementById("arrows");
    config = Object.assign({ last: null, interactive: true, onMove() {} }, options);
    position = parseFen(config.fen);
    selected = null; dragging = false; locked = false;
    coachArrows = []; coachMarks = []; marks = []; sketch = null; passing = [];
    index(config.legal);
    boardEl.addEventListener("pointerdown", onDown);
    boardEl.addEventListener("pointermove", onMovePointer);
    boardEl.addEventListener("pointerup", onUp);
    boardEl.addEventListener("pointercancel", onCancel);
    boardEl.addEventListener("contextmenu", (e) => e.preventDefault());
    draw();
    renderArrows();
    if (watcher) watcher(config.fen);
  }

  // Show a position on the mounted board: a new one to move in, or a frozen one
  // with arrows on it. The player's own arrows go when the position changes.
  function show({ fen, legal, interactive, last, arrows, lane, both, brief }) {
    config.lane = lane || null;
    config.both = Boolean(both);
    if (fen && fen !== config.fen) { marks = []; coachMarks = []; }
    if (fen) config.fen = fen;
    if (legal) { config.legal = legal; index(legal); }
    const before = position;
    position = parseFen(config.fen);
    config.interactive = Boolean(interactive);
    config.last = last || null;
    selected = null; dragging = false; locked = false;
    dragEl.style.display = "none";
    coachArrows = arrows || [];
    passing = brief || [];
    draw();
    moveSound(soundOf(before, position));
    slide(before);
    renderArrows();
    if (watcher) watcher(config.fen);
  }
  // Told every position a board shows from now on (the meter beside a lesson's board); watch(null) ends it.
  function watch(fn) { watcher = fn; if (fn && config) fn(config.fen); }

  // Other arrows for the position `fen`, which stays as it is, with the piece in your hand.
  function point(list, fen) {
    if (!arrowsEl || !config || fen !== config.fen) return;
    coachArrows = list;
    renderArrows();
  }

  // The AI coach's arrows and circles, on top of whatever the page draws. They
  // belong to this position: the next one clears them. Only for `fen`, if given.
  function mark(list, fen) {
    if (!arrowsEl || !config || (fen && fen !== config.fen)) return false;
    coachMarks = list || [];
    renderArrows();
    return true;
  }

  // Arrows that go with your next touch, for the position `fen`. Not while you have a piece in hand.
  function pass(list, fen) {
    if (!arrowsEl || !config || fen !== config.fen || selected || dragging) return;
    passing = list;
    renderArrows();
  }

  return { mount, show, point, react, mark, pass, watch };
})();

// ------------------------------------------------- visual aids in puzzles
// One switch under the board in every puzzle mode: draws what is hanging,
// attackers against defenders, threats, pins, king safety and your forcing
// moves on the position (the same drawings as crucial moments). Remembered.
const PUZZLE_AIDS_KEY = "chess-coach.puzzle-aids";
const PUZZLE_LAYERS_KEY = "chess-coach.puzzle-aids.layers";
const puzzleAids = { fen: null, flipped: false, seq: 0, insight: null };
const puzzleAidsOn = () => readJson(PUZZLE_AIDS_KEY, false) === true;
const puzzleLayers = () => {
  const saved = readJson(PUZZLE_LAYERS_KEY, null);
  return Array.isArray(saved) ? saved : AID_LAYERS.map((l) => l.id).filter((id) => id !== "control");
};
function puzzleAidsWrap() {
  if (document.getElementById("app").dataset.view !== "puzzle") return null;
  if (state.coachGame || document.getElementById("rv-head") || document.getElementById("aid-switch")) return null;   // they have their own aids; a finished coach game keeps its switch
  if (document.querySelector(".course-board")) return null;                  // courses are learned from memory
  const board = document.getElementById("board");
  return board ? board.closest(".board-wrap") : null;
}
const aidsSwitch = (id, on, off) => `<button class="aid-pill aids-toggle${on ? " on" : ""}" id="${id}" aria-pressed="${on}">👁 Visual aids<span class="aid-state">: ${on ? "on" : off}</span></button>`;
function puzzleAidsControls(wrap) {
  let box = document.getElementById("puzzle-aids");
  if (!box || box.parentNode !== wrap.parentNode) {
    if (box) box.remove();
    box = document.createElement("div");
    box.id = "puzzle-aids";
    box.className = "aid-bar puzzle-aids";
    (document.getElementById("cap-bottom") || wrap).insertAdjacentElement("afterend", box);     // below the captured pieces
  }
  const on = puzzleAidsOn(), layers = puzzleLayers();
  const sig = `${on}|${layers.join(",")}`;
  if (box.dataset.sig === sig) return;     // unchanged: keep the buttons, so a click is never lost
  box.dataset.sig = sig;
  box.innerHTML = aidsSwitch("puzzle-aids-toggle", on, "off")
    + (on ? AID_LAYERS.filter((l) => l.id !== "moved").map((l) => `<button class="aid-pill${layers.includes(l.id) ? " on" : ""}" data-aid="${l.id}" title="${esc(l.tip)}">${esc(l.name)}</button>`).join("") : "");
  document.getElementById("puzzle-aids-toggle").onclick = () => {
    writeJson(PUZZLE_AIDS_KEY, !puzzleAidsOn());
    track(puzzleAidsOn() ? "puzzle-aids-on" : "puzzle-aids-off");
    syncPuzzleAids(true);
  };
  for (const b of box.querySelectorAll("[data-aid]")) b.onclick = () => {
    const id = b.dataset.aid, now = puzzleLayers();
    writeJson(PUZZLE_LAYERS_KEY, now.includes(id) ? now.filter((x) => x !== id) : [...now, id]);
    syncPuzzleAids(true);
  };
}
async function syncPuzzleAids(controlsOnly = false) {
  const wrap = puzzleAidsWrap();
  if (!wrap) { const box = document.getElementById("puzzle-aids"); if (box) box.remove(); return; }
  puzzleAidsControls(wrap);
  if (!puzzleAidsOn() || !puzzleAids.fen) { clearAids(wrap); return; }
  const draw = () => drawAids(wrap, puzzleAids.insight, puzzleAids.flipped, puzzleLayers());
  if (controlsOnly && puzzleAids.insight && puzzleAids.insight.fen === puzzleAids.fen) return draw();
  const seq = ++puzzleAids.seq, fen = puzzleAids.fen;
  clearAids(wrap);
  try {
    const insight = await ask({ cmd: "insight", fen, depth: 3 });
    if (seq !== puzzleAids.seq || !wrap.isConnected) return;
    insight.fen = fen;
    puzzleAids.insight = insight;
    draw();
  } catch (err) { /* game over or engine not ready: no drawings for this position */ }
}
// ------------------------------------------------------ captured pieces
// Like a chess site: the pieces each side has taken, next to that side, with
// the material lead (+2). Worked out from the position alone.
const START_COUNT = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const PIECE_POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9 };
function capturedFrom(fen) {
  const have = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const ch of fen.split(" ")[0]) {
    const t = ch.toLowerCase();
    if (!(t in START_COUNT)) continue;
    have[ch === t ? "b" : "w"][t] += 1;
  }
  // took.w = black pieces White has taken (shown with White), and the other way round.
  const took = { w: [], b: [] };
  let points = 0;
  for (const t of ["q", "r", "b", "n", "p"]) {
    for (let i = have.b[t]; i < START_COUNT[t]; i++) took.w.push(t);
    for (let i = have.w[t]; i < START_COUNT[t]; i++) took.b.push(t.toUpperCase());
    points += (have.w[t] - have.b[t]) * PIECE_POINTS[t];
  }
  return { took, points };
}
function capturedStrip(list, lead) {
  return `${list.map((ch) => `<i class="cap-pc${ch === ch.toLowerCase() ? " dark" : ""}" style="display:inline-block;width:18px;height:18px;overflow:hidden">${PIECES[ch].replace("<svg", '<svg width="18" height="18"')}</i>`).join("")}${lead > 0 ? `<b class="cap-lead">+${lead}</b>` : ""}`;
}
function syncCaptured(fen, flipped) {
  const board = document.getElementById("board");
  const wrap = board && board.closest(".board-wrap");
  const ok = wrap && fen && document.getElementById("app").dataset.view === "puzzle";
  let top = document.getElementById("cap-top"), bottom = document.getElementById("cap-bottom");
  if (!ok) { if (top) top.remove(); if (bottom) bottom.remove(); return; }
  if (!top || top.nextElementSibling !== wrap) {
    if (top) top.remove();
    top = document.createElement("div"); top.id = "cap-top"; top.className = "captured cap-above";
    wrap.insertAdjacentElement("beforebegin", top);
  }
  if (!bottom || bottom.previousElementSibling !== wrap) {
    if (bottom) bottom.remove();
    bottom = document.createElement("div"); bottom.id = "cap-bottom"; bottom.className = "captured cap-below";
    wrap.insertAdjacentElement("afterend", bottom);
  }
  const { took, points } = capturedFrom(fen);
  const low = flipped ? "b" : "w", high = flipped ? "w" : "b";
  const lead = (c) => (c === "w" ? points : -points);
  top.innerHTML = capturedStrip(took[high], lead(high));
  bottom.innerHTML = capturedStrip(took[low], lead(low));
}

// ---------------------------------------------- the board and its column
// On a wide screen the board is as large as the window allows with the lines above it and what
// belongs under it (captured pieces, a clock, the steps of a review, the coach's line) in view. The column beside it
// takes the rest of the page and ends level with the board: style.css reads the two sizes
// (--frame, --column).
const SIDE = 420 + 32;     // the column at its narrowest, and the gap between the two
const seated = new ResizeObserver(() => seatBoard());
let seatLater = 0;
function seatBoard() {
  clearTimeout(seatLater);
  const wrap = view.querySelector(".puzzle .board-wrap"), puzzle = wrap && wrap.closest(".puzzle");
  if (!wrap || !wrap.offsetHeight || !matchMedia("(min-width: 960px)").matches) return;
  if (puzzle.classList.contains("dropping")) { seatLater = setTimeout(seatBoard, 100); return; }     // not its real size until it has landed
  const at = (el) => el.getBoundingClientRect();
  const top = at(wrap).top - 6, bottom = at(wrap).bottom + 6;       // of the frame around the board
  const under = [...puzzle.querySelectorAll(".cap-below, .g-clock.me, .review-steps, .puzzle-aids .aids-toggle, .stage > #note")]
    .filter((el) => el.offsetHeight).map((el) => at(el).bottom - bottom);
  // The line under the board ("Try again: 2 tries left") keeps its place while it is empty, so that it is in view when it comes.
  const note = puzzle.querySelector(".stage > #note:empty");
  if (note && !puzzle.classList.contains("course-board")) under.push(Math.max(0, ...under) + 24);
  // The analysis board: its move tree is above both columns. When it shows more rows than it has room for, the board does not shrink with it.
  const tree = puzzle.querySelector(".an-tree"), first = (tree && document.getElementById("cap-top")) || puzzle;
  const grown = tree && !tree.classList.contains("folded") ? Math.max(0, tree.offsetHeight - parseFloat(getComputedStyle(tree).minHeight)) : 0;
  const tall = window.innerHeight - (top + window.scrollY) + grown - Math.max(20, ...under) - 10;
  const broad = at(puzzle).width - SIDE;
  const frame = 8 * Math.floor((Math.max(320, Math.min(tall, broad)) - 12) / 8) + 12;     // squares of whole pixels
  const root = document.getElementById("app").style;
  root.setProperty("--frame", `${frame}px`);
  root.setProperty("--column", `${top - at(first).top + frame}px`);
}
window.addEventListener("resize", seatBoard);

// A phone on its side: the board stands still on the left and the rest is a column beside it (style.css, "a phone on
// its side"). The frame of the page has to know that a board is shown; :has() on #app would slow down every page.
// A learning path counts while its open step is one board with words: a chapter of a tactic, an ending, a theme.
const boardWatch = new MutationObserver((changes) => {
  const step = document.getElementById("path-body");
  if (step && changes.some((c) => c.target === view)) boardWatch.observe(step, { childList: true });
  document.getElementById("app").toggleAttribute("data-board", Boolean(view.querySelector(":scope > .puzzle, #path-body > :is(.tr, .tp-stage, .end-see)")));
});
boardWatch.observe(view, { childList: true });

// A phone turns its screen off after half a minute without a touch, in the middle of a thought. It stays on while a
// board is open, until five minutes after the last touch, and while your games are being analysed.
if (navigator.wakeLock && window.matchMedia("(pointer: coarse)").matches) {
  const THINK_MS = 5 * 60 * 1000;
  let lock = null, touched = Date.now(), asking = false, refused = false;
  const wanted = () => document.visibilityState === "visible"
    && (Boolean(state.importing) || (Date.now() - touched < THINK_MS && Boolean(view.querySelector(".board-wrap"))));
  const check = async () => {
    if (asking || refused || wanted() === Boolean(lock)) return;
    asking = true;
    try {
      if (lock) await lock.release();
      else {
        lock = await navigator.wakeLock.request("screen");
        lock.addEventListener("release", () => { lock = null; });
      }
    } catch (err) { refused = true; }           // the battery is low, for one: ask again at the next tap
    asking = false;
  };
  document.addEventListener("pointerdown", () => { touched = Date.now(); }, { passive: true });
  // An iPhone allows it the first time only right after a tap; by then the page that the tap opened is there.
  document.addEventListener("click", () => { refused = false; setTimeout(check, 300); }, true);
  document.addEventListener("visibilitychange", () => { refused = false; touched = Date.now(); check(); });
  setInterval(check, 10000);
}

{
  const rawMount = Board.mount, rawShow = Board.show;
  Board.mount = (options) => {
    rawMount(options);
    puzzleAids.fen = options.fen || null;
    puzzleAids.flipped = Boolean(options.flipped);
    puzzleAids.insight = null;
    queueMicrotask(() => syncPuzzleAids());        // once the page around the board is complete, before it is painted
    syncCaptured(puzzleAids.fen, puzzleAids.flipped);
    seatBoard();
    seated.disconnect();
    for (const el of view.querySelectorAll(".puzzle, .puzzle > .stage")) seated.observe(el);
  };
  Board.show = (options) => {
    rawShow(options);
    if (options.fen && options.fen !== puzzleAids.fen) { puzzleAids.fen = options.fen; puzzleAids.insight = null; }
    syncCaptured(puzzleAids.fen, puzzleAids.flipped);
    setTimeout(() => syncPuzzleAids(Boolean(puzzleAids.insight)), 0);
  };
}

// ---------------------------------------------------------------- home
const STORAGE_NOTE = {
  cloud: "Your archive is saved to your Claude account and follows you across devices.",
  local: "Your archive is saved in this browser only.",
  account: "Your archive is saved to your account and follows you to every device you log in on.",
  memory: "Nothing can be saved here, so this visit is temporary.",
};

// The Story on the main page (Sebastian, 2026-12-17: "call quest story. and add it to the
// main page"): his banner (time machine, chess through the ages, dark sky on the left for
// the words) with the era you are in; tap it to go on.
// An era with its own banner shows it once your story reaches it (Sebastian sends them
// one by one: Lasker's cafe, then the other eras on 2026-12-17: "just a banner of that time
// with the champ"); Steinitz keeps the first one, and a missing file falls back to it.
const STORY_BANNER = "story-banner", ERA_BANNERS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
// Your rating in each part of the game (skills.js, fetched when it is needed; Sebastian, 2026-12-25: "it shows how
// at what elo your current strategies are, or like your openings are about 1100 and your tactics are at 1800").
// What the home page shows of it is kept, so that it is there at once; learnSkills() works it out anew.
const SKILLS_KEPT = "chess-coach.skills";
const skillsCode = () => import("./skillsview.js?v=20261234a");
function knownSkills() {
  try {
    const kept = JSON.parse(localStorage.getItem(SKILLS_KEPT));
    return kept && Array.isArray(kept.parts) && kept.parts.length === 5 ? kept : null;
  } catch (err) { return null; }
}
function learnSkills() {
  return skillsCode().then(({ forHome }) => forHome(state.games)).then((now) => {
    try { if (now) localStorage.setItem(SKILLS_KEPT, JSON.stringify(now)); else localStorage.removeItem(SKILLS_KEPT); } catch (err) { /* this visit only */ }
    return now;
  });
}
// The page behind a rating (e4c5.org/improve/openings): what costs you most there, and how to study it.
function openImprove(part = null) {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  state.tactics = null;
  later(skillsCode, ({ showImprove }) => showImprove(improveDeps(part), part), part ? `/improve/${part}` : "/improve");
}
// Your week, looked back on (e4c5.org/recap, recapview.js): what you trained, the games you played, and what they show.
function openRecap() {
  state.puzzle = null;
  state.replay = null;
  later(() => import("./recapview.js?v=20261234a"), ({ showRecap }) => showRecap({ ...improveDeps(), skills: knownSkills, train: () => go(() => startRoutine("home")) }), "/recap");
}
// What that page and the card of what changed in your games (on the home page too) open.
function improveDeps(part = null) {
  const back = (key, name) => ({ name, go: () => (routes.on ? history.back() : openImprove(key)) });
  return { view, loading, setNav, track, noGames, wireNoGames,
    nav: () => navCount,
    games: () => state.games,
    part: (key) => go(() => openImprove(key)),
    habits: () => ((knownHabits() || {}).list || []).map((h) => h.key),
    open: {
      // A game of yours at one of its moves, and a position of yours played on against a bot as strong as that opponent.
      game: (key, ply) => { const game = state.games.find((g) => g.key === key); if (game) habitDeps().review(game, ply, back(part, "What to improve")); },
      playOn: (name, key, fen) => {
        const game = state.games.find((g) => g.key === key), ply = game ? gameMoves(game).findIndex((m) => m.before === fen) : -1;
        if (ply >= 0) habitDeps().playOn(game, ply, () => openImprove(part), "What to improve");
      },
      habit: (name, key) => openHabit(key, null, { label: "What to improve", go: () => openImprove(part) }),
      course: (name, id) => go(() => showCourse(courseDeps(), id).catch(() => openOpenings())),
      book: (name, id, at) => visitBook(id, at, { label: "What to improve", go: back(part, "").go }),
      tactic: (name, id) => go(() => openTactics(id)),
      plans: (name, id) => go(() => openPlans(id)),
      opening: (name, id) => go(() => openOpenings(id)),
      ending: (name, id) => go(() => openEndgames(id)),
      puzzles: (name, key, ids) => go(() => openRun(key, back(part, "Improve"), ids)),
    } };
}

// The top of the home page (today.js): one button for what comes now, today's plan with the reason for every step,
// and what it rests on: your rating in each part of the game, and what changed in your games. Without games the
// ratings are four buttons, one a skill.
const changePic = (pic, wrong) => `${stillBoard(pic.fen, pic.side)}<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(pic.uci, wrong ? WRONG : MINE, pic.side === "b")}</svg>`;
const todayCode = () => import("./today.js?v=20261234a");
// Your accounts, else the names your games came in under: where you play, and where your next game is looked for.
const playAccounts = () => { const typed = yourAccounts(); return typed.length ? typed : accountsIn(state.games).slice(0, 2); };
const playSite = () => (playAccounts()[0] || {}).site || remembered("site", "chesscom");
async function homeRecommend() {
  // Your rating is the one the Road to 2000 goes by (road.js): by the rating you typed there, else by your games.
  const now = roadStanding(state.games), spots = state.games.length ? weakSpots(state.games) : null;
  if (!now && !questRating() && !(spots && spots.cats[0])) return;
  // Your habit gets a moment the first time; when that is not enough, the weak spot stands there and the habit is ready at the next visit.
  const kept = spots ? knownHabits() : null;
  const [today] = await Promise.all([todayCode().catch(() => null), !spots ? null : kept || Promise.race([learnHabits(), new Promise((done) => setTimeout(done, 900, null))])]);
  if (kept && kept.old) setTimeout(() => (window.requestIdleCallback || setTimeout)(() => learnHabits()), 1500);
  const box = document.getElementById("home-recommend");
  if (!box || !today) return;
  let skills = state.games.length ? knownSkills() : null;
  // His king picture (Sebastian, 2026-12-24: "more simple and modern"): the wide one on a computer, beside the
  // button; the tall one on a phone, above it.
  box.innerHTML = `${state.games.length ? `<div class="td-first"><div id="rec-skills">${ratingTiles(skills)}</div></div>` : ""}<div class="rec-top"><picture><source media="(max-width: 959.98px) and (min-height: 500.02px), (max-width: 959.98px) and (orientation: portrait)" srcset="art/home-banner-phone.webp?v=${ART_V}" width="1200" height="2133"><img class="rec-banner" src="art/home-banner.webp?v=${ART_V}" alt="" width="2400" height="1350" onerror="this.remove()"></picture>
    <div id="today"></div></div>
    ${state.games.length ? "" : `<h3 class="td-based">Pick a skill</h3>${`<div class="rec-ladder">${["Tactics", "Endgames", "Strategy", "Openings"].map((name, i) => `<button class="rung" data-rung="${i}"><b>${name}</b></button>`).join("")}</div>`}`}`;
  const draw = mountToday(document.getElementById("today"), today, () => skills);
  box.hidden = false;
  if (state.games.length) homeSlide(box);
  const parts = document.getElementById("rec-skills");
  if (parts) {
    parts.onclick = (e) => {
      const b = e.target.closest("[data-skill]");
      if (!b) return;
      track("recommend-skill");
      window.scrollTo(0, 0);
      go(() => openImprove(b.dataset.skill));
    };
    setTimeout(() => (window.requestIdleCallback || setTimeout)(() => learnSkills().then((now) => {
      if (!box.isConnected || JSON.stringify(now) === JSON.stringify(skills)) return;
      skills = now;
      parts.innerHTML = ratingTiles(skills);
      draw();
    }).catch(() => {})), skills ? 1500 : 0);
  }
  // A rung opens its practice (Sebastian, 2026-12-21: "click on end games, it immediately takes
  // you to end game, the relevant things that you can practice it on").
  for (const b of box.querySelectorAll("[data-rung]")) b.onclick = () => {
    track("recommend-rung");
    window.scrollTo(0, 0);
    const i = Number(b.dataset.rung);
    return go([showPuzzles, openEndgames, openPlans, openOpenings][i]);
  };
}

// What stands out in your games, on the Overview of the Profile: what changed, and the habit that costs you most
// (Sebastian, 2026-12-26: off the home page, "I can find it in overview").
async function mountFacts(box) {
  let drawn = "";
  const draw = (skills) => {
    if (!box.isConnected) return;
    const habit = (knownHabits() || { list: [] }).list[0], change = skills && skills.change;
    box.hidden = !habit && !change;
    const html = `${habit ? `<div class="card rec-main">
      ${habit.pic ? `<div class="rec-board">${stillBoard(habit.pic.fen, habit.pic.side, habit.pic.last)}<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${habit.pic.marks.map((a) => miniArrow(a.uci, a.color, habit.pic.side === "b", a.dashed)).join("")}</svg></div>` : ""}
      <div class="rec-what"><span class="tile-badge">Your habit</span>
        <h3>${esc(habit.title)}</h3>
        ${habit.share ? `<div class="plan-row weak-row first"><div class="bar"><i style="width:${Math.max(2, habit.share)}%"></i></div>
          <div class="line"><span class="count">${percent(habit.share)} of your lost points · ${habit.count} times</span></div></div>` : ""}
        <button class="btn quiet" id="rec-habit">Look at it</button></div></div>` : ""}
    ${change ? `<div class="card" id="rec-change">${changeCard(change, changePic)}</div>` : ""}`;
    if (html === drawn) return;
    box.innerHTML = drawn = html;
    const lesson = document.getElementById("rec-habit");
    if (lesson) lesson.onclick = () => { track("recommend-habit"); go(() => openHabit(habit.key)); };
    // What changed in your games, or another approach for a part that stays weak (changes.js). Its buttons come with the code behind it.
    const changed = document.getElementById("rec-change");
    if (changed) changed.onclick = (e) => {
      const c = change, b = e.target.closest("[data-do], .imp-board");
      if (!c || !b || (!b.dataset.do && !c.look)) return;
      const at = c.parts[0];
      later(skillsCode, ({ wireChange }) => {
        const one = changed.querySelector("[data-change]");
        if (!one) return;
        wireChange(one, c, improveDeps(at));
        b.onclick(e);
      });
    };
  };
  draw(knownSkills());
  await learnHabits().catch(() => {});
  learnSkills().then(draw, () => draw(knownSkills()));
}

// Today's button and plan (today.js) in `card`: on the home page, and in the Stats without the button. `skills()` = your ratings
// as they are known now. Gives a function that draws it again.
// The home page has more sides, to the right: the study session (his words: "another slide where it goes to some deep thing where
// you can actually learn and work on your mistakes") and the Woodpecker (Sebastian, 2026-12-31: "make the home screen slidable. So
// then you can slide to the woodpecker section"). The browser's own sideways scrolling does the sliding.
let homeSideAt = 0;         // the side that shows, kept when the page is drawn again and when you come back
// The sides after the first one, from left to right: { id, label, track, draw(side) fills it, click(event) }. Another side
// is one more entry here; the arrows and the place you were at follow the list.
const HOME_SIDES = [
  { id: "study", label: "Study session", track: "home-study",
    draw: async (side) => {
      const [{ studySide }, today] = await Promise.all([import("./routineview.js?v=20261234a"), todayCode()]), theme = dayTheme(today).today;
      const [opening, book] = await Promise.all([todaysOpening(roadFor(theme)).catch(() => null), todaysBook(true).catch(() => null)]);
      const habit = (knownHabits() || { list: [] }).list[0], weak = withDay(today, theme, today.weakParts(knownSkills()));
      const why = today.reasons({ spots: weakSpots(state.games), habit, opening, weak, games: state.games }), name = (i) => ((why[i] || {}).name || "").replace(/^(.+): \1$/, "$1");
      side.innerHTML = studySide({ opening, book, mine: ownPicture(today), shares: dayShares(), why: { [OWN_STEP]: name(OWN_STEP), 3: name(3) } });
    },
    click: (e) => {
      const b = e.target.closest("[data-study]");
      if (!b) return;
      window.scrollTo(0, 0);
      if (b.dataset.study !== "go") return go(() => startRoutine("study", Number(b.dataset.study)));
      if (b.closest(".hs-study").querySelector(".hs-step.next") === null) startOver(true);
      go(() => startRoutine("study"));
    } },
  { id: "wdp", label: "Woodpecker", track: "home-woodpecker",
    draw: (side) => import("./woodpecker.js?v=20261234a").then((m) => { side.innerHTML = m.homeSide(); }),
    click: (e) => { if (e.target.closest("[data-hw]")) { window.scrollTo(0, 0); go(() => openWoodpecker(true)); } } },
];
// Amber arrows at the page's edges go to the side before and the next one (Sebastian, 2026-12-31: "ambery yellow arrows
// on the page instead of those knobs at the top, and make them slightly transparent").
function homeSlide(box) {
  if (box.parentElement.classList.contains("hs-pane")) return;
  const wrap = document.createElement("div"), slide = document.createElement("div"), names = ["Today", ...HOME_SIDES.map((x) => x.label)];
  wrap.id = "home-sides";
  slide.id = "home-slide";
  slide.innerHTML = `<div class="hs-pane"></div>${HOME_SIDES.map((x) => `<div class="hs-pane" id="hs-${x.id}"></div>`).join("")}`;
  const arrow = (way) => `<button class="hs-arrow ${way < 0 ? "back" : "on"}" data-way="${way}" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${way < 0 ? "M15 4l-8 8 8 8" : "M9 4l8 8-8 8"}"/></svg></button>`;
  box.before(wrap);
  wrap.innerHTML = arrow(-1) + arrow(1);
  wrap.prepend(slide);
  slide.firstChild.append(box);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches, last = HOME_SIDES.length;
  const left = (i) => slide.children[i].offsetLeft - slide.firstChild.offsetLeft;
  const at = () => { let best = 0; for (let i = 1; i <= last; i++) if (Math.abs(left(i) - slide.scrollLeft) < Math.abs(left(best) - slide.scrollLeft)) best = i; return best; };
  let shown = -1;
  const mark = () => {
    const now = slide.clientWidth ? at() : 0;
    if (now === shown) return;
    const first = shown < 0;
    shown = homeSideAt = now;
    wrap.querySelectorAll(".hs-arrow").forEach((b) => {
      const to = now + Number(b.dataset.way);
      b.hidden = to < 0 || to > last;
      if (!b.hidden) b.setAttribute("aria-label", names[to]);
    });
    if (now && !first) { track(HOME_SIDES[now - 1].track); if (slide.getBoundingClientRect().top < 0) slide.scrollIntoView(); }
  };
  slide.addEventListener("scroll", mark, { passive: true });
  homeSideAt = Math.min(homeSideAt, last);
  if (homeSideAt) slide.scrollLeft = left(homeSideAt);
  mark();
  wrap.onclick = (e) => {
    const b = e.target.closest(".hs-arrow");
    if (b) slide.scrollTo({ left: left(shown + Number(b.dataset.way)), behavior: calm ? "auto" : "smooth" });
  };
  HOME_SIDES.forEach((x, i) => {
    const side = slide.children[i + 1];
    side.onclick = x.click;
    Promise.resolve().then(() => x.draw(side)).catch(() => { side.hidden = true; mark(); });
  });
}

function mountToday(card, today, skills = knownSkills, button = true) {
  const spots = state.games.length ? weakSpots(state.games) : null, newest = state.games.slice().sort(byNewest), site = playSite();
  const now = roadStanding(state.games), road = { rating: now && now.rating, signs: roadSigns(now ? now.site : site) };
  let opening = null, week = null, more = null;
  const plan = () => {
    const at = today.turn(state.games.length), mine = ownPicture(today), weak = today.weakParts(state.games.length ? skills() : null), habits = spots ? knownHabits() : null;
    let game = null;
    if (at === "review") {
      const moves = gameMoves(newest[0]), end = moves[moves.length - 1];
      game = { opponent: newest[0].opponent, pic: end && { fen: end.after, side: newest[0].colour === "Black" ? "b" : "w", last: squaresOf(end.uci) } };
    }
    const plan = dayTheme(today, state.games.length ? skills() : null), work = plan.today.pic || (weak[0] && weak[0].work.pic);
    week = plan;
    more = today.nextPart(weak, week.today.key);
    return today.todayHtml({ turn: at, week, more, works: today.works(state.games.length ? skills() : null), site, game, button, road, tag: newTag(button ? "one-button" : "one-plan"),
      why: today.reasons({ spots, habit: habits && habits.list[0], opening, weak: withDay(today, week.today, weak), games: newest }),
      pics: { ...(opening ? { 0: linePicture(opening) } : {}), ...(work && work.uci ? { 3: { fen: work.fen, side: work.side, last: [], hits: [work.uci] } } : {}), ...(mine ? { [OWN_STEP]: mine } : {}) } });
  };
  const draw = () => { if (card.isConnected) card.innerHTML = plan(); };
  draw();
  // The opening of today: first what your opponents play, worked out once a day, then the line that answers it.
  const known = state.games.length && !trainedToday() ? import("./roadview.js?v=20261234a").then((m) => m.findTraining(roadDeps())).catch(() => {}) : null;
  Promise.resolve(known).then(() => todaysOpening(roadFor(week.today))).then((found) => { opening = found; draw(); }).catch(() => {});
  card.onclick = (e) => {
    const step = e.target.closest("[data-today]"), pressed = e.target.closest("#today-go, #today-play"), day = e.target.closest("[data-day]"), part = e.target.closest("[data-part]"), way = e.target.closest("[data-road]"), at = today.turn(state.games.length);
    if (e.target.closest("[data-recap]")) { track("today-recap"); window.scrollTo(0, 0); return go(openRecap); }
    if (!step && !pressed && !day && !part && !way) return;
    const top = () => window.scrollTo(0, 0), train = (n) => { track("today-train"); top(); go(() => startRoutine("home", n)); };
    // A game on your own site opens beside this page (the button is a link); here the button then waits for that game.
    const played = () => { track("today-play"); today.wentToPlay(state.games.length); setTimeout(draw, 400); };
    if (way) { track("today-road"); top(); return go(openRoad); }
    if (part) { top(); return go(() => openImprove(part.dataset.part)); }
    if (day) {
      const { theme, state: how } = week.days[Number(day.dataset.day)], habit = (knownHabits() || { list: [] }).list[0];
      if (how === "today") { firstStep(); return train(); }
      top();
      if (theme.key === today.HABIT) return habit && go(() => openHabit(habit.key));
      return go(() => openImprove(theme.key));
    }
    if (step) {
      const n = Number(step.dataset.today);
      if (n !== today.PLAY_STEP) return train(n);
      window.open(today.playUrl(site), "_blank", "noopener");
      return played();
    }
    if (pressed.id === "today-play") return played();
    if (at === "train" || at === "play") {
      firstStep();
      if (at === "play" && more) {                    // the day is done: on to the next part of your game that asks for work
        const key = more.key;
        track("today-more"); today.wentOn(); top();
        return go(() => openImprove(key));
      }
      if (at === "play") startOver();                 // nothing is known of your game yet: another round
      return train();
    }
    if (at === "load") return loadPlayed(pressed);
    track("today-review");
    window.scrollTo(0, 0);
    today.lookedOver();
    reviewLoadedGame(newest[0], { back: showHome, backLabel: "Home" });
  };
  return draw;
}

// The games you played since you left for your site, from the button of the home page. `quiet`: you came back
// to this page and did not ask; then only a game that is there says something.
async function loadPlayed(button, quiet = false) {
  const mine = playAccounts(), site = siteName(playSite());
  if (!canFetch() || !mine.length) return quiet ? null : go(showImport);
  if (state.importing) return quiet ? null : toast("Your games are already being analysed.");
  if (button) { button.disabled = true; button.textContent = "Loading…"; }
  const controller = new AbortController(), again = () => { if (button && button.isConnected) { button.disabled = false; button.textContent = "Load my game"; } };
  state.importing = controller;
  let records = [];
  try {
    const { games, reached } = await newestOf(mine, 10, quiet ? () => {} : waitChip, controller.signal), fresh = newestFirst(games).slice(0, 10);
    if (!fresh.length) {
      if (!quiet) toast(reached ? `No new game on ${site} yet. A finished game can take a few minutes to show up there.` : `${site} could not be reached just now.`, !reached);
      return;
    }
    busyCard(true);
    try { ({ records } = await analyseGames(fresh, mine[0].name, SPEEDS.fast, controller.signal, howFar(fresh.length, 10))); }
    catch (err) { records = these(fresh); if (!(err && err.name === "AbortError")) toast(notAnalysed(err), true); }
    if (records.length) {
      track("today-loaded");
      rememberSeenGames();
      state.fresh = { games: records.length, ids: records.flatMap((g) => g.mistakes.filter(core.clearIdea).map((m) => m.id)) };
    }
  } finally {
    state.importing = null;
    waitChip(null);
    busyCard(false);
    again();
  }
  if (records.length && document.getElementById("today")) showHome();
}
// Back from your game: it is looked for once, without a tap.
document.addEventListener("visibilitychange", () => {
  const button = document.visibilityState === "visible" && document.getElementById("today-go");
  if (button) todayCode().then((today) => { if (today.waiting(state.games.length) && today.awayFor() > 120000) loadPlayed(button, true); }).catch(() => {});
});

// What the slips in the training itself add to a part of your game, in rating points (adapt.js): trouble in two of three tries counts a hundred.
const behindInTraining = (key) => { const t = adapt.trouble(adapt.stageOf(key)); return t === null ? 0 : Math.round((t - 0.35) * 300); };
// How much of today's training goes to the opening, the middlegame and the endgame: more to the part your games and your training say is behind.
const dayShares = () => { const known = state.games.length ? knownSkills() : null; return adapt.shares(known ? known.parts : []); };
// Your week (week.js), with the theme of today, and what the training of today goes by.
function dayTheme(today, skills = state.games.length ? knownSkills() : null) {
  const habit = state.games.length ? (knownHabits() || { list: [] }).list[0] : null, pic = habit && habit.pic;
  return today.week({ weak: today.weakParts(skills), trained: trainedOn, begun: halfWay() > 0 || doneToday(), behind: behindInTraining,
    habit: habit && { title: habit.title, ids: habit.ids, share: habit.share, pic: pic && { fen: pic.fen, side: pic.side, last: pic.last || [] } } });
}
/** Your weakest parts with the one of today's theme first, and in it the thing that day is about. */
function withDay(today, theme, weak) {
  if (theme.key === today.HABIT) return weak;
  const part = weak.find((p) => p.key === theme.key), work = { name: theme.name || theme.part, side: theme.side, set: theme.set, ids: theme.ids, pic: theme.pic };
  return [{ ...(part || { key: theme.key, name: theme.part, rating: theme.rating }), courses: [...new Set([...theme.courses, ...((part && part.courses) || [])])], work }, ...weak.filter((p) => p !== part)];
}
// The road to your next openings, and on a day about an opening that one.
const roadFor = (theme) => ({ ...(roadTraining() || {}), about: theme.key === "openings" ? theme.courses.filter((id) => !id.startsWith("book")) : [] });

// Your own mistakes for today's training: first what the day is about, then one of the habit that costs you most and one from each of
// your two weakest parts, then the others, the costliest first. What you solved, or have seen and is not due again, stays out.
function ownToPractise(today, theme = dayTheme(today).today) {
  const habit = (knownHabits() || { list: [] }).list[0], day = core.today(), all = new Map(allMistakes().map((m) => [m.id, m]));
  const good = (id) => { const m = all.get(id); return m && core.clearIdea(m) && !(m.box >= 5) && (!m.seen || !m.due || m.due <= day); };
  const lists = [(habit && habit.ids) || [], ...today.weakParts(knownSkills()).slice(0, 2).map((p) => p.work.ids)].map((ids) => ids.filter(good));
  const first = [...theme.ids.filter(good).slice(0, theme.key === today.HABIT ? 5 : 2), ...[0, 1, 2].flatMap((i) => lists.map((ids) => ids[i]))].filter(Boolean);
  return [...new Set([...first, ...[...all.values()].sort((a, b) => b.drop - a.drop).map((m) => m.id).filter(good)])];
}
// The first of them as a picture, with the move you played in red.
function ownPicture(today) {
  const [id] = state.games.length ? ownToPractise(today) : [], { mistake: m } = (id && findMistake(id)) || {};
  ownMistakes(Boolean(m));
  return m ? { fen: m.fen, side: m.fen.split(" ")[1], last: m.last_move ? squaresOf(m.last_move) : [], hits: m.played ? [sanToUci(m.fen, m.played)] : [] } : null;
}

// "What's new", day by day (Sebastian, 2026-12-23: "make it per day ... if you click on one
// day, it'll show you everything that we did in a day"): the last week of work as days to
// open, the older days under Earlier. The lines come from whatsnew.js; one about another page opens it.
const UPDATE_DAYS = 7;
function updatesCard() {
  const days = updateDays(aiCoach.available());
  if (!days.length) return "";
  const at = state.updatesAt || (state.updatesAt = { open: new Set(), top: 0 });      // what you opened stays open
  const names = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }), name = (d) => names.format(new Date(`${d}T00:00:00Z`));
  const line = (u) => (u.view === "home" ? `<div class="upd-row"><span>${esc(u.title)}</span></div>`
    : `<button class="upd-row" data-upd="${u.view}"><span>${esc(u.title)}</span><span class="course-go" aria-hidden="true">›</span></button>`);
  const fold = (key, label, count, body) => `<details class="upd-day" data-day="${key}"${at.open.has(key) ? " open" : ""}>
    <summary><span class="upd-date">${label}</span><span class="upd-count">${count}</span></summary>
    <div class="upd-list">${body}</div></details>`;
  const day = (d) => fold(d.date, name(d.date) + (d === days[0] && d.fresh ? `<span class="new-tag">New</span>` : ""),
    `${d.items.length}<span> update${d.items.length === 1 ? "" : "s"}</span>`, d.items.map(line).join(""));
  const older = days.slice(UPDATE_DAYS);
  return `<div class="card home-updates"><h3 class="section">What's new</h3>
    <div class="upd-days">${days.slice(0, UPDATE_DAYS).map(day).join("")}
      ${older.length ? fold("earlier", "Earlier", `${older.length} day${older.length === 1 ? "" : "s"}`, older.map(day).join("")) : ""}</div></div>`;
}

function wireUpdates() {
  const box = view.querySelector(".upd-days"), at = state.updatesAt;
  if (!box) return;
  if (at.top) box.scrollTop = at.top;                  // setting it makes the browser lay out the whole page
  box.onscroll = () => { at.top = box.scrollTop; };
  for (const d of box.querySelectorAll("details")) d.ontoggle = () => {
    const key = d.dataset.day;
    if (d.open === at.open.has(key)) return;            // it was drawn this way
    if (!d.open) { at.open.delete(key); return; }
    at.open.add(key);
    // On wide screens the list scrolls inside the card: bring what just opened into view.
    const hidden = d.offsetTop + d.offsetHeight - box.scrollTop - box.clientHeight;
    if (hidden > 0 && box.scrollHeight > box.clientHeight) box.scrollTo({ top: Math.min(d.offsetTop, box.scrollTop + hidden), behavior: "smooth" });
  };
  for (const b of box.querySelectorAll("[data-upd]")) b.onclick = () => { window.scrollTo(0, 0); openRoute({ view: b.dataset.upd }); };
}

function showHome() {
  state.puzzle = null;
  state.replay = null;
  setNav("home");
  const mistakes = allMistakes();
  const plan = core.planSession(mistakes);

  // Recommended for you leads the page (Sebastian, 2026-12-21: "more important to improving
  // your game"); the Story banner lives on the Story page only.
  let html = `<div class="card wide recommend" id="home-recommend" hidden></div>`;

  state.finale = null;
  const saved = state.run && !state.run.drop && !state.run.walk && state.run.pos < state.run.ids.length ? state.run : loadRun();
  if (saved) state.run = saved;
  // With games the page is the button and the plan, and nothing else (Sebastian, 2026-12-26: "There is one button, you press
  // it, and then you get better at playing chess. And that's it"). Your games, how you play and what's new are on the Profile.
  if (!state.games.length) html += mainCard(plan, saved, "", mistakes, true);

  if (state.engineState === "failed") {
    html += `<div class="verdict error"><strong>The chess engine could not start in this browser.</strong>
      Analysis and answer checking are unavailable.</div>`;
  }

  const canOpen = state.install === "installed" && state.desktop && state.desktop.install.open;
  if (state.install === "available" || canOpen) {
    html += `<button class="btn secondary" id="install">${canOpen ? "Open the desktop app" : "Install as a desktop app"}</button>`;
  }
  html += `<p class="footnote">${esc(STORAGE_NOTE[state.store.kind])}</p>
    <p class="footnote">Engine: <span id="engine-name">${engineName()}</span> via
      <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noopener">stockfish.js</a> (GPLv3).
      Rules: chess.js. Piece drawings: python-chess. Version ${VERSION}.${WEB ? `
      <a href="https://github.com/Swalonker/ChessCoach" target="_blank" rel="noopener">Source code</a>.
      <a href="about.html">About</a>.` : ""}</p>`;
  const kept = keepEarly(html);
  if (!kept) view.innerHTML = html;
  homeRecommend();
  const demo = document.getElementById("demo");
  if (kept) writeJson(DEMO_KEY, 0);        // its board already plays the first game
  else if (demo) playDemo(demo);

  const toPuzzles = document.getElementById("to-puzzles");
  if (toPuzzles) toPuzzles.onclick = () => { window.scrollTo(0, 0); showPuzzles(); };
  const resume = document.getElementById("resume");
  if (resume) resume.onclick = () => showPuzzle();
  const start = document.getElementById("start");
  if (start) start.onclick = () => {
    state.run = { ids: plan.ids, pos: 0, results: [] };
    saveRun();
    track("session-started");
    showPuzzle();
  };
  for (const id of ["import", "main-import"]) {
    const button = document.getElementById(id);
    if (button) button.onclick = showImport;
  }
  wireMain();
  const installButton = document.getElementById("install");
  if (installButton) installButton.onclick = () => {
    // Called straight from the click, as the platform requires.
    const action = canOpen ? state.desktop.install.open() : state.desktop.install.request();
    action.then(refreshInstall, () => toast("The app could not be installed from here.", true));
  };
}


// ------------------------------------------------------------- puzzles
// Everything about puzzles on one page (Sebastian, 2026-12-21: off the main page,
// "in the puzzle area, where you can just do a puzzle and you can select certain
// puzzles"; 2026-12-23: "include your puzzles from your games, but also put in all of
// the other ones from Lichess"): your games beside Lichess, a board for every theme,
// then the drop-in run, your weak spots and your best move. The Lichess side lives in
// puzzlesview.js; without it (no connection) the page shows your own puzzles.
const puzzlesView = () => import("./puzzlesview.js?v=20261234a");
const lichessDeps = () => ({ stillBoard, start: (puzzlePeak(), puzzleStart()), live: liveTactics, tried: yoursTried });

function showPuzzles() {
  // Back from a run: the page stands where you left it.
  const y = state.tactics && state.tactics.feed && state.puzzlesAt || 0;
  state.puzzle = null;
  state.replay = null;
  state.finale = null;
  state.tactics = null;
  later(() => puzzlesView().then((m) => m.load().then(() => m)).catch(() => null), (lichess) => { drawPuzzles(lichess); window.scrollTo(0, y); });
}

// The mistake everybody has made once: 3...Nf6 lets the queen mate on f7.
const FIRST_SLIP = { fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR", uci: "g8f6" };

function drawPuzzles(lichess) {
  setNav("puzzles");
  track("view-puzzles");
  const mistakes = allMistakes(), plan = core.planSession(mistakes), n = mistakes.filter(core.clearIdea).length;
  const saved = state.run && !state.run.drop && !state.run.walk && state.run.pos < state.run.ids.length ? state.run : loadRun();
  if (saved) state.run = saved;
  const favourites = mistakes.filter((m) => m.fav).map((m) => m.id);
  const ownCount = own.myPuzzles().length;
  const spots = weakSpots(state.games), cats = spots ? spots.cats : [];
  const next = findMistake(saved ? saved.ids[saved.pos] : plan.ids[0]);
  const chip = (id, name, count) => `<button class="plan-chip" id="${id}">${name}${count ? ` <span>${count}</span>` : ""}</button>`;

  // Your own puzzles: the board is the one that comes next.
  const mine = `<section class="pz-half">
      ${next ? `<button class="pz-next" id="mine-board" aria-label="Your next puzzle">${stillBoard(next.mistake.fen, next.mistake.fen.split(" ")[1], next.mistake.last_move ? squaresOf(next.mistake.last_move) : [])}</button>`
        : `<span class="pz-next">${stillBoard(FIRST_SLIP.fen, "w")}<svg class="mini-arrows" viewBox="0 0 8 8">${miniArrow(FIRST_SLIP.uci, WRONG, false)}</svg></span>`}
      <div class="pz-what"><p class="eyebrow">From your games</p>
        <h2>${n ? `${n.toLocaleString("en-US")} puzzle${n === 1 ? "" : "s"}` : "Your mistakes become puzzles"}</h2></div>
      ${saved ? `<button class="btn" id="resume">Continue: ${placeIn(saved)}</button>`
        : plan.ids.length ? `<button class="btn" id="start">Practise ${plan.ids.length} puzzles</button>`
        : state.games.length ? "" : `<button class="btn" id="puzzles-load">Load your games</button>`}
      <div class="pz-more">${saved && plan.ids.length ? chip("start", "New set", plan.ids.length) : ""}${favourites.length ? chip("favourites", "★ Favourites", favourites.length) : ""}${ownCount
        ? chip("own-puzzles", "✂ Your own", ownCount) : ""}${chip("puzzles-routine", "Daily routine")}</div>
    </section>`;
  const theirs = lichess ? `<section class="pz-half">
      <button class="pz-next" id="lichess-board" aria-label="The next Lichess puzzle">${stillBoard("8/8/8/8/8/8/8/8", "w")}</button>
      <div class="pz-what"><p class="eyebrow">From Lichess${newTag("lichess-themes")}</p>
        <h2>${lichess.total()} puzzles</h2><p class="pz-level">Level <b>${lichess.level(lichessDeps())}</b></p></div>
      <button class="btn" id="lichess-start">Mixed puzzles</button>
      <div class="pz-more" id="lichess-level">${lichess.levelHtml()}</div>
    </section>` : "";

  view.innerHTML = `<div class="card wide pz-top${lichess ? "" : " one"}">${state.games.length ? mine + theirs : theirs + mine}</div>
    ${lichess ? `<div class="card wide pz-sets" id="lichess-sets"></div>` : ""}
    ${state.games.length ? `<div class="card wide combo-card">
      <div class="combo-col drop-card"><p class="eyebrow">Drop-in run</p>
      <h2>Opening, middlegame, endgame</h2>
      ${useLichess() ? pickerHtml() : ""}
      <button class="btn" id="drop-in">Whole game ⤓</button>
      <div class="drop-phases">
        <button class="btn quiet" data-focus="Opening">Opening</button>
        <button class="btn quiet" data-focus="Middlegame">Middlegame</button>
        <button class="btn quiet" data-focus="Endgame">Endgame</button>
      </div></div>
      ${weakCard().replace('<div class="card weak-card">', '<div class="combo-col weak-card">').replace(/Your weak spots · [^<]*/, "Recommended puzzles")}
      <div class="combo-col best-col"><p class="eyebrow">Your best move</p><div id="best-move">${bestMoveHtml()}</div></div>
    </div>` : ""}`;
  mountBoards(view, []);

  const on = (id, run) => { const el = document.getElementById(id); if (el) el.onclick = run; };
  const start = () => {
    state.run = { ids: plan.ids, pos: 0, results: [] };
    saveRun();
    track("session-started");
    showPuzzle();
  };
  on("resume", () => showPuzzle());
  on("start", start);
  on("mine-board", () => (saved ? showPuzzle() : start()));
  on("favourites", () => startDrill(favourites, "Favourites"));
  on("own-puzzles", () => startOwnPuzzles(null, showPuzzles));
  on("puzzles-routine", () => { window.scrollTo(0, 0); go(showRoutine); });
  on("puzzles-load", () => { window.scrollTo(0, 0); showHome(); });

  if (lichess) {
    const deps = lichessDeps();
    const nextBoard = async () => {
      const p = await lichess.upNext(lichess.MIXED, deps).catch(() => null), el = document.getElementById("lichess-board");
      if (p && el) el.innerHTML = stillBoard(p.fen, p.me, squaresOf(p.last));
    };
    const levels = () => {
      const el = document.getElementById("lichess-level");
      el.innerHTML = lichess.levelHtml();
      for (const b of el.querySelectorAll("[data-pz-by]")) b.onclick = () => { lichess.setDifficulty(Number(b.dataset.pzBy)); levels(); nextBoard(); };
    };
    on("lichess-start", () => openRun(lichess.MIXED));
    on("lichess-board", () => openRun(lichess.MIXED));
    levels();
    nextBoard();
    // Your weak spots, each with a position of yours and the move you played in red.
    const tiles = cats.map((c, i) => {
      const pic = example(c.own);
      return { id: `weak-${i}`, name: c.name, tag: String(c.count), pic: pic ? lichess.slipBoard(deps, pic.fen, pic.side, pic.uci) : stillBoard("8/8/8/8/8/8/8/8", "w") };
    });
    lichess.drawSets(document.getElementById("lichess-sets"), tiles, deps,
      (id) => { const own = /^weak-(\d+)$/.exec(id); if (own) practiseWeak(cats[Number(own[1])]); else openRun(id); });
  }

  if (!state.games.length) return;
  document.getElementById("drop-in").onclick = () => { window.scrollTo(0, 0); startDrop(); };
  for (const sel of view.querySelectorAll("[data-pick]")) sel.onchange = () => writeJson(PICK_KEY, { ...dropPick(), [sel.dataset.pick]: sel.value });
  const dropLevel = document.getElementById("drop-rating");
  if (dropLevel) dropLevel.oninput = () => { document.getElementById("drop-rating-out").textContent = `${dropLevel.value} Elo`; };
  for (const b of view.querySelectorAll("[data-focus]")) b.onclick = () => { window.scrollTo(0, 0); startDrop(b.dataset.focus); };
  wireWeakCard();
  const replay = view.querySelector("#best-move [data-game]");
  if (replay) replay.onclick = () => { const g = state.games.find((x) => x.key === replay.dataset.game); if (g) { window.scrollTo(0, 0); startWalk(g); } };
  if (document.querySelector("#best-move .finding")) findBestMove();
}

// A puzzle from your own games in such a run: the engine's moves as far as they show the idea.
function yoursInRun(id) {
  const { game, mistake: m } = findMistake(id) || {}, plies = m ? core.clearIdea(m) : 0;
  if (!plies) return null;
  return { id, fen: m.fen, me: m.fen.split(" ")[1], solution: plies > 1 ? m.best_pv.slice(0, plies) : [sanToUci(m.fen, m.best)], last: m.last_move || null, lastSan: m.last_san || "", own: true,
    game: `you against ${game.opponent || "your opponent"}`, slip: m.played };
}
// Its first try, kept as finish() keeps one of a session: solved means retired, a slip brings it back.
function yoursTried(id, clean) {
  const { game, mistake } = findMistake(id) || {};
  if (!mistake) return;
  Object.assign(mistake, { seen: Date.now() }, clean ? { box: 5 } : core.reschedule(mistake.box, false, false));
  state.stats.attempts += 1;
  state.stats.correct += clean ? 1 : 0;
  logAttempt("puzzle", id, clean);
  keepGame(game).then((ok) => ok && persist(() => state.store.saveStats(state.stats)))
    .then((ok) => { if (!ok && state.store.kind !== "memory") toast("This attempt could not be saved.", true); });
}

// Lichess puzzles that keep coming: one set of the Puzzles page, by its key ("fork") or
// its address (e4c5.org/puzzles/fork), or "mixed". Played by showTactic.
// `ids` = puzzles from your own games on the same thing: they come in between.
// `goal` = { n, name, go, met }: a drill of n puzzles. After the last one met() is called and the button leads to go().
function openRun(id, back = null, ids = [], goal = null) {
  if (document.getElementById("app").dataset.view === "puzzles") state.puzzlesAt = window.scrollY;
  later(() => puzzlesView().then((m) => m.load().then(() => m.run(id, lichessDeps(), ids.map(yoursInRun).filter(Boolean)))).catch(() => null), (run) => {
    if (!run) { toast("Those puzzles could not be loaded just now.", true); return showPuzzles(); }
    state.puzzle = null;
    state.replay = null;
    state.tactics = run;
    if (early.page) run.ledIn = run.pos;          // its board is there already: the moves before it are not played first
    run.goal = goal;
    run.back = back;               // { name, go } when another page than Puzzles opened it
    track("lichess-run");
    window.scrollTo(0, 0);
    showTactic();
  });
}


// ------------------------------------------------------ your best move
// The strongest move you played: one the engine also picks as best, that wins
// material, and preferably not a mate. Found once and kept (the 2: a new way of finding it).
const BEST_KEY = "chess-coach.best-move";
const bestSig = () => "2:" + state.games.length + ":" + (state.games.slice().sort(byNewest)[0] || {}).key;

let bestMoves = { sig: "", list: [] };          // they are asked for twice when the page opens
function bestMoveCandidates() {
  if (bestMoves.sig === bestSig()) return bestMoves.list;
  const found = [];
  for (const g of state.games.slice().sort(byNewest).slice(0, 40)) {
    let plies;
    try { plies = gameMoves(g); } catch (err) { continue; }
    const me = g.colour === "White" ? "w" : "b";
    const bad = new Set(g.mistakes.map((m) => plyOf(g, m.fen)));
    const lead = plies.map((m) => materialLead(m.after, me));                 // after each move
    plies.forEach((m, i) => {
      if (i < 8 || m.color !== me || bad.has(i) || /[#=]/.test(m.san)) return;
      const gain = lead[Math.min(plies.length - 1, i + 3)] - lead[i - 1], reply = plies[i + 1];
      // Not every trade that they begin: what they take has to be a real loss, had you nothing better than to take back.
      const sacrifice = gain >= 0 && lead[i + 1] < lead[i - 1] && gainOf(new Position(m.after), reply.uci.slice(0, 2), reply.uci.slice(2, 4)) >= 2;
      // A quiet move or a sacrifice that still wins is the most impressive kind.
      // Taking a loose piece is easy; material that only falls a few moves later
      // (a fork, a pin, a quiet threat) is what stronger players find.
      const now = lead[i] - lead[i - 1], delayed = gain - Math.max(0, now);
      const score = 0.5 * gain + delayed + (sacrifice ? 3 : 0) + (!/x/.test(m.san) && gain >= 2 ? 1.5 : 0)
        + (/\+/.test(m.san) ? 0.3 : 0) - (m.san[0] === "K" ? 2 : 0);
      if (gain >= 2 || sacrifice) found.push({ key: g.key, ply: i, score, gain, sacrifice });
    });
  }
  bestMoves = { sig: bestSig(), list: found.sort((a, b) => b.score - a.score).slice(0, 8) };
  return bestMoves.list;
}

function bestMoveHtml() {
  const saved = readJson(BEST_KEY, null);
  if (saved && saved.sig === bestSig()) return bestMoveBody(saved);
  const first = bestMoveCandidates()[0];
  return `<div class="finding">${first ? bestMoveBody({ ...first, checking: true }) : `<p class="muted">Play a few games and your best move shows up here.</p>`}</div>`;
}

function bestMoveBody(b) {
  const g = state.games.find((x) => x.key === b.key);
  if (!g) return "";
  const plies = gameMoves(g), m = plies[b.ply];
  if (!m) return "";
  const me = g.colour === "White" ? "w" : "b", no = Number(m.before.split(" ")[5]);
  const what = b.checking ? "Checking it with the engine…" : b.why ? `${rich(b.why)} The engine's own first choice.`
    : b.sacrifice ? "You gave up material first and got it back." : `In the game it won about ${b.gain} points of material.`;
  return `${stillBoard(m.after, me, squaresOf(m.uci))}
    <p class="best-line"><strong>${no}${me === "w" ? "." : "…"} ${esc(m.san)}!</strong> against ${esc(g.opponent)}</p>
    <p class="muted">${what}</p>
    <button class="btn quiet" data-game="${esc(g.key)}">Replay this game ▶</button>`;
}

async function findBestMove() {
  const list = bestMoveCandidates();
  if (!list.length || state.importing) return;
  let pick = null;
  try {
    await state.engine.start();
    for (const c of list) {
      const m = gameMoves(state.games.find((x) => x.key === c.key))[c.ply];
      const line = (await core.evaluatePosition(state.engine, m.before, DAILY_NODES)).pv.slice(0, 7);
      if (line[0] !== m.uci) continue;
      // It has to win something against the best answer too, not only because they went wrong.
      const idea = core.ideaOf({ fen: m.before, best: m.san, tag: "" }, line);
      if (!/^(Win|Checkmate|Defence)/.test(idea.title)) continue;
      // The more it wins the better, and a quiet move or a sacrifice is harder to find than a capture.
      const worth = Math.min(9, swing(m.before, line)) + (idea.title === "Checkmate" ? 6 : 0) + (c.sacrifice ? 4 : 0) + (/x/.test(m.san) ? 0 : 3);
      if (!pick || worth > pick.worth) pick = { ...c, why: idea.short, worth };
    }
  } catch (err) { pick = null; }
  pick = pick || list[0];
  writeJson(BEST_KEY, { ...pick, sig: bestSig() });
  const el = document.getElementById("best-move");
  if (!el) return;
  el.innerHTML = bestMoveBody(pick);
  const b = el.querySelector("[data-game]");
  if (b) b.onclick = () => { const g = state.games.find((x) => x.key === b.dataset.game); if (g) { window.scrollTo(0, 0); startWalk(g); } };
}

// ------------------------------------------------------- weak spots
// Your mistakes by category: where you make the most, and how to practise each.
const TREND = { better: "↓ fewer lately", worse: "↑ more lately" };

// A share next to a count: fifteen mistakes are never "0%" of anything.
const percent = (n) => (n ? `${n}%` : "&lt;1%");

function weakRow(c, i) {
  return `<div class="plan-row weak-row${i === 0 ? " first" : ""}">
    <div class="line"><span>${c.icon} ${esc(c.name)}</span>
      <span class="count weak-count">${c.count} mistake${c.count === 1 ? "" : "s"}${TREND[c.trend] ? ` · <em class="trend ${c.trend}">${TREND[c.trend]}</em>` : ""}</span>
      <span class="count">${percent(c.share)}</span></div>
    <div class="bar"><i style="width:${Math.max(2, c.share)}%"></i></div>
  </div>`;
}

function weakCard() {
  const spots = state.games.length ? weakSpots(state.games) : null;
  if (!spots || !spots.cats.length) return "";
  const plan = weekPlan(spots);
  const top = spots.cats[0];
  return `<div class="card weak-card"><p class="eyebrow">Your weak spots · ${spots.mistakes} mistakes in ${spots.games} game${spots.games === 1 ? "" : "s"}</p>
    <h2>Most of your points go on ${esc(top.name.toLowerCase())}</h2>
    ${spots.cats.slice(0, 3).map(weakRow).join("")}
    ${plan ? `<p class="weak-today">Today, day ${plan.today} of your plan: <strong>${esc(plan.focus.name)}</strong></p>` : ""}
    ${plan ? `<button class="btn" id="weak-today">Practise ${esc(plan.focus.name.toLowerCase())}</button>` : ""}
    <button class="btn quiet" id="weak-open">All weak spots and your plan</button></div>`;
}

// Practice for one category: Lichess puzzles of its theme at your level, with your own in between.
function practiseWeak(c) {
  const page = cameFrom();
  openRun(c.theme, { name: page.label.replace(/^Back to /, "").replace(/^./, (x) => x.toUpperCase()), go: () => goBackTo(page) }, c.ids);
}

function wireWeakCard() {
  const open = document.getElementById("weak-open");
  if (open) open.onclick = () => { window.scrollTo(0, 0); showWeakSpots(); };
  const today = document.getElementById("weak-today");
  if (today) today.onclick = () => {
    const plan = weekPlan(weakSpots(state.games));
    if (plan) practiseWeak(plan.focus);
  };
}

function showWeakSpots() {
  state.puzzle = null;
  state.replay = null;
  setNav("puzzles", { deep: true, tries: [] });
  document.getElementById("app").dataset.view = "weak";
  const page = cameFrom();
  track("view-weak-spots");
  const spots = weakSpots(state.games);
  if (!spots) {
    view.innerHTML = `<div class="card"><h2>No mistakes to sort yet</h2>
      <p class="muted">Load your games first. Each mistake the engine finds goes into a category here.</p>
      <button class="btn" id="weak-back">${page.label}</button></div>`;
    document.getElementById("weak-back").onclick = () => goBackTo(page);
    return;
  }
  const plan = weekPlan(spots);
  const top = spots.cats.slice(0, 3);

  // Your habits stand on top (habitsview.js): the thinking behind the mistakes, before their kinds.
  const kept = knownHabits(), habits = spots.mistakes >= HABITS_FROM && !(kept && !kept.list.length);
  const high = habits ? habitsHigh() : 0;
  let html = `${habits ? `<div class="habits-box" id="habits-box" data-waiting><div class="card wide hb-card"${high ? ` style="min-height:${high}px"` : ""}><p class="eyebrow">Your habits</p></div></div>` : ""}<div class="card wide weak-ranking"><p class="eyebrow">Your weak spots · ${spots.mistakes} mistakes in ${spots.games} game${spots.games === 1 ? "" : "s"}</p>
      <h2>Where you make the most mistakes</h2>
      <p class="muted">Each category's share of the winning chances you lost.</p>
      ${spots.cats.map(weakRow).join("")}
      <div class="weak-phases">${spots.phases.map((p) => `<span><strong>${p.share}%</strong> ${esc(p.name.toLowerCase())}</span>`).join("")}</div>
    </div>`;

  if (plan) {
    html += `<div class="card wide weak-plan"><p class="eyebrow">7 days · about 15 minutes a day</p>
      <h2>Your practice plan</h2>
      <ol class="weak-days">${plan.days.map((d) => {
        const now = plan.today >= d.from && plan.today <= d.to;
        return `<li class="${now ? "now" : plan.today > d.to ? "done" : ""}"><b>Day${d.from === d.to ? "" : "s"} ${d.from}${d.from === d.to ? "" : `–${d.to}`}${now ? " · today" : ""}</b>
          <span><strong>${esc(d.cat.name)}</strong><small>${d.cat.ids.length ? `Lichess, with ${d.cat.ids.length} from your games` : "From Lichess"}</small></span></li>`;
      }).join("")}
        <li><b>Day 8</b><span><strong>Load your new games</strong></span></li></ol>
      <button class="btn" id="weak-go">Start today: ${esc(plan.focus.name.toLowerCase())}</button></div>`;
  }

  html += `<div class="weak-top">${top.map((c, i) => `<div class="card weak-cat">
      <p class="eyebrow">#${i + 1} weak spot · ${percent(c.share)} of lost chances</p>
      <h2>${c.icon} ${esc(c.name)}</h2>
      <p class="muted">${esc(c.what)}</p>
      <p class="weak-habit"><strong>In your games:</strong> ${esc(c.habit)}</p>
      <button class="btn ${i ? "quiet" : ""}" data-weak="${i}">Practise</button>
    </div>`).join("")}</div>`;
  html += `<button class="btn secondary" id="weak-back">${page.label}</button>`;
  view.innerHTML = html;
  const box = document.getElementById("habits-box");
  if (box) habitsCode().then(({ fillHabits }) => fillHabits(box, habitDeps(), kept)).then(() => {
    const card = box.isConnected && !box.hidden && !box.hasAttribute("data-waiting") ? box.querySelector(".hb-card") : null;
    if (card) try { localStorage.setItem(HABITS_HIGH, JSON.stringify({ w: window.innerWidth, h: Math.round(card.getBoundingClientRect().height) })); } catch (err) { /* this visit only */ }
  }).catch(() => { box.hidden = true; });
  // What the home page and the reviews show of it is kept from here on (the work is done once for both).
  if (habits ? !kept || kept.old : kept && kept.old) learnHabits();
  const go = document.getElementById("weak-go");
  if (go) go.onclick = () => practiseWeak(plan.focus);
  for (const b of view.querySelectorAll("[data-weak]")) b.onclick = () => practiseWeak(top[Number(b.dataset.weak)]);
  document.getElementById("weak-back").onclick = () => goBackTo(page);
}

// ------------------------------------------------------- your habits
// The thinking mistake behind your lost points (habits.js), with a lesson made of your own games (habitsview.js,
// fetched when it is needed). What the home page shows of it is kept from the last time it was worked out for
// these games, so that its card is there at once.
const HABITS_KEPT = "chess-coach.habits", HABITS_FROM = 20;      // from so many mistakes on there is something to tell
const habitsCode = () => import("./habitsview.js?v=20261234a");
const habitsFor = () => `${state.games.length}.${allMistakes().length}`;
// What is kept may be from before your latest games (`old`): a habit does not change with a few games, and the
// page of the habit works it out anew. It is no use once games were taken away or many came in.
function knownHabits() {
  try {
    const kept = JSON.parse(localStorage.getItem(HABITS_KEPT));
    if (!kept || !kept.for || !Array.isArray(kept.list)) return null;
    if (kept.for === habitsFor()) return kept;
    const had = Number(kept.for.split(".")[0]), more = state.games.length - had, last = String(kept.sig || "").split(".").slice(2).join(".");
    return more >= 0 && more <= Math.max(20, had / 5) && state.games.some((g) => g.id === last) ? { ...kept, old: true } : null;
  } catch (err) { return null; }
}
// How high the card on the Weak spots page was the last time, on a screen as wide as this one: its place is kept
// free while it is on its way, so nothing below it moves.
const HABITS_HIGH = "chess-coach.habits.high";
function habitsHigh() {
  try { const was = JSON.parse(localStorage.getItem(HABITS_HIGH)); return was && was.w === window.innerWidth && was.h > 0 ? was.h : 0; } catch (err) { return 0; }
}
let habitsAsked = "", habitsMod = null;
function learnHabits() {
  const key = habitsFor();
  if (habitsAsked === key || allMistakes().length < HABITS_FROM) return Promise.resolve(null);
  habitsAsked = key;
  return habitsCode().then(({ summary }) => summary(state.games)).then((kept) => {
    if (habitsFor() !== key) return null;
    try { localStorage.setItem(HABITS_KEPT, JSON.stringify({ for: key, ...kept })); } catch (err) { /* this visit only */ }
    return { for: key, ...kept };
  }).catch(() => { habitsAsked = ""; return null; });
}
function habitDeps() {
  const clear = () => { state.puzzle = null; state.replay = null; state.tactics = null; window.scrollTo(0, 0); };
  return { view, loading, setNav, Board, track, nav: () => navCount,
    games: () => state.games,
    weak: showWeakSpots,
    drill: (ids, label) => { clear(); startDrill(ids, label); },
    check: async (m, uci) => { await state.engine.start(); return core.checkAnswer(state.engine, m, uci, ANSWER_NODES); },
    review: (game, at, back) => { clear(); reviewLoadedGame(game, { at, back: back.go, backLabel: back.label }); },
    // The position before a move of yours, played on against a bot as strong as that opponent was.
    playOn: (game, ply, back, backLabel = "Back to your habit") => {
      const rating = opponentElo(game) || myRating() || 1200;
      clear();
      showCoachGame(null, null, null, null, { me: game.colour === "Black" ? "b" : "w", moves: gameMoves(game).slice(0, ply).map((x) => x.uci),
        elo: Math.max(LEVEL_MIN, Math.min(COACH_TOP, Math.round(rating / 50) * 50)), back, backLabel });
    } };
}
function openHabit(key, at = null, back = null) {
  state.puzzle = null;
  state.replay = null;
  window.scrollTo(0, 0);
  later(habitsCode, ({ showHabit }) => showHabit(key, habitDeps(), at, back), "/puzzles");
}
// A slip of yours in a review that is one of your habits says so, and leads to its lesson.
function habitChip(r, p, slip) {
  const kept = slip && r.known && habitsMod ? knownHabits() : null;
  if (!kept) return "";
  const loose = (fen) => fen.split(" ").slice(0, 4).join(" "), own = (r.known.mistakes || []).filter((x) => !x.lichess);
  const m = own.find((x) => x.fen === p.before) || own.find((x) => loose(x.fen) === loose(p.before));
  const key = m ? habitsMod.habitOf(m, r.known) : "", mine = key && kept.list.find((h) => h.key === key);
  return mine ? `<button class="btn quiet rv-habit" id="rv-habit" data-habit="${key}"><small>Your habit</small>${esc(mine.title)}</button>` : "";
}
// In a game against the coach the question of your habit takes the place of "Your move." now and then: three
// times a game at most, never on moves close together. It is asked whatever the position is, so it gives nothing away.
const HABIT_ASKS = { threat: "What does it threaten?", chance: "What did it leave?", own: "Before you move: what will your move leave behind?" };
function habitAsk(g) {
  if (g.quest || g.routine || g.spar) return "";
  const kept = knownHabits(), top = kept && kept.list[0], words = top && HABIT_ASKS[top.key], mine = Math.ceil(g.moves.length / 2);
  if (!words || mine < 5 || (g.asked || 0) >= 3 || mine - (g.askedAt || 0) < 4) return "";
  g.asked = (g.asked || 0) + 1;
  g.askedAt = mine;
  return words;
}

// ------------------------------------------------------- main feature
// Load your games, let the engine analyse them, practise your mistakes as puzzles.
function mainCard(plan, saved, favButton, mistakes, compact = false) {
  const games = state.games.length, puzzles = mistakes.filter(core.clearIdea).length;
  const fresh = state.fresh && state.fresh.ids.length ? state.fresh : null;
  const site = remembered("site", "chesscom"), username = siteUser(site);
  const loader = canFetch() ? loadForm({ site, username, games, puzzles })
    : `<button class="btn ${puzzles ? "secondary" : ""}" id="main-import">${games ? "Import new games" : "Import your games"}</button>`;
  const freshPart = fresh ? `<div class="verdict success"><strong>${fresh.ids.length} new puzzle${fresh.ids.length === 1 ? "" : "s"}</strong>
      from your mistakes in ${fresh.games} new game${fresh.games === 1 ? "" : "s"}.
      <button class="btn spaced" id="main-fresh">Practise the new puzzles</button></div>` : "";
  let practise = "";
  if (saved) {
    practise += `<button class="btn" id="resume">Continue session: puzzle ${placeIn(saved)}</button>`;
  }
  if (plan.ids.length) {
    const rows = plan.categories.filter((c) => c.chosen > 0).map((c) => `
      <div class="plan-row">
        <div class="line"><span>${esc(c.name)}</span>
          <span class="count">${c.chosen} puzzle${c.chosen === 1 ? "" : "s"} · ${percent(c.share)}</span></div>
        <div class="bar"><i style="width:${Math.max(2, c.share)}%"></i></div>
      </div>`).join("");
    practise += `<button class="btn ${saved || fresh ? "secondary" : ""}" id="start">Practise ${plan.ids.length} puzzles from your mistakes</button>
      ${compact ? "" : `<details class="plan"><summary>What is in this session</summary>
        <p class="muted">Each category gets puzzles in proportion to the winning chances it costs you.
        The percentages are each category's share of your losses.</p>${rows}</details>`}`;
  } else if (games) {
    practise += `<p class="muted">${puzzles ? "Every puzzle is mastered for now." : "No puzzles found in your games yet."} Load new games for more.</p>`;
  }
  practise += favButton;
  if (compact && puzzles) practise += `<button class="btn quiet" id="to-puzzles">All puzzles</button>`;
  if (!games) return firstCard(freshPart + loader + practise);
  if (games && compact) {
    return `<div class="card main-card panel import-card"><p class="eyebrow">Your games${newTag("both-sites")}</p>
      ${freshPart}${loader}
      ${canFetch() ? `<button class="btn quiet" id="import">Import a PGN file or older games</button>` : ""}</div>`;
  }
  return `<div class="card main-card panel"><p class="eyebrow">Your games become puzzles</p>
    <h2>${puzzles} puzzle${puzzles === 1 ? "" : "s"} from ${games} game${games === 1 ? "" : "s"}</h2>
    ${freshPart}${loader}${practise}</div>`;
}

// On a first visit first.js has put the card there before the app came. It stays as it is,
// because someone may be typing in it; the rest of the page goes around it.
function keepEarly(html) {
  const card = early.card;
  early.card = null;
  if (!card || !card.isConnected || state.games.length) return false;
  const page = document.createElement("div");
  page.innerHTML = html;
  const made = page.querySelector(".hero"), nodes = [...page.childNodes], at = nodes.indexOf(made);
  if (at < 0) return false;
  card.before(...nodes.slice(0, at));
  card.after(...nodes.slice(at + 1));
  return true;
}

function wireMain() {
  const load = document.getElementById("main-load");
  if (!load) return wireFresh();
  const user = document.getElementById("main-user");
  switchSites(siteBox("main-site"), user);
  load.onclick = quickLoad;
  user.onkeydown = (event) => { if (event.key === "Enter") quickLoad(); };
  user.onfocus = warmEngine;               // it is needed right after the name is typed
  if (document.activeElement === user) warmEngine();
  const file = document.getElementById("main-file");
  if (file) file.onclick = () => { showImport(); document.getElementById("manual").open = true; };
  const waitDrop = document.getElementById("main-wait-drop");
  if (waitDrop) waitDrop.onclick = () => { window.scrollTo(0, 0); startDrop(); };
  if (state.importing) {
    // An analysis is already running: you looked around the site and came back.
    busyCard(true);
    document.getElementById("main-status").textContent = waitText || "Your games are being analysed…";
  } else if (early.go) {
    // Pressed before the app was there.
    early.go = load.disabled = false;
    quickLoad();
  }
  wireFresh();
}

function wireFresh() {
  const button = document.getElementById("main-fresh");
  if (button) button.onclick = () => {
    const ids = state.fresh.ids;
    state.fresh = null;
    window.scrollTo(0, 0);
    startDrill(ids, "From your new games");
  };
}

// Chess.com / Lichess: the switch fills in the name you use on that site. One you have just typed stays when none
// is known there: many people have the same name on both.
function switchSites(box, user, then = () => {}) {
  let filled = user.defaultValue;
  box.onchange = () => {
    const name = siteUser(box.value), typed = user.value.trim() !== filled;
    remember("site", box.value);
    if (name || !typed) user.value = filled = name;
    then();
  };
}

// The card on the home page while your games are being analysed: how far it is, and Stop.
function busyCard(on) {
  const load = document.getElementById("main-load");
  if (!load) return;
  load.disabled = on;
  load.closest(".card").classList.toggle("busy", on);
  document.getElementById("main-busy").hidden = !on;
  document.getElementById("main-stop").onclick = () => { if (state.importing) state.importing.abort(); };
}

// On a first visit nothing is on the site yet: short lost games go first, because the
// first puzzle comes out of them soonest.
function soonestFirst(games, name) {
  const lost = (g) => g.moves.length >= 20 && g.headers.Result === (g.headers.White === name ? "0-1" : "1-0");
  const quick = games.filter(lost).sort((a, b) => a.moves.length - b.moves.length).slice(0, WORKERS);
  games.sort((a, b) => (quick.includes(b) ? 1 : 0) - (quick.includes(a) ? 1 : 0));
}

// The first big mistake is found: it takes the place of the board that plays by itself, and can
// be solved while the engine goes on. A smaller one waits until its game is `done`.
function firstPuzzle(record, done) {
  const demo = document.getElementById("demo"), pic = demo && !demo.classList.contains("own") && example(record.mistakes.filter(core.clearIdea));
  if (!pic || (state.run && state.run.grows)) return;
  const m = record.mistakes.find((x) => x.id === pic.id);
  if (!done && m.drop < core.BLUNDER_DROP) return;
  const played = (core.readGames(record.pgn)[0] || { moves: [] }).moves;
  const rows = new Map();                  // move number -> what White and Black played, up to the mistake
  for (const mv of played.slice(0, played.findIndex((x) => x.before === m.fen) + 1)) {
    const no = Number(mv.before.split(" ")[5]);
    rows.set(no, { ...rows.get(no), [mv.color]: `<span class="mv ${mv.before === m.fen ? "slip" : "done"}">${esc(mv.san)}</span>` });
  }
  const own = document.createElement("div");
  own.id = "demo";
  own.className = "demo own";
  own.innerHTML = `<p class="demo-game">You against ${esc(record.opponent)}</p>
    <div class="rec-board">${stillBoard(pic.fen, pic.side)}<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(pic.uci, WRONG, pic.side === "b")}</svg></div>
    <p class="demo-moves">${[...rows].slice(-10).map(([no, r]) =>
      `<span class="pair"><span class="no">${no}.</span> ${r.w || '<span class="mv">…</span>'} ${r.b || '<span class="mv"></span>'}</span>`).join(" ")}</p>
    <button class="btn" id="main-first">Find a better move</button>`;
  demo.replaceWith(own);
  document.getElementById("main-first").onclick = () => {
    window.scrollTo(0, 0);
    startDrill([pic.id], "From your new games", true);
  };
}

// Where you are in a session. One that still takes in puzzles has no last one yet.
const placeIn = (run) => run.pos + 1 + (run.grows ? "" : ` of ${run.ids.length}`);

// A session that began during the first analysis takes in the puzzles found since then.
function growRun(run) {
  if (!run.grows) return;
  const found = [...state.games, ...state.open].flatMap((game) => game.mistakes);
  const more = core.planSession(found).ids.filter((id) => !run.ids.includes(id));
  run.ids = [...run.ids, ...more].slice(0, core.SESSION_SIZE);
  run.grows = Boolean(state.importing) && run.ids.length < core.SESSION_SIZE;
}

// The whole flow from one click: download, analyse, make puzzles. With games here already it looks at your account on
// the other site too.
async function quickLoad() {
  if (state.games.length && !wall.ask(() => { if (document.getElementById("main-load")) quickLoad(); })) return;
  const button = document.getElementById("main-load");
  const box = siteBox("main-site"), user = document.getElementById("main-user");
  const typed = core.nameFrom(user.value), username = typed.name;
  if (typed.site) box.value = typed.site;
  if (typed.game) return openGameLink(typed, (text) => waitChip(text), button);
  if (FOR_BOARD.test(username)) return openBoard({ text: username });
  user.value = username;
  const site = box.value;
  const first = !state.games.length;
  const hero = () => first && document.querySelector(".hero");
  const say = (text, pct) => { if (state.importing || document.getElementById("main-status")) waitChip(text, pct); };
  // It did not work: say why, and on a first visit offer the way that needs no account.
  const fail = (text) => {
    if (!document.getElementById("main-status")) return toast(text, true);
    say(text);
    document.getElementById("main-progress").hidden = true;
    if (hero()) hero().classList.add("stuck");
  };
  // Nobody of that name, or no games: the other site may have them. Then the switch stands on it, and the same button loads them.
  const failHere = async (text) => {
    const there = await elsewhere(download, site, username);
    if (there && box.value === site) {
      box.value = otherSite(site);
      remember("site", box.value);
    }
    fail(there ? `${text} ${there}` : text);
  };
  if (!USERNAME.test(username)) {
    say(badName(site, username));
    user.focus();
    return;
  }
  if (state.importing) { say("Your games are already being analysed."); return; }
  button.disabled = true;
  if (hero()) hero().classList.remove("stuck");
  const controller = new AbortController();
  let busy = false;
  try {
    const granted = WEB ? { "full-access": "granted" } : await state.desktop.permissions.request(["full-access"]);
    if (granted["full-access"] !== "granted") {
      fail("Without that permission the app cannot download for you. A PGN file works too.");
      return;
    }
    say(`Looking for your games on ${siteName(site)}…`, 5);
    const max = first ? 25 : 10, others = yourAccounts().filter((one) => one.site !== site);
    const { name, games } = await newestGames(site, username, max, (t) => say(t));
    if (!name) return await failHere(`No finished games by ${username} on ${siteName(site)}.`);
    rememberUser(site, name);
    const fresh = newestFirst([...games, ...(await newestOf(others, max, say)).games]).slice(0, max);
    if (!fresh.length) {
      say("No new games since last time: you are up to date.", 100);
      return;
    }
    if (first) soonestFirst(fresh, name);
    if (state.importing) return;               // a file was opened while these games came in
    busy = true;
    state.importing = controller;
    busyCard(true);
    say(`Analysing ${fresh.length} game${fresh.length === 1 ? "" : "s"}…`, 10);
    let records = [], stopped = false;
    try {
      ({ records } = await analyseGames(fresh, name, SPEEDS.fast, controller.signal, howFar(fresh.length, 10), first ? firstPuzzle : null));
    } catch (err) {
      if (err && err.name === "AbortError") stopped = true; else throw err;
      records = these(fresh);
    }
    state.stats.player = name;
    await persist(() => state.store.saveStats(state.stats));
    rememberSeenGames();
    const ids = records.flatMap((g) => g.mistakes.filter(core.clearIdea).map((m) => m.id));
    state.fresh = { games: records.length, ids };
    track(ids.length ? "import-finished" : "import-no-mistakes");
    state.importing = null;
    const summary = analysed(records, stopped);
    if (!button.isConnected) return analysedMeanwhile(summary, ids.length);
    waitChip(null);
    if (first) window.scrollTo(0, 0);         // a whole new page: it starts at its top
    if (document.getElementById("app").dataset.view === "profile") showProfile(); else showHome();
    if (!ids.length) {
      const after = document.getElementById("main-status");
      if (after) after.textContent = records.length ? `${summary} Well played!` : summary;
      if (first && records.length) toast(`${summary} Well played!`);
    }
  } catch (err) {
    const message = err && err.message ? err.message : "";
    if (message === "not found") await failHere(`No player called "${username}" on ${siteName(site)}.`);
    else fail(busy ? notAnalysed(err) : "The download did not work" + (message ? ": " + message.slice(0, 200) : "."));
  } finally {
    if (busy) { state.importing = null; waitChip(null); }
    busyCard(Boolean(state.importing));
  }
}

// A link to one game (core.nameFrom read it): its review opens. Lichess hands the game out by its id; one of Chess.com
// is found among the games of the player in the link, or your own.
async function openGameLink(link, say, button) {
  if (state.importing) return say("Your games are already being analysed.");
  if (button) button.disabled = true;
  const wrong = await gameByLink(link, say, async (text) => { track("import-link"); await openOneGame(text, link.side, link.name); });
  if (wrong) say(wrong);
  if (button && button.isConnected) button.disabled = false;
}

// The game a link leads to, as PGN, goes to `then`. Returns "", or what went wrong; `say` tells what is going on meanwhile.
// `path`: a chapter of a study or a puzzle on Lichess (pasted.js).
async function gameByLink({ site, game: id, name, path }, say, then) {
  const names = site === "chesscom" ? [...new Set([name, siteUser("chesscom")].filter((one) => USERNAME.test(one)))] : [];
  if (site === "chesscom" && !names.length) return "Chess.com gives out games by username only. Import your games once, then links work too.";
  say(`Getting that ${path ? "position" : "game"} from ${siteName(site)}…`);
  try {
    const text = path ? await lichessPath(download, path) : site === "lichess" ? await lichessById(download, [id], say) : await chesscomById(download, names, id, say);
    say(null);
    if (core.listGames(text).length) return await then(text) || "";
    return path ? "Lichess has no moves at that link." : site === "lichess" ? "Lichess has no game at that link." : `That game is not among the ones ${names.join(" or ")} played on Chess.com in the last months.`;
  } catch (err) {
    say(null);
    if (path && /not found|error 40[13]/.test(err.message)) return "Lichess has nothing at that link, or it is private.";
    return "The download did not work" + (err && err.message ? ": " + err.message.slice(0, 200) : ".");
  }
}

// One game as PGN: at once if it is here already, else after its analysis. Only when none of your names is in it, the
// import page asks who you are; a link can say that by the `side` or the `name` of whoever copied it.
async function openOneGame(text, side = null, name = "") {
  const [game] = core.listGames(text), known = state.games.find((g) => g.id === core.gameId(game));
  if (known) return showLoadedGame(known);
  const [player] = core.isFinished(game) ? yoursAmong(core.playerNames([game])) : [];
  if (player) return runImport(await core.readMany([game.pgn]), player, SPEEDS.fast);
  if (!document.getElementById("import-step")) showImport();
  offerGames(text, side ? game.headers[side] : name);
}

// What another app shares with this one (share_target in manifest.webmanifest): the link of a game, or its moves.
// Or what someone sent as a link to the Analysis board (board.js makes them): /analysis?fen=…&color=black.
function sharedText() {
  const given = new URLSearchParams(location.search), text = ["share-url", "share-text", "share-title"].map((part) => given.get(part)).filter(Boolean).join("\n");
  const fen = given.get("fen"), side = /^(black|white)$/.exec(given.get("color") || "");
  if (text || fen) history.replaceState(history.state, "", location.pathname);
  return text || (fen ? `${fen}${side ? `?color=${side[0]}` : ""}` : "");
}
async function openShared(text) {
  track("shared");
  showHome();
  if (/^\[White "/m.test(text)) {
    if (state.importing) return toast("Your games are already being analysed.", true);
    if (core.listGames(text).length === 1) return openOneGame(text);
    showImport();
    return offerGames(text);
  }
  const link = core.nameFrom(text);
  if (!link.game) return openBoard({ text });                  // a position, or the moves of an opening
  let last = "";
  await openGameLink(link, (line) => waitChip(last = line || ""));
  if (last) { waitChip(null); toast(last, true); }             // it ended with a reason, not with a game
}

// The review of a game that was brought here by itself: from there it goes on to your games.
function showLoadedGame(record) {
  window.scrollTo(0, 0);
  reviewLoadedGame(record, { back: showHome, backLabel: "Your games" });
}

/** Which of these names are yours: `mine` (typed just now) first, then every name you are known by here. */
function yoursAmong(names, mine) {
  const yours = [mine, siteUser("chesscom"), siteUser("lichess"), state.stats.player, ...yourNames(state.games)].filter(Boolean).map((n) => n.toLowerCase());
  return yours.map((you) => names.find((n) => n.toLowerCase() === you)).filter(Boolean);
}

// Why an analysis ended early, in words for whoever waits for it.
const notAnalysed = (err) => (state.engineState === "failed"
  ? "The chess engine could not start in this browser, so your games cannot be analysed here."
  : "The analysis stopped" + (err && err.message ? ": " + err.message.slice(0, 200) : "."));
// The records of these games, as far as they are analysed.
function these(games) {
  const ids = new Set(games.map(core.gameId));
  return state.games.filter((g) => ids.has(g.id));
}
// How far the analysis is: waitChip fills this in wherever it stands on the page.
let waitText = "";
const progressHtml = (text) => `<div id="main-progress"><div class="bar tall"><i id="main-bar" style="width:3%"></i></div></div>
      <p id="main-status" class="muted" role="status">${text}</p>`;
// How an analysis ended, in one line.
function analysed(records, stopped) {
  const games = records.length, puzzles = records.reduce((n, g) => n + g.mistakes.filter(core.clearIdea).length, 0);
  if (!games) return stopped ? "Stopped." : "No games analysed.";
  return `${stopped ? "Stopped. " : ""}${games} game${games === 1 ? "" : "s"} analysed: ${puzzles} new puzzle${puzzles === 1 ? "" : "s"} from your mistakes.`;
}
// Reports how far the analysis of `total` games is, and how long the rest will take. The bar goes from `from` to `to`.
function howFar(total, from = 0, to = 100) {
  const started = performance.now(), parts = new Array(total).fill(0);
  let text = "", over = -1, told = 0;
  return (i, part) => {
    parts[i] = part;
    const now = performance.now(), done = parts.reduce((a, b) => a + b, 0), games = parts.filter((x) => x >= 1).length;
    if (games !== over || now - told > 1000) {        // the seconds change once a second, not with every position
      const left = done < 0.5 ? 0 : Math.round((now - started) / done * (total - done) / 1000);
      text = `${games} of ${total} game${total === 1 ? "" : "s"}${left ? ` · about ${left >= 90 ? `${Math.round(left / 60)} min` : `${left} s`} left` : ""}`;
      [over, told] = [games, now];
    }
    waitChip(text, from + (to - from) * done / total);
  };
}

// The analysis ended while you were somewhere else on the site.
function analysedMeanwhile(text, found) {
  waitChip(null);
  toast(text + (found ? " Find them under Train, Puzzles." : ""));
  moreGames();
}
// There are more games of yours now: a page about them shows it at once, unless you are reading further down.
function moreGames() {
  const at = document.getElementById("app").dataset.view;
  const show = at !== "profile" && document.getElementById("main-load") ? showHome
    : { puzzles: showPuzzles, strategy: showStrategy, profile: showProfile }[at];
  if (show === showHome || (show && window.scrollY < 200)) show();
}
// A page about your games before there are any. While the first ones are analysed it says how far
// that is, and opens as soon as there are enough to say something about you.
const ENOUGH_GAMES = 10;
const tooFewGames = () => !state.games.length || (Boolean(state.importing) && state.games.length < ENOUGH_GAMES);
const noGames = (line) => state.importing
  ? `<div class="card" data-few-games><h2>Your games are being analysed</h2>${progressHtml(waitText || "Starting the engine…")}</div>`
  : `<div class="card"><h2>No games yet</h2><p class="muted">${line}</p><button class="btn" id="import">Import games</button></div>`;
function wireNoGames() {
  const button = document.getElementById("import");
  if (button) button.onclick = showImport;
}

// --------------------------------------------------------- desktop app
// In the Claude desktop app this page can be installed as an app with its own
// window and icon. Everywhere else these calls find nothing and do nothing.
function drawIcon() {
  const size = 256, canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const tile = (x, y, w, h, r, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  tile(0, 0, size, size, 56, "#17130f");
  const pad = 52, cell = (size - 2 * pad) / 2, gap = 5;
  [["#ead7b2", "#a97a52"], ["#a97a52", "#cfa85a"]].forEach((row, y) =>
    row.forEach((colour, x) =>
      tile(pad + x * cell + gap, pad + y * cell + gap, cell - 2 * gap, cell - 2 * gap, 14, colour)));
  return canvas.toDataURL("image/png");
}

async function refreshInstall() {
  try {
    state.install = state.desktop ? await state.desktop.install.state() : "unavailable";
  } catch (err) {
    state.install = "unavailable";
  }
  if (!state.puzzle && !state.importing && document.querySelector('#app[data-view="home"]')) showHome();
}

async function setUpDesktop() {
  if (!window.claude || typeof window.claude.use !== "function") return;
  let desktop = null;
  try { desktop = await window.claude.use("desktop"); } catch (err) { return; }
  if (!desktop || !desktop.install) return;
  state.desktop = desktop;
  if (desktop.app && desktop.app.dock) {
    try { desktop.app.dock.setIcon(drawIcon()).catch(() => {}); } catch (err) { /* no icon */ }
  }
  if (desktop.window) {
    // Always the same options: different ones would rebuild the window and reload the page.
    desktop.window.setOptions({ width: 520, height: 880, minWidth: 380, minHeight: 560 }).catch(() => {});
  }
  refreshInstall();
}

// A line's moves on one row (a phone, the Openings page) slide along with the move shown.
function slideTo(row, chip) {
  if (chip && row.scrollWidth > row.clientWidth) row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
}

// ------------------------------------------------------------- lessons
// Small boards that step through a line from your own games, with arrows,
// rings around the pieces that matter, and a sentence for every move.
// `ink`: the colours of your moves (best) and the other side's (reply), when a page has its own.
function miniBoard(el, { orientation, frames, start = 0, ink = INK }) {
  const flipped = orientation === "b";
  const id = "m" + Math.random().toString(36).slice(2, 8);
  const squareAt = (row, col) => (flipped ? "abcdefgh"[7 - col] + (row + 1) : "abcdefgh"[col] + (8 - row));
  const centre = (sq) => {
    const f = "abcdefgh".indexOf(sq[0]), r = Number(sq[1]);
    return flipped ? [7 - f + 0.5, r - 0.5] : [f + 0.5, 8.5 - r];
  };
  let at = 0, timer = null;
  el.innerHTML = `<div class="mini"><div class="mini-board"></div>
      <svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>
    <p class="replay-caption mini-caption"></p>
    <div class="replay">${frames.length > 1 ? `
      <button class="step" data-key="-1" aria-label="Previous move">‹</button>
      <div class="moves">${frames.map((f) => `<button class="chip">${esc(f.label)}</button>`).join("")}</div>
      <button class="step" data-key="1" aria-label="Next move">›</button>
      <button class="step play"></button>` : ""}</div>`;
  const boardEl = el.querySelector(".mini-board"), svg = el.querySelector(".mini-arrows");
  const caption = el.querySelector(".mini-caption"), row = el.querySelector(".replay .moves");
  const [back, next, playButton] = el.querySelectorAll(".replay .step"), chips = [...el.querySelectorAll(".replay .chip")];
  if (row) {
    const to = (i) => { stop(); go(i); };
    chips.forEach((b, i) => { b.onclick = () => to(i); });
    back.onclick = () => to(at - 1);
    next.onclick = () => to(at + 1);
    playButton.onclick = () => (timer ? (stop(), draw()) : play());
  }

  function draw(previous) {
    const f = frames[at];
    const placement = {};
    f.fen.split(" ")[0].split("/").forEach((row, r) => {
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) { file += Number(ch); continue; }
        placement["abcdefgh"[file] + (8 - r)] = ch;
        file += 1;
      }
    });
    const tint = new Set(f.tint || []), last = new Set(f.last || []);
    let html = "";
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const sq = squareAt(row, col);
        const cls = [(row + col) % 2 ? "dark" : "light", last.has(sq) ? "last" : "", tint.has(sq) ? "tint" : ""].join(" ");
        const coords = (row === 7 ? `<span class="coord file">${sq[0]}</span>` : "")
          + (col === 0 ? `<span class="coord rank">${sq[1]}</span>` : "");
        html += `<div class="sq ${cls}" data-sq="${sq}">${coords}${placement[sq] ? `<div class="piece">${PIECES[placement[sq]]}</div>` : ""}</div>`;
      }
    }
    boardEl.innerHTML = html;
    // One step forward: slide the piece that moved from its old square.
    if (previous === at - 1 && f.last && !calm()) {
      const piece = boardEl.querySelector(`[data-sq="${f.last[1]}"] .piece`);
      if (piece) {
        const [x1, y1] = centre(f.last[0]), [x2, y2] = centre(f.last[1]);
        piece.style.transform = `translate(${(x1 - x2) * 100}%, ${(y1 - y2) * 100}%)`;
        piece.style.zIndex = 4;
        piece.getBoundingClientRect();
        piece.style.transition = "transform 320ms cubic-bezier(.3,.7,.2,1)";
        piece.style.transform = "";
      }
    }
    const items = (f.arrows || []).map((a) => ({ ...a }))
      .concat((f.rings || []).filter((r) => r.square).map((r) => ({ from: r.square, to: r.square, color: r.color })));
    // After the start, the move just played gets its own arrow.
    if (at > 0 && f.last && !(f.arrows || []).length) {
      const mover = placement[f.last[1]];
      const mine = mover && ((mover === mover.toUpperCase()) === (orientation === "w"));
      items.unshift({ from: f.last[0], to: f.last[1], color: mine ? ink.best : ink.reply, label: String(at) });
    }
    if (frames[at + 1] && frames[at + 1].last && at > 0) {
      const [from, to] = frames[at + 1].last;
      const mover = placement[from];
      const mine = mover && ((mover === mover.toUpperCase()) === (orientation === "w"));
      items.push({ from, to, color: mine ? ink.best : ink.reply, dashed: true, opacity: 0.55, label: String(at + 1) });
    }
    // Why the move matters: red rings on what it attacks, green on what it protects.
    for (const item of (f.ideas && f.ideas.items) || []) {
      if (item.kind === "line") continue;
      const color = item.kind === "guard" ? GUARD : INK.played;
      for (const sq of [item.to, item.also].filter(Boolean)) items.push({ from: sq, to: sq, color });
    }
    svg.innerHTML = overlay(items, centre, id);
    for (const sq of ((f.ideas && f.ideas.items) || []).filter((i) => i.kind === "line").flatMap((i) => i.path)) {
      const cell = boardEl.querySelector(`[data-sq="${sq}"]`);
      if (cell) cell.classList.add("lane");
    }
    caption.innerHTML = rich(f.caption || "");
    if (!row) return;
    chips.forEach((b, i) => b.classList.toggle("current", i === at));
    back.disabled = at === 0;
    next.disabled = at === frames.length - 1;
    playButton.textContent = timer ? "❚❚" : "▶";
    playButton.setAttribute("aria-label", timer ? "Pause" : "Play");
    slideTo(row, chips[at]);
  }
  function go(i) {
    const previous = at;
    at = Math.max(0, Math.min(frames.length - 1, i));
    draw(previous);
  }
  function stop() { clearTimeout(timer); timer = null; }
  function play() {
    stop();
    if (at >= frames.length - 1) go(0);
    const tick = () => {
      if (!el.isConnected) return stop();
      if (at >= frames.length - 1) { stop(); draw(); return; }
      go(at + 1);
      timer = setTimeout(tick, calm() ? 2600 : 2000);
    };
    timer = setTimeout(tick, 900);
    draw();
  }
  go(start);
  // Play each board through once, when it first scrolls into view.
  if (frames.length > 1 && !calm() && "IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { seen.disconnect(); if (at === 0 && !timer) play(); }
    }, { threshold: 0.6 });
    seen.observe(el);
  }
}

function lessonCards(list, limit = Infinity) {
  if (!list.length) return "";
  const more = list.length - Math.min(limit, list.length);
  return `<h2 class="section">Lessons from your ${state.games.length > LATEST ? `last ${LATEST} ` : ""}games</h2>` + list.slice(0, limit).map((lesson, i) => `
    <div class="card lesson ${esc(lesson.kind)}">
      <p class="eyebrow">${esc(lesson.eyebrow)}</p>
      <h2>${esc(lesson.title)}</h2>
      <p>${rich(lesson.text)}</p>
      <div class="lesson-board" data-lesson="${i}"></div>
      <p>${rich(lesson.example)}</p>
      <p class="habit">${rich(lesson.habit)}</p>
    </div>`).join("") + (more ? `<button class="btn quiet" id="all-lessons">See all ${list.length} lessons</button>` : "");
}

function progressCard(report, buttons = true) {
  if (!report) return "";
  const head = report.firstLook ? `Your latest ${report.count === 1 ? "game" : `${report.count} games`}`
    : `Since your last visit: ${report.count === 1 ? "1 new game" : `${report.count} new games`}`;
  const record = [report.wins && `${report.wins} won`, report.draws && `${report.draws} drawn`,
    report.losses && `${report.losses} lost`].filter(Boolean).join(", ");
  return `<div class="card progress-card${report.board ? " with-board" : ""}">
      <div class="progress-text">
      <p class="eyebrow">What went well</p>
      <h2>${esc(head)}</h2>
      <p class="muted">${esc(record)}.</p>
      <ul class="wins">${report.good.map((line) => `<li>${rich(line)}</li>`).join("")}</ul>
      ${report.board ? `<div class="best-game"><p><strong>${esc(report.board.title)}</strong><br><span class="muted">${esc(report.board.caption)}</span></p>
        ${buttons && report.board.key ? `<div class="best-game-buttons"><button class="btn quiet" data-game="${esc(report.board.key)}">Replay ▶</button>
        <button class="btn quiet" data-review="${esc(report.board.key)}">Full review</button></div>` : ""}</div>` : ""}
      </div>
      ${report.board ? `<div class="lesson-board" data-progress="1"></div>` : ""}
    </div>`;
}

function mountBoards(root, list, report) {
  for (const el of root.querySelectorAll("[data-lesson]")) miniBoard(el, list[Number(el.dataset.lesson)]);
  for (const el of root.querySelectorAll("[data-daily]")) {
    const board = state.daily && state.daily.boards[Number(el.dataset.daily)];
    if (board) miniBoard(el, board);
  }
  const progress = root.querySelector("[data-progress]");
  if (progress && report && report.board) miniBoard(progress, report.board);
}

// ------------------------------------------------------- good moves of the day
// On the first visit of each day the overview opens with three good moves from
// your own games. Candidates are found by their shape (a fork, a winning
// capture, a mate, a promotion) and the engine confirms each one before it is
// shown. Moves shown in the past month are left out, so the three change daily.
const DAILY_KEY = "chess-coach.daily", SHOWN_KEY = "chess-coach.daily-shown";
const DAILY_NODES = 40000;

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (err) { return fallback; }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* a convenience only */ }
}

// The first visit of the day: the home page at once, while new games download and are
// analysed behind it. When they are in, the home page is drawn again with them.
const greetingDue = () => state.games.length > 0 && readJson(DAILY_KEY, "") !== core.today();
async function morning(synced) {
  const day = core.today();
  writeJson(DAILY_KEY, day);
  showHome();
  const say = waitChip;

  // What your other devices saved comes first, so nothing is downloaded or analysed twice.
  await synced;
  if (state.importing) return;               // you started an import meanwhile: it finds the new games
  const controller = new AbortController();
  state.importing = controller;

  // 1. New games from your accounts, on Chess.com, Lichess or both, where this page may download: the newest ten of them.
  let fresh = [];
  const mine = canFetch() ? yourAccounts() : [];
  if (mine.length) {
    const { games, reached } = await newestOf(mine, 10, say, controller.signal);
    fresh = newestFirst(games).slice(0, 10);
    if (fresh.length) {
      say(`Analysing ${fresh.length} new game${fresh.length === 1 ? "" : "s"}…`, 15);
      try {
        fresh = (await analyseGames(fresh, mine[0].name, SPEEDS.fast, controller.signal, howFar(fresh.length, 15, 80))).records;
      } catch (err) {
        fresh = these(fresh);                // stopped: those that were finished
        if (!(err && err.name === "AbortError")) say("Your new games could not all be analysed today.", 80);
      }
    } else say(reached ? "No new games since last time." : "Your new games could not be downloaded today.", 80);
  }
  state.importing = null;
  const puzzles = fresh.flatMap((g) => g.mistakes.filter(core.clearIdea).map((m) => m.id));
  if (fresh.length) state.fresh = { games: fresh.length, ids: puzzles };
  if (!fresh.length) { waitChip(null); busyCard(false); return; }
  analysedMeanwhile(analysed(fresh), puzzles.length);
  if (document.getElementById("app").dataset.view === "home" && window.scrollY < 200) showHome();
}

// The games you had at your last visit, so the next visit can say what is new.
function rememberSeenGames() {
  state.stats.seen = state.games.map((g) => g.id);
  persist(() => state.store.saveStats(state.stats));
}

// ------------------------------------------------------------ strategy
// Tabs that open a menu: Learn (openings to books), Train (hands-on practice), Quest (the road, the story) and Profile.
// "Openings" is openpath.js; the page of a course ("courses") lights the tab too, and so does the Opening drill, which is
// reached from the Openings page (Sebastian, 2026-12-29: "the opening drill section, put that in there as well. And remove it from the train").
const LEARN = ["openings", "courses", "drill", "middlegame", "endgames", "books", "videos"];
const QUEST = ["road", "quest"];      // the two you follow like a journey (Sebastian, 2026-12-25: "a new thing called Quest")
// The home page belongs to no tab and no menu: the logo opens it.
// "Your openings" (strategy) left the Train menu (Sebastian, 2026-12-23); the page stays for "See all lessons".
const TRAIN = ["puzzles", "woodpecker", "winning", "squares", "routine", "practice", "board", "coach"];
// Where you prepare for a game: the player you are about to face, and a quick warm up on your own mistakes (Sebastian, 2026-12-30).
const SCOUT = ["scout", "warmup"];
// Inside the Train menu the two short tests sit under one line, "Quiz", which opens them (Sebastian, 2026-12-31:
// "Put learn the squares and who is winning both under a thing called quiz").
const QUIZ = ["winning", "squares"];
let onQuiz = false;                    // the page showing is one of them
const MENUS = [["learn-tab", "learn-menu", LEARN], ["train-tab", "train-menu", TRAIN], ["quest-tab", "quest-menu", QUEST], ["scout-tab", "scout-menu", SCOUT]];
// Pages that will soon ask the engine for a move start it on the way in.
const ENGINE_VIEWS = ["puzzles", "coach", "routine", "scout"];
function warmEngine() { state.engine.start().catch(() => {}); }

// Pages whose code is fetched when they are first opened (Analysis board, Scout,
// Bots). If you move on before it arrives, the page you went to stays.
var navCount = 0;      // var: setNav may run before this line
function later(load, run, path) {
  const at = navCount;
  load().then((m) => { if (navCount === at) run(m); }, () => noCode(path));
}

// Its code did not come. This tab may be from before an update, whose files are no longer on the server:
// then the page opens again in the version of today. Otherwise it is the connection.
async function noCode(path = location.pathname) {
  if (outdated(routes.on ? await liveHome().catch(() => "") : "")) return location.assign(path);
  if (!early.page && !view.querySelector("[data-waiting]")) return toast("That page could not load. Check your connection and try again.", true);
  // Opened by its address: nothing else is on the screen, or a page that answers to no tap (tryAgain is in index.html).
  globalThis.tryAgain("This page", () => location.assign(path));
}

// The home page as it is on the server now, and whether it asks for other files than this tab was opened with.
const liveHome = () => fetch("/", { cache: "no-cache" }).then((res) => (res.ok ? res.text() : ""));
const ownFiles = () => [...document.querySelectorAll('script[type="module"][src*="app"], link[rel="stylesheet"][href*="style"]')].map((el) => el.getAttribute("src") || el.getAttribute("href"));
const outdated = (home) => home.includes('type="module"') && ownFiles().some((file) => !home.includes(file));

// The courses, the books and the lessons are coursesview.js. It is a fifth of the code, so it is
// not there yet when the site opens: the first of these pages waits for it, and the app
// asks for it when everything else is done. From then on these are plain calls.
let coursesThere = null;
const coursesView = async () => coursesThere || (coursesThere = await import("./coursesview.js?v=20261234a"));
const inCourses = (name, pathOf = () => undefined) => (...args) => {
  if (coursesThere) return coursesThere[name](...args);
  const at = navCount;
  return coursesView().then((m) => (navCount === at ? m[name](...args) : undefined), () => noCode(pathOf(...args)));
};
const showBooks = inCourses("showBooks", () => "/books"),
  showCourse = inCourses("showCourse", (deps, id) => `/${id.startsWith("book-") ? "books" : "courses"}/${id}`),
  showFirstLines = inCourses("showFirstLines"), learnLines = inCourses("learnLines"), mountCourse = inCourses("mountCourse"), routineLine = inCourses("routineLine");

// While a page waits for its contents. A page that came with them keeps showing them (early in first.js).
function loading(text = "Loading…") {
  if (!early.page) view.innerHTML = `<div class="card" data-waiting><p class="muted">${text}</p></div>`;
}

var deepNow = false;      // var, like navCount; a game, a lesson or a puzzle is showing
function setNav(current, opts) {
  deepNow = Boolean(opts && opts.deep);
  navCount += 1;
  routeTo(current, opts);
  if (!opts || !opts.deep) nameTab(opts && opts.name);
  if (ENGINE_VIEWS.includes(current)) warmEngine();
  for (const button of document.querySelectorAll("#nav button[data-view]")) {
    button.classList.toggle("current", button.dataset.view === (["improve", "settings"].includes(current) ? "profile" : current === "recap" ? "home" : current));      // What to improve is reached from there
  }
  for (const [id, , views] of MENUS) {
    const tab = document.getElementById(id);
    if (tab) tab.classList.toggle("current", views.includes(current));
  }
  onQuiz = QUIZ.includes(current);
  if (!early.page) closeTrainMenu();              // it may have been opened while the app was on its way
  if (current) openedView(current);
  markNew();
  document.getElementById("nav").hidden = current === null;
  // The wide-screen layout depends on which page is showing.
  const frame = document.getElementById("app");
  frame.dataset.view = current || "";
  // Set by a page whose own head takes the place of the tabs on a phone (tacticspath.js). A page that came with
  // its address has it already, and keeps it until the app has drawn it.
  if (!early.page || navCount > 1) delete frame.dataset.layout;
  // In a book opened from a lesson the way back takes the place of the tabs on a phone.
  if (visiting && !(current === "books" && opts && opts.sub === visiting.id)) leaveBook();
  if (visiting) frame.dataset.layout = "theme";
  if (routineBook && !(current === "books" && opts && opts.sub === routineBook.id)) leaveRoutineBook();
  // Whatever is started may ask for an account (wall.js); the greeting of the day (its name comes
  // right after this) and the opening scene of the Story are not started.
  const at = navCount, named = Boolean(current) && Object.hasOwn(PATHS, current), tries = opts && opts.tries, deep = !named || Boolean(tries || (opts && opts.deep));
  if (!deep) { wall.screen(false); tourSoon(); }
  else setTimeout(() => { if (navCount === at && frame.dataset.view !== "greeting" && !view.querySelector(".q-cut-frame")) wall.screen(true, tries); });
}

// ------------------------------------------------------------ addresses
// Every page has its own address (e4c5.org/courses), so the browser's Back and
// Forward buttons work and a page can be linked or reloaded. index.html switches
// this on; the copy in the Claude app has no addresses. A new page goes into PATHS
// here, into tools/pages.mjs (its title, line and picture for a shared link and for
// search) and into PLACES in sw.js.
//
// setNav(view) is a page. setNav(view, { sub }) is a page below it that can be
// opened by its address (a course, a book). setNav(null) or setNav(view, { deep: true }) is
// a screen that cannot (a puzzle, a lesson, a game): it keeps the address of the
// page it came from, and Back returns to that page.
const PATHS = { home: "", improve: "improve", recap: "recap", road: "road", puzzles: "puzzles", woodpecker: "woodpecker", winning: "winning", drill: "drill", squares: "squares", routine: "routine", openings: "openings", courses: "courses", middlegame: "middlegame", books: "books", videos: "videos", endgames: "endgames", board: "analysis", coach: "coach",
  quest: "story", scout: "scout", warmup: "warmup", strategy: "strategy", profile: "profile", news: "media", account: "account", settings: "settings" };
const routes = { on: Boolean(window.e4c5Routes) && typeof history.pushState === "function", here: null, waiting: 0, queue: [] };
function routeOf(pathname) {
  let parts = [];
  try { parts = pathname.split("/").filter(Boolean).map(decodeURIComponent); } catch (err) { /* not one of ours */ }
  const page = String(parts[0] || "").toLowerCase();
  const view = page === "stats" ? "profile" : Object.keys(PATHS).find((k) => PATHS[k] === page) || "home";       // Stats was a page of its own until 2026-12-25
  // The lists of courses that these addresses had are part of the pages themselves.
  if (view === "courses" && !parts[1]) return { view: "openings", sub: null, deep: false, d0: null, d1: null };
  if (["middlegame", "endgames"].includes(view) && parts[1] === "courses") return { view, sub: null, deep: false, d0: null, d1: null };
  const sub = ["improve", "settings", "openings", "courses", "books", "puzzles", "middlegame", "endgames", "videos"].includes(view) && /^[a-z0-9-]+$/.test(parts[1] || "") ? parts[1] : null;
  return { view, sub, deep: false, d0: null, d1: null, ...(page === "stats" ? { tab: "stats" } : {}) };
}
const pathOf = (r) => "/" + PATHS[r.view] + (r.sub ? "/" + encodeURIComponent(r.sub) : "");
const routeLevel = (r) => (r.deep ? 2 : r.sub ? 1 : 0);
// A double tap counts once. The second tap would hit whatever has taken the place of the first button: after "Next puzzle"
// that is "Show me the move" of the next one, and under a menu it is a card of the page that the menu opened. The same
// button again still counts, such as › through the moves. But what the first tap opens or starts, the second does not
// close, stop or skip. (.rv-mv: a move in a review, where two taps mean something.)
{
  const SOON = 400, NEAR = 24;                 // milliseconds, pixels
  const nameOf = (el) => el.id || el.getAttribute("aria-label") || el.textContent.trim();
  const flips = (el) => el.matches("summary, [aria-expanded]:not(.rv-mv), [aria-pressed]") || /^\s*(❚|▶\s*\S)/.test(el.textContent);    // ▶ alone is a step
  let first = { at: 0 };
  window.addEventListener("click", (event) => {
    const { target, clientX: x, clientY: y, timeStamp: at } = event;
    if (!event.isTrusted || !event.detail || !target.closest) return;            // a key, or the page itself
    const button = target.closest("button, a, summary"), name = button && nameOf(button);
    const same = button && (button === first.button || name === first.name), flip = Boolean(button) && flips(button);
    if (!first.button || at - first.at > SOON || Math.hypot(x - first.x, y - first.y) > NEAR || (same && !flip && !first.flip)) {
      first = { at, x, y, button, name, flip };
      return;
    }
    first.at = at;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}

// Going back, with the browser's button or one on the page, shows a page at the place where you left it, not at its
// top. Every way out of a page is a tap, so the tap knows the place. A tap in the menu starts a page at its top.
// What was tapped is found again too: above it something may have come since, such as "Carry on".
const places = new Map();
let tapped = { y: 0, menu: false };
const topOf = (el) => el.getBoundingClientRect().top + window.scrollY;
document.addEventListener("click", ({ target }) => {
  const near = (what) => target.closest && target.closest(what);
  tapped = { y: window.scrollY, menu: Boolean(near("#nav, #home-button")) };
  const button = near("#view :is(button, a)"), mark = button && [...button.attributes].find((a) => a.name.startsWith("data-") && a.value);
  if (!mark) return;
  tapped.same = `#view [${mark.name}="${CSS.escape(mark.value)}"]`;
  tapped.after = [...document.querySelectorAll(tapped.same)].reverse().indexOf(button);       // how many like it stand below
  tapped.top = topOf(button);
}, true);
function returnTo(r, left) {          // left: the first thing on the page that you leave
  const path = pathOf(r), place = places.get(path) || { y: 0 }, { y } = place, until = Date.now() + 1500;
  if (y < 8) return;
  let mine = true;
  const kinds = ["pointerdown", "wheel", "keydown"], stop = () => { mine = false; for (const kind of kinds) window.removeEventListener(kind, stop); };
  for (const kind of kinds) window.addEventListener(kind, stop, { passive: true });
  // The page may still be on its way: as soon as it is there and long enough.
  const step = () => {
    if (!mine) return;
    if (routes.here.deep || pathOf(routes.here) !== path || Date.now() > until) return stop();
    const there = view.firstElementChild !== left || Date.now() > until - 1000;
    if (!there || document.documentElement.scrollHeight - window.innerHeight < y) return requestAnimationFrame(step);
    stop();
    const again = place.same && [...document.querySelectorAll(place.same)].reverse()[place.after];
    window.scrollTo(0, again ? y + topOf(again) - place.top : y);
  };
  requestAnimationFrame(step);          // before the page is painted, and after what comes in the same moment (the card on top of the home page)
}
// d0 and d1 on an entry: how many steps back its page and its sub-page are, when
// you came through them. Going up to one of them steps back instead of forward,
// so Back never shows the screen you just left.
function routeTo(current, opts) {
  if (!routes.on) return;
  const h = routes.here, named = Boolean(current) && Object.hasOwn(PATHS, current);
  let t;
  if (!named || (opts && opts.deep)) {
    if (h.deep) return;
    t = { view: h.view, sub: h.sub, deep: true };
  } else t = { view: current, sub: opts && opts.sub ? String(opts.sub) : null, deep: false };
  const same = t.view === h.view;
  if (same && !t.deep && !h.deep && t.sub === h.sub) return;
  if (!h.deep) places.set(pathOf(h), tapped);
  const back = !same || t.deep ? null : !t.sub ? h.d0 : t.sub === h.sub ? h.d1 : null;
  try {
    if (back && !routes.queue.length) {
      routes.here = { ...t, d0: t.sub && h.d0 > back ? h.d0 - back : null, d1: null };
      routes.waiting += 1;
      history.go(-back);
      const left = view.firstElementChild;
      if (!tapped.menu) Promise.resolve().then(() => returnTo(t, left));       // once the page is drawn
      return;
    }
    t.d0 = same && routeLevel(t) > 0 ? (routeLevel(h) === 0 ? 1 : h.d0 ? h.d0 + 1 : null) : null;
    t.d1 = same && t.deep && t.sub ? (routeLevel(h) === 1 ? 1 : h.d1 ? h.d1 + 1 : null) : null;
    routes.here = t;
    if (routes.waiting) routes.queue.push(t);
    else history.pushState(t, "", pathOf(t));
  } catch (err) { routes.on = false; }
}
// Opens the page of an address: after Back or Forward, and when the site is opened on one.
function openRoute(r) {
  const tab = document.querySelector(`#nav [data-view="${r.view}"]`);
  if (r.view === "account") go(openAccount);
  else if (r.view === "settings") go(() => openSettings(r.sub));
  else if (r.view === "profile" && r.tab) { go(() => showProfile(r.tab)); }
  else if (r.view === "improve") go(() => openImprove(r.sub));
  else if (r.view === "recap") go(openRecap);
  else if (r.view === "endgames" && r.sub) go(() => openEndgames(r.sub));
  else if (r.view === "videos" && r.sub) go(() => openVideos(r.sub));
  else if (r.sub && r.view === "openings") go(() => openOpenings(r.sub));
  else if (r.view === "puzzles" && r.sub) go(() => openRun(r.sub));
  else if (r.view === "middlegame" && r.sub) go(() => (/^plan(s$|-)/.test(r.sub) ? openPlans(r.sub) : openTactics(r.sub)));
  else if (r.sub) go(() => showCourse(courseDeps(), r.sub).catch(() => (r.view === "books" ? openBooks() : openOpenings())));
  else if (tab && tab.onclick) tab.onclick();
  else go(showHome);
}
// Where the button at the end of a run, a game or a review leads: the page it was started
// from (its address is still there), under the name the menus use. The home page has no name in them.
const PAGE_NAMES = { improve: "What to improve", recap: "Your week", road: "Road to 2000", puzzles: "Puzzles", woodpecker: "Woodpecker", drill: "Opening drill", winning: "Who is winning?", squares: "Learn the squares", routine: "Daily routine", openings: "Openings", courses: "Opening courses", middlegame: "Middlegame", endgames: "Endgames", books: "Books", videos: "Videos",
  board: "Analysis board", coach: "Coach", quest: "Story", scout: "Scout", warmup: "Quick warm up", strategy: "Your openings", profile: "Profile", settings: "Settings", news: "Media" };
function cameFrom() {
  const from = routes.on ? routes.here : null, name = from && PAGE_NAMES[from.view];
  if (!name) return { label: "Back", go: showHome };
  return { label: `Back to ${name}`, go: () => openRoute({ ...from, sub: from.view === "puzzles" ? null : from.sub, deep: false }) };
}
const goBackTo = (page) => { window.scrollTo(0, 0); page.go(); };

// The title of the browser tab, and the address a phone shares: those of the page that shows.
// The address the site was opened on keeps the title of its small page, the one a search engine lists.
const canonical = document.querySelector("link[rel=canonical]"), openedOn = document.querySelector('meta[property="og:url"]');
const openedAs = openedOn ? { path: new URL(openedOn.content).pathname, title: document.title } : {};
const pageName = document.getElementById("page-name");      // the page's heading for a screen reader
function nameTab(name) {
  if (!routes.on) return;
  const path = pathOf(routes.here), page = name || (routes.here.view === "account" ? "Account" : PAGE_NAMES[routes.here.view]);
  document.title = path === openedAs.path ? openedAs.title : page ? `${page} · e4c5` : "e4c5";
  pageName.textContent = page || "e4c5";
  if (canonical) canonical.href = new URL(path, canonical.href).href;
}
if (routes.on) {
  routes.here = routeOf(location.pathname);
  try {
    history.scrollRestoration = "manual";
    history.replaceState(routes.here, "", pathOf(routes.here) + location.search + location.hash);
  } catch (err) { routes.on = false; }
  window.addEventListener("popstate", (event) => {
    if (!routes.on) return;
    if (routes.waiting) {            // our own step back: the page is already showing
      routes.waiting -= 1;
      if (!routes.waiting) for (const t of routes.queue.splice(0)) history.pushState(t, "", pathOf(t));
      return;
    }
    let r = event.state && Object.hasOwn(PATHS, event.state.view) ? event.state : routeOf(location.pathname);
    // A lesson or a game cannot be opened again; the page it was on can.
    if (r.deep) { r = { ...r, deep: false }; history.replaceState(r, "", pathOf(r)); }
    routes.here = r;
    const left = view.firstElementChild;
    window.scrollTo(0, 0);
    openRoute(r);
    returnTo(r, left);
  });
}

// An open tab, and the app on a phone's home screen, stay on the version they were opened with. So the menu, and
// coming back to the tab, ask now and then which version is live. Once there is a newer one, the page you pick in
// the menu opens in it. Never out of a game, a lesson, a puzzle or a review, nor while games are being analysed.
const ASK_EVERY = 5 * 60000;
if (routes.on) {
  let newer = false, asked = Date.now();
  const ask = async () => {
    if (newer || Date.now() - asked < ASK_EVERY) return;
    asked = Date.now();
    const home = await liveHome().catch(() => "");
    // For a few minutes after an update the plain files are live, until the finished site is there (publish.yml).
    newer = outdated(home) && (home.includes("build/app-") || !ownFiles()[0].startsWith("build/"));
    // Its files come in while you look around, so that the page opens at once.
    if (newer && navigator.serviceWorker) navigator.serviceWorker.getRegistration().then((worker) => worker && worker.update()).catch(() => {});
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) ask(); });
  document.addEventListener("pointerdown", (event) => { if (event.target.closest && event.target.closest("#nav, #home-button")) ask(); });
  document.addEventListener("click", (event) => {
    if (!newer || routes.here.deep || state.importing || state.coachGame || state.review || navigator.onLine === false) return;
    const item = event.target.closest && event.target.closest("#nav button[data-view], #home-button"), path = item && PATHS[item.dataset.view || "home"];
    if (typeof path !== "string") return;
    event.stopImmediatePropagation();
    location.assign(`/${path}`);
  }, true);
}

// "New" on the tabs and menu items whose page has something from a recent update.
function markNew() {
  const put = (button, on) => {
    if (!button) return;
    let tag = button.querySelector(":scope > .new-tag");
    if (on && !tag) {
      tag = document.createElement("span");
      tag.className = "new-tag";
      tag.textContent = "New";
      const caret = button.querySelector(":scope > .caret");
      button.insertBefore(tag, caret || null);
    } else if (!on && tag) tag.remove();
  };
  for (const button of document.querySelectorAll("#nav button[data-view]")) put(button, viewIsNew(button.dataset.view));
  // A tab says "New" for the pages its menu shows (a page that left the menu keeps its address, not its label).
  const listed = (v) => { const b = document.querySelector(`#nav button[data-view="${v}"]`); return Boolean(b) && !b.hidden; };
  for (const [id, , views] of MENUS) put(document.getElementById(id), views.some((v) => listed(v) && viewIsNew(v)));
  put(document.getElementById("quiz-fold"), QUIZ.some(viewIsNew));
}

function startDrill(ids, label, grows = false) {
  state.run = { ids, pos: 0, results: [], label, grows };
  saveRun();
  track("session-started");
  showPuzzle();
}

function showStrategy() {
  state.puzzle = null;
  setNav("strategy");
  track("view-strategy");
  if (tooFewGames()) {
    view.innerHTML = noGames("Import your games to see the openings you play.");
    wireNoGames();
    return;
  }

  const report = openingReport(state.games);
  const advice = lessons(state.games);
  let html = lessonCards(advice) + `<h2 class="section">Your openings</h2>`;

  report.forEach((group, i) => {
    const plans = PLAN_PUZZLES.some((p) => p.family === group.name);
    const facts = [
      `${group.games} game${group.games === 1 ? "" : "s"}`,
      `${group.score}% score`,
      `${group.avgLoss.toFixed(1)} points lost per move`,
    ].join(" · ");
    html += `<details class="card opening" ${i === 0 ? "open" : ""}>
      <summary><span class="name">${esc(group.name)}</span>
        <span class="side">as ${esc(group.colour)}</span>
        <span class="facts">${esc(facts)}</span></summary>
      ${group.lines.length && group.lines[0] !== group.name
        ? `<p class="muted">You played: ${esc(british(group.lines.join("; ")))}.</p>` : ""}
      <p><strong>Your plan</strong></p>
      <ul>${group.plan.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
      ${group.opponentPlan ? `<p class="muted">Your opponent's plan: ${esc(group.opponentPlan)}</p>` : ""}
      <p><strong>Where it goes wrong for you</strong></p>
      <ul>
        <li>${group.mistakesPerGame} mistakes per game${group.firstMistake
          ? `, the first one around move ${group.firstMistake}` : ""}.</li>
        ${group.weakest.length ? `<li>Most costly: ${group.weakest.map((t) => esc(t.toLowerCase())).join(" and ")}.</li>` : ""}
      </ul>
      ${plans ? `<button class="btn" data-plans="${esc(group.name)}">Plan puzzles for this opening</button>` : ""}
      ${group.attackIds.length ? `<button class="btn${plans ? " secondary" : ""}" data-drill="attack" data-group="${i}">Practise ${group.attackIds.length} attack puzzle${group.attackIds.length === 1 ? "" : "s"} from this opening</button>` : ""}
      ${group.allIds.length ? `<button class="btn secondary" data-drill="all" data-group="${i}">Practise all ${group.allIds.length} mistake${group.allIds.length === 1 ? "" : "s"} from this opening</button>` : ""}
    </details>`;
  });
  html += `<p class="footnote">The plans are standard ideas for each opening family, written for
    study. They are not engine analysis; the puzzles from your own games are.</p>`;
  view.innerHTML = html;
  mountBoards(view, advice, null);
  for (const row of view.querySelectorAll("[data-plans]")) row.onclick = () => startPlans(row.dataset.plans);
  for (const button of view.querySelectorAll("button[data-drill]")) {
    button.onclick = () => {
      const group = report[Number(button.dataset.group)];
      const attack = button.dataset.drill === "attack";
      startDrill(attack ? group.attackIds : group.allIds,
                 (attack ? "Attack practice · " : "") + group.name);
    };
  }
}

// ------------------------------------------------------------ practice
// Plan puzzles, the opening trainer, endgames and attack puzzles: one page
// under the Train tab. Plan puzzles and endgames need no games of your own.
function showPractice() {
  state.puzzle = null;
  setNav("practice");
  track("view-practice");
  const attacks = allMistakes().filter(isAttack);
  const attackIds = drillIds(attacks);
  const cost = Math.round(attacks.reduce((sum, m) => sum + m.drop, 0));

  const everything = allMistakes();
  const endings = everything.filter((m) => m.phase === "Endgame");
  const endIds = drillIds(endings);
  const lostAll = everything.reduce((sum, m) => sum + m.drop, 0);
  const endShare = lostAll ? Math.round((100 * endings.reduce((sum, m) => sum + m.drop, 0)) / lostAll) : 0;
  const endDone = endgameProgress();
  const lines = repertoire(state.games);
  const ready = dueLines(lines);
  const troubles = lines.filter((l) => l.kind === "trouble").length;
  const planDone = planProgress();
  const planCats = planFamilies().map((f) => ({ ...f,
    solved: PLAN_PUZZLES.filter((p) => p.family === f.name && planDone[p.id]).length }));
  const planLeft = PLAN_PUZZLES.filter((p) => !planDone[p.id]).length;
  view.innerHTML = `<div class="card">
      <p class="eyebrow">Plan puzzles</p>
      <h2>Play each opening's plan, move by move</h2>
      <div class="plan-chips">${planCats.map((f) => `<button class="plan-chip${f.solved >= f.count ? " done" : ""}" data-plans="${esc(f.name)}" title="${esc(f.name)} · ${esc(f.sides)}">
        ${esc(f.name.replace(/ \(.*\)$/, ""))} <span>${f.solved >= f.count ? "✓" : f.solved ? `${f.solved}/${f.count}` : f.count}</span></button>`).join("")}</div>
      <button class="btn secondary spaced" id="plans-all">${planLeft ? `Play the ${planLeft} unsolved in a row` : "Play them all again"}</button>
    </div>
    ${lines.length ? `<div class="card">
      <p class="eyebrow">Opening trainer</p>
      <h2>${lines.length} opening line${lines.length === 1 ? "" : "s"} from your games</h2>
      <p class="muted">${ready.due.length ? `${ready.due.length} to train now${ready.waiting ? `, ${ready.waiting} resting` : ""}.`
        : "Every line is resting today. You can still run through them."}</p>
      <button class="btn" id="openings">${ready.due.length ? `Train ${ready.due.length} opening line${ready.due.length === 1 ? "" : "s"}` : "Practise them anyway"}</button>
    </div>` : ""}
    <div class="card">
      <p class="eyebrow">Endgame practice</p>
      <h2>${SCENARIOS.length} endgames to play out</h2>
      ${endShare ? `<p>Endgames are <strong>${endShare}%</strong> of the winning chances you lose.</p>` : ""}
      <button class="btn" id="to-endgames">Endgames</button>
      ${endIds.length ? `<button class="btn secondary spaced" id="own-endgames">Practise ${endIds.length} endgame mistake${endIds.length === 1 ? "" : "s"} from your games</button>` : ""}
    </div>
${state.games.length ? `<div class="card">
      <h2>Attack practice</h2>
      <p>${attacks.length
        ? `You missed <strong>${attacks.length}</strong> attacking chance${attacks.length === 1 ? "" : "s"}
           in your games: moves where a check, a capture, a mate or a pawn break was the right choice.
           ${attacks.length > 1 ? "Each cost you about" : "It cost you"} <strong>${Math.round(cost / attacks.length)} points</strong> of winning chances.`
        : "No missed attacking chances in your archive yet."}</p>
      ${attackIds.length ? `<button class="btn" id="attack-all">Practise ${attackIds.length} attack puzzle${attackIds.length === 1 ? "" : "s"}</button>` : ""}
    </div>` : ""}`;
  document.getElementById("to-endgames").onclick = () => go(openEndgames);
  for (const row of view.querySelectorAll("[data-plans]")) row.onclick = () => startPlans(row.dataset.plans);
  document.getElementById("plans-all").onclick = () => startPlans(null, "Every opening");
  const ownEndgames = document.getElementById("own-endgames");
  if (ownEndgames) ownEndgames.onclick = () => startDrill(endIds, "Endgames from your games");
  const openingsButton = document.getElementById("openings");
  if (openingsButton) openingsButton.onclick = () => startOpenings(ready.due.length ? ready.due : lines.slice(0, 6));
  const all = document.getElementById("attack-all");
  if (all) all.onclick = () => startDrill(attackIds, "Attack practice");
}

// ------------------------------------------------------------- profile
// Who you are as a player, your games and your training on one page (Sebastian, 2026-12-25: "you have profile and
// stats. I want you to combine them", and "the import my games can also just be under that page"). What the games on
// this device say is drawn here; statsview.js fills the two .me-stats parts with what the account's database counts.
const PROFILE_TABS = { overview: "Overview", stats: "Stats", insights: "Insights" };
let profileTab = "overview";
function wireInstall() {
  const card = document.getElementById("install-card");
  if (!card) return;
  card.querySelector("[data-install]").onclick = () => asApp.install(track);
  document.getElementById("install-close").onclick = () => { asApp.closeCard(); card.remove(); };
}

function showProfile(tab) {
  state.puzzle = null;
  // Back from a game or a course shows the tab you left; the menu starts at the first one.
  if (Object.hasOwn(PROFILE_TABS, tab || "")) profileTab = tab;
  else if (tapped.menu) profileTab = "overview";
  setNav("profile");
  track("view-profile");
  const profile = tooFewGames() ? null : playerProfile(state.games), report = profile && sinceLastTime(state.games, state.seenBefore);
  const part = (name, html) => `<section class="me" id="me-${name}" role="tabpanel" aria-label="${PROFILE_TABS[name]}"${profile && name !== profileTab ? " hidden" : ""}>${html}</section>`;
  view.innerHTML = `${playerCard(profile)}
    ${profile ? part("overview", `${importStrip()}<div id="me-charts"></div>${gameHistory(true)}<div class="me-aside">${styleCard(profile)}${medalsCard()}${updatesCard()}</div>${progressCard(report)}${routes.on ? asApp.card(state.games.length) : ""}`)
      : `<section class="me">${importStrip()}</section>`}
    ${part("stats", `<div class="me-stats" id="me-rating"></div>${profile ? `<div class="card" id="me-whole"></div><div class="card" id="me-when" hidden></div><div class="card" id="me-strength" hidden></div>` : ""}<div class="me-stats" id="me-more"></div>`)}
    ${profile ? part("insights", `<div class="me-stats" id="me-inside"></div>${profile.blind ? pointsCard(profile) : ""}<div id="me-facts" hidden></div>`) : medalsCard()}`;
  const tabs = [...view.querySelectorAll(".me-tabs button")];
  const open = (name) => {
    profileTab = name;
    for (const b of tabs) b.setAttribute("aria-selected", String(b.dataset.tab === name));
    for (const one of Object.keys(PROFILE_TABS)) document.getElementById("me-" + one).hidden = one !== name;
  };
  for (const b of tabs) b.onclick = () => open(b.dataset.tab);
  // Edit profile: how it looks (profilelook.js), and from there your name and country (aboutyou.js).
  const edit = view.querySelector("[data-about]"), again = () => { if (edit.isConnected) showProfile(); };
  const look = () => import("./profilelook.js?v=20261234a");
  if (edit) edit.onclick = () => look().then(({ openLook }) => openLook({ then: again, details: () => openAbout({ out: "Cancel", then: again }) }), () => noCode("/profile"));
  const favs = document.getElementById("me-favs");
  if (favs) later(look, ({ favourites }) => { favs.outerHTML = favourites(aboutMe().look); }, "/profile");
  const settings = document.getElementById("me-settings");
  if (settings) settings.onclick = () => { window.scrollTo(0, 0); go(() => openSettings()); };
  wireMain();
  wireNoGames();
  wireHistory();
  wireUpdates();
  wireInstall();
  mountBoards(view, [], report);
  const facts = document.getElementById("me-facts");
  if (facts) mountFacts(facts);
  for (const el of view.querySelectorAll(".history-list, .best-game-buttons button")) el.onclick = tapGame;
  const improve = document.getElementById("me-improve");
  if (improve) improve.onclick = () => go(() => openImprove());
  // What you make of your games: off the home page, here between the stats (Sebastian, 2026-12-25).
  const whole = document.getElementById("me-whole");
  if (whole) later(() => import("./skillsgames.js?v=20261234a"), ({ gamesHtml }) => {
    whole.innerHTML = gamesHtml(state.games);
    for (const b of whole.querySelectorAll("[data-part]")) b.onclick = () => { window.scrollTo(0, 0); go(() => openImprove(b.dataset.part)); };
  }, "/profile");
  const numbers = {
    charts: document.getElementById("me-charts"), toStats: () => { window.scrollTo(0, 0); open("stats"); },
    rating: document.getElementById("me-rating"), more: document.getElementById("me-more"), inside: document.getElementById("me-inside"), account, stillBoard, Chess, newTag,
    login: () => { window.scrollTo(0, 0); go(openAccount); },
    games: () => state.games, countInaccuracies,
    // Your plan of today, the one of the home page.
    plan: (box) => todayCode().then((today) => { if (box.isConnected && state.games.length) { mountToday(box, today, knownSkills, false); box.hidden = false; } }).catch(() => {}),
    open: (target) => {
      window.scrollTo(0, 0);
      if (target === "puzzles") go(showPuzzles);
      else if (target === "endgames") go(openEndgames);
      else if (target === "coach") go(showCoachSetup);
      else go(() => showCourse(courseDeps(), target).catch(() => openOpenings()));
    } };
  later(() => import("./statsview.js?v=20261234a"), ({ mountStats }) => mountStats(numbers), "/profile");
  const when = document.getElementById("me-when");
  if (when) later(() => Promise.all([import("./besttime.js?v=20261234a"), import("./statsview.js?v=20261234a")]), ([{ mountBestTimes }, { moreGames }]) => mountBestTimes(when, document.getElementById("me-strength"),
    { games: state.games, download: canFetch() ? download : null, busy: () => Boolean(state.importing), newTag, tell: () => moreGames(numbers) }), "/profile");
}

// The top of the page: who you are, what your games add up to, and the tabs.
function playerCard(profile) {
  const games = state.games, you = aboutMe(), snap = account.snapshot(), on = quest.equipped();
  const name = snap.username || state.stats.player || you.name || "Your profile";
  const ended = (how) => games.filter((g) => g.result === how).length, won = ended("Win"), drawn = ended("Draw"), lost = ended("Loss");
  const score = won + drawn + lost ? Math.round((100 * (won + drawn / 2)) / (won + drawn + lost)) : 0;
  const slips = games.length ? (games.reduce((n, g) => n + g.mistakes.length, 0) / games.length).toFixed(1).replace(/\.0$/, "") : "0";
  const exact = games.length ? Math.round(games.reduce((n, g) => n + accuracy(g), 0) / games.length) : 0;
  const part = (n, cls, what) => (n ? `<span class="st-${cls}" style="flex:${n}" title="${n} ${what}"></span>` : "");
  const { cover, opening, champion, piece } = you.look, favs = [opening, champion, piece].filter(Boolean).length;
  return `<div class="card player${cover ? " covered" : ""}">
      ${cover ? `<div class="player-cover" style="background-image:url('${coverUrl(cover)}')"></div>` : ""}
      <div class="player-top">${you.pic || !name ? you.face : `<span class="about-face"><b aria-hidden="true">${esc(name.trim().charAt(0).toUpperCase())}</b></span>`}
        <div class="player-who"><h2>${esc(name)}</h2>
          ${you.name && you.name.toLowerCase() !== name.toLowerCase() ? `<p class="player-name">${esc(you.name)}</p>` : ""}
          ${you.facts.length ? `<p class="about-facts">${you.flag}${you.facts.map((f) => `<span>${esc(f)}</span>`).join("")}</p>` : ""}
          ${on ? `<p class="me-title"><img src="art/${esc(on.id)}.webp?v=${ART_V}" alt=""><span><b>${esc(on.title)}</b><small>${esc(on.name)} · ${on.year}</small></span></p>` : ""}
        </div>
        <div class="player-do">${account.known() ? `<button class="btn quiet" data-about>Edit profile${newTag("profile-look")}</button>` : ""}<button class="btn quiet" id="me-settings">Settings</button></div>
      </div>
      ${you.bio ? `<p class="player-bio">${esc(you.bio)}</p>` : ""}
      ${favs ? `<div class="player-favs" id="me-favs" data-n="${favs}"></div>` : ""}
      ${profile ? `<div class="player-facts">
        <div><b>${games.length}</b><span>Games</span></div><div><b>${score}%</b><span>Score</span></div>
        <div><b>${exact}%</b><span>Accuracy</span></div><div><b>${slips}</b><span>Mistakes a game</span></div>
        <div class="player-ended"><div class="st-wdl" role="img" aria-label="${won} won, ${drawn} drawn, ${lost} lost">${part(won, "win", "won")}${part(drawn, "draw", "drawn")}${part(lost, "loss", "lost")}</div>
          <p><span class="st-up">${won} won</span><span>${drawn} drawn</span><span class="st-down">${lost} lost</span></p></div>
      </div>
      <div class="me-tabs" role="tablist">${Object.entries(PROFILE_TABS).map(([id, word]) =>
        `<button role="tab" data-tab="${id}" aria-selected="${id === profileTab}" aria-controls="me-${id}">${word}</button>`).join("")}</div>` : ""}
    </div>`;
}

// How you play: the champion you play like, and the three scales behind it.
function styleCard(profile) {
  const { type, enough, gm } = profile, n = state.games.length;
  if (!enough) return `<div class="card me-style"><h3>Your style</h3><p class="muted">Too few moves in ${n} game${n === 1 ? "" : "s"} to read a style from.</p></div>`;
  return `<div class="card me-style">
      <div class="me-like"><span class="me-art"><img src="art/champ-${esc(gm.id)}.webp?v=${ART_V}" alt=""></span>
        <div><h3>${esc(type.name)}</h3><p class="muted">You play like <b>${esc(gm.name)}</b></p></div></div>
      <p class="me-text">${esc(type.text)}${profile.firm ? "" : ` <span class="muted">An early read: it firms up from about ten games.</span>`}</p>
      <div class="me-meters">${profile.meters.map((m) => `
        <div class="meter">
          <div class="line"><span>${esc(m.name)}</span><span class="count">${m.value}</span></div>
          <div class="scale"><i style="left:${m.value}%"></i></div>
          <div class="ends"><span>${esc(m.low)}</span><span>${esc(m.high)}</span></div>
        </div>`).join("")}
        <details class="paste"><summary>What this is based on</summary>
          <ul>${profile.evidence.map((line) => `<li>${esc(line)}</li>`).join("")}</ul></details>
      </div>
    </div>`;
}

// Import your games: the form of the home page on one line, with the way to a file or older games beside it.
function importStrip() {
  if (state.importing && tooFewGames()) return noGames("");
  const site = remembered("site", "chesscom"), games = state.games.length, fresh = state.fresh && state.fresh.ids.length ? state.fresh : null;
  return `<div class="card import-card me-import">
      <h3>Import games</h3>
      ${canFetch() ? loadForm({ site, username: siteUser(site), games, puzzles: 0 }).replace(/<button[^>]*id="main-file"[^]*?<\/button>/, "") : ""}
      <button class="btn ${canFetch() ? "quiet" : ""}" id="import">PGN file or older games</button>
      ${fresh ? `<button class="btn" id="main-fresh">Practise ${fresh.ids.length} new puzzle${fresh.ids.length === 1 ? "" : "s"}</button>` : ""}
    </div>`;
}

function pointsCard(profile) {
  return `<div class="card me-points">
      <h3>Where your points go</h3>
      ${profile.skills.filter((sk) => sk.count).map((sk) => `
        <div class="plan-row">
          <div class="line"><span>${esc(sk.name)}</span>
            <span class="count">${sk.count} mistake${sk.count === 1 ? "" : "s"} · ${percent(sk.share)}</span></div>
          <div class="bar"><i style="width:${Math.max(2, sk.share)}%"></i></div>
        </div>`).join("")}
      <button class="btn secondary" id="me-improve">What to improve</button>
    </div>`;
}

// -------------------------------------------------------------- import
// An artifact page may not contact other sites itself, but it may link to them.
// So the page builds the download link for the player's games on Chess.com or
// Lichess; the browser fetches the file, and the player then picks it here.
// In a field for names: a position, or a link to one. It goes on the Analysis board.
const FOR_BOARD = /lichess\.org\/(study|training|analysis|editor)\/|([1-8pnbrqk]+\/){7}/i;
const badName = (site, name) => (name ? `A username on ${siteName(site)} has 2 to 30 letters, numbers, - or _.` : "Type your username first.");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];

function remembered(key, fallback) {
  try { return localStorage.getItem("chess-coach." + key) || fallback; } catch (err) { return fallback; }
}

function remember(key, value) {
  try { localStorage.setItem("chess-coach." + key, value); } catch (err) { /* a convenience only */ }
}

// Each site keeps its own username, so switching Chess.com / Lichess fills the right one.
function siteUser(site) {
  const own = remembered("username-" + site, "");
  if (own) return own;
  return remembered("site", "chesscom") === site ? remembered("username", "") : "";
}

function rememberUser(site, username) {
  remember("site", site);
  remember("username", username);
  remember("username-" + site, username);
}

// Your accounts, one a site: the names you loaded games under, as far as such games are here. The one used last comes first.
function yourAccounts() {
  const here = accountsIn(state.games), last = remembered("site", "chesscom");
  return [last, otherSite(last)].map((site) => ({ site, name: siteUser(site) }))
    .filter((one) => here.some((seen) => seen.site === one.site && seen.name.toLowerCase() === one.name.toLowerCase()));
}

function downloadLinks(site, username) {
  if (!USERNAME.test(username)) {
    return `<p class="muted">Type your username to get the download links.</p>`;
  }
  if (site === "lichess") {
    return `<a class="btn quiet link" href="${esc(lichessUrl(username, 100))}" target="_blank" rel="noopener">Download my last 100 games</a>`;
  }
  const now = new Date();
  let links = "";
  for (let back = 0; back < 6; back++) {
    const month = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const mm = String(month.getMonth() + 1).padStart(2, "0");
    const url = `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}` +
      `/games/${month.getFullYear()}/${mm}/pgn`;
    links += `<a class="btn quiet link" href="${esc(url)}" target="_blank" rel="noopener">` +
      `${MONTHS[month.getMonth()]} ${month.getFullYear()}</a>`;
  }
  return `<div class="months">${links}</div>`;
}

// On its own website the page asks Chess.com and Lichess for the player's public
// games directly. Inside Claude a page may not contact other sites; there the
// installed desktop app runs exactly one program, curl, to do the download, and
// everywhere else the download links are used.
const WEB = !(window.claude && typeof window.claude.use === "function");
const canFetch = () => WEB || Boolean(state.desktop && state.desktop.childProcess);

// What to ask for. Lichess hands out a player's games as JSON as soon as JSON is mentioned, so there only PGN is.
const accepts = (url) => (url.startsWith("https://lichess.org/api/games/") ? "application/x-chess-pgn" : "application/x-chess-pgn, application/json");

async function downloadDirect(url, { onText, body } = {}) {
  let response;
  try {
    response = await fetch(url, { headers: { Accept: accepts(url) }, ...(body ? { method: "POST", body } : {}) });
  } catch (err) {
    throw new Error("the site could not be reached");
  }
  if (response.status === 404) throw new Error("not found");
  if (response.status === 429) throw Object.assign(new Error("too many requests, try again in a minute"), { busy: true });
  if (!response.ok) throw new Error("the site answered with error " + response.status);
  if (!onText || !response.body || !response.body.getReader) return response.text();
  const reader = response.body.getReader(), decoder = new TextDecoder();
  for (let text = "";;) {
    const { done, value } = await reader.read().catch(() => { throw new Error("the connection was lost"); });
    text += decoder.decode(value, { stream: !done });
    if (done) return text;
    if (onText(text) === false) {
      reader.cancel().catch(() => {});
      return text;
    }
  }
}

/** The text at an address. `onText` hears what is there so far and ends the download with false; `body` is sent along. */
function download(url, { onText, body } = {}) {
  if (WEB) return downloadDirect(url, { onText, body });
  return new Promise((resolve, reject) => {
    // Arguments are passed separately, never through a shell.
    const child = state.desktop.childProcess.spawn("curl", [
      "--silent", "--show-error", "--fail", "--location", "--max-time", "90",
      "--user-agent", "ChessCoach (personal game review)",
      "--header", `Accept: ${accepts(url)}`, ...(body ? ["--header", "Content-Type: text/plain", "--data", body] : []), url]);
    let out = "", err = "";
    child.stdout.on("data", (chunk) => { out += chunk; if (onText) onText(out); });
    child.stderr.on("data", (chunk) => { err += chunk; });
    child.on("error", (error) => reject(error));
    child.on("close", (code) => (code === 0 ? resolve(out)
      : reject(new Error(/\b404\b/.test(err) ? "not found" : (err.trim() || "download failed")))));
  });
}

// A player's games of the last `months` months.
async function fetchGames(site, username, months, report) {
  if (site === "lichess") return lichessGames(download, username, { max: 500, since: Date.now() - months * 31 * 86400000 }, report);
  report("Looking up your games on Chess.com…");
  const archives = (await chesscomMonths(download, username)).slice(0, months);
  const texts = [];
  for (const [i, url] of archives.entries()) {
    report(`Downloading month ${i + 1} of ${archives.length}…`);
    texts.push(await download(url + "/pgn"));
  }
  return texts.join("\n\n");
}

const newestFirst = (games) => games.sort((a, b) => core.gameWhen(b).localeCompare(core.gameWhen(a)));

// The newest finished games of a player that are not on the site yet, `max` at most, for one tap; `name` is how they
// write their name, null if they have no games. Lichess is asked for the newest ones only. Chess.com hands out whole
// months: the newest comes first, and an older one only while there are too few games and none that is already here.
async function newestGames(site, username, max, report, signal) {
  const known = new Set(state.games.map((g) => g.id)), all = [];
  const is = (name) => (name || "").toLowerCase() === username.toLowerCase();
  const theirs = (text) => core.listGames(text).filter((g) => core.isFinished(g) && (is(g.headers.White) || is(g.headers.Black)));
  const unknown = (games) => games.filter((g) => !known.has(core.gameId(g)));
  if (site === "lichess") {
    all.push(...theirs(await lichessGames(download, username,
      { max: known.size ? 50 : max + 5, signal, enough: (text) => unknown(theirs(text)).length >= max }, report)));
  } else {
    report("Looking up your games on Chess.com…");
    for (const url of (await chesscomMonths(download, username)).slice(0, 12)) {
      report(all.length ? "Looking one month further back…" : "Downloading your newest games…");
      try { all.push(...theirs(await download(url + "/pgn"))); } catch (err) { if (!all.length) throw err; break; }
      if (unknown(all).length >= max || unknown(all).length < all.length) break;
    }
  }
  const [one] = all, name = one ? (is(one.headers.White) ? one.headers.White : one.headers.Black) : null;
  const games = await core.readMany(newestFirst(unknown(all)).slice(0, max).map((g) => g.pgn));
  for (const game of games) game.player = name;            // analyseGames looks at each one from its own side
  if (name && site === "lichess") lichessLevel(name);
  return { games, name };
}

// The same for several accounts, without asking anyone. A site that does not answer is left for the next time; `reached`
// says how many did.
async function newestOf(accounts, max, report, signal) {
  const games = [];
  let reached = 0;
  for (const { site, name } of accounts) {
    if (signal && signal.aborted) break;
    report(`Looking for your new games on ${siteName(site)}…`, 8);
    try {
      games.push(...(await newestGames(site, name, max, report, signal)).games);
      reached += 1;
    } catch (err) { /* next time */ }
  }
  return { games, reached };
}

// Your puzzle rating on Lichess, for the level of the first puzzles here (puzzleStart).
function lichessLevel(name) {
  lichessPlayer(download, name).then((player) => { if (player && player.puzzle) writeJson(LICHESS_LEVEL, { r: player.puzzle, name: player.name }); }, () => {});
}

async function importByUsername() {
  const box = siteBox("site"), user = document.getElementById("username");
  const status = document.getElementById("fetch-status");
  const button = document.getElementById("fetch");
  const report = (text) => { status.textContent = text; };
  const typed = core.nameFrom(user.value), username = typed.name;
  if (typed.site) box.value = typed.site;
  if (typed.game) return openGameLink(typed, report, button);
  if (FOR_BOARD.test(username)) return openBoard({ text: username });
  user.value = username;
  user.dispatchEvent(new Event("input"));                      // the download links follow
  const site = box.value;
  if (!USERNAME.test(username)) return report(badName(site, username));
  // Not there: the other site may have them. Then the switch stands on it, and the same button asks there.
  const failHere = async (text) => {
    const there = await elsewhere(download, site, username);
    if (there && box.value === site) {
      box.value = otherSite(site);
      user.dispatchEvent(new Event("input"));
    }
    report(there ? `${text} ${there}` : text);
  };
  button.disabled = true;
  try {
    // Asked from this click: the app shows its own permission dialog once.
    const granted = WEB ? { "full-access": "granted" } : await state.desktop.permissions.request(["full-access"]);
    if (granted["full-access"] !== "granted") {
      report("Without that permission the app cannot download for you. Use the download links below.");
      document.getElementById("manual").open = true;
      return;
    }
    const months = Number(document.getElementById("months").value) || 1;
    const text = await fetchGames(site, username, months, report);
    if (!document.getElementById("fetch-status")) return;   // the player left this page
    if (!core.listGames(text).length) return report(`No games by ${username} on ${siteName(site)} in the last ${months === 1 ? "month" : `${months} months`}.`);
    report("");
    rememberUser(site, username);
    if (site === "lichess") lichessLevel(username);
    offerGames(text, username);
  } catch (err) {
    const message = err && err.message ? err.message : "";
    if (message === "not found") await failHere(`No player called "${username}" on ${siteName(site)}.`);
    else report("The download did not work" + (message ? ": " + message.slice(0, 200) : "."));
  } finally {
    button.disabled = false;
  }
}

function showImport() {
  if (state.importing) {                   // one import after another: the card there says how far this one is
    showHome();
    return toast("Your games are being analysed. You can add more when that is done.");
  }
  setNav("home", { deep: true, tries: [] });
  document.getElementById("app").dataset.layout = "narrow";
  track("import-opened");
  const page = cameFrom();
  const site = remembered("site", "chesscom");
  const username = siteUser(site);
  const direct = canFetch();
  const canOpenApp = state.install === "installed" && state.desktop && state.desktop.install.open;
  const appOffer = state.install === "available" || canOpenApp
    ? `<div class="verdict info"><strong>Want to type only your username?</strong> That works in
        the Chess Coach desktop app, not in this view. Here the games arrive as a file.
        <button class="btn spaced" id="get-app">${canOpenApp ? "Open the desktop app" : "Install the desktop app"}</button></div>`
    : `<div class="verdict info"><strong>Importing by username alone works only in the Chess Coach
        desktop app.</strong> Install it from the Claude desktop app on your PC. In this view
        the games arrive as a file.</div>`;
  const fields = `
      ${siteSwitch("site", site)}
      <label class="field">${direct ? "Username, or the link of a game" : "Username"}
        <input type="text" id="username" value="${esc(username)}" autocomplete="off" enterkeyhint="go"
               autocapitalize="none" spellcheck="false" maxlength="120"></label>`;
  const manual = `
      <p class="muted">${direct ? "" : "Enter your username and tap a link. "}Your browser downloads
      the games as a PGN file. Then choose that file here.</p>
      <div id="links">${downloadLinks(site, username)}</div>
      <label class="btn ${direct ? "quiet" : ""} filepick">Choose PGN files
        <input type="file" id="files"${window.matchMedia("(pointer: coarse)").matches ? "" : ' accept=".pgn,.txt,text/plain"'} multiple hidden></label>
      <details class="paste"><summary>Or paste PGN text</summary>
        <textarea id="pasted" rows="6" spellcheck="false" placeholder='[Event "..."]'></textarea>
        <button class="btn quiet" id="read-paste">Read pasted text</button>
      </details>`;
  view.innerHTML = (direct ? `
    <div class="card">
      <h2>Import by username</h2>
      <p class="muted">Finished games are public, so no password is needed.</p>
      ${fields}
      <label class="field">How far back
        <select id="months">
          <option value="1">This month</option>
          <option value="3" selected>Last 3 months</option>
          <option value="6">Last 6 months</option>
          <option value="12">Last 12 months</option>
        </select></label>
      <button class="btn" id="fetch">Get my games</button>
      <p class="muted" id="fetch-status" role="status"></p>
      <details class="paste" id="manual"><summary>Or import a PGN file</summary>${manual}</details>
    </div>` : `
    <div class="card">
      <h2>Import your games</h2>
      ${appOffer}
      <p class="muted">Finished games are public, so no password is needed.</p>
      ${fields}
      ${manual}
    </div>`) + `
    <div id="import-step"></div>
    <button class="btn secondary" id="back">${page.label}</button>`;
  document.getElementById("back").onclick = () => goBackTo(page);
  const box = siteBox("site"), user = document.getElementById("username"), links = document.getElementById("links");
  const refresh = () => { links.innerHTML = downloadLinks(box.value, user.value.trim()); };
  switchSites(box, user, refresh);
  user.oninput = refresh;
  // The file that comes from one of these links holds the games of this name.
  links.onclick = (event) => { if (event.target.closest("a")) rememberUser(box.value, user.value.trim()); };
  const getApp = document.getElementById("get-app");
  if (getApp) getApp.onclick = () => {
    const action = canOpenApp ? state.desktop.install.open() : state.desktop.install.request();
    action.then(refreshInstall, () => toast("The app could not be opened from here.", true));
  };
  if (direct) {
    document.getElementById("fetch").onclick = importByUsername;
    document.getElementById("username").onkeydown = (event) => {
      if (event.key === "Enter") importByUsername();
    };
  }
  document.getElementById("files").onchange = async (event) => {
    const files = [...event.target.files];
    event.target.value = "";               // the same file can be chosen again
    offerGames((await Promise.all(files.map(readText))).join("\n\n"));
  };
  document.getElementById("read-paste").onclick = () =>
    offerGames(document.getElementById("pasted").value);
}

// Older chess programs do not write UTF-8: without this, "Müller" loses his ü.
async function readText(file) {
  const bytes = await file.arrayBuffer();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch (err) { return new TextDecoder("windows-1252").decode(bytes); }
}

// `mine` is your name in these games, when that is known.
function offerGames(text, mine = "") {
  const step = document.getElementById("import-step");
  offerStep(step, text, mine);
  step.scrollIntoView({ block: "nearest" });        // on a phone the answer stands under the form, out of sight
}

function offerStep(step, text, mine) {
  const parsed = core.listAnyGames(text);
  const finished = parsed.filter(core.isFinished);
  if (!finished.length) {
    step.innerHTML = `<div class="verdict warning"><strong>No finished games found.</strong>
      The text has to be in PGN format. Unfinished games and variants such as Chess960 are skipped.</div>`;
    return;
  }
  const have = new Set(state.games.map((g) => g.id));
  const fresh = finished.filter((g) => !have.has(core.gameId(g)))
    .sort((a, b) => core.gameWhen(b).localeCompare(core.gameWhen(a)));
  const skipped = parsed.length - finished.length;
  const names = core.playerNames(finished);
  const preferred = yoursAmong(names, mine)[0] || names[0];      // else whoever is in the most games

  if (!fresh.length) {
    const only = finished.length === 1 && state.games.find((g) => g.id === core.gameId(finished[0]));
    step.innerHTML = only
      ? `<div class="verdict info"><strong>This game is already in your archive.</strong>
        <button class="btn spaced" id="open-known">Open its review</button></div>`
      : `<div class="verdict info"><strong>All ${finished.length} games are already
        in your archive.</strong> Nothing to analyse.</div>`;
    if (only) document.getElementById("open-known").onclick = () => showLoadedGame(only);
    return;
  }

  const known = finished.length - fresh.length;
  const notes = [known && `${known} already in your archive`, skipped && `${skipped} skipped because they are unfinished or not standard chess`].filter(Boolean);
  const options = names.map((n) =>
    `<option value="${esc(n)}" ${n === preferred ? "selected" : ""}>${esc(n)}</option>`).join("");
  step.innerHTML = `
    <div class="card">
      <h2>${fresh.length} new game${fresh.length === 1 ? "" : "s"}</h2>
      ${notes.length ? `<p class="muted">${notes.join(", ")}.</p>` : ""}
      <label class="field">Which player are you?
        <select id="player">${options}</select></label>
      ${fresh.length === 1 ? `<input type="hidden" id="count" value="1">` : `<label class="field">Analyse the most recent
        <input type="number" id="count" min="1" max="${fresh.length}" value="${Math.min(25, fresh.length)}"
               inputmode="numeric"> games</label>`}
      <label class="field">Depth
        <select id="speed">
          <option value="fast" selected>Fast</option>
          <option value="thorough">Thorough: finds subtler mistakes, about 4 times slower</option>
        </select></label>
      <button class="btn" id="analyse" ${state.engineState === "failed" ? "disabled" : ""}>Analyse</button>
    </div>`;
  document.getElementById("analyse").onclick = async (event) => {
    if (state.importing) return toast("Your other games are still being analysed. Try again when that is done.");
    event.target.disabled = true;
    const count = Math.max(1, Math.min(fresh.length, Number(document.getElementById("count").value) || 1));
    const player = document.getElementById("player").value, nodes = SPEEDS[document.getElementById("speed").value];
    const games = await core.readMany(fresh.slice(0, count).map((g) => g.pgn));
    if (!step.isConnected) return;
    if (games.length) return runImport(games, player, nodes);
    step.innerHTML = `<div class="verdict warning"><strong>${count === 1 ? "This game" : "These games"} could not be read.</strong>
      One of the moves is not possible, or the file is not complete.</div>`;
  };
}

/**
 * Let the coach's own engine and one more per spare core do `work`, as many as
 * there are `jobs` for. Each begins as soon as it runs; an extra one that does not
 * start is left out, and a while after the work the extra ones stop by themselves.
 */
async function withEngines(jobs, work) {
  await state.engine.start();
  const extra = Math.max(0, Math.min(WORKERS, jobs) - 1);
  while (state.pool.length < extra) state.pool.push(new core.Engine(15000));
  return Promise.allSettled([work(state.engine),
    ...state.pool.slice(0, extra).map((engine) => engine.start().then(() => work(engine), () => {}))]);
}

/**
 * Analyse games side by side, one engine per spare core, saving each finished
 * game. `onProgress(i, fraction)` reports per game. Returns the new records and how
 * many of them could not be saved; throws AbortError when stopped (finished games
 * stay saved). `onRecord(record, done)` is told of every mistake and every finished game.
 * `player` is your name in them; a game that came from another account of yours has its own (`game.player`).
 */
async function analyseGames(games, player, nodes, signal, onProgress, onRecord) {
  const records = [];
  let next = 0, unsaved = 0, saving = Promise.resolve();
  state.open.clear();                      // what an analysis that was stopped had left half done
  const work = async (engine) => {
    while (next < games.length) {
      const i = next++, id = core.gameId(games[i]);
      // Your account can bring a game from another device while this goes on.
      const known = () => state.games.some((g) => g.id === id);
      let looks = null;
      const record = known() ? null : await core.analyseGame(games[i], games[i].player || player, engine, nodes, {
        signal,
        onPosition(done, total) { onProgress(i, done / total); },
        onMistake: onRecord && ((open) => { state.open.add(open); onRecord(open, false); }),
        onLooks: (all) => { looks = all; },
      });
      onProgress(i, 1);
      state.open.delete(record);
      if (!record || known()) continue;    // the chosen player did not play this game, or it is here already
      state.games.push(record);
      records.push(record);
      if (view.querySelector("[data-few-games]") && !tooFewGames()) moreGames();
      if (onRecord) onRecord(record, true);
      // Saves go one after another, however many engines are running.
      saving = saving.then(async () => {
        if (!(await persist(() => state.store.saveGame(record)))) unsaved += 1;
        await keepLooks(record.id, looks);
      });
    }
  };
  const outcomes = await withEngines(games.length, work);
  await saving;
  const failure = outcomes.find((o) => o.status === "rejected");
  if (failure) throw failure.reason;
  return { unsaved, records };
}

// ------------------------------------------------------------ every older game, in the background (backfill.js)
// An import shows your newest games at once; the rest is analysed while the site is open, and nothing on the page says so.
// On a computer a few engines of their own do it; where cores are scarce the coach's engine does, between your moves.
const quietEngines = [];
let boardTouched = 0, lastTouched = Date.now(), backfill = null;
document.addEventListener("pointerdown", (e) => { lastTouched = Date.now(); if (e.target.closest && e.target.closest(".board-wrap")) boardTouched = lastTouched; }, { passive: true, capture: true });
document.addEventListener("keydown", () => { lastTouched = Date.now(); }, { passive: true, capture: true });
// How many engines: half the cores while you use the site, all but one when it has been left alone for a minute
// or stands in a tab behind another. A phone gets one, and so does a laptop on its battery (backfill.js).
function quietPool() {
  const cores = navigator.hardwareConcurrency || 2, phone = window.matchMedia("(pointer: coarse)").matches;
  if (cores < 4) return Object.assign([state.engine], { shared: true });
  const alone = document.hidden || Date.now() - lastTouched > 60000;
  const want = phone ? 1 : alone ? Math.min(6, cores - 1) : Math.min(3, Math.floor(cores / 2));
  while (quietEngines.length < want) quietEngines.push(new core.Engine(20000));
  return quietEngines.slice(0, want);
}
async function analyseQuietly(game, player, engine, signal) {
  const id = core.gameId(game), games = state.games, known = () => state.games.some((g) => g.id === id);
  if (known()) return false;
  let looks = null;
  const record = await core.analyseGame(game, player, engine, SPEEDS.fast, { signal, onLooks: (all) => { looks = all; } });
  if (!record || known() || state.games !== games || signal.aborted) return false;       // someone else logged in meanwhile
  record.back = 1;                         // an old game: it is not news at your next visit (advice.sinceLastTime)
  for (const m of record.mistakes) m.idea = [core.IDEA_RULES, core.clearIdea(m)];       // so pages need not work it out for thousands of games
  state.games.push(record);
  await persist(() => state.store.saveGame(record));
  await keepLooks(record.id, looks);
  return true;
}
function startBackfill() {
  if (backfill) backfill.stop();
  backfill = null;
  import("./backfill.js?v=20261234a").then((m) => {
    if (backfill) return;
    backfill = m.startBackfill({
      core, download,
      allowed: canFetch,
      accounts: yourAccounts,
      known: () => new Set(state.games.map((g) => g.id)),
      busy: () => Boolean(state.importing),
      active: () => Date.now() - boardTouched < 20000,
      engines: quietPool,
      analyse: analyseQuietly,
      batch() {},
    });
    window.e4c5Backfill = backfill;        // for a look from the console: e4c5Backfill.state()
  }, () => {});
}

async function runImport(games, player, nodes) {
  const first = !state.games.length, controller = new AbortController();
  state.importing = controller;
  setNav("home", { deep: true, tries: [] });
  view.innerHTML = `<div class="card main-card hero busy"><div class="hero-text">
      <h2>Analysing your games</h2>
      ${progressHtml("Starting the engine…")}
      <div id="main-busy">
        ${allMistakes().length ? `<button class="btn quiet" id="main-wait-drop">Play a drop-in run while you wait ⤓</button>` : ""}
        <button class="btn secondary" id="main-stop">Stop</button>
      </div></div><div id="demo" class="demo"></div></div>`;
  const card = view.firstElementChild, waitDrop = document.getElementById("main-wait-drop");
  playDemo(document.getElementById("demo"));
  document.getElementById("main-stop").onclick = () => controller.abort();
  if (waitDrop) waitDrop.onclick = () => { window.scrollTo(0, 0); startDrop(); };

  let records = [], unsaved = 0, stopped = false;
  try {
    ({ records, unsaved } = await analyseGames(games, player, nodes, controller.signal, howFar(games.length), first ? firstPuzzle : null));
  } catch (err) {
    records = these(games);
    if (err && err.name === "AbortError") stopped = true;
    else toast(notAnalysed(err), true);
    if (!records.length && !stopped) {       // not even one game: back to where you can try again
      state.importing = null;
      waitChip(null);
      return card.isConnected ? showHome() : undefined;
    }
  }
  const archived = records.length, ids = records.flatMap((g) => g.mistakes.filter(core.clearIdea).map((m) => m.id)), found = ids.length;
  state.fresh = { games: archived, ids };
  state.importing = null;
  waitChip(null);
  state.stats.player = player;
  await persist(() => state.store.saveStats(state.stats));

  track(found ? "import-finished" : "import-no-mistakes");
  if (!card.isConnected) {                   // you went on to another page meanwhile
    rememberSeenGames();
    return analysedMeanwhile(analysed(records, stopped), found);
  }
  if (games.length === 1 && archived) {      // one game: you want to look at it
    rememberSeenGames();
    return showLoadedGame(records[0]);
  }
  setNav("home", { deep: true, tries: [] });
  // The end of the analysis: what went well in the new games, then a few
  // lessons on the board, all taken from your own games.
  const recap = sinceLastTime(state.games, state.seenBefore);
  const advice = lessons(state.games);
  rememberSeenGames();
  view.innerHTML = `
    <div class="card">
      <h2>${stopped ? "Stopped" : "Done"}: ${archived} game${archived === 1 ? "" : "s"} archived</h2>
      <p>${found} mistake${found === 1 ? "" : "s"} found and turned into puzzles.</p>
      ${unsaved ? `<p class="muted">${unsaved} of them could not be saved and will be gone when
        you close this page.</p>` : ""}
      ${advice.length ? `<p class="muted">Below: what went well, and ${advice.length === 1 ? "a lesson" : `${advice.length} lessons`} on the board from your games.</p>` : ""}
    </div>
    ${progressCard(recap, false)}
    ${lessonCards(advice, 4)}
    <button class="btn spaced" id="to-home">${found ? "See your games" : "Back"}</button>`;
  mountBoards(view, advice, recap);
  document.getElementById("to-home").onclick = showHome;
  const allLessons = document.getElementById("all-lessons");
  if (allLessons) allLessons.onclick = () => { window.scrollTo(0, 0); showStrategy(); };
}

// The small board of first.js plays another famous game on the next visit.
const DEMO_KEY = "chess-coach.demo-game";
function playDemo(el) {
  const which = (Number(readJson(DEMO_KEY, -1)) + 1) % FAMOUS.length;
  writeJson(DEMO_KEY, which);
  demoBoard(el, which);
}

// -------------------------------------------------------------- puzzle
const MOVE_NOTE = "";
const ARROW_NOTE = window.matchMedia && window.matchMedia("(hover: hover)").matches
  ? "Right-click and drag to draw arrows." : "";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const squaresOf = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);

function setNote(text) {
  const note = document.getElementById("note");
  if (note) note.textContent = text;
}

// The coach's words without their bold marks, for that line.
const bare = (text) => text.replace(/\*\*/g, "");

// A shown move stands for a moment before it is played: longer when a reason comes with it.
const reading = (lead) => wait(Math.min(4800, 1500 + 40 * (lead || "").length));

function showPuzzle(practice = false) {
  warmEngine();
  const run = state.run;
  if (run) growRun(run);
  if (!run || run.pos >= run.ids.length) return showSummary();
  const found = findMistake(run.ids[run.pos]);
  if (!found) {                               // the puzzle is gone: skip it
    run.pos += 1;
    saveRun();
    return showPuzzle();
  }
  const { game, mistake } = found;
  const drop = run.drop && !practice ? run.drop : null;
  state.finale = null;
  setNav(null, { tries: ["puzzle", mistake.id] });
  document.getElementById("app").dataset.view = "puzzle";
  state.hints = [];
  state.result = null;
  state.replay = null;
  state.puzzle = {
    game, mistake,
    fen: mistake.fen,     // the position you are to move in
    line: [],             // moves played so far, yours and the replies
    step: 0,              // how many of your moves are done
    expected: null,       // the engine's move in `fen`, from the second move on
    tries: 0,             // wrong tries at the current move
    firstTries: 0,        // wrong tries at the first move
    past: [{ fen: mistake.fen, expected: null, length: 0, step: 0 }],   // each position you were to move in, for Back
    misses: 0,            // wrong tries after the first move, all told
    heavy: false,         // a strong hint was used on the first move
    help: 0,              // hints taken on follow-up moves
    first: null,          // the graded first move
    practice,             // a retry: nothing is graded or rescheduled
  };
  const total = run.ids.length;

  // Two blocks: the board, and everything said about it. Stacked on a phone,
  // side by side on a wide screen. On a phone a hint comes before the question: right under the board.
  // The same goes for the end: what your move was worth, and the line to play through.
  const phone = !onWide(), ended = ENDED;
  view.innerHTML = `<div class="puzzle${run.drop && run.pos > 0 ? " continued" : ""}"><div class="stage">
    ${run.drop ? stagesHtml(run.drop, run.pos) : `<div class="progress">
      <div class="track"><i style="width:${(100 * run.pos) / total}%; --from:${run.pos ? (run.pos - 1) / run.pos : 0}"></i></div>
      <span class="label">Puzzle ${placeIn(run)}</span>
    </div>`}
    <div class="category-line">
      <p class="category">${practice ? "Retry · " : ""}${run.label ? esc(run.label) + " · " : ""}${mistake.lichess ? `${esc(mistake.phase)} · Lichess puzzle${mistake.rating ? ` · rated ${mistake.rating}` : ""}` : `${esc(core.categoryOf(mistake))} <span class="box-note"> · review box ${mistake.box} of 5</span>`}</p>
      ${mistake.moment ? "" : `<button class="fav" id="fav" aria-label="Favourite" aria-pressed="false"></button>`}
    </div>
    <div class="board-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    <p class="board-note" id="note">${MOVE_NOTE}${ARROW_NOTE}</p>
    ${phone ? ended : ""}
    </div><div class="side"><div class="scroll">
    ${phone ? '<div id="hints"></div>' : ended}
    <div class="card prompt" id="prompt">
      <h2>${esc(game.colour)} to move</h2>
      <p>${mistake.lichess ? `A puzzle from a real game on Lichess, move ${mistake.move_no}. Find the best move.`
        : `Against <strong>${esc(game.opponent)}</strong>, move ${mistake.move_no}, you played
        <strong>${esc(mistake.played)}</strong> and lost <strong>${Math.round(mistake.drop)} points</strong>
        of winning chances. Find a better move.${mistake.moment ? " (The engine picked this moment from the game for the run.)" : ""}`}</p>
      ${mistake.last_san ? `<p class="muted">Opponent played ${esc(mistake.last_san)}.</p>` : ""}
    </div>
    ${phone ? "" : '<div id="hints"></div>'}
    <div id="result"></div>
    <div id="coach"></div>
    </div><div class="dock"><div id="dock"></div></div></div></div>`;

  Board.mount({
    fen: mistake.fen,
    legal: core.legalMoves(mistake.fen),
    flipped: game.colour === "Black",
    last: lastSquares(),
    interactive: !drop,
    onMove: submitAnswer,
  });
  // While you think the engine looks at the move from your game, for the words afterwards.
  state.puzzle.seen = core.seeMistake(state.engine, mistake, ANSWER_NODES).catch(() => []);
  renderCoach();
  renderDock();
  if (drop) dropIntoPuzzle(state.puzzle);
  else if (!practice && !mistake.moment) replayGame(state.puzzle, run.walk);
  // The star: keep this puzzle in your favourites, to replay from the overview.
  const fav = document.getElementById("fav");
  if (!fav) return;
  const paint = () => {
    fav.innerHTML = `${mistake.fav ? "★" : "☆"}<span> Favourite</span>`;
    fav.classList.toggle("on", Boolean(mistake.fav));
    fav.setAttribute("aria-pressed", String(Boolean(mistake.fav)));
  };
  fav.onclick = () => {
    mistake.fav = !mistake.fav;
    paint();
    toast(mistake.fav ? "Added to your favourites. Find them under Train, Puzzles." : "Removed from your favourites.");
    keepGame(game);
  };
  paint();
}

function lastSquares() {
  return squaresOf(state.puzzle.mistake.last_move);
}

function renderCoach() {
  const { mistake, step } = state.puzzle;
  const card = (body) => `<div class="card coach"><div class="avatar" aria-hidden="true">${PIECES.P}</div>
      <div class="body">${body}</div></div>`;
  // The newest hint first.
  document.getElementById("hints").innerHTML = state.hints.map((hint) => card(`<p><strong>${esc(hint.title)}</strong></p>
      <ul>${hint.items.map((i) => `<li>${rich(i)}</li>`).join("")}</ul>`)).reverse().join("");
  const list = core.ROUTINE[mistake.phase] || core.ROUTINE.Middlegame;
  document.getElementById("coach").innerHTML = state.result || step ? "" : card(`<p><strong>${esc(list.title)}</strong></p>
      <ol>${list.items.map((i) => `<li>${rich(i)}</li>`).join("")}</ol>`);
}

// A hint you can see: rings around the pieces it names (green to take, red in danger), or
// around the pieces that can make the kind of move it describes.
function hintRings(hint, fen, best) {
  if (best) {
    const moves = new Chess(fen).moves({ verbose: true }), kind = (m) => m.piece + (/[+#]/.test(m.san) ? "+" : m.captured ? "x" : "");
    const like = kind(moves.find((m) => m.san === best) || {});
    return [...new Set(moves.filter((m) => kind(m) === like).map((m) => m.from))].map((square) => ({ square, color: "#e0b93a" }));
  }
  return hint.items.flatMap((text) => [...text.matchAll(/\*\*([a-h][1-8])\*\*/g)]
    .map(([, square]) => ({ square, color: text.startsWith("Your opponent's") ? MINE : WRONG })));
}

// The hint and the board belong together: a phone moves up just far enough to show the hint
// above the buttons, and never so far that the board leaves the screen.
function hintInView() {
  const card = document.getElementById("hints").firstElementChild, board = view.querySelector(".board-wrap"), dock = view.querySelector(".dock");
  const scroller = card.closest(".scroll");
  scroller.scrollTop = 0;
  if (getComputedStyle(scroller).overflowY === "auto") return;       // the text has its own column
  const hidden = card.getBoundingClientRect().bottom + 12 - (window.innerHeight - dock.offsetHeight);
  const room = getComputedStyle(board).position === "fixed" ? hidden : board.getBoundingClientRect().top - 10;     // on its side the board stands still
  const by = Math.min(Math.max(hidden, 0), room);
  if (Math.abs(by) > 2) window.scrollBy({ top: by, behavior: "smooth" });
}

function renderDock() {
  const dock = document.getElementById("dock");
  const p = state.puzzle;
  if (state.result) {
    growRun(state.run);
    const last = state.run.pos + 1 >= state.run.ids.length && !state.run.grows;
    const drop = state.run.drop;
    const upcoming = drop && drop.phases[state.run.pos + 1];
    const walk = state.run.walk;
    const label = drop ? (upcoming ? `▶ On to ${drop.focus ? "" : "the "}${upcoming.toLowerCase()}` : "See how you did")
      : walk ? (last ? "▶ Play out the game" : "▶ Play on")
      : last ? "Finish session" : "Next puzzle";
    // In a drop-in run the next stage starts by itself: a few seconds after a
    // solve, or once the solution has played through after a miss.
    const counting = (drop || walk) && !state.puzzle.practice && !state.puzzle.stayed;
    dock.innerHTML = `<div class="pair">
        <button class="btn quiet" id="retry">${counting ? "Stay on this puzzle" : "Retry this puzzle"}</button>
        <button class="btn" id="next">${label}</button>
      </div>`;
    const go = () => {
      clearInterval(state.dropTimer);
      state.run.pos += 1;
      saveRun();
      window.scrollTo(0, 0);
      if (drop) enterStage();
      else if (walk && state.run.pos >= state.run.ids.length) walkEnding();
      else showPuzzle();
    };
    document.getElementById("retry").onclick = () => {
      clearInterval(state.dropTimer);
      if (counting) { state.puzzle.stayed = true; renderDock(); return; }
      window.scrollTo(0, 0);
      showPuzzle(true);
    };
    document.getElementById("next").onclick = go;
    if (counting) {
      clearInterval(state.dropTimer);
      const p = state.puzzle, r = state.replay;
      // Straight on after a solve; after a miss, once the solution has played through.
      const wait = state.result.correct ? 2 : Math.ceil(((r ? r.moves.length : 1) * (calm() ? 2600 : 1900) + 1500) / 1000);
      let left = wait;
      const button = document.getElementById("next");
      const paint = () => { button.textContent = `${label} in ${left}…`; };
      paint();
      state.dropTimer = setInterval(() => {
        if (state.puzzle !== p || p.stayed || !document.body.contains(button)) return clearInterval(state.dropTimer);
        left -= 1;
        if (left <= 0) return go();
        paint();
      }, 1000);
    }
    return;
  }
  const used = state.hints.length;
  // After both hints, or a wrong try at a follow-up move, you can ask for the move itself.
  const reveal = used >= 2 || (p.step > 0 && p.tries > 0);
  const back = canGoBack();
  const buttons = [back && `<button class="btn quiet" id="back">‹ Back one move</button>`,
    used < 2 && `<button class="btn quiet" id="hint">${used ? "Give me a stronger hint" : "Give me a hint"}</button>`,
    reveal && `<button class="btn quiet" id="reveal">Show the move</button>`].filter(Boolean);
  dock.innerHTML = `<div class="${["", "pair", "trio"][buttons.length - 1]}">${buttons.join("")}</div>`;
  if (back) document.getElementById("back").onclick = goBack;
  const hint = document.getElementById("hint");
  if (hint) hint.onclick = () => {
    if (!yourTurn(p)) return;                  // the reply is on its way
    const best = p.step === 0 ? p.mistake.best : p.expected.san;
    if (p.step > 0) p.help += 1;
    else if (used === 1) p.heavy = true;
    state.hints.push(used === 0
      ? { title: "What I see in this position", items: core.observations(p.fen) }
      : { title: "A stronger hint", items: [core.nudge(p.fen, best)] });
    Board.mark(hintRings(state.hints[used], p.fen, used ? best : null), p.fen);
    renderCoach();
    renderDock();
    hintInView();
  };
  const revealButton = document.getElementById("reveal");
  if (revealButton) revealButton.onclick = () => (p.step ? playExpected() : showAnswer());
}

// Back one move: return to the position before your last move, with your
// opponent's reply taken back too, so you can try something else.
const yourTurn = (p) => p.past[p.past.length - 1].length === p.line.length;
function canGoBack() {
  const p = state.puzzle;
  return Boolean(p && !state.result && p.past.length > 1 && yourTurn(p));
}
function goBack() {
  if (!canGoBack()) return;
  const p = state.puzzle;
  latest(p);
  p.past.pop();
  const to = p.past[p.past.length - 1];
  p.line = p.line.slice(0, to.length);
  p.step = to.step;
  p.fen = to.fen;
  p.expected = to.expected;
  p.tries = 0;
  if (to.step === 0) p.first = null;
  state.hints = [];
  Board.show({ fen: to.fen, legal: core.legalMoves(to.fen), interactive: true,
    last: to.length ? squaresOf(p.line[to.length - 1]) : lastSquares() });
  setNote("You went back one move. Try a different move, or play the same one again.");
  const prompt = document.getElementById("prompt");
  if (prompt) prompt.innerHTML = `<h2>Move ${to.step + 1}: your move again</h2>
    <p>You took your last move back. The position is as it was before you played it.</p>`;
  renderCoach();
  renderDock();
}
document.addEventListener("keydown", (e) => {
  if (arrowKey(e) === -1 && canGoBack()) { goBack(); e.preventDefault(); }
});

function submitAnswer(uci) {
  return state.puzzle.step === 0 ? firstMove(uci) : laterMove(uci);
}

async function engineFailed(err) {
  toast(state.engineState === "failed"
    ? "The chess engine could not start, so the move cannot be checked."
    : (err && err.message) || "The move could not be checked.", true);
}

/**
 * What you asked for last counts. A move is checked for a moment, and "Show the move" and "Back" work meanwhile: the
 * answer to the move is then dropped. Call it when something is asked for; the function you get says whether it still counts.
 */
function latest(puzzle) {
  const n = puzzle.asked = (puzzle.asked || 0) + 1;
  return () => puzzle.asked === n;
}

// Both hints used and still no idea: the answer. It counts as missed and plays through.
async function showAnswer() {
  const p = state.puzzle, counts = latest(p), m = new Chess(p.fen).move(p.mistake.best);
  document.getElementById("reveal").disabled = true;
  // The answer is known, so this works without an engine too.
  const result = await core.checkAnswer(state.engine, p.mistake, m.from + m.to + (m.promotion || ""), ANSWER_NODES);
  if (state.puzzle !== p || state.result || !counts()) return;
  p.first = { ...result, correct: false, asked: true, level: "warning", message: `**${m.san} is the move.**` };
  finish();
}

// Your move that was wrong, and the answer to it.
const tryArrows = (uci, reply) => [{ uci, color: WRONG, label: "1" }, reply && { uci: reply, color: THEIRS, dashed: true, label: "2" }].filter(Boolean);

/**
 * After a wrong try the position is yours again, with your move (red) and the answer to it (gold) on the board until you
 * touch it, and with the reason in a sentence: right under the board on a phone, in the card beside it on a wide screen.
 * `why` comes from core.whyNot(), `left` counts the tries that are left; `lead` goes before the reason, `also` after the tries.
 */
function wrongTry({ fen, uci, last, why, left, lead = "", also = "" }) {
  Board.react("bad");
  Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last, brief: tryArrows(uci, why.reply) });
  const tries = `${left} ${left === 1 ? "try" : "tries"} left`, note = document.getElementById("note"), prompt = document.getElementById("prompt");
  const words = rich(`${lead}${why.text}`);
  note.innerHTML = `<span class="why-not">${words}</span> <span>${tries}.</span>`;
  let box = prompt && prompt.querySelector(".verdict.why-not");
  if (!prompt) return;
  if (!box) {
    box = document.createElement("div");
    prompt.appendChild(box);
  }
  box.className = "verdict error slim why-not";
  box.innerHTML = `<strong>Not ${esc(core.sanOf(fen, uci))}.</strong> ${words} ${tries}${also}.`;
}

/**
 * A good move that is not the best one (core.bestTry: `close`). Only the best move takes a puzzle on (Sebastian, 2026-12-24:
 * "Only proceed with the puzzles when you make the best move"), so the position is yours again, but no try is gone. Your
 * move stays on the board in green until you touch it. `slowMate`: it mates too, only not as quickly.
 */
function closeTry({ fen, uci, last, slowMate }) {
  const san = core.sanOf(fen, uci), note = document.getElementById("note"), prompt = document.getElementById("prompt");
  Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last, brief: [{ uci, color: core.BADGES.Good.color, label: "1" }] });
  const [said, ask] = slowMate ? ["mates too, but not the fastest way", "Find the quickest mate."] : ["is good, but not the best move", "Find a better one."];
  note.innerHTML = `<span class="why-not"><strong>${esc(san)}</strong> ${said}. ${ask}</span>`;
  if (!prompt) return;
  let box = prompt.querySelector(".verdict.why-not");
  if (!box) {
    box = document.createElement("div");
    prompt.appendChild(box);
  }
  box.className = "verdict info slim why-not";
  box.innerHTML = `<strong>${esc(san)} ${said}.</strong> ${ask}`;
}

// The first move is the graded one. You get three tries at it.
const FIRST_TRIES = 3;
async function firstMove(uci) {
  const p = state.puzzle, counts = latest(p);
  setNote(state.engineState === "ready" ? "Checking your move…" : "Starting the engine…");
  let result;
  try {
    await state.engine.start();
    result = await core.checkAnswer(state.engine, p.mistake, uci, ANSWER_NODES);
  } catch (err) {
    if (state.puzzle !== p || !counts()) return;
    engineFailed(err);
    setNote(MOVE_NOTE);
    Board.show({ interactive: true, last: lastSquares() });
    return;
  }
  if (state.puzzle !== p || !counts()) return;             // the player left this puzzle
  if (result.close) return closeTry({ fen: p.fen, uci, last: lastSquares(), slowMate: result.slowMate });
  // A wrong first move is not the end: you get FIRST_TRIES goes at it. Each miss
  // counts as help, so more than one still brings the puzzle back later.
  if (!result.correct && p.firstTries + 1 < FIRST_TRIES) {
    p.firstTries += 1;
    p.misses += 1;
    return wrongTry({ fen: p.fen, uci, last: lastSquares(), why: result.why, left: FIRST_TRIES - p.firstTries,
      lead: result.answer === p.mistake.played ? "The move from your game. " : "", also: state.hints.length < 2 ? ", or ask for a hint" : "" });
  }
  p.first = result;
  if (!result.correct) return finish();
  Board.react("good");
  p.line.push(result.answer_uci);
  p.step = 1;
  document.getElementById("prompt").innerHTML = `
    <div class="verdict ${esc(result.level)} slim">${rich(result.message)}</div>`;
  advance();
}

// After one of your moves: the opponent replies and you are to move again,
// unless the line has run its course.
async function advance() {
  const p = state.puzzle, { mistake } = p;
  const mine = p.step;
  let next = null;
  if (mine < LINE_MOVES) {
    setNote("Your opponent is thinking…");
    try {
      next = await core.followUp(state.engine, core.fenAfter(mistake.fen, p.line),
                                 ANSWER_NODES, core.storedHint(mistake, p.line));
    } catch (err) { next = null; }
    if (state.puzzle !== p) return;
  }
  if (next && next.over && next.reply) p.line.push(next.reply);
  if (!core.lineContinues(mine, next, LINE_MOVES)) return finish();

  // Show the reply being played, then hand the move back.
  await wait(350);
  if (state.puzzle !== p) return;
  p.line.push(next.reply);
  p.fen = next.fen;
  p.expected = { uci: next.best, san: next.bestSan };
  p.tries = 0;
  p.past.push({ fen: p.fen, expected: p.expected, length: p.line.length, step: p.step });
  state.hints = [];
  Board.show({ fen: next.fen, legal: core.legalMoves(next.fen), interactive: true, last: squaresOf(next.reply) });
  setNote(`Your opponent replied ${next.replySan}. Find your next move.`);
  const prompt = document.getElementById("prompt");
  const slim = prompt.querySelector(".verdict:not(.why-not)");
  prompt.innerHTML = `${slim ? slim.outerHTML : ""}
    <h2>Move ${mine + 1}: keep going</h2>
    <p>Your opponent replied <strong>${esc(next.replySan)}</strong>, shown in yellow. How do you follow up?</p>`;
  renderCoach();
  renderDock();
}

// Your second or third move: only the best move keeps the line going, so the solution is made of best moves alone.
async function laterMove(uci) {
  const p = state.puzzle, counts = latest(p);
  const san = core.sanOf(p.fen, uci), last = squaresOf(p.line[p.line.length - 1]);
  setNote("Checking your move…");
  let scored = { best: true };
  try {
    if (uci !== p.expected.uci) scored = await core.bestTry(state.engine, p.fen, san, p.expected.san, ANSWER_NODES);
  } catch (err) {
    if (state.puzzle !== p || !counts()) return;
    engineFailed(err);
    setNote(MOVE_NOTE);
    Board.show({ interactive: true, last });
    return;
  }
  if (state.puzzle !== p || !counts()) return;
  if (scored.best) {
    p.line.push(uci);
    p.step += 1;
    return advance();
  }
  if (scored.close) return closeTry({ fen: p.fen, uci, last, slowMate: scored.slowMate });
  p.misses += 1;
  p.tries += 1;
  if (p.tries >= 3) { Board.react("bad"); return playExpected(bare(scored.why.text)); }
  wrongTry({ fen: p.fen, uci, last, why: scored.why, left: 3 - p.tries });
  renderDock();
}

// Play the engine's move for you and carry on with the line.
async function playExpected(lead = "") {
  const p = state.puzzle;
  if (!yourTurn(p)) return;                    // your move is on the board, and the reply is on its way
  latest(p);
  if (p.tries === 0) p.misses += 1;
  p.tries = 3;
  const move = p.expected;
  p.line.push(move.uci);
  p.step += 1;
  Board.show({ fen: core.fenAfter(p.mistake.fen, p.line), legal: [], interactive: false, last: squaresOf(move.uci) });
  setNote(`${lead ? lead + " " : ""}The move was ${move.san}.`);
  document.getElementById("dock").innerHTML = "";
  await reading(lead);
  if (state.puzzle === p) advance();
}

// The puzzle is over: grade it, save it, and explain what the line was for.
async function finish() {
  const p = state.puzzle, { game, mistake } = p;
  const result = p.first;
  state.result = result;
  state.hints = [];
  track(result.correct ? "puzzle-solved" : "puzzle-missed");
  // Reschedule the puzzle and count the attempt. A retry counts for nothing.
  // Solved means retired: the puzzle does not come back. One bit of help on the
  // follow-up moves (a hint or a wrong try) is allowed; more help, a strong
  // hint on the first move, or a wrong first move bring it back in a few days.
  const helped = p.help + p.misses;
  const clean = !p.heavy && helped <= 1;
  const counts = !p.practice && !state.run.again;
  mistake.seen = Date.now();
  if (state.run.drop && !p.practice) state.run.drop.outcome[state.run.pos] = result.correct && clean;
  if (!p.practice) {
    state.run.results.push({ category: core.categoryOf(mistake), correct: result.correct, id: mistake.id });
    saveRun();
  }
  if (counts) {
    Object.assign(mistake, result.correct && clean
      ? { box: 5, due: mistake.due }
      : core.reschedule(mistake.box, result.correct, false));
    state.stats.attempts += 1;
    state.stats.correct += result.correct ? 1 : 0;
    logAttempt("puzzle", mistake.id, result.correct && clean);
  }
  (game.lichess ? Promise.resolve(true) : keepGame(game))
    .then((ok) => ok && (game.lichess || !counts || persist(() => state.store.saveStats(state.stats))))
    .then((ok) => { if (!ok && state.store.kind !== "memory") toast("This attempt could not be saved.", true); });

  // A wrong first move: show the engine's whole line instead of yours.
  let line = p.line;
  if (!result.correct && !result.asked) Board.react("bad");
  if (!result.correct) {
    setNote("Working out the line…");
    try { line = await core.solutionLine(state.engine, mistake, ANSWER_NODES, LINE_MOVES); } catch (err) { line = []; }
    if (!line.length) line = [result.best_uci];
  }
  const talk = core.explain(mistake, await p.seen);
  if (state.puzzle !== p) return;

  const arrows = [{ uci: result.best_uci, color: "#2e9e5b" }];
  if (result.answer_uci.slice(0, 4) !== result.best_uci.slice(0, 4)) {
    arrows.push({ uci: result.answer_uci, color: result.correct ? "#d9a441" : "#c94f4f" });
  }
  const tried = result.correct || result.asked ? null : result;       // your wrong move, shown beside the better one
  const lineOf = (ucis, more) => playable(mistake.fen, ucis, lastSquares(), more);
  // Every move of the solution is a best move: yours only went on when it was, the rest are the engine's.
  state.replay = lineOf(line, { name: "Solution", arrows, sure: line.length,
    answer: tried ? core.sanOf(mistake.fen, tried.answer_uci) : null, tryLoss: tried ? tried.loss : null, tryUci: tried ? tried.answer_uci : null });
  const { moves } = state.replay;
  if (result.correct) state.replay.index = Math.min(1, moves.length);
  // The other line to play: the move from your game, with what it allowed.
  if (talk.slip.line.length > 1) {
    const game = lineOf(talk.slip.line, { name: `Your game: ${mistake.played}`, arrows: [], allowed: talk.slip.allows });
    state.replay.lines = game.lines = [state.replay, game];
  }
  scoreReplay(state.replay);

  const idea = core.ideaOf(mistake, line);
  // Your own puzzles come back until they are solved cleanly; one from Lichess is only in this run.
  const held = game.lichess ? "" : !counts ? "This was a retry, so it does not change your review schedule."
    : !result.correct ? "This puzzle comes back in a few days. Press Retry to try it again now."
    : !clean ? `${p.heavy ? "You used the strong hint" : `You needed help ${helped} times (wrong tries and hints)`}, so this puzzle comes back in a few days.`
    : `Solved${helped ? " with one bit of help, which is fine" : ""}: this puzzle will not come back.`;
  document.getElementById("prompt").remove();
  setNote("");
  document.getElementById("verdict").innerHTML = `<div class="verdict ${esc(result.level)} slim">${rich(result.message)}</div>`;
  document.getElementById("result").innerHTML = `
    <div class="card idea">
      <p class="eyebrow">The idea</p>
      <h2>${esc(idea.title)}</h2>
      <p>${rich(idea.text)}</p>
    </div>
    <div class="card coach"><div class="avatar" aria-hidden="true">${PIECES.P}</div><div class="body">
      ${talk.game ? `<p>${rich(talk.game)}</p>` : ""}
      <p>${rich(talk.best)}</p>
      <p class="habit">${rich(talk.habit)}</p>
      ${held ? `<p class="muted">${esc(held)}</p>` : ""}
    </div></div>
    <details class="card theory">
      <summary>The theory: ${esc(talk.theory_title)}</summary>
      <p>${rich(talk.theory)}</p>
      ${talk.phase_note ? `<p class="muted">${rich(talk.phase_note)}</p>` : ""}
    </details>`;
  renderCoach();
  renderDock();
  renderReplay();
  // Missed: play the solution through on the board, one move at a time.
  if (!result.correct && moves.length) autoplay(1600);
}

/**
 * A line to play and to step through under the board (renderReplay). It starts at `fen` with a move of yours; `last` are the
 * squares of the move before it. `more.sure`: so many moves from the start are known to be best moves (a solution), so their
 * badges say so whatever a quicker look at the positions makes of them.
 */
function playable(fen, ucis, last, more) {
  const moves = core.lineMoves(fen, ucis);
  return { moves, me: fen.split(" ")[1], index: 0, timer: null, arrows: [],
    fens: [fen, ...moves.map((m, i) => core.fenAfter(fen, ucis.slice(0, i + 1)))],
    lasts: [last, ...moves.map((m) => squaresOf(m.uci))],
    chances: [],          // your winning chances in each position of the line, as they come in
    bests: [],            // the engine's move in each position
    ...more };
}
// Where the line and the verdict stand: right under the board on a phone, beside it on a wide screen.
const ENDED = '<div id="verdict"></div><div id="replay"></div>';
const onWide = () => matchMedia("(min-width: 960px)").matches;
// A tablet that is turned, or a window pulled wider, with a puzzle on it: they change places too.
matchMedia("(min-width: 960px)").addEventListener("change", ({ matches }) => {
  if (document.getElementById("app").dataset.layout === "coach") { showCoachSetup(); return; }
  const verdict = document.getElementById("verdict"), page = verdict && verdict.closest(".puzzle");
  if (!page) return;
  const prompt = document.getElementById("prompt"), hints = document.getElementById("hints"), both = [verdict, document.getElementById("replay")];
  if (matches) page.querySelector(".side .scroll").prepend(...both);
  else page.querySelector(".stage").append(...both);
  if (prompt && hints) prompt[matches ? "after" : "before"](hints);
});

// A line of a puzzle that is over stands on its last position.
function lineStands(r) {
  r.index = r.moves.length;
  state.replay = r;
  scoreReplay(r);
  renderReplay();
  return r;
}

// Step through the finished line under the board. Every move gets its own
// arrow and a sentence: green for your moves, gold for your opponent's, with
// the next move shown dashed so you can see it coming.
const MINE = "#2e9e5b", THEIRS = "#d9a441", WRONG = "#c94f4f";

function replayArrows(r, at) {
  const colour = (ply) => (ply === 1 && r.allowed ? WRONG : ply % 2 === 1 ? MINE : THEIRS);    // ply 1 is always yours
  const of = (m, extra = {}) => ({ uci: m.uci, color: colour(m.ply), label: String(m.ply), ...extra });
  if (at === 0) {
    const list = r.moves.length ? [of(r.moves[0])] : r.arrows.slice(0, 1);
    if (r.arrows.length > 1) list.push({ ...r.arrows[1], label: "" });
    if (r.moves[1]) list.push(of(r.moves[1], { dashed: true, opacity: 0.6 }));
    return list;
  }
  // The move just played, and the next move dashed.
  const list = [of(r.moves[at - 1])];
  if (r.moves[at]) list.push(of(r.moves[at], { dashed: true, opacity: 0.65 }));
  if (r.allowed) return list;
  // Why it is good, on the board: a ring on each piece it attacks or protects,
  // and the capture it threatens as a dashed red arrow.
  const why = replayWhy(r, at);
  for (const ring of why.rings) list.push(ring);
  if (why.threat) list.push({ uci: why.threat.uci, color: WRONG, dashed: true, opacity: 0.8, label: "!" });
  return list;
}

const GUARD = "#63c7a2", LANE = "#7fb6ea";

// One step of the solution explained as things to look at: each entry has a
// colour key, a sentence, and is drawn on the board in that colour.
function replayWhy(r, at) {
  const out = { rows: [], rings: [], lane: [], threat: null };
  const m = at > 0 && r.moves[at - 1];
  if (!m) return out;
  const before = r.fens[at - 1], after = r.fens[at];
  const mine = m.ply % 2 === 1;
  const idea = ideas(before, m.uci, r.me);
  const next = r.moves[at];
  for (const item of idea.items) {
    if (item.kind === "guard") {
      out.rings.push({ square: item.to, color: GUARD });
      out.rows.push({ key: "ring", color: GUARD, text: `${item.words} (green ring).` });
    } else if (item.kind === "line") {
      out.lane.push(...item.path);
      out.rows.push({ key: "lane", color: LANE, text: `${item.words} (blue squares).` });
    } else {
      out.rings.push({ square: item.to, color: WRONG });
      if (item.also) out.rings.push({ square: item.also, color: WRONG });
      out.rows.push({ key: "ring", color: WRONG, text: `${item.words} (red ring).` });
      // What it threatens to do next, if nothing is done about it.
      const target = item.kind === "pin" ? item.also : item.to;
      // Prefer the move the solution really plays next onto that square.
      const follow = r.moves[at + 1];
      const uci = follow && follow.uci.slice(2, 4) === target ? follow.uci.slice(0, 4) : item.from + target;
      // A threat is what the solution does next, or a capture that comes out ahead.
      if (!out.threat && item.kind !== "check" && mine) {
        const san = threat(new Position(after), uci.slice(0, 2), target, Boolean(follow) && follow.uci.slice(0, 4) === uci);
        if (san) {
          out.threat = { uci, san };
          out.rows.push({ key: "arrow", color: WRONG, text: `The threat: ${san} next (dashed red arrow, marked !).` });
        }
      }
    }
  }
  if (next) {
    out.rows.push({ key: "arrow", color: next.ply % 2 === 1 ? MINE : THEIRS,
      text: `${next.ply % 2 === 1 ? "Your next move" : "Their likely reply"}: ${next.label.replace(/^\d+\.+\s*/, "")} (dashed ${next.ply % 2 === 1 ? "green" : "gold"} arrow, ${next.ply}).` });
  }
  return out;
}

function whyList(r, at) {
  const why = replayWhy(r, at);
  if (!why.rows.length || r.allowed) return "";
  const m = r.moves[at - 1];
  return `<div class="why"><p class="why-title">${m.ply % 2 === 1 ? "Why" : "What"} ${esc(m.label.replace(/^\d+\.+\s*/, ""))} ${m.ply % 2 === 1 ? "is good, and what comes next" : "does, and what comes next"}</p>
    <ul>${why.rows.map((row) => `<li><i class="key ${row.key}" style="--c:${row.color}"></i><span>${esc(row.text)}</span></li>`).join("")}</ul></div>`;
}

function replayIdea(r, at) {
  const m = at > 0 && r.moves[at - 1];
  return m ? ideas(r.fens[at - 1], m.uci, r.me) : { lines: [], rings: [], words: "" };
}

function replayCaption(r, at) {
  const me = r.me;
  const say = (m) => {
    const words = describe(r.fens[m.ply - 1], m.uci, me);
    return `<strong>${esc(m.label)}</strong>: ${esc(words)}`;
  };
  // The move from your game: one sentence that stays while its line runs.
  if (r.allowed) return `You played <strong>${esc(r.moves[0].label)}</strong> in the game. ${rich(r.allowed)}`;
  if (at === 0) {
    const first = r.moves[0];
    return `${first ? `${r.played ? "You played" : "The right move is"} ${say(first)} (green, 1).` : ""}
      ${r.answer ? ` You tried <strong>${esc(r.answer)}</strong> (red).` : ""}`;
  }
  const m = r.moves[at - 1];
  // After the solution the line shows how the game goes on (r.then: where that starts).
  const count = r.then || r.moves.length, next = r.moves[at];
  const lead = m.ply > count ? "And on it goes: " : count > 1 ? `${m.ply % 2 === 1 ? "Your move" : "Their reply"} ${m.ply} of ${count}: ` : "";
  return `${lead}${say(m)}.${next ? ` <span class="muted">Next (dashed): ${esc(next.label)}.</span>` : ""}`;
}

// Score each position of the finished line, so the bar under the board shows
// what every move did to your winning chances, and each move gets a badge.
const REPLAY_NODES = 40000;
async function scoreReplay(r) {
  if (r.scoring) return;                               // it goes on to the end, also when the line has grown
  r.scoring = true;
  for (let i = 0; i < r.fens.length; i++) {
    if (state.replay !== r) break;
    if (r.chances[i] !== undefined) continue;          // back from the other line
    try {
      const found = await core.chancesFor(state.engine, r.fens[i], r.me, REPLAY_NODES);
      r.chances[i] = found.chances;
      r.bests[i] = found.best;
    } catch (err) {
      r.unscored = true;       // no engine: the page does without the bar
      if (state.replay === r && document.getElementById("replay")) renderReplay();
      break;
    }
    if (state.replay === r && document.getElementById("replay") && (i === r.index || i === r.index - 1)) renderReplay();
  }
  r.scoring = false;
}

/** The badge for the move that led to position `at`, once both positions are scored. */
function badgeAt(r, at) {
  if (at < 1 || r.chances[at] === undefined || r.chances[at - 1] === undefined) return null;
  const m = r.moves[at - 1];
  const mine = m.ply % 2 === 1;
  const diff = r.chances[at] - r.chances[at - 1];
  const loss = Math.max(0, mine ? -diff : diff);
  let forced = false;
  try { forced = new Chess(r.fens[at - 1]).moves().length === 1; } catch (err) { /* ignore */ }
  const name = core.moveBadge(loss, r.bests[at - 1] === m.uci || at <= (r.sure || 0), forced);
  return { name, ...core.BADGES[name], square: m.uci.slice(2, 4) };
}

function scoreBar(r, at) {
  const now = r.chances[at];
  if (now === undefined) return r.unscored ? "" : `<div class="scorebar pending"><span class="what">Scoring the moves…</span></div>`;
  // A best (or the only) move costs nothing: what the bar moves by then is only how far the engine looked.
  const badge = badgeAt(r, at), free = badge && (badge.name === "Best" || badge.name === "Forced");
  const before = at > 0 && !free ? r.chances[at - 1] : undefined;
  const delta = before === undefined ? null : Math.round(now - before);
  const what = `Your winning chances: <strong>${Math.round(now)}%</strong>
    ${delta ? `<b class="${delta > 0 ? "up" : "down"}">${delta > 0 ? "▲ +" : "▼ "}${delta}</b>` : ""}`;
  return `<div class="scorebar" style="--now:${now.toFixed(1)}%">
      <div class="fill"></div>
      ${before !== undefined ? `<i class="was" style="left:${before.toFixed(1)}%"></i>` : ""}
      <span class="what">${what}</span><span class="what over" aria-hidden="true">${what}</span>
    </div>`;
}

/** What kind of move the one shown is, or at the start what your own try was worth. */
function badgeLine(r, at) {
  const line = (b, text) => `<p class="badge-line"><span class="pill" style="background:${b.color}">${esc(b.icon)}</span> ${text}</p>`;
  const badge = badgeAt(r, at), a = (name) => `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name.toLowerCase()}`;
  if (badge) {
    return line(badge, `<strong>${esc(r.moves[at - 1].label)}</strong> is ${badge.name === "Best" ? "the best move" : /^(Inaccuracy|Mistake|Blunder)$/.test(badge.name) ? a(badge.name)
      : `${a(badge.name)} move`}${badge.name === "Forced" ? ": the only legal one" : ""}.`);
  }
  if (at !== 0 || !r.tryUci) return "";
  const name = core.moveBadge(r.tryLoss, false);
  return line(core.BADGES[name], `Your try <strong>${esc(r.answer)}</strong> was ${a(name)}: it gave up ${Math.round(r.tryLoss)} points.`);
}

function stopAutoplay() {
  const r = state.replay;
  if (r && r.timer) { clearTimeout(r.timer); r.timer = null; }
}

function autoplay(delay = 1500) {
  const r = state.replay;
  if (!r) return;
  stopAutoplay();
  if (r.index >= r.moves.length) r.index = 0;
  renderReplay();
  const tick = () => {
    if (state.replay !== r || !document.getElementById("replay")) return;
    if (r.index >= r.moves.length) { r.timer = null; renderReplay(); return; }
    r.index += 1;
    renderReplay();
    r.timer = setTimeout(tick, calm() ? 2600 : 1900);
  };
  r.timer = setTimeout(tick, delay);
}

function renderReplay() {
  const r = state.replay;
  const at = r.index;
  const check = (() => {
    try { const b = new Chess(r.fens[at]); return b.inCheck() ? kingOf(b, b.turn()) : null; } catch (err) { return null; }
  })();
  const covered = view.querySelector(".finale-banner"), arrows = covered ? [] : replayArrows(r, at);
  if (check) arrows.push({ square: check, color: WRONG });
  const badge = !covered && badgeAt(r, at);
  if (badge) arrows.push({ badge: badge.square, icon: badge.icon, color: badge.color });
  if (at === 0 && r.tryUci) {
    const b = core.BADGES[core.moveBadge(r.tryLoss, false)];
    arrows.push({ badge: r.tryUci.slice(2, 4), icon: b.icon, color: b.color });
  }
  Board.show({ fen: r.fens[at], legal: [], interactive: false, last: r.lasts[at], arrows, lane: r.allowed ? null : replayWhy(r, at).lane });
  // What stays the same from move to move comes first, so that the buttons keep their place while a line runs.
  const playing = Boolean(r.timer), sign = (l) => (l === r && playing ? "❚❚" : "▶");
  document.getElementById("replay").innerHTML = `
    ${scoreBar(r, at)}
    <div class="replay">
      <button class="step" data-go="${at - 1}" ${at === 0 ? "disabled" : ""} aria-label="Previous move">‹</button>
      <div class="moves">
        <button class="chip ${at === 0 ? "current" : ""}" data-go="0">Start</button>
        ${r.moves.map((m) => `<button class="chip ${m.ply === 1 && r.allowed ? "wrong" : m.ply % 2 ? "mine" : "theirs"}${r.then && m.ply > r.then ? " then" : ""} ${at === m.ply ? "current" : ""}" data-go="${m.ply}">${esc(m.label)}</button>`).join("")}
      </div>
      <button class="step" data-go="${at + 1}" ${at === r.moves.length ? "disabled" : ""} aria-label="Next move">›</button>
    </div>
    ${r.lines ? `<div class="pair">${r.lines.map((l, i) => `<button class="btn quiet play${l.allowed ? " wrong" : ""}" data-line="${i}" aria-pressed="${l === r}">${sign(l)} ${esc(l.name)}</button>`).join("")}</div>`
      : r.moves.length > 1 ? `<button class="btn quiet play" id="play">${playing ? "❚❚ Pause" : `▶ ${r.play || "Play the solution"}`}</button>` : ""}
    ${badgeLine(r, at)}
    <p class="replay-caption">${replayCaption(r, at)}</p>
    ${whyList(r, at)}
    <p class="legend">
      ${r.allowed ? `<span><i style="background:${WRONG}"></i>Your move in the game</span>` : `<span><i style="background:${MINE}"></i>Your moves</span>`}
      <span><i style="background:${THEIRS}"></i>Their replies</span>
      ${r.answer && at === 0 ? `<span><i style="background:${WRONG}"></i>Your try</span>` : ""}
    </p>`;
  for (const button of document.querySelectorAll("#replay [data-go]")) {
    button.onclick = () => { stopAutoplay(); r.index = Number(button.dataset.go); renderReplay(); };
  }
  slideTo(document.querySelector("#replay .moves"), document.querySelector("#replay .chip.current"));
  document.getElementById("replay").onclick = lookingBack;
  const play = document.getElementById("play");
  if (play) play.onclick = () => (r.timer ? (stopAutoplay(), renderReplay()) : autoplay(300));
  for (const button of document.querySelectorAll("#replay [data-line]")) button.onclick = () => {
    const other = r.lines[Number(button.dataset.line)], running = Boolean(r.timer);
    stopAutoplay();
    if (other === r && running) return renderReplay();
    if (other !== r) {
      other.index = 0;
      state.replay = other;
      scoreReplay(other);
    }
    autoplay(300);
  };
}

// Whoever looks at the moves stays: in a run the next puzzle then waits for you, and the banner leaves the board.
function lookingBack() {
  const p = state.puzzle, run = state.run, banner = view.querySelector(".finale-banner");
  if (state.replay) state.replay.touched = true;
  if (banner) { banner.remove(); renderReplay(); }     // now with its arrows
  if (!p || p.stayed || !run || !(run.drop || run.walk)) return;
  p.stayed = true;
  renderDock();
}

document.addEventListener("keydown", (e) => {
  const r = state.replay, box = document.getElementById("replay");
  if (!r || !box || !box.childElementCount) return;
  const to = r.index + arrowKey(e);
  if (to === r.index || to < 0 || to > r.moves.length) return;
  stopAutoplay();
  lookingBack();
  r.index = to;
  renderReplay();
  e.preventDefault();
});

// ------------------------------------------------------------- summary
// What went wrong in a run, to see at once: a small board for each with the right move on it.
// A puzzle is { fen, uci, last }.
const missedBoards = (list) => boardRow(list.map(({ fen, uci, last }) => ({ fen, side: fen.split(" ")[1], last: squaresOf(last), marks: [{ uci, color: MINE }], word: esc(core.sanOf(fen, uci)) })));
// The button that plays them once more, and what it does.
const againButton = (list) => (list.length ? `<button class="btn quiet" id="missed-again">Try ${list.length === 1 ? "it" : "these"} again</button>` : "");
const onceMore = (go) => { const b = document.getElementById("missed-again"); if (b) b.onclick = () => { window.scrollTo(0, 0); go(); }; };
// The puzzles of these mistakes in your games (or, in a drop-in run, from Lichess).
const mistakesAt = (ids) => ids.map(findMistake).filter(Boolean).map(({ mistake: m }) => ({ id: m.id, fen: m.fen, uci: sanToUci(m.fen, m.best), last: m.last_move })).filter((m) => m.uci);

function showSummary() {
  setNav(null, { tries: [] });
  const page = cameFrom(), again = Boolean(state.run && state.run.again);
  const results = (state.run && state.run.results) || [];
  const missed = mistakesAt(results.filter((r) => !r.correct && r.id).map((r) => r.id));
  const passed = results.filter((r) => r.correct).length;
  const groups = {};
  for (const r of results) {
    groups[r.category] = groups[r.category] || { total: 0, passed: 0 };
    groups[r.category].total += 1;
    groups[r.category].passed += r.correct ? 1 : 0;
  }
  const rows = Object.entries(groups).map(([name, g]) => `
    <div class="result-row"><span>${esc(name)}</span><span>${g.passed} of ${g.total}</span></div>`).join("");
  state.run = null;
  saveRun();
  track("session-finished");
  view.innerHTML = `
    <div class="card session-end"><h2>${again ? "Second try" : "Session complete"}: ${passed} of ${results.length} passed</h2>
      ${rows}
      ${missedBoards(missed)}
    </div>
    <div class="dock"><div><div class="pair${missed.length ? "" : " one"}">${againButton(missed)}<button class="btn" id="again">${page.label}</button></div></div></div>`;
  document.getElementById("again").onclick = () => goBackTo(page);
  // A second try counts for nothing: each of them comes back by itself.
  onceMore(() => { state.run = { ids: missed.map((m) => m.id), pos: 0, results: [], again: true }; saveRun(); showPuzzle(); });
}


// ------------------------------------------------------ replay a game
// Your games, newest first. Pick one and it plays from the first move to the
// last; at every big mistake you made it stops, and the mistake is a puzzle.
const RESULT_MARK = { Win: "W", Loss: "L", Draw: "½" };
const byNewest = (a, b) => String(b.when || b.date).localeCompare(String(a.when || a.date));

/**
 * Your best move in a game, found from the game alone: the mate you gave, or
 * the move that won the most material (counted after the reply). Never one of
 * the moves the analysis called a mistake.
 */
function goodMoveIn(game) {
  let plies;
  try { plies = gameMoves(game); } catch (err) { return null; }
  if (!plies || !plies.length) return null;
  const me = game.colour === "White" ? "w" : "b";
  const bad = new Set(game.mistakes.map((m) => plyOf(game, m.fen)));
  let best = null;
  plies.forEach((m, i) => {
    if (m.before.split(" ")[1] !== me || bad.has(i)) return;
    if (/#$/.test(m.san)) { best = { i, gain: 99, what: "Checkmate" }; return; }
    if (best && best.gain === 99) return;
    const after = plies[i + 1] ? plies[i + 1].after : m.after;
    const gain = materialLead(after, me) - materialLead(m.before, me);
    if (gain >= 2 && (!best || gain >= best.gain)) {
      best = { i, gain, what: gain >= 9 ? "Won the queen" : gain >= 5 ? "Won a rook" : gain >= 3 ? "Won a piece" : "Won material" };
    }
  });
  if (!best) return null;
  const m = plies[best.i];
  const no = Number(m.before.split(" ")[5]);
  return { ...best, ply: m, label: `${no}${me === "w" ? "." : "…"} ${m.san}`, me };
}

// The three boards on top: good moves you played, from your best games.
// The drop-in card shows a middlegame from your latest game.
function dropPreview() {
  const g = state.games.slice().sort(byNewest)[0];
  let plies = [];
  try { plies = gameMoves(g); } catch (err) { return ""; }
  const m = plies[Math.min(plies.length - 1, 30)];
  return m ? `<div class="drop-preview">${stillBoard(m.after, g.colour === "White" ? "w" : "b", squaresOf(m.uci))}</div>` : "";
}

// Accuracy from the winning chances lost per move (the usual curve).
const accuracy = (g) => Math.round(core.accuracyOf(g.avg_loss || 0));

// Every game is in this card. Beside the Your games and What's new cards it is exactly as
// tall as they are and the list scrolls inside it (Sebastian, 2026-12-23). In one column
// (phones) the first eight show, with a button for the rest. See .history-list in style.css.
const HISTORY_SHOWN = 8, HISTORY_STEP = 200;       // a very long history comes in steps, the next one when you get to its end
const HISTORY_HEAD = `<div class="history-head"><span></span><span>Players</span><span class="num">Accuracy</span><span class="num puz">Puzzles</span>
        <span class="num hide-small">Moves</span><span class="date">Date</span></div>`;
/** The signs of a game with brilliant or tricky moves of yours: one of each kind, a tap opens the review at the (first) move. */
const gemSigns = (g) => Object.entries(GEMS).map(([kind, { name, mark }]) => {
  const all = (g.gems || []).filter((x) => x.kind === kind);
  if (!all.length) return "";
  const moves = all.map((x) => moveLabel(gameMoves(g)[x.ply])).join(", ");
  return `<button class="gem ${kind}" data-gem="${all[0].ply}" title="${name}: ${esc(moves)}" aria-label="${name}: ${esc(moves)}"><b>${mark}</b><span class="gem-word">${name}</span>${all.length > 1 ? `<small>${all.length}</small>` : ""}</button>`;
}).join("");
// `bySite`: with games from both sites each row says where it was played.
function historyRow(g, bySite) {
  const n = g.mistakes.length, site = bySite ? siteName(siteOf(g.pgn)) : "";
  const you = g.colour === "White" ? "w" : "b";
  return `<div class="history-row" data-game="${esc(g.key)}">
      <span class="mark ${esc(g.result.toLowerCase())}">${RESULT_MARK[g.result] || "?"}</span>
      <button class="who"><span><i class="dot ${you}"></i>You${site ? `<small>${site}</small>` : ""}</span><span><i class="dot ${you === "w" ? "b" : "w"}"></i>${flagOf(siteOf(g.pgn), g.opponent)}${esc(g.opponent)}</span></button>
      <span class="gems">${gemSigns(g)}</span>
      <span class="num">${accuracy(g)}%</span>
      <span class="num puz${n ? "" : " none"}" data-word="${n === 1 ? "puzzle" : "puzzles"}">${n || "–"}</span>
      <span class="num hide-small">${g.moves || "–"}</span>
      <span class="date">${dayText(g.date)}</span></div>`;
}
// `rolling`: the Overview of the Profile page, where the whole list scrolls inside its card.
function gameHistory(rolling = false) {
  const games = state.games.slice().sort(byNewest), was = state.historyAt && state.historyAt.games === games.length ? state.historyAt : { rows: 0 };
  const rows = Math.max(HISTORY_STEP, was.rows), open = Boolean(was.open) && !tapped.menu;       // back from a game it is as you left it, from the menu it is short
  const all = games.length > HISTORY_SHOWN, bySite = mixed(games);
  return `<div class="card history${rolling ? " rolling" : ""}">
    <div class="history-top">${rolling ? `<h3>Recent games${newTag("gems")}</h3>` : "<h2>Game history</h2>"}<span class="gems-left" hidden></span>${all ? `<span class="history-count">${games.length} games</span>` : ""}</div>
    <div class="history-list${open ? " open" : ""}">
      ${HISTORY_HEAD}
      ${games.slice(0, rows).map((g) => historyRow(g, bySite)).join("")}
    </div>
    ${all && !rolling ? `<button class="history-all" id="history-all" aria-expanded="${open}">${open ? "Show fewer" : `All ${games.length} games`}</button>` : ""}
  </div>`;
}

// A tap on a game opens its review (a "Replay" button plays it through).
const tapGame = (e) => {
  e.stopPropagation();
  const review = e.target.closest("[data-review]"), row = review || e.target.closest("[data-game]");
  const game = row && state.games.find((g) => g.key === (review ? row.dataset.review : row.dataset.game));
  if (!game) return;
  const gem = e.target.closest("[data-gem]");
  if (gem) return reviewLoadedGame(game, { at: Number(gem.dataset.gem) + 1 });
  if (review || row.classList.contains("history-row")) return reviewLoadedGame(game);
  window.scrollTo(0, 0);
  startWalk(game);
};

function wireHistory() {
  const list = view.querySelector(".history-list:not(.brief)");
  if (!list) return;
  // Back from a game, the list is where you left it. After an import it starts at the top.
  const n = state.games.length, flags = () => { if (canFetch()) findFlags(list, download); };
  flags();
  if (state.historyAt && state.historyAt.games === n) list.scrollTop = state.historyAt.top;
  let rows = list.querySelectorAll(".history-row").length;
  const note = list.onscroll = () => { state.historyAt = { games: n, top: list.scrollTop, rows, open: list.classList.contains("open") }; };
  if (rows < n) {
    const games = state.games.slice().sort(byNewest), bySite = mixed(games);
    const more = new IntersectionObserver((seen) => {
      if (!seen.some((e) => e.isIntersecting)) return;
      more.disconnect();
      list.insertAdjacentHTML("beforeend", games.slice(rows, rows += HISTORY_STEP).map((g) => historyRow(g, bySite)).join(""));
      note();
      flags();
      watch();
    });
    const watch = () => { if (rows < n) for (const el of [...list.children].slice(-30)) more.observe(el); };
    watch();
  }
  findGems(list);
  const all = document.getElementById("history-all");
  if (all) all.onclick = () => {
    const open = list.classList.toggle("open");
    note();
    all.setAttribute("aria-expanded", String(open));
    all.textContent = open ? "Show fewer" : `All ${n} games`;
    if (!open) list.closest(".card").scrollIntoView({ block: "start" });
  };
}

/**
 * Finds the brilliant and tricky moves in every game that has no signs by today's rules, the latest first, while `list` is
 * on the page. What the engine saw is kept on this device (looks); a game without it is looked at anew (not with data saver).
 * The count beside the heading says how far it is.
 */
async function findGems(list) {
  const run = state.gemRun = {}, gone = () => !list.isConnected || state.gemRun !== run || Boolean(state.importing);
  const saver = navigator.connection && navigator.connection.saveData;
  const share = async (jobs, work) => { await state.engine.start(); return Promise.allSettled([work(state.engine)]); };
  const todo = state.games.filter((g) => !core.gemsKnown(g)).sort(byNewest), card = list.closest(".card");
  const left = card && card.querySelector(".gems-left");
  const say = (n) => { if (left) { left.hidden = n >= todo.length; left.textContent = `!! ${n} / ${todo.length}`; } };
  let done = 0;
  for (const game of todo) {
    await new Promise((go) => (window.requestIdleCallback || setTimeout)(() => go()));
    if (gone()) return;
    say(done++);
    if (!state.games.includes(game)) continue;
    try {
      const plies = pliesOf(gameMoves(game).map((m) => m.san)), me = game.colour === "Black" ? "b" : "w";
      let looks = null;
      try { looks = state.store.looks && core.openLooks(await state.store.looks(game.id), plies.length); } catch (err) { /* looked at anew */ }
      if (!looks && (!plies.length || saver)) continue;
      looks = looks || [];
      const seen = () => looks.map((e) => e && e.budget).join(), was = seen(), signal = { get aborted() { return gone(); } };
      await core.lookAtGame(plies, me, share, SPEEDS.fast, { known: game, looks, signal, gems: true });
      if (gone()) return;
      if (seen() !== was) await keepLooks(game.id, looks);
      game.gems = core.gemsOf(plies, game, looks);
      game.gemsBy = core.gemRules;
    } catch (err) { if (gone()) return; continue; }
    await keepGame(game);
    const row = [...list.querySelectorAll(".history-row")].find((x) => x.dataset.game === game.key);
    if (row) row.querySelector(".gems").innerHTML = gemSigns(game);
  }
  say(todo.length);
}

function startWalk(game) {
  warmEngine();
  const ids = game.mistakes.slice()
    .sort((a, b) => plyOf(game, a.fen) - plyOf(game, b.fen))
    .map((m) => m.id);
  state.puzzle = null;
  state.run = { ids, pos: 0, results: [], label: `Your game vs ${game.opponent}`, walk: { key: game.key, stop: -1 } };
  track("game-replay");
  if (!ids.length) return walkEnding();
  showPuzzle();
}

// After the last puzzle (or straight away in a clean game): the rest of the game.
async function walkEnding() {
  const run = state.run, walk = run && run.walk;
  const game = walk && state.games.find((g) => g.key === walk.key);
  if (!game) return showSummary();
  const plies = gameMoves(game);
  const from = Math.max(0, walk.stop);
  state.puzzle = null;
  setNav(null, { tries: [] });
  document.getElementById("app").dataset.view = "puzzle";
  const word = { Win: "You won", Loss: "You lost", Draw: "A draw" }[game.result] || "Game over";
  view.innerHTML = `<div class="puzzle${walk.stop >= 0 ? " continued" : ""}"><div class="stage">
    <div class="category-line"><p class="category">${esc(run.label)} · the rest of the game</p></div>
    <div class="board-wrap"><div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>
    </div><div class="side"><div class="scroll">
    <div class="card prompt" id="prompt">
      <h2>${run.ids.length ? "The game plays out" : "A clean game"}</h2>
      <p>${run.ids.length ? `Watch how the game against <strong>${esc(game.opponent)}</strong> ended.`
        : `No big mistakes in this game against <strong>${esc(game.opponent)}</strong>. Watch it play out.`}</p>
    </div></div><div class="dock"><div id="dock"></div></div></div></div>`;
  const start = plies[from] ? plies[from].before : (plies.length ? plies[plies.length - 1].after : new Chess().fen());
  Board.mount({ fen: start, legal: [], flipped: game.colour === "Black", last: null, interactive: false, onMove: () => {} });
  const frames = plies.slice(from).map((m) => ({ fen: m.after, last: squaresOf(m.uci), from: { fen: m.before, last: null } }));
  if (frames.length) {
    await dropIn({
      root: view.querySelector(".puzzle"), board: view.querySelector(".board-wrap"),
      forward: walk.stop >= 0, whole: true, frames,
      title: walk.stop >= 0 ? "▶ The game goes on, to the end" : `⤓ Your game against ${esc(game.opponent)}`,
      show: (f) => Board.show({ fen: f.fen, legal: [], interactive: false, last: f.last }),
    });
  }
  if (state.run !== run) return;
  walk.stop = plies.length;
  const prompt = document.getElementById("prompt");
  if (!prompt) return;
  const solved = run.results.filter((r) => r.correct).length;
  prompt.innerHTML = `<h2>${word}</h2>
    <p>The game against <strong>${esc(game.opponent)}</strong> is over${plies.length ? ` after ${Math.ceil(plies.length / 2)} moves` : ""}.</p>
    ${run.ids.length ? `<p>You found a better move at <strong>${solved} of ${run.ids.length}</strong> of your big mistakes.</p>` : ""}`;
  const page = cameFrom();
  document.getElementById("dock").innerHTML = `<div class="pair">
    <button class="btn quiet" id="walk-again">Replay this game again</button>
    <button class="btn" id="walk-done">${run.ids.length ? "See how you did" : page.label}</button></div>`;
  document.getElementById("walk-again").onclick = () => { window.scrollTo(0, 0); startWalk(game); };
  document.getElementById("walk-done").onclick = () => { window.scrollTo(0, 0); run.ids.length ? showSummary() : (state.run = null, page.go()); };
}

// ------------------------------------------------------- opening trainer
// One line at a time, from the starting position. Your opponent's moves are
// played for you; yours you play from memory. Three tries a move, then the move
// is shown. At a line's critical move you look for the better move instead of
// the one you played in the game.
const OPENING_TRIES = 3;

// Option: play the moves you already know for you, and stop only where there is something to find.
const autoPlay = () => readJson("chess-coach.autoplay", true) !== false;
// How you move a piece: "tap" (its square, then the other one), "drag", or both.
const HAND_KEY = "chess-coach.hand";
const moveHand = () => { const how = readJson(HAND_KEY, "both"); return how === "tap" || how === "drag" ? how : "both"; };

// Option: how many moves are shown before your turn ("all", or a number of full moves).
const leadMoves = () => { const n = readJson("chess-coach.lead", "all"); return n === "all" ? Infinity : Math.max(0, Number(n) || 0); };

// The move of a line you are asked to find when the rest is played for you.
function askedAt(line) {
  if (line.kind === "trouble") return line.moves.findIndex((m) => m.key);
  let last = -1;
  line.moves.forEach((m, i) => { if (m.mine && !m.demo) last = i; });
  return last;
}

function startOpenings(lines) {
  state.puzzle = null;
  state.replay = null;
  state.openings = { lines, pos: 0, results: [] };
  showOpening();
}

function showOpening() {
  const run = state.openings;
  if (!run || run.pos >= run.lines.length) return openingSummary();
  const line = run.lines[run.pos];
  const me = line.colour;
  const o = { line, at: 0, tries: 0, slips: 0, shown: 0, auto: autoPlay(), ask: askedAt(line) };
  // Skip the start of the line when only the last few moves should be shown.
  if (o.auto && o.ask > 0 && leadMoves() !== Infinity) o.at = Math.max(0, o.ask - 2 * leadMoves());
  run.current = o;
  setNav(null, { tries: ["lesson", line.name || line.id] });
  document.getElementById("app").dataset.view = "puzzle";
  const asked = line.moves.filter((m) => m.mine && !m.demo).length;
  view.innerHTML = `<div class="puzzle"><div class="stage">
    <div class="progress">
      <div class="track"><i style="width:${(100 * run.pos) / run.lines.length}%"></i></div>
      <span class="label">Line ${run.pos + 1} of ${run.lines.length}</span>
    </div>
    <p class="category">Opening trainer · ${esc(line.name)} · as ${me === "w" ? "White" : "Black"}</p>
    <div class="board-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    <p class="board-note" id="note"></p>
    </div><div class="side"><div class="scroll">
    <div class="card prompt" id="prompt">
      <p class="eyebrow">${line.kind === "trouble" ? "A line that cost you points" : `Your main line · ${line.games} games`}</p>
      <h2>${esc(line.name)}</h2>
      <p>${line.kind === "trouble"
        ? `${o.auto ? "The opening is played for you, as it went" : "Play the opening as you did"} against <strong>${esc(line.opponent)}</strong>. On move ${line.move} you played
           <strong>${esc(line.played)}</strong> and lost <strong>${Math.round(line.cost / line.slips)} points</strong>${line.slips > 1 ? `, ${line.slips} times` : ""}. When you get there, find the better move.`
        : o.auto ? `The line is played for you up to the last move. Then it is your turn: play what you usually play there.`
        : `Play the ${asked} moves you usually play here. Your opponent's moves are played for you.`}</p>
      <p class="muted" id="so-far"></p>
    </div>
    <div id="result"></div>
    </div><div class="dock"><div id="dock"></div></div></div></div>`;
  Board.mount({ fen: openingFen(o), legal: [], flipped: me === "b", last: null, interactive: false, onMove: openingMove });
  if (o.at) { document.getElementById("so-far").textContent = written(line.moves, o.at); setNote(`The line starts at move ${Math.floor(o.at / 2) + 1}.`); }
  openingStep();
}

const openingFen = (o) => core.fenAfter(new Chess().fen(), o.line.moves.slice(0, o.at).map((m) => m.uci));

// Bring the board to the next move that is yours to play, or finish the line.
async function openingStep() {
  const run = state.openings, o = run && run.current;
  if (!o) return;
  const still = () => state.openings === run && run.current === o && document.getElementById("so-far");
  const { line } = o;
  while (o.at < line.moves.length && (!line.moves[o.at].mine || line.moves[o.at].demo || (o.auto && o.at !== o.ask))) {
    await wait(o.at === 0 ? 500 : o.auto && o.at < o.ask ? 480 : 650);
    if (!still()) return;
    const m = line.moves[o.at];
    o.at += 1;
    Board.show({ fen: openingFen(o), legal: [], interactive: false, last: squaresOf(m.uci),
      arrows: m.demo ? [{ uci: m.uci, color: m.mine ? MINE : THEIRS }] : [] });
    setNote(m.demo ? `And the line goes on: ${m.san}.` : m.mine ? `You play ${m.san}.` : `Your opponent plays ${m.san}.`);
    document.getElementById("so-far").textContent = written(line.moves, o.at);
  }
  if (!still()) return;
  if (o.at >= line.moves.length) return openingDone();
  const fen = openingFen(o), m = line.moves[o.at];
  o.tries = 0;
  Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: o.at ? squaresOf(line.moves[o.at - 1].uci) : null });
  setNote(m.key ? `This is the moment. You played ${line.played} here: find the better move.`
    : o.at < 2 || o.auto ? "Your move. Play what you usually play here." : "Your move.");
  document.getElementById("so-far").textContent = written(line.moves, o.at);
  openingDock();
}

function openingDock() {
  const dock = document.getElementById("dock");
  if (!dock) return;
  dock.innerHTML = `<div><button class="btn quiet" id="show-move">Show me the move</button></div>`;
  document.getElementById("show-move").onclick = () => openingReveal("");
}

async function openingMove(uci) {
  const o = state.openings && state.openings.current;
  if (!o) return;
  const { line, at } = o, m = line.moves[at], fen = openingFen(o);
  const san = core.sanOf(fen, uci), counts = latest(o);
  // At the moment that cost you points Stockfish looks at any other move: one just as good as the better move counts, a
  // good one is no wrong try, and a wrong one gets its reason.
  let seen = null;
  if (uci !== m.uci && m.key) {
    setNote("Checking your move…");
    seen = await Promise.race([tacticAlternative(fen, uci, m.uci), wait(CHECK_MS).then(() => null)]);
    if (!state.openings || state.openings.current !== o || !counts()) return;
  }
  if (uci === m.uci || (seen && seen.also)) {
    Board.react("good");
    o.at += 1;
    Board.show({ fen: openingFen(o), legal: [], interactive: false, last: squaresOf(m.uci) });
    document.getElementById("dock").innerHTML = "";
    if (uci !== m.uci) setNote(`${san} is just as good. The line goes on with ${m.san}.`);
    else if (m.key) {
      const idea = ideas(fen, uci, line.colour);
      setNote(`${san} is the better move.${idea.words ? ` Idea: ${idea.words}` : ""}`);
    } else setNote(`${san}. Right.`);
    return openingStep();
  }
  const last = at ? squaresOf(line.moves[at - 1].uci) : null;
  if (seen && seen.close) return closeTry({ fen, uci, last, slowMate: seen.slowMate });
  o.tries += 1;
  o.slips += 1;
  const left = OPENING_TRIES - o.tries;
  if (seen && left) return wrongTry({ fen, uci, last, why: seen.why, left, lead: san === line.played ? "The move from your game. " : "" });
  Board.react("bad");
  const why = seen ? bare(seen.why.text) : m.key ? `${san} is not the better move.` : `${san} is not what you usually play here.`;
  if (!left) return openingReveal(why);
  Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last });
  setNote(`${why} Try again: ${left} ${left === 1 ? "try" : "tries"} left.`);
}

// Show the move with an arrow. It is then played for you, unless that option is off.
async function openingReveal(lead) {
  const o = state.openings && state.openings.current;
  if (!o) return;
  const m = o.line.moves[o.at], fen = openingFen(o);
  latest(o);
  if (!o.tries) o.slips += 1;
  o.shown += 1;
  Board.show({ fen, legal: [m.uci], interactive: true, last: o.at ? squaresOf(o.line.moves[o.at - 1].uci) : null,
    arrows: [{ uci: m.uci, color: MINE }] });
  setNote(`${lead ? lead + " " : ""}The move is ${m.san} (green arrow).${o.auto ? "" : " Play it to go on."}`);
  document.getElementById("dock").innerHTML = "";
  if (!o.auto) return;
  const at = o.at;
  await reading(lead);
  if (state.openings && state.openings.current === o && o.at === at && document.getElementById("so-far")) openingMove(m.uci);
}

function openingDone() {
  const run = state.openings, o = run.current, { line } = o;
  const clean = o.slips === 0;
  const kept = recordLine(line.id, clean);
  run.results.push({ name: line.name, clean, slips: o.slips });
  run.current = null;
  const keyMove = line.moves.find((m) => m.key);
  const keyAt = line.moves.indexOf(keyMove);
  const idea = keyMove ? ideas(core.fenAfter(new Chess().fen(), line.moves.slice(0, keyAt).map((m) => m.uci)), keyMove.uci, line.colour) : null;
  const last = run.pos + 1 >= run.lines.length;
  document.getElementById("prompt").remove();
  document.getElementById("result").innerHTML = `
    <div class="verdict ${clean ? "success" : "warning"}"><strong>${clean ? "Line played from memory." : `Line finished, with ${o.slips} slip${o.slips === 1 ? "" : "s"}.`}</strong>
      ${clean ? `It comes back in ${kept.days} day${kept.days === 1 ? "" : "s"}.` : "It comes back tomorrow."}</div>
    <div class="card idea">
      <p class="eyebrow">${keyMove ? "What to remember" : "The line"}</p>
      <h2>${keyMove ? `${esc(keyMove.san)} instead of ${esc(line.played)}` : esc(line.name)}</h2>
      ${idea && idea.words ? `<p><strong>Idea:</strong> ${esc(idea.words)}</p>` : ""}
      <p class="muted">${esc(written(line.moves))}</p>
    </div>`;
  setNote("");
  document.getElementById("dock").innerHTML = `<div class="pair">
      <button class="btn quiet" id="again">Play it again</button>
      <button class="btn" id="next-line">${last ? "Finish" : "Next line"}</button></div>`;
  document.getElementById("again").onclick = () => { run.results.pop(); showOpening(); };
  document.getElementById("next-line").onclick = () => { run.pos += 1; window.scrollTo(0, 0); showOpening(); };
}

function openingSummary() {
  const results = (state.openings && state.openings.results) || [];
  state.openings = null;
  setNav(null, { tries: [] });
  document.getElementById("app").dataset.view = "";
  const clean = results.filter((r) => r.clean).length, page = cameFrom();
  view.innerHTML = `<div class="card"><p class="eyebrow">Opening trainer</p>
      <h2>${clean} of ${results.length} line${results.length === 1 ? "" : "s"} from memory</h2>
      <ul>${results.map((r) => `<li>${esc(r.name)}: ${r.clean ? "clean" : `${r.slips} slip${r.slips === 1 ? "" : "s"}, back tomorrow`}</li>`).join("")}</ul>
      <button class="btn" id="trainer-back">${page.label}</button></div>`;
  document.getElementById("trainer-back").onclick = () => goBackTo(page);
}

// ------------------------------------------------------ endgame scenarios
const EG_INK = { G: MINE, Y: THEIRS, R: WRONG };
// A scenario's marks ("Ye4" a ring, "Ga1a5" an arrow) as things to draw.
function endgameMarks(sc) {
  return (sc.marks || []).map((m) => {
    const color = EG_INK[m[0]] || THEIRS, from = m.slice(1, 3), to = m.slice(3, 5) || from;
    return { from, to, color, uci: from + to, square: from === to ? from : null };
  });
}

// A set position played out against the engine until the goal is reached. Any
// move that keeps the goal within reach is accepted; a move that throws it away
// (your winning chances fall by ENDGAME_DROP points or more) is taken back.
// Three tries a move, then the engine's move is shown.
const ENDGAME_NODES = 60000, ENDGAME_DROP = 15, ENDGAME_TRIES = 3;

// `which` is a number in SCENARIOS, or a scenario of its own with a way back
// ({ name, fen, ideas, back }): a course ending played out from its first position.
// `path` ({ back }) is set when the endgame path started it: the way back is that ending's page.
async function showEndgame(which, path = null) {
  const own = typeof which === "object" && which;
  const index = own ? -1 : which;
  const sc = own ? { goal: "win", until: "ahead", cap: 60, task: "", ...own } : SCENARIOS[index];
  if (!sc) return openEndgames();
  state.puzzle = null;
  state.replay = null;
  const me = sc.fen.split(" ")[1];
  const g = { sc, index, which, path, me, fen: sc.fen, moves: 0, tries: 0, slips: 0, shown: 0, last: null, hint: null, busy: false };
  state.endgame = g;
  setNav(own ? sc.nav || "courses" : path ? "endgames" : null, { deep: true, tries: ["endgames", sc.id || sc.fen] });
  document.getElementById("app").dataset.view = "puzzle";
  view.innerHTML = `<div class="puzzle endgame-play"><div class="stage">
    <p class="category">${own ? "Play it out" : esc(sc.type.name)} · goal: ${sc.goal === "win" ? "win" : "draw"}</p>
    <div class="board-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    <p class="board-note" id="note">Starting the engine…</p>
    </div><div class="side"><div class="scroll">
    <div class="card prompt" id="prompt">
      <p class="eyebrow">${sc.goal === "win" ? "Win this" : "Hold the draw"}</p>
      <h2>${esc(sc.name)}</h2>
      <p>${sc.task ? `${esc(sc.task)} ` : ""}You are ${me === "w" ? "White" : "Black"}, and the engine defends as well as it can.</p>
    </div>
    <div id="result"></div>
    <div class="card coach"><div class="avatar" aria-hidden="true">${PIECES.P}</div><div class="body">
      <p><strong>${esc(sc.how || "How it is done")}</strong></p>
      <ol>${sc.ideas.map((i) => `<li>${esc(i)}</li>`).join("")}</ol></div></div>
    </div><div class="dock"><div id="dock"></div></div></div></div>`;
  Board.mount({ fen: sc.fen, legal: [], flipped: me === "b", last: null, interactive: false, onMove: endgameMove });
  try { await state.engine.start(); } catch (err) {
    if (state.endgame === g) { engineFailed(err); setNote("The engine is needed to play this out."); }
    return;
  }
  if (state.endgame !== g) return;
  endgameTurn(g, "Your move.");
}

// Hand the move to the player; the engine looks at the position meanwhile.
function endgameTurn(g, note, same = false, wrong = null) {
  g.busy = false;
  if (!same) g.hint = core.chancesFor(state.engine, g.fen, g.me, ENDGAME_NODES).catch(() => null);
  // The idea of the ending is drawn on its first position.
  Board.show({ fen: g.fen, legal: core.legalMoves(g.fen), interactive: true, last: g.last, arrows: g.moves ? [] : endgameMarks(g.sc), brief: wrong });
  setNote(note);
  const dock = document.getElementById("dock");
  if (!dock) return;
  dock.innerHTML = `<div class="pair">
      <button class="btn quiet" id="end-restart">Start over</button>
      <button class="btn quiet" id="end-show">Show me a move</button></div>`;
  document.getElementById("end-restart").onclick = () => showEndgame(g.which, g.path);
  document.getElementById("end-show").onclick = () => endgameReveal(g, "");
}

async function endgameReveal(g, lead) {
  if (g.busy) return;
  g.busy = true;
  const before = await g.hint;
  if (state.endgame !== g) return;
  g.busy = false;
  if (!before || !before.best) return setNote("The engine has no move to show here.");
  if (!g.tries) g.slips += 1;
  g.shown += 1;
  Board.show({ fen: g.fen, legal: [before.best], interactive: true, last: g.last, arrows: [{ uci: before.best, color: MINE }] });
  const auto = autoPlay(), fen = g.fen;
  setNote(`${lead ? lead + " " : ""}A good move is ${core.sanOf(g.fen, before.best)} (green arrow).${auto ? "" : " Play it to go on."}`);
  if (!auto) return;
  await reading(lead);
  if (state.endgame === g && g.fen === fen && !g.busy && document.getElementById("note")) endgameMove(before.best);
}

async function endgameMove(uci) {
  const g = state.endgame;
  if (!g || g.busy) return;
  g.busy = true;
  const { sc } = g;
  const san = core.sanOf(g.fen, uci);
  const after = core.fenAfter(g.fen, [uci]);
  const board = new Chess(after);
  Board.show({ fen: after, legal: [], interactive: false, last: squaresOf(uci) });
  document.getElementById("dock").innerHTML = "";
  const still = () => state.endgame === g && document.getElementById("note");
  const undo = (why, reply = null) => {
    g.tries += 1;
    g.slips += 1;
    Board.react("bad");
    if (g.tries >= ENDGAME_TRIES) { g.busy = false; Board.show({ fen: g.fen, legal: [], interactive: false, last: g.last }); return endgameReveal(g, why); }
    const left = ENDGAME_TRIES - g.tries;
    endgameTurn(g, "", true, reply && tryArrows(uci, reply));
    document.getElementById("note").innerHTML = `<span class="said">${esc(why)}</span> <span>${left} ${left === 1 ? "try" : "tries"} left.</span>`;
  };

  if (board.isCheckmate()) { Board.react("good"); g.moves += 1; return endgameDone(g, true, `${san} is checkmate.`); }
  if (board.isDraw() || board.isStalemate()) {
    if (sc.goal === "draw") { Board.react("good"); return endgameDone(g, true, `${san}: a draw.`); }
    await wait(500);
    if (!still()) return;
    return undo(board.isStalemate() ? `${san} is stalemate: their king is not in check and has no move, so it is a draw.` : `${san} only draws.`);
  }
  setNote("Checking your move…");
  let before = null, now = null;
  try {
    before = await g.hint;
    now = await core.chancesFor(state.engine, after, g.me, ENDGAME_NODES);
  } catch (err) { now = null; }
  if (!still()) return;
  if (!now) { g.busy = false; engineFailed(); return endgameTurn(g, "The move could not be checked. Try again."); }
  if (before && before.chances - now.chances >= ENDGAME_DROP) {
    return undo(`${san} ${sc.goal === "win" ? "lets the win slip" : "loses the draw"}${now.best ? `: the answer is ${core.sanOf(after, now.best)}` : ""}.`, now.best);
  }
  Board.react("good");
  g.moves += 1;
  g.tries = 0;
  // Queened safely, or they are down to a bare king against a rook or queen: the rest is a basic mate.
  const pieces = after.split(" ")[0];
  const theirs = g.me === "w" ? /[qrbnp]/ : /[QRBNP]/, heavy = g.me === "w" ? /[QR]/ : /[qr]/;
  if (sc.until === "promote" && ((uci[4] && now.chances >= 80) || (now.chances >= 90 && !theirs.test(pieces) && heavy.test(pieces)))) {
    return endgameDone(g, true, uci[4] ? `${san}: the pawn has queened.` : `${san}: only the basic mate is left.`);
  }
  // A course ending: won once a pawn has queened safely or you are a piece further ahead than at the start.
  if (sc.until === "ahead" && ((uci[4] && now.chances >= 80) || (now.chances >= 90 && materialLead(after, g.me) - materialLead(sc.fen, g.me) >= 3))) {
    return endgameDone(g, true, uci[4] ? `${san}: the pawn has queened.` : `${san}: you have won material and the rest is easy.`);
  }
  // The engine replies.
  await wait(450);
  if (!still()) return;
  if (!now.best) return endgameDone(g, sc.goal === "draw", "The game is over.");
  const replySan = core.sanOf(after, now.best);
  const next = core.fenAfter(after, [now.best]);
  const reply = new Chess(next);
  g.fen = next;
  g.last = squaresOf(now.best);
  if (reply.isGameOver()) {
    Board.show({ fen: next, legal: [], interactive: false, last: g.last });
    const drawn = !reply.isCheckmate();
    return endgameDone(g, drawn && sc.goal === "draw", drawn ? `${replySan}: a draw.` : `${replySan} is checkmate.`);
  }
  if (sc.goal === "draw" && g.moves >= sc.hold) {
    Board.show({ fen: next, legal: [], interactive: false, last: g.last });
    return endgameDone(g, true, `You held for ${g.moves} moves and they are getting nowhere.`);
  }
  if (sc.goal === "win" && g.moves >= sc.cap) {
    Board.show({ fen: next, legal: [], interactive: false, last: g.last });
    return endgameDone(g, false, `You are still winning, but it has taken ${g.moves} moves. In a real game the 50-move rule would be getting close.`);
  }
  endgameTurn(g, `${san}. Good. They replied ${replySan}.${sc.goal === "draw" ? ` Hold for ${sc.hold - g.moves} more.` : ""}`);
}

function endgameDone(g, reached, how) {
  const { sc } = g;
  const clean = reached && g.slips === 0;
  if (reached && !sc.back) recordEndgame(sc.id, clean);
  state.endgame = null;
  const prompt = document.getElementById("prompt");
  if (prompt) prompt.remove();
  setNote("");
  const next = sc.back || g.path ? null : SCENARIOS[g.index + 1];
  document.getElementById("result").innerHTML = `
    <div class="verdict ${clean ? "success" : reached ? "warning" : "error"}"><strong>${reached ? (sc.goal === "win" ? "Won." : "Draw held.") : "Not this time."}</strong>
      ${esc(how)} ${reached ? (clean ? `Done in ${g.moves} move${g.moves === 1 ? "" : "s"}, without a slip.`
        : `Done in ${g.moves} moves, with ${g.slips} move${g.slips === 1 ? "" : "s"} taken back or shown. Play it again until it is automatic.`) : "Start over and try again."}</div>`;
  document.getElementById("dock").innerHTML = `<div class="pair">
      <button class="btn quiet" id="end-again">Play it again</button>
      <button class="btn" id="end-next">${next ? "Next endgame" : sc.back ? sc.backLabel || "Back to the course" : g.path ? (reached ? `Next: ${g.path.next[1]} ›` : "Back to the ending") : "All endgames"}</button></div>
    ${sc.back || g.path ? "" : `<button class="btn quiet spaced" id="end-all">${next ? "All endgames" : ""}</button>`}`;
  document.getElementById("end-again").onclick = () => showEndgame(g.which, g.path);
  document.getElementById("end-next").onclick = () => { window.scrollTo(0, 0); if (next) showEndgame(g.index + 1); else if (sc.back) sc.back(); else if (g.path) g.path.back(reached ? g.path.next[0] : "play"); else openEndgames(); };
  const all = document.getElementById("end-all");
  if (all) { all.hidden = !next; all.onclick = () => { window.scrollTo(0, 0); openEndgames(); }; }
}

// ------------------------------------------------------ play the coach
// A whole game against e4c5, the coaching engine (coachgame.js). It plays at
// your level and adjusts after every game. When the position holds the idea of
// a puzzle you practised, the board shakes, glows red and announces a puzzle
// moment; find the move and you get the reward. After the game it reviews your
// mistakes and names the idea behind each one.
const AIDS_KEY = "chess-coach.coach.aids";
// Options: 3 tries at a crucial moment (a wrong move is taken back), or
// 1 try (the game goes on and the coach shows what was better).
const TRIES_KEY = "chess-coach.coach.tries";
const crucialTries = () => (readJson(TRIES_KEY, 3) === 1 ? 1 : 3);
// When a game is interrupted with an alert. Shared by every mode that uses the
// coach's alerts. "tactics" (the default): only when a real tactic is on, for
// you or against you: a fork, a pin, a skewer, a discovered attack, a trapped
// piece, a promotion or a mate, worth more than a pawn or so. A piece that can
// simply be taken, a trade, or a position with one good move is no alert.
// "medium" also alerts for anything with a piece or more at stake, "high" for
// every chance and threat. (Stakes are centipawns; a mate is 10000.)
const ALERTS_KEY = "chess-coach.alerts";
const ALERT_LEVELS = ["tactics", "medium", "high"];
const ALERT_TACTICS = new Set(["mate", "back_rank_mate", "fork", "pin", "skewer", "discovered_attack", "trapped_piece", "promotion"]);
const TACTIC_STAKE = 200, MEDIUM_STAKE = 400;
// Tactics that take several moves to play out: only these (or a run of
// several alerted moves) used to earn a praise banner; now only the board glows.
const PRAISE_TACTICS = new Set(["back_rank_mate", "fork", "pin", "skewer", "discovered_attack", "trapped_piece"]);
const alertLevel = () => { const v = readJson(ALERTS_KEY, "tactics"); return ALERT_LEVELS.includes(v) ? v : "tactics"; };
function alertWorthy(crucial) {
  if (!crucial) return false;
  const level = alertLevel(), stake = crucial.stake == null ? Infinity : crucial.stake;
  if (level === "high") return true;
  if (level === "medium" && stake >= MEDIUM_STAKE) return true;
  return ALERT_TACTICS.has(crucial.motif) && stake >= TACTIC_STAKE;
}

// The drawings in play: your own switches, plus what a hint added for this moment.
const activeLayers = (g) => [...new Set([...g.layers, ...((g.crucial && g.crucial.hintLayers) || [])])];
// A hint is visual: the piece to move is marked, and the board shows what you
// need to see the idea. Not only arrows: who controls the squares, what is
// loose or pinned, and the king when it is about the king.
function hintLayers(g) {
  const ins = g.insight, c = g.crucial, out = ["control", "loose"];
  if (!ins || !c) return out;
  const motif = c.motif || (g.moment && g.moment.motif) || "";
  const forcing = [...(ins.checks || []), ...(ins.captures || [])].some((m) => m.uci === c.answer);
  if (c.kind === "danger" || c.kind === "only_move") out.push("moved", "threat");
  if ((ins.pins || []).length) out.push("pins");
  if (forcing) out.push("forcing");
  if (/mate/.test(motif) || (ins.last_move && ins.last_move.gives_check) || (ins.checks || []).some((m) => m.uci === c.answer)) out.push("kings");
  return out;
}

function aidLayers() {
  try { const v = JSON.parse(localStorage.getItem(AIDS_KEY)); if (Array.isArray(v)) return v; } catch (err) { /* default */ }
  return [...DEFAULT_LAYERS];
}

// The Coach tab: strength, colour, play. On a phone one card under the other; from 960px it is laid out like the
// Puzzles page (Sebastian, 2026-12-25: "the layout of puzzles I really like"): a new game beside the one that is
// not over yet or your last one, then a board for each of your opponents' moves, your games and your own puzzles.
function showCoachSetup() {
  state.puzzle = null;
  state.replay = null;
  state.coachGame = null;
  setNav("coach");
  document.getElementById("app").dataset.layout = "coach";
  const saved = loadCoach();
  const pref = saved.colour || "w";
  const pick = (v, label) => `<button class="colour-pick${pref === v ? " on" : ""}" data-colour="${v}" aria-pressed="${pref === v}">
      <span class="colour-swatch ${v}"></span>${label}</button>`;
  const left = openGame(), last = !left && onWide() ? own.coachGames()[0] : null;
  view.innerHTML = `<div class="coach-top${left || last ? "" : " one"}">${left ? openGameCard(left) : ""}<div class="card coach-card coach-setup coach-new">
      <button class="pz-next" id="setup-board" aria-label="Start the game">${stillBoard(new Chess().fen(), pref === "b" ? "b" : "w")}</button>
      <div class="coach-form"><p class="eyebrow">Coach</p>
      <h2>A game at your level</h2>
      ${levelPicker("setup", coachLevel())}
      <p class="setup-label">Play as</p>
      <div class="colour-picks">${pick("w", "White")}${pick("b", "Black")}${pick("random", "Random")}</div>
      <button class="btn" id="coach-play">Play</button></div>
    </div>${last ? lastGameCard(last) : ""}</div>${coachPickCard()}${sparCard()}${ownPuzzlesCard()}${coachGamesCard()}`;
  wireCoachPick();
  wireSpar();
  wireOwnLists(showCoachSetup, "Coach menu");
  wireLevelPicker("setup", () => showCoachSetup());
  for (const b of view.querySelectorAll("[data-colour]")) b.onclick = () => {
    saveCoach({ ...loadCoach(), colour: b.dataset.colour });
    showCoachSetup();
  };
  for (const id of ["coach-play", "setup-board"]) document.getElementById(id).onclick = () => { window.scrollTo(0, 0); showCoachGame(); };
  if (left) for (const id of ["open-board", "open-go"]) document.getElementById(id).onclick = () => { window.scrollTo(0, 0);
    showCoachGame(null, null, null, null, left.from ? { ...left.from, back: showCoachSetup, backLabel: "Coach menu" } : null, left); };
}

// Who the coach is (coaches.js): one row with the face, and all of them once you open it.
function coachPickCard() {
  return `<details class="card coach-pick"><summary><span class="q-face big">${faceImg()}</span>
      <span class="coach-pick-who"><span class="eyebrow">Your coach${newTag("coach-pick")}</span><b>${esc(coach().name)}</b></span><span class="coach-pick-go">Change</span></summary>
      <div class="coach-pick-all"></div></details>`;
}
function wireCoachPick() {
  const card = view.querySelector(".coach-pick");
  card.addEventListener("toggle", () => {
    card.querySelector(".coach-pick-go").textContent = card.open ? "Close" : "Change";
    const all = card.querySelector(".coach-pick-all");
    if (card.open && !all.firstChild) drawPicker(all, (c) => {
      card.querySelector("summary .q-face").innerHTML = faceImg();
      card.querySelector(".coach-pick-who b").textContent = c.name;
      track("coach-picked");
    });
  });
}

// A game against the coach that is not over yet is kept after every move, so a phone call, a closed tab or a tap on
// another page does not end it: the Coach page shows it first. A new game takes its place with your first move.
// A sparring game goes on as a game against the coach: by then its opening is over.
// (Not the games of the Story and the routine: those start from their own page. A position out of a review waits
// too, unless a game waits already: trying something out does not push that one aside.)
const OPEN_GAME_KEY = "chess-coach.open-game";
function openGame() {
  const o = readJson(OPEN_GAME_KEY, null);
  if (!o || !Array.isArray(o.moves) || !o.moves.length || !["w", "b"].includes(o.me) || !(o.elo > 0)) return null;
  return { ...o, fen: core.fenAfter(new Chess().fen(), o.moves) };
}
function openGameCard(o) {
  return `<div class="card coach-setup"><div class="pz-half">
      <button class="pz-next" id="open-board" aria-label="Back to your game">${stillBoard(o.fen, o.me, squaresOf(o.moves[o.moves.length - 1]))}</button>
      <div class="pz-what"><p class="eyebrow">${o.from ? "From your game" : `Your game${o.title ? ` · ${esc(o.title)}` : ""}`}</p><h2>Move ${Math.floor(o.moves.length / 2) + 1}</h2>
        <p class="pz-level">Level <b>${o.elo}</b></p></div>
      <button class="btn" id="open-go">Continue</button>
    </div></div>`;
}
// Your last game, beside a new one on a computer: how it ended, and its review.
function lastGameCard(g) {
  const moves = own.gameMoves(g), { fen, last } = gameEnd(g);
  return `<div class="card coach-setup"><div class="pz-half">
      <button class="pz-next" data-coach-game="${esc(g.id)}" aria-label="Review your last game">${stillBoard(fen, g.me, last)}</button>
      <div class="pz-what"><p class="eyebrow">Your last game</p><h2>${g.score === 1 ? "Won" : g.score === 0 ? "Lost" : "Drawn"} in ${Math.ceil(moves.length / 2)} moves</h2>
        <p class="pz-level">${esc(g.who || "Coach")} · <b>${g.elo}</b></p></div>
      <button class="btn secondary" data-coach-game="${esc(g.id)}">Review</button>
    </div></div>`;
}
function keepOpenGame(g) {
  if (g.quest || g.routine || (g.from && g.from.goal) || (g.from && !g.kept && !g.resumed && openGame())) return;
  g.kept = !g.over && g.moves.some((_, i) => i >= g.preset && (i % 2 === 0) === (g.me === "w"));
  if (g.kept) writeJson(OPEN_GAME_KEY, { me: g.me, elo: g.elo, moves: g.moves, from: g.from ? { me: g.from.me, elo: g.from.elo, moves: g.from.moves } : undefined, title: g.spar ? g.spar.title || "Sparring" : g.title, found: g.found, missed: g.missed, remembered: g.remembered, spotted: g.spotted, crucials: g.crucials });
  else if (g.over) try { localStorage.removeItem(OPEN_GAME_KEY); } catch (err) { /* nothing was kept */ }
}

// ------------------------------------------------------- opening sparring
// A bot that opens the way your own opponents did (spar.js). The card shows
// what they play, one fork at a time: a board per move of theirs (orange
// arrow) with your usual answer (blue arrow), how often it comes and how you
// score against it. "Play" starts a game from the position on the card.
const sparAt = { me: null, moves: [] };
const sparCache = { sig: "", w: null, b: null };
function sparFor(me) {
  const sig = `${state.games.length}:${state.games.length ? state.games[state.games.length - 1].key : ""}`;
  if (sparCache.sig !== sig) { sparCache.sig = sig; sparCache.w = sparCache.b = null; }
  return sparCache[me] || (sparCache[me] = sparData(state.games, me, gameMoves));
}
function sparArrow(uci, color, flipped) {
  const at = (sq) => { const f = "abcdefgh".indexOf(sq[0]), r = Number(sq[1]); return [(flipped ? 7 - f : f) + 0.5, (flipped ? r - 1 : 8 - r) + 0.5]; };
  const [x1, y1] = at(uci.slice(0, 2)), [x2, y2] = at(uci.slice(2, 4));
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const bx = x2 - ux * 0.42, by = y2 - uy * 0.42, w = 0.26;
  const p = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`;
  return `<g fill="${color}" stroke="none" opacity="0.92"><path d="M${p(x1 + ux * 0.3, y1 + uy * 0.3)} L${p(bx, by)}" stroke="${color}" stroke-width="0.17" stroke-linecap="round"/>
    <path d="M${p(x2, y2)} L${p(bx - uy * w, by + ux * w)} L${p(bx + uy * w, by - ux * w)} Z"/></g>`;
}
const SPAR_THEIRS = "#e8913a", SPAR_MINE = "#6fa8e6", SPAR_SHOWN = 6;
// On a computer there is room for the boards: it starts open there, and remembers that apart from the phone's layout.
const sparOpenKey = () => (onWide() ? "chess-coach.spar-open-wide" : "chess-coach.spar-open");
function sparCard() {
  if (!sparAt.me) sparAt.me = (loadCoach().colour || "w") === "b" ? "b" : "w";
  const me = sparAt.me, data = sparFor(me), flipped = me === "b";
  const pick = (v, text) => `<button class="colour-pick${me === v ? " on" : ""}" data-spar-me="${v}" aria-pressed="${me === v}">
      <span class="colour-swatch ${v}"></span>${text}</button>`;
  // The card folds away to its title and opens again (Sebastian, 2026-12-23: "make it
  // collapsible"); shut until you open it, and it stays the way you left it.
  const head = `<details class="fold spar-fold" id="spar-fold"${readJson(sparOpenKey(), onWide() && state.games.length > 0) === true ? " open" : ""}>
      <summary><span class="fold-name"><span class="eyebrow">Sparring</span>Your opponents' openings${newTag("spar")}</span><span class="fold-caret" aria-hidden="true">▾</span></summary>
      <div class="card spar-card" id="spar-card">`;
  const foot = `</div></details>`;
  if (!state.games.length) return `${head}<button class="btn secondary" id="spar-load">Load your games</button>${foot}`;
  const picks = `<div class="colour-picks two">${pick("w", "White")}${pick("b", "Black")}</div>`;
  if (!data.games) return `${head}${picks}<p class="muted">No games as ${me === "w" ? "White" : "Black"} yet.</p>${foot}`;
  const here = nodeAt(data.tree, sparAt.moves) || data.tree;
  if (here === data.tree) sparAt.moves = [];
  const fork = theirTurn(here, me), kids = kidsOf(fork).slice(0, SPAR_SHOWN);
  const crumbs = pathTo(here).filter((n) => (n.ply % 2 === 1) !== (me === "w"));
  const option = (kid, i) => {
    const reply = kidsOf(kid)[0], name = sparName(kid), share = Math.round((100 * kid.n) / fork.n);
    const arrows = sparArrow(kid.uci, SPAR_THEIRS, flipped) + (reply ? sparArrow(reply.uci, SPAR_MINE, flipped) : "");
    return `<button class="tree-opt" data-spar-kid="${i}">
      <span class="tree-board">${stillBoard(kid.fen, me, squaresOf(kid.uci))}<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${arrows}</svg></span>
      <span class="tree-text">
        <span class="tree-move theirs">${esc(sparLabel(kid))}${name ? `<small>${esc(british(name))}</small>` : ""}</span>
        <span class="spar-share"><i style="width:${share}%"></i></span>
        <span class="tree-why"><b>${share}%</b> · ${kid.n} game${kid.n === 1 ? "" : "s"}</span>
        ${reply ? `<span class="tree-move mine">${esc(sparLabel(reply))}</span>` : ""}
        <span class="wdl" role="img" aria-label="${kid.wins} won, ${kid.draws} drawn, ${kid.losses} lost"><i class="w" style="flex:${kid.wins}"></i><i class="d" style="flex:${kid.draws}"></i><i class="l" style="flex:${kid.losses}"></i></span>
        <span class="tree-why">You score ${scoreOf(kid)}%</span>
      </span></button>`;
  };
  const sofar = pathTo(fork);
  return `${head}${picks}
      ${sofar.length ? `<p class="tree-sofar">${esc(sparWritten(sofar))}</p>` : ""}
      ${crumbs.length ? `<div class="tree-crumbs"><button class="chip" data-spar-crumb="-1">Start</button>${crumbs.map((n, i) =>
        `<button class="chip${i === crumbs.length - 1 ? " on" : ""}" data-spar-crumb="${i}">${esc(sparLabel(n))}</button>`).join("")}</div>` : ""}
      <div class="tree-opts" style="--n:${Math.max(4, kids.length)}">${kids.map(option).join("")}</div>
      <button class="btn spaced" id="spar-play">${sparAt.moves.length ? "Play from here" : "Play"}</button>
      ${midRow(me)}
    ${foot}`;
}
// Middlegames out of the same games (spar.js): a board per game, a dozen moves in. A tap starts there,
// and you play until you are winning; then the next board comes (Sebastian, 2026-12-27: "you don't have
// to play the whole game. You just have to play until you're winning. And then you go to the next").
const MID_SHOWN = 6, MID_WIN = 300, MID_LOST = -300, MID_EVEN = 150, MID_NODES = 60000, MID_WAIT_MS = 3000;
const midList = (me) => middlegames(state.games, me, gameMoves, sparAt.moves);
function midRow(me) {
  const list = midList(me).slice(0, MID_SHOWN);
  if (!list.length) return "";
  return `<div class="mid"><p class="eyebrow">Middlegames${newTag("mid-win")}</p>
      <div class="mid-row">${list.map((p, i) => `<button class="mid-opt" data-mid="${i}" aria-label="Middlegame against ${esc(p.opponent)}">
        <span class="tree-board">${stillBoard(p.fen, me, squaresOf(p.last))}</span><small>${esc(p.opponent)}</small></button>`).join("")}</div>
      <button class="btn spaced" id="mid-play">Play until you are winning</button></div>`;
}
// The bot is as strong as your highest puzzle rating (Sebastian, 2026-12-27: "match the elo of the bot with
// your highest puzzle elo. Because it does have to be very difficult"). The highest is remembered from now on.
const PUZZLE_PEAK = "chess-coach.puzzle-peak";
function puzzlePeak() {
  const peak = Math.max(readJson(PUZZLE_PEAK, 0) || 0, puzzleLevel() || 0, readJson(LICHESS_LEVEL, {}).r || 0);
  if (peak) writeJson(PUZZLE_PEAK, peak);
  return peak || null;
}
const midLevel = () => Math.max(LEVEL_MIN, Math.min(COACH_TOP, Math.round((puzzlePeak() || myRating() || 1200) / 50) * 50));
/** The score of a position as you see it, in centipawns. */
const midMine = (ev, me) => (me === "w" ? 1 : -1) * ev.cp;
/**
 * Starts board `i` of the run. A board that is not level any more (one side is already much better)
 * is left out, as long as there is another. `still()` says whether the screen that asked is still there.
 */
async function midStart(run, i, still = () => true) {
  while (i < run.list.length) {
    const p = run.list[i];
    if (p.start == null) {
      try { p.start = midMine(await state.engine.evaluate(p.fen, MID_NODES, MID_WAIT_MS), run.me); } catch (err) { p.start = 0; }
      if (!still()) return;
    }
    if (Math.abs(p.start) <= MID_EVEN || run.list.length === 1) break;
    run.list.splice(i, 1);
  }
  if (i >= run.list.length) { window.scrollTo(0, 0); return showCoachSetup(); }
  const p = run.list[i];
  run.i = i;
  window.scrollTo(0, 0);
  track("mid-start");
  showCoachGame(null, null, null, null, { me: run.me, moves: p.moves, elo: midLevel(),
    goal: run, back: showCoachSetup, backLabel: "Coach menu" });
}
const midBar = (mine) => `<i style="width:${Math.max(3, Math.min(100, Math.round(50 + mine / (MID_WIN / 50))))}%"></i>`;
/** It is your move in a middlegame: are you winning by now? True when that ended the board. */
async function midCheck(g) {
  let ev;
  try { ev = await state.engine.evaluate(g.chess.fen(), MID_NODES, MID_WAIT_MS); } catch (err) { return false; }
  if (!coachGameLive(g) || g.over) return true;
  const mine = midMine(ev, g.me), bar = document.getElementById("mid-bar");
  if (bar) bar.innerHTML = midBar(mine);
  if (mine >= MID_WIN) { midOver(g, true, "You are winning."); return true; }
  if (mine <= MID_LOST) { midOver(g, false, "You are losing."); return true; }
  return false;
}
function midOver(g, won, how) {
  if (g.over) return;
  g.over = true;
  g.busy = true;
  aiCoach.finish(g);
  closeWalk(g);
  const run = g.from.goal;
  if (won) run.won += 1;
  track(won ? "mid-win" : "mid-lost");
  Board.show({ fen: g.chess.fen(), legal: [], interactive: false, last: g.last });
  const wrap = document.getElementById("coach-wrap");
  if (wrap) { wrap.classList.remove("moment", "attack"); wrap.classList.toggle("mid-won", won); }
  const bar = document.getElementById("mid-bar");
  if (bar && won) bar.innerHTML = midBar(MID_WIN * 2);
  if (wrap) wrap.classList.toggle("mid-lost", !won);
  const last = run.i + 1 >= run.list.length;
  const next = () => { if (state.coachGame !== g) return; state.coachGame = null; midStart(run, run.i + 1, () => !state.coachGame); };
  // Losing puts the same board back at its start (Sebastian, 2026-12-27: "When you lose, the puzzle resets").
  const again = () => { if (state.coachGame !== g) return; state.coachGame = null; midStart(run, run.i, () => !state.coachGame); };
  setNote(won ? how : `${how} Back to the start.`);
  document.getElementById("result").innerHTML = `<div class="verdict ${won ? "success" : "warning"}"><strong>${esc(how)}</strong></div>`;
  const dock = document.getElementById("dock");
  dock.innerHTML = `<div><button class="btn" id="mid-next">${!won ? "Try again" : last ? "Done" : "Next ▶"}</button></div>`;
  document.getElementById("mid-next").onclick = !won ? again : last ? () => { state.coachGame = null; window.scrollTo(0, 0); showCoachSetup(); } : next;
  // Winning was the whole task, so the next board comes by itself; a lost one starts again by itself.
  if (!won || !last) setTimeout(() => { if (state.coachGame === g && document.getElementById("mid-next")) (won ? next : again)(); }, 1800);
}
function wireSpar() {
  const card = document.getElementById("spar-card");
  if (!card) return;
  const fold = document.getElementById("spar-fold");
  fold.ontoggle = () => writeJson(sparOpenKey(), fold.open);
  const redraw = () => {
    const y = window.scrollY;
    showCoachSetup();
    window.scrollTo(0, y);
  };
  const load = document.getElementById("spar-load");
  if (load) load.onclick = () => { window.scrollTo(0, 0); go(showHome); };
  for (const b of card.querySelectorAll("[data-spar-me]")) b.onclick = () => { sparAt.me = b.dataset.sparMe; sparAt.moves = []; redraw(); };
  const me = sparAt.me, data = sparFor(me);
  const play = (moves) => {
    window.scrollTo(0, 0);
    track("spar-game");
    showCoachGame(null, null, null, { me, moves, book: data.book });
  };
  const here = nodeAt(data.tree, sparAt.moves) || data.tree, fork = theirTurn(here, me);
  for (const b of card.querySelectorAll("[data-spar-crumb]")) b.onclick = () => {
    const i = Number(b.dataset.sparCrumb), crumbs = pathTo(here).filter((n) => (n.ply % 2 === 1) !== (me === "w"));
    if (i === crumbs.length - 1) return;
    sparAt.moves = i < 0 ? [] : pathTo(crumbs[i]).map((n) => n.uci);
    redraw();
  };
  for (const b of card.querySelectorAll("[data-spar-kid]")) b.onclick = () => {
    const kid = kidsOf(fork)[Number(b.dataset.sparKid)], moves = pathTo(kid).map((n) => n.uci);
    // A move seen once has nothing below it worth showing: the game starts there.
    if (kid.n < 2 || !theirTurn(kid, me).kids.size) return play(moves);
    sparAt.moves = moves;
    redraw();
  };
  const go_ = document.getElementById("spar-play");
  if (go_) go_.onclick = () => play(sparAt.moves);
  const mid = (i) => midStart({ me, list: midList(me), i: 0, won: 0, id: Date.now() }, i, () => card.isConnected);
  for (const b of card.querySelectorAll("[data-mid]")) b.onclick = () => mid(Number(b.dataset.mid));
  const midGo = document.getElementById("mid-play");
  if (midGo) midGo.onclick = () => mid(0);
}
// The bot's opening move: what your opponents played in this position, as often as they did.
function sparReply(g) {
  if (!g.spar || g.spar.left || g.moves.length >= (g.spar.plies || SPAR_PLIES)) return null;
  const fen = g.chess.fen(), pick = sparMove(g.spar.book, fen, core.legalMoves(fen));
  if (!pick) { g.spar.left = true; return null; }
  // A book out of a course (`course`) counts lines, not games, so it says nothing about how often.
  return { mv: pick.uci, san: core.sanOf(fen, pick.uci), seen: g.spar.course ? "" : `${pick.times} of ${pick.total} game${pick.total === 1 ? "" : "s"}` };
}

// `rival` is a Quest opponent ({ level, kind, id, who, puzzles }): a character
// (alerts on), a mini-boss (alerts only) or a boss (no help at all). Without it, the coach.
// `routine`: the game that closes the daily routine ({ elo, say, over(score, fen, side), stage, stages }).
// `spar`: opening sparring ({ me, moves, book }): the game starts after `moves` and the
// bot opens from `book`, the moves your own opponents played. An opening's page
// (openpath.js) starts one from a course's moves: { course: true, plies (how long the
// bot keeps to the book), nav (the page it belongs to), title, home: { label, go } (the
// button that leaves the finished game), after(el, { moves, score }) (fills a card on that screen) }.
// `from`: a position out of a game review ({ me, moves, elo, back, backLabel }): the game starts
// after `moves`, against a bot as strong as the opponent played in that game.
// `left`: a game that was left before its end (openGame), put back on the board.
async function showCoachGame(colour = null, rival = null, routine = null, spar = null, from = null, left = null) {
  state.puzzle = null;
  state.replay = null;
  state.endgame = null;
  state.tactics = null;
  const saved = loadCoach();
  const profile = rival ? questProfile(rival) : buildProfile(state.games, allMistakes(), state.stats.player);
  const pref = saved.colour || "w";
  const me = left ? left.me : from ? from.me : spar ? spar.me : routine && routine.start ? routine.start.me : colour || (pref === "random" ? (Math.random() < 0.5 ? "w" : "b") : pref);
  if (!rival && !spar && !from) saveCoach({ ...saved, lastColour: me });
  const elo = left ? left.elo : from ? from.elo : rival ? rival.who.elo : routine ? routine.elo : coachLevel(profile);
  const g = { me, elo, profile, routine, chess: new Chess(), moves: [], last: null, moment: null,
    found: 0, missed: 0, remembered: [], busy: false, over: false,
    plies: [], looks: from && from.looks ? from.looks.slice() : [],          // the moves as pliesOf() gives them, and what Stockfish saw
    insight: null, crucial: null, walk: null, layers: aidLayers(), spotted: 0, crucials: 0,
    spar: spar ? { ...spar, left: false } : null, from, preset: from ? from.moves.length : spar ? spar.moves.length : 0,
    quest: rival, who: rival ? rival.who.name : spar ? "The sparring bot" : from ? "The bot" : coach().short, noHelp: Boolean(rival && rival.kind !== "character" && rival.kind !== "match"),
    alertOnly: Boolean(rival && (rival.kind === "mini" || rival.kind === "t1")),
    req: rival && rival.req ? { ...rival.req, failed: false } : null,
    clock: rival && rival.clock ? { base: rival.clock.base, inc: rival.clock.inc * 1000, left: { w: rival.clock.base * 1000, b: rival.clock.base * 1000 }, side: null, since: 0, timer: null, paused: 0 } : null };
  g.resumed = Boolean(left);
  if (left) for (const key of ["found", "missed", "remembered", "spotted", "crucials", "title"]) g[key] = left[key] || g[key];
  state.coachGame = g;
  setNav(rival ? "quest" : (spar && spar.nav) || "coach", { deep: true, tries: rival || routine ? null : left ? [] : ["game", from && from.goal ? from.goal.id : Date.now()] });          // the tabs stay, so you can leave the game any time
  document.getElementById("app").dataset.view = "puzzle";
  view.innerHTML = `<div class="puzzle${routine ? " routine-board" : ""}${g.clock && g.noHelp ? " clocked" : ""}"><div class="stage">
    ${routine ? routineStrip(routine) : ""}
    <p class="category">${rival ? `Story · ${esc(rival.who.name)} · ${elo}` : routine ? "" : spar ? `${esc(spar.title || "Sparring")} · level ${elo}` : from && from.goal ? `Middlegame ${from.goal.i + 1} of ${from.goal.list.length} · bot ${elo}` : from ? `From your game · bot ${elo}` : `${esc(g.title || "Coach")} · level ${elo}`}${routine ? "You are" : " · you are"} ${me === "w" ? "White" : "Black"}</p>
    ${from && from.goal ? `<div class="mid-bar" id="mid-bar" role="img" aria-label="How close you are to winning">${midBar(from.goal.list[from.goal.i].start || 0)}</div>` : ""}
    ${g.clock ? `<div class="g-clock them" id="clock-them"><span>${esc(rival.who.name)}</span><b></b></div>` : ""}
    <div class="board-wrap" id="coach-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    ${g.noHelp ? "" : `<div class="aid-bar puzzle-aids" id="aid-switch"></div>`}
    ${g.clock ? `<div class="g-clock me" id="clock-me"><span>You</span><b></b></div>` : ""}
    <p class="board-note" id="note">Starting the coach…</p>
    <div class="aid-bar" id="aid-bar" role="group" aria-label="Visual aids" hidden></div>
    </div><div class="side"><div class="scroll">
    <div id="walk"></div>
    <div id="ai-coach"></div>
    ${rival ? questGameIntro(rival) : routine ? `<div class="course-coach routine-say" id="prompt"><div class="course-who">${routineFace()}</div><p class="walk-say">${esc(routine.say)}</p></div>` : spar || from ? "" : `<div class="card prompt" id="prompt">
      <p class="eyebrow">A game against the coach</p>
      <h2>Level ${elo}</h2>
      ${levelPicker("game", elo)}
    </div>`}
    <div id="result"></div>
    <div id="coach-moves"></div>
    </div><div class="dock"><div id="dock"></div></div></div></div>`;
  Board.mount({ fen: g.chess.fen(), legal: [], flipped: me === "b", last: null, interactive: false, onMove: coachGameMove });
  if (!g.noHelp) aidBar(g);
  // The AI coach answers questions during the game (signed-in accounts it is open for).
  // In a story game (a challenger or the champion) every account gets 3 questions
  // (Sebastian, 2026-12-14); without an account the card offers to make one.
  const story = Boolean(rival && (rival.kind === "challenger" || rival.kind === "boss"));
  if (!g.noHelp || story) aiCoach.mount(g, { setNote, track, onAvailable: showAiOption, mark: (list, fen) => Board.mark(list, fen),
    intro: routine ? routine.say : "",
    ...(story ? { story: 3, onLogin: () => { window.scrollTo(0, 0); go(openAccount); } } : {}),
    // Asking in the middle of a walkthrough closes it; the board keeps that step's drawings.
    onAsk: () => {
      if (!g.walk) return;
      const step = g.walk.steps[g.walk.index];
      closeWalk(g);
      redrawAids(g, [...new Set([...activeLayers(g), ...step.layers])]);
    } });
  if (!rival && !routine && !spar && !from) wireLevelPicker("game", () => {
    // Before your first move the game simply restarts at the new level;
    // later on, it applies from the next game.
    if (g.moves.filter((_, i) => (i % 2 === 0) === (g.me === "w")).length === 0) return showCoachGame(g.me);
    const mode = document.getElementById("game-level-mode");
    if (mode) mode.innerHTML = `Saved: the next game is at ${coachLevel()} Elo. <button class="link" id="game-level-now">Start it now</button>`;
    const now = document.getElementById("game-level-now");
    if (now) now.onclick = () => showCoachGame(g.me);
  });
  coachGameDock(g);
  // The routine's game starts from the first move: you play the opening line you just
  // practised yourself, and the coach answers with the line's moves while you follow it.
  if (routine && routine.start) g.book = routine.start.moves;
  if (!left && (spar || from)) for (const uci of (spar || from).moves) coachGamePlay(g, uci);
  if (left) {
    left.moves.forEach((uci, i) => { g.setup = i < left.moves.length - 1; coachGamePlay(g, uci); });
    if (g.chess.turn() === me) g.lastSan = g.chess.history().pop();
  }
  if (g.clock) { clockDraw(g); clockStart(g); }
  coachGameTurn(g);
}

// The line's next move for the coach, while the game still follows the line.
function bookMove(g) {
  const book = g.book, n = g.moves.length;
  if (!book || n >= book.length || g.moves.some((u, i) => u !== book[i])) return null;
  const m = g.chess.moves({ verbose: true }).find((x) => x.from + x.to + (x.promotion || "") === book[n]);
  return m ? { mv: book[n], san: m.san } : null;
}

const coachGameLive = (g) => state.coachGame === g && document.getElementById("note");

// The coach's level: one you set yourself (saved.fixed), or the one that
// follows your results (saved.next, moved after every game).
const LEVEL_MIN = 600, LEVEL_MAX = 2200, LEVEL_STEP = 50;
function coachLevel(profile) {
  const saved = loadCoach();
  return Math.round(saved.fixed || saved.next || (profile || buildProfile(state.games, [], "")).rating);
}
function levelPicker(prefix, elo) {
  const fixed = Boolean(loadCoach().fixed);
  const v = Math.max(LEVEL_MIN, Math.min(LEVEL_MAX, Math.round(elo / LEVEL_STEP) * LEVEL_STEP));
  return `<div class="level-pick">
      <label for="${prefix}-level"><span>Coach strength</span> <b id="${prefix}-level-out">${v} Elo</b></label>
      <input type="range" id="${prefix}-level" min="${LEVEL_MIN}" max="${LEVEL_MAX}" step="${LEVEL_STEP}" value="${v}">
      <div class="level-ends"><span>${LEVEL_MIN} beginner</span><span>${LEVEL_MAX} expert</span></div>
      <p class="muted level-mode" id="${prefix}-level-mode">${fixed
        ? `<button class="link" id="${prefix}-level-auto">Back to automatic</button>`
        : ""}</p>
    </div>`;
}
// Wires a picker; onPick(elo) runs when a level is chosen.
function wireLevelPicker(prefix, onPick) {
  const input = document.getElementById(`${prefix}-level`);
  const out = document.getElementById(`${prefix}-level-out`);
  if (!input) return;
  input.oninput = () => { out.textContent = `${input.value} Elo`; };
  input.onchange = () => {
    const elo = Number(input.value);
    saveCoach({ ...loadCoach(), fixed: elo });
    track("coach-level-set");
    onPick(elo);
  };
  const auto = document.getElementById(`${prefix}-level-auto`);
  if (auto) auto.onclick = () => {
    const saved = loadCoach();
    delete saved.fixed;
    saveCoach(saved);
    onPick(null);
  };
}

// The switch for the visual aids beside the captured pieces, and under the board the drawings one by one.
function aidBar(g) {
  const bar = document.getElementById("aid-bar"), seat = document.getElementById("aid-switch");
  if (!bar || !seat) return;
  // The same switch as in puzzles: on, the drawings show after every move;
  // off, only at crucial moments.
  const on = puzzleAidsOn(), shown = activeLayers(g);
  seat.innerHTML = aidsSwitch("coach-aids-toggle", on, "crucial moments only");
  bar.innerHTML = on || g.crucial ? AID_LAYERS.map((l) =>
    `<button class="aid-pill${shown.includes(l.id) ? " on" : ""}" data-aid="${l.id}" title="${esc(l.tip)}" aria-pressed="${shown.includes(l.id)}">${esc(l.name)}</button>`).join("") : "";
  document.getElementById("coach-aids-toggle").onclick = () => {
    writeJson(PUZZLE_AIDS_KEY, !puzzleAidsOn());
    aidBar(g);
    if (!g.walk) redrawAids(g);
  };
  for (const b of bar.querySelectorAll("[data-aid]")) {
    b.onclick = () => {
      const id = b.dataset.aid;
      if (activeLayers(g).includes(id)) {
        g.layers = g.layers.filter((x) => x !== id);
        if (g.crucial && g.crucial.hintLayers) g.crucial.hintLayers = g.crucial.hintLayers.filter((x) => x !== id);
      } else g.layers = [...g.layers, id];
      try { localStorage.setItem(AIDS_KEY, JSON.stringify(g.layers)); } catch (err) { /* a convenience only */ }
      aidBar(g);
      if (!g.walk) redrawAids(g);
    };
  }
}

// The aids, the "Show:" buttons and "Give a hint" belong to crucial
// moments only; the rest of the game is a clean board.
function syncAidControls(g) {
  const bar = document.getElementById("aid-bar");
  if (bar) {
    bar.hidden = false;
    const sig = `${puzzleAidsOn()}|${Boolean(g.crucial)}|${activeLayers(g).join()}`;
    if (bar.dataset.sig !== sig) { bar.dataset.sig = sig; aidBar(g); }
  }
  // The hint is there on every move of yours; a mini-boss gives none.
  const hint = document.getElementById("coach-hint");
  if (hint) hint.hidden = Boolean(g.alertOnly || g.noHelp);
}

// "Give a hint" on a move without an alert: Stockfish's three best moves, shown as a circle
// around the piece each one is played with (Sebastian, 2026-12-31: "it circles the top three
// like what pieces to move"). Where the moves go stays yours to find. A move that is clearly
// worse than the best one is left out, and two moves of one piece make one circle.
const HINT_NODES = 120000, HINT_GAP = 150;
async function hintTop(g) {
  const fen = g.chess.fen();
  if (g.top && g.top.fen === fen) { if (g.top.say) setNote(g.top.say); return; }
  g.top = { fen, squares: [] };
  const button = document.getElementById("coach-hint");
  if (button) button.disabled = true;
  setNote("Looking for the best moves…");
  let lines = [];
  try {
    const engine = state.hintEngine || (state.hintEngine = new core.Engine(60000));
    lines = await engine.lines(fen, HINT_NODES, 3);
  } catch (err) { lines = []; }
  if (button && button.isConnected) button.disabled = false;
  if (!coachGameLive(g) || g.over || g.chess.fen() !== fen) return;
  if (!lines.length) { g.top = null; setNote("No hint this time: the engine did not answer. Try again."); return; }
  const sign = g.me === "w" ? 1 : -1;
  const good = lines.filter((l) => sign * (lines[0].cp - l.cp) <= HINT_GAP);
  const squares = [...new Set(good.map((l) => l.pv[0].slice(0, 2)))];
  const count = ["", "one", "two", "three"], n = good.length, k = squares.length;
  const say = n === 1 ? "Only one move is good here. It is played with the circled piece."
    : k === 1 ? `The ${count[n]} best moves are all played with the circled piece.`
    : `The ${count[n]} best moves are played with these ${count[k]} pieces.`;
  g.top = { fen, squares, say };
  setNote(say);
  if (!g.walk) redrawAids(g);
}

function redrawAids(g, layers = activeLayers(g), extra = {}) {
  const wrap = document.getElementById("coach-wrap");
  if (!wrap) return;
  syncAidControls(g);
  const top = g.view == null && g.top && g.top.squares.length && g.top.fen === g.chess.fen() ? g.top.squares : null;
  if (top) extra = { ...extra, pieces: top };
  if (g.view != null || !g.insight || !(g.crucial || puzzleAidsOn())) {
    clearAids(wrap);
    if (top) drawAids(wrap, g.insight || {}, g.me === "b", [], extra);
    return;
  }
  // Once you asked for help at a crucial moment, the piece to move stays marked.
  if (g.crucial && g.crucial.hinted && !extra.answer) extra = { ...extra, piece: g.crucial.answer.slice(0, 2) };
  drawAids(wrap, g.insight, g.me === "b", layers, extra);
}

/** A button beside your thumb that ends something: it asks back first, for a few seconds. A double tap counts as one. */
function askTwice(button, question, act) {
  const label = button.textContent;
  let since = 0, timer = null;
  button.onclick = () => {
    if (since) { if (Date.now() - since > 350) { clearTimeout(timer); act(); } return; }
    since = Date.now();
    button.classList.add("sure"); button.textContent = question;
    timer = setTimeout(() => { since = 0; button.classList.remove("sure"); button.textContent = label; }, 4000);
  };
}

function coachGameDock(g) {
  const dock = document.getElementById("dock");
  if (!dock) return;
  dock.innerHTML = `<div class="pair">
      <button class="btn quiet" id="coach-resign">Resign</button>
      <button class="btn quiet" id="coach-hint" hidden>Give a hint</button></div>`;
  const goal = g.from && g.from.goal, resign = document.getElementById("coach-resign");
  // A middlegame is not resigned: "Skip" brings the next board.
  if (goal) { resign.textContent = "Skip"; resign.onclick = () => { if (state.coachGame !== g) return; g.over = true; aiCoach.finish(g); state.coachGame = null; midStart(goal, goal.i + 1, () => !state.coachGame); }; }
  else askTwice(resign, "Really resign?", () => { if (!g.over) coachGameEnd(g, 0, "You resigned."); });
  document.getElementById("coach-hint").onclick = () => {
    if (g.over || g.busy || g.chess.turn() !== g.me) return;
    if (!g.crucial) { hintTop(g); return; }
    if (!g.insight) return;
    if (g.moment) setNote(g.moment.hint);
    if (g.crucial) { g.crucial.hinted = true; g.crucial.hintLayers = hintLayers(g); }
    showWalk(g, 0, true);
  };
}

// You gave checkmate: the beaten king tips over on the board, then the
// position shows again. The Options "Drop-in animation: Gentle" keeps it still.
function mateBanner(wrap, fen) {
  if (!wrap) return;
  const old = wrap.querySelector(".finale-banner");
  if (old) old.remove();
  const loser = fen.split(" ")[1];
  const el = finaleBanner(wrap, { headline: "Checkmate!", line: loser === "b" ? "1–0" : "0–1", king: PIECES[loser === "w" ? "K" : "k"] });
  el.classList.add("mate");
  setTimeout(() => { if (el.isConnected) el.classList.add("out"); }, 2800);
  setTimeout(() => el.remove(), 3300);
}

function coachGameFinished(g) {
  const c = g.chess;
  if (!c.isGameOver()) return false;
  const mated = c.isCheckmate();
  const loser = c.turn();
  if (mated && loser !== g.me) mateBanner(document.getElementById("coach-wrap"), c.fen());
  if (mated) coachGameEnd(g, loser === g.me ? 0 : 1, loser === g.me ? `Checkmate. ${g.who} wins.` : "Checkmate. You win!");
  else coachGameEnd(g, 0.5, c.isStalemate() ? "Stalemate: a draw." : "A draw.");
  return true;
}

async function coachGameTurn(g) {
  if (!coachGameLive(g) || g.over || coachGameFinished(g)) return;
  const fen = g.chess.fen();
  g.insight = null;
  g.crucial = null;
  if (g.said > 0) g.said -= 1; else closeWalk(g);
  if (!g.noHelp) redrawAids(g);
  if (g.chess.turn() !== g.me) {
    Board.show({ fen, legal: [], interactive: false, last: g.last });
    setNote(`${g.who} is thinking…`);
    const started = Date.now();
    let reply;
    try {
      reply = g.quest ? await questMove(g)
        : bookMove(g) || sparReply(g) || await ask({ cmd: "coach_move", moves: g.moves, elo: g.elo, profile: g.profile, steer_rate: 0.35 });
    } catch (err) {
      if (coachGameLive(g)) setNote(`The engine could not start: ${err.message}`);
      return;
    }
    if (!coachGameLive(g) || g.over) return;
    if (g.clock) await clockThink(g, started); else await wait(250);
    if (!coachGameLive(g) || g.over) return;
    coachGamePlay(g, reply.mv);
    Board.show({ fen: g.chess.fen(), legal: [], interactive: false, last: g.last });
    if (coachGameFinished(g)) return;
    setNote(`${g.who} played ${reply.san}${reply.seen ? `, as in ${reply.seen}` : ""}.${g.noHelp ? "" : " Looking at the position…"}`);
    g.lastSan = reply.san;
  }
  // A middlegame is played until you are winning: looked at after each of their moves.
  if (g.from && g.from.goal && g.moves.length > g.preset && await midCheck(g)) return;
  // A mini-boss: an alert says that something is there, and that is all. No
  // drawings, no hint, and whatever you play stands.
  if (g.alertOnly) {
    let seen = null;
    try { seen = await ask({ cmd: "insight", moves: g.moves, depth: 4 }); } catch (err) { seen = null; }
    if (!coachGameLive(g)) return;
    const wrap = document.getElementById("coach-wrap");
    const your = g.lastSan ? `${g.who} played ${g.lastSan}. Your move.` : "Your move.";
    if (seen && alertWorthy(seen.crucial)) {
      const c = seen.crucial;
      if (g.stretch) {
        if (wrap) { wrap.classList.add("moment"); wrap.classList.toggle("attack", c.kind === "chance"); }
        setNote(`${c.kind === "chance" ? "⚔ Attacking chance." : "Still a crucial moment."} ${c.headline}`);
      } else {
        g.crucial = { kind: c.kind, headline: c.headline };
        await crucialAlarm(g);
        g.crucial = null;
        if (!coachGameLive(g)) return;
      }
      g.stretch = true;
    } else {
      g.stretch = false;
      if (wrap) wrap.classList.remove("moment", "attack");
      setNote(your);
    }
    Board.show({ fen: g.chess.fen(), legal: core.legalMoves(g.chess.fen()), interactive: true, last: g.last });
    yourMove(g);
    return;
  }
  // A boss: no alerts, no drawings, nothing. Just your move.
  if (g.noHelp) {
    Board.show({ fen: g.chess.fen(), legal: core.legalMoves(g.chess.fen()), interactive: true, last: g.last });
    setNote(g.lastSan ? `${g.who} played ${g.lastSan}. Your move.` : "Your move.");
    yourMove(g);
    return;
  }
  // Your move: what is going on, and is this a puzzle moment or a crucial moment?
  let moment = null, insight = null;
  try {
    [moment, insight] = await Promise.all([
      ask({ cmd: "moment", moves: g.moves, profile: g.profile, depth: 4 }).catch(() => null),
      ask({ cmd: "insight", moves: g.moves, depth: 4 }).catch(() => null),
    ]);
  } catch (err) { /* play on without aids */ }
  if (!coachGameLive(g)) return;
  g.insight = insight;
  g.moment = moment || null;
  const legal = core.legalMoves(g.chess.fen());
  if (g.moment) {
    g.crucial = { answer: g.moment.solution, tries: 0, kind: "moment", headline: "ALERT!" };
    if (g.stretch) {
      // Still inside an alert stretch: keep the red border, no new banner.
      const wrap = document.getElementById("coach-wrap");
      if (wrap) wrap.classList.add("moment");
      setNote(`Still on alert: find the best move. "Give a hint" helps.`);
    } else puzzleMoment(g);
    redrawAids(g);
    g.stretch = true;
  } else if (insight && alertWorthy(insight.crucial)) {
    g.crucial = { answer: insight.crucial.answer_uci, answerSan: insight.crucial.answer_san, tries: 0,
      kind: insight.crucial.kind, headline: insight.crucial.headline, motif: insight.crucial.motif };
    g.crucials += 1;
    if (g.stretch) {
      // Still inside a crucial stretch: no new alarm, just the red border
      // and the drawings. "Give a hint" is there if you want it.
      const wrap = document.getElementById("coach-wrap");
      if (wrap) { wrap.classList.add("moment"); wrap.classList.toggle("attack", g.crucial.kind === "chance"); }
      redrawAids(g);
      setNote(`${g.crucial.kind === "chance" ? "⚔ Attacking chance." : "Still a crucial moment."} ${g.crucial.headline}`);
    } else {
      await crucialAlarm(g);
      if (!coachGameLive(g)) return;
      showWalk(g, 0);
    }
    g.stretch = true;
  } else {
    // Praise only what took several steps: a run of alerted moves, or a tactic
    // that plays out over several moves.
    const earned = g.streak && (g.streak.length > 1
      || g.streak.some((x) => PRAISE_TACTICS.has(x.motif)));
    if (g.stretch && earned) {
      const moves = g.streak.map((x) => x.san);
      const list = moves.length === 1 ? moves[0] : `${moves.slice(0, -1).join(", ")} and ${moves[moves.length - 1]}`;
      const allFirst = g.streak.every((x) => x.firstTry);
      momentOver(g, true, `${list}${allFirst ? (moves.length > 1 ? ", all on the first try," : " on the first try") : ""}`,
        g.streak[0].kind, moves.length > 1);
    }
    g.streak = [];
    g.stretch = false;
    const calmWrap = document.getElementById("coach-wrap");
    if (calmWrap) calmWrap.classList.remove("moment", "attack");
    redrawAids(g);
    setNote(g.lastSan ? `${g.who} played ${g.lastSan}. ${habitAsk(g) || "Your move."}` : "Your move.");
    aiCoach.maybeTip(g, insight);
  }
  Board.show({ fen: g.chess.fen(), legal, interactive: true, last: g.last });
  yourMove(g);
}

function coachGamePlay(g, uci) {
  if (g.view != null) coachView(g, null);
  const mover = g.chess.turn();
  g.plies.push(asPly(g.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined })));
  if (g.clock) clockPress(g, mover);
  g.moves.push(uci);
  g.last = squaresOf(uci);
  if (g.setup) return;               // on the way to the position of a game that was left
  keepOpenGame(g);
  coachMovesList(g);
  // The level card belongs to the start of the game: it goes with your first move.
  if (!g.quest && g.moves.some((_, i) => i >= (g.preset || 0) && (i % 2 === 0) === (g.me === "w"))) {
    const prompt = document.getElementById("prompt");
    if (prompt) prompt.remove();
  }
  aiCoach.moved(g);
}
// Your move. While you think Stockfish looks at the game so far, so that the review is there when it is over.
async function yourMove(g) {
  g.busy = false;
  if (g.looking || g.moves.length < 4 || (g.from && g.from.goal) || (navigator.connection && navigator.connection.saveData)) return;
  g.looking = true;
  try {
    await core.lookAtGame(g.plies.slice(), g.me, (jobs, work) => Promise.allSettled([work(state.engine)]), SPEEDS.fast,
      { looks: g.looks, signal: { get aborted() { return g.over || !coachGameLive(g); } } });
    g.looking = false;
  } catch (err) { /* over, or no Stockfish in this browser: the review sees to it */ }
}

// The moves so far, beside the board. Tap one (or use ◀ ▶ and the arrow keys)
// to look at that position; "Back to the game" returns to play.
function coachMovesList(g) {
  const box = document.getElementById("coach-moves");
  if (!box || state.coachGame !== g) return;
  const sans = g.chess.history();
  if (!sans.length) { box.innerHTML = ""; return; }
  const at = g.view ?? sans.length;
  let rows = "";
  for (let i = 0; i < sans.length; i += 2) {
    rows += `<span class="cm-no">${i / 2 + 1}.</span>` + [i, i + 1].map((j) => (j < sans.length
      ? `<button class="cm-mv${j + 1 === at ? " on" : ""}" data-ply="${j + 1}">${esc(sans[j])}</button>` : "<span></span>")).join("");
  }
  box.innerHTML = `<div class="card coach-moves"><p class="eyebrow">Moves</p>
    <div class="cm-grid" id="cm-grid">${rows}</div>
    <div class="cm-nav"><button class="btn quiet" data-step="-1" aria-label="Previous move">◀</button>
      <button class="btn quiet" data-step="1" aria-label="Next move">▶</button>
      ${g.view != null ? '<button class="btn" id="cm-live">Back to the game</button>' : ""}</div></div>`;
  for (const b of box.querySelectorAll("[data-ply]")) b.onclick = () => coachView(g, Number(b.dataset.ply));
  for (const b of box.querySelectorAll("[data-step]")) b.onclick = () => coachView(g, (g.view ?? g.moves.length) + Number(b.dataset.step));
  const live = document.getElementById("cm-live");
  if (live) live.onclick = () => coachView(g, null);
  const grid = document.getElementById("cm-grid");
  const on = grid.querySelector(".on");
  if (on && g.view != null) on.scrollIntoView({ block: "nearest" });
  else grid.scrollTop = grid.scrollHeight;
}

function coachView(g, ply) {
  if (state.coachGame !== g) return;
  const wrap = document.getElementById("coach-wrap");
  const note = document.getElementById("note");
  if (ply == null || ply >= g.moves.length) {
    if (g.view == null) return;
    g.view = null;
    const fen = g.chess.fen(), mine = !g.over && !g.busy && g.chess.turn() === g.me;
    Board.show({ fen, legal: mine ? core.legalMoves(fen) : [], interactive: mine, last: g.last });
    if (note && g.liveNote != null) note.innerHTML = g.liveNote;
    redrawAids(g);
  } else {
    if (g.view == null && note) g.liveNote = note.innerHTML;
    g.view = Math.max(0, ply);
    const fen = core.fenAfter(new Chess().fen(), g.moves.slice(0, g.view));
    Board.show({ fen, legal: [], interactive: false, last: g.view ? squaresOf(g.moves[g.view - 1]) : null });
    if (wrap) clearAids(wrap);
    setNote(g.view ? `Looking back at move ${Math.ceil(g.view / 2)}${g.view % 2 ? "" : "…"}. Press "Back to the game" to play on.` : "The start position. Press \"Back to the game\" to play on.");
  }
  coachMovesList(g);
}

document.addEventListener("keydown", (e) => {
  const g = state.coachGame, by = arrowKey(e);
  if (!by || !g || !g.moves.length || !document.getElementById("coach-moves")) return;
  e.preventDefault();
  coachView(g, (g.view ?? g.moves.length) + by);
});

// A crucial moment: a red ring round the board (green for an attacking chance), no pop-up.
function crucialAlarm(g) {
  const wrap = document.getElementById("coach-wrap");
  if (wrap) { wrap.classList.add("moment"); wrap.classList.toggle("attack", g.crucial.kind === "chance"); }
  setNote(`${g.crucial.kind === "chance" ? "⚔ Attacking chance!" : "Watch out!"} ${g.crucial.headline}`);
  track(`coach-crucial-${g.crucial.kind}`);
  return Promise.resolve();
}

// Is anything drawn on the coach board's aids layer?
const aidsDrawn = () => {
  const svg = document.querySelector("#coach-wrap #aids");
  return Boolean(svg && [...svg.children].some((c) => c.tagName !== "defs" && c.childElementCount));
};

// The coach's step-by-step walkthrough, drawn on the board.
function showWalk(g, index, hint = false) {
  const box = document.getElementById("walk");
  if (!box || !g.insight) return;
  const steps = walkthrough(g.insight, g.me);
  g.walk = { steps, index: Math.max(0, Math.min(index, steps.length - 1)) };
  const step = steps[g.walk.index];
  const prompt = document.getElementById("prompt");
  if (prompt) prompt.hidden = true;
  const left = g.crucial ? crucialTries() - g.crucial.tries : null;
  g.said = 0;
  // The coach says each step himself: his portrait, his words in a speech bubble.
  coachCard(g, `<div class="card walk walk-coach"><div class="walk-top">
      <span class="q-face walk-face">${faceImg()}</span>
      <div class="walk-head"><p class="eyebrow">${g.crucial ? "Crucial moment · " : ""}step ${g.walk.index + 1} of ${steps.length}</p>
      <h2>${esc(step.title)}</h2></div></div>
      <div class="body">
      <p class="walk-say">${esc(step.text)}</p>
      ${g.crucial && g.walk.index === steps.length - 1 ? (crucialTries() === 1 ? `<p class="muted">One try: the game goes on after your move.</p>` : `<p class="muted">${left} ${left === 1 ? "try" : "tries"} left.</p>`) : ""}
      <div class="walk-dots">${steps.map((s, i) => `<button class="walk-dot${i === g.walk.index ? " on" : ""}" data-step="${i}" aria-label="Step ${i + 1}"></button>`).join("")}</div>
      <div class="pair">
        <button class="btn quiet" id="walk-back" ${g.walk.index === 0 ? "disabled" : ""}>Back</button>
        ${g.walk.index < steps.length - 1 ? `<button class="btn" id="walk-next">Next</button>`
          : `<button class="btn" id="walk-close">I'm ready to move</button>`}
      </div>
      ${g.walk.index === steps.length - 1 && step.answer ? `<button class="btn secondary spaced" id="walk-answer">Show me the move</button>` : ""}
    </div></div>`);
  // Opened by "Give a hint": the board shows the whole hint first; stepping
  // through the card then shows one thing at a time.
  redrawAids(g, hint ? [...new Set([...activeLayers(g), ...step.layers])] : step.layers);
  // A step with nothing of its own to draw (nothing loose, no checks or captures)
  // never leaves the board bare: it shows the visual aids switched on as well.
  if (!aidsDrawn()) redrawAids(g, [...new Set([...activeLayers(g), ...step.layers])]);
  document.getElementById("walk-back").onclick = () => showWalk(g, g.walk.index - 1);
  const next = document.getElementById("walk-next");
  if (next) next.onclick = () => showWalk(g, g.walk.index + 1);
  const close = document.getElementById("walk-close");
  if (close) close.onclick = () => { closeWalk(g); redrawAids(g, [...new Set([...activeLayers(g), ...step.layers])]); setNote("Your move. Take your time."); };
  const answer = document.getElementById("walk-answer");
  if (answer) answer.onclick = () => revealAnswer(g, "");
  for (const d of box.querySelectorAll("[data-step]")) d.onclick = () => showWalk(g, Number(d.dataset.step));
}

// The coach's card in the side panel (walkthrough steps, or a word of his own).
// The AI chat joins it while it is open (one coach, one card): take it out
// before the card is drawn again, put it back in at the bottom after.
function coachCard(g, html) {
  const box = document.getElementById("walk");
  if (!box) return;
  const ask = document.getElementById("ai-coach");
  if (ask && box.contains(ask)) box.after(ask);
  box.innerHTML = html;
  if (ask) { box.querySelector(".walk-coach .body").append(ask); aiCoach.walking(g, true); }
}

// The coach says one thing: no steps, no buttons. `hold` = turns it stays for.
function coachSay(g, text, hold = 0) {
  if (g.walk) return;
  coachCard(g, `<div class="card walk walk-coach coach-says"><div class="walk-top">
      <span class="q-face walk-face">${faceImg()}</span></div>
      <div class="body"><p class="walk-say">${esc(text)}</p></div></div>`);
  g.said = hold;
}

function closeWalk(g) {
  g.walk = null;
  g.said = 0;
  const box = document.getElementById("walk");
  const ask = document.getElementById("ai-coach");
  if (box && ask && box.contains(ask)) box.after(ask);
  if (box) box.innerHTML = "";
  aiCoach.walking(g, false);
}

function revealAnswer(g, lead) {
  if (!g.crucial) return;
  g.crucial.revealed = true;
  const san = core.sanOf(g.chess.fen(), g.crucial.answer);
  closeWalk(g);
  redrawAids(g, activeLayers(g), { answer: g.crucial.answer });
  Board.show({ fen: g.chess.fen(), legal: [g.crucial.answer], interactive: true, last: g.last });
  setNote(`${lead ? lead + " " : ""}The move is ${san} (green arrow). Play it to go on.`);
}

// The announcement: a red ring round the board, and the coach says so.
function puzzleMoment(g) {
  const wrap = document.getElementById("coach-wrap");
  if (!wrap) return;
  wrap.classList.add("moment");
  coachSay(g, `Watch out! You've seen this idea before: a ${MOTIF[g.moment.motif] || "tactic"}.`);
  setNote(`Find the best move.${crucialTries() > 1 ? ` ${crucialTries()} tries.` : ""}`);
  track("coach-moment");
}

function momentOver(g, solved, san) {
  const wrap = document.getElementById("coach-wrap");
  if (wrap) wrap.classList.remove("moment", "attack");
  // No praise banner (Sebastian, 2026-12-13): the soft glow on the board is enough.
  if (solved) { Board.react("good"); return; }
  // Missed: the coach says what it was, until your next move.
  closeWalk(g);
  coachSay(g, `Missed it. The move was ${san}. It's in the review after the game.`, 2);
}

async function coachGameMove(uci) {
  const g = state.coachGame;
  if (!g || g.busy || g.over) return;
  g.busy = true;
  const before = g.chess.fen();
  const crucial = g.crucial;
  // A challenger's opening condition: your moves of the line, as you learned them.
  if (g.req && !g.req.failed && g.moves.length < g.req.plies) {
    if (uci !== g.req.moves[g.moves.length]) { g.req.failed = true; questCond("open", false); }
    else if (g.moves.length + 2 >= g.req.plies) questCond("open", true);
  }
  if (crucial && !crucial.revealed) {
    // Check the move before it counts: a wrong one is taken back (three tries).
    let good = uci === crucial.answer;
    if (!good && crucial.rejected && crucial.rejected.includes(uci)) {
      // Played a second time: it is your game, so the move stands.
      if (crucial.kind === "moment") g.missed += 1;
      g.moment = null;
      g.crucial = null;
      g.streak = [];
      closeWalk(g);
      const wrap = document.getElementById("coach-wrap");
      if (wrap) wrap.classList.remove("moment", "attack");
      coachGamePlay(g, uci);
      Board.show({ fen: g.chess.fen(), legal: [], interactive: false, last: g.last });
      redrawAids(g);
      setNote(`${core.sanOf(before, uci)} it is. The coach would have played ${core.sanOf(before, crucial.answer)}.`);
      track("coach-insist");
      await wait(900);
      return coachGameTurn(g);
    }
    if (!good) {
      Board.show({ fen: core.fenAfter(before, [uci]), legal: [], interactive: false, last: squaresOf(uci) });
      setNote("Checking your move…");
      try {
        const r = await ask({ cmd: "check_moment", moves: g.moves, solution: crucial.answer, played: uci });
        good = Boolean(r.solved);
      } catch (err) { good = true; }
      if (!coachGameLive(g)) return;
    }
    if (!good) {
      crucial.tries += 1;
      Board.react("bad");
      const san = core.sanOf(before, uci);
      if (crucialTries() === 1) {
        // One try: the move stands, and the coach shows what was better.
        if (crucial.kind === "moment") g.missed += 1;
        g.moment = null;
        g.crucial = null;
        coachGamePlay(g, uci);
        Board.show({ fen: g.chess.fen(), legal: [], interactive: false, last: g.last });
        momentOver(g, false, core.sanOf(before, crucial.answer), crucial.kind);
        await wait(1600);
        return coachGameTurn(g);
      }
      if (crucial.tries >= crucialTries()) {
        g.busy = false;
        if (crucial.kind === "moment") g.missed += 1;
        return revealAnswer(g, `${san} isn't it, and that was your last try.`);
      }
      const left = crucialTries() - crucial.tries;
      await wait(450);
      if (!coachGameLive(g)) return;
      Board.show({ fen: before, legal: core.legalMoves(before), interactive: true, last: g.last });
      crucial.rejected = [...(crucial.rejected || []), uci];
      setNote(`${san} doesn't work here and is taken back: ${left} ${left === 1 ? "try" : "tries"} left. Play it again to keep it.`);
      g.busy = false;
      return;
    }
    const firstTry = crucial.tries === 0;
    if (crucial.kind === "moment") { g.found += 1; g.remembered.push(g.moment.puzzle_id); } else g.spotted += 1;
    g.moment = null;
    g.crucial = null;
    coachGamePlay(g, uci);
    Board.show({ fen: g.chess.fen(), legal: [], interactive: false, last: g.last });
    // In a stretch of alerts the praise waits for the end of the sequence.
    g.streak = g.streak || [];
    g.streak.push({ san: core.sanOf(before, uci), firstTry, kind: crucial.kind, motif: crucial.motif });
    Board.react("good");
    setNote(uci === crucial.answer || !crucial.answerSan ? `${core.sanOf(before, uci)}: good.`
      : `${core.sanOf(before, uci)}: good, that works too. ${crucial.answerSan} was even stronger.`);
    await wait(900);
    return coachGameTurn(g);
  }
  if (crucial && crucial.revealed) {
    g.moment = null;
    g.crucial = null;
    momentOver(g, false, core.sanOf(before, uci), crucial.kind);
  }
  coachGamePlay(g, uci);
  Board.show({ fen: g.chess.fen(), legal: [], interactive: false, last: g.last });
  coachGameTurn(g);
}

// Your key moments of a reviewed game as small boards: your move in red, the better one in green.
// A tap opens the review at that move (`open`).
const keyMoments = (review, me) => boardRow(review.key_moments.map((i) => review.moves[i]).map((m) => ({ fen: m.fen_before, side: me,
  marks: [[m.uci, WRONG], [sanToUci(m.fen_before, m.best_san || ""), MINE]].filter(([uci]) => uci).map(([uci, color]) => ({ uci, color })),
  word: `<b>${esc(m.number)} ${esc(m.san)}</b>${rich(core.slipOf(m, review.moves[m.ply + 1], true).allows)}`, act: `data-moment="${m.ply}"` })), true);
function wireMoments(box, open) {
  for (const b of box.querySelectorAll("[data-moment]")) b.onclick = () => open(Number(b.dataset.moment) + 1);
}

async function coachGameEnd(g, score, how) {
  if (g.over) return;
  if (g.from && g.from.goal) return midOver(g, score === 1, how);
  g.over = true;
  keepOpenGame(g);
  if (g.clock) clockStop(g);
  g.busy = true;
  aiCoach.finish(g);
  // Kept in "Your games" on the Coach menu, to review and to cut puzzles from.
  const kept = g.from && g.moves.length <= g.preset ? null : own.saveCoachGame({ me: g.me, elo: g.elo, score, moves: g.moves, who: g.quest ? g.quest.who.name : g.spar ? g.spar.title || "Sparring" : g.from ? "From your game" : "" });
  if (g.quest) return questGameEnd(g, score, how, kept && kept.id);
  Board.show({ fen: g.chess.fen(), legal: [], interactive: false, last: g.last });
  const wrap = document.getElementById("coach-wrap");
  if (wrap) wrap.classList.remove("moment", "attack");
  const prompt = document.getElementById("prompt");
  if (prompt) prompt.remove();
  setNote(how);
  const result = document.getElementById("result");
  const last = g.routine ? g.routine.over(score, g.chess.fen(), g.me) : "";
  result.innerHTML = (last ? `<div class="course-coach routine-say"><div class="course-who">${routineFace()}</div><p class="walk-say">${esc(last)}</p></div>` : "")
    + `<div class="verdict ${score === 1 ? "success" : score === 0.5 ? "info" : "warning"}"><strong>${esc(how)}</strong>
    ${g.found + g.missed ? ` Alerts: ${g.found} found, ${g.missed} missed.` : ""}
    ${g.crucials ? ` Crucial moments: ${g.spotted} of ${g.crucials} handled.` : ""}</div>
    ${g.spar && g.spar.after ? `<div id="spar-after"></div>` : ""}
    <p class="muted" id="review-wait">The coach is going over your moves…</p>`;
  // A game from an opening's page: where it left the book.
  if (g.spar && g.spar.after) try { g.spar.after(document.getElementById("spar-after"), { moves: g.moves.slice(), score }); } catch (err) { /* the game's own result stays */ }
  // With the coach card on screen, the routine's last word goes in his bubble there.
  if (last && aiCoach.say(g, last)) result.querySelector(".routine-say").remove();
  document.getElementById("dock").innerHTML = `<div class="pair">
      <button class="btn quiet" id="coach-strategy">${g.from ? g.from.backLabel || "Back to the review" : g.spar && g.spar.home ? esc(g.spar.home.label) : "Coach menu"}</button>
      <button class="btn" id="coach-again">${g.from ? "Try again" : "Play again"}</button></div>`;
  const again = () => (g.from ? showCoachGame(null, null, null, null, g.from) : g.spar ? showCoachGame(null, null, null, { ...g.spar }) : showCoachGame());
  document.getElementById("coach-again").onclick = () => { window.scrollTo(0, 0); again(); };
  document.getElementById("coach-strategy").onclick = () => { window.scrollTo(0, 0);
    if (g.from) { state.coachGame = null; g.from.back(); } else if (g.spar && g.spar.home) { state.coachGame = null; g.spar.home.go(); } else showCoachSetup(); };
  if (g.routine) {
    document.getElementById("dock").innerHTML = `<div><button class="btn" id="routine-done">Done</button></div>`;
    document.getElementById("routine-done").onclick = routineDone;
    routineInView(document.querySelector("#result .walk-say") || document.querySelector("#ai-coach .ai-log"));
  }
  track(`coach-game-${score === 1 ? "win" : score === 0.5 ? "draw" : "loss"}`);

  let profile = g.profile;
  // A game from a review position does not move the coach's level.
  if (!g.from) try {
    const rec = await ask({ cmd: "record_game", profile, engine_elo: g.elo, score,
      moments_found: g.found, moments_missed: g.missed, remembered: g.remembered });
    profile = rec.profile;
    saveCoach({ ...loadCoach(), next: rec.next_level });
  } catch (err) { /* keep the old level */ }
  let review = null;
  if (g.moves.length >= 2) {
    try {
      review = await reviewOf(g.plies, g.me, { looks: g.looks, keep: kept && kept.id });
      profile = learnFrom(profile, review.themes);
    } catch (err) { review = null; }
  }
  rememberProfile(profile);
  if (state.coachGame !== g) return;
  const waitEl = document.getElementById("review-wait");
  if (waitEl) waitEl.remove();
  const fixedLevel = loadCoach().fixed;
  const next = fixedLevel ? null : loadCoach().next;
  let html = g.from ? "" : fixedLevel ? `<p class="muted">Next game: level ${fixedLevel}.</p>` : next ? `<p class="muted">Next game: level ${next}${next > g.elo ? ", a little stronger" : next < g.elo ? ", a little easier" : ""}.</p>` : "";
  if (review) {
    html += `<div class="card"><p class="eyebrow">Review</p><h2>Accuracy ${review.accuracy}%</h2>
      ${slipLine(review)}
      ${keyMoments(review, g.me) || "<p>No real mistakes in this game. Well played.</p>"}
      ${g.routine ? `<button class="btn" id="coach-full-review">Full game review ▶</button>` : ""}
      <button class="btn secondary" id="coach-make-puzzle">✂ Make a puzzle</button></div>`;
  } else if (g.moves.length >= 2) html += `<button class="btn secondary" id="coach-make-puzzle">✂ Make a puzzle</button>`;
  result.insertAdjacentHTML("beforeend", html);
  const open = (pick, at = null) => { window.scrollTo(0, 0);
    showGameReview({ moves: g.moves, me: g.me, title: g.spar ? `${g.spar.title || "Sparring"} · level ${g.elo}` : g.from ? `From your game · bot ${g.elo}` : `You vs the coach · level ${g.elo}`, review, looks: g.looks, back: again, backLabel: g.from ? "Try again" : "Play again",
      pick, source: `${g.spar ? g.spar.title || "Sparring" : g.from ? "From your game" : "Coach"} · level ${g.elo}`, gameId: kept ? kept.id : null, oppElo: g.elo, at }); };
  wireMoments(result, (at) => open(false, at));
  // The way into the review stands with the other buttons, in view on every screen (a routine has only "Done" there).
  const pair = review && !g.routine && document.querySelector("#dock .pair");
  if (pair) {
    pair.className = "trio";
    pair.querySelector("#coach-again").classList.add("quiet");
    pair.insertAdjacentHTML("beforeend", `<button class="btn" id="coach-full-review">Review ▶</button>`);
  }
  const full = document.getElementById("coach-full-review");
  if (full) full.onclick = () => open(false);
  const make = document.getElementById("coach-make-puzzle");
  if (make) make.onclick = () => open(true);
  state.coachGame = null;
}

// ------------------------------------------------------- full game review
// Move-by-move analysis of a whole game, for games against the coach and the
// games you loaded: a label on every move (best … blunder), an evaluation
// graph, accuracy for both sides, and the board with arrows and visual aids.
const CLASS_INFO = {
  best: { name: "Best", mark: "★", colour: "#5ebd6e" },
  good: { name: "Good", mark: "✓", colour: "#8fb98a" },
  inaccuracy: { name: "Inaccuracy", mark: "?!", colour: "#e6c84f" },
  mistake: { name: "Mistake", mark: "?", colour: "#e8913a" },
  blunder: { name: "Blunder", mark: "??", colour: "#dc5a55" },
};
const REVIEW_DEPTH = 8;            // of the site's own engine, where Stockfish does not run
const LINE_PACE = 850;             // milliseconds a move of a line that plays by itself
const CLASS_TIP = { best: "Best move", good: "Good move", inaccuracy: "Inaccuracy", mistake: "Mistake", blunder: "Blunder" };
const { SLIPS } = core;
/** How a move of a review is called and coloured: brilliant and tricky go before what the engine makes of it. */
const infoOf = (m) => GEMS[m.gem] || CLASS_INFO[m.class];
const COST_YOU = { mate: "checkmates", fork: "forks", pin: "pins", skewer: "skewers", discoveredAttack: "discovered checks", hangingPiece: "pieces that could be taken", promotion: "pawns that became a queen" };
// "2 blunders, 1 inaccuracy. What cost you most: forks (2 times).", without what there was none of.
function slipLine(review) {
  const counts = review.counts || {};
  const said = [["blunder", "blunders"], ["mistake", "mistakes"], ["inaccuracy", "inaccuracies"]]
    .filter(([one]) => counts[one]).map(([one, many]) => `${counts[one]} ${counts[one] === 1 ? one : many}`).join(", ");
  const [theme, n] = Object.entries(review.themes || {}).sort((a, b) => b[1] - a[1])[0] || [];
  return said ? `<p>${said}.${n > 1 && COST_YOU[theme] ? ` What cost you most: ${COST_YOU[theme]} (${n} times).` : ""}</p>` : "";
}

const asPly = (done) => ({ uci: done.from + done.to + (done.promotion || ""), san: done.san, before: done.before, after: done.after });
/** The moves of a game (UCI or SAN, from the starting position) as {uci, san, before, after}, up to one that is not legal. */
function pliesOf(moves) {
  const board = core.quickBoard(), plies = [];
  for (const m of moves) {
    let done = null;
    try {
      done = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)
        ? board.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] || "q" })
        : board.move(m);
    } catch (err) { break; }
    plies.push(asPly(done));
  }
  return plies;
}

/**
 * Stockfish looks at the moves of a game, both sides, with one engine per spare core (core.lookAtGame). What it
 * sees fills `looks`. `known` is the record of a loaded game. `gone()` tells that nobody waits for it any more.
 * Returns whether there was anything new to look at.
 */
async function lookAt(plies, me, { known = null, looks, onProgress, gone = () => false }) {
  const seen = () => looks.map((e) => e && e.budget).join();
  const was = seen();
  await core.lookAtGame(plies, me, withEngines, SPEEDS.fast, { known, looks, onProgress, signal: { get aborted() { return gone(); } } });
  return seen() !== was;
}
/** Keeps what was seen in a game on this device, so that its review opens at once the next time. */
const keepLooks = (id, looks) => (id && looks && state.store.saveLooks ? state.store.saveLooks(id, core.packLooks(looks)).catch(() => {}) : Promise.resolve());

/**
 * The review of a game: what `known` calls a mistake is one here too. What was seen is kept under `keep`, the id
 * of the game. Where Stockfish does not run, the site's own engine does the review.
 */
async function reviewOf(plies, me, { known = null, looks = [], keep = "", onProgress, gone = () => false }) {
  try {
    await lookAt(plies, me, { known, looks, onProgress, gone });
    keepLooks(keep, looks);
    return core.reviewFrom(plies, me, looks, known);
  } catch (err) {
    if (gone() || !plies.length) throw err;
    return core.reviewByOwn(plies, me, await ask({ cmd: "review", moves: plies.map((p) => p.uci), color: me === "w" ? "white" : "black",
      player: "you", depth: REVIEW_DEPTH, all_moves: true }), known);
  }
}

/**
 * Counts the inaccuracies in `games` that have no count yet (game.inaccuracies): from what the engine saw when the
 * game was analysed, or it looks again. `tell(done)` after every game; stops once `gone()`.
 */
async function countInaccuracies(games, tell, gone) {
  for (const [i, game] of games.entries()) {
    if (gone() || state.importing) return;
    if (!game.inaccuracies) {
      const plies = pliesOf(gameMoves(game).map((m) => m.san)), me = game.colour === "Black" ? "b" : "w";
      let looks = null;
      try { looks = state.store.looks && core.openLooks(await state.store.looks(game.id), plies.length); } catch (err) { /* looked at anew */ }
      if (!looks) {
        looks = [];
        try { await lookAt(plies, me, { known: game, looks, gone }); } catch (err) { return; }
        await keepLooks(game.id, looks);
      }
      game.inaccuracies = core.inaccuraciesIn(plies, game, looks);
      await keepGame(game);
    }
    tell(i + 1);
  }
}

/** What went wrong in a game against the coach makes him set you such problems more often, the latest games most. */
function learnFrom(profile, themes) {
  const weaknesses = { ...profile.weaknesses };
  for (const [theme, n] of Object.entries(themes || {})) for (let i = 0; i < n; i++) weaknesses[theme] = 0.8 * (weaknesses[theme] ?? 0.3) + 0.2;
  return { ...profile, weaknesses };
}

// Where the opening, the middlegame and the endgame of a game begin (the way Lichess
// divides a game): the middlegame once pieces have come off or a back rank has emptied,
// the endgame once six pieces or fewer are left beside the kings and pawns.
function reviewPhases(plies) {
  let mid = -1, end = -1;
  plies.forEach((p, k) => {
    const rows = p.before.split(" ")[0].split("/");
    const pieces = (rows.join("").match(/[nbrq]/gi) || []).length;
    const count = (row, re) => (row.match(re) || []).length;
    if (mid < 0 && (pieces <= 10 || count(rows[7], /[A-Z]/g) < 4 || count(rows[0], /[a-z]/g) < 4 || k >= 28)) mid = k;
    if (end < 0 && pieces <= 6) end = k;
  });
  if (end >= 0 && (mid < 0 || mid > end)) mid = end;
  const parts = [{ name: "Opening", from: 0 }];
  if (mid > 0 && mid !== end) parts.push({ name: "Middlegame", from: mid });
  if (end > 0) parts.push({ name: "Endgame", from: end });
  if (mid === 0 || end === 0) parts[0].name = end === 0 ? "Endgame" : "Middlegame";   // a game from a later position
  parts.forEach((part, n) => { part.to = n + 1 < parts.length ? parts[n + 1].from : plies.length; });
  return parts.filter((part) => part.to > part.from);
}
const phaseOf = (r, k) => { const part = r.phases.find((x) => k >= x.from && k < x.to); return part ? part.name : ""; };

/** The review of a game that is kept: what was seen in it before is read first, so that the page comes complete. */
async function openReview(game) {
  const here = view.firstElementChild, id = game.known ? game.known.id : game.gameId;
  let looks = null;
  try { looks = core.openLooks(await state.store.looks(id), pliesOf(game.moves).length); } catch (err) { /* looked at anew */ }
  if (view.firstElementChild !== here) return;
  window.scrollTo(0, 0);
  showGameReview({ ...game, looks });
}

// Opens the review: moves are UCI or SAN from the starting position; me is "w" or "b".
// `pick` opens it ready to cut a puzzle; `source` and `gameId` say where its puzzles are from.
async function showGameReview({ moves, me, title, review = null, back = null, backLabel = "Back", pick = false, source = "", gameId = null, at = null, oppElo = null, known = null, looks = null }) {
  state.puzzle = null;
  state.replay = null;
  state.coachGame = null;
  setNav("", { tries: ["review", gameId || (known && known.id) || moves.join(" ").slice(0, 200)] });
  Object.assign(document.getElementById("app").dataset, { view: "puzzle", layout: "review" });
  const flipped = me === "b";
  view.innerHTML = `<div class="puzzle game-review"><div class="stage">
    <div class="rv-top"><button class="btn quiet" id="rv-home"></button><p class="category">${esc(title)}</p></div>
    <div class="board-wrap" id="review-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    <div class="review-steps">
      <button class="btn quiet" id="rv-first" aria-label="First move">|◀</button>
      <button class="btn quiet" id="rv-prev" aria-label="Previous move">◀</button>
      <button class="btn quiet" id="rv-next" aria-label="Next move">▶</button>
      <button class="btn quiet" id="rv-last" aria-label="Last move">▶|</button>
    </div>
    </div><div class="side"><div class="scroll">
    <div id="rv-key"></div>
    <div id="rv-move"></div>
    <div class="aid-bar" id="aid-bar" role="group" aria-label="Visual aids"></div>
    <button class="btn secondary" id="rv-cut">✂ Make a puzzle</button>
    <div id="ai-coach"></div>
    <div class="card" id="rv-head"><p class="eyebrow">Game review</p><h2>Looking at every move…</h2>
      <div class="bar tall"><i id="rv-bar" style="width:3%"></i></div></div>
    <div id="rv-fair"></div>
    <div id="rv-list"></div>
    </div><div class="dock"><div id="dock"></div></div></div></div>`;
  Board.mount({ fen: new Chess().fen(), legal: [], flipped, last: null, interactive: false,
    onMove: (uci) => reviewTry(state.review, uci), onOther: (square) => reviewTakeBack(state.review, square) });
  track("game-review");

  const plies = pliesOf(moves);
  const page = cameFrom();
  const r = { plies, me, flipped, phases: reviewPhases(plies), open: 0, index: plies.length ? 1 : 0, review: null, insight: null, aids: true,
    layers: aidLayers(), pick: null, own: null, tried: new Map(), source: source || title, gameId, known,
    back: back || page.go, backLabel: back ? backLabel : page.label, looks: looks || [],
    reopen: (at = null) => showGameReview({ moves, me, title, review: r.review, back, backLabel, source, gameId, at, oppElo, known, looks: r.looks }) };
  r.oppElo = Number(oppElo) > 0 ? Number(oppElo) : null;
  r.pgn = (known && known.pgn) || "";
  r.site = siteOf(r.pgn);
  state.review = r;
  // For the line under a slip that is one of your habits (habitChip): there before the first slip is shown, or not at all.
  if (known && !habitsMod && knownHabits()) import("./habits.js?v=20261234a").then((m) => { habitsMod = m; }).catch(() => {});
  // The board and the moves are there at once; what each move was worth follows.
  const show = (to) => { r.index = Math.max(0, Math.min(plies.length, to)); r.own = null; renderReviewMove(r); };
  r.go = (to) => { r.touched = true; show(to); };
  document.getElementById("rv-first").onclick = () => r.go(0);
  document.getElementById("rv-prev").onclick = () => stepReview(r, -1);
  document.getElementById("rv-next").onclick = () => stepReview(r, 1);
  document.getElementById("rv-last").onclick = () => r.go(plies.length);
  document.getElementById("rv-cut").onclick = () => startPick(r);
  view.querySelector(".game-review").onclick = (e) => {
    const button = e.target.closest(".rv-step, .rv-var-name, .rv-game");
    if (!button) return;
    if (button.matches(".rv-game")) reviewGame(r);
    else if (button.dataset.at) { r.own.index = Number(button.dataset.at); renderReviewMove(r); }
    else tapLine(r, button);
  };
  reviewList(r);
  reviewDock(r);
  const keep = known ? known.id : gameId, gone = () => state.review !== r, ready = Boolean(looks) && looks.filter(Boolean).length > plies.length;
  if (ready) review = review || core.reviewFrom(plies, me, looks, known);
  else if (!review || !review.evals || review.moves.length !== plies.length) {
    show(at != null ? at : 1);
    try {
      review = await reviewOf(plies, me, { known, looks: r.looks, keep, gone,
        onProgress: (part) => { const bar = document.getElementById("rv-bar"); if (bar && state.review === r) bar.style.width = `${Math.round(3 + 97 * part)}%`; } });
    } catch (err) {
      if (state.review !== r) return;
      document.getElementById("rv-head").innerHTML = `<p class="eyebrow">Game review</p><h2>The review could not run</h2>
        <p class="muted">${esc(err.message || String(err))}</p>`;
      return;
    }
    if (state.review !== r) return;
  }
  r.review = review;
  reviewHead(r);
  reviewKey(r);
  reviewList(r);
  reviewPicked(r);
  reviewFair(r, known);
  // The AI coach explains the important moves and answers questions (accounts it is open for).
  const rating = buildProfile(state.games, allMistakes(), state.stats.player).rating;
  aiCoach.mountReview(r, { track, rating: () => rating, onAvailable: showAiOption, mark: (list, fen) => Board.mark(list, fen) });
  // Start at your first real mistake, if there is one. Whoever is looking around already stays there.
  const first = review.moves.findIndex((m) => m.mine && ["mistake", "blunder"].includes(m.class));
  if (r.touched || r.pick) renderReviewMove(r);
  else show(at != null ? at : first >= 0 ? first + 1 : 1);
  if (pick && !r.pick) startPick(r);
  // An import looks at your opponent's mistakes once. The second look follows here, and what it changes is drawn.
  if (!ready || !(await lookAt(plies, me, { known, looks, gone }).catch(() => false)) || gone()) return;
  keepLooks(keep, looks);
  const card = () => JSON.stringify([r.review.moves, r.review.evals].map((list) => list.slice(Math.max(0, r.index - 1), r.index + 1)));
  const was = card(), open = r.open;
  r.review = core.reviewFrom(plies, me, looks, known);
  reviewHead(r);
  reviewKey(r);
  reviewList(r);
  reviewPicked(r);
  if (open) reviewWhy(r, open, true);
  if (r.own || card() === was) reviewPlace(r);
  else renderReviewMove(r);
}

// The buttons under a review: back, and cutting a puzzle out of the game.
function reviewDock(r) {
  const dock = document.getElementById("dock");
  if (!dock || state.review !== r) return;
  const p = r.pick;
  const label = (range) => {
    const a = moveLabel(r.plies[range.from - 1]), b = moveLabel(r.plies[range.to - 1]);
    const n = Math.ceil((range.to - range.from + 1) / 2);
    return `<b>${esc(a)}${range.to > range.from ? ` → ${esc(b)}` : ""}</b> <span class="muted">${n} ${n === 1 ? "move" : "moves"}</span>`;
  };
  if (!p) {
    const can = r.plies.some((x) => x.before.split(" ")[1] === r.me);
    document.getElementById("rv-cut").hidden = !can;
    dock.innerHTML = `<div class="pair${can ? "" : " one"}">
      <button class="btn quiet" id="rv-back">${esc(r.backLabel)}</button>
      ${can ? `<button class="btn" id="rv-make">✂ Make a puzzle</button>` : ""}</div>`;
    const make = document.getElementById("rv-make");
    if (make) make.onclick = () => startPick(r);
  } else if (p.saved) {
    dock.innerHTML = `<p class="pick-range"><span>${p.already ? "Already saved" : "Saved"} · ${label(p.range)}</span></p>
      <div class="pair"><button class="btn quiet" id="pick-done">Done</button>
      <button class="btn" id="pick-play">Play it</button></div>`;
    document.getElementById("pick-done").onclick = () => endPick(r);
    document.getElementById("pick-play").onclick = () => { state.review = null; startOwnPuzzles([p.saved.id], r.reopen); };
  } else {
    dock.innerHTML = `<p class="pick-range"><span>${p.range ? label(p.range) : "<b>Go to a move of yours</b>"}</span>
        <button class="link" id="pick-cancel">Cancel</button></p>
      <div class="trio"><button class="btn quiet" id="pick-from">Start here</button>
      <button class="btn quiet" id="pick-to">End here</button>
      <button class="btn" id="pick-save" ${p.range ? "" : "disabled"}>Save</button></div>`;
    document.getElementById("pick-cancel").onclick = () => endPick(r);
    const set = (from, to) => {
      const range = own.snapRange(r.plies, r.me, Math.max(1, from), Math.max(1, to));
      if (!range) return toast("There is no move of yours from here.");
      p.range = range;
      reviewPicked(r);
      reviewDock(r);
    };
    // The start pulls the end along and the other way round, so the stretch always runs forward.
    document.getElementById("pick-from").onclick = () => set(r.index, p.range ? Math.max(p.range.to, r.index) : r.index);
    document.getElementById("pick-to").onclick = () => set(p.range ? Math.min(p.range.from, r.index) : r.index, r.index);
    document.getElementById("pick-save").onclick = () => {
      if (!p.range) return;
      const first = r.plies[p.range.from - 1];
      const sol = r.plies.slice(p.range.from - 1, p.range.to).map((x) => x.uci);
      const had = own.findPuzzle(first.before, sol);
      p.saved = had || own.savePuzzle(r.plies, r.me, p.range, r.source, r.gameId);
      p.already = Boolean(had);
      if (!had) track("own-puzzle-saved");
      reviewDock(r);
    };
  }
  // On a phone the way back stands over the board, so that the words about the move have the room under it.
  const home = document.getElementById("rv-home");
  home.textContent = /^(Play|Try) again/.test(r.backLabel) ? r.backLabel : `‹ ${r.backLabel.replace(/^Back .*/, "Back")}`;
  home.setAttribute("aria-label", r.backLabel);
  for (const b of [home, document.getElementById("rv-back")]) if (b) b.onclick = () => { window.scrollTo(0, 0); state.review = null; r.back(); };
}

// Cutting a puzzle: it starts as the move on the board, and grows with "End here".
function startPick(r) {
  const at = Math.max(1, r.index);
  r.pick = { range: own.snapRange(r.plies, r.me, at, at) || own.snapRange(r.plies, r.me, at - 1, at - 1), saved: null };
  reviewPicked(r);
  reviewDock(r);
  reviewGame(r);                       // the board keeps still while you cut
}
function endPick(r) {
  r.pick = null;
  reviewPicked(r);
  reviewDock(r);
  renderReviewMove(r);
}

// The picked stretch, marked in the list of moves.
function reviewPicked(r) {
  const range = r.pick && r.pick.range;
  const root = view.querySelector(".game-review");
  if (root) root.classList.toggle("picking", Boolean(r.pick));
  for (const b of document.querySelectorAll(".rv-mv")) {
    const k = Number(b.dataset.ply);
    b.classList.toggle("picked", Boolean(range && k >= range.from && k <= range.to));
  }
}

document.addEventListener("keydown", (e) => {
  const r = state.review;
  const by = arrowKey(e);
  if (!r || !r.go || !document.getElementById("rv-head")) return;
  if (e.key === "Escape" && r.own && !e.defaultPrevented) return reviewGame(r);
  if (!by) return;
  stepReview(r, by);
  e.preventDefault();
});
// Every other page: the arrow keys press the buttons that step back and forward (data-key="-1" and "1"). With more than
// one such board on a page they move the one you used last, else the first in view.
let steppedIn = null;
const stepBox = (b) => b.closest(".open-play, .mini-line, .card") || view;
document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-key]"); if (b) steppedIn = stepBox(b); }, true);
document.addEventListener("keydown", (e) => {
  const by = e.defaultPrevented ? 0 : arrowKey(e);
  if (!by) return;
  const all = [...document.querySelectorAll(`[data-key="${by}"]:not(:disabled)`)].filter((b) => b.getClientRects().length);
  const b = all.find((x) => stepBox(x) === steppedIn) || all.find((x) => { const r = x.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; });
  if (!b) return;
  e.preventDefault();
  b.click();
});
// The space bar or Enter presses the gold button of a board page (Next puzzle, Practise it), when there is one and only one
// and nothing else has the keyboard. In a running game there is nothing to go on to.
document.addEventListener("keydown", (e) => {
  if ((e.key !== " " && e.key !== "Enter") || e.repeat || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.target !== document.body || !document.querySelector("#app[data-board]") || (state.coachGame && !state.coachGame.over)) return;
  const gold = [...document.querySelectorAll(".dock .btn:not(.quiet, .secondary, :disabled)")].filter((b) => b.getClientRects().length);
  if (gold.length !== 1) return;
  e.preventDefault();
  gold[0].click();
});

function reviewCounts(review, colour) {
  const c = { brilliant: 0, tricky: 0, best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
  for (const m of review.moves) if (m.mover === colour) c[m.gem || m.class] += 1;
  return c;
}

/** Your brilliant and tricky moves of the game, by name, right at the board: a tap goes to the move. Nothing when there were none. */
function reviewKey(r) {
  const box = document.getElementById("rv-key");
  if (!box) return;
  box.innerHTML = r.review.moves.map((m, k) => {
    const p = r.plies[k];
    if (!m.gem || !p || p.before.split(" ")[1] !== r.me) return "";
    const [, turn, , , , no] = p.before.split(" ");
    return `<button class="rv-key" data-ply="${k + 1}" style="--c:${GEMS[m.gem].colour}"><b>${GEMS[m.gem].mark}</b><span>${no}${turn === "w" ? "." : "..."} ${esc(p.san)}</span><small>${GEMS[m.gem].name}</small></button>`;
  }).join("");
  for (const b of box.querySelectorAll(".rv-key")) b.onclick = () => r.go(Number(b.dataset.ply));
}

function reviewHead(r) {
  const rv = r.review;
  const mine = r.me === "w" ? "white" : "black", theirs = mine === "white" ? "black" : "white";
  // What each side played like, in the numbers of the site the game was played on: the estimate itself is Lichess's.
  const acc = rv.accuracy_by_side, played = (n) => (n && r.site === "chesscom" ? Math.round(onChesscom(n, "lichess") / 100) * 100 : n);
  const like = { white: played(rv.rating_by_side.white), black: played(rv.rating_by_side.black) };
  const row = (name, colour) => {
    const c = reviewCounts(rv, colour);
    return `<div class="rv-side"><span class="rv-who"><i class="dot ${colour[0]}"></i>${esc(name)}</span>
      <b class="rv-acc">${acc[colour] != null ? acc[colour] : "–"}%</b>
      ${like[colour] ? `<span class="rv-elo" title="Played like a ${like[colour]}">≈ ${like[colour]}</span>` : ""}
      ${Object.keys(GEMS).filter((k) => c[k]).map((k) =>
        `<span class="rv-count gem" style="--c:${GEMS[k].colour}" title="${GEMS[k].name}">${GEMS[k].mark} ${c[k]}</span>`).join("")}
      ${["best", "good", "inaccuracy", "mistake", "blunder"].map((k) =>
        `<span class="rv-count" style="--c:${CLASS_INFO[k].colour}" title="${CLASS_INFO[k].name}">${CLASS_INFO[k].mark} ${c[k]}</span>`).join("")}</div>`;
  };
  document.getElementById("rv-head").innerHTML = `<p class="eyebrow">Game review${newTag("review-try")}</p>
    <div class="rv-title"><h2>Your accuracy ${acc[mine] != null ? acc[mine] : rv.accuracy}%</h2>
      ${gameLink(r.pgn) ? `<a class="rv-site" href="${esc(gameLink(r.pgn, r.me))}" target="_blank" rel="noopener" aria-label="This game on ${siteName(r.site)}">${siteName(r.site)} ↗</a>` : ""}</div>
    ${row("You", mine)}${row("Opponent", theirs)}
    <div class="rv-graph-wrap">${evalGraph(r)}</div>
    <div class="rv-phases">${r.phases.map((x) => `<button class="rv-phase" data-from="${x.from}" style="flex-grow:${x.to - x.from}">${x.name}</button>`).join("")}</div>`;
  for (const b of document.querySelectorAll(".rv-phase")) b.onclick = () => r.go(Number(b.dataset.from) + 1);
  // The page there opens at the move that is on the board here.
  const there = document.querySelector(".rv-site");
  if (there) there.onpointerdown = there.onfocus = () => { there.href = gameLink(r.pgn, r.me, r.index); };
  const svg = document.getElementById("rv-graph");
  svg.onclick = (e) => {
    const box = svg.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    r.go(Math.round(x * r.plies.length));
  };
}

// The evaluation graph: White's winning chances after every move.
function evalGraph(r) {
  const ev = r.review.evals, n = Math.max(1, ev.length - 1);
  const W = 300, H = 80;
  const y = (cp) => H - H / (1 + Math.exp(-0.00368208 * cp));
  const pts = ev.map((cp, i) => `${(i / n * W).toFixed(1)},${y(cp).toFixed(1)}`);
  const dots = r.review.moves.map((m, i) => m.gem || SLIPS.includes(m.class)
    ? `<circle cx="${((i + 1) / n * W).toFixed(1)}" cy="${y(ev[i + 1]).toFixed(1)}" r="${m.class === "inaccuracy" ? 2.2 : 3}" fill="${infoOf(m).colour}" stroke="#111" stroke-width="0.8"/>` : "").join("");
  return `<svg id="rv-graph" class="rv-graph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evaluation graph">
    <rect x="0" y="0" width="${W}" height="${H}" fill="#2b2623"/>
    <polygon points="0,${H} ${pts.join(" ")} ${W},${H}" fill="#ece4d6"/>
    <line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#8a7d6c" stroke-width="0.6" stroke-dasharray="3 3"/>
    ${r.phases.slice(1).map((x) => `<line x1="${(x.from / n * W).toFixed(1)}" x2="${(x.from / n * W).toFixed(1)}" y1="0" y2="${H}" stroke="#8a7d6c" stroke-width="0.8"/>`).join("")}
    ${dots}
    <line id="rv-cursor" x1="0" x2="0" y1="0" y2="${H}" stroke="var(--accent)" stroke-width="1.6"/>
  </svg>`;
}

function reviewList(r) {
  let html = `<div class="card rv-list"><p class="eyebrow">All moves</p><div class="rv-moves">`;
  for (let i = 0; i < r.plies.length; i += 2) {
    const part = r.phases.find((x) => x.from === i || (x.from === i + 1 && r.plies[i + 1]));
    if (part) html += `<span class="rv-part">${part.name}</span>`;
    const cell = (k) => {
      const p = r.plies[k], m = r.review && r.review.moves[k];
      if (!p) return "<span></span>";
      const slip = m && SLIPS.includes(m.class), tip = m ? (m.gem ? `${GEMS[m.gem].name} move` : CLASS_TIP[m.class]) : "";
      return `<button class="rv-mv${p.before.split(" ")[1] === r.me ? " mine" : ""}${slip ? " slip" : m && m.gem ? " gem" : ""}" data-ply="${k + 1}"${m ? ` style="--c:${infoOf(m).colour}" title="${tip}"` : ""}${slip ? ` aria-expanded="false"` : ""}>
        <i${m ? ` title="${tip}"` : ""}>${m ? infoOf(m).mark : ""}</i>${esc(p.san)}${slip ? `<b class="rv-caret">▾</b>` : ""}</button>`;
    };
    html += `<span class="rv-no">${Math.floor(i / 2) + 1}.</span>${cell(i)}${cell(i + 1)}`;
  }
  html += `</div></div>`;
  document.getElementById("rv-list").innerHTML = html;
  // A tap goes to the move. A second tap (or a double click) on a slip opens what was
  // better and what the move allowed, right under it.
  for (const b of document.querySelectorAll(".rv-mv")) b.onclick = (e) => {
    const ply = Number(b.dataset.ply);
    const was = r.index === ply;
    if (!was) r.go(ply);
    if (!b.classList.contains("slip") || r.pick) return;
    if (e.detail >= 2) reviewWhy(r, ply, true);
    else if (was) reviewWhy(r, ply, r.open !== ply);
  };
}

// What a slip allowed and what was better, each as a line of buttons. The name plays the line on the board, a
// tap on a move goes there, and ◀ ▶ walk on from it (stepLine). `kind` is "after" or "better".
function reviewLine(ply, kind, fen, sans, label, yours) {
  const board = core.quickBoard(fen);
  let html = "";
  for (const san of sans) {
    const [, turn, , , , no] = board.fen().split(" ");
    let done = null;
    try { done = board.move(san); } catch (err) { break; }
    const num = turn === "w" ? `${no}.` : html ? "" : `${no}...`;
    html += `<button class="rv-step" data-fen="${esc(board.fen())}" data-uci="${done.from + done.to + (done.promotion || "")}">${num ? `<span>${num}</span>` : ""}${esc(done.san)}</button>`;
  }
  return html ? `<div class="rv-var ${kind}" data-ply="${ply}" data-fen="${esc(fen)}"${yours ? ` data-yours="1"` : ""}><button class="rv-var-name"><i aria-hidden="true">▶</i> ${esc(label)}</button><div>${html}</div></div>` : "";
}
function reviewLines(ply, p, { m, next, then }, yours = false) {
  const bad = SLIPS.includes(m.class);
  // What was offered was taken: the line shows what that led to.
  const taken = m.gem && next && next.uci === m.take && then ? [next.san.replace(/[?!]+$/, ""), ...then.best_line] : null;
  const html = (next ? reviewLine(ply, bad ? "after" : "after fine", p.after, taken || next.best_line, `After ${p.san}`, yours) : "")
    + (bad ? reviewLine(ply, "better", p.before, m.best_line, "Better", yours) : "");
  return html && `<div class="rv-lines">${html}</div>`;
}

// A line on the board: `at` is its move that stands there, -1 the position it starts from. The game waits.
function walkLine(r, row, at) {
  const ply = Number(row.dataset.ply), steps = [...row.querySelectorAll(".rv-step")], step = steps[at];
  if (!row.dataset.yours && (r.own || r.index !== ply)) {        // from the list, under another move than the one on the board
    r.go(ply);
    if (!row.isConnected) return;
  }
  r.line = { row, at, last: steps.length - 1 };
  for (const x of view.querySelectorAll(".rv-step.current")) x.classList.remove("current");
  if (step) step.classList.add("current");
  const { fen, uci } = step ? step.dataset : row.dataset;
  const free = !r.playing && !r.pick;
  Board.show({ fen, legal: free ? core.legalMoves(fen) : [], interactive: free, last: squaresOf(uci), arrows: uci ? [{ uci, color: fen.split(" ")[1] === r.me ? THEIRS : MINE }] : [] });
  reviewAids(r, r.playing ? null : reviewPath(r).map((x) => x.uci));
}
function holdLine(r) {
  if (!r.playing) return;
  clearTimeout(r.playing.timer);
  r.playing.row.querySelector(".rv-var-name i").textContent = "▶";
  r.playing = null;
}
function playLine(r, row) {
  const here = r.line && r.line.row === row && r.line.at < r.line.last ? r.line.at : null, count = row.querySelectorAll(".rv-step").length;
  const next = (at) => {
    if (state.review !== r || !row.isConnected) return holdLine(r);
    if (at === count - 1) holdLine(r);
    walkLine(r, row, at);
    if (r.playing) r.playing.timer = setTimeout(() => next(at + 1), LINE_PACE);
  };
  r.playing = { row, timer: 0 };
  row.querySelector(".rv-var-name i").textContent = "❚❚";
  track("review-line");
  // What was better starts a move earlier: take the slip back first.
  next(here !== null ? here + 1 : row.classList.contains("better") ? -1 : 0);
}
function tapLine(r, button) {
  const row = button.closest(".rv-var"), at = [...row.querySelectorAll(".rv-step")].indexOf(button), held = r.playing && r.playing.row === row;
  holdLine(r);
  if (at < 0) { if (!held) playLine(r, row); }
  else if (r.line && r.line.row === row && r.line.at === at) renderReviewMove(r);      // a second tap: back to the game
  else walkLine(r, row, at);
}
// ◀ and ▶. Before the first move of a line stands the move of the game, after its last one the game goes on.
function stepReview(r, by) {
  const { line, own: yours } = r;
  holdLine(r);
  if (line && line.at + by >= 0 && line.at + by <= line.last) walkLine(r, line.row, line.at + by);
  else if (line && by < 0) renderReviewMove(r);
  else if (!yours) r.go(r.index + by);
  else if (by < 0 && yours.index - 1 === yours.base) r.go(yours.base);            // where you left the game
  else if (by < 0 || yours.index < yours.plies.length) { yours.index += by; renderReviewMove(r); }
  else if (!line) {                                                              // behind your last move: how it would go on
    const row = view.querySelector(".rv-now .rv-var.after");
    if (row) walkLine(r, row, 0);
  }
}

// ---- Your own moves in a review. Play one on its board and it is judged like the moves of the game; from there you go on
// for both sides. They stand in r.own: the moves of the game up to `base`, where you left it, with yours behind them
// (plies), the one on the board (index) and what each of yours was worth (judged, see core.judgeMove).
const onBoard = (r) => r.own || r;
/** Move `i` of what is on the board, judged: { m, next, from, to }. Null while the engine still looks. */
function judgedMove(r, i) {
  if (r.own && i > r.own.base) return r.own.judged[i] || null;
  const { moves, evals } = r.review || {};
  return moves ? { m: moves[i - 1], next: moves[i], then: moves[i + 1], from: evals[i - 1], to: evals[i] } : null;
}
/** The moves up to the position on the board: of the game, yours, or those of the line you are walking along. */
function reviewPath(r) {
  const { line } = r;
  if (!line) return onBoard(r).plies.slice(0, onBoard(r).index);
  const ply = Number(line.row.dataset.ply), before = (line.row.dataset.yours ? r.own : r).plies.slice(0, line.row.classList.contains("better") ? ply - 1 : ply);
  return playOn(before, [...line.row.querySelectorAll(".rv-step")].slice(0, line.at + 1).map((step) => step.dataset.uci));
}
function playOn(plies, ucis) {
  const board = core.quickBoard(plies.length ? plies[plies.length - 1].after : undefined);
  return [...plies, ...ucis.map((uci) => asPly(board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })))];
}
/** Puts these moves on the board. As long as they are the ones of the game it is the game, after that they are yours. */
function reviewPut(r, path) {
  const apart = (plies) => path.findIndex((p, k) => !plies[k] || plies[k].uci !== p.uci), base = apart(r.plies);
  if (base < 0) return r.go(path.length);
  const was = r.own, same = was ? apart(was.plies) : 0;
  if (was && same < 0) was.index = path.length;             // back, and the same move again: what came after it stays
  else r.own = { base, plies: path, index: path.length, judged: was ? was.judged.slice(0, same + 1) : [] };
  if (!was) track("review-try");
  renderReviewMove(r);
}
const reviewTry = (r, uci) => reviewPut(r, playOn(reviewPath(r), [uci]));
/** You touched a piece of the side that has just moved: that move is taken back, so that you can play another one. Says where the piece stands now. */
function reviewTakeBack(r, square) {
  const path = reviewPath(r), last = path.pop();
  if (!last) return "";
  reviewPut(r, path);
  return square === last.uci.slice(2, 4) ? last.uci.slice(0, 2) : square;
}
/** Back to the move of the game you were at. */
function reviewGame(r) {
  r.own = null;
  renderReviewMove(r);
}
/** Stockfish looks at your move on the board, at a slip twice, and its card says what it is worth. */
async function judgeYours(r) {
  const i = r.own.index, p = r.own.plies[i - 1], fens = [p.before, p.after];
  const gone = () => state.review !== r || !r.own || r.own.plies[i - 1] !== p;
  const looks = fens.map((fen, k) => r.tried.get(fen) || (i - 1 + k <= r.own.base ? r.looks[i - 1 + k] : null));
  try { await lookAt([p], r.me, { looks, gone }); } catch (err) { return; }        // no engine here: the move stands without a word
  fens.forEach((fen, k) => r.tried.set(fen, looks[k]));
  if (gone()) return;
  r.own.judged[i] = core.judgeMove(p, r.me, looks[0], looks[1]);
  if (r.own.index !== i || r.line) return;
  reviewCard(r);
  Board.point(reviewArrows(r), p.after);
}

// The drop-down under a slip in the list of moves: why it was one, the better line,
// and the line the move allowed.
function reviewWhy(r, ply, open) {
  const list = document.querySelector(".rv-moves");
  if (!list) return;
  for (const old of list.querySelectorAll(".rv-why")) old.remove();
  for (const b of list.querySelectorAll(".rv-mv.slip")) b.setAttribute("aria-expanded", "false");
  r.open = 0;
  const cell = list.querySelector(`.rv-mv[data-ply="${ply}"]`);
  if (!open || !cell) return;
  const p = r.plies[ply - 1], m = r.review.moves[ply - 1], next = r.review.moves[ply];
  const info = CLASS_INFO[m.class];
  const why = core.slipOf(m, next, m.mine);
  const box = document.createElement("div");
  box.className = "rv-why";
  box.style.setProperty("--c", info.colour);
  box.innerHTML = `<p><b>${esc(m.number)} ${esc(p.san)}${info.mark}</b> <span class="rv-why-class">${info.name}</span></p>
    ${why.allows ? `<p>${rich(why.allows)}</p>` : ""}${reviewLines(ply, p, { m, next })}${why.better ? `<p>${rich(why.better)}</p>` : ""}`;
  const last = ply % 2 ? cell.nextElementSibling : cell;      // the end of this row of the grid
  (last || cell).after(box);
  cell.setAttribute("aria-expanded", "true");
  r.open = ply;
}

function reviewAidBar(r) {
  const bar = document.getElementById("aid-bar");
  if (!bar) return;
  bar.innerHTML = `<button class="aid-pill${r.aids ? " on" : ""}" id="rv-aids">Visual aids</button>` + (r.aids ? AID_LAYERS.map((l) =>
    `<button class="aid-pill${r.layers.includes(l.id) ? " on" : ""}" data-aid="${l.id}" title="${esc(l.tip)}">${esc(l.name)}</button>`).join("") : "");
  document.getElementById("rv-aids").onclick = () => { r.aids = !r.aids; reviewAidBar(r); drawReviewAids(r); };
  for (const b of bar.querySelectorAll("[data-aid]")) b.onclick = () => {
    const id = b.dataset.aid;
    r.layers = r.layers.includes(id) ? r.layers.filter((x) => x !== id) : [...r.layers, id];
    try { localStorage.setItem(AIDS_KEY, JSON.stringify(r.layers)); } catch (err) { /* a convenience only */ }
    reviewAidBar(r);
    drawReviewAids(r);
  };
}

function drawReviewAids(r) {
  const wrap = document.getElementById("review-wrap");
  if (!wrap) return;
  if (!r.aids || !r.insight) return clearAids(wrap);
  drawAids(wrap, r.insight, r.flipped, r.layers);
}

// Where you are, in the graph and in the list.
function reviewPlace(r) {
  const cursor = document.getElementById("rv-cursor");
  if (cursor) { const x = (r.index / Math.max(1, r.plies.length)) * 300; cursor.setAttribute("x1", x); cursor.setAttribute("x2", x); }
  for (const b of document.querySelectorAll(".rv-mv")) b.classList.toggle("current", Number(b.dataset.ply) === r.index);
  for (const b of document.querySelectorAll(".rv-phase")) b.classList.toggle("current", phaseOf(r, Math.max(0, r.index - 1)) === b.textContent);
}

// One move: the position after it on the board, what it is worth, what was better, and why.
function renderReviewMove(r) {
  const { index: i, plies } = onBoard(r), fen = i ? plies[i - 1].after : new Chess().fen(), free = Boolean(r.review) && !r.pick;
  holdLine(r);
  r.line = null;
  reviewPlace(r);
  for (const x of document.querySelectorAll(".rv-step.current")) x.classList.remove("current");
  view.querySelector(".game-review").classList.toggle("trying", Boolean(r.own));
  Board.show({ fen, legal: free ? core.legalMoves(fen) : [], interactive: free, last: i ? squaresOf(plies[i - 1].uci) : null, arrows: reviewArrows(r) });
  reviewCard(r);
  reviewAidBar(r);
  aiCoach.reviewMove(r);
  reviewAids(r, i ? plies.slice(0, i).map((x) => x.uci) : null);
  if (r.own && !r.own.judged[i]) judgeYours(r);
}
/** What was played and, if it was a slip, the better move from the same position. A brilliant or tricky move has its sign on the board and the move that takes what it offers. */
function reviewArrows(r) {
  const { index: i, plies } = onBoard(r);
  if (!i) return [];
  const p = plies[i - 1], { m } = judgedMove(r, i) || {}, bad = Boolean(m && SLIPS.includes(m.class));
  const best = bad && m.best_line.length ? sanToUci(p.before, m.best_line[0]) : null;
  if (m && m.gem) return [{ uci: p.uci, color: GEMS[m.gem].colour }, { uci: m.take, color: THEIRS }, { badge: p.uci.slice(2, 4), icon: GEMS[m.gem].mark, color: GEMS[m.gem].colour }];
  return [{ uci: p.uci, color: bad ? WRONG : MINE }, ...(best && best !== p.uci ? [{ uci: best, color: MINE }] : [])];
}
function reviewCard(r) {
  const { index: i, plies } = onBoard(r), box = document.getElementById("rv-move"), yours = r.own;
  if (!i) {
    box.innerHTML = `<div class="card rv-now"><h2><span>The starting position</span></h2></div>`;
    return;
  }
  // Without the engine's word (it is still thinking): the move alone.
  const p = plies[i - 1], seen = judgedMove(r, i), { m, next } = seen || {};
  const info = m ? infoOf(m) : null, bad = Boolean(m && SLIPS.includes(m.class));
  const mine = p.before.split(" ")[1] === r.me;
  const evalText = (cp) => Math.abs(cp) >= 1900 ? (cp > 0 ? "White mates" : "Black mates") : `${cp > 0 ? "+" : ""}${(cp / 100).toFixed(1)}`;
  const why = bad ? core.slipOf(m, next, mine) : { allows: m && m.gem ? gemSays(m, next, mine) : "", better: "" };
  const number = (ply, first) => { const [, turn, , , , no] = ply.before.split(" "); return turn === "w" ? `${no}.` : first ? `${no}...` : ""; };
  // More than one move of yours: all of them, to go back to each.
  const trail = yours && yours.plies.length > yours.base + 1 ? `<div class="rv-trail">${yours.plies.slice(yours.base).map((x, k) => { const no = number(x, !k), at = yours.base + k + 1;
    return `<button class="rv-step${at === i ? " current" : ""}" data-at="${at}">${no ? `<span>${no}</span>` : ""}${esc(x.san)}</button>`; }).join("")}</div>` : "";
  box.innerHTML = `<div class="card rv-now"${info ? ` style="--c:${info.colour}"` : ""}>
      <h2>${info ? `<span class="rv-badge">${info.mark}</span>` : ""}<span>${number(p, true)} ${esc(p.san)}</span>${info ? `<small>${info.name}</small>` : ""}${yours
        ? `<button class="rv-game" aria-label="Back to the game">‹ <b>Back to the game</b><b>Game</b></button>` : `<i>${mine ? "You" : "Opponent"}</i>`}</h2>
      ${trail}${why.allows ? `<p>${rich(why.allows)}</p>` : ""}${bad || (m && (yours || m.gem)) ? reviewLines(i, p, seen, Boolean(yours)) : ""}${why.better ? `<p>${rich(why.better)}</p>` : ""}
      ${habitChip(r, p, mine && bad && !yours)}
      ${reviewPlayButton(r, i)}
      ${m ? `<p class="muted small">Evaluation ${evalText(seen.from)} → ${evalText(seen.to)}</p>` : ""}
    </div>`;
  const play = document.getElementById("rv-play");
  if (play) play.onclick = () => reviewPlayFrom(r, i);
  const chip = document.getElementById("rv-habit");
  if (chip) chip.onclick = () => { track("review-habit"); openHabit(chip.dataset.habit, null, { label: "Back to the game", go: () => r.reopen(i) }); };
}

// Visual aids: what is going on in the position after these moves. Null: none for now, a line is running.
async function reviewAids(r, moves) {
  const seen = r.seen = {};
  r.insight = null;
  drawReviewAids(r);
  if (!moves) return;
  try {
    const insight = await ask({ cmd: "insight", moves, depth: 3 });
    if (state.review !== r || r.seen !== seen) return;
    r.insight = insight;
    drawReviewAids(r);
  } catch (err) { /* game over or engine busy: no aids for this one */ }
}

// Play on from the move on the board, against a bot as strong as the opponent played in
// this game. On a move of yours the game starts just before it, so you get to do it again;
// a move you try in the review stands, and the bot answers it.
function reviewPlayStart(r, i) {
  const { plies } = onBoard(r), start = !r.own && plies[i - 1].before.split(" ")[1] === r.me ? i - 1 : i;
  const c = new Chess(start ? plies[start - 1].after : new Chess().fen());
  return c.isGameOver() || (!r.own && c.turn() !== r.me) ? null : start;
}
// The bot plays at your opponent's real rating in that game (their Elo on Lichess/Chess.com, or
// the level of the bot you played), not a guess from how well they played: that guess sent
// Sebastian to a 2150 bot (2026-12-21: "I want the bot to be set to my opponent's rating").
// Without one (a PGN with no Elo tags), your own rating.
function reviewBotLevel(r) {
  const rating = r.oppElo || myRating();
  return rating ? Math.max(LEVEL_MIN, Math.min(COACH_TOP, Math.round(rating / 50) * 50)) : null;
}
function reviewPlayButton(r, i) {
  const elo = reviewBotLevel(r);
  if (!elo || r.pick || reviewPlayStart(r, i) == null) return "";
  const m = !r.own && r.review && r.review.moves[i - 1];
  const slip = m && m.mine && SLIPS.includes(m.class);
  return `<button class="btn${slip ? "" : " secondary"} rv-play" id="rv-play">${slip ? "Try again from here" : "Play from here"} <span>vs a ${elo} bot</span></button>`;
}
function reviewPlayFrom(r, i) {
  const start = reviewPlayStart(r, i), elo = reviewBotLevel(r);
  if (start == null || !elo) return;
  track("review-play-from");
  window.scrollTo(0, 0);
  state.review = null;
  showCoachGame(null, null, null, null, { me: r.me, moves: onBoard(r).plies.slice(0, start).map((x) => x.uci), looks: r.looks.slice(0, (r.own ? r.own.base : start) + 1), elo,
    back: () => r.reopen(r.index) });
}

function reviewLoadedGame(game, more = {}) {
  openReview({ known: game, moves: gameMoves(game).map((p) => p.uci), me: game.colour === "Black" ? "b" : "w",
    title: `You vs ${game.opponent}${dayText(game.date) ? ` · ${dayText(game.date)}` : ""}`, oppElo: opponentElo(game), ...more });
}
// Fair play: the chance that the opponent of an imported game had engine help, as a range, for this game
// and for their last games together, with what it rests on and a link to the site's report page. Only for
// real opponents with a rating (Lichess and Chess.com games); runs on its own Stockfish after the review.
async function reviewFair(r, known) {
  const box = document.getElementById("rv-fair");
  if (!box || !known || !known.pgn) return;
  let fair;
  try { fair = await import("./fairplay.js?v=20261234a"); } catch (err) { return; }
  const src = fair.sourceOf(known);
  if (!src || state.review !== r) return;
  const them = r.me === "w" ? "b" : "w";
  const gone = () => state.review !== r;
  const engine = state.fairEngine || (state.fairEngine = new core.Engine());
  const key = `${src.key}:${them}`;
  const progress = (k, n) => { const bar = document.getElementById("fp-prog"); if (bar && !gone()) bar.style.width = `${Math.round(100 * k / n)}%`; };
  let res = fair.remembered(key);
  if (!res || !res.game) {
    fairCard(box, fair, src, null, `Checking ${src.name}'s moves…`);
    const flag = fair.accountFlag(src);
    let game = null;
    try { game = await fair.measure(engine, r.plies, them, { stop: gone, onStep: progress }); } catch (err) { game = null; }
    if (gone()) return;
    if (!game) { box.innerHTML = ""; return; }
    res = { game: { ...game, elo: src.elo }, flag: await flag, recent: null };
    fair.remember(key, res);
    track("fair-play-check");
  }
  fairCard(box, fair, src, res, res.recent ? "" : `Checking ${src.name}'s last games…`);
  if (res.recent || !canFetch()) return;
  // Their last games: one game can be a lucky day, several in a row are not.
  let recent = null;
  try {
    const games = await fair.recentGames(download, core.listGames, src, 5);
    const total = games.reduce((n, g) => n + g.plies.length, 0) / 2 || 1;
    let done = 0;
    recent = { moves: 0, matched: 0, loss: 0, games: 0, elo: 0, each: [] };
    for (const g of games) {
      const c = await fair.measure(engine, g.plies, g.side, { stop: gone, onStep: (k) => progress(done + k, total) });
      if (!c) return;
      done += g.plies.length / 2;
      if (!c.moves) continue;
      recent.moves += c.moves; recent.matched += c.matched; recent.loss += c.loss; recent.games += 1;
      recent.elo += fair.scaled(g.elo, src.where) * c.moves;
      recent.each.push({ ...c, elo: g.elo });
    }
    recent.elo = recent.moves ? Math.round(recent.elo / recent.moves) : 0;
  } catch (err) { recent = { moves: 0, games: 0, each: [], failed: true }; }
  if (gone()) return;
  res.recent = recent;
  if (!recent.failed) fair.remember(key, res);
  fairCard(box, fair, src, res, "");
}

// The bar with its range always shows; the reasons behind it fold open (Sebastian, 2026-12-25: "Just make
// it say under 5%, and then make it collapsible, so that you see why"). Shut until you open it, and it
// stays the way you left it.
const FAIR_OPEN_KEY = "chess-coach.fair-open";

function fairCard(box, fair, src, res, busy) {
  const site = src.where === "lichess" ? "Lichess" : "Chess.com";
  if (!res) {
    box.innerHTML = `<div class="card rv-fair"><p class="eyebrow">Fair play</p><p class="fp-sub">${esc(busy)}</p>
      <div class="fp-load"><i id="fp-prog"></i></div></div>`;
    return;
  }
  const one = fair.estimate(res.game, fair.scaled(src.elo, src.where));
  const rc = res.recent && res.recent.games ? res.recent : null;
  const many = rc ? fair.estimate(rc, rc.elo) : null;
  const bandOf = (est) => (res.flag ? fair.BANDS.length - 1 : est ? fair.bandOf(est.chance) : -1);
  const meter = (k) => `<div class="fp-meter">${fair.BANDS.map((b, i) => `<span class="fp-seg ${b.tone}${i === k ? " on" : ""}">${i === k ? b.range : ""}</span>`).join("")}</div>`;
  const bars = (name, mine, usual, fmt, max) => `<div class="fp-row"><span class="fp-name">${name}</span>
      <span class="fp-bar them"><i style="width:${Math.min(100, 100 * mine / max)}%"></i><b>${fmt(mine)}</b></span>
      <span class="fp-bar usual"><i style="width:${Math.min(100, 100 * usual / max)}%"></i><b>${fmt(usual)}</b></span></div>`;
  const pct = (x) => `${Math.round(100 * x)}%`;
  // One bar for the whole answer: the higher of this game and their last games.
  const k1 = bandOf(one), k2 = many ? fair.bandOf(many.chance) : -1, top = Math.max(k1, k2);
  const dots = rc ? rc.each.map((g) => {
    const e = fair.estimate({ ...g, games: 1 }, fair.scaled(g.elo, src.where));
    const b = e ? fair.BANDS[fair.bandOf(e.chance)] : null;
    return `<span class="fp-game ${b ? b.tone : "none"}" title="${b ? b.range : "Too few moves"} · ${pct(g.matched / Math.max(1, g.moves))} Stockfish's first choice"></span>`;
  }).join("") : "";
  const recentPart = rc && many ? `<p class="fp-sub">Their last ${rc.games} games: <b>${fair.BANDS[k2].range}</b></p><div class="fp-games">${dots}</div>
      <p class="muted small">${rc.moves} moves counted</p>`
    : res.recent && res.recent.failed ? `<p class="muted small">${site} did not give their last games.</p>` : "";
  const report = `<a class="${top >= 2 ? "btn fp-report" : "link fp-report-quiet"}" href="${esc(fair.reportUrl(src))}" target="_blank" rel="noopener">Report on ${site}</a>`;
  box.innerHTML = `<div class="card rv-fair"><p class="eyebrow">Fair play${newTag("fair-play")}</p>
    ${top >= 0 ? meter(top) : `<p class="fp-sub">Too few moves to tell</p>`}
    ${res.flag ? `<p class="fp-flag">${esc(res.flag)}</p>` : ""}
    ${busy ? `<p class="fp-sub">${esc(busy)}</p><div class="fp-load"><i id="fp-prog"></i></div>` : ""}
    <details class="fp-why" id="fp-why"${readJson(FAIR_OPEN_KEY, false) === true ? " open" : ""}>
      <summary>Why<span class="fp-caret" aria-hidden="true">▾</span></summary>
      ${one ? `<p class="fp-sub">This game: <b>${fair.BANDS[fair.bandOf(one.chance)].range}</b></p>
      <div class="fp-key"><span class="fp-dot them"></span>${esc(src.name)} (${src.elo})<span class="fp-dot usual"></span>Usual at ${src.elo}</div>
      ${bars("Stockfish's first choice", one.match, one.usual.match, pct, 1)}
      ${bars("Average loss", one.acpl, one.usual.acpl, (x) => `${Math.round(x)}`, 120)}
      <p class="muted small">${res.game.moves} moves counted · an estimate, not proof</p>` : `<p class="muted small">This game: ${res.game.moves} moves counted, too few to tell</p>`}
      ${recentPart}
      ${top >= 2 ? "" : report}
    </details>
    ${top >= 2 ? report : ""}</div>`;
  const why = document.getElementById("fp-why");
  why.ontoggle = () => writeJson(FAIR_OPEN_KEY, why.open);
}

// The opponent's rating in an imported game, from the PGN's Elo tag.
function opponentElo(game) {
  const m = new RegExp(`\\[${game.colour === "Black" ? "WhiteElo" : "BlackElo"} "(\\d+)"\\]`).exec(game.pgn || "");
  return m ? Number(m[1]) : null;
}

function sanToUci(fen, san) {
  try {
    const c = new Chess(fen);
    const m = c.move(san.replace(/[?!]+$/, ""));
    return m ? m.from + m.to + (m.promotion || "") : null;
  } catch (err) { return null; }
}

// ------------------------------------------------------ tactics by theme
// The recommended themes (hanging piece, fork, endgame, …) are played here, on
// this board: five fresh puzzles of the theme from Lichess's public puzzle list.
// Each has a fixed solution, so nothing needs the engine. Three tries a move.
const TACTIC_TRIES = 3, TACTIC_COUNT = 5;
const THEME_LINK = /^https:\/\/lichess\.org\/training\/([A-Za-z0-9]+)$/;

view.addEventListener("click", (e) => {
  const link = e.target.closest && e.target.closest("a.recommend");
  const found = link && THEME_LINK.exec(link.getAttribute("href") || "");
  if (!found || !canFetch()) return;                // without a connection the link opens Lichess
  e.preventDefault();
  const what = link.querySelector(".what");
  startTactics(found[1], what ? what.textContent.trim() : "Tactics");
});

// A Lichess puzzle as a position to solve: the game is played up to the puzzle.
function readTactic(item) {
  try {
    const board = new Chess();
    for (const san of String(item.game.pgn).split(/\s+/).filter(Boolean)) board.move(san);
    const history = board.history({ verbose: true });
    const before = history[history.length - 1];
    const solution = item.puzzle.solution.filter((u) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u));
    if (!solution.length) return null;
    return { id: String(item.puzzle.id), fen: board.fen(), me: board.turn(), solution,
      last: before ? before.from + before.to : null, lastSan: before ? before.san : "",
      rating: Number(item.puzzle.rating) || 0 };
  } catch (err) { return null; }
}

// Fresh puzzles of a theme or an opening straight from Lichess, near a rating (puzzlesview.js).
async function liveTactics(angle, rating) {
  if (!canFetch()) return [];
  return (await lichessBatch(angle, 15, dropDifficulty(rating))).map((item) => {
    const t = readTactic(item);
    return t && { ...t, themes: item.puzzle.themes || [] };
  }).filter(Boolean);
}

// `home`, if given, is where "Back" leads instead of Training (the Endgames page).
async function startTactics(angle, name, home) {
  state.puzzle = null;
  state.replay = null;
  setNav(null, { tries: [] });
  document.getElementById("app").dataset.view = "";
  view.innerHTML = `<div class="card"><p class="eyebrow">Tactics</p><h2>${esc(name)}</h2>
    <p class="muted">Fetching ${TACTIC_COUNT} puzzles…</p></div>`;
  let puzzles = [];
  try {
    puzzles = (await lichessBatch(angle, TACTIC_COUNT, dropDifficulty(puzzleLevel() || DROP_BASE))).map(readTactic).filter(Boolean);
  } catch (err) { puzzles = []; }
  if (!puzzles.length) {
    view.innerHTML = `<div class="card"><p class="eyebrow">Tactics</p><h2>${esc(name)}</h2>
      <p class="muted">The puzzles could not be loaded just now.</p>
      <a class="btn quiet" href="https://lichess.org/training/${esc(angle)}" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">Open them on Lichess ↗</a>
      <button class="btn secondary" id="tactics-home">Back</button></div>`;
    document.getElementById("tactics-home").onclick = home || showHome;
    return;
  }
  state.tactics = { angle, name, puzzles, pos: 0, results: [], home };
  showTactic();
}

// ------------------------------------------------------ plan puzzles
// Hand-picked, engine-checked puzzles for each opening family. Each opens with a hint ("Think of your knight to start the attack"),
// and the opponent replies so that you play the follow-up moves too.
const PLAN_KEY = "chess-coach.plans";
function planProgress() {
  try { return JSON.parse(localStorage.getItem(PLAN_KEY)) || {}; } catch (err) { return {}; }
}
function planSolved(id, clean) {
  const done = planProgress();
  if (!done[id] || clean) done[id] = { clean, at: Date.now() };
  try { localStorage.setItem(PLAN_KEY, JSON.stringify(done)); } catch (err) { /* a convenience only */ }
}
function planPuzzle(p) {
  return { id: p.id, fen: p.fen, me: p.fen.split(" ")[1], solution: p.sol, last: p.last || null,
    lastSan: p.lastSan || "", hint: p.hint, steps: p.steps };
}
function startPlans(family, name) {
  const list = PLAN_PUZZLES.filter((p) => family === null || p.family === family);
  if (!list.length) return;
  const done = planProgress();
  // Unsolved ones first, so a second visit starts where you left off.
  const fresh = list.filter((p) => !done[p.id]);
  const order = family === null && fresh.length ? fresh : [...fresh, ...list.filter((p) => done[p.id])];
  state.puzzle = null;
  state.replay = null;
  state.tactics = { angle: null, plan: true, name: name || family, puzzles: order.map(planPuzzle), pos: 0, results: [] };
  window.scrollTo(0, 0);
  showTactic();
}

function showTactic() {
  const run = state.tactics;
  state.replay = null;
  if (!run || run.pos >= run.puzzles.length) return tacticSummary();
  const puzzle = run.puzzles[run.pos];
  const t = { puzzle, at: 0, tries: 0, slips: 0, times: [], hints: 0 };
  run.current = t;
  const tries = run.quest || run.routine ? null : ["puzzle", puzzle.id || puzzle.fen];        // without an account (wall.js)
  // A run of Lichess puzzles has an address of its own; the board takes the place of the tabs.
  if (run.feed) { setNav("puzzles", { sub: run.feed.slug, name: run.feed.title, tries }); document.getElementById("nav").hidden = true; } else setNav(null, { tries });
  document.getElementById("app").dataset.view = "puzzle";
  const rt = run.routine;
  view.innerHTML = `<div class="puzzle${rt ? " routine-board" : ""}"><div class="stage">
    ${rt ? routineStrip(rt) : run.feed ? run.feed.strip(run) : `<div class="progress">
      <div class="track"><i style="width:${(100 * run.pos) / run.puzzles.length}%"></i></div>
      <span class="label">${run.quest && run.quest.map ? `Story · Tile ${run.quest.tiles[run.pos]} of ${quest.tilesOf(run.quest.level)}` : `Puzzle ${run.pos + 1} of ${run.puzzles.length}`}</span>
    </div>`}
    <p class="category">${rt ? esc(rt.label) : run.own ? `Your own puzzle${puzzle.source ? ` · ${esc(puzzle.source)}` : ""}`
      : `${run.plan ? "Plan puzzle" : run.quest ? "Story" : puzzle.own ? "From your games" : run.feed ? "Lichess" : "Tactics"} · ${esc(run.name)}${puzzle.game ? ` · ${esc(puzzle.game)}` : puzzle.rating ? ` · rated ${puzzle.rating}` : ""}${run.goal && run.pos < run.goal.n ? ` · ${run.pos + 1} of ${run.goal.n}` : ""}`}</p>
    <div class="board-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    <p class="board-note" id="note">${MOVE_NOTE}</p>
    ${rt || onWide() ? "" : ENDED}
    </div><div class="side"><div class="scroll">
    ${rt || !onWide() ? "" : ENDED}
    <div class="card prompt" id="prompt">
      <h2>${puzzle.me === "w" ? "White" : "Black"} to move</h2>
      ${rt ? routineCoachBox() : ""}
      ${puzzle.hint ? `<p class="plan-hint">💡 ${esc(puzzle.hint)}</p>` : ""}
      ${run.own ? `<p>Move ${puzzle.move} · ${puzzle.solution.length > 2 ? `${Math.ceil(puzzle.solution.length / 2)} moves` : "one move"} to find</p>`
        : puzzle.lastSan || (puzzle.hint && puzzle.solution.length > 2) ? `<p>${puzzle.lastSan ? `Opponent played <strong>${esc(puzzle.lastSan)}</strong>.` : ""}${puzzle.hint && puzzle.solution.length > 2 ? ` ${Math.ceil(puzzle.solution.length / 2)} moves to find.` : ""}</p>` : ""}
    </div>
    <div id="result"></div>
    </div><div class="dock"><div id="dock"></div></div></div></div>`;
  wireRunStrip();
  // The first time a puzzle comes up, the moves that led to it are played on the board.
  const lead = puzzle.lead && puzzle.lead.moves && puzzle.lead.moves.length && run.ledIn !== run.pos ? puzzle.lead : null;
  run.ledIn = run.pos;
  if (lead) {
    // The game's moves from the pack first (positions only), then the opponent's last move.
    const frames = lead.frames && lead.frames.length ? lead.frames : [{ fen: lead.fen, last: null }];
    Board.mount({ fen: frames[0].fen, legal: [], flipped: puzzle.me === "b", last: null, interactive: false, onMove: tacticMove });
    if (rt) return routineLeadIn(run, t, frames, lead.moves);
    return tacticLeadIn(run, t, frames, lead.moves);
  }
  Board.mount({ fen: puzzle.fen, legal: core.legalMoves(puzzle.fen), flipped: puzzle.me === "b",
    last: puzzle.last ? squaresOf(puzzle.last) : null, interactive: true, onMove: tacticMove });
  tacticDock();
  tacticAsk(t);
}

// ---- Puzzles that keep coming (openRun): the line above the board and the way on.
function wireRunStrip() {
  const back = document.getElementById("run-back");
  if (back) back.onclick = () => { const { back: page } = state.tactics || {}; return page ? page.go() : showPuzzles(); };
}
async function nextOfRun(run) {
  const button = document.getElementById("next-tactic"), at = navCount;
  button.disabled = true;
  const more = await run.feed.more(run);
  if (state.tactics !== run || navCount !== at) return;
  if (!more) { button.disabled = false; return toast("The next puzzle could not be loaded. Check your connection and try again.", true); }
  run.pos += 1;
  window.scrollTo(0, 0);
  showTactic();
}

// ---- The daily routine's puzzles (routine.js) run here, one at a time.
const routineFace = () => `<span class="q-face course-face">${faceImg()}</span>`;
function routineCoachBox() {
  return `<div class="course-coach" id="r-coach" hidden><div class="course-who">${routineFace()}</div><p class="walk-say" id="r-say"></p></div>`;
}
// The page stays put when the coach speaks (it used to scroll the words above the
// dock on a phone; Sebastian found the jumping away from the board annoying).
function routineInView() {}
function routineSays(text) {
  const box = document.getElementById("r-coach"), el = document.getElementById("r-say");
  if (!box || !el) return;
  el.textContent = text;
  box.hidden = !text;
  if (text) routineInView(el);
}

// The drop-in: the first puzzle eases in with the game's last moves, later ones fast-forward.
async function routineLeadIn(run, t, frames, moves) {
  const live = () => state.tactics === run && run.current === t && document.getElementById("board");
  const root = view.querySelector(".puzzle"), board = view.querySelector(".board-wrap");
  let fen = frames[frames.length - 1].fen;
  const all = frames.slice(1).map((f) => ({ fen: f.fen, last: f.last ? squaresOf(f.last) : null }));
  for (const uci of moves) {
    const next = core.fenAfter(fen, [uci]);
    if (next === fen) break;
    fen = next;
    all.push({ fen, last: squaresOf(uci) });
  }
  await dropIn({ root, board, forward: !run.routine.first, frames: all, title: `${run.routine.first ? "⤓" : "▶"} The moves before it`,
    show: (f) => Board.show({ fen: f.fen, legal: [], interactive: false, last: f.last }) });
  if (!live()) return;
  const { puzzle } = t;
  Board.show({ fen: puzzle.fen, legal: core.legalMoves(puzzle.fen), interactive: true, last: puzzle.last ? squaresOf(puzzle.last) : null });
  tacticDock();
  tacticAsk(t);
}

// Your move in a routine puzzle: the clock starts, and a long think brings the
// coach's nudge towards the idea, later a ring on the piece to move.
function tacticAsk(t) {
  const run = state.tactics, h = run && run.routine;
  if (!h || run.current !== t) return;
  clearTimeout(t.nudge);
  t.askedAt = Date.now();
  if (h.quiet && h.quiet()) return;
  const at = t.at;
  const live = () => state.tactics === run && run.current === t && t.at === at && !t.shown && document.getElementById("board");
  t.nudge = setTimeout(() => {
    if (!live()) return;
    t.hints += 1;
    routineSays(h.hint());
    t.nudge = setTimeout(() => {
      if (!live()) return;
      t.hints += 1;
      const fen = tacticFen(t), uci = t.puzzle.solution[t.at];
      Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: tacticLast(t), arrows: [{ square: uci.slice(0, 2), color: "#e0b93a" }] });
      routineSays(h.ring);
    }, h.ringAfter - h.patient);
  }, h.patient);
}

function routineTacticDone(run, t) {
  const h = run.routine, { puzzle } = t;
  clearTimeout(t.nudge);
  run.current = null;
  const result = { slips: t.slips, revealed: Boolean(t.shown), hints: t.hints, moves: t.times.length, slow: t.times.some((ms) => ms > h.slowAfter) };
  const said = h.done(result), words = typeof said === "string" ? said : said.say;
  const first = puzzle.solution[0];
  const idea = ideas(puzzle.fen, first, puzzle.me);
  document.getElementById("prompt").remove();
  setNote("");
  document.getElementById("result").innerHTML = `
    <div class="course-coach routine-say"><div class="course-who">${routineFace()}</div><p class="walk-say">${esc(words)}</p></div>
    <div id="replay"></div>
    <div class="card idea">
      <h2>${esc(core.sanOf(puzzle.fen, first))}</h2>
      <p>${esc(describe(puzzle.fen, first, puzzle.me).replace(/^./, (c) => c.toUpperCase()))}.${idea.words ? ` <strong>Idea:</strong> ${esc(idea.words)}` : ""}</p>
      ${puzzle.slip ? `<p class="muted">In your game you played ${esc(puzzle.slip)}.</p>` : ""}
    </div>`;
  tacticLine(t);
  document.getElementById("dock").innerHTML = `<div><button class="btn" id="routine-next">${esc((said && said.button) || "Next")}</button></div>`;
  routineInView(document.querySelector("#result .walk-say"));
  document.getElementById("routine-next").onclick = () => { if (state.tactics !== run) return; state.tactics = null; window.scrollTo(0, 0); h.next(); };
}

const LEAD_MS = 650, AFTER_MS = 750, AFTER_PLIES = 4, AFTER_NODES = 60000, AFTER_WAIT_MS = 3000;

// The moves before the puzzle, one after another, then the board is yours.
async function tacticLeadIn(run, t, frames, moves) {
  const live = () => state.tactics === run && run.current === t && document.getElementById("board");
  await wait(450);
  for (const frame of frames.slice(1)) {
    if (!live()) return;
    Board.show({ fen: frame.fen, legal: [], interactive: false, last: frame.last ? squaresOf(frame.last) : null });
    await wait(LEAD_MS);
  }
  let fen = frames[frames.length - 1].fen;
  for (const uci of moves) {
    if (!live()) return;
    const next = core.fenAfter(fen, [uci]);
    if (next === fen) break;                       // not a legal move: show the puzzle as it is
    fen = next;
    Board.show({ fen, legal: [], interactive: false, last: squaresOf(uci) });
    await wait(LEAD_MS);
  }
  if (!live()) return;
  const { puzzle } = t;
  Board.show({ fen: puzzle.fen, legal: core.legalMoves(puzzle.fen), interactive: true, last: puzzle.last ? squaresOf(puzzle.last) : null });
  tacticDock();
  tacticAsk(t);
}

// After the solution the game goes on for a couple of moves (the engine's best
// play for both sides), so you see what the idea brought. "Next puzzle" does not wait for it.
async function tacticPlayOn(run, pos, fen, r) {
  const live = () => state.tactics === run && run.pos === pos && !run.current && document.getElementById("next-tactic");
  let pv = [];
  try {
    const board = new Chess(fen);
    if (board.isGameOver()) return;
    pv = (await state.engine.evaluate(fen, AFTER_NODES, AFTER_WAIT_MS)).pv || [];
  } catch (err) { return; }
  const moves = [];
  let at = fen;
  for (const uci of pv.slice(0, AFTER_PLIES)) {
    const next = core.fenAfter(at, [uci]);
    if (next === at) break;
    moves.push(uci);
    at = next;
  }
  if (!moves.length || !live()) return;
  // They join the line, and it plays on by itself if you have not started to look around in it.
  const { fens, lasts, moves: all } = playable(r.fens[0], [...r.moves.map((m) => m.uci), ...moves], r.lasts[0]), waiting = !r.touched && r.index === r.moves.length && !r.timer;
  r.then = r.moves.length;
  if ((r.sure || 0) >= r.then) r.sure = all.length;       // the engine's own moves: best moves too
  Object.assign(r, { fens, lasts, moves: all });
  if (state.replay !== r) return;
  scoreReplay(r);
  if (waiting) autoplay(AFTER_MS);
  else renderReplay();
}

// The line of a solved puzzle under the board. Did you find another move that is as good? Then yours, and the puzzle's beside it.
// `sure`: the moves are best moves (a puzzle's solution); not in your own puzzles, which are the moves of your game.
function tacticLine({ puzzle: { fen, solution, last }, yours }, sure = true) {
  const line = (ucis, more) => playable(fen, ucis, last ? squaresOf(last) : null, { sure: sure ? ucis.length : 0, ...more });
  if (!yours) return lineStands(line(solution));
  const before = core.fenAfter(fen, yours.slice(0, -1));
  const lines = [line(yours, { name: "Your line", played: true }), line(solution, { name: `Puzzle: ${core.sanOf(before, solution[yours.length - 1])}` })];
  for (const r of lines) r.lines = lines;
  return lineStands(lines[0]);
}

const tacticFen = (t) => core.fenAfter(t.puzzle.fen, t.puzzle.solution.slice(0, t.at));
const tacticLast = (t) => (t.at ? squaresOf(t.puzzle.solution[t.at - 1]) : t.puzzle.last ? squaresOf(t.puzzle.last) : null);

function tacticDock() {
  const dock = document.getElementById("dock");
  if (!dock) return;
  dock.innerHTML = `<div><button class="btn quiet" id="show-move">Show me the move</button></div>`;
  document.getElementById("show-move").onclick = () => tacticReveal("");
}

async function tacticMove(uci) {
  const run = state.tactics, t = run && run.current;
  if (!t) return;
  const { solution } = t.puzzle, fen = tacticFen(t), san = core.sanOf(fen, uci), counts = latest(t);
  // Any mate ends the puzzle, as on Lichess.
  let mates = false;
  try { const b = new Chess(fen); b.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); mates = b.isCheckmate(); } catch (err) { mates = false; }
  // A different move that is just as good counts too.
  let also = false, why = null, close = false, slowMate = false;
  if (uci !== solution[t.at] && !mates) {
    setNote("Checking your move…");
    // The check may not hold up the puzzle: without an answer in time the move
    // is handed back, and it does not count as a wrong try.
    const seen = await Promise.race([tacticAlternative(fen, uci, solution[t.at]), wait(CHECK_MS).then(() => null)]);
    if (state.tactics !== run || run.current !== t || !counts()) return;
    if (seen) ({ also, why, close, slowMate } = seen);
    else {
      track("tactic-check-failed");
      Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: tacticLast(t) });
      setNote(`${san} could not be checked just now. It is not the puzzle's move: try again.`);
      return;
    }
  }
  if (uci !== solution[t.at] && !mates && !also) {
    if (close) return closeTry({ fen, uci, last: tacticLast(t), slowMate });
    t.tries += 1;
    t.slips += 1;
    // A Quest course tactic has no second try: the move is shown and the stage is lost.
    if (t.tries >= TACTIC_TRIES || (run.quest && run.quest.flawless)) { Board.react("bad"); return tacticReveal(bare(why.text)); }
    return wrongTry({ fen, uci, last: tacticLast(t), why, left: TACTIC_TRIES - t.tries });
  }
  Board.react("good");
  clearTimeout(t.nudge);
  if (t.askedAt) { t.times.push(Date.now() - t.askedAt); t.askedAt = 0; }
  if (run.routine) routineSays("");
  if ((mates || also) && uci !== solution[t.at]) {
    if (also) t.also = { san, best: core.sanOf(fen, solution[t.at]) };
    t.yours = [...solution.slice(0, t.at), uci];
    t.mate = uci;
    t.mateFen = core.fenAfter(fen, [uci]);
    t.at = solution.length;
  }
  else t.at += 1;
  t.tries = 0;
  document.getElementById("dock").innerHTML = "";
  if (t.at >= solution.length) {
    Board.show({ fen: t.mate ? core.fenAfter(fen, [uci]) : tacticFen(t), legal: [], interactive: false, last: squaresOf(uci) });
    return tacticDone();
  }
  Board.show({ fen: tacticFen(t), legal: [], interactive: false, last: squaresOf(uci) });
  setNote(`${san}. Right. Your opponent is replying…`);
  await wait(700);
  if (state.tactics !== run || run.current !== t) return;
  const reply = solution[t.at], replySan = core.sanOf(tacticFen(t), reply);
  t.at += 1;
  if (t.at >= solution.length) {
    Board.show({ fen: tacticFen(t), legal: [], interactive: false, last: squaresOf(reply) });
    return tacticDone();
  }
  const next = tacticFen(t);
  Board.show({ fen: next, legal: core.legalMoves(next), interactive: true, last: squaresOf(reply) });
  const step = t.puzzle.steps && t.puzzle.steps[(t.at - 2) / 2];
  setNote(`Your opponent replied ${replySan}. ${step ? `💡 ${step}` : "Find your next move."}`);
  tacticDock();
  tacticAsk(t);
}

const ALT_NODES = 80000;
const ALT_MS = 4000;      // per position: the engine answers with what it has by then
const CHECK_MS = 10000;   // the whole check, waiting for a busy engine included
/**
 * Is `uci` as good as the puzzle's move `best`? Only the best move takes a puzzle on (Sebastian, 2026-12-24: "Only proceed
 * with the puzzles when you make the best move"): another one only when Stockfish rates it just as good (core.bestTry; a
 * mate needs a mate as quick). In your own puzzles `best` is the move you played, so a move at least as good counts.
 * Resolves to {also, close, slowMate, why}: whether it counts; if not, whether it is a good move all the same (no wrong try)
 * and otherwise the reason (core.whyNot); to null when the engine could not say.
 */
async function tacticAlternative(fen, uci, best) {
  try {
    const got = await core.bestTry(state.engine, fen, core.sanOf(fen, uci), core.sanOf(fen, best), ALT_NODES, ALT_MS);
    return { also: got.best, close: got.close, slowMate: got.slowMate, why: got.best ? null : got.why };
  } catch (err) {
    return null;      // the engine failed: nobody knows, so the try is not counted
  }
}

// Show the move with an arrow. It is then played for you, unless that option is off.
async function tacticReveal(lead) {
  const t = state.tactics && state.tactics.current;
  if (!t) return;
  const fen = tacticFen(t), uci = t.puzzle.solution[t.at];
  latest(t);
  if (!t.tries) t.slips += 1;
  t.shown = true;
  Board.show({ fen, legal: [uci], interactive: true, last: tacticLast(t), arrows: [{ uci, color: MINE }] });
  const auto = autoPlay(), at = t.at;
  setNote(`${lead ? lead + " " : ""}The move is ${core.sanOf(fen, uci)} (green arrow).${auto ? "" : " Play it to go on."}`);
  document.getElementById("dock").innerHTML = "";
  if (!auto) return;
  await reading(lead);
  if (state.tactics && state.tactics.current === t && t.at === at && document.getElementById("note")) tacticMove(uci);
}

function tacticDone() {
  const run = state.tactics, t = run.current, { puzzle } = t;
  if (run.routine) return routineTacticDone(run, t);
  const clean = t.slips === 0;
  // A retried puzzle keeps its first result in the Quest: the first attempt is the one that scores.
  if (run.results.length <= run.pos) {
    run.results.push({ clean, slips: t.slips });
    if (run.feed) {
      run.feed.done(run, puzzle, clean);
      view.querySelector(".run-strip").outerHTML = run.feed.strip(run);
      wireRunStrip();
    }
  }
  run.current = null;
  // A Quest tile opens the next one only when solved without a slip.
  const tile = run.quest && run.quest.map ? run.quest.tiles[run.pos] : null;
  if (tile && clean) quest.passTile(run.quest.level, tile);
  if (tile && run.results.length === run.pos + 1 && !run.results[run.pos].rated) {
    run.results[run.pos].rated = true;
    quest.ratePuzzle(questPuzzleRating(), puzzle.qr, clean);
  }
  const endFen = t.mateFen || core.fenAfter(puzzle.fen, puzzle.solution);
  if (run.plan) planSolved(puzzle.id, clean);
  if (run.own) own.puzzleSolved(puzzle.id, clean);
  const first = puzzle.solution[0];
  const idea = ideas(puzzle.fen, first, puzzle.me);
  const last = !run.feed && run.pos + 1 >= run.puzzles.length;
  const about = run.feed ? run.feed.themes(puzzle) : [];
  document.getElementById("prompt").remove();
  document.getElementById("verdict").innerHTML = `<div class="verdict ${clean ? "success" : "warning"} slim">${tile && !clean ? `<strong>Not clean: tile ${tile} stays.</strong> A new puzzle is waiting on it.</div>` : `<strong>${t.also && clean ? (run.own ? `Solved. ${esc(t.also.san)} is just as good; you played ${esc(t.also.best)}.` : `Solved. ${esc(t.also.san)} is just as good; the puzzle's move was ${esc(t.also.best)}.`) : clean ? "Solved." : t.shown ? "Solved with the move shown." : `Solved, after ${t.slips} wrong ${t.slips === 1 ? "try" : "tries"}.`}</strong></div>`}`;
  document.getElementById("result").innerHTML = `
    <div class="card idea">
      <p class="eyebrow">The idea${run.feed && run.angle === "mixed" ? "" : ` · ${esc(run.name)}`}</p>
      <h2>${esc(core.sanOf(puzzle.fen, first))}</h2>
      <p>${esc(describe(puzzle.fen, first, puzzle.me).replace(/^./, (c) => c.toUpperCase()))}.${idea.words ? ` <strong>Idea:</strong> ${esc(idea.words)}` : ""}</p>
      ${about.length ? `<div class="plan-chips">${about.map((x) => `<button class="plan-chip" data-run-set="${esc(x.key)}">${esc(x.name)}</button>`).join("")}</div>` : ""}
      ${puzzle.slip ? `<p class="muted">In your game you played ${esc(puzzle.slip)}.</p>` : ""}
      ${run.plan || run.own || puzzle.own ? "" : `<p class="muted"><a href="https://lichess.org/training/${esc(puzzle.id)}" target="_blank" rel="noopener">This puzzle on Lichess ↗</a></p>`}
    </div>`;
  setNote("");
  document.getElementById("dock").innerHTML = `<div class="pair">
      <button class="btn quiet" id="again">Retry this puzzle</button>
      <button class="btn" id="next-tactic">${last ? "Finish" : "Next puzzle"}</button></div>`;
  if (run.goal && run.results.length === run.goal.n) {          // the drill of a video is over; the puzzles go on for who wants more
    run.goal.met();
    document.getElementById("dock").innerHTML = `<div class="pair">
      <button class="btn quiet" id="next-tactic">More puzzles</button>
      <button class="btn" id="goal-next">${esc(run.goal.name)}</button></div>`;
    document.getElementById("goal-next").onclick = () => { state.tactics = null; window.scrollTo(0, 0); run.goal.go(); };
  }
  // Again: the first try is the one that counts in the Quest and in a run at your level.
  const again = document.getElementById("again");
  if (again) again.onclick = () => { if (!run.quest && !run.feed) run.results.pop(); showTactic(); };
  document.getElementById("next-tactic").onclick = () => { if (run.feed) return nextOfRun(run); run.pos += 1; window.scrollTo(0, 0); showTactic(); };
  for (const b of view.querySelectorAll("[data-run-set]")) b.onclick = () => openRun(b.dataset.runSet);
  if (tile) {
    const level = run.quest.level;
    document.getElementById("dock").innerHTML = `<div class="pair">
      <button class="btn quiet" id="to-map">The map</button>
      <button class="btn" id="next-tile">${clean ? (last ? "Back to the map" : `Tile ${tile + 1}`) : "New puzzle"}</button></div>`;
    document.getElementById("to-map").onclick = () => { state.tactics = null; window.scrollTo(0, 0); showQuest(level); };
    document.getElementById("next-tile").onclick = () => {
      window.scrollTo(0, 0);
      if (!clean) { state.tactics = null; return questPuzzleRun(level, tile, false); }
      run.pos += 1;
      showTactic();
    };
  }
  const r = tacticLine(t, !run.own);
  if (!run.own) tacticPlayOn(run, run.pos, endFen, r);
}

function tacticSummary() {
  const run = state.tactics;
  const results = (run && run.results) || [];
  state.tactics = null;
  if (run && run.quest) return questPuzzlesDone(run, results);
  if (run && run.own) return ownPuzzlesDone(run, results);
  setNav(null, { tries: [] });
  document.getElementById("app").dataset.view = "";
  const clean = results.filter((r) => r.clean).length, page = cameFrom(), missed = slipsOf(run, results);
  view.innerHTML = `<div class="card"><p class="eyebrow">Tactics · ${esc(run ? run.name : "")}</p>
      <h2>${clean} of ${results.length} solved first time</h2>
      ${missedBoards(missed)}${againButton(missed)}
      ${run && run.plan ? "" : `<button class="btn" id="more-tactics">Five more of this theme</button>`}
      <button class="btn secondary" id="tactics-home">${page.label}</button></div>`;
  const more = document.getElementById("more-tactics");
  if (more) more.onclick = () => startTactics(run.angle, run.name, run.home);
  document.getElementById("tactics-home").onclick = () => goBackTo(page);
  onceMore(() => { state.tactics = { ...run, puzzles: missed.map((m) => m.puzzle), pos: 0, results: [], current: null }; showTactic(); });
}
// The puzzles of a tactics run that took more than one try.
const slipsOf = (run, results) => ((run && run.puzzles) || []).filter((p, i) => results[i] && !results[i].clean)
  .map((puzzle) => ({ puzzle, fen: puzzle.fen, uci: puzzle.solution[0], last: puzzle.last }));

// ------------------------------------------------------ your own puzzles
// A stretch of moves you picked from one of your games (mypuzzles.js), played
// in the tactics runner: you find your moves, the replies are the game's.
const ownPuzzle = (p) => ({ id: p.id, fen: p.fen, me: p.fen.split(" ")[1], solution: p.sol, last: p.last || null,
  lastSan: p.lastSan || "", source: p.source || "", move: p.move || Number(p.fen.split(" ")[5]) || 1 });

function startOwnPuzzles(ids = null, back = showCoachSetup) {
  const all = own.myPuzzles();
  // Played all together: the ones not solved cleanly yet come first.
  const list = ids ? ids.map((id) => all.find((p) => p.id === id)).filter(Boolean)
    : [...all.filter((p) => !p.clean), ...all.filter((p) => p.clean)];
  if (!list.length) return back();
  state.puzzle = null;
  state.replay = null;
  state.coachGame = null;
  state.tactics = { angle: null, own: true, name: "Your own puzzles", puzzles: list.map(ownPuzzle), pos: 0, results: [], back };
  window.scrollTo(0, 0);
  track("own-puzzles");
  showTactic();
}

function ownPuzzlesDone(run, results) {
  window.scrollTo(0, 0);
  if (results.length < 2) return run.back();
  setNav(null, { tries: [] });
  document.getElementById("app").dataset.view = "";
  const clean = results.filter((r) => r.clean).length, missed = slipsOf(run, results);
  view.innerHTML = `<div class="card"><p class="eyebrow">Your own puzzles</p>
      <h2>${clean} of ${results.length} solved first time</h2>
      ${missedBoards(missed)}${againButton(missed)}
      <button class="btn spaced" id="own-back">Back</button></div>`;
  document.getElementById("own-back").onclick = () => { window.scrollTo(0, 0); run.back(); };
  onceMore(() => startOwnPuzzles(missed.map((m) => m.puzzle.id), run.back));
}


// Your own puzzles as a card: play them all, play one, or remove one.
// On a computer both lists are boards, like the themes on the Puzzles page; on a phone they are rows.
const OWN_WIDE = 8;                       // boards in view, the others are behind "All …"
const rowPic = (fen, side, last) => (onWide() ? `<span class="row-pic">${stillBoard(fen, side, last)}</span>` : "");
function gameEnd(g) {
  const moves = own.gameMoves(g);
  return { fen: core.fenAfter(new Chess().fen(), moves), last: squaresOf(moves[moves.length - 1]) };
}
function ownList(rows, shown, all) {
  const n = onWide() ? OWN_WIDE : shown;
  return `<div class="own-rows">${rows.slice(0, n).join("")}</div>
    ${rows.length > n ? `<details class="more-games"><summary>${all}</summary><div class="own-rows">${rows.slice(n).join("")}</div></details>` : ""}`;
}

function ownPuzzlesCard() {
  const list = own.myPuzzles();
  if (!list.length) return "";
  const row = (p) => {
    const n = own.puzzleLength(p);
    let first = "";
    try { first = core.sanOf(p.fen, p.sol[0]); } catch (err) { first = ""; }
    return `<div class="own-row"><button class="game-row" data-own="${esc(p.id)}">${rowPic(p.fen, p.fen.split(" ")[1])}
        <span class="mark${p.clean ? " win" : ""}">${p.clean ? "✓" : "✂"}</span>
        <span class="who"><span>Move ${p.move} · ${n} ${n === 1 ? "move" : "moves"}</span><small>${esc(p.source)}</small></span>
      </button><button class="own-x" data-own-remove="${esc(p.id)}" aria-label="Remove this puzzle">✕</button></div>`;
  };
  return `<div class="card coach-setup own-list"><h2>Your own puzzles</h2>
    <button class="btn" id="own-play">Play ${list.length === 1 ? "it" : `all ${list.length}`}</button>
    ${ownList(list.map(row), 4, `All ${list.length}`)}
  </div>`;
}

// Your finished games against the coach: tap one to review it and cut puzzles from it.
function coachGamesCard() {
  const games = own.coachGames();
  if (!games.length) return "";
  const made = new Map();
  for (const p of own.myPuzzles()) if (p.game) made.set(p.game, (made.get(p.game) || 0) + 1);
  const row = (g) => {
    const res = g.score === 1 ? "Win" : g.score === 0 ? "Loss" : "Draw";
    const n = Math.ceil(own.gameMoves(g).length / 2), cut = made.get(g.id) || 0;
    const end = onWide() ? gameEnd(g) : null;
    return `<button class="game-row" data-coach-game="${esc(g.id)}">${end ? rowPic(end.fen, g.me, end.last) : ""}
      <span class="mark ${res.toLowerCase()}">${RESULT_MARK[res]}</span>
      <span class="who"><span>${esc(g.who || "Coach")} · ${g.elo}</span>
        <small>${g.me === "w" ? "White" : "Black"} · ${n} moves · ${dayText(g.at)}</small></span>
      <span class="count">${cut ? `✂ ${cut}` : "›"}</span></button>`;
  };
  return `<div class="card coach-setup own-list"><h2>Your games</h2>
    ${ownList(games.map(row), 5, `All ${games.length} games`)}
  </div>`;
}

// Wires both cards wherever they are shown; `again` redraws that page.
function wireOwnLists(again, backLabel) {
  const play = document.getElementById("own-play");
  if (play) play.onclick = () => startOwnPuzzles(null, again);
  for (const b of view.querySelectorAll("[data-own]")) b.onclick = () => startOwnPuzzles([b.dataset.own], again);
  for (const b of view.querySelectorAll("[data-own-remove]")) b.onclick = () => {
    if (!b.classList.contains("sure")) {
      // Two taps: the first one asks.
      b.classList.add("sure");
      b.textContent = "Remove?";
      setTimeout(() => { if (b.isConnected) { b.classList.remove("sure"); b.textContent = "✕"; } }, 3000);
      return;
    }
    own.removePuzzle(b.dataset.ownRemove);
    again();
  };
  for (const b of view.querySelectorAll("[data-coach-game]")) b.onclick = () => {
    const g = own.coachGames().find((x) => x.id === b.dataset.coachGame);
    if (!g) return;
    const name = g.who || "the coach";
    openReview({ moves: own.gameMoves(g), me: g.me, title: `You vs ${name} · level ${g.elo}`, back: again, backLabel,
      source: `${g.who || "Coach"} · level ${g.elo}`, gameId: g.id, oppElo: g.elo });
  };
}

// ----------------------------------------------------------------- news
// What is being played in the chess world right now, from Lichess's public list
// of official broadcasts: the top event, its latest finished game at the turning
// point, and what else is on. Read fresh, at most once every ten minutes.
const NEWS_KEY = "chess-coach.news", NEWS_AGE = 10 * 60 * 1000;
const BROADCASTS = "https://lichess.org/api/broadcast";

async function loadNews() {
  try {
    const kept = JSON.parse(sessionStorage.getItem(NEWS_KEY));
    if (kept && Date.now() - kept.at < NEWS_AGE) return kept.news;
  } catch (err) { /* read it again */ }
  const top = JSON.parse(await download(`${BROADCASTS}/top?page=1`));
  const active = (top.active || []).filter((a) => a && a.tour && a.tour.name);
  const news = { events: active.slice(0, 7).map((a) => ({
    name: a.tour.name, url: a.tour.url, image: a.tour.image || "", info: a.tour.info || {},
    round: (a.round && a.round.name) || "", live: Boolean(a.round && a.round.ongoing), id: a.tour.id,
    roundId: (a.round && a.round.id) || "" })), game: null };
  if (news.events.length) {
    try {
      const tour = JSON.parse(await download(`${BROADCASTS}/${encodeURIComponent(news.events[0].id)}`));
      const done = (tour.rounds || []).filter((r) => r.finished);
      const round = done[done.length - 1];
      if (round) news.game = { round: round.name, pgn: (await download(`${BROADCASTS}/round/${encodeURIComponent(round.id)}.pgn`)).slice(0, 60000) };
    } catch (err) { /* the event still shows without its game */ }
  }
  try { sessionStorage.setItem(NEWS_KEY, JSON.stringify({ at: Date.now(), news })); } catch (err) { /* a convenience only */ }
  return news;
}

const safeUrl = (url) => (/^https:\/\//.test(String(url || "")) ? String(url) : "");

// ------------------------------------------------------------- streamers
// Who is streaming chess right now (Lichess's live streamers and Chess.com's
// streamer list), and a hand-picked list of well-known streamers with their
// channels. The list works without a connection; the live part needs one.
const STREAMS_KEY = "chess-coach.streams", STREAMS_AGE = 3 * 60 * 1000, LIVE_SHOWN = 5;
const TWITCH = "https://www.twitch.tv/", YOUTUBE = "https://www.youtube.com/";
const STREAMERS = [
  { name: "Hikaru Nakamura", title: "GM", twitch: "gmhikaru", youtube: "@GMHikaru", chesscom: "hikaru" },
  { name: "GothamChess", who: "Levy Rozman", title: "IM", twitch: "gothamchess", youtube: "@GothamChess", chesscom: "gothamchess" },
  { name: "BotezLive", who: "Alexandra and Andrea Botez", twitch: "botezlive", youtube: "@BotezLive", chesscom: "alexandrabotez" },
  { name: "Anna Cramling", title: "WFM", twitch: "annacramling", youtube: "@AnnaCramling", chesscom: "annacramling" },
  { name: "Eric Rosen", title: "IM", twitch: "imrosen", youtube: "user/RosenChess", lichess: "ericrosen" },
  { name: "Chessbrah", who: "Aman Hambleton and Eric Hansen", title: "GM", twitch: "chessbrah", youtube: "@chessbrah", chesscom: "chessbrah" },
  { name: "Ben Finegold", title: "GM", twitch: "itsbenandkaren", youtube: "@GMBenjaminFinegold", chesscom: "gmbenjaminfinegold" },
  { name: "agadmator", youtube: "@agadmator" },
  { name: "ChessNetwork", twitch: "chessnetwork", youtube: "@ChessNetwork", lichess: "chessnetwork" },
  { name: "Maxime Vachier-Lagrave", title: "GM", twitch: "mvlchess", chesscom: "lyonbeast" },
];

// A channel's address without the scheme, "www." or a trailing "/live", so the
// same channel from two sources is seen as one.
const channelKey = (url) => String(url || "").toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/(live)?$/, "");

async function loadStreams() {
  try {
    const kept = JSON.parse(sessionStorage.getItem(STREAMS_KEY));
    if (kept && Date.now() - kept.at < STREAMS_AGE) return kept.streams;
  } catch (err) { /* read it again */ }
  const [li, cc] = await Promise.allSettled([
    download("https://lichess.org/api/streamer/live").then(JSON.parse),
    download("https://api.chess.com/pub/streamers").then(JSON.parse),
  ]);
  if (li.status === "rejected" && cc.status === "rejected") throw li.reason;
  const live = [], avatars = {};
  for (const s of li.status === "fulfilled" && Array.isArray(li.value) ? li.value : []) {
    const info = s.streamer || {}, stream = s.stream || {};
    const url = stream.service === "youtube" ? info.youtube : info.twitch;
    if (!safeUrl(url)) continue;
    // Lichess asks streamers to put "lichess.org" in their title; it says nothing here.
    const status = String(stream.status || "").replace(/\s*[|·-]?\s*lichess\.org\b\s*/gi, " ").trim();
    live.push({ name: String(info.name || s.name).trim(), title: s.title || "", status: status || info.headline || "",
      service: stream.service === "youtube" ? "YouTube" : "Twitch", lang: (stream.lang || "").slice(0, 2),
      url, image: info.image || "", lichess: String(s.id || "").toLowerCase(), from: "Lichess" });
  }
  for (const s of cc.status === "fulfilled" ? (cc.value.streamers || []) : []) {
    const user = String(s.username || "").toLowerCase();
    if (STREAMERS.some((p) => p.chesscom === user)) avatars[user] = s.avatar || "";
    if (!s.is_live) continue;
    const curated = STREAMERS.some((p) => p.chesscom === user);
    if (s.is_community_streamer && !curated) continue;
    const on = (s.platforms || []).find((p) => p.is_live) || {};
    const url = on.stream_url || s.twitch_url;
    if (!safeUrl(url)) continue;
    live.push({ name: s.username, title: "", status: "", service: on.type === "youtube" ? "YouTube" : "Twitch", lang: "",
      url, channel: on.channel_url || "", image: s.avatar || "", chesscom: user, from: "Chess.com" });
  }
  // One row per channel: a streamer on both sites shows once.
  const seen = new Set(), streams = { live: [], avatars };
  for (const s of live) {
    const keys = [channelKey(s.url), channelKey(s.channel)].filter(Boolean);
    if (keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    s.pick = STREAMERS.findIndex((p) => (s.chesscom && p.chesscom === s.chesscom) || (s.lichess && p.lichess === s.lichess)
      || (p.twitch && channelKey(s.url) === `twitch.tv/${p.twitch}`));
    if (s.pick >= 0) Object.assign(s, { name: STREAMERS[s.pick].name, title: STREAMERS[s.pick].title || s.title });
    streams.live.push(s);
  }
  // The well-known names first, then titled players, then the rest.
  const rank = (s) => (s.pick >= 0 ? s.pick : 100 + (s.title ? 0 : 50));
  streams.live.sort((a, b) => rank(a) - rank(b));
  try { sessionStorage.setItem(STREAMS_KEY, JSON.stringify({ at: Date.now(), streams })); } catch (err) { /* a convenience only */ }
  return streams;
}

const initials = (name) => esc(String(name).split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase());
const avatar = (image, name) => `<span class="streamer-face">${safeUrl(image)
  ? `<img src="${esc(safeUrl(image))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}<span>${initials(name)}</span></span>`;
const titleTag = (title) => (title ? `<span class="title">${esc(title)}</span> ` : "");

/** The "Streaming now" card: who is live, the best-known first. A tap plays the
 *  stream in the player on this page; one that cannot play here opens its site. */
function liveStreamsCard(streams) {
  const rows = streams.live.map((s, i) => {
    const inner = `${avatar(s.image, s.name)}
      <span class="stream-text"><span class="stream-name">${titleTag(s.title)}${esc(s.name)}</span>
        ${s.status ? `<span class="stream-status">${esc(s.status)}</span>` : ""}</span>
      <span class="stream-where">${esc(s.service)}${s.lang && s.lang !== "en" ? ` · ${esc(s.lang.toUpperCase())}` : ""}</span>`;
    const extra = i >= LIVE_SHOWN ? " extra" : "";
    return embedOf(s)
      ? `<button type="button" class="stream-row${extra}" data-play="${esc(s.url)}">${inner}</button>`
      : `<a class="stream-row${extra}" href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${inner}</a>`;
  });
  const more = streams.live.length - LIVE_SHOWN;
  return `<p class="eyebrow"><span class="live">Live</span> Streaming now</p>
    <div class="stream-list">${rows.join("")}</div>
    ${more > 0 ? `<button class="btn quiet" id="streams-more">Show all ${streams.live.length}</button>` : ""}`;
}

// Bigger photos of the hand-picked streamers, from their Chess.com profiles.
// Kept a week on this device; the small ones from the streamer list stand in.
const FACES_KEY = "chess-coach.streamer-faces", FACES_AGE = 7 * 24 * 3600 * 1000;
async function loadFaces() {
  try {
    const kept = JSON.parse(localStorage.getItem(FACES_KEY));
    if (kept && Date.now() - kept.at < FACES_AGE) return kept.faces;
  } catch (err) { /* read them again */ }
  const faces = {};
  await Promise.all(STREAMERS.filter((p) => p.chesscom).map(async (p) => {
    try {
      const player = JSON.parse(await download(`https://api.chess.com/pub/player/${encodeURIComponent(p.chesscom)}`));
      if (safeUrl(player.avatar)) faces[p.chesscom] = player.avatar;
    } catch (err) { /* the small photo stays */ }
  }));
  if (Object.keys(faces).length) {
    try { localStorage.setItem(FACES_KEY, JSON.stringify({ at: Date.now(), faces })); } catch (err) { /* a convenience only */ }
  }
  return faces;
}

/** The well-known streamers as tiles, those on air first. */
function streamersCard(streams, faces = {}) {
  const liveOf = (p) => (streams ? streams.live.find((s) => s.pick === STREAMERS.indexOf(p)) : null);
  const list = [...STREAMERS].sort((a, b) => Boolean(liveOf(b)) - Boolean(liveOf(a)));
  return `<h2>Streamers${newTag("streamers")}</h2><div class="streamer-tiles">${list.map((p) => {
    const on = liveOf(p);
    const face = faces[p.chesscom] || (streams && p.chesscom ? streams.avatars[p.chesscom] : "");
    return `<div class="streamer-tile${on ? " on-air" : ""}">
      ${on ? `<span class="live">Live</span>` : ""}
      ${avatar(face, p.name)}
      <span class="stream-name">${titleTag(p.title)}${esc(p.name)}</span>
      ${p.who ? `<span class="stream-status">${esc(p.who)}</span>` : ""}
      ${on && embedOf(on) ? `<button type="button" class="btn tile-watch" data-play="${esc(on.url)}">Watch</button>` : ""}
      <span class="stream-links">${p.twitch ? `<a href="${TWITCH}${esc(p.twitch)}" target="_blank" rel="noopener">Twitch</a>` : ""}${p.youtube
        ? `<a href="${YOUTUBE}${esc(p.youtube)}" target="_blank" rel="noopener">YouTube</a>` : ""}</span>
    </div>`;
  }).join("")}</div>`;
}

// One live stream playing on the page, muted. Twitch and YouTube both allow their
// player on other sites; "Next stream" goes on to the next one that is live.
function embedOf(s) {
  const url = String(s.url || "");
  const twitch = url.match(/twitch\.tv\/([A-Za-z0-9_]{2,30})(?:[/?#]|$)/);
  if (twitch) return `https://player.twitch.tv/?channel=${twitch[1]}&parent=${encodeURIComponent(location.hostname)}&muted=true&autoplay=true`;
  const channel = url.match(/youtube\.com\/channel\/(UC[\w-]{10,})/);
  if (channel) return `https://www.youtube.com/embed/live_stream?channel=${channel[1]}&autoplay=1&mute=1`;
  const video = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|live\/)|youtu\.be\/)([\w-]{11})/);
  if (video) return `https://www.youtube.com/embed/${video[1]}?autoplay=1&mute=1`;
  return "";
}

let playerAt = 0;
let playStream = null;   // (url) => plays that stream in the player, while one is on the page
function mountPlayer(card, streams) {
  const list = streams.live.map((s) => ({ ...s, embed: embedOf(s) })).filter((s) => s.embed);
  if (!list.length) { noPlayer(card); return; }
  const box = card.querySelector(".player-box");
  playerAt %= list.length;
  const mark = () => {
    for (const el of view.querySelectorAll("[data-play]")) {
      el.classList.toggle("playing", el.dataset.play === list[playerAt].url);
    }
  };
  const paint = () => {
    const s = list[playerAt];
    box.innerHTML = `<p class="eyebrow"><span class="live">Live</span> ${titleTag(s.title)}${esc(s.name)}${newTag("media-player")}</p>
      <div class="player-frame"><iframe src="${esc(s.embed)}" title="${esc(s.name)} live" allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <div class="player-bar">
        ${list.length > 1 ? `<button class="btn" id="player-next">Next stream</button><span class="muted small">${playerAt + 1} / ${list.length}</span>` : ""}
        <a class="player-open" href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.service)} ↗</a>
      </div>`;
    const next = box.querySelector("#player-next");
    if (next) next.onclick = () => { playerAt = (playerAt + 1) % list.length; paint(); };
    mark();
  };
  playStream = (url) => {
    const at = list.findIndex((s) => s.url === url);
    if (at < 0) return false;
    if (at !== playerAt) { playerAt = at; paint(); }
    const seen = box.getBoundingClientRect();
    if (seen.top < 0 || seen.bottom > window.innerHeight) card.scrollIntoView({ block: "start" });
    return true;
  };
  card.classList.remove("waiting");
  paint();
}
/** Nobody to watch: the page goes without the player, and on a computer the cards take its place. */
function noPlayer(card) {
  card.remove();
  playStream = null;
  document.getElementById("app").dataset.layout = "quiet";
}

// Taps on "Watch" and on a live row play that stream here.
view.addEventListener("click", (event) => {
  const el = event.target.closest && event.target.closest("[data-play]");
  if (!el || document.getElementById("app").dataset.view !== "news") return;
  if (playStream && playStream(el.dataset.play)) { event.preventDefault(); return; }
  window.open(safeUrl(el.dataset.play), "_blank", "noopener");
});

// Fills the streamer cards once the live list is in. Without it the list of
// streamers still shows, and the "Streaming now" card and the player stay away.
async function fillStreams() {
  const liveCard = document.getElementById("streams-live"), listCard = document.getElementById("streamers");
  if (!listCard) return;
  for (const img of listCard.querySelectorAll(".streamer-face img")) img.onerror = () => img.remove();
  if (!canFetch()) { if (liveCard) liveCard.remove(); return; }
  let streams = null, faces = {};
  [streams, faces] = await Promise.all([loadStreams().catch(() => null), loadFaces().catch(() => ({}))]);
  if (document.getElementById("app").dataset.view !== "news") return;
  const live = document.getElementById("streams-live"), list = document.getElementById("streamers");
  if (list) list.innerHTML = streamersCard(streams, faces);
  if (live) {
    if (streams && streams.live.length) {
      live.innerHTML = liveStreamsCard(streams);
      live.hidden = false;
      // On a computer the list stands under the player, in one view with it.
      const side = document.getElementById("stream-player");
      if (side && matchMedia("(min-width: 960px)").matches) side.append(live);
      const more = document.getElementById("streams-more");
      if (more) more.onclick = () => { for (const row of live.querySelectorAll(".stream-row.extra")) row.classList.remove("extra"); more.remove(); };
    } else live.remove();
  }
  const player = document.getElementById("stream-player");
  if (player) { if (streams && streams.live.length) mountPlayer(player, streams); else noPlayer(player); }
  for (const img of view.querySelectorAll(".streamer-face img")) img.onerror = () => img.remove();
}

async function showNews() {
  state.puzzle = null;
  setNav("news");
  track("view-news");
  // The streamers always show; the broadcasts above them need Lichess.
  const streamCards = () => `<div class="card streams-live" id="streams-live" hidden></div>`;
  // The live game comes first, the stream under it (beside the page on a wide screen).
  const playerCard = () => `<div class="card stream-player waiting" id="stream-player"><div class="player-box"><p class="eyebrow">&nbsp;</p><div class="player-frame"></div></div></div>`;
  const listCard = () => `<div class="card wide streamers" id="streamers">${streamersCard(null)}</div>`;
  if (!canFetch()) {
    view.innerHTML = `${listCard()}<div class="card"><h2>Live events</h2>
      <p class="muted">Live events and streams show on the website: <a href="https://e4c5.org" target="_blank" rel="noopener">e4c5.org</a>.</p></div>`;
    fillStreams();
    return;
  }
  view.innerHTML = `<div class="card"><h2>Media</h2><p class="muted">Looking up what is being played right now…</p></div>
    ${playerCard()}${streamCards()}${listCard()}`;
  fillStreams();
  let news;
  try { news = await loadNews(); } catch (err) {
    if (document.getElementById("app").dataset.view !== "news") return;
    view.firstElementChild.outerHTML = `<div class="card"><h2>Live events</h2>
      <p class="muted">The live events could not be loaded just now (${esc((err && err.message) || "no connection")}).</p>
      <button class="btn quiet" id="news-again">Try again</button></div>`;
    document.getElementById("news-again").onclick = showNews;
    return;
  }
  if (document.getElementById("app").dataset.view !== "news") return;
  // The streamer cards may have been filled in meanwhile: keep them as they are.
  const kept = [...view.children].filter((el) => el.matches("#stream-player, #streams-live, #streamers"));
  // The playing stream is never moved: moving it would start it again.
  for (const el of [...view.children]) if (!kept.includes(el)) el.remove();
  if (!news.events.length) {
    view.insertAdjacentHTML("beforeend", `<p class="footnote">Sources: Lichess and Chess.com.</p>`);
    return;
  }
  const [main, ...rest] = news.events;
  const info = main.info;
  const facts = [info.players, info.format, info.location, info.tc].filter(Boolean);
  // The live game opens the page, then the stream, then the article about the
  // people at the board: who they are, how they stand, who plays whom today.
  let liveHtml = "";
  if (main.live && main.roundId) {
    liveHtml = `<div class="card lesson live-game" id="live-game">
      <p class="eyebrow"><span class="live">Live</span> ${esc([main.round, main.name].filter(Boolean).join(" · "))}</p>
      <div id="live-body"><p class="muted">Fetching the moves…</p></div>
    </div>`;
  }
  // The live board takes the place of the event's banner.
  let html = `<div id="player-slot"></div><div class="card event players-article" id="players-article">
      ${safeUrl(main.image) && !liveHtml ? `<img class="event-image" src="${esc(safeUrl(main.image))}" alt="" loading="lazy">` : ""}
      <p class="eyebrow">${main.live ? `<span class="live">Live</span> ` : "On now · "}${esc([main.round, main.name].filter(Boolean).join(" · "))}</p>
      <div id="players-body"><h2>Who is playing</h2><p class="muted">Looking up the players…</p></div>
      ${facts.length ? `<p class="muted small event-facts">${esc(facts.join(" · "))}</p>` : ""}
      <a class="btn" href="${esc(safeUrl(main.url))}" target="_blank" rel="noopener">Watch on Lichess ↗</a>
      ${safeUrl(info.website) ? `<a class="btn secondary" href="${esc(safeUrl(info.website))}" target="_blank" rel="noopener">Official site ↗</a>` : ""}
    </div>`;
  html += `<div id="streams-slot"></div>`;
  // The live game first, then your bot against the top player's (in the place the last finished game had).
  html += `<div class="card you-vs" id="you-vs"><p class="eyebrow">You vs the top board</p>
      <p class="muted">Finding who is playing…</p></div>`;
  if (rest.length) {
    html += `<div class="card"><h2>Also being played</h2>
      <div class="recommends">${rest.map((e) => `<a class="recommend" href="${esc(safeUrl(e.url))}" target="_blank" rel="noopener">
        <span class="what">${esc(e.name)}</span>
        ${e.live ? `<span class="count">Live</span>` : ""}
        <span class="why">${esc([e.round, e.info.location, e.info.format].filter(Boolean).join(" · "))}</span></a>`).join("")}</div>
    </div>`;
  }
  html += `<div id="list-slot"></div><p class="footnote">Sources: Lichess and Chess.com.</p>`;
  const player = kept.find((el) => el.id === "stream-player");
  const after = html.replace(`<div id="player-slot"></div>`, "");
  if (player) {
    for (const el of kept) if (el !== player) el.remove();
    player.insertAdjacentHTML("beforebegin", liveHtml);
    player.insertAdjacentHTML("afterend", after);
  } else view.innerHTML = liveHtml + after;
  for (const [slot, id] of [["streams-slot", "streams-live"], ["list-slot", "streamers"]]) {
    const card = kept.find((el) => el.id === id);
    if (card) document.getElementById(slot).replaceWith(card); else document.getElementById(slot).remove();
  }
  for (const img of view.querySelectorAll("img.event-image")) img.onerror = () => img.remove();
  if (main.live && main.roundId) followLive(main.roundId);
  playersArticle(main, news);
  youVs(main, news);
}

// ------------------------------------------------------- who is playing
// The round on now (or the last finished one) and every game of the event so far,
// read once per event and shared by the players article and the You vs card.
let eventPgnCache = null;   // { tourId, promise }
function eventPgns(main, news) {
  if (eventPgnCache && eventPgnCache.tourId === main.id) return eventPgnCache.promise;
  const promise = (async () => {
    let round = "";
    if (main.live && main.roundId) {
      try { round = await download(`${BROADCASTS}/round/${encodeURIComponent(main.roundId)}.pgn`); } catch (err) { /* use the finished round */ }
    }
    if (!round && news.game) round = news.game.pgn;
    let tour = "";
    try { tour = await download(`${BROADCASTS}/${encodeURIComponent(main.id)}.pgn`); } catch (err) { /* standings stay empty */ }
    return { round, tour };
  })();
  eventPgnCache = { tourId: main.id, promise };
  promise.catch(() => { eventPgnCache = null; });
  return promise;
}

/** Just the tag pairs of every game in a PGN, games not started yet included. */
function pgnHeads(text) {
  return String(text || "").replace(/\r/g, "").split(/\n\s*\n(?=\[)/).map((chunk) => {
    const head = {};
    for (const m of chunk.matchAll(/^\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]/gm)) head[m[1]] = m[2].replace(/\\(.)/g, "$1");
    return head;
  }).filter((h) => h.White && h.Black);
}

/** "Carlsen, Magnus" → "Magnus Carlsen". */
const fullName = (name) => {
  const [last, first] = String(name || "").split(",").map((x) => x.trim());
  return first ? `${first} ${last}` : last || "?";
};
const halves = (points) => `${Math.floor(points)}${points % 1 ? "½" : ""}`.replace(/^0½$/, "½");

/** Everyone in the event: rating, title, points so far, and today's game. */
function eventPlayers(roundPgn, tourPgn) {
  const players = new Map();
  const meet = (h, side) => {
    const name = h[side];
    if (!name || name === "?") return null;
    const p = players.get(name) || { name, elo: 0, title: "", fed: "", fideId: "", points: 0, played: 0, today: null };
    p.elo = Math.max(p.elo, Number(h[side + "Elo"]) || 0);
    p.title = h[side + "Title"] || p.title;
    p.fed = h[side + "Fed"] || h[side + "Federation"] || p.fed;
    p.fideId = h[side + "FideId"] || p.fideId;
    players.set(name, p);
    return p;
  };
  for (const h of pgnHeads(tourPgn)) {
    const score = { "1-0": [1, 0], "0-1": [0, 1], "1/2-1/2": [0.5, 0.5] }[h.Result];
    const w = meet(h, "White"), b = meet(h, "Black");
    if (score && w && b) { w.points += score[0]; b.points += score[1]; w.played++; b.played++; }
  }
  const round = pgnHeads(roundPgn);
  round.forEach((h, board) => {
    const w = meet(h, "White"), b = meet(h, "Black");
    if (w && b) {
      w.today = { against: b.name, colour: "White", board: board + 1, result: h.Result || "*" };
      b.today = { against: w.name, colour: "Black", board: board + 1, result: h.Result || "*" };
    }
  });
  const list = [...players.values()].sort((a, b) => b.points - a.points || b.elo - a.elo);
  const top = round[0] ? [round[0].White, round[0].Black].map((n) => players.get(n)).filter(Boolean) : [];
  return { list, top };
}

/** A one-line "who they are" from Wikipedia, only when the page is about a chess player. */
const wikiCache = new Map();
function whoIs(name) {
  if (!wikiCache.has(name)) {
    wikiCache.set(name, (async () => {
      try {
        const title = fullName(name).replace(/ /g, "_");
        const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}?redirect=true`);
        if (!r.ok) return null;
        const page = await r.json();
        const about = `${page.description || ""} ${page.extract || ""}`;
        if (page.type === "disambiguation" || !/chess/i.test(about)) return null;
        return { line: page.description || "", photo: safeUrl(page.thumbnail && page.thumbnail.source),
          url: safeUrl(page.content_urls && page.content_urls.desktop && page.content_urls.desktop.page) };
      } catch (err) { return null; }
    })());
  }
  return wikiCache.get(name);
}

async function playersArticle(main, news) {
  const body = () => document.getElementById("players-body");
  let pgns = null;
  try { pgns = await eventPgns(main, news); } catch (err) { /* shown below */ }
  if (!body()) return;
  const { list, top } = eventPlayers(pgns && pgns.round, pgns && pgns.tour);
  if (!list.length) {
    body().innerHTML = `<h2>${esc(main.name)}</h2><p class="muted">The players could not be read just now.</p>`;
    return;
  }
  const played = Math.max(...list.map((p) => p.played));
  const best = list[0].points, leaders = list.filter((p) => p.points === best);
  const rated = [...list].sort((a, b) => b.elo - a.elo)[0];
  const match = list.length === 2;
  const headline = match && played ? (list[0].points === list[1].points
      ? `${fullName(list[0].name)} and ${fullName(list[1].name)} are level at ${halves(list[0].points)}-${halves(list[1].points)}`
      : `${fullName(list[0].name)} leads ${fullName(list[1].name)} ${halves(list[0].points)}-${halves(list[1].points)}`)
    : !played ? `${fullName(rated.name)} heads the field`
    : leaders.length === 1 ? `${fullName(leaders[0].name)} leads on ${halves(best)}/${leaders[0].played}`
    : leaders.length === 2 ? `${fullName(leaders[0].name)} and ${fullName(leaders[1].name)} share the lead`
    : `${leaders.length} players share the lead on ${halves(best)}`;
  const gms = list.filter((p) => p.title === "GM").length;
  const lead = match ? (top.length === 2 ? `${fullName(top[0].name)} has White${main.round ? ` in ${main.round}` : ""}` : "A match") : [`${list.length} players${gms ? `, ${gms} grandmaster${gms === 1 ? "" : "s"}` : ""}`,
    top.length === 2 ? `Top board${main.live ? " now" : ""}: ${fullName(top[0].name)} vs ${fullName(top[1].name)}` : ""].filter(Boolean).join(". ");
  const tag = (p) => [p.title ? `<b class="title">${esc(p.title)}</b>` : "", p.fed ? esc(p.fed) : "", p.elo || ""].filter(Boolean).join(" ");
  const todayText = (p) => !p.today ? "" : p.today.result !== "*"
    ? `${p.today.result.replace("1/2-1/2", "½-½")} vs ${fideName(p.today.against)}`
    : `${main.live ? "playing" : "next"} ${fideName(p.today.against)}`;
  const row = (p, i) => `<li><span class="rank">${i + 1}</span>
      <span class="who"><span class="name">${esc(fullName(p.name))}</span> <span class="tag">${tag(p)}</span></span>
      <span class="pts">${played ? `${halves(p.points)}/${p.played}` : ""}</span>
      <span class="today">${esc(todayText(p))}</span></li>`;
  const shown = list.slice(0, 6), more = list.slice(6);
  body().innerHTML = `<h2>${esc(headline)}</h2>
    <p class="muted">${esc(lead)}.</p>
    ${top.length ? `<div class="faces">${top.map((p) => `<div class="face" data-name="${esc(p.name)}">
        <div class="photo">${esc(fullName(p.name).split(" ").map((w) => w[0]).slice(0, 2).join(""))}</div>
        <div><b>${esc(fullName(p.name))}</b><span class="tag"> ${tag(p)}</span>
          <p class="muted small line">${p.today ? `${p.today.colour} on board ${p.today.board}` : ""}${played ? ` · ${halves(p.points)}/${p.played} so far` : ""}</p></div></div>`).join("")}</div>` : ""}
    ${match ? "" : `<ol class="standings">${shown.map(row).join("")}</ol>`}
    ${more.length ? `<details class="more-players"><summary>All ${list.length} players</summary>
      <ol class="standings" start="7">${more.map((p, i) => row(p, i + 6)).join("")}</ol></details>` : ""}`;
  // Who they are, for the two on the top board, when Wikipedia knows them.
  for (const el of body().querySelectorAll(".face")) {
    whoIs(el.dataset.name).then((wiki) => {
      if (!wiki || !el.isConnected) return;
      if (wiki.photo) el.querySelector(".photo").innerHTML = `<img src="${esc(wiki.photo)}" alt="" width="52" height="52" loading="lazy" style="width:52px;height:52px;object-fit:cover;border-radius:50%">`;
      if (wiki.line) {
        const line = el.querySelector(".line");
        line.textContent = wiki.line.charAt(0).toUpperCase() + wiki.line.slice(1) + (line.textContent ? ` · ${line.textContent.replace(/^ · /, "")}` : "");
      }
      if (wiki.url) el.querySelector("b").innerHTML = `<a href="${esc(wiki.url)}" target="_blank" rel="noopener">${esc(fullName(el.dataset.name))}</a>`;
    });
  }
}

// ------------------------------------------------------ you vs a top player
// Your bot (built from your games) plays a bot of the highest-rated player in
// the event on now, built from their games in that event. See bots.js.
const fideName = (name) => String(name || "?").split(",")[0].trim();
let topBotCache = null;   // { tourId, bot }

async function topPlayerBot(main, news) {
  if (topBotCache && topBotCache.tourId === main.id) return topBotCache.bot;
  // Who is playing: today's round when it is live, otherwise the last finished one.
  const { round: roundPgn, tour: all } = await eventPgns(main, news);
  const seen = new Map();
  for (const g of core.listGames(roundPgn || "")) {
    for (const side of ["White", "Black"]) {
      const name = g.headers[side], elo = Number(g.headers[side + "Elo"]) || 0;
      if (name && (!seen.has(name) || seen.get(name) < elo)) seen.set(name, elo);
    }
  }
  const top = [...seen.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!top || !all) return null;
  // Their games: every round of this event so far.
  const theirs = core.listGames(all).filter((g) => g.headers.White === top[0] || g.headers.Black === top[0]);
  const bot = buildBot(await core.readMany(theirs.map((g) => g.pgn)), top[0], "broadcast");
  if (!bot) return null;
  bot.name = fideName(top[0]);
  if (top[1]) bot.rating = top[1];
  bot.event = main.name;
  topBotCache = { tourId: main.id, bot };
  return bot;
}

let yourBotCache = null;  // { key, bot }
async function yourBot() {
  const games = state.games.filter((g) => g.pgn), names = yourNames(games);
  if (!names.length) return null;
  const key = `${names} ${games.length} ${games[games.length - 1].id}`;
  if (yourBotCache && yourBotCache.key === key) return yourBotCache.bot;
  const bot = buildBot(await core.readMany(games.map((g) => g.pgn)), names, "mine");
  if (bot) bot.name = "You";
  yourBotCache = { key, bot };
  return bot;
}

async function youVs(main, news) {
  const card = () => document.getElementById("you-vs");
  let rival = null;
  try { rival = await topPlayerBot(main, news); } catch (err) { /* shown below */ }
  if (!card()) return;
  if (!rival) {
    card().innerHTML = `<p class="eyebrow">You vs the top board</p><p class="muted">The players' games could not be read just now.</p>`;
    return;
  }
  const you = await yourBot();
  if (!card()) return;
  if (!you) {
    card().innerHTML = `<h2>You vs ${esc(rival.name)}</h2>
      <p class="muted">Your bot plays ${esc(rival.name)}'s bot, move by move. Load your games first so your bot learns your openings and your level.</p>
      <button class="btn" id="you-vs-load">Load my games</button>`;
    document.getElementById("you-vs-load").onclick = () => go(showHome);
    return;
  }
  // You play White and Black in turn, one per visit to the page.
  let visits = 0;
  try {
    visits = Number(sessionStorage.getItem("chess-coach.youvs")) || 0;
    sessionStorage.setItem("chess-coach.youvs", String(visits + 1));
  } catch (err) { /* storage is switched off: White every time */ }
  const youWhite = visits % 2 === 0;
  card().innerHTML = `<h2>You vs ${esc(rival.name)}</h2>
    <p class="muted">Your bot (${you.rating}, from your ${you.games} games) plays ${esc(rival.name)}'s bot
      (${rival.rating}, from ${rival.games} game${rival.games === 1 ? "" : "s"} at ${esc(rival.event)}). Each plays their own openings at their own level.</p>
    <div id="you-vs-board"></div>`;
  later(() => import("./botsview.js?v=20261234a"), ({ mountBattle }) => mountBattle(document.getElementById("you-vs-board"),
    youWhite ? you : rival, youWhite ? rival : you,
    { flip: !youWhite, eyebrow: `You vs ${rival.name} · bots`, deps: { view, setNav, download, canFetch, toast, PIECES } }));
}

// The game in progress: read its moves now, then again every half minute for as
// long as the News page stays open. The board is redrawn only when a move came in.
let liveTimer = null;
function followLive(roundId) {
  clearInterval(liveTimer);
  let plies = -1;
  const read = async () => {
    const body = document.getElementById("live-body");
    if (!body || document.getElementById("app").dataset.view !== "news") return clearInterval(liveTimer);
    let game = null;
    try { game = liveGame(await download(`${BROADCASTS}/round/${encodeURIComponent(roundId)}.pgn`)); } catch (err) { /* try again next time */ }
    if (!document.getElementById("live-body")) return;
    if (!game) { if (plies < 0) body.innerHTML = `<p class="muted">The moves could not be read just now. Trying again shortly.</p>`; return; }
    if (game.plies === plies && !game.result) return;
    const fresh = plies >= 0 && game.plies > plies;
    plies = game.plies;
    const clock = (c) => (game.clocks[c] ? ` <span class="clock">${esc(game.clocks[c])}</span>` : "");
    body.innerHTML = `<h2>${esc(game.white)}${clock("w")} vs ${esc(game.black)}${clock("b")}</h2>
      <p class="muted">${esc([british(game.opening), game.result ? `Finished: ${game.result}` : game.board
        ? `Move ${game.move} · ${game.toMove === "w" ? game.white : game.black} to move` : "Not started yet"].filter(Boolean).join(" · "))}</p>
      ${game.board ? `<div class="lesson-board" id="live-board"></div>` : ""}
      ${game.result || safeUrl(game.url) ? `<p class="muted small">${game.result ? "The game is over. " : ""}${safeUrl(game.url) ? `<a href="${esc(safeUrl(game.url))}" target="_blank" rel="noopener">Follow move by move on Lichess ↗</a>` : ""}</p>` : ""}`;
    if (game.board) miniBoard(document.getElementById("live-board"), { ...game.board, start: game.board.frames.length - 1 });
    if (fresh) toast("A new move was played.");
    if (game.result) clearInterval(liveTimer);
  };
  read();
  liveTimer = setInterval(read, 30000);
}

// ---------------------------------------------------------------- boot
// ---------------------------------------------------------- drop-in run
// Three puzzles in one run: opening, middlegame and endgame, from one of your
// own games wherever it has them. Each stage starts with the drop-in: you fall
// towards the board while the game's moves play out, so the run feels like one
// whole game. The last stage is a finish: a mate, or a line that leaves you at
// least 9 points of material up, after which your opponent resigns.
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const FINALE_NODES = 120000, SCOUT_NODES = 60000, SCOUT_LIMIT = 36, FINALE_MOVES = 10, FINALE_TRIES = 3;
const RESIGN_LEAD = 9;
const PHASES = ["Opening", "Middlegame", "Endgame"];
const DROPPED_KEY = "chess-coach.dropped";

/** Material count of `me` minus the opponent's, in pawns. */
const LEAD = { P: 1, N: 3, B: 3, R: 5, Q: 9, p: -1, n: -3, b: -3, r: -5, q: -9 };
function materialLead(fen, me) {
  let lead = 0;
  for (let i = 0; i < fen.length && fen[i] !== " "; i++) lead += LEAD[fen[i]] || 0;
  return me === "w" ? lead : -lead;
}

const spot = (fen) => fen.split(" ").slice(0, 4).join(" ");
const plyOf = (game, fen) => { const place = spot(fen) + " "; return gameMoves(game).findIndex((m) => m.before.startsWith(place)); };
const moveLabel = (m) => { const [, turn, , , , no] = m.before.split(" "); return `${no}${turn === "w" ? "." : "..."} ${m.san}`; };

/** Which game to drop into, and the opening and middlegame puzzles from it. */
const phaseAt = (fen) => {
  const [placement, , , , , full] = fen.split(" ");
  if (Number(full) <= 10) return "Opening";
  return (placement.match(/[nbrq]/gi) || []).length <= 6 ? "Endgame" : "Middlegame";
};

/**
 * One game for the whole run, so it plays like a single game that skips to the
 * puzzle moments. The opening puzzle is one of your own from that game. The
 * middlegame and endgame use your puzzles from the same game where it has them,
 * and otherwise a moment the engine finds in that game.
 */
// One phase only: three puzzles of that phase, each from a different game.
const FOCUS_SIZE = 3;
function planFocus(phase) {
  const fresh = (m) => m.box < 5;
  const found = [];
  for (const g of state.games) {
    const own = g.mistakes.filter((m) => m.phase === phase && plyOf(g, m.fen) >= 0);
    if (!own.length) continue;
    const pool = own.filter(fresh).length ? own.filter(fresh) : own;
    found.push({ g, m: pool[Math.floor(Math.random() * pool.length)], fresh: own.some(fresh) });
  }
  if (!found.length) return null;
  found.sort((a, b) => Number(b.fresh) - Number(a.fresh) || Math.random() - 0.5);
  const chosen = found.slice(0, FOCUS_SIZE);
  return { game: chosen[chosen.length - 1].g, focus: phase,
    stages: chosen.map((c, i) => ({ phase, id: c.m.id, label: `${phase} ${i + 1}` })) };
}

function planDrop() {
  const recent = readJson(DROPPED_KEY, []);
  const fresh = (m) => m.box < 5;
  const inPhase = (g, phase) => g.mistakes.filter((m) => m.phase === phase && plyOf(g, m.fen) >= 0);
  const choose = (list) => list.filter(fresh).length ? list.filter(fresh) : list;
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const reachesEnd = (g) => gameMoves(g).some((m) => phaseAt(m.before) === "Endgame");
  const scored = state.games.filter((g) => gameMoves(g).length >= 30).map((g) => {
    const opening = inPhase(g, "Opening"), middle = inPhase(g, "Middlegame"), ending = inPhase(g, "Endgame");
    const score = (opening.length ? 6 : 0) + (reachesEnd(g) ? 5 : 0) + (middle.length ? 3 : 0) + (ending.length ? 3 : 0)
      + (opening.some(fresh) ? 1 : 0) - (recent.includes(g.key) ? 3 : 0) + Math.random() * 2;
    return { g, score };
  }).sort((a, b) => b.score - a.score);
  if (!scored.length) return null;
  const { g } = scored[0];
  const stages = [];
  let after = -1;
  // An ordinary endgame puzzle (pawn endings included) comes before the finish.
  for (const phase of PHASES) {
    const own = inPhase(g, phase).filter((m) => after < 0 || plyOf(g, m.fen) > after);
    if (own.length && after >= -1 && !stages.some((x) => x.moment)) {
      const m = pick(choose(own));
      stages.push({ phase, id: m.id });
      after = plyOf(g, m.fen);
    } else {
      stages.push({ phase, id: `${g.key}.moment.${phase}`, moment: true });
      after = Number.MAX_SAFE_INTEGER;            // later stages are found by the engine, in order
    }
  }
  writeJson(DROPPED_KEY, [g.key, ...recent.filter((k) => k !== g.key)].slice(0, 4));
  return { game: g, stages };
}

// A puzzle made on the spot: a move of yours in this phase of the game where the
// engine found something clearly better. Built like an analysed mistake.
async function findMoment(engine, game, from, phase) {
  const me = game.colour === "White" ? "w" : "b", sign = me === "w" ? 1 : -1, plies = gameMoves(game);
  let best = null, tried = 0;
  for (let i = Math.max(1, from); i < plies.length && tried < 14; i++) {
    const m = plies[i];
    if (m.before.split(" ")[1] !== me || phaseAt(m.before) !== phase) continue;
    tried += 1;
    const before = await engine.evaluate(m.before, SCOUT_NODES);
    if (!before.pv.length || before.pv[0] === m.uci) continue;
    const after = await engine.evaluate(m.after, SCOUT_NODES);
    const drop = core.winPct(sign * before.cp) - core.winPct(sign * after.cp);
    if (drop < 3) continue;
    if (!best || drop > best.drop) best = { i, before, after, drop };
    if (drop >= 8) break;
  }
  if (!best) return null;
  const m = plies[best.i], prev = plies[best.i - 1];
  const bestSan = core.sanOf(m.before, best.before.pv[0]);
  return {
    id: `${game.key}.moment.${phase}`, moment: true, ply: best.i,
    move_no: Number(m.before.split(" ")[5]), fen: m.before, played: m.san, best: bestSan,
    wp_before: Math.round(core.winPct(sign * best.before.cp) * 10) / 10,
    drop: Math.round(best.drop * 10) / 10, severity: best.drop >= core.BLUNDER_DROP ? "Blunder" : "Mistake",
    phase, tag: /[x+#]/.test(bestSan) ? "Missed tactic" : "Positional / other", clock: null,
    last_move: prev.uci, last_san: prev.san,
    best_pv: best.before.pv.slice(0, 4), refutation: best.after.pv.slice(0, 3), box: 1, due: core.today(),
  };
}

// You can use the whole site while new games are analysed. How far that is stands on the card of the
// home page (`pct` of its bar), and everywhere else in a small note: in the corner, on a phone between
// the logo and the buttons, where it covers nothing. Without a text the note goes.
function waitChip(text, pct) {
  waitText = text || "";
  const line = text && document.getElementById("main-status");
  if (line) {
    // The seconds left are not read out by a screen reader, only the games.
    if (line.textContent !== text) line.innerHTML = esc(text).replace(/ · about .*/, '<span aria-hidden="true">$&</span>');
    if (pct !== undefined) {
      document.getElementById("main-progress").hidden = false;
      document.getElementById("main-bar").style.width = pct + "%";
    }
  }
  let chip = document.getElementById("wait-chip");
  if (!text || line) { if (chip) chip.remove(); return; }
  const count = /(\d+) of (\d+)/.exec(text), full = count ? `Analysing your games: ${count[1]} of ${count[2]}` : text;
  if (chip && chip.title === full) return;
  if (!chip) {
    chip = document.createElement("div");
    chip.id = "wait-chip";
    chip.className = "wait-chip";
    chip.setAttribute("role", "status");
    document.querySelector(".top-right").before(chip);
  }
  chip.title = full;
  chip.innerHTML = `<span class="full">${esc(full)}</span><span class="short" aria-hidden="true">${count ? `Games ${count[1]} of ${count[2]}` : "Your games…"}</span>`;
}

// ------------------------------------------------- drop-in from Lichess
// The drop-in run is built from Lichess puzzles, each from a real game. Three
// puzzles from three games can't be one game, so each next puzzle plays its
// game on the same board, without a new zoom, so the run flows like one.
const PICK_KEY = "chess-coach.dropin-pick", LICHESS_SEEN = "chess-coach.lichess-seen";
const MIDDLE_TYPES = [["", "Any middlegame tactic"], ["fork", "Fork"], ["pin", "Pin"], ["skewer", "Skewer"],
  ["discoveredAttack", "Discovered attack"], ["sacrifice", "Sacrifice"], ["kingsideAttack", "Kingside attack"],
  ["hangingPiece", "Hanging piece"], ["deflection", "Deflection"], ["quietMove", "Quiet move"], ["attraction", "Attraction"]];
const END_TYPES = [["", "Any endgame"], ["pawnEndgame", "Pawn endgame"], ["rookEndgame", "Rook endgame"],
  ["bishopEndgame", "Bishop endgame"], ["knightEndgame", "Knight endgame"], ["queenEndgame", "Queen endgame"],
  ["queenRookEndgame", "Queen and rook endgame"], ["promotion", "Promotion"]];
const COMMON_OPENINGS = ["Alekhine Defense", "Benko Gambit", "Benoni Defense", "Bird Opening", "Bishop's Opening", "Blackmar-Diemer Gambit", "Bogo-Indian Defense", "Caro-Kann Defense", "Catalan Opening", "Center Game", "Dutch Defense", "English Opening", "Englund Gambit", "Four Knights Game", "French Defense", "Grünfeld Defense", "Italian Game", "King's Gambit Accepted", "King's Gambit Declined", "King's Indian Attack", "King's Indian Defense", "London System", "Modern Defense", "Nimzo-Indian Defense", "Petrov's Defense", "Philidor Defense", "Pirc Defense", "Ponziani Opening", "Queen's Gambit Accepted", "Queen's Gambit Declined", "Queen's Indian Defense", "Queen's Pawn Game", "Réti Opening", "Ruy Lopez", "Scandinavian Defense", "Scotch Game", "Semi-Slav Defense", "Sicilian Defense", "Slav Defense", "Torre Attack", "Trompowsky Attack", "Vienna Game"];
// Lichess names an opening family with underscores and no apostrophes.
// The London System is its own family there, though games often name it as a variation.
const openingFamily = (name) => (/London System/.test(name) ? "London System" : String(name).split(":")[0].trim());
// The family of a game's opening for Lichess's puzzles. Chess.com has names of its own: of those the ones that Lichess knows.
function familyOf(game) {
  const name = tag(game.pgn, "Opening") || (/^[A-E]\d\d$/.test(game.opening || "") ? "" : game.opening);
  if (name) return openingFamily(name);
  const theirs = openingName({ ECOUrl: tag(game.pgn, "ECOUrl") }) || "";
  return COMMON_OPENINGS.find((known) => openingKey(known) === openingKey(theirs));
}
const openingKey = (name) => openingFamily(name).normalize("NFD").replace(/[\u0300-\u036f']/g, "").replace(/[^A-Za-z0-9-]+/g, "_");
const dropPick = () => ({ Opening: "", Middlegame: "", Endgame: "", ...readJson(PICK_KEY, {}) });
const useLichess = () => canFetch();
// The puzzle level you chose on the card. Lichess serves anonymous visitors
// around 1500 and offers five steps of 300 around that, so the slider spans those.
const DROP_MIN = 900, DROP_MAX = 2100, DROP_BASE = 1500;
const dropRating = () => Math.max(DROP_MIN, Math.min(DROP_MAX, Math.round((Number(dropPick().rating) || puzzleLevel() || DROP_BASE) / 50) * 50));
const dropDifficulty = (elo) => ["easiest", "easier", "normal", "harder", "hardest"][Math.max(0, Math.min(4, Math.round((elo - DROP_BASE) / 300) + 2))];

function pickerHtml() {
  const pick = dropPick();
  const mine = [...new Set(state.games.map(familyOf).filter(Boolean))];
  const openings = [...mine, ...COMMON_OPENINGS.filter((n) => !mine.includes(n))];
  const option = ([v, label], chosen) => `<option value="${esc(v)}" ${v === chosen ? "selected" : ""}>${esc(label)}</option>`;
  return `<div class="drop-pick">
    <label><select data-pick="Opening" aria-label="Opening">${option(["", "Any opening"], pick.Opening)}
      ${mine.length ? `<optgroup label="From your games">${mine.map((n) => option([openingKey(n), british(n)], pick.Opening)).join("")}</optgroup>` : ""}
      <optgroup label="Popular">${openings.slice(mine.length).map((n) => option([openingKey(n), british(n)], pick.Opening)).join("")}</optgroup></select></label>
    <label><select data-pick="Middlegame" aria-label="Middlegame type">${MIDDLE_TYPES.map((t) => option(t, pick.Middlegame)).join("")}</select></label>
    <label><select data-pick="Endgame" aria-label="Endgame type">${END_TYPES.map((t) => option(t, pick.Endgame)).join("")}</select></label>
    <div class="level-pick drop-level">
      <label for="drop-rating"><span>Puzzle level</span> <b id="drop-rating-out">${dropRating()} Elo</b></label>
      <input type="range" id="drop-rating" data-pick="rating" min="${DROP_MIN}" max="${DROP_MAX}" step="50" value="${dropRating()}">
    </div>
  </div>`;
}

async function lichessBatch(angle, nb, difficulty) {
  const got = JSON.parse(await download(`https://lichess.org/api/puzzle/batch/${encodeURIComponent(angle)}?nb=${nb}${difficulty ? `&difficulty=${difficulty}` : ""}`));
  return got.puzzles || [];
}

// A Lichess puzzle as a game and a puzzle the run can play, like one of yours.
function lichessStage(item, phase) {
  const t = readTactic(item);
  if (!t) return null;
  const game = { key: `lichess-${t.id}`, id: `lichess-${t.id}`, lichess: true, pgn: String(item.game.pgn),
    colour: t.me === "w" ? "White" : "Black", opponent: "a Lichess player", date: "", mistakes: [] };
  const best = core.sanOf(t.fen, t.solution[0]);
  if (!best) return null;
  const mistake = {
    id: `lichess-${t.id}`, lichess: true, moment: true, move_no: Number(t.fen.split(" ")[5]), fen: t.fen,
    played: null, best, best_pv: t.solution.slice(0, 6), refutation: [], drop: 0, wp_before: 50,
    severity: "Mistake", phase, tag: /[x+#]/.test(best) ? "Missed tactic" : "Positional / other", clock: null,
    last_move: t.last, last_san: t.lastSan, rating: t.rating, box: 1, due: core.today(),
  };
  return { game, mistake };
}

async function planLichess(focus) {
  const pick = dropPick();
  const level = dropRating(), difficulty = dropDifficulty(level);
  const off = (item) => Math.abs((Number(item.puzzle.rating) || level) - level);
  const phases = focus ? [focus, focus, focus] : PHASES;
  const seen = new Set(readJson(LICHESS_SEEN, []));
  const angles = [...new Set(phases)].map((ph) => [ph, pick[ph] || ph.toLowerCase()]);
  const pools = {};
  await Promise.all(angles.map(async ([ph, angle]) => {
    let items = [];
    try { items = await lichessBatch(angle, 25, difficulty); } catch (err) { items = []; }
    if (!items.length && angle !== ph.toLowerCase()) {
      try { items = await lichessBatch(ph.toLowerCase(), 25, difficulty); } catch (err) { items = []; }
    }
    // Puzzles Lichess files under this phase first, then any you have not had yet,
    // then the ones nearest the level you picked.
    const tag = ph.toLowerCase();
    items.sort((a, b) => Number((b.puzzle.themes || []).includes(tag)) - Number((a.puzzle.themes || []).includes(tag))
      || Number(seen.has(String(a.puzzle.id))) - Number(seen.has(String(b.puzzle.id)))
      || off(a) - off(b));
    pools[ph] = items;
  }));
  const stages = [];
  for (const ph of phases) {
    const item = (pools[ph] || []).shift();
    const st = item && lichessStage(item, ph);
    if (st) stages.push({ phase: ph, ...st });
  }
  if (!stages.length) return null;
  writeJson(LICHESS_SEEN, [...stages.map((st) => st.mistake.id.replace("lichess-", "")), ...seen].slice(0, 300));
  return stages;
}

async function startLichessDrop(focus) {
  state.puzzle = null;
  setNav(null, { tries: [] });
  document.getElementById("app").dataset.view = "";
  view.innerHTML = `<div class="card"><p class="eyebrow">Drop-in run</p><h2>Fetching puzzles from Lichess…</h2>
    <p class="muted">Each one comes from a real game.</p></div>`;
  const stages = await planLichess(focus);
  if (!stages) {
    toast("Lichess puzzles could not be loaded just now, so this run uses your own games.");
    return startOwnDrop(focus);
  }
  const finish = !focus || focus === "Endgame";
  const run = state.run = {
    ids: stages.map((st) => st.mistake.id), pos: 0, results: [], label: "Drop-in run",
    drop: { key: stages[0].game.key, game: stages[0].game, lichess: true,
      phases: [...stages.map((st, i) => focus ? `${focus} ${i + 1}` : st.phase), ...(finish ? ["Finish"] : [])],
      stop: null, finale: null, outcome: [], extra: {}, games: {}, waits: {}, focus, finish },
  };
  const drop = run.drop;
  for (const st of stages) { drop.extra[st.mistake.id] = st.mistake; drop.games[st.mistake.id] = st.game; }
  drop.finding = finish ? lichessFinale().then((f) => {
    if (!f) { const c = CLASSICS[Math.floor(Math.random() * CLASSICS.length)];
      f = { ...c, me: c.fen.split(" ")[1], key: "classic", plies: [], ply: 0, last: null, lastSan: "", source: "classic" }; }
    drop.finale = f; return f;
  }, () => null) : Promise.resolve(null);
  track("drop-started");
  enterStage();
}

function startDrop(focus = null) {
  if (useLichess()) return startLichessDrop(focus);
  return startOwnDrop(focus);
}

function startOwnDrop(focus = null) {
  const plan = focus ? planFocus(focus) : planDrop();
  if (!plan) return toast(focus ? `None of your games has a ${focus.toLowerCase()} puzzle yet.` : "Import a few games first: the drop-in run is built from them.");
  // A whole game ends with the finish; so does endgame practice.
  const finish = !focus || focus === "Endgame";
  const run = state.run = {
    ids: plan.stages.map((s) => s.id), pos: 0, results: [], label: "Drop-in run",
    drop: { key: plan.game.key, game: plan.game, phases: [...plan.stages.map((s) => s.label || s.phase), ...(finish ? ["Finish"] : [])],
      stop: null, finale: null, outcome: [], extra: {}, waits: {}, focus, finish },
  };
  const drop = run.drop;
  // The engine works through the game in order: each moment after the stage before it.
  const scout = state.scout || (state.scout = new core.Engine());
  const ready = {};
  for (const st of plan.stages) if (st.moment) drop.waits[st.id] = new Promise((resolve) => { ready[st.id] = resolve; });
  const chain = (async () => {
    let after = 0;
    for (const st of plan.stages) {
      if (!st.moment) { after = plyOf(plan.game, findMistake(st.id).mistake.fen); continue; }
      let m = null;
      try { m = await findMoment(scout, plan.game, after + 1, st.phase); } catch (err) { m = null; }
      if (m) { drop.extra[st.id] = m; after = m.ply; }
      ready[st.id](m);
    }
    return after;
  })();
  drop.finding = finish ? chain.then((after) => findFinale(plan, after)).then((f) => { drop.finale = f; return f; }, () => null)
    : Promise.resolve(null);
  track("drop-started");
  enterStage();
}

// Go to the run's current stage, waiting for the engine if it is still looking.
async function enterStage() {
  const run = state.run, drop = run && run.drop;
  if (!drop) return showHome();
  const id = run.ids[run.pos];
  if (id && drop.waits[id] && !drop.extra[id]) {
    const note = document.getElementById("note"), dock = document.getElementById("dock");
    if (note && dock) {
      dock.innerHTML = "";
      setNote(`▶ Fast-forwarding to the ${drop.phases[run.pos].toLowerCase()}…`);
    } else {
      setNav(null, { tries: [] });
      view.innerHTML = `<div class="card"><p class="eyebrow">Drop-in run</p><h2>Finding the puzzles in your game…</h2>
        <p class="muted">The engine is looking for the moments worth a puzzle.</p></div>`;
    }
    await drop.waits[id];
    if (state.run !== run) return;
    if (!drop.extra[id]) {                       // nothing worth a puzzle in this phase: skip it
      run.ids.splice(run.pos, 1);
      drop.phases.splice(run.pos, 1);
      return enterStage();
    }
  }
  if (run.pos >= run.ids.length) return drop.finish ? showFinale() : dropSummary();
  showPuzzle();
}

/** The row of stages above the board: done, now, still to come. */
function stagesHtml(drop, at) {
  // Three stages of one kind: the others go by their number ("Endgame 2 › 3"). A phone keeps only the mark of a stage that is done.
  const kind = /^.* (?=\d$)/.exec(drop.phases[at]);
  return `<div class="stages" aria-label="Stage ${at + 1} of ${drop.phases.length}">${drop.phases.map((phase, i) => {
    const out = drop.outcome[i];
    const cls = i === at ? "now" : out === true ? "won" : out === false ? "lost" : "";
    const name = kind && i !== at ? phase.replace(kind[0], "") : phase;
    return `<span class="${cls}">${i < at ? `${out ? "✓" : "✗"}<i> ${name}</i>` : name}</span>`;
  }).join("<b>›</b>")}</div>`;
}

/**
 * The positions shown on the way down: the game's moves from where the last
 * stage stopped (or from the start), up to the puzzle. "Moves shown before my
 * turn" in Options limits how many.
 */
function descent(drop, key, plies, to) {
  let from = drop.stop && drop.stop.key === key && drop.stop.ply < to ? drop.stop.ply : 0;
  const lead = leadMoves();
  if (lead !== Infinity) from = Math.max(from, to - 2 * lead);
  drop.stop = { key, ply: to };
  return {
    start: plies[from] ? plies[from].before : null,
    frames: plies.slice(from, to).map((m) => ({ fen: m.after, last: squaresOf(m.uci), label: moveLabel(m), from: { fen: m.before, last: null } })),
  };
}

async function runDescent({ drop, key, plies, to, title, finalFen, last }) {
  const root = view.querySelector(".puzzle"), board = view.querySelector(".board-wrap");
  // Only the first stage drops in. Every later stage fast-forwards on the board,
  // through the rest of the game (or through the next game, if it comes from another).
  const onward = Boolean(drop.stop && drop.stop.key === key), forward = onward || Boolean(drop.stop && drop.lichess);
  const path = descent(drop, key, plies, to);
  if (path.start) Board.show({ fen: path.start, legal: [], interactive: false, last: null });
  await dropIn({
    root, board, forward, frames: path.frames, whole: Boolean(drop.lichess),
    title: forward ? `▶ ${onward ? "The game goes on" : "Next game"}, to move ${esc(finalFen.split(" ")[5])}` : title,
    show: (f) => Board.show({ fen: f.fen, legal: [], interactive: false, last: f.last }),
  });
  Board.show({ fen: finalFen, legal: core.legalMoves(finalFen), interactive: true, last });
}

// The drop-in before an opening or middlegame puzzle.
async function dropIntoPuzzle(p) {
  const run = state.run, drop = run.drop, { game, mistake } = p;
  const plies = gameMoves(game);
  // A Lichess puzzle starts after the last move of its game's moves: play them all.
  let to = plyOf(game, mistake.fen);
  if (to < 0 && plies.length && spot(plies[plies.length - 1].after) === spot(mistake.fen)) to = plies.length;
  await runDescent({ drop, key: game.key, plies, to: Math.max(0, to),
    title: `⤓ ${game.lichess ? "A Lichess game" : `Against ${esc(game.opponent)}`}, to move ${mistake.move_no}`,
    finalFen: mistake.fen, last: lastSquares() });
}

// Before a puzzle from your games: the game's moves play out on the board, from
// the first move up to the puzzle, so you see how the position came about.
// "Moves shown before my turn" in Options limits how many; a tap skips.
async function replayGame(p, walk = null) {
  const { game, mistake } = p;
  const lead = walk ? Infinity : leadMoves();
  if (lead === 0) return;
  let plies, to;
  try { plies = gameMoves(game); to = plyOf(game, mistake.fen); } catch (err) { return; }
  if (!plies || to <= 0) return;
  // Replaying a whole game: play on from the last puzzle, every move.
  const first = walk && walk.stop < 0;
  const from = walk ? (walk.stop >= 0 && walk.stop <= to ? walk.stop : 0) : lead === Infinity ? 0 : Math.max(0, to - 2 * lead);
  if (walk) walk.stop = to;
  const frames = plies.slice(from, to).map((m) => ({ fen: m.after, last: squaresOf(m.uci), from: { fen: m.before, last: null } }));
  if (!frames.length) return;
  const root = view.querySelector(".puzzle"), board = view.querySelector(".board-wrap");
  Board.show({ fen: plies[from].before, legal: [], interactive: false, last: null });
  await dropIn({
    root, board, forward: !first, whole: true, frames,
    title: first ? `⤓ Your game against ${esc(game.opponent)}`
      : walk ? `▶ The game goes on, to move ${mistake.move_no}`
      : `▶ Against ${esc(game.opponent)}, to move ${mistake.move_no}`,
    show: (f) => Board.show({ fen: f.fen, legal: [], interactive: false, last: f.last }),
  });
  if (state.puzzle !== p || p.line.length || state.result) return;   // moved on meanwhile
  Board.show({ fen: mistake.fen, legal: core.legalMoves(mistake.fen), interactive: true, last: lastSquares() });
}

// ------------------------------------------------------ finding the finish
const userMate = (ev, me) => ev.mate !== null && ev.mate !== 0 && (me === "w" ? ev.mate > 0 : ev.mate < 0);
const userCp = (ev, me) => (me === "w" ? ev.cp : -ev.cp);

/**
 * Does the engine's line from `fen` finish the game: mate, or a material lead
 * of at least RESIGN_LEAD that was won in the line (at least 3 points gained)?
 */
function lineFinishes(fen, pv, me) {
  const start = materialLead(fen, me);
  if (start >= RESIGN_LEAD - 2) return null;          // already winning big: no finish to find
  const board = new Chess(fen);
  for (let i = 0; i < pv.length; i++) {
    try { board.move({ from: pv[i].slice(0, 2), to: pv[i].slice(2, 4), promotion: pv[i][4] }); } catch (err) { return null; }
    if (board.isCheckmate()) return "mate";
    const lead = materialLead(board.fen(), me);
    if (lead >= RESIGN_LEAD && lead - start >= 3 && (i % 2 === 1 || i + 1 >= pv.length || materialLead(afterReply(board, pv[i + 1]), me) >= RESIGN_LEAD)) return "material";
  }
  return null;
}

function afterReply(board, uci) {
  const b = new Chess(board.fen());
  try { b.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch (err) { /* keep */ }
  return b.fen();
}

async function scanGame(engine, game, from, budget) {
  const me = game.colour === "White" ? "w" : "b", plies = gameMoves(game);
  const spots = [];
  for (let i = Math.max(1, from); i < plies.length; i++) if (plies[i].before.split(" ")[1] === me) spots.push(i);
  // Endgame positions first, as the last stage is the endgame.
  const ending = (i) => (plies[i].before.split(" ")[0].match(/[nbrq]/gi) || []).length <= 6;
  spots.sort((a, b) => Number(ending(b)) - Number(ending(a)) || a - b);
  for (const i of spots.slice(0, budget.left)) {
    budget.left -= 1;
    const fen = plies[i].before;
    if (materialLead(fen, me) >= RESIGN_LEAD - 2) continue;
    let ev;
    try { ev = await engine.evaluate(fen, SCOUT_NODES); } catch (err) { return null; }
    const mate = userMate(ev, me) && Math.abs(ev.mate) <= 4;
    if (!mate && userCp(ev, me) < 500) continue;
    const kind = mate ? "mate" : lineFinishes(fen, ev.pv, me);
    if (kind) return { fen, me, kind, key: game.key, game, ply: i, last: squaresOf(plies[i - 1].uci),
      lastSan: plies[i - 1].san, source: "game" };
  }
  return null;
}

// Mistakes already analysed whose engine line finishes the game: no search needed.
function storedFinale(prefer, limits = {}) {
  const found = [];
  for (const game of state.games) for (const m of game.mistakes) {
    const me = m.fen.split(" ")[1];
    const kind = (m.best_pv || []).length ? lineFinishes(m.fen, m.best_pv, me) : null;
    const ply = kind ? plyOf(game, m.fen) : -1;
    // In the game of the run the finish comes after the last stage, never before.
    if (ply > 0 && ply > (limits[game.key] ?? 0)) found.push({ fen: m.fen, me, kind, key: game.key, game, ply, last: squaresOf(m.last_move),
      lastSan: m.last_san, source: "game", rank: (game.key === prefer ? 2 : 0) + (m.phase === "Endgame" ? 1 : 0) });
  }
  found.sort((a, b) => b.rank - a.rank);
  return found[0] || null;
}

async function lichessFinale() {
  if (!canFetch()) return null;
  for (const angle of ["endgame", "mateIn2"]) {
    try {
      const got = JSON.parse(await download(`https://lichess.org/api/puzzle/batch/${angle}?nb=15`));
      for (const item of got.puzzles || []) {
        const t = readTactic(item);
        if (!t) continue;
        const kind = lineFinishes(t.fen, t.solution, t.me);
        if (!kind) continue;
        const board = new Chess(), plies = [];
        for (const san of String(item.game.pgn).split(/\s+/).filter(Boolean)) {
          const before = board.fen(), m = board.move(san);
          plies.push({ uci: m.from + m.to + (m.promotion || ""), san: m.san, before, after: board.fen() });
        }
        return { fen: t.fen, me: t.me, kind, key: `lichess-${t.id}`, plies, ply: plies.length,
          last: t.last ? squaresOf(t.last) : null, lastSan: t.lastSan, source: "lichess", id: t.id };
      }
    } catch (err) { /* try the next */ }
  }
  return null;
}

// Two classic finishes, for when your games and Lichess have none.
const CLASSICS = [
  { fen: "r6k/6pp/8/6N1/2Q5/8/6PP/6K1 w - - 0 31", kind: "mate", name: "the smothered mate" },
  { fen: "q3k3/5ppp/8/1N6/8/8/P4PPP/3R2K1 w - - 0 40", kind: "material", name: "a knight fork" },
];

async function findFinale(plan, after) {
  const scout = state.scout || (state.scout = new core.Engine());
  const budget = { left: SCOUT_LIMIT };
  const game = plan.game;
  const limits = { [game.key]: after };
  const firsts = [game];
  let found = null;
  for (const g of firsts) {
    if (found) break;
    try { found = await scanGame(scout, g, (limits[g.key] ?? 0) + 1, budget); } catch (err) { found = null; }
  }
  if (!found) found = storedFinale(game.key, limits);
  if (!found) {
    const others = state.games.filter((g) => !firsts.includes(g) && gameMoves(g).length >= 40)
      .sort(() => Math.random() - 0.5).slice(0, 3);
    budget.left = SCOUT_LIMIT;
    for (const g of others) {
      if (budget.left <= 0 || found) break;
      try { found = await scanGame(scout, g, Math.max(30, (limits[g.key] ?? 0) + 1), budget); } catch (err) { found = null; }
    }
  }
  if (!found) found = await lichessFinale();
  if (!found) {
    const c = CLASSICS[Math.floor(Math.random() * CLASSICS.length)];
    found = { ...c, me: c.fen.split(" ")[1], key: "classic", plies: [], ply: 0, last: null, lastSan: "", source: "classic" };
  }
  return found;
}

// The end of a one-phase run, which has no finish.
function dropSummary() {
  const run = state.run, drop = run.drop;
  const solved = drop.outcome.filter(Boolean).length, page = cameFrom();
  setNav(null, { tries: [] });
  document.getElementById("app").dataset.view = "";
  view.innerHTML = `<div class="card"><p class="eyebrow">Drop-in run · ${esc(drop.focus)}</p>
      <h2>${solved} of ${drop.phases.length} solved without help</h2>
      ${drop.phases.map((p, i) => `<div class="result-row"><span>${esc(p)}</span><span>${drop.outcome[i] ? "✓ solved" : "✗ with help"}</span></div>`).join("")}
      ${missedBoards(mistakesAt(run.ids.filter((id, i) => !drop.outcome[i])))}
      <button class="btn spaced" id="drop-again">Three more ${esc(drop.focus.toLowerCase())} puzzles ⤓</button>
      <button class="btn secondary" id="drop-home">${page.label}</button></div>`;
  document.getElementById("drop-again").onclick = () => { window.scrollTo(0, 0); startDrop(drop.focus); };
  document.getElementById("drop-home").onclick = () => { state.run = null; goBackTo(page); };
}

// ------------------------------------------------------------ the finish
async function showFinale() {
  const run = state.run, drop = run && run.drop;
  if (!drop) return showHome();
  state.puzzle = null;
  state.replay = null;
  setNav(null, { tries: [] });
  document.getElementById("app").dataset.view = "puzzle";
  if (!drop.finale) {
    view.innerHTML = `<div class="card"><p class="eyebrow">Drop-in run</p><h2>Finding the finish…</h2>
      <p class="muted">Looking through your game for a position where you can mate or win a lot of material.</p></div>`;
    await drop.finding;
    if (state.run !== run) return;
  }
  const f = drop.finale;
  const at = drop.phases.length - 1;
  const opponent = f.game ? f.game.opponent : "your opponent";
  const where = f.source === "game"
    ? `In your game against <strong>${esc(opponent)}</strong> you could finish it here, at move ${esc(f.fen.split(" ")[5])}.`
    : f.source === "lichess" ? (drop.lichess ? "The last puzzle, from a Lichess game." : "None of your games had a finish like this, so this one comes from a Lichess puzzle.")
    : `None of your games had a finish like this, so here is a classic: ${esc(f.name)}.`;
  view.innerHTML = `<div class="puzzle${at > 0 ? " continued" : ""}"><div class="stage">
    ${stagesHtml(drop, at)}
    <p class="category">Drop-in run · The finish · mate or win big</p>
    <div class="board-wrap">
      <div id="board"></div>
      <svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
    </div>
    <p class="board-note" id="note">${MOVE_NOTE}${ARROW_NOTE}</p>
    ${onWide() ? "" : ENDED}
    </div><div class="side"><div class="scroll">
    ${onWide() ? ENDED : ""}
    <div class="card prompt" id="prompt">
      <p class="eyebrow">The finish</p>
      <h2>${f.me === "w" ? "White" : "Black"} to move: end the game</h2>
      <p>${where}${f.lastSan ? ` Opponent played <strong>${esc(f.lastSan)}</strong>.` : ""}</p>
      <p>Play for <strong>checkmate</strong>, or win enough material to be <strong>${RESIGN_LEAD} points up</strong>: then your opponent resigns.</p>
    </div>
    <div id="result"></div>
    </div><div class="dock"><div id="dock"></div></div></div></div>`;
  const fin = { f, fen: f.fen, me: f.me, start: materialLead(f.fen, f.me), moves: 0, tries: 0, slips: 0,
    shown: false, line: [], expected: null, run };
  state.finale = fin;
  Board.mount({ fen: f.fen, legal: [], flipped: f.me === "b", last: f.last, interactive: false, onMove: finaleMove });
  const plies = f.game ? gameMoves(f.game) : f.plies || [];
  await runDescent({ drop, key: f.key, plies, to: f.ply,
    title: `⤓ ${f.source === "game" ? `Against ${esc(opponent)}` : f.source === "lichess" ? "A Lichess game" : "A classic finish"}, to move ${esc(f.fen.split(" ")[5])}`,
    finalFen: f.fen, last: f.last });
  if (state.finale !== fin) return;
  Board.show({ fen: fin.fen, legal: [], interactive: false, last: f.last });
  await finaleThink(fin);
}

// Work out the move to find in the current position, then hand the board over.
async function finaleThink(fin, last = null) {
  setNote(state.engineState === "ready" ? "Your opponent waits…" : "Starting the engine…");
  try { fin.expected = await state.engine.evaluate(fin.fen, FINALE_NODES); }
  catch (err) { if (state.finale === fin) engineFailed(err); return; }
  if (state.finale !== fin) return;
  Board.show({ fen: fin.fen, legal: core.legalMoves(fin.fen), interactive: true, last: last || fin.f.last });
  setNote(fin.moves ? "Find your next move." : MOVE_NOTE + ARROW_NOTE);
  finaleDock();
}

function finaleDock() {
  const dock = document.getElementById("dock");
  if (!dock) return;
  dock.innerHTML = `<div><button class="btn quiet" id="show-move">Show me the move</button></div>`;
  document.getElementById("show-move").onclick = () => finaleReveal("");
}

async function finaleMove(uci) {
  const fin = state.finale;
  if (!fin || !fin.expected) return;
  const fen = fin.fen, san = core.sanOf(fen, uci), after = core.fenAfter(fen, [uci]);
  const best = fin.expected.pv[0], counts = latest(fin);
  if (new Chess(after).isCheckmate()) { fin.line.push(uci); return finaleWon(fin, after, uci, "mate"); }
  // Only the best move goes on (Sebastian, 2026-12-24), or one that ends the game at once: nine points up, and they resign.
  let ok = uci === best, got = null;
  if (!ok) {
    setNote("Checking your move…");
    Board.show({ fen: after, legal: [], interactive: false, last: squaresOf(uci) });
    try { got = await core.bestTry(state.engine, fen, san, core.sanOf(fen, best), FINALE_NODES); } catch (err) { got = null; }
    if (state.finale !== fin || !counts()) return;
    const ev = got && got.now;
    const resigns = Boolean(ev) && materialLead(after, fin.me) >= RESIGN_LEAD && (userMate(ev, fin.me) || userCp(ev, fin.me) >= 600);
    ok = Boolean(got) && (got.best || resigns);
    fin.after = ev || null;
    if (ok && !got.best) fin.lastNotBest = true;          // its badge is what the engine makes of it
  } else fin.after = null;
  if (!ok) {
    const last = fin.line.length ? squaresOf(fin.line[fin.line.length - 1]) : fin.f.last;
    if (got && got.close) return closeTry({ fen, uci, last, slowMate: got.slowMate });
    fin.tries += 1;
    fin.slips += 1;
    const why = got ? got.why : { text: `${san} lets your opponent off the hook.`, reply: null };
    if (fin.tries >= FINALE_TRIES) { Board.react("bad"); return finaleReveal(bare(why.text)); }
    return wrongTry({ fen, uci, last, left: FINALE_TRIES - fin.tries, why });
  }
  Board.react("good");
  fin.tries = 0;
  fin.moves += 1;
  fin.line.push(uci);
  document.getElementById("dock").innerHTML = "";
  Board.show({ fen: after, legal: [], interactive: false, last: squaresOf(uci) });
  setNote(`${san}. Your opponent is thinking…`);
  // The reply: the engine's best defence.
  let reply = null, ev = null;
  try {
    ev = fin.after || await state.engine.evaluate(after, FINALE_NODES);
    reply = ev.pv[0] || null;
  } catch (err) { reply = null; }
  if (state.finale !== fin) return;
  // Nine points up, and the engine sees no way back: they resign on the spot.
  if (materialLead(after, fin.me) >= RESIGN_LEAD && ev && (userMate(ev, fin.me) || userCp(ev, fin.me) >= 600)) {
    return finaleWon(fin, after, uci, "resign");
  }
  await wait(500);
  if (state.finale !== fin) return;
  if (!reply) return finaleWon(fin, after, uci, new Chess(after).isStalemate() ? "stalemate" : "material");
  const next = core.fenAfter(after, [reply]), replySan = core.sanOf(after, reply);
  fin.line.push(reply);
  fin.fen = next;
  Board.show({ fen: next, legal: [], interactive: false, last: squaresOf(reply) });
  const lead = materialLead(next, fin.me);
  if (lead >= RESIGN_LEAD) return finaleWon(fin, next, reply, "resign", replySan);
  if (fin.moves >= FINALE_MOVES) return finaleWon(fin, next, reply, "resign", replySan);
  setNote(`Your opponent replied ${replySan}.`);
  await finaleThink(fin, squaresOf(reply));
  setNote(`Your opponent replied ${replySan}. Find your next move. You are ${lead >= 0 ? "+" : ""}${lead} in material.`);
}

// Show the move with a green arrow. It is played for you, unless that option is off.
async function finaleReveal(lead) {
  const fin = state.finale;
  if (!fin || !fin.expected) return;
  const uci = fin.expected.pv[0], fen = fin.fen;
  if (!uci) return;
  latest(fin);
  if (!fin.tries) fin.slips += 1;
  fin.shown = true;
  fin.tries = 0;
  Board.show({ fen: fin.fen, legal: [uci], interactive: true, last: fin.line.length ? squaresOf(fin.line[fin.line.length - 1]) : fin.f.last,
    arrows: [{ uci, color: MINE }] });
  const auto = autoPlay(), moves = fin.moves;
  setNote(`${lead ? lead + " " : ""}The move is ${core.sanOf(fin.fen, uci)} (green arrow).${auto ? "" : " Play it to go on."}`);
  document.getElementById("dock").innerHTML = "";
  if (!auto) return;
  await reading(lead);
  if (state.finale === fin && fin.moves === moves && fin.fen === fen && document.getElementById("note")) finaleMove(uci);
}

function finaleWon(fin, fen, uci, how, replySan = "") {
  const run = fin.run, drop = run.drop;
  state.finale = null;
  Board.show({ fen, legal: [], interactive: false, last: squaresOf(uci) });
  const clean = fin.slips === 0 && !fin.shown;
  drop.outcome[drop.phases.length - 1] = clean;
  track(clean ? "drop-finished-clean" : "drop-finished");
  const loser = fin.me === "w" ? "k" : "K";
  const score = fin.me === "w" ? "1–0" : "0–1";
  const opponent = fin.f.game ? fin.f.game.opponent : "Your opponent";
  const lead = materialLead(fen, fin.me);
  const headline = how === "mate" ? "Checkmate!" : how === "stalemate" ? "Stalemate" : `${esc(opponent)} resigns`;
  const line = how === "mate" ? `${score}. The game is yours.`
    : how === "stalemate" ? "Careful: no legal moves and no check is a draw. Still, the run is done."
    : `${score}. You are ${lead} points up in material.${replySan ? ` After ${esc(replySan)} they stop the clocks.` : ""}`;
  finaleBanner(document.querySelector(".board-wrap"), { headline, line, king: PIECES[loser] });
  const stages = view.querySelector(".stages");
  if (stages) stages.outerHTML = stagesHtml(drop, drop.phases.length);
  setNote("");
  const results = drop.phases.map((phase, i) => {
    const won = drop.outcome[i];
    return `<div class="result-row"><span>${esc(phase)}</span><span>${won ? "✓ solved" : "✗ with help"}</span></div>`;
  }).join("");
  const solved = drop.outcome.filter(Boolean).length;
  const prompt = document.getElementById("prompt");
  if (prompt) prompt.remove();
  document.getElementById("verdict").innerHTML = `
    <div class="verdict ${clean ? "success" : "warning"} slim"><strong>${how === "mate" ? "Mate." : how === "stalemate" ? "Stalemate." : "They resign."}</strong>
      ${clean ? "Finished without help." : fin.shown ? "Finished with a move shown." : `Finished after ${fin.slips} wrong ${fin.slips === 1 ? "try" : "tries"}.`}</div>`;
  lineStands(playable(fin.f.fen, fin.line, fin.f.last, { played: true, play: "Play the finish", sure: fin.line.length - (fin.lastNotBest ? 1 : 0) }));
  document.getElementById("result").innerHTML = `
    <div class="card"><p class="eyebrow">Drop-in run</p>
      <h2>${solved} of ${drop.phases.length} stages solved without help</h2>
      ${results}
      ${fin.f.source === "lichess" ? `<p class="muted"><a href="https://lichess.org/training/${esc(fin.f.id)}" target="_blank" rel="noopener">The puzzle on Lichess ↗</a></p>` : ""}
    </div>`;
  const page = cameFrom();
  document.getElementById("dock").innerHTML = `<div class="pair">
      <button class="btn quiet" id="drop-home">${page.label}</button>
      <button class="btn" id="drop-again">Drop in again ⤓</button></div>`;
  document.getElementById("drop-home").onclick = () => { state.run = null; goBackTo(page); };
  document.getElementById("drop-again").onclick = () => { window.scrollTo(0, 0); startDrop(drop.focus); };
}

// ------------------------------------------------------------------ quest
// The campaign (quest.js has the levels, the cast and the bookkeeping). A level
// page lists six lessons, the mini-boss and the boss. A lesson is the idea on a
// board, six puzzles rated for the level (the tactics runner), then a game
// against that tactic's character (the coach game, with alerts). Mini-bosses
// and bosses are the same game with every kind of help switched off.
const ART_V = "20261234a";
const COACH_TOP = 2200;       // the coaching engine's strongest level; above it Stockfish plays
const questFace = (who, cls = "") => `<span class="q-face ${cls}"><img src="art/${esc(who.id)}-s.webp?v=${ART_V}" alt="" loading="lazy"></span>`;
const questMedal = (m, cls = "") => `<span class="medal ${m.kind === "boss" ? "gold" : "silver"} ${cls}" title="${esc(m.name)} · level ${m.level}"><img src="art/${esc(m.id)}-s.webp?v=${ART_V}" alt="${esc(m.name)}" loading="lazy"></span>`;
// A portrait that is not there yet leaves its frame empty.
view.addEventListener("error", (e) => {
  const img = e.target;
  if (img && img.tagName === "IMG" && img.closest(".q-face, .medal, .q-intro")) img.remove();
}, true);

/** Your rating for picking a bot: your games' Elo tags first, then what the app has learnt. */
function myRating() {
  return (yourRating(state.games) || {}).rating || questRating() || coachLevel();
}

// All puzzles here are rated in Lichess's numbers. Your level before you have solved any: your puzzle rating on
// Lichess if you have one, else your rating as it would be there.
const LICHESS_LEVEL = "chess-coach.lichess-level";       // { r, name }, from your account there
function puzzleStart() {
  const now = yourRating(state.games);
  return readJson(LICHESS_LEVEL, {}).r || quest.loadQuest().pr || (now ? onLichess(now.rating, now.site) : questRating());
}
/** Your level for puzzles now: what the puzzles you solved here say, else where you would start; null without any clue. */
const puzzleLevel = () => readJson("chess-coach.lichess-puzzles", {}).r || puzzleStart();

/** Your playing strength as far as the app knows it, or null. */
function questRating() {
  const saved = loadCoach();
  if (saved.next || saved.fixed) return Math.round(saved.next || saved.fixed);
  return state.games.some((g) => g.pgn) ? guessRating(state.games, state.stats.player) : null;
}

// Your Quest puzzle rating: kept in the quest, first set from your rating (or 800).
const questPuzzleRating = () => quest.loadQuest().pr || questRating() || 800;

function questReset(deep = true) {
  state.puzzle = null;
  state.replay = null;
  state.tactics = null;
  state.coachGame = null;
  setNav("quest", deep ? { deep: true } : undefined);
}

function showQuest(level = null) {
  questReset(false);
  const q = quest.loadQuest();
  if (!q.intro) return questIntro();
  const n = Math.max(1, Math.min(quest.LEVELS, level || state.questLevel || quest.frontier(q)));
  state.questLevel = n;
  const open = quest.levelOpen(q, n), champ = quest.champion(n);
  if (open && hasScene(n) && !(q.scenes && q.scenes[n])) return questScene(n);
  const at = open ? quest.currentTile(q, n) : 0;
  const locked = open && quest.lockedToday(q, n);
  const won = quest.medals(q).filter((m) => m.kind === "boss");
  const banner = (k) => `url('art/${k}.webp?v=${ART_V}')`;
  view.innerHTML = `<div class="tmap-page">
      <div class="tmap-banner" aria-hidden="true" style="background-image: ${ERA_BANNERS.has(n) ? `${banner(`${STORY_BANNER}-${n}`)}, ` : ""}${banner(STORY_BANNER)}"></div>
      <div class="tmap-panel">
      <div class="card quest-card tmap-head">
        <div class="tmap-bar"><label class="q-era"><select id="q-era" aria-label="Era">${quest.LEVEL_NAMES.map((name, i) => {
          const k = i + 1, mark = quest.bossBeaten(q, k) ? " ★" : quest.levelOpen(q, k) ? "" : " 🔒";
          return `<option value="${k}" ${k === n ? "selected" : ""}>${quest.champion(k).year} · ${esc(quest.champion(k).name.split(" ").pop())}${quest.eraLearns(k) ? ` · ${esc(quest.eraLearns(k))}` : ""}${mark}</option>`;
        }).join("")}</select></label>
        <button class="q-info" id="q-info" aria-label="What the symbols mean" aria-expanded="false" aria-controls="q-legend">i</button></div>
        <div id="q-legend" hidden>${questLegend(n)}</div>
        ${!open ? `<p class="q-locked">🔒 Beat ${esc(quest.champion(n - 1).name)} to travel here.</p>`
          : locked ? `<p class="q-locked">${q.lock.why === "loss" ? "You lost the game: this map is closed until tomorrow." : "The time rift closed this map until tomorrow."}</p>`
          : at > quest.tilesOf(n) ? `<p class="q-cleared">★ ${esc(quest.achievementTitle(n))}</p>` : ""}
      </div>
      <div class="card quest-card tmap-side">
        <button class="q-ex-toggle" id="q-ex-toggle" aria-controls="q-explore" aria-expanded="${storyBoardOpen() ? "true" : "false"}"><span>Opening board</span><span class="q-ex-chev" aria-hidden="true">▾</span></button>
        <div class="q-explore" id="q-explore" ${storyBoardOpen() ? "" : "hidden"}></div>
      </div>
      </div>
      ${tmapHtml(n, at, !open)}
      <div class="tmap-beside"><div class="card quest-card tmap-info" id="tmap-info"></div></div>
      ${won.length ? `<div class="q-medals"><span class="eyebrow">Your badges</span>${won.map((m) => questMedal(m, "small")).join("")}</div>` : ""}
      <p class="q-foot"><button class="link" id="q-intro">Watch the intro</button></p>
    </div>`;
  document.getElementById("q-intro").onclick = () => { window.scrollTo(0, 0); n === 1 ? questIntro() : hasScene(n) ? questScene(n) : questIntro(); };
  document.getElementById("q-era").onchange = (e) => { window.scrollTo(0, 0); showQuest(Number(e.target.value)); };
  // The opening board folds away (Sebastian, 2026-12-17); it stays as you left it.
  if (storyBoardOpen()) questExplore(n);
  document.getElementById("q-ex-toggle").onclick = (e) => {
    const box = document.getElementById("q-explore"), show = box.hidden;
    box.hidden = !show;
    e.currentTarget.setAttribute("aria-expanded", String(show));
    try { localStorage.setItem(STORY_BOARD_KEY, show ? "open" : "closed"); } catch (err) { /* private mode */ }
    if (show && !box.childElementCount) questExplore(n);
    if (!show) document.getElementById("tmap-info")?.classList.remove("flat");
  };
  document.getElementById("q-info").onclick = (e) => {
    const legend = document.getElementById("q-legend"), show = legend.hidden;
    legend.hidden = !show;
    e.currentTarget.setAttribute("aria-expanded", String(show));
    if (show) track("quest-legend");
  };
  const pick = (t) => {
    for (const b of view.querySelectorAll(".tt.picked")) b.classList.remove("picked");
    const b = view.querySelector(`.tt[data-tile="${t}"]`);
    if (b) b.classList.add("picked");
    tileInfo(n, t, at, !open, locked);
  };
  for (const b of view.querySelectorAll(".tt")) b.onclick = () => pick(Number(b.dataset.tile));
  pick(open ? Math.min(at, quest.tilesOf(n) + 1) : 1);
  // The tile you stand on, in the middle of the screen.
  const here = view.querySelector(".tt.now") || view.querySelector(`.tt[data-tile="${quest.tilesOf(n) + 1}"]`);
  if (here && open) requestAnimationFrame(() => here.scrollIntoView({ block: "center" }));
}

// ---- the map
// A map is a tall picture of the era with the path's tiles drawn over it. Until
// Sebastian's art for an era is there (art/map-<n>.webp and the tile positions
// in MAP_ART), the site draws the scenery itself: a colour wash, a winding path
// of stone tiles, the chessboard of the champion and the time machine.
const MAP_W = 800;
// Maps from art: level -> { h, stones (one per tile before the champion), board, machine, pawn spots }, in MAP_W units.
const MAP_ART = {
  // Era 1, Sebastian's Victorian park (1344x2986, cream margins cut): 88 stones, then the champion's board.
  1: { h: 2541, board: [415, 383], machine: [407, 149], pawnBoard: [339, 393], pawnMachine: [415, 228], stones: [
    [376,  2455], [432,  2423], [487,  2391], [548,  2362], [603,  2330], [641,  2288], [640,  2242], [599,  2200], [539,  2172], [466,  2158], [393,  2146],
    [323,  2134], [262,  2113], [222,  2080], [208,  2038], [239,  1999], [291,  1972], [357,  1959], [419,  1951], [482,  1940], [550,  1933], [607,  1910],
    [647,  1872], [644,  1830], [606,  1792], [545,  1769], [473,  1761], [403,  1762], [339,  1767], [267,  1762], [205,  1745], [160,  1707], [155,  1664],
    [198,  1621], [260,  1595], [332,  1580], [399,  1570], [469,  1564], [540,  1552], [603,  1532], [646,  1493], [644,  1450], [603,  1409], [539,  1388],
    [466,  1379], [400,  1381], [334,  1384], [262,  1380], [202,  1363], [156,  1322], [152,  1279], [192,  1237], [260,  1213], [334,  1201], [399,  1197],
    [467,  1194], [532,  1185], [600,  1166], [642,  1127], [643,  1085], [601,  1044], [540,  1023], [467,  1015], [400,  1016], [334,  1019], [267,  1014],
    [202,  999], [158,  960], [153,  918], [193,  876], [262,  854], [334,  845], [399,  842], [463,  839], [535,  835], [598,  816], [644,  778],
    [643,  736], [601,  694], [539,  672], [467,  665], [399,  665], [334,  667], [264,  660], [203,  644], [158,  607], [137,  564], [175,  525],
  ] },
  // Era 2, Lasker's Berlin (1530x2720): 58 stones, then the champion's board.
  2: { h: 1422, board: [397, 129], machine: [523, 98], pawnBoard: [446, 164], pawnMachine: [523, 178], stones: [
    [381, 1387], [435, 1357], [488, 1324], [546, 1296], [604, 1264], [624, 1229], [625, 1188], [586, 1149], [529, 1131], [463, 1115], [396, 1106],
    [335, 1096], [274, 1078], [226, 1051], [221, 1012], [250, 978], [302, 954], [361, 943], [419, 934], [483, 932], [546, 920], [597, 900],
    [640, 871], [640, 830], [603, 799], [534, 776], [470, 772], [401, 774], [343, 774], [283, 775], [222, 759], [172, 729], [175, 687],
    [214, 653], [269, 632], [342, 621], [407, 618], [469, 615], [535, 609], [592, 591], [635, 561], [635, 523], [593, 492], [527, 475],
    [465, 470], [406, 471], [340, 471], [282, 471], [220, 455], [175, 427], [172, 384], [215, 353], [273, 333], [339, 325], [404, 321],
    [464, 310], [509, 287], [521, 255],
  ] },
  // Era 3, Capablanca's Havana (1344x2986): 55 stones, then the champion's board.
  3: { h: 1777, board: [258, 198], machine: [436, 152], pawnBoard: [311, 245], pawnMachine: [436, 218], stones: [
    [387, 1756], [368, 1709], [363, 1660], [361, 1610], [373, 1564], [401, 1518], [434, 1473], [483, 1443], [540, 1412], [588, 1379], [626, 1342],
    [624, 1298], [589, 1257], [527, 1232], [460, 1218], [392, 1206], [330, 1196], [268, 1177], [221, 1148], [214, 1107], [245, 1068], [296, 1045],
    [351, 1033], [414, 1027], [475, 1020], [540, 1007], [591, 986], [638, 951], [629, 910], [587, 874], [528, 852], [465, 845], [402, 847],
    [340, 851], [276, 847], [218, 832], [171, 797], [170, 757], [204, 714], [270, 690], [336, 676], [399, 670], [465, 661], [529, 652],
    [588, 630], [629, 596], [630, 553], [587, 515], [524, 495], [460, 486], [399, 490], [333, 491], [271, 490], [211, 470], [164, 438],
  ] },
  // Era 4, Alekhine's Paris (1344x2986): 59 stones, then the champion's board.
  4: { h: 1777, board: [529, 165], machine: [714, 126], pawnBoard: [608, 198], pawnMachine: [714, 212], stones: [
    [386, 1773], [319, 1747], [251, 1707], [215, 1656], [220, 1604], [263, 1562], [321, 1526], [376, 1493], [432, 1461], [483, 1431], [540, 1404],
    [593, 1371], [634, 1333], [636, 1287], [595, 1249], [530, 1220], [464, 1210], [393, 1200], [328, 1189], [263, 1167], [219, 1140], [214, 1098],
    [243, 1060], [295, 1034], [355, 1020], [418, 1009], [480, 1002], [543, 993], [596, 973], [640, 940], [596, 862], [532, 838], [467, 833],
    [402, 833], [343, 833], [278, 835], [215, 816], [162, 783], [168, 740], [205, 702], [263, 675], [332, 660], [404, 651], [467, 645],
    [529, 633], [592, 614], [640, 580], [635, 536], [593, 501], [526, 476], [463, 471], [407, 468], [333, 473], [273, 472], [212, 452],
    [160, 421], [157, 373], [204, 338], [258, 312],
  ] },
  // Era 5, Euwe's Amsterdam (1344x2986): 58 stones, then the champion's board.
  5: { h: 1777, board: [404, 218], machine: [589, 145], pawnBoard: [463, 264], pawnMachine: [589, 232], stones: [
    [233, 1768], [177, 1726], [168, 1674], [168, 1627], [213, 1582], [260, 1549], [317, 1521], [376, 1490], [431, 1463], [480, 1433], [539, 1407],
    [585, 1373], [625, 1339], [625, 1294], [582, 1257], [533, 1232], [456, 1217], [393, 1205], [329, 1198], [271, 1177], [224, 1149], [218, 1108],
    [248, 1074], [299, 1048], [358, 1035], [414, 1024], [475, 1017], [542, 1011], [586, 992], [610, 953], [635, 914], [590, 880], [532, 858],
    [460, 860], [401, 853], [342, 855], [281, 846], [220, 838], [167, 806], [173, 763], [220, 732], [267, 700], [339, 681], [399, 679],
    [462, 673], [532, 664], [586, 643], [630, 610], [624, 567], [590, 535], [524, 513], [459, 508], [399, 510], [336, 510], [274, 510],
    [217, 492], [171, 463], [162, 425],
  ] },
  // Era 6, Botvinnik's winter Moscow (1530x2720): 51 stones, then the champion's board.
  6: { h: 1422, board: [401, 198], machine: [581, 145], pawnBoard: [465, 244], pawnMachine: [581, 232], stones: [
    [249, 1414], [203, 1384], [184, 1345], [201, 1310], [223, 1275], [278, 1253], [329, 1230], [379, 1208], [429, 1185], [476, 1162], [529, 1140],
    [575, 1116], [607, 1085], [602, 1049], [566, 1020], [509, 1004], [451, 988], [393, 977], [334, 967], [282, 947], [253, 917], [267, 882],
    [318, 865], [370, 847], [430, 843], [486, 837], [540, 823], [580, 798], [592, 762], [564, 729], [521, 710], [463, 704], [404, 701],
    [344, 703], [288, 702], [231, 688], [195, 665], [193, 632], [239, 609], [285, 586], [342, 575], [394, 556], [425, 524], [409, 490],
    [361, 469], [305, 462], [252, 456], [201, 442], [165, 417], [162, 384], [194, 359],
  ] },
  // Era 7, Smyslov's spring Moscow (1530x2720): 51 stones, then the champion's board.
  7: { h: 1422, board: [401, 198], machine: [581, 145], pawnBoard: [465, 244], pawnMachine: [581, 232], stones: [
    [249, 1414], [203, 1384], [184, 1345], [196, 1307], [230, 1272], [278, 1253], [329, 1230], [379, 1208], [429, 1185], [476, 1162], [528, 1140],
    [574, 1115], [607, 1085], [603, 1049], [565, 1020], [508, 1004], [452, 988], [393, 976], [334, 967], [283, 945], [253, 917], [267, 882],
    [318, 865], [371, 848], [430, 843], [487, 837], [541, 822], [580, 798], [592, 762], [563, 730], [521, 710], [461, 702], [404, 702],
    [344, 704], [288, 702], [231, 688], [194, 665], [194, 632], [239, 609], [285, 586], [342, 575], [394, 556], [424, 524], [409, 490],
    [361, 469], [304, 462], [252, 456], [200, 442], [167, 417], [162, 384], [194, 359],
  ] },
  // Era 8, Tal's Riga (1530x2720): 53 stones, then the champion's board.
  8: { h: 1422, board: [407, 209], machine: [575, 163], pawnBoard: [476, 261], pawnMachine: [575, 250], stones: [
    [320, 1266], [332, 1228], [374, 1194], [427, 1170], [483, 1146], [540, 1129], [587, 1105], [626, 1080], [631, 1045], [590, 1016], [528, 999],
    [453, 989], [392, 982], [330, 976], [265, 962], [223, 940], [215, 909], [245, 882], [299, 865], [353, 857], [415, 850], [477, 846],
    [534, 833], [591, 821], [635, 797], [637, 762], [599, 731], [531, 719], [463, 721], [400, 717], [340, 719], [285, 718], [221, 704],
    [169, 682], [176, 650], [220, 626], [264, 602], [335, 591], [402, 586], [468, 580], [526, 572], [589, 555], [630, 524], [627, 498],
    [592, 471], [527, 454], [464, 453], [399, 451], [336, 452], [278, 451], [217, 437], [168, 412], [162, 374],
  ] },
  // Era 9, Petrosian's Yerevan (1344x2986): 58 stones, then the champion's board.
  9: { h: 1777, board: [397, 256], machine: [576, 196], pawnBoard: [457, 286], pawnMachine: [576, 280], stones: [
    [470, 1759], [393, 1714], [367, 1671], [332, 1626], [318, 1576], [339, 1529], [380, 1489], [434, 1457], [483, 1424], [543, 1399], [593, 1367],
    [631, 1329], [634, 1282], [593, 1243], [530, 1219], [461, 1205], [393, 1196], [332, 1185], [271, 1165], [225, 1135], [217, 1092], [251, 1055],
    [300, 1031], [359, 1018], [417, 1010], [481, 1007], [546, 995], [592, 974], [635, 938], [641, 896], [593, 860], [535, 838], [471, 835],
    [404, 833], [342, 837], [282, 836], [226, 811], [170, 785], [174, 740], [207, 701], [271, 675], [337, 662], [401, 653], [471, 649],
    [529, 636], [595, 618], [635, 582], [636, 537], [596, 501], [529, 479], [467, 475], [402, 476], [339, 478], [277, 476], [220, 462],
    [177, 431], [185, 395], [227, 370],
  ] },
  // Era 10, Spassky's Leningrad (1530x2720): 56 stones, then the champion's board.
  10: { h: 1422, board: [387, 188], machine: [548, 157], pawnBoard: [448, 221], pawnMachine: [548, 230], stones: [
    [465, 1405], [416, 1372], [373, 1338], [348, 1302], [334, 1262], [353, 1226], [384, 1193], [427, 1167], [467, 1141], [516, 1121], [554, 1096],
    [586, 1066], [588, 1029], [555, 996], [505, 978], [449, 967], [394, 959], [345, 951], [296, 934], [259, 911], [252, 877], [280, 848],
    [319, 828], [367, 818], [416, 810], [465, 808], [516, 799], [552, 776], [589, 753], [593, 719], [556, 691], [509, 673], [457, 671],
    [403, 669], [354, 672], [305, 672], [260, 652], [214, 631], [218, 595], [244, 564], [295, 543], [349, 532], [401, 526], [455, 521],
    [503, 513], [557, 497], [587, 468], [590, 432], [558, 404], [504, 386], [453, 383], [402, 383], [350, 385], [301, 384], [262, 359],
    [224, 334],
  ] },
  // Era 11, Fischer's Reykjavik (1344x2986): 57 stones, then the champion's board.
  11: { h: 1777, board: [397, 226], machine: [602, 202], pawnBoard: [470, 264], pawnMachine: [602, 286], stones: [
    [443, 1770], [412, 1727], [376, 1678], [341, 1628], [324, 1579], [345, 1533], [378, 1489], [430, 1460], [480, 1430], [534, 1402], [590, 1372],
    [623, 1336], [628, 1288], [588, 1250], [526, 1226], [460, 1212], [395, 1203], [330, 1193], [268, 1174], [224, 1143], [216, 1102], [246, 1065],
    [299, 1040], [356, 1026], [417, 1021], [477, 1016], [540, 1005], [592, 983], [629, 949], [634, 907], [590, 871], [530, 851], [465, 845],
    [402, 845], [340, 848], [279, 847], [215, 831], [170, 798], [173, 752], [207, 715], [260, 691], [332, 673], [401, 666], [465, 663],
    [521, 649], [587, 632], [635, 599], [627, 554], [590, 518], [522, 496], [461, 492], [398, 491], [335, 494], [274, 492], [214, 474],
    [169, 439], [189, 398],
  ] },
};
for (const a of Object.values(MAP_ART)) a.tiles = [...a.stones, a.board];
let tmapCache = null;
function tmapLayout() {
  if (tmapCache) return tmapCache;
  const left = 150, right = 650, gap = 190, r = gap / 2, straight = right - left, cycle = straight + Math.PI * r;
  const step = 86, length = (quest.TILES - 2) * step, rows = Math.floor(length / cycle) + 1;
  const bottom = 100, top = 760, h = bottom + (rows - 1) * gap + top;
  const y0 = h - bottom;
  const at = (s) => {
    const row = Math.floor(s / cycle), u = s - row * cycle, dir = row % 2 ? -1 : 1, y = y0 - row * gap;
    if (u < straight) return [dir > 0 ? left + u : right - u, y];
    const a = (u - straight) / r, cx = dir > 0 ? right : left;
    return [cx + dir * r * Math.sin(a), y - r + r * Math.cos(a)];
  };
  const tiles = Array.from({ length: quest.TILES - 1 }, (_, i) => at(i * step).map(Math.round));
  const last = tiles[tiles.length - 1];
  const board = [MAP_W / 2, Math.min(last[1] - 150, 520)];
  tiles.push(board);
  tmapCache = { h, tiles, board, machine: [MAP_W / 2, board[1] - 300] };
  return tmapCache;
}
// The colour of each era's wash: old paper, then green, sea and dusk.
const ERA_WASH = [["#ecdfc2", "#d6c08f", "#c27a35", "#dca548"], ["#e1e9c9", "#b6cb92", "#5d8c3c", "#86b35a"],
  ["#d9e8e4", "#a6c7c1", "#3f7f6c", "#69a58f"], ["#e4dff0", "#b5acd4", "#6d5ba6", "#9a88cc"]];
const eraWash = (n) => ERA_WASH[n <= 5 ? 0 : n <= 11 ? 1 : n <= 15 ? 2 : 3];

function tmapScenery(n, L) {
  const [light, dark, leaf, leaf2] = eraWash(n);
  // Trees and bushes, the same for an era every visit.
  let seed = n * 7919;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const trees = [];
  for (let i = 0; i < 46; i++) {
    const x = rnd() < 0.5 ? 18 + rnd() * 80 : MAP_W - 18 - rnd() * 80, y = 120 + rnd() * (L.h - 160);
    const s = 14 + rnd() * 16;
    trees.push(`<g opacity=".9"><ellipse cx="${x.toFixed(0)}" cy="${(y + s * 0.9).toFixed(0)}" rx="${(s * 0.9).toFixed(0)}" ry="${(s * 0.3).toFixed(0)}" fill="#000" opacity=".12"/>
      <rect x="${(x - 3).toFixed(0)}" y="${y.toFixed(0)}" width="6" height="${(s * 0.9).toFixed(0)}" fill="#6b4a2f"/>
      <g fill="${rnd() < 0.5 ? leaf : leaf2}"><circle cx="${(x - s * 0.5).toFixed(0)}" cy="${(y + s * 0.1).toFixed(0)}" r="${(s * 0.7).toFixed(0)}"/><circle cx="${(x + s * 0.5).toFixed(0)}" cy="${(y + s * 0.15).toFixed(0)}" r="${(s * 0.65).toFixed(0)}"/><circle cx="${x.toFixed(0)}" cy="${(y - s * 0.35).toFixed(0)}" r="${(s * 0.8).toFixed(0)}"/></g>
      <circle cx="${(x - s * 0.3).toFixed(0)}" cy="${(y - s * 0.6).toFixed(0)}" r="${(s * 0.35).toFixed(0)}" fill="#fff" opacity=".2"/></g>`);
  }
  const path = L.tiles.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
  const [bx, by] = L.board, hw = 150, hh = 75, sq = [];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const p = (a, b) => `${(bx + ((a - b) * hw) / 8).toFixed(1)},${(by - hh + ((a + b) * hh) / 8).toFixed(1)}`;
    sq.push(`<polygon points="${p(i, j)} ${p(i + 1, j)} ${p(i + 1, j + 1)} ${p(i, j + 1)}" fill="${(i + j) % 2 ? "#b58863" : "#f0d9b5"}"/>`);
  }
  const [mx, my] = L.machine;
  return `<svg class="tmap-bg" viewBox="0 0 ${MAP_W} ${L.h}" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="wash${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset=".5" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
    <rect width="${MAP_W}" height="${L.h}" fill="url(#wash${n})"/>
    ${trees.join("")}
    <path d="${path}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="58" stroke-linejoin="round" stroke-linecap="round"/>
    <g class="tmap-board">
      <polygon points="${bx - hw},${by} ${bx},${by + hh} ${bx},${by + hh + 16} ${bx - hw},${by + 16}" fill="#6b4a2f"/>
      <polygon points="${bx + hw},${by} ${bx},${by + hh} ${bx},${by + hh + 16} ${bx + hw},${by + 16}" fill="#553a24"/>
      ${sq.join("")}
    </g>
    <g class="tmap-machine" transform="translate(${mx} ${my})">
      <ellipse cx="0" cy="118" rx="150" ry="34" fill="#000" opacity=".15"/>
      <path d="M-130 100 L130 100 L110 128 L-110 128 Z" fill="#8a6a3a"/>
      <rect x="-110" y="40" width="220" height="64" rx="14" fill="#b8893e"/>
      <path d="M-92 44 A92 92 0 0 1 92 44 Z" fill="#d7a94f"/>
      <circle cx="0" cy="-10" r="52" fill="#f6ead0" stroke="#8a6a3a" stroke-width="8"/>
      <line x1="0" y1="-10" x2="0" y2="-46" stroke="#5a4220" stroke-width="6" stroke-linecap="round"/>
      <line x1="0" y1="-10" x2="26" y2="4" stroke="#5a4220" stroke-width="6" stroke-linecap="round"/>
      <circle cx="-118" cy="20" r="34" fill="none" stroke="#9c7434" stroke-width="10" stroke-dasharray="9 7"/>
      <circle cx="118" cy="26" r="26" fill="none" stroke="#9c7434" stroke-width="9" stroke-dasharray="8 6"/>
      <rect x="-26" y="60" width="52" height="40" rx="6" fill="#6f8fb0" opacity=".85"/>
    </g>
  </svg>`;
}

const TILE_SLAB = `<svg class="slab" viewBox="0 0 70 50" aria-hidden="true"><rect x="2" y="9" width="66" height="38" rx="10" class="sl-side"/><rect x="2" y="2" width="66" height="38" rx="10" class="sl-top"/></svg>`;
// Sebastian's tile icons (2026-12-15: "Use these for the points in the story mode"): book = lesson, repeat = review, purple circle = time rift.
const TILE_ICON = (kind) => `<img src="art/tile-${kind}.webp?v=${ART_V}" alt="">`;
const ICONS = {
  lesson: TILE_ICON("lesson"),
  rift: TILE_ICON("rift"),
  review: TILE_ICON("review"),
  machine: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 7v5l3.5 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
};

// Everything in the opening a map teaches: every line of the course, chapter by chapter,
// with the ones you learned on the path ticked; a line opens on a small board to replay.
// A board under "Every line of ...": the era's opening lines, where you move the
// pieces yourself (Sebastian, 2026-12-16: "a board that shows the lines from the
// opening ... where you can move the pieces yourself as well ... go back and do a
// new move"). Green arrows show the lines' moves from here; after a move the coach
// says why it is played, or that the lines go another way.
const STORY_BOARD_KEY = "chess-coach.story-board";
// From this width the opening board sits on the banner's left, always open (Sebastian, 2026-12-17:
// "put chess board where it now has the drop down but make it not to big. dont make it a drop down"); keep in step with style.css.
const STORY_SIDE = window.matchMedia("(min-width: 1000px)");
function storyBoardOpen() {
  if (STORY_SIDE.matches) return true;
  try { return localStorage.getItem(STORY_BOARD_KEY) !== "closed"; } catch (err) { return true; }
}
async function questExplore(n) {
  const box = document.getElementById("q-explore");
  if (!box) return;
  let lines = [];
  try { lines = await quest.eraLines(n); } catch (err) { return; }
  if (!document.getElementById("q-explore") || !lines.length) return;
  // Every position of the lines: the moves played from it, with their reasons.
  const key = (fen) => fen.split(" ").slice(0, 4).join(" ");
  const tree = new Map();
  for (const { line } of lines) {
    const board = new Chess(line.start);
    for (const m of line.moves) {
      const k = key(board.fen()), list = tree.get(k) || [];
      if (!list.some((x) => x.uci === m.uci)) list.push({ uci: m.uci, san: m.san, note: m.note || "" });
      tree.set(k, list);
      board.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] });
    }
  }
  const start = lines[0].line.start, me = lines[0].line.me || "w";
  const name = [...new Set(lines.map((x) => quest.openingName(x.course.id)))].join(" and ");
  // ex.at = moves shown on the board; Back and Forward walk through them, a new move cuts the rest.
  const ex = { moves: [], at: 0, said: "" };
  const fenNow = () => (ex.at ? ex.moves[ex.at - 1].fen : start);
  box.innerHTML = `<div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>
    <p class="q-ex-moves" id="q-ex-moves"></p>
    <div class="course-coach routine-say q-ex-coach" id="q-ex-coach" hidden><div class="course-who"><span class="q-face course-face">${faceImg()}</span></div>
      <p class="walk-say" id="q-ex-say"></p></div>
    <div class="q-ex-nav"><button class="btn quiet" id="q-ex-back" data-key="-1" aria-label="Back">◀ Back</button><button class="btn quiet" id="q-ex-fwd" data-key="1" aria-label="Forward">Forward ▶</button><button class="btn quiet" id="q-ex-start">Start again</button></div>`;
  const numbered = (fen, san) => `${fen.split(" ")[5]}${fen.split(" ")[1] === "b" ? "..." : "."}${san}`;
  const draw = () => {
    const fen = fenNow(), here = tree.get(key(fen)) || [], last = ex.moves[ex.at - 1];
    const turn = fen.split(" ")[1];
    Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: last ? [last.uci.slice(0, 2), last.uci.slice(2, 4)] : null,
      arrows: demo.on ? [] : here.length ? here.map((m) => ({ uci: m.uci, color: turn === me ? MINE : THEIRS })) : (last && last.arrows) || [] });
    document.getElementById("q-ex-moves").innerHTML = ex.moves.map((m, i) => `<button class="q-ex-mv${i < ex.at ? "" : " ahead"}${i === ex.at - 1 ? " on" : ""}" data-at="${i + 1}">${esc(i % 2 === 0 || m.before.split(" ")[1] === "b" && i === 0 ? numbered(m.before, m.san) : m.san)}</button>`).join(" ");
    const coach = document.getElementById("q-ex-coach");
    const say = demo.on ? `${window.matchMedia("(pointer: coarse)").matches ? "Tap" : "Click"} the board and play it yourself. I'll tell you why each move is played.` : ex.said;
    coach.hidden = !say;
    document.getElementById("q-ex-say").textContent = say;
    document.getElementById("q-ex-back").disabled = !ex.at;
    document.getElementById("q-ex-fwd").disabled = ex.at >= ex.moves.length;
    document.getElementById("q-ex-start").disabled = !ex.moves.length;
  };
  // Until you touch it the board plays the era's lines by itself, one after the other, and nobody speaks:
  // the champion only talks about moves you play (Sebastian, 2026-12-17).
  const demo = { on: !window.matchMedia("(prefers-reduced-motion: reduce)").matches, line: 0, timer: 0 };
  const demoStop = () => { demo.on = false; clearTimeout(demo.timer); };
  const demoStep = () => {
    if (!demo.on) return;
    if (!document.body.contains(box)) return demoStop();
    const line = lines[demo.line % lines.length].line;
    if (ex.at >= line.moves.length) { demo.line += 1; ex.moves = []; ex.at = 0; }
    else {
      const m = line.moves[ex.at], before = fenNow(), board = new Chess(before);
      try { board.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); } catch (err) { return demoStop(); }
      ex.moves.push({ uci: m.uci, san: m.san, fen: board.fen(), before, said: `${numbered(before, m.san)}: ${m.note || `a move of ${name}.`}` });
      ex.at = ex.moves.length;
    }
    draw();
    demo.timer = setTimeout(demoStep, ex.at >= line.moves.length ? 3200 : 1500);
  };
  // The first touch stops it and puts the pieces back at the start, ready for your own moves; while it
  // plays, the champion invites you to (Sebastian, 2026-12-17: "when you click the analysis board make it
  // reset to start. also have the champ suggest you can click it"). That touch only resets: the board is
  // redrawn, so it must not also pick up a piece.
  box.addEventListener("pointerdown", (e) => {
    if (!demo.on) return;
    demoStop();
    if (e.target.closest(".board-wrap")) { ex.moves = []; ex.at = 0; ex.said = ""; e.stopPropagation(); e.preventDefault(); }
    draw();
  }, true);
  const played = (uci) => {
    demoStop();
    const before = fenNow(), board = new Chess(before);
    let m = null;
    try { m = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || "q" }); } catch (err) { m = null; }
    if (!m) return draw();
    const known = (tree.get(key(before)) || []).find((x) => x.uci === m.from + m.to + (m.promotion || ""));
    ex.moves = ex.moves.slice(0, ex.at);
    const move = { uci: m.from + m.to + (m.promotion || ""), san: m.san, fen: board.fen(), before };
    ex.moves.push(move);
    ex.at = ex.moves.length;
    const next = tree.get(key(board.fen())) || [];
    ex.said = known ? `${numbered(before, m.san)}: ${known.note || `a move of ${name}.`}` : `${numbered(before, m.san)} is not in the lines of ${name}. Let me look…`;
    if (known && !next.length && known.note) ex.said += " This line ends here.";
    move.said = ex.said;
    track("quest-explore");
    draw();
    if (!known) offBook(move);
  };
  // Out of the lines (Sebastian, 2026-12-17: "give me the ideas what to do when a line is out of
  // book. did they blunder? what is the follow up?"): the engine judges the move against the best
  // one, the coach says what the lines play instead and what the best answer does, with arrows.
  const PIECE = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" };
  const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const material = (fen) => { let w = 0, b = 0; for (const ch of fen.split(" ")[0]) { const v = VALUE[ch.toLowerCase()]; if (v === undefined) continue; if (ch === ch.toUpperCase()) w += v; else b += v; } return w - b; };
  const colour = (c) => (c === "w" ? "White" : "Black");
  async function offBook(move) {
    let pre, post;
    try {
      [pre, post] = [await state.engine.evaluate(move.before, 150000, 4000), await state.engine.evaluate(move.fen, 150000, 4000)];
    } catch (err) { pre = post = null; }
    const mover = move.before.split(" ")[1], sign = mover === "w" ? 1 : -1, label = numbered(move.before, move.san);
    const book = (tree.get(key(move.before)) || []).map((x) => numbered(move.before, x.san));
    const parts = [];
    if (!pre || !post || !post.pv) {
      parts.push(`${label} is not in the lines of ${name}.`);
      if (book.length) parts.push(`The lines play ${book.join(" or ")}.`);
    } else {
      const loss = sign * (pre.cp - post.cp);
      const mark = post.mate && (post.mate > 0) !== (mover === "w") ? "??" : loss >= 300 ? "??" : loss >= 150 ? "?" : loss >= 60 ? "?!" : "";
      const pawns = Math.max(1, Math.round(loss / 100));
      parts.push(`${label}${mark} leaves the lines of ${name}.`);
      parts.push(mark === "??" ? (post.mate ? "A blunder: it allows mate." : `A blunder: it costs about ${pawns} pawn${pawns === 1 ? "" : "s"}.`)
        : mark === "?" ? `A mistake: it gives away about ${pawns} pawn${pawns === 1 ? "" : "s"} of advantage.`
        : mark === "?!" ? "An inaccuracy: not losing, but the position gets a little worse."
        : "A fair move: the engine sees no harm in it.");
      if (book.length) parts.push(`The lines play ${book.length > 3 ? `${book.slice(0, 3).join(", ")} and more` : book.join(" or ")}.`);
      // The best answer, and what it does: material it wins, check, mate.
      const reply = post.pv[0], replier = move.fen.split(" ")[1];
      if (reply) {
        const san = core.sanOf(move.fen, reply), after1 = core.fenAfter(move.fen, [reply]);
        const deep = core.fenAfter(move.fen, post.pv.slice(0, 3));
        const gain = (replier === "w" ? 1 : -1) * (material(deep) - material(move.fen));
        const taken = new Chess(move.fen).get(reply.slice(2, 4));
        let idea = "";
        if (post.mate && (post.mate > 0) === (replier === "w")) idea = `, with mate in ${Math.abs(post.mate)}`;
        else if (gain >= 2 && taken && PIECE[taken.type]) idea = `, winning the ${PIECE[taken.type]}`;
        else if (gain >= 1) idea = `, winning ${gain >= 3 ? "a piece" : gain === 1 ? "a pawn" : "material"}`;
        else if (san.includes("+")) idea = ", with check";
        else if (taken && PIECE[taken.type]) idea = `, taking the ${PIECE[taken.type]}`;
        parts.push(`${colour(replier)}'s best answer: ${numbered(move.fen, san)}${idea}.`);
        move.arrows = [{ uci: reply, color: replier === me ? MINE : THEIRS }];
        if (post.pv[1] && after1 !== move.fen) move.arrows.push({ uci: post.pv[1], color: replier === me ? THEIRS : MINE, dashed: true });
      }
    }
    move.said = parts.join(" ");
    if (ex.moves[ex.at - 1] === move) { ex.said = move.said; draw(); }
  }
  Board.mount({ fen: start, legal: core.legalMoves(start), flipped: me === "b", last: null, interactive: true, onMove: played });
  // Go to a move of the list: the coach repeats its reason.
  const goTo = (at) => {
    ex.at = Math.max(0, Math.min(ex.moves.length, at));
    const last = ex.moves[ex.at - 1];
    ex.said = last ? last.said || "" : "";
    draw();
  };
  document.getElementById("q-ex-back").onclick = () => goTo(ex.at - 1);
  document.getElementById("q-ex-fwd").onclick = () => goTo(ex.at + 1);
  document.getElementById("q-ex-moves").onclick = (e) => { const b = e.target.closest("[data-at]"); if (b) goTo(Number(b.dataset.at)); };
  document.getElementById("q-ex-start").onclick = () => { ex.moves = []; ex.at = 0; ex.said = ""; draw(); };
  draw();
  if (demo.on) demo.timer = setTimeout(demoStep, 1500);
  // While you use this board, the tile card that floats over the map stays down in its place.
  const info = document.getElementById("tmap-info");
  if (info && "IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => {
      if (!document.body.contains(box)) return seen.disconnect();
      info.classList.toggle("flat", entries.some((e) => e.isIntersecting));
    }, { threshold: 0.15 });
    seen.observe(box);
  }
}

async function questOpening(n) {
  questReset();
  const champ = quest.champion(n);
  const head = `<p class="eyebrow">Story · ${champ.year} · ${esc(champ.name)}</p>`;
  view.innerHTML = `<div class="card quest-card q-opening">${head}<p class="muted">Getting the opening…</p></div>`;
  let list = [];
  try {
    list = await quest.mapCourses(n);
    for (const c of list) c.course = await quest.lineOf({ c: c.id, l: c.lines[0] }).then((x) => x && x.course);
  } catch (err) { list = []; }
  if (document.getElementById("app").dataset.view !== "quest") return;
  list = list.filter((c) => c.course);
  if (!list.length) return questLoadFailed(n, () => questOpening(n));
  const learned = new Set(quest.learnedLines(quest.loadQuest()).map((x) => x.l));
  const { chapterRows, lineTile } = await coursesView();   // the same numbered chapters and boards as on the course page
  if (document.getElementById("app").dataset.view !== "quest") return;
  const part = ({ course }, i) => `<section class="q-op-course" data-at="${i}">
        <h2>${esc(course.title)}</h2>
        <p class="muted">${course.lines.filter((l) => learned.has(l.id)).length} of ${course.lines.length} lines learned</p>
        <div class="chapters">${chapterRows(course, (l) => learned.has(l.id))}</div>
        <button class="btn secondary" data-open-course="${esc(course.id)}">Open the course</button>
      </section>`;
  view.innerHTML = `<div class="card quest-card q-opening">${head}${list.map(part).join("")}
      <button class="btn" id="q-back">Back to the map</button></div>`;
  track("quest-opening");
  document.getElementById("q-back").onclick = () => { window.scrollTo(0, 0); showQuest(n); };
  for (const b of view.querySelectorAll("[data-open-course]")) b.onclick = () => { window.scrollTo(0, 0); showCourse(courseDeps(), b.dataset.openCourse); };
  // A line's picture grows into a board you can play through, in the row where it stands. One at a time.
  let open = null;
  const toggle = (box, course) => {
    const top = box.getBoundingClientRect().top, was = open;
    const set = (el, on) => {
      el.classList.toggle("open", on);
      el.lastElementChild.hidden = !on;
      el.firstElementChild.setAttribute("aria-expanded", String(on));
      const tiles = el.parentElement, across = getComputedStyle(tiles).gridTemplateColumns.split(" ").length;
      el.style.gridRow = on ? String(Math.floor([...tiles.children].indexOf(el) / across) + 1) : "";
    };
    if (was) set(was, false);
    open = was === box ? null : box;
    if (open) {
      const line = course.lines.find((l) => l.id === box.firstElementChild.dataset.line);
      if (!box.dataset.ready) miniBoard(box.lastElementChild, { orientation: line.me === "b" ? "b" : "w", frames: lineFrames(line) });
      box.dataset.ready = "1";
      set(box, true);
    }
    window.scrollBy(0, box.getBoundingClientRect().top - top);   // what you tapped stays under your finger
  };
  for (const section of view.querySelectorAll(".q-op-course")) {
    const { course, lines } = list[Number(section.dataset.at)], here = new Set(lines);
    const fill = (el) => {
      const tiles = el.querySelector(".line-tiles");
      if (tiles.childElementCount) return;
      tiles.innerHTML = course.chapters[Number(el.dataset.chapter)].lines.map((l) =>
        `<div class="line-box${here.has(l.id) ? "" : " other"}">${lineTile(course, l, learned.has(l.id) ? `<span class="count done">✓</span>` : "")}<div class="q-op-board" hidden></div></div>`).join("");
      for (const box of tiles.children) { box.firstElementChild.setAttribute("aria-expanded", "false"); box.firstElementChild.onclick = () => toggle(box, course); }
    };
    // The chapters fold (Sebastian, 2026-12-16: "make the repetoire foldable"); the one you are learning now is open.
    const next = course.lines.find((l) => here.has(l.id) && !learned.has(l.id)) || course.lines.find((l) => here.has(l.id));
    for (const el of section.querySelectorAll("details.chapter")) {
      el.addEventListener("toggle", () => { if (el.open) fill(el); });
      if (Number(el.dataset.chapter) === (next ? next.chapter : 0)) { fill(el); el.open = true; }
    }
  }
}

// A course line as the frames of a small board: a move at a time, with the coach's why.
function lineFrames(line) {
  const board = new Chess(line.start), black = line.start.split(" ")[1] === "b" ? 1 : 0, first = Number(line.start.split(" ")[5]) || 1;
  const frames = [{ fen: board.fen(), label: "Start", caption: "" }];
  line.moves.forEach((m, i) => {
    const mv = board.move(m.san), ply = i + black, no = first + Math.floor(ply / 2);
    if (mv) frames.push({ fen: board.fen(), last: [mv.from, mv.to], label: ply % 2 === 0 ? `${no}.${m.san}` : i === 0 ? `${no}...${m.san}` : m.san, caption: m.note || "" });
  });
  return frames;
}

// What each symbol on the map means (Sebastian, 2026-12-15: "add an information button at the quest part that explains what each symbol means").
function questLegend(n) {
  const row = (sym, name, what) => `<li><span class="lg-sym">${sym}</span><span><b>${name}</b><span class="muted">${what}</span></span></li>`;
  return `<ul class="q-legend">
      ${row(ICONS.lesson, "Lesson", "Learn a new line of the opening, or an endgame.")}
      ${row(ICONS.review, "Review", "Play a line you learned from memory.")}
      ${row(ICONS.rift, "Time rift", "One try at a line. A slip closes the map until tomorrow.")}
      ${row(questFace(quest.challengerCard(n, 0)), "Challenger", "A game on the clock, with an opening you learned.")}
      ${row(questFace(quest.cast(n).boss), "Champion", "The world champion of the era, at the end of the path.")}
      ${row(ICONS.machine, "Time machine", "Takes you to the next era.")}
      ${row('<span class="lg-stone">✓</span>', "Done", "")}
      ${row(`<span style="width:30px;height:30px;display:block">${PAWN}</span>`, "You", "")}
    </ul>`;
}

// You, on the map: a gold pawn on the tile you stand on.
const PAWN = PIECES.P.replace("<svg", '<svg width="100%" height="100%"').replace('fill="#fff"', 'fill="#e9b949"').replace('stroke="#000"', 'stroke="#3a2a10"');
function tmapHtml(n, at, shut) {
  const artOf = quest.mapArtOf(n), art = MAP_ART[artOf] && MAP_ART[artOf].tiles.length === quest.tilesOf(n) ? MAP_ART[artOf] : null, L = art || tmapLayout();
  const fog = shut ? 0 : at + 7;          // tiles past this one are under the clouds
  const cls = (t) => (shut ? "ahead" : t < at ? "done" : t === at ? "now" : "ahead");
  const c = quest.cast(n);
  const tiles = L.tiles.map(([x, y], i) => {
    const t = i + 1, k = quest.tileKind(n, t), state = cls(t);
    const who = k.kind === "challenger" ? quest.challenger(n, t).who : k.kind === "champion" ? c.boss : null;
    const mark = state === "done" ? "✓" : "";      // no numbers on the stones (Sebastian, 2026-12-15)
    return `<button class="tt tt-${k.kind} ${state}${t > fog && fog ? " fogged" : ""}" data-tile="${t}" style="left:${(100 * x) / MAP_W}%;top:${(100 * y) / L.h}%" aria-label="Tile ${t}">
        ${art || k.kind === "champion" ? "" : TILE_SLAB}<span class="tn">${mark}</span>
        ${who ? `<span class="tw">${questFace(who)}</span>` : ICONS[k.kind] ? `<span class="ti${k.kind === "machine" ? "" : " art"}">${ICONS[k.kind]}</span>` : ""}
      </button>`;
  }).join("");
  const [mx, my] = L.machine, N = quest.tilesOf(n), machineNow = !shut && at > N;
  const pawnAt = shut ? null : at > N ? L.pawnMachine || [mx - 70, my + 110] : at === N ? L.pawnBoard || [L.board[0] - 90, L.board[1] + 10] : L.tiles[at - 1];
  const fogY = fog && fog < quest.tilesOf(n) ? (100 * L.tiles[fog - 1][1]) / L.h : 0;
  return `<div class="tmap ${art ? "art" : "drawn"}" style="aspect-ratio:${MAP_W} / ${L.h}">
      ${art ? `<img class="tmap-bg" src="art/map-${artOf}.webp?v=${ART_V}" alt="">` : tmapScenery(n, L)}
      ${tiles}
      <button class="tt tt-machine${machineNow ? " now" : " ahead"}" data-tile="${quest.tilesOf(n) + 1}" style="left:${(100 * mx) / MAP_W}%;top:${(100 * (my + (art ? 0 : 40))) / L.h}%" aria-label="Time machine">
</button>
      ${fogY ? `<div class="tmap-fog" style="height:${fogY}%"></div>` : ""}
      ${pawnAt ? `<span class="tmap-pawn${at === quest.tilesOf(n) ? " on-board" : ""}" style="left:${(100 * pawnAt[0]) / MAP_W}%;top:${(100 * pawnAt[1]) / L.h}%">${PAWN}</span>` : ""}
    </div>`;
}

// What the picked tile is, and its button when it is the one you stand on.
async function tileInfo(n, t, at, shut, locked = false) {
  const box = document.getElementById("tmap-info");
  if (!box) return;
  const k = quest.tileKind(n, t), now = !shut && !locked && t === at, done = !shut && t < at;
  const head = (title, sub = "") => `<p class="eyebrow">${t > quest.tilesOf(n) ? "Time machine" : `Tile ${t} of ${quest.tilesOf(n)}`}${done ? " · done" : ""}</p><h2>${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ""}`;
  const go = (label) => (now ? `<button class="btn" id="tile-go">${esc(label)}</button>` : "");
  const rating = questPuzzleRating();
  let html = "";
  if (k.kind === "puzzle") {
    html = head(k.tactic ? esc(quest.tactic(k.tactic).name) : k.champion ? esc(quest.champGames(n)) : "Puzzle", k.champion ? "Find the winning move" : `Rated ${rating}`) + go("Solve it");
  } else if (k.kind === "lesson") {
    html = head(k.eg ? "Endgame lesson" : "Opening lesson", "…") + go(k.eg ? "Learn the ending" : "Learn the line");
  } else if (k.kind === "review") {
    html = head(k.eg ? "Endgame review" : "Review", "…") + go("Play it from memory");
  } else if (k.kind === "rift") {
    html = head("Time rift", "One try. A slip closes this map until tomorrow.") + go("Enter the rift");
  } else if (k.kind === "challenger") {
    const ch = quest.challenger(n, t), asks = quest.challengeShown(n, t);
    html = `<div class="tile-who">${questFace(ch.who, "big")}<div>${head(esc(ch.who.name), `${ch.who.elo} · ${quest.CLOCKS[ch.clock].name}`)}</div></div>
      <ul class="q-conds"><li>Win</li><li>${asks ? `Play ${esc(quest.openingName(asks))}` : "Play an opening you learned"}</li>${ch.moves ? `<li>In under ${ch.moves} moves</li>` : ""}</ul>` + go("Play");
  } else if (k.kind === "champion") {
    const champ = quest.champion(n);
    html = `${head(esc(champ.name), `${quest.cast(n).boss.elo} · ${quest.CLOCKS.classical.name}`)}${questStory(champ)}
      ${quest.championWantsOpening(n) ? `<ul class="q-conds"><li>Win</li><li>Play ${esc(quest.openingName(quest.CHAPTER_ONE.course))}</li></ul>` : ""}` + go("Play the champion");
  } else {
    const next = n < quest.LEVELS ? quest.champion(n + 1) : null;
    html = head(next ? `${next.year}` : "The end of the journey", next ? esc(next.name) : "") + (now && next ? `<button class="btn" id="tile-go">Travel to ${next.year}</button>` : "");
  }
  box.innerHTML = html;
  const b = document.getElementById("tile-go");
  if (b) b.onclick = () => questTile(n, t);
  if (k.kind === "lesson" || k.kind === "review") {
    const got = await tileLine(n, k).catch(() => null);
    const sub = box.querySelector(".muted");
    if (got && sub && document.getElementById("tmap-info") === box) sub.textContent = `${got.course.title} · ${got.line.name}`;
  }
}

/** An era's story card: the champion's card, how they took the title, how they play. */
function questStory(champ, cls = "") {
  return `<div class="q-story ${cls}">
      <img src="art/${esc(champ.id)}.webp?v=${ART_V}" alt="${esc(champ.name)}" width="328" height="322">
      <div><p>${esc(champ.title)}</p><p class="q-style">${esc(champ.style)}</p></div>
    </div>`;
}

function questTile(n, t) {
  const k = quest.tileKind(n, t);
  window.scrollTo(0, 0);
  if (k.kind === "puzzle") return questPuzzleRun(n, t);
  if (k.kind === "lesson") return questLessonTile(n, t, k);
  if (k.kind === "review") return questReviewTile(n, t, k);
  if (k.kind === "rift") return questRift(n, t);
  if (k.kind === "challenger") return questFight(n, "challenger", t);
  if (k.kind === "champion") return questFight(n, "boss", t);
  return questTravel(n);
}

// The time machine: a moment of the next year, then its map.
function questTravel(n) {
  if (n >= quest.LEVELS) return showQuest(n);
  const next = quest.champion(n + 1);
  track("quest-travel");
  view.innerHTML = `<div class="tmap-travel"><p class="eyebrow">Time machine</p><h2>${next.year}</h2></div>`;
  const q = quest.loadQuest(), scene = hasScene(n + 1) && !(q.scenes && q.scenes[n + 1]);
  setTimeout(() => { if (document.getElementById("app").dataset.view === "quest") (scene ? questScene(n + 1) : showQuest(n + 1)); }, 1400);
}

// Puzzle tiles: the next few in a row, one puzzle each, in the tactics runner.
// A clean solve opens the next tile; a miss leaves you on the tile with a new puzzle.
async function questPuzzleRun(n, t, intro = true) {
  questReset();
  const tiles = quest.puzzleRun(n, t), k = quest.tileKind(n, t);
  const head = `<p class="eyebrow">Story · Tile ${t} of ${quest.tilesOf(n)}</p>`;
  // On the first map each tactic starts with its idea on a board.
  if (k.tactic && k.first && intro) {
    const x = quest.tactic(k.tactic);
    view.innerHTML = `<div class="card quest-card quest-lesson">${head}<h2>${esc(x.name)}</h2>
        <div class="q-vs">${questFace(quest.GUIDE, "big")}<p>${esc(x.idea)}</p></div>
        <div id="q-example"></div>
        <button class="btn" id="q-go">Solve it</button>
        <button class="btn secondary" id="q-back">Back to the map</button></div>`;
    miniBoard(document.getElementById("q-example"), { orientation: "w", frames: x.frames });
    document.getElementById("q-go").onclick = () => questPuzzleRun(n, t, false);
    document.getElementById("q-back").onclick = () => showQuest(n);
    return;
  }
  view.innerHTML = `<div class="card">${head}<p class="muted">Getting your puzzles…</p></div>`;
  let puzzles = [], title = "Puzzles";
  try {
    const got = await quest.tilePuzzles(n, t, tiles.length, questPuzzleRating());
    title = got.title;
    puzzles = got.puzzles.map((p) => {
      const board = new Chess(p.fen), first = p.moves[0];
      const m = board.move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] });
      return { id: p.id, fen: board.fen(), me: board.turn(), solution: p.moves.slice(1), last: first, lastSan: m.san, rating: p.game ? null : p.rating, qr: p.rating, themes: p.themes, game: p.game || null,
        lead: { frames: quest.leadFrames(p.fen, p.before), moves: [first] } };
    });
  } catch (err) { puzzles = []; }
  if (document.getElementById("app").dataset.view !== "quest") return;   // you went elsewhere meanwhile
  if (!puzzles.length) {
    view.innerHTML = `<div class="card">${head}<p class="muted">The puzzles could not be loaded just now. Check your connection and try again.</p>
      <button class="btn" id="q-retry">Try again</button><button class="btn secondary" id="q-back">Back</button></div>`;
    document.getElementById("q-retry").onclick = () => questPuzzleRun(n, t, false);
    document.getElementById("q-back").onclick = () => showQuest(n);
    return;
  }
  quest.markSeen(puzzles.map((p) => p.id));
  state.tactics = { angle: "mixed", name: title, puzzles, pos: 0, results: [], quest: { level: n, map: true, tiles: tiles.slice(0, puzzles.length), flawless: true } };
  track("quest-tile-puzzle");
  window.scrollTo(0, 0);
  showTactic();
}
function questPuzzlesDone(run) {
  questReset();
  window.scrollTo(0, 0);
  showQuest(run.quest.level);
}

// The line of a lesson or review tile: an opening line of the map, or an endgame line (k.eg).
const tileLine = (n, k) => (k.eg ? quest.endgameLine(n, k.index) : quest.lessonLine(n, k.index));

// Lesson tiles: one line of an opening or endgame course, learned on the course board.
async function questLessonTile(n, t, k) {
  questReset();
  view.innerHTML = `<div class="card"><p class="eyebrow">Story · Tile ${t} of ${quest.tilesOf(n)}</p><p class="muted">Getting the line…</p></div>`;
  const got = await tileLine(n, k).catch(() => null);
  if (document.getElementById("app").dataset.view !== "quest") return;
  if (!got || !got.line) return questLoadFailed(n, () => questLessonTile(n, t, k));
  const { course, line } = got;
  track(k.eg ? "quest-tile-endgame" : "quest-tile-lesson");
  routineLine(courseDeps(), course, line, questLineHooks(n, t, {
    done: (r) => {
      if (!k.eg) quest.addLearned(course.id, line.id, n);   // challengers and rifts ask for openings only
      quest.passTile(n, t);
      return r.slips ? `${line.name}: yours now. Tile ${t + 1} is open.` : `Learned. Tile ${t + 1} is open.`;
    },
  }));
}
// A review: a line from a lesson a few stones back, from memory. Clean passes; else again.
async function questReviewTile(n, t, k) {
  questReset();
  view.innerHTML = `<div class="card"><p class="eyebrow">Story · Tile ${t} of ${quest.tilesOf(n)}</p><p class="muted">Getting the line…</p></div>`;
  const got = await tileLine(n, k).catch(() => null);
  if (document.getElementById("app").dataset.view !== "quest") return;
  if (!got || !got.line) return questLoadFailed(n, () => questReviewTile(n, t, k));
  const { course, line } = got;
  track("quest-tile-review");
  routineLine(courseDeps(), course, line, questLineHooks(n, t, {
    memory: true,
    done: (r) => {
      if (!k.eg) quest.addLearned(course.id, line.id, n);
      if (!r.slips) { quest.passTile(n, t); return `From memory, clean. Tile ${t + 1} is open.`; }
      return "Not clean yet. Play it again.";
    },
  }));
}
function questLineHooks(n, t, extra) {
  return { stage: 0, stages: [""], label: "", hint: () => "", ring: "", patient: 1e9, ringAfter: 2e9, slowAfter: 1e9, quiet: () => true,
    top: `<div class="progress"><div class="track"><i style="width:${(100 * t) / quest.tilesOf(n)}%"></i></div><span class="label">Story · Tile ${t} of ${quest.tilesOf(n)}</span></div>`,
    // A Hint lights up the piece to move (Sebastian, 2026-12-17); rifts stay one try without help.
    hintButton: true, next: () => { setNav("quest"); showQuest(n); }, ...extra };
}
function questLoadFailed(n, retry) {
  view.innerHTML = `<div class="card"><p class="muted">This could not be loaded just now. Check your connection and try again.</p>
    <button class="btn" id="q-retry">Try again</button><button class="btn secondary" id="q-back">Back</button></div>`;
  document.getElementById("q-retry").onclick = retry;
  document.getElementById("q-back").onclick = () => showQuest(n);
}

// A time rift: a line you learned, from memory, one try. A slip closes the map until tomorrow.
async function questRift(n, t, intro = true) {
  questReset();
  await quest.eraLines(n).catch(() => null);   // a rift with nothing learned asks for the map's latest lesson
  const entry = quest.riftLine(n, t);
  const got = entry ? await quest.lineOf(entry).catch(() => null) : null;
  if (document.getElementById("app").dataset.view !== "quest") return;
  if (!got) return questLoadFailed(n, () => questRift(n, t, intro));
  const { course, line } = got;
  if (intro) {
    view.innerHTML = `<div class="card quest-card q-rift">
        <p class="eyebrow">Story · Tile ${t} of ${quest.tilesOf(n)} · Time rift</p>
        <h2>${esc(line.name)}</h2>
        <p class="muted">${esc(course.title)} · you play ${line.me === "w" ? "White" : "Black"}</p>
        <p><b>One try.</b> A slip closes this map until tomorrow.</p>
        <button class="btn" id="q-go">Enter the rift</button>
        <button class="btn secondary" id="q-back">Back to the map</button></div>`;
    document.getElementById("q-go").onclick = () => questRift(n, t, false);
    document.getElementById("q-back").onclick = () => showQuest(n);
    return;
  }
  track("quest-tile-rift");
  routineLine(courseDeps(), course, line, questLineHooks(n, t, {
    memory: true, strict: true,
    done: (r) => {
      if (!r.slips) { quest.passTile(n, t); return "Through the rift."; }
      quest.lockMap(n);
      track("quest-rift-closed");
      return "The rift closed. Tomorrow it asks for this line again.";
    },
  }));
}

// An era's arrival as a short cartoon (Sebastian, 2026-12-15: "a cartoon with some still
// pictures where the champ says some stuff ... only the champ talking and us arriving
// without characters"): his pictures, art/scene-<era>-<n>.webp, each fading in, the
// champion's words in a speech bubble, a tap for the next. Shown once on arrival.
const SCENES = {
  // Steinitz (Sebastian, 2026-12-16): arrival, Steinitz at the board with a short
  // introduction, then a flashback of what he was known for, each with a board that
  // plays itself, then the last picture: time to learn from the best.
  1: [
    { pic: 1, caption: "1886" },
    { pic: 2, at: 40, say: "Hm? Someone has come to watch me think.",
      tell: "This is Wilhelm Steinitz, born in Prague in 1836. In 1886 he beat Zukertort and became the first official world champion. He kept the title for eight years." },
    { flash: "opening" },
    { flash: "attack" },
    { flash: "endgame" },
    { pic: "learn", at: 30, caption: "Time to learn from the best", say: "Learn my opening well, traveler: the Ruy Lopez. When you know it, come and sit at my board.",
      board: { san: "e4 e5 Nf3 Nc6 Bb5", spot: [0.035, 0.28] } },
  ],
};
const hasScene = (n) => Boolean(SCENES[n]);
// Flashback pages: what a champion was known for, told by the narrator, a board that
// plays the moves once like the one on the front page. A picture of his own
// (art/scene-<era>-<key>.webp, listed in FLASH_ART) leaves its right side free: the
// board stands there (spot = [right, width] as parts of the picture's width), and
// under the picture on a phone, where it would be too small to read.
const FLASH_ART = new Set(["1-opening", "1-attack", "1-endgame"]);
const FLASHES = {
  opening: {
    head: "He played this opening",
    name: "The Ruy Lopez, Steinitz's defence 3...d6",
    san: "e4 e5 Nf3 Nc6 Bb5 d6 d4 Bd7 Nc3 Nf6 O-O Be7 Re1 exd4 Nxd4 O-O",
    spot: [0.025, 0.29],
    why: {
      4: "3.Bb5 attacks the knight that guards e5. That is the whole idea of the Ruy Lopez.",
      5: "3...d6 is Steinitz's own defence: e5 gets a second guard, and Black accepts a little less space.",
      6: "4.d4 hits e5 at once. The c6 knight is pinned, so it struggles to hold the centre.",
      7: "4...Bd7 breaks the pin. Steinitz was happy to defend a cramped position, as long as it had no weak spots.",
      13: "7...exd4: Black gives up the centre to free the pieces.",
      15: "White has more space, Black has no weaknesses. Steinitz believed that was enough to hold, and showed it many times.",
    },
    tell: "He played the Ruy Lopez all his life, from both sides. With Black he chose his own defence, 3...d6: a little less space, but a centre that never cracks.",
  },
  endgame: {
    head: "He was known for his endgames",
    name: "His rule: the king is a strong piece",
    fen: "8/4k3/8/4K3/8/8/4P3/8 w - - 0 1",
    san: "e4 Ke8 Ke6 Kf8 Kf6 Ke8 e5 Kd7 e6 Kd8 Kf7 Kc7 e7 Kd6 e8=Q",
    spot: [0.03, 0.27],
    why: {
      0: "1.e4! The kings face each other. A pawn move passes the turn, so Black's king has to step aside.",
      2: "2.Ke6: the king goes first, in front of its pawn.",
      4: "3.Kf6: the king takes the squares the pawn needs. Black's king can only watch.",
      6: "4.e5: only now does the pawn follow. The king has cleared the way.",
      10: "6.Kf7 guards e8, the square where the pawn will become a queen.",
      14: "A new queen. The king did the work: Steinitz's rule, the king is a strong piece.",
    },
    tell: "In the endgame his king was a fighter, not a piece to hide. It walks in front of its pawn, pushes the other king aside and opens the way to a new queen.",
  },
  attack: {
    head: "He won with small advantages",
    name: "Steinitz – von Bardeleben, Hastings 1895",
    before: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 d5 exd5 Nxd5 O-O Be6 Bg5 Be7 Bxd5 Bxd5 Nxd5 Qxd5 Bxe7 Nxe7 Re1 f6 Qe2 Qd7 Rac1 c6",
    san: "d5 cxd5 Nd4 Kf7 Ne6 Rhc8 Qg4 g6 Ng5+ Ke8 Rxe7+ Kf8 Rf7+ Kg8 Rg7+ Kh8 Rxh7+",
    spot: [0.03, 0.3],
    why: {
      0: "17.d5! gives up a pawn to free d4 for the knight, on its way to e6.",
      4: "19.Ne6: the knight sits deep in Black's camp and keeps the king in a cage.",
      6: "20.Qg4 threatens mate on g7. Black has to cover it.",
      8: "21.Ng5+ drives the king back. Now the knight on e7 is the target.",
      10: "22.Rxe7+!! Both captures lose: the queen to Rxc8+, the king to a mating attack.",
      12: "The rook keeps checking. Taking it loses, because your queen on g4 is waiting to take Black's queen on d7.",
      16: "25.Rxh7+. Here von Bardeleben left the hall without a word. Steinitz showed the audience a mate in ten.",
    },
    tell: "A weak pawn, a better square, a king that cannot castle: he gathered them one by one, and then he struck. His rook on e7 checks and checks, and no one may take it. Von Bardeleben left the hall without a word.",
  },
};
// A board that plays a line once, the pieces sliding as on the front page.
function flashBoard(el, { fen, before, san, why = {} }, movesEl = null, whyEl = null) {
  const board = fen ? new Chess(fen) : new Chess();
  for (const m of (before || "").split(" ").filter(Boolean)) board.move(m);
  const startFen = board.fen();
  const moves = san.split(" ").map((m) => board.move(m));
  const place = (piece, sq) => {
    piece.style.left = `${"abcdefgh".indexOf(sq[0]) * 12.5}%`;
    piece.style.top = `${(8 - Number(sq[1])) * 12.5}%`;
  };
  const squares = Array.from({ length: 64 }, (_, i) => `<i class="${(Math.floor(i / 8) + i) % 2 ? "dark" : "light"}"></i>`).join("");
  const [, side, , , , full] = startFen.split(" ");
  let no = Number(full), html = "", black = side === "b";
  moves.forEach((m, i) => {
    if (!black) html += `<span class="pair"><span class="no">${no}.</span> `;
    else if (i === 0) html += `<span class="pair"><span class="no">${no}…</span> `;
    html += `<span class="mv">${esc(m.san)}</span> `;
    if (black) { html += "</span> "; no += 1; }
    black = !black;
  });
  if (black) html += "</span>";
  el.innerHTML = `<div class="demo-board">${squares}<b class="demo-from"></b><b class="demo-to"></b></div>`
    + (movesEl ? "" : `<p class="demo-moves" aria-hidden="true">${html}</p>`);
  if (movesEl) movesEl.innerHTML = html;
  const boardEl = el.querySelector(".demo-board"), marks = (movesEl || el).querySelectorAll(".mv");
  const hiFrom = el.querySelector(".demo-from"), hiTo = el.querySelector(".demo-to");
  let pieces = {}, step = 0, timer = null;
  const reset = () => {
    clearTimeout(timer);
    for (const p of Object.values(pieces)) p.remove();
    pieces = {};
    startFen.split(" ")[0].split("/").forEach((row, r) => {
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) { file += Number(ch); continue; }
        const sq = "abcdefgh"[file] + (8 - r), piece = document.createElement("div");
        piece.className = "demo-piece"; piece.innerHTML = PIECES[ch]; place(piece, sq);
        boardEl.appendChild(piece); pieces[sq] = piece; file += 1;
      }
    });
    hiFrom.style.opacity = hiTo.style.opacity = 0;
    marks.forEach((m) => m.classList.remove("on", "done"));
    if (whyEl) whyEl.hidden = true;
    step = 0;
    timer = setTimeout(next, 900);
  };
  const next = () => {
    if (!el.isConnected || step >= moves.length) return;   // played once: the position stays
    const m = moves[step];
    const gone = m.flags.includes("e") ? m.to[0] + m.from[1] : m.to;
    if (pieces[gone] && gone !== m.from) { const t = pieces[gone]; t.classList.add("taken"); setTimeout(() => t.remove(), 400); }
    pieces[m.to] = pieces[m.from]; delete pieces[m.from]; place(pieces[m.to], m.to);
    if (m.promotion) pieces[m.to].innerHTML = PIECES[m.color === "w" ? m.promotion.toUpperCase() : m.promotion];
    const rook = { k: { w: ["h1", "f1"], b: ["h8", "f8"] }, q: { w: ["a1", "d1"], b: ["a8", "d8"] } };
    const side = m.flags.includes("k") ? "k" : m.flags.includes("q") ? "q" : "";
    if (side) { const [from, to] = rook[side][m.color]; pieces[to] = pieces[from]; delete pieces[from]; place(pieces[to], to); }
    place(hiFrom, m.from); place(hiTo, m.to);
    hiFrom.style.opacity = hiTo.style.opacity = 1;
    marks.forEach((x, i) => { x.classList.toggle("on", i === step); x.classList.toggle("done", i < step); });
    // The coach says why on the moves that matter, and the board waits while you read.
    const said = why[step];
    if (whyEl && said) { whyEl.querySelector(".walk-say").textContent = said; whyEl.hidden = false; }
    step += 1;
    timer = setTimeout(next, said ? Math.max(2800, 1200 + 45 * said.length) : 1300);
  };
  boardEl.onclick = reset;   // a tap plays it again
  reset();
}
function questScene(n, then = () => showQuest(n), lastLabel = "To the map") {
  questReset();
  const steps = SCENES[n], champ = quest.champion(n);
  const q = quest.loadQuest();
  q.scenes = { ...(q.scenes || {}), [n]: 1 };
  quest.saveQuest(q);
  track("quest-scene");
  const show = (i) => {
    const st = steps[i], last = i === steps.length - 1;
    const fl = st.flash ? FLASHES[st.flash] : null, line = fl || st.board;
    const pic = fl ? (FLASH_ART.has(`${n}-${st.flash}`) ? st.flash : "") : String(st.pic || i + 1);
    const img = pic ? `<img src="art/scene-${n}-${pic}.webp?v=${ART_V}" alt="">` : "";
    const [right, width] = (line && line.spot) || [0.03, 0.3];
    // A picture with a board: the board stands on the picture's free side (under it on a phone).
    // The coach's why sits over the picture on a phone, so the board below it never moves, and on a
    // computer in the column of the words, which keeps a place for it.
    const why = `<div class="course-coach routine-say q-flash-coach" id="flash-why" hidden><div class="course-who"><span class="q-face course-face">${faceImg()}</span></div>
          <p class="walk-say"></p></div>`;
    const stage = (inner) => (img && line ? `<div class="q-flash-wrap"><div class="q-flash-stage" style="--r:${right};--w:${width}">${inner}
        <div class="demo q-flash-board on-pic" id="flash-board"></div></div>${fl ? why : ""}</div><p class="demo-moves" id="flash-moves" aria-hidden="true"></p>`
      : inner + (line ? `<div class="demo q-flash-board" id="flash-board"></div>` : "") + (fl ? why : ""));
    view.innerHTML = fl ? `<div class="tmap-page q-cut q-flash">
        <p class="q-flash-tag">Flashback · ${esc(fl.head)}</p>
        <p class="q-flash-name">${esc(fl.name)}</p>
        ${img ? stage(`<div class="q-cut-frame">${img}</div>`) : stage("")}
        <p class="q-cut-tell">${esc(fl.tell)}</p>
        <div class="pair">
          <button class="btn quiet" id="cut-skip">Skip</button>
          <button class="btn" id="cut-go"${last && lastLabel !== "Next" ? "" : ` data-key="1"`}>${last ? lastLabel : "Next"}</button>
        </div>
      </div>` : `<div class="tmap-page q-cut">
        ${stage(`<button class="q-cut-frame" id="cut-next" aria-label="${st.caption ? `${esc(st.caption)}: ` : ""}${last ? "Continue" : "Next"}">
          ${img}
          ${st.caption ? `<span class="q-cut-caption">${esc(st.caption)}</span>` : ""}
        </button>`)}
        ${st.caption ? `<h2 class="q-cut-title">${esc(st.caption)}</h2>` : ""}
        ${st.say ? `<p class="q-cut-say" style="--tail:${st.at || 50}%"><b>${esc(champ.name)}</b>${esc(st.say)}</p>` : ""}
        ${st.tell ? `<p class="q-cut-tell">${esc(st.tell)}</p>` : ""}
        <div class="pair">
          <button class="btn quiet" id="cut-skip">Skip</button>
          <button class="btn" id="cut-go"${last && lastLabel !== "Next" ? "" : ` data-key="1"`}>${last ? lastLabel : "Next"}</button>
        </div>
      </div>`;
    const next = () => { window.scrollTo(0, 0); last ? then() : show(i + 1); };
    if (line) flashBoard(document.getElementById("flash-board"), line, document.getElementById("flash-moves"), document.getElementById("flash-why"));
    // A flashback on a phone opens at its title, so the picture and the whole board fit on the screen.
    const tag = fl && window.innerWidth < 560 ? view.querySelector(".q-flash-tag") : null;
    if (tag) window.scrollTo(0, Math.max(0, tag.getBoundingClientRect().top + window.scrollY - 8));
    const frame = document.getElementById("cut-next");
    if (frame) frame.onclick = next;
    document.getElementById("cut-go").onclick = next;
    document.getElementById("cut-skip").onclick = () => { window.scrollTo(0, 0); then(); };
  };
  show(0);
}

// Chapter one: Steinitz's arrival scene (it took the place of Sebastian's film),
// then the coach tells you how the journey works.
const INTRO_STEPS = [
  ["Welcome, time traveler", "Your time machine brought you to 1886, the year of the first official World Championship. Every era of chess history is a map, and you walk it stone by stone."],
  ["Learn the Ruy Lopez", "Steinitz came to teach you his opening, the Ruy Lopez, and his way of playing: gather small advantages, one by one. A stone with a book teaches you a line. A few stones later it comes back: play it from memory, cleanly. The stones in between teach you endgames, so you can finish what the opening starts."],
  ["Time rifts", "A rift gives you one try to play a line you learned from memory. One slip and the map closes until tomorrow."],
  ["Challengers", "Players of the era block the path. Beat them on the clock, and play the Ruy Lopez line they ask for. Lose, and the map closes until tomorrow. With an account you may ask me three questions in every game."],
  ["The champion", "At the end of the map Steinitz waits at the board. Beat him with the Ruy Lopez and the time machine takes you to the next era."],
];
function questIntro() {
  questScene(1, () => {
    view.innerHTML = `<div class="tmap-page q-chapter">
        <div class="q-cut-frame"><img src="art/scene-1-4.webp?v=${ART_V}" alt="">
          <span class="q-cut-caption">The year is 1886.</span></div>
        <div id="q-intro-coach"></div>
      </div>`;
    introStep(0);
  }, "Next");
}
function introStep(i) {
  const box = document.getElementById("q-intro-coach");
  if (!box) return;
  const [title, text] = INTRO_STEPS[i], last = i === INTRO_STEPS.length - 1;
  box.innerHTML = `<div class="card walk walk-coach"><div class="walk-top">
      <span class="q-face walk-face">${faceImg()}</span>
      <div class="walk-head"><h2>${esc(title)}</h2></div></div>
      <div class="body"><p class="walk-say">${esc(text)}</p>
      <div class="walk-dots">${INTRO_STEPS.map((s, k) => `<button class="walk-dot${k === i ? " on" : ""}" data-step="${k}" aria-label="Step ${k + 1}"></button>`).join("")}</div>
      <div class="pair">
        <button class="btn quiet" id="intro-back" data-key="-1" ${i === 0 ? "disabled" : ""}>Back</button>
        <button class="btn" id="intro-next"${last ? "" : ` data-key="1"`}>${last ? "Start the journey" : "Next"}</button>
      </div></div></div>`;
  document.getElementById("intro-back").onclick = () => introStep(i - 1);
  document.getElementById("intro-next").onclick = () => {
    if (!last) return introStep(i + 1);
    const q = quest.loadQuest();
    if (!q.intro) { q.intro = 1; quest.saveQuest(q); track("quest-intro"); }
    window.scrollTo(0, 0);
    showQuest();
  };
  for (const d of box.querySelectorAll("[data-step]")) d.onclick = () => introStep(Number(d.dataset.step));
  if (i === 0) box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}


// A challenger or the champion: a game with a clock. A challenger asks for an
// opening you learned (the same on every retry), the last one also for a quick win.
async function questFight(level, kind, t) {
  questReset();
  let rival;
  // The opening asked for: a line you learned, the same on every retry.
  const wanted = async (tile) => {
    await quest.eraLines(level).catch(() => null);
    const entry = quest.challengeLine(level, tile);
    const got = entry ? await quest.lineOf(entry).catch(() => null) : null;
    return got ? { course: got.course.id, name: quest.openingName(got.course.id), line: got.line.name,
      moves: got.line.moves.map((m) => m.uci), plies: Math.min(quest.REQ_PLIES, got.line.moves.length), me: got.line.me } : null;
  };
  if (kind === "challenger") {
    const ch = quest.challenger(level, t);
    rival = { level, kind, id: t, who: ch.who, clock: quest.CLOCKS[ch.clock], req: await wanted(t), moveLimit: ch.moves };
  } else {
    const id = quest.tilesOf(level);
    rival = { level, kind: "boss", id, who: quest.cast(level).boss, clock: quest.CLOCKS.classical,
      req: quest.championWantsOpening(level) ? await wanted(id) : null };
  }
  const me = rival.req ? rival.req.me : Math.random() < 0.5 ? "w" : "b";
  track(`quest-${kind}`);
  window.scrollTo(0, 0);
  questFaceOff(rival, () => { window.scrollTo(0, 0); showCoachGame(me, rival); });
}

// ---- face-offs
// Before a game the opponent has a word with you (Sebastian, 2026-12-15: "When you face an
// opponent I also want there to be a bit of dialogue"). The first meeting on a tile has two
// lines, a rematch one.
const pickOf = (list, key) => list[[...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % list.length];
const FACE_OPEN = [
  "A stranger on the road to {champ}? Nobody passes this stone without a game.",
  "You are not from {year}, are you? Your clothes give you away.",
  "So you are the traveler they talk about. Sit down.",
  "{champ} only plays those who get past me. Few do.",
  "I have waited all day for a real opponent. You will do.",
  "Another visitor from the future. The last one lost on time.",
];
const FACE_AGAIN = ["Back again? Same terms as before.", "You again. I hoped you would come back.", "Ready for another try? So am I."];
// The champions, each in their own voice: before the game, and how they set the board.
const CHAMP_TALK = {
  1: ["So you know the Ruy Lopez now? Show me. I give nothing away for free.", "Small advantages, traveler. Gather them, or I will."],
  2: ["Chess is a fight, not a puzzle. I play the person across the board, and I am watching you.", "Show me how you handle trouble."],
  3: ["I rarely lose, and never in a hurry.", "Simple moves win games. Let us see yours."],
  4: ["I took the title from Capablanca by working harder than him. Are you ready to work?", "Then let us make it complicated."],
  5: ["A teacher of mathematics and champion of the world. Logic first, my friend.", "Your move. Think it through."],
  6: ["I prepare for every opponent. I have studied you too.", "Discipline wins. Begin."],
  7: ["Harmony, traveler. The pieces want to work together. Do yours?", "Play well and the endgame will take care of itself."],
  8: ["Shall we go into the forest? The paths in there are dark and full of sacrifices.", "Do not count my sacrifices. Just try to survive them."],
  9: ["I see danger before it is born. Try to surprise me.", "Patience. Let us begin."],
  10: ["I can play any kind of position. Choose your battle.", "Good. The board is yours."],
  11: ["I don't believe in psychology. I believe in good moves.", "Let's play."],
};
const fill = (text, map) => text.replace(/\{(\w+)\}/g, (_, k) => map[k] || "");
function faceLines(rival) {
  const { level, kind, who, req, clock, moveLimit } = rival, champ = quest.champion(level);
  const vars = { champ: champ.name, year: String(champ.year), opening: req ? req.name : "" };
  const q = quest.loadQuest(), key = `${level}.${rival.id}`, met = q.met && q.met[key];
  if (kind === "boss") return met ? [CHAMP_TALK[level][1]] : CHAMP_TALK[level];
  if (met) return [pickOf(FACE_AGAIN, who.id + key)];
  const terms = clock && clock.base <= 180 ? `${Math.round(clock.base / 60)} minutes each. Think fast.`
    : moveLimit ? `Beat me in under ${moveLimit} moves? Bold. Let us see.`
    : req ? fill(pickOf(["{opening}? I know every trap in it. Your move.", "Play {opening}. Show me what you learned."], who.id), vars).replace(/^the/, "The")
    : "Let the clock decide.";
  return [fill(pickOf(FACE_OPEN, who.id + key), vars), terms];
}
// A pop-up over the map (Sebastian, 2026-12-15: "a pop up where the map is still in the back of
// the screen. There is just the Leningrad architects saying somethings while his character is also
// in the screen"): the opponent's card and their words, then the game.
// Opponents with a pose of their own (Sebastian, 2026-12-15: "I do want new pictures because the
// profiles don't look dynamic enough"): art/pose-<id>.webp, the character cut out on a transparent
// background. Add the id here when the picture is in; the others show their card.
const POSES = new Set([]);
function questFaceOff(rival, play) {
  const { level, who } = rival, lines = faceLines(rival);
  const q = quest.loadQuest();
  q.met = { ...(q.met || {}), [`${level}.${rival.id}`]: 1 };
  quest.saveQuest(q);
  if (!view.querySelector(".tmap")) showQuest(level);
  const old = view.querySelector(".q-pop");
  if (old) old.remove();
  const pop = document.createElement("div");
  pop.className = "q-pop";
  pop.innerHTML = `<div class="q-pop-panel" role="dialog" aria-modal="true" aria-label="${esc(who.name)}">
      <img class="q-pop-who${POSES.has(who.id) ? " pose" : rival.kind === "boss" ? " champ" : ""}" src="art/${POSES.has(who.id) ? "pose-" : ""}${esc(who.id)}.webp?v=${ART_V}" alt="">
      <div class="q-pop-talk">
        <p class="q-cut-say q-pop-say" id="pop-say"></p>
        <div class="pair"><button class="btn quiet" id="pop-back">Not now</button><button class="btn" id="pop-go"></button></div>
      </div>
    </div>`;
  view.appendChild(pop);
  // A pose that is not there yet falls back to the card.
  const img = pop.querySelector(".q-pop-who");
  img.onerror = () => { img.onerror = null; img.className = "q-pop-who"; img.src = `art/${who.id}.webp?v=${ART_V}`; };
  const close = () => pop.remove();
  let i = 0;
  const show = () => {
    const say = document.getElementById("pop-say"), last = i === lines.length - 1;
    say.innerHTML = `<b>${esc(who.name)}</b>${esc(lines[i])}`;
    say.style.animation = "none"; say.getBoundingClientRect(); say.style.animation = "";
    document.getElementById("pop-go").textContent = last ? "Play" : "Next";
  };
  document.getElementById("pop-go").onclick = () => { if (i < lines.length - 1) { i++; show(); } else { close(); play(); } };
  document.getElementById("pop-back").onclick = close;
  pop.onclick = (e) => { if (e.target === pop) close(); };
  document.addEventListener("keydown", function key(e) {
    if (e.key === "Escape") close();
    if (!pop.isConnected) document.removeEventListener("keydown", key);
  });
  track("quest-face-off");
  show();
  document.getElementById("pop-go").focus({ preventScroll: true });
}
// What the opponent says when the game is over.
function faceAfter(level, kind, score, name) {
  const say = kind === "boss"
    ? (score === 1 ? "You have earned your place in history. The time machine is waiting." : score === 0.5 ? "Not bad. But a champion needs a win." : "Not yet, traveler. Study, and come back.")
    : (score === 1 ? "Well played. The road is yours." : score === 0.5 ? "Half a point each. Again?" : "Come back tomorrow, traveler.");
  return `<p class="q-cut-say q-after" style="--tail:14%"><b>${esc(name)}</b>${esc(say)}</p>`;
}

// What the coaching engine is told about you for a Quest game. Against a
// character it knows the puzzles you just solved: it tends to allow that tactic
// and the alert fires when it is on. A boss knows nothing kind: it aims the
// level's tactics at you.
function questProfile(rival) {
  const rating = questRating() || quest.levelRating(rival.level);
  const base = { name: state.stats.player || "you", rating, games: [], remembered: [] };
  if (rival.kind !== "character") {
    return { ...base, weaknesses: Object.fromEntries(quest.TACTICS.map((t) => [t.motif, 1])), puzzles: [] };
  }
  const t = quest.tactic(rival.id);
  const solved = state.questPuzzles && state.questPuzzles.key === `${rival.level}.${rival.id}` ? state.questPuzzles.list : [];
  const puzzles = solved.map((p) => ({ id: p.id, fen: p.fen, moves: p.solution.slice(0, 3), themes: p.themes && p.themes.length ? p.themes : [t.theme] }));
  if (quest.isBasics(rival.level)) puzzles.push({ id: `quest-${t.id}`, fen: t.frames[0].fen, moves: [t.frames[1].last.join("")], themes: [t.theme] });
  return { ...base, weaknesses: {}, puzzles };
}

function questGameIntro(rival) {
  const { kind, level, who } = rival;
  const req = rival.req;
  return `<div class="card prompt q-intro ${kind}" id="prompt">
      <img src="art/${esc(who.id)}.webp?v=${ART_V}" alt="">
      <div><p class="eyebrow">Tile ${rival.id} · ${kind === "boss" ? `World champion · ${who.champion ? who.champion.year : ""}` : `Challenger · ${quest.champion(level).year}`}</p>
        <h2>${esc(who.name)}</h2>
        <p>About ${who.elo} · ${esc(rival.clock.name)}</p>
        ${kind === "challenger" || req ? `<ul class="q-conds" id="q-conds">
          <li data-cond="win">Win</li>
          ${req ? `<li data-cond="open">Play ${esc(req.name)}<small>${esc(req.line)}</small></li>` : ""}
          ${rival.moveLimit ? `<li data-cond="moves">In under ${rival.moveLimit} moves</li>` : ""}
        </ul>` : ""}</div>
    </div>`;
}
// A condition met (✓) or lost (✗) as the game goes.
function questCond(name, ok) {
  const li = document.querySelector(`#q-conds [data-cond="${name}"]`);
  if (li) { li.classList.toggle("met", ok === true); li.classList.toggle("lost", ok === false); }
}
const myMoveCount = (g) => g.moves.filter((_, i) => (i % 2 === 0) === (g.me === "w")).length;

// ---- the clock
// Both sides' time in ms; the side to move runs. Paused while the page is hidden.
function clockStart(g) {
  const c = g.clock;
  if (!c || c.timer) return;
  c.side = g.chess.turn();
  c.since = Date.now();
  c.timer = setInterval(() => clockTick(g), 200);
  clockDraw(g);
}
const clockLeft = (g, side) => g.clock.left[side] - (g.clock.side === side && g.clock.since && !g.clock.paused ? Date.now() - g.clock.since : 0);
function clockPress(g, side) {
  const c = g.clock;
  if (!c || !c.timer || g.over) return;
  if (c.side === side) c.left[side] = clockLeft(g, side) + c.inc;
  c.side = side === "w" ? "b" : "w";
  c.since = Date.now();
  clockDraw(g);
}
function clockStop(g) {
  const c = g.clock;
  if (!c) return;
  if (c.timer && c.side) c.left[c.side] = Math.max(0, clockLeft(g, c.side));
  clearInterval(c.timer);
  c.timer = null;
  c.since = 0;
  clockDraw(g);
}
function clockText(ms) {
  const s = Math.max(0, ms) / 1000;
  if (s < 20) return `0:${s.toFixed(1).padStart(4, "0")}`;
  const whole = Math.ceil(s);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
function clockDraw(g) {
  const c = g.clock;
  for (const [id, side] of [["clock-me", g.me], ["clock-them", g.me === "w" ? "b" : "w"]]) {
    const el = document.getElementById(id);
    if (!el) continue;
    const left = clockLeft(g, side);
    el.querySelector("b").textContent = clockText(left);
    el.classList.toggle("running", Boolean(c.timer) && c.side === side);
    el.classList.toggle("low", left < 20000);
  }
}
function clockTick(g) {
  const c = g.clock;
  if (!coachGameLive(g) || g.over) { clearInterval(c.timer); c.timer = null; return; }
  if (document.hidden) {
    if (!c.paused) c.paused = Date.now();
    return;
  }
  if (c.paused) { c.since += Date.now() - c.paused; c.paused = 0; }
  clockDraw(g);
  if (clockLeft(g, c.side) > 0) return;
  c.left[c.side] = 0;
  const mine = c.side === g.me;
  coachGameEnd(g, mine ? 0 : 1, mine ? `Out of time. ${g.who} wins.` : `${g.who} ran out of time. You win!`);
}
// The opponent takes some time over a move, as a person at the board would.
async function clockThink(g, started) {
  const c = g.clock;
  const fast = c.base <= 180, book = g.moves.length < 16;
  const lo = fast ? 500 : 1200, hi = fast ? 2600 : c.base >= 900 ? 9000 : 6000;
  let want = book ? lo + Math.random() * lo : lo + Math.random() * (hi - lo);
  want = Math.min(want, clockLeft(g, g.chess.turn()) / 25);
  const rest = want - (Date.now() - started);
  if (rest > 0) await wait(rest);
}

// A champion's opening book and style numbers (champions/<slug>.json, built from
// their games by tools/champions/build_champions.mjs); null when it cannot load.
const championBots = new Map();
async function championBot(champ) {
  if (!championBots.has(champ.slug)) {
    championBots.set(champ.slug, fetch(`champions/${champ.slug}.json?v=${ART_V}`)
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((bot) => { if (!bot) championBots.delete(champ.slug); return bot; }));
  }
  return championBots.get(champ.slug);
}

// The opponent's move. A world champion boss plays from their own games (above).
// Otherwise, up to 2200 the coaching engine plays (and steers toward
// the lesson's tactic); above that Stockfish does, at full strength at the top.
async function questMove(g) {
  // A challenger's opening condition: they play their side of your line.
  const req = g.req;
  if (req && !req.failed && g.moves.length < req.plies) {
    const fen = g.chess.fen(), uci = req.moves[g.moves.length];
    if (core.legalMoves(fen).includes(uci)) return { mv: uci, san: core.sanOf(fen, uci) };
  }
  // A world champion plays their own openings and leans toward their style, at the level's strength.
  const champ = g.quest.kind === "boss" && g.quest.who.champion ? await championBot(g.quest.who.champion) : null;
  if (champ) {
    if (!state.questEngine) state.questEngine = new BotEngine();
    const fen = g.chess.fen(), ply = g.moves.length;
    let uci = null;
    if (g.elo >= 2900 && ply >= 24) {
      const list = await state.questEngine.candidates(fen, 400000, 1);
      uci = list[0] ? list[0].uci : null;
    } else {
      const style = { captures: 0.19 + ((g.quest.who.champion.sharp ?? 50) - 50) * 0.002, checks: 0.055 };
      const pick = await chooseMove({ rating: g.elo, book: champ.book, style }, fen, state.questEngine, Math.random, { ply });
      uci = pick ? pick.uci : null;
    }
    if (uci) return { mv: uci, san: core.sanOf(fen, uci) };
  }
  if (g.elo <= COACH_TOP) {
    return ask({ cmd: "coach_move", moves: g.moves, elo: g.elo, profile: g.profile, steer_rate: g.noHelp ? 0.5 : 0.7 });
  }
  if (!state.questEngine) state.questEngine = new BotEngine();
  const fen = g.chess.fen(), ply = g.moves.length;
  let uci = null;
  if (g.elo >= 2900 && ply >= 12) {
    const list = await state.questEngine.candidates(fen, 400000, 1);
    uci = list[0] ? list[0].uci : null;
  } else {
    const sharp = g.quest.who.sharp ?? 50;
    const pick = await chooseMove({ rating: g.elo, book: {}, style: { captures: 0.19 + (sharp - 50) * 0.002, checks: 0.055 } }, fen, state.questEngine, Math.random, { ply });
    uci = pick ? pick.uci : null;
  }
  if (!uci) throw new Error("no move found");
  return { mv: uci, san: core.sanOf(fen, uci) };
}

async function questGameEnd(g, score, how, keep) {
  const { level, kind, id, who } = g.quest;
  Board.show({ fen: g.chess.fen(), legal: [], interactive: false, last: g.last });
  const wrap = document.getElementById("coach-wrap");
  if (wrap) { wrap.classList.remove("moment", "attack"); clearAids(wrap); }
  for (const id of ["aid-bar", "aid-switch"]) { const bar = document.getElementById(id); if (bar) bar.innerHTML = ""; }
  setNote(how);
  track(`quest-${kind}-${score === 1 ? "win" : score === 0.5 ? "draw" : "loss"}`);

  let html = "", passed = false;
  if (kind === "challenger") {
    const req = g.req, limit = g.quest.moveLimit, count = myMoveCount(g);
    const openOk = !req || !req.failed, quick = !limit || count < limit;
    passed = score === 1 && openOk && quick;
    if (score === 1) questCond("win", true);
    if (limit) questCond("moves", score === 1 ? quick : undefined);
    if (passed) quest.passTile(level, id);
    html = passed ? `<div class="verdict success"><strong>${esc(how)}</strong> Tile ${id} done.</div>`
      : score !== 1 ? `<div class="verdict warning"><strong>${esc(how)}</strong> Only a win counts.${req ? ` Next time it is ${esc(req.name)} again.` : ""}</div>`
      : !openOk ? `<div class="verdict warning"><strong>A win, but not with ${esc(req.name)}.</strong> Same challenge next time.</div>`
      : `<div class="verdict warning"><strong>A win in ${count} moves.</strong> Under ${limit} is the condition.</div>`;
  } else {
    const req = g.req, openOk = !req || !req.failed;
    if (score === 1) questCond("win", true);
    if (score === 1 && !openOk) {
      html = `<div class="verdict warning"><strong>A win, but not with ${esc(req.name)}.</strong> The champion asks for it again.</div>`;
    }
    const rec = quest.recordBoss(level, "boss", score === 1 && openOk);
    passed = score === 1 && openOk;
    if (passed) quest.passTile(level, quest.tilesOf(level));
    html = passed
      ? `<div class="q-won boss">${questMedal({ kind: "boss", level, id: who.id, name: who.name }, "big")}
          <div><b>${esc(quest.achievementTitle(level))}</b>
          <span>${rec.first ? "Badge and title won." : "Beaten again."} ${level < quest.LEVELS ? "The time machine is ready." : "That was the last champion. The journey is yours."}</span>
          <button class="btn secondary" id="q-equip">Show it on my Profile</button></div></div>`
      : html || `<div class="verdict warning"><strong>${esc(how)}</strong> ${score === 0.5 ? "A draw is not enough here" : `${esc(who.name)} stays in your way`}: only a win counts.</div>`;
  }
  // A lost game closes the map until tomorrow (Sebastian, 2026-12-14: "If you lose
  // against the bot you have to wait a day"). A draw, or a win without the condition, may try again.
  const lost = score === 0;
  if (lost) {
    quest.lockMap(level, "loss");
    track("quest-loss-closed");
    html += `<div class="verdict warning"><strong>The map is closed until tomorrow.</strong></div>`;
  }
  document.getElementById("result").innerHTML = faceAfter(level, kind, score, who.name) + html + `<div id="q-review"></div>`;
  document.getElementById("dock").innerHTML = `<div class="${passed || lost ? "" : "pair"}">
      ${passed || lost ? "" : `<button class="btn quiet" id="q-rematch">Try again</button>`}
      <button class="btn" id="q-on">Back to the map</button></div>`;
  const again = document.getElementById("q-rematch");
  if (again) again.onclick = () => questFight(level, kind, id);
  const equipButton = document.getElementById("q-equip");
  if (equipButton) equipButton.onclick = () => { quest.equip(level); equipButton.remove(); toast(`${quest.achievementTitle(level)} is on your Profile.`); };
  document.getElementById("q-on").onclick = () => { window.scrollTo(0, 0); showQuest(level); };

  // The game review is there for the asking, as after a game with the coach.
  if (g.moves.length < 2) return;
  let review = null;
  try {
    review = await reviewOf(g.plies, g.me, { looks: g.looks, keep });
  } catch (err) { review = null; }
  const slot = document.getElementById("q-review");
  if (!review || state.coachGame !== g || !slot) return;
  slot.innerHTML = `${keyMoments(review, g.me)}<button class="btn secondary" id="q-full-review">Review the game · accuracy ${review.accuracy}%</button>`;
  const open = (at = null) => { window.scrollTo(0, 0);
    showGameReview({ moves: g.moves, me: g.me, title: `You vs ${who.name} · ${who.elo}`, review, looks: g.looks, back: () => showQuest(level), backLabel: "The map", oppElo: who.elo, at }); };
  document.getElementById("q-full-review").onclick = () => open();
  wireMoments(slot, open);
}

/** The medals card for the Profile page ("" while you have none), with the achievements you can equip. */
function medalsCard() {
  const won = quest.medals();
  if (!won.length) return "";
  const gold = won.filter((m) => m.kind === "boss").length;
  const list = quest.achievements(), on = quest.equipped();
  return `<div class="card wide medals-card">
      <p class="eyebrow">Story medals</p>
      <h2>${gold ? `${gold} gold` : ""}${gold && won.length > gold ? ", " : ""}${won.length > gold ? `${won.length - gold} silver` : ""}</h2>
      <div class="medal-shelf">${won.map((m) => `<figure>${questMedal(m)}<figcaption>${esc(m.name)}<small>Level ${m.level}</small></figcaption></figure>`).join("")}</div>
      ${list.length ? `<p class="eyebrow q-section">Achievements</p>
      <ol class="q-rows">${list.map((a) => `<li><div class="q-row${on && on.level === a.level ? " done" : ""}">
        ${questFace(a)}<span class="q-name"><b>${esc(a.title)}</b><small>${esc(a.name)} · ${a.year}</small></span>
        ${on && on.level === a.level ? `<span class="q-pts">✓</span>` : `<button class="btn quiet q-equip" data-equip="${a.level}">Equip</button>`}
      </div></li>`).join("")}</ol>` : ""}
    </div>`;
}
view.addEventListener("click", (event) => {
  const b = event.target.closest("[data-equip]");
  if (!b) return;
  quest.equip(Number(b.dataset.equip));
  showProfile();
});

function closeTrainMenu() {
  for (const [id, menuId] of MENUS) {
    const tab = document.getElementById(id), menu = document.getElementById(menuId);
    if (!tab || !menu) continue;
    menu.hidden = true;
    tab.setAttribute("aria-expanded", "false");
  }
  foldQuiz(false);
}
// The Quiz line of the Train menu: a tap shows its two tests under it, another tap puts them away. It is open
// when you are on one of them.
function foldQuiz(open) {
  const fold = document.getElementById("quiz-fold"), sub = document.getElementById("quiz-sub");
  if (!fold || !sub) return;
  sub.hidden = !open;
  fold.setAttribute("aria-expanded", String(open));
}
{
  const fold = document.getElementById("quiz-fold");
  if (fold) fold.onclick = () => foldQuiz(document.getElementById("quiz-sub").hidden);
}
for (const [id, menuId] of MENUS) {
  const tab = document.getElementById(id), menu = document.getElementById(menuId);
  if (!tab || !menu) continue;
  tab.onclick = (event) => {
    event.stopPropagation();
    const open = menu.hidden;
    document.dispatchEvent(new Event("click"));   // closes the Options menu and both tab menus
    menu.hidden = !open;
    tab.setAttribute("aria-expanded", String(open));
    if (open && menuId === "train-menu") foldQuiz(onQuiz);
    if (open) {                                   // under its own tab, inside the tab row
      const nav = document.getElementById("nav");
      menu.style.left = Math.max(0, Math.min(tab.offsetLeft, nav.clientWidth - menu.offsetWidth)) + "px";
    }
  };
  menu.onclick = (event) => event.stopPropagation();
}
{
  document.addEventListener("click", closeTrainMenu);
  const options = document.getElementById("options-button");
  if (options) options.addEventListener("click", closeTrainMenu);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeTrainMenu(); });
}

function go(show) {
  closeTrainMenu();
  const kept = state.coachGame && state.coachGame.kept;
  state.coachGame = null;   // leaving a coach game or a review stops it
  state.review = null;
  toastEl.hidden = true;    // it belonged to the page before
  show();
  if (kept && !document.getElementById("open-go")) toast("Your game waits under Train, Coach.");
}
// The logo is the only way home: no menu lists it (Sebastian, 2026-12-23).
document.getElementById("home-button").onclick = () => go(showHome);

// The options menu, opened from the header.
let fillOptions = () => {};
{
  const button = document.getElementById("options-button"), menu = document.getElementById("options");
  if (button && menu) {
    const box = document.getElementById("option-autoplay");
    box.onchange = () => { writeJson("chess-coach.autoplay", box.checked); toast(box.checked ? "Moves you know are played for you." : "You play every move yourself."); };
    const hand = document.getElementById("option-hand");
    hand.onchange = () => writeJson(HAND_KEY, hand.value);
    const lead = document.getElementById("option-lead");
    lead.onchange = () => { writeJson("chess-coach.lead", lead.value === "all" ? "all" : Number(lead.value));
      toast(lead.value === "all" ? "The whole line is shown before your turn." : lead.value === "0" ? "You start right at your move." : `The last ${lead.value} move${lead.value === "1" ? "" : "s"} are shown before your turn.`); };
    const motion = document.getElementById("option-drop");
    if (motion) {
      motion.onchange = () => { writeJson(DROP_KEY, motion.value);
        toast(motion.value === "gentle" ? "Drop-ins are gentle: no zoom and no shake." : "Drop-ins fall from the sky and shake on landing."); };
    }
    const tries = document.getElementById("option-tries");
    if (tries) {
      tries.onchange = () => { writeJson(TRIES_KEY, Number(tries.value));
        toast(tries.value === "1" ? "One try at crucial moments: the game goes on." : "3 tries at crucial moments: a wrong move is taken back."); };
    }
    const alerts = document.getElementById("option-alerts");
    if (alerts) {
      alerts.value = alertLevel();
      alerts.onchange = () => { writeJson(ALERTS_KEY, alerts.value);
        toast({ tactics: "Alerts only when a tactic is on: a fork, a pin, a mate.", medium: "Alerts for tactics and when a piece can be won or lost.", high: "Alerts for every chance and threat." }[alerts.value]); };
    }
    const tips = document.getElementById("option-ai-tips");
    if (tips) {
      tips.value = aiCoach.tipLevel();
      tips.onchange = () => { writeJson(aiCoach.TIPS_KEY, tips.value);
        toast({ off: "The AI coach only speaks when you ask.", few: "The AI coach gives a tip now and then.", more: "The AI coach gives tips more often." }[tips.value]); };
    }
    const vibration = document.getElementById("option-vibration");
    if (feels) {
      document.getElementById("option-vibration-row").hidden = false;
      if (feels === "iphone") document.getElementById("option-vibration-when").textContent = "When you tap a piece, then its square.";
      vibration.onchange = () => { setVibration(vibration.checked); buzz("move"); };
    }
    const sound = document.getElementById("option-sound");
    sound.onchange = () => { setSounds(sound.checked); moveSound("move"); };
    const sync = () => { lead.disabled = !box.checked; };
    // The menu shows what is saved; an account can bring other choices from another device.
    fillOptions = () => {
      box.checked = autoPlay();
      hand.value = moveHand();
      vibration.checked = vibrates();
      sound.checked = sounds();
      lead.value = String(readJson("chess-coach.lead", "all"));
      if (!lead.value) lead.value = "all";
      if (motion) motion.value = readJson(DROP_KEY, "full") === "gentle" ? "gentle" : "full";
      if (tries) tries.value = String(crucialTries());
      if (alerts) alerts.value = alertLevel();
      if (tips) tips.value = aiCoach.tipLevel();
      sync();
    };
    fillOptions();
    box.addEventListener("change", sync);
    const close = () => { menu.hidden = true; button.setAttribute("aria-expanded", "false"); };
    // In a game, a lesson or on a board the settings fold out beside it; everywhere else they have a page.
    button.onclick = (event) => {
      const frame = document.getElementById("app");
      if (menu.hidden && Object.hasOwn(PATHS, frame.dataset.view) && !deepNow && frame.dataset.view !== "board") { window.scrollTo(0, 0); return go(() => openSettings()); }
      event.stopPropagation(); menu.hidden = !menu.hidden; button.setAttribute("aria-expanded", String(!menu.hidden));
    };
    menu.onclick = (event) => event.stopPropagation();
    document.addEventListener("click", close);
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  }
}
// e4c5 on the home screen: the entry is there when this browser can do it, and goes once it is done.
if (routes.on) {
  const button = document.getElementById("option-install");
  button.onclick = () => { document.dispatchEvent(new Event("click")); asApp.install(track); };
  asApp.watch(() => {
    button.hidden = !asApp.way();
    const card = document.getElementById("install-card");
    if (card && button.hidden) card.remove();
  });
}
// The AI coach's entry in the Options menu appears once this account may use it.
function showAiOption(on = true) {
  const row = document.getElementById("option-ai-row");
  if (row) row.hidden = !on;
}
// Logging in or out decides again whether it is there.
{
  let who = null;
  account.subscribe((snap) => {
    const now = snap.signedIn ? snap.email : "";
    if (now === who) return;
    who = now;
    showAiOption(false);
    if (now) aiCoach.access().then((a) => { if (a.allowed && who === now) showAiOption(); });
  });
}
document.querySelector('#nav [data-view="puzzles"]').onclick = () => go(showPuzzles);
document.querySelector('#nav [data-view="winning"]').onclick = () => go(openWinning);
document.querySelector('#nav [data-view="videos"]').onclick = () => go(() => openVideos());
document.querySelector('#nav [data-view="squares"]').onclick = () => go(openSquares);
document.querySelector('#nav [data-view="woodpecker"]').onclick = () => go(openWoodpecker);
document.querySelector('#nav [data-view="drill"]').onclick = () => go(openDrill);
document.querySelector('#nav [data-view="road"]').onclick = (e) => go(() => openRoad(Boolean(e)));
document.querySelector('#nav [data-view="openings"]').onclick = () => go(() => openOpenings());
document.querySelector('#nav [data-view="courses"]').onclick = () => go(() => openOpenings());      // hidden: What's new leads here
document.querySelector('#nav [data-view="middlegame"]').onclick = () => go(() => openTactics());
document.querySelector('#nav [data-view="books"]').onclick = () => go(openBooks);
document.querySelector('#nav [data-view="endgames"]').onclick = () => go(() => openEndgames());
document.querySelector('#nav [data-view="board"]').onclick = () => go(openBoard);
document.querySelector('#nav [data-view="routine"]').onclick = () => go(showRoutine);
document.querySelector('#nav [data-view="strategy"]').onclick = () => go(showStrategy);
document.querySelector('#nav [data-view="profile"]').onclick = () => go(showProfile);
document.querySelector('#nav [data-view="news"]').onclick = () => go(showNews);
document.querySelector('#nav [data-view="bots"]').onclick = () => go(openBots);
document.querySelector('#nav [data-view="scout"]').onclick = () => go(openScout);
document.querySelector('#nav [data-view="warmup"]').onclick = () => go(openWarmup);
document.querySelector('#nav [data-view="coach"]').onclick = () => go(showCoachSetup);
document.querySelector('#nav [data-view="quest"]').onclick = () => go(() => showQuest());

// The account page lives in accountview.js. Accounts exist on the website only.
function openAccount() {
  state.puzzle = null;
  track("view-account");
  showAccount({ view, setNav, toast, gameCount: () => state.games.length });
}
// Your name in the header opens your profile, as long as there is nothing to do for the account itself.
mountAccountButton((snap) => { window.scrollTo(0, 0); go(snap.signedIn && !snap.needsUsername && !snap.recovery && snap.sync !== "error" ? () => showProfile("overview") : openAccount); });

// The settings live in settingsview.js: they work the options of the header menu, so each has one place in the code.
function openSettings(section) {
  state.puzzle = null;
  later(() => import("./settingsview.js?v=20261234a"), ({ showSettings }) => {
    fillOptions();
    track("view-settings");
    showSettings({ view, setNav, toast, account, openAbout, aboutMe, drawAccount, section, open: openSettings,
      games: () => state.games, accounts: yourAccounts, siteName, version: VERSION, tour: routes.on && openTour,
      importGames: () => { window.scrollTo(0, 0); go(() => showProfile("overview")); },
      background: canFetch() ? { on: () => readJson("chess-coach.background", true) !== false, set: (on) => writeJson("chess-coach.background", Boolean(on)) } : null,
      install: { way: () => routes.on && asApp.way(), go: () => asApp.install(track) } });
  }, "/settings");
}
wall.mountWall({
  toast, track, gameCount: () => state.games.length,
  inside: () => routes.on && Boolean(routes.here.sub || routes.here.view === "board"),
  leave: () => { if (routes.on && routes.here.deep) history.back(); else go(routes.here.view === "puzzles" ? showPuzzles : showHome); },
});
mountAbout(() => window.chessCoachStarted && ["home", "profile", "account"].includes(document.getElementById("app").dataset.view));

// The Bots page lives in botsview.js; it gets what it needs from here.
function openBots() {
  later(() => import("./botsview.js?v=20261234a"), ({ showBots }) => showBots({
    view, setNav, download, canFetch, toast, PIECES,
    // Your own games, for a bot of yourself: under every name you play.
    myGames: () => {
      const games = state.games.filter((g) => g.pgn), names = yourNames(games);
      return names.length ? { pgn: games.map((g) => g.pgn).join("\n\n"), name: names.includes(state.stats.player) ? state.stats.player : names[0], names, count: games.length } : null;
    },
  }));
}

// The Courses pages live in coursesview.js: lines to learn, then review on a schedule.
function courseDeps() {
  return { view, loading, setNav, mayTurn: wall.askPage, nameTab, newTag, Board, setNote, toast, track, autoPlay, MINE, THEIRS, stillBoard, mateBanner,
    // A course ending played out against the engine from its first position.
    endgames: () => { window.scrollTo(0, 0); go(openEndgames); },
    // From a course back to the page it is listed on.
    tactics: () => { window.scrollTo(0, 0); go(() => openTactics()); },
    openings: () => { window.scrollTo(0, 0); go(() => openOpenings()); },
    playOut: (sc) => { state.openings = null; window.scrollTo(0, 0); track("course-playout"); showEndgame(sc); },
    engine: () => state.engine, tryArrows,
    // Your playing style (Profile), for "For your style": {key, name, at, gm} or null.
    style: () => {
      const p = playerProfile(state.games);
      return p && p.enough ? { key: p.key, name: p.type.name, at: p.meters.map((m) => m.value), gm: p.gm.name } : null;
    },
    // Your games' first moves, for "Your repertoire".
    games: () => state.games.filter((g) => g.pgn).map((g) => ({
      me: g.colour === "Black" ? "b" : "w", result: g.result, moves: gameMoves(g).slice(0, 30).map((p) => p.uci) })) };
}
function openBooks() {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  showBooks(courseDeps());
}

// A book opened from a lesson, at the chapter the coach names, with a button back to the lesson over it.
// The reader's own place in that book comes back when they leave, unless they read on from there.
let visiting = null;
function visitBook(id, chapter, page) {
  const keys = [`chess-coach.book.${id}`, `chess-coach.book.${id}.at`], back = document.createElement("button");
  back.className = "btn quiet visit-back";
  back.innerHTML = `&#8249;<span> ${esc(page.label)}</span>`;
  back.setAttribute("aria-label", page.label);
  back.onclick = () => goBackTo(page);
  try {
    visiting = { id, chapter: String(chapter), keys, was: keys.map((k) => localStorage.getItem(k)), back };
    localStorage.setItem(keys[0], String(chapter));
    localStorage.removeItem(keys[1]);
  } catch (err) { visiting = { id, chapter: "", keys: [], was: [], back }; }
  view.before(back);
  go(() => showCourse(courseDeps(), id).catch(() => openBooks()));
}
function leaveBook() {
  const { chapter, keys, was, back } = visiting;
  visiting = null;
  back.remove();
  try {
    if (keys.length && localStorage.getItem(keys[0]) === chapter) keys.forEach((k, i) => (was[i] === null ? localStorage.removeItem(k) : localStorage.setItem(k, was[i])));
  } catch (err) { /* private mode */ }
}

// Learn > Endgames: the endgame path (endpath.js).
function endDeps() {
  const clear = () => { state.puzzle = null; state.replay = null; state.tactics = null; window.scrollTo(0, 0); };
  return { Board, view, loading, setNav, track, stillBoard, overlay, MINE, THEIRS, WRONG, canFetch, V: VERSION.replace(/\./g, ""),
    games: () => state.games, plies: gameMoves, courseIndex,
    review: (game, at, back) => reviewLoadedGame(game, { at, back, backLabel: "Back to the ending" }),
    play: (index, next, back) => showEndgame(index, { next, back }),
    runLine: (course, line, hooks) => { clear(); routineLine(courseDeps(), course, line, hooks); },
    puzzles: (type, back) => startTactics(type.puzzles, type.name, back),
    home: () => go(showHome),
    openCourse: (id) => showCourse(courseDeps(), id) };
}
function openEndgames(sub) {
  state.puzzle = null;
  state.replay = null;
  state.endgame = null;
  state.openings = null;
  later(() => import("./endpath.js?v=20261234a"), (m) => (typeof sub === "string" ? m.showPath(endDeps(), sub) : m.showEndpath(endDeps())),
    typeof sub === "string" ? `/endgames/${sub}` : "/endgames");
}

// Learn > Middlegame: tactics as a learning path (tacticspath.js). Pick a theme, the
// idea, a famous game, practice, and the moments in your own games.
function openTactics(theme = null) {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  state.tactics = null;
  const clear = () => { state.puzzle = null; state.replay = null; state.tactics = null; window.scrollTo(0, 0); };
  later(() => import("./tacticspath.js?v=20261234a"), ({ showTactics }) => showTactics(typeof theme === "string" ? theme : null, { view, loading, setNav, Board, stillBoard, track,
    plans: async (deps) => (await import("./planspath.js?v=20261234a")).planTiles(deps),
    openPlans: (sub) => { clear(); go(() => openPlans(sub)); },
    openCourse: (id) => { clear(); go(() => showCourse(courseDeps(), id)); },
    games: () => state.games,
    importGames: showImport,
    runLine: (course, line, hooks) => { clear(); routineLine(courseDeps(), course, line, hooks); },
    drill: (ids, label) => { clear(); startDrill(ids, label); },
    // A book the coach names, opened at that chapter.
    book: (id, chapter, name) => { clear(); visitBook(id, chapter, { label: `Back to ${name}`, go: () => (routes.on ? history.back() : openTactics(theme)) }); },
    // The theme's Lichess puzzles, at your level and without an end; the way back is the page they were opened on.
    puzzles: (set, name) => openRun(set, { name, go: () => (routes.on ? history.back() : openTactics(theme)) }) }),
  typeof theme === "string" ? `/middlegame/${theme}` : "/middlegame");
}

// Learn > Middlegame > Plans (planspath.js): a course for each pawn structure. What to do when the
// opening is over: its pawns, the plans of both sides, a famous game, a test, and the position played out.
// `sub`: "plans", or "plan-iqp" for one structure (the end of its address).
function openPlans(sub = null) {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  state.tactics = null;
  const id = typeof sub === "string" && sub.startsWith("plan-") ? sub.slice(5) : null;
  const clear = () => { state.puzzle = null; state.replay = null; window.scrollTo(0, 0); };
  later(() => import("./planspath.js?v=20261234a"), ({ showPlans }) => showPlans(id, { view, loading, setNav, Board, stillBoard, track,
    // The bar over the page is the one of the Tactics page (tacticspath.js), which has the other kinds.
    bar: async (deps, plans) => (await import("./tacticspath.js?v=20261234a")).middleBar(deps, plans),
    openTactics: () => go(() => openTactics()),
    games: () => state.games,
    importGames: showImport,
    // The structure's position against the bot: the game starts after `spar.moves`.
    play: (spar) => { clear(); showCoachGame(null, null, null, spar); },
    // A game of yours, opened in the review at the move where the plan was played.
    review: (game, at, back) => { clear(); reviewLoadedGame(game, { at, back, backLabel: "Back to the plan" }); },
    // A link in a lesson to another page of the site, such as the course of a tactic.
    open: (url) => { clear(); openRoute(routeOf(new URL(url).pathname)); },
    // A book the coach names, opened at that chapter.
    book: (bookId, chapter, name, from) => { clear(); visitBook(bookId, chapter, { label: `Back to ${name}`, go: () => (routes.on ? history.back() : openPlans(from)) }); } }),
  id ? `/middlegame/plan-${id}` : "/middlegame/plans");
}

// The Analysis board lives in board.js: move both sides, see the opening and what to play.
// `given` = { moves: [uci...], flipped }: the board opens on those moves (a game from the Openings page), or { text }: on
// the game or the position in a text.
function openBoard(given) {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  later(() => import("./board.js?v=20261234a"), ({ showBoard, setMoves, paste }) => {
    if (given && Array.isArray(given.moves)) setMoves(given);
    showBoard({ view, setNav, Board, toast, track, newTag, MINE, THEIRS, yours: yoursAmong, waitChip, gameByLink,
      openCourse: (id) => { window.scrollTo(0, 0); showCourse(courseDeps(), id); } });
    if (given && given.text) paste(given.text);
  }, "/analysis");
}

// The Who is winning? page lives in winningview.js: a board, and you say who stands better.
function openWinning() {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  later(() => import("./winningview.js?v=20261234a").then(async (m) => { await m.load(); return m; }), ({ showWinning }) => showWinning({ view, setNav, track, newTag, buzz, Board, rating: myRating() || 0, peak: puzzlePeak() || 0,
    playOut: (sc) => { window.scrollTo(0, 0); showEndgame({ ...sc, nav: "winning", backLabel: "Back" }); } }), "/winning");
}

// The Woodpecker page lives in woodpecker.js: one set of Lichess puzzles on what your games ask for, solved seven times.
function openWoodpecker(straight = false) {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  later(() => import("./woodpecker.js?v=20261234a").then(async (m) => { await m.load(); return m; }), ({ showWoodpecker }) => showWoodpecker({ view, setNav, track, newTag, Board, askTwice, toast,
    spots: () => (state.games.length ? weakSpots(state.games) : null), level: puzzleLevel() || 1000,
    explain: (fen, uci, me) => { return core.sanOf(fen, uci).endsWith("#") ? "Checkmate." : ideas(fen, uci, me).words || `${describe(fen, uci, me).replace(/^./, (c) => c.toUpperCase())}.`; } }, straight === true), "/woodpecker");
}

// The Opening drill page lives in opendrill.js: a colour, then one opening after another from the first move.
function openDrill(only, side) {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  loading();
  later(() => import("./opendrill.js?v=20261234a"), ({ showDrill }) => showDrill({ view, setNav, track, newTag, buzz, Board,
    openOpening: (id) => { window.scrollTo(0, 0); openOpenings(id); },
    games: () => state.games.filter((g) => g.pgn).map((g) => ({ me: g.colour === "Black" ? "b" : "w", result: g.result, moves: gameMoves(g).slice(0, 30).map((p) => p.uci) })) }, typeof only === "string" ? only : "", side), "/drill");
}

// Learn > Videos (videosview.js): lessons by chess teachers, each with a drill of puzzles at your level. Some of
// those are the ones you missed in your own games.
function openVideos(id = null) {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  state.tactics = null;
  const open = (sub) => { window.scrollTo(0, 0); go(() => openVideos(sub)); };
  later(() => Promise.all([import("./videosview.js?v=20261234a"), puzzlesView().then((m) => m.load().then(() => m))]), ([videos, lichess]) =>
    videos.showVideos(typeof id === "string" ? id : null, { view, setNav, track, newTag, open,
      pic: (set) => lichess.themePic(set, lichessDeps()),
      setName: (set) => lichess.find(set).name,
      theme: (theme) => { window.scrollTo(0, 0); go(() => openTactics(theme)); },
      drill: async (video, next) => {
        const at = navCount, ids = await missedLike(video.theme).catch(() => []);
        if (navCount !== at) return;
        openRun(video.set, { name: "Video", go: () => (routes.on ? history.back() : openVideos(video.id)) }, ids,
          { n: videos.DRILL, name: next ? "Next video" : "All videos", met: () => videos.drilled(video), go: () => open(next ? next.id : null) });
      } }), typeof id === "string" ? `/videos/${id}` : "/videos");
}
// The tactics you missed in your newest games that you have not found since, of one theme (tacticsdata.js) or of any.
async function missedLike(theme) {
  const { themesOf } = await import("./tacticspath.js?v=20261234a"), found = [];
  for (const g of state.games.slice().sort(byNewest).slice(0, 60)) for (const m of g.mistakes || []) {
    if ((m.box || 0) < 5 && /^Missed (tactic|mate)$/.test(m.tag) && (!theme || themesOf(m, g.colour === "White" ? "w" : "b").has(theme))) found.push(m.id);
    if (found.length === 10) return found;
  }
  return found;
}

// The Squares page lives in squaresview.js: a name, and you tap the square.
function openSquares() {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  later(() => import("./squaresview.js?v=20261234a"), ({ showSquares }) => showSquares({ view, setNav, track, newTag, buzz, mounted: () => seatBoard() }), "/squares");
}

// The Openings page lives in openpath.js: pick an opening on a board, then its
// ideas, master games, a game against the book, your own games and your lines.
function openingDeps() {
  const stamp = (g) => { const m = String(g.when || g.date || "").match(/(\d{4})\D(\d\d)\D(\d\d)(?:\D+(\d\d)\D(\d\d))?/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : 0; };
  return { view, loading, setNav, Board, toast, track, stillBoard, miniBoard, newTag,
    // Your games, loaded and played here: { id, me, result, title, when } and its moves as `pgn` or `ucis`.
    games: () => [
      ...state.games.filter((g) => g.pgn).map((g) => ({ id: g.key || g.id, me: g.colour === "Black" ? "b" : "w", result: g.result,
        title: g.opponent ? `vs ${g.opponent}` : "Your game", when: stamp(g), pgn: g.pgn })),
      ...own.coachGames().map((g) => ({ id: g.id, me: g.me, result: g.score === 1 ? "Win" : g.score === 0 ? "Loss" : "Draw",
        title: `${g.who || "Coach"} · level ${g.elo}`, when: g.at, ucis: own.gameMoves(g), bot: true, who: g.who || "" })),
    ],
    play: (spar) => { state.openings = null; showCoachGame(null, null, null, spar); },
    learn: (courseId, lineIds, home) => go(() => learnLines(courseDeps(), courseId, lineIds, home)),
    course: (box, course, lines, home) => mountCourse(courseDeps(), box, course, lines, home),
    courseReady: () => coursesView(),       // the code that draws it, so that it is there with the page
    analyse: (moves, flipped) => go(() => openBoard({ moves, flipped })),
    review: (id, at) => { const game = state.games.find((g) => (g.key || g.id) === id); if (game) reviewLoadedGame(game, { at, back: () => go(() => openOpenings()), backLabel: "Back to Openings" }); },
    repertoire: () => coursesView().then((m) => m.yourRepertoire(courseDeps())),
    openCourse: (id) => go(() => showCourse(courseDeps(), id)),
    // The Opening drill (opendrill.js), on one opening's variations when `id` names it.
    drill: (id, side) => go(() => openDrill(id, side)),
    load: () => go(showImport) };
}
function openOpenings(id, step) {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  later(() => import("./openpath.js?v=20261234a"), ({ showOpenings }) => showOpenings(openingDeps(), id, step), id ? `/openings/${id}` : "/openings");
}

// The Road to 2000 (e4c5.org/road, roadview.js): everything above in the order to learn it at your
// rating. A stop opens its own page; Back, or the button of a run or a book, returns to the road.
function roadDeps() {
  const back = () => go(() => openRoad());
  return { view, loading, setNav, track, newTag,
    games: () => state.games,
    // Your biggest weak spot (weakspots.js), or null.
    spot: () => { const spots = state.games.length ? weakSpots(state.games) : null; return (spots && spots.cats[0]) || null; },
    // The part of your game with the lowest rating (skills.js), "" when it is not known.
    weakest: () => (knownSkills() || {}).weakest || "",
    open: {
      // Today's last step: the daily routine, which practises what the road teaches (startRoutine).
      routine: () => go(() => (doneToday() ? showRoutine() : startRoutine("road"))),
      tactic: (id) => go(() => openTactics(id)),
      plan: (id) => go(() => openPlans(`plan-${id}`)),
      // Lines against what your opponents play, and a variation without a course against the sparring bot.
      lines: (course, ids) => go(() => learnLines(courseDeps(), course, ids, { label: "Road to 2000", nav: "road", go: back })),
      spar: (me, moves, title) => go(() => showCoachGame(null, null, null, { me, moves, book: sparFor(me).book, title, nav: "road", home: { label: "Road to 2000", go: back } })),
      load: () => go(showImport),
      ending: (id) => go(() => openEndgames(id)),
      opening: (id, step) => go(() => openOpenings(id, step)),
      puzzles: (key) => go(() => openRun(key, { name: "Road to 2000", go: back })),
      course: (id) => go(() => showCourse(courseDeps(), id).catch(() => openBooks())),
      // A chapter of a book (from section `at` up to `upTo`). A reader who is in it already goes on where they are.
      book: (id, at, upTo) => {
        let place = 0;
        try { place = Number(localStorage.getItem(`chess-coach.book.${id}`)) || 0; } catch (err) { place = 0; }
        if (place >= at && place < upTo) return go(() => showCourse(courseDeps(), id).catch(() => openBooks()));
        return visitBook(id, at, { label: "Road to 2000", go: back });
      },
    } };
}
// `fresh`: opened from a menu or the home page, so from its top; else Back finds it where it was left.
function openRoad(fresh) {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  state.tactics = null;
  later(() => import("./roadview.js?v=20261234a"), ({ showRoad }) => showRoad(roadDeps(), fresh === true), "/road");
}

// ------------------------------------------------------ the daily routine
// One opening line, one middlegame and one endgame tactics line, drop-in puzzles, a mixed quiz, then a
// game. routine.js decides what comes and how hard; the stages run on the course board, the tactics
// runner, the quiz page (dailyquiz.js) and the Coach board.
const routineRating = () => {
  try { return buildProfile(state.games, [], state.stats.player).rating; } catch (err) { return 1000; }
};
// Whether the quiz asks for the names of the squares: your own switch, else by your rating.
const asksSquares = () => learnsSquares() ?? routineRating() < 1400;
function showRoutine() {
  state.puzzle = null;
  state.replay = null;
  state.tactics = null;
  later(() => Promise.all([import("./routineview.js?v=20261234a"), todayCode().then((today) => todaysOpening(roadFor(dayTheme(today).today))).catch(() => null), todayCode(), todaysBook().catch(() => null)]), ([{ drawRoutine }, opening, today, book]) => {
    setNav("routine");
    track("view-routine");
    drawRoutine({ view, newTag, opening, book, skip: () => { skipBook(); showRoutine(); }, mine: ownPicture(today), face: cardUrl(), squares: asksSquares(), rounds: dayShares().rounds,
      learns: () => { setLearnsSquares(!asksSquares()); return asksSquares(); },
      go: (step) => startRoutine(null, step),
      again: () => { startOver(); startRoutine(); } });
  }, "/routine");
}

// A puzzle of a pack as the boards here want it: from your move on, with the moves before it.
function packPuzzle(p) {
  const board = new Chess(p.fen), first = p.moves[0];
  const m = board.move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] });
  return { id: p.id, fen: board.fen(), me: board.turn(), solution: p.moves.slice(1), last: first, lastSan: m.san, rating: p.rating,
    raw: { id: p.id, fen: p.fen, moves: p.moves, rating: p.rating, themes: p.themes },      // enough to bring it back another day (adapt.js)
    themes: p.themes, lead: { frames: quest.leadFrames(p.fen, p.before), moves: [first] } };
}

// The quiz of the routine. False when it cannot be made (no connection): then the game comes right away.
async function routineQuiz(hooks, over, { next, game, theme }) {
  const at = navCount, still = () => navCount === at;
  loading();
  const known = knownSkills();
  try {
    const [{ runQuiz }, today] = await Promise.all([import("./dailyquiz.js?v=20261234a"), todayCode()]);
    if (!still()) return true;
    return await runQuiz({ view, Board, setNav, track, buzz, strip: routineStrip(hooks), face: routineFace(),
      legalMoves: core.legalMoves, fenAfter: core.fenAfter, sanOf: core.sanOf, pack: quest.packPuzzles, ready: packPuzzle,
      words: (fen, uci, me) => `${upper(describe(fen, uci, me))}.` },
    { rating: routineRating(), level: hooks.level, course: hooks.course, size: hooks.size, weakest: theme || (known && known.weakest), squares: asksSquares() },
    (result) => {
      // The day's training is done: a real game comes next, on your own site. Without one, a game against the coach.
      const canPlay = state.games.length > 0, play = () => { window.open(today.playUrl(playSite()), "_blank", "noopener"); today.wentToPlay(state.games.length); go(showHome); };
      const { say, more } = over(result), done = { name: "Done", quiet: true, go: routineDone };
      return { say, buttons: [done, more ? { name: "Next", go: next } : canPlay ? { name: `Play on ${siteName(playSite())}`, go: play } : { name: "Play a game", go: game }] };
    }, still);
  } catch (err) { return !still(); }
}
const upper = (text) => text.replace(/^./, (c) => c.toUpperCase());
// A routine started from the road or the home page ends there.
const routineDone = () => { window.scrollTo(0, 0); go({ road: () => openRoad(), home: showHome, study: showHome }[state.routineFrom] || showRoutine); };

// The book of the routine: today's section in the reader, with a Skip button. Once the
// section is read to its end (the last page turned, or the voice at its end) the step is done and Skip turns into Done.
// The button stands in the reader's own bar, beside Listen and Contents: on a phone the reader fills the screen.
let routineBook = null;
function readRoutineBook(book, hooks) {
  const button = document.createElement("button");
  button.className = "btn secondary routine-book-go";
  button.id = "routine-book-go";
  button.textContent = "Skip";
  let read = false;
  const heard = ({ detail }) => {
    if (detail.book !== book.course || detail.section < book.section || read || (book.quiz && !detail.quiz)) return;
    read = true;
    hooks.done();
    button.textContent = "Done";
    button.className = "btn routine-book-go";
  };
  button.onclick = () => { leaveRoutineBook(); window.scrollTo(0, 0); go(() => (read ? hooks.next() : hooks.skip())); };
  window.addEventListener("e4c5-section-read", heard);
  // The reader draws its bar anew with every section: the button goes into it each time.
  const place = () => { const bar = view.querySelector(".book-bar"); if (bar && button.parentNode !== bar) bar.append(button); };
  const watch = new MutationObserver(place);
  watch.observe(view, { childList: true });
  try {
    if (book.quiz) {                                   // the chapter's quiz: the last page of its last section
      localStorage.setItem(`chess-coach.book.${book.course}`, String(book.section));
      localStorage.setItem(`chess-coach.book.${book.course}.at`, JSON.stringify({ c: book.section, i: 1e9 }));
    } else if (Number(localStorage.getItem(`chess-coach.book.${book.course}`) || 0) !== book.section) {
      localStorage.setItem(`chess-coach.book.${book.course}`, String(book.section));
      localStorage.removeItem(`chess-coach.book.${book.course}.at`);
    }
  } catch (err) { /* the book opens where it was */ }
  window.scrollTo(0, 0);
  track("routine-book");
  routineBook = { id: book.course, button, heard, watch };
  showCourse(courseDeps(), book.course).then(place).catch(() => { leaveRoutineBook(); hooks.skip(); });
}
function leaveRoutineBook() {
  if (!routineBook) return;
  window.removeEventListener("e4c5-section-read", routineBook.heard);
  routineBook.watch.disconnect();
  routineBook.button.remove();
  routineBook = null;
}

// `from`: "road" (today's step of the Road to 2000), "home" or "study" (the study session, from its side of the home page), so that Done returns there. `step`: the one to do
// now, whatever is open before it.
async function startRoutine(from, step) {
  const at = navCount, [today] = await Promise.all([todayCode(), todaysBook(from === "study").catch(() => null)]);
  if (navCount !== at) return;
  // The theme of the day comes first in every step: its course lines, its puzzles, your own mistakes of that kind.
  const theme = dayTheme(today).today, about = theme.key !== today.HABIT, weak = withDay(today, theme, today.weakParts(state.games.length ? knownSkills() : null)).slice(0, 2);
  state.routineFrom = from || null;
  track(from === "study" ? "study-start" : "routine-start");
  const r = createRoutine({
    deep: from === "study",
    rating: routineRating,
    road: () => roadFor(theme),
    shares: dayShares,
    again: packPuzzle,
    runQuiz: (hooks, over) => routineQuiz(hooks, over, { theme: about ? theme.key : null, next: () => r.next(), game: () => r.game() }),
    over: routineDone,
    runBook: readRoutineBook,
    runLine: (course, line, hooks) => routineLine(courseDeps(), course, line, hooks),
    runPuzzle: (p, hooks) => {
      state.puzzle = null;
      state.replay = null;
      state.tactics = { angle: null, name: from === "study" ? "Study session" : "Daily routine", puzzles: [p], pos: 0, results: [], routine: hooks };
      window.scrollTo(0, 0);
      showTactic();
    },
    runGame: (elo, hooks) => { window.scrollTo(0, 0); track("routine-game"); showCoachGame(null, null, { ...hooks, elo }); },
    // Your own mistakes, and how you did on them.
    own: () => (state.games.length ? ownToPractise(today, theme) : []),
    ownDay: () => !about,
    weak: () => weak.flatMap((p) => p.courses || []),
    ownPuzzle: (id) => { const p = yoursInRun(id); return p && { ...p, against: (findMistake(id).game || {}).opponent || "" }; },
    ownTried: yoursTried,
    ownAsk: () => HABIT_ASKS[((knownHabits() || { list: [] }).list[0] || {}).key] || "",
    // Two of three puzzles are about the theme of the day, or on the day of your habit about your two weakest parts (n is -1 for the easy one at the end).
    puzzles: async (level, n) => {
      const about = n >= 0 && n % 3 < 2 && ((!about && weak[n % 3]) || weak[0]), spots = !about && !weak.length && n >= 0 && n % 2 === 0 && state.games.length ? weakSpots(state.games) : null;
      const theme = about ? about.work.set : spots && spots.cats[0] && spots.cats[0].theme;
      const [own] = theme ? await quest.lessonPuzzles(theme, level, 1).catch(() => []) : [], p = own || (await quest.lessonPuzzles("mixed", level, 1))[0];
      if (!p) return null;
      quest.markSeen([p.id]);
      return packPuzzle(p);
    },
  });
  loading();
  r.next(step);
}

// The first time someone logs in (on any device), and once they have a username,
// they are offered a few opening lines, unless they have learned course lines already.
// Shown once per account: chess-coach.first-lines is saved to the account.
const FIRST_LINES_KEY = "chess-coach.first-lines";
let firstLinesWaiting = false;
function openFirstLines() {
  state.puzzle = null;
  state.replay = null;
  state.openings = null;
  try { localStorage.setItem(FIRST_LINES_KEY, String(Date.now())); } catch (err) { /* shown once anyway */ }
  showFirstLines(courseDeps(), () => go(showHome));
}
function firstLinesNow() {
  if (!firstLinesWaiting || !window.chessCoachStarted) return;
  const where = document.getElementById("app").dataset.view;
  if (state.puzzle || !["home", "account", ""].includes(where)) return;
  // An account made on the way to something (wall.js): that goes on.
  if (wall.wentOn() || (routes.on && routes.here.deep)) return;
  firstLinesWaiting = false;
  if (newAccount(account.snapshot())) return;       // the tour comes, and offers them at its end
  window.scrollTo(0, 0);
  go(openFirstLines);
}

// A new account is shown around (tour.js), once: chess-coach.tour is saved to the account. It waits for a quiet page:
// what you made the account for goes on first, and so do the questions about you and the loading of your games.
const TOUR_KEY = "chess-coach.tour";
let tourTimer = 0;
function tourDue() {
  const snap = account.snapshot();
  if (!routes.on || window.e4c5NoWall || !window.chessCoachStarted || !snap.signedIn || !snap.username || snap.recovery || !newAccount(snap)) return false;
  if (!snap.lastSync || snap.sync === "syncing" || !aboutFilled()) return false;
  if (routes.here.deep || state.puzzle || state.importing || document.querySelector("dialog[open]")) return false;
  const load = document.getElementById("main-load");
  if (load && load.disabled) return false;                                                  // your games are being fetched
  if (!["home", "profile", "account"].includes(document.getElementById("app").dataset.view)) return false;
  try { return !localStorage.getItem(TOUR_KEY); } catch (err) { return false; }
}
function tourSoon() {
  clearTimeout(tourTimer);
  tourTimer = setTimeout(() => { if (tourDue()) openTour(); }, 700);
}
function openTour() {
  import("./tour.js?v=20261234a").then(({ startTour }) => {
    if (document.querySelector("dialog[open]")) return;
    try { localStorage.setItem(TOUR_KEY, String(Date.now())); } catch (err) { /* shown once anyway */ }
    const page = (name) => document.querySelector(`#nav [data-view="${name}"]`).onclick();
    const home = () => { window.scrollTo(0, 0); go(showHome); };
    startTour({
      track, hasGames: () => state.games.length > 0, done: home,
      go: (name) => (name === "home" ? go(showHome) : page(name)),
      start: {
        games() { if (state.games.length) return go(() => showProfile("overview")); home(); const user = document.getElementById("main-user"); if (user) user.focus(); },
        lines() { window.scrollTo(0, 0); if (coursesStarted()) page("openings"); else go(openFirstLines); },
        road() { window.scrollTo(0, 0); page("road"); },
      },
    });
  }, () => {});                                 // no connection: the next quiet page asks again
}
if (routes.on) {
  addEventListener("about-you", tourSoon);
  account.subscribe(tourSoon);
}
{
  // A login during this visit, or arriving from the email link, counts; a remembered one does not.
  const at = account.snapshot();
  let was = at.waiting ? null : at.signedIn, fresh = /[#&?](access_token|code|token_hash)=/.test(location.hash + location.search);
  account.subscribe((snap) => {
    if (snap.waiting) return;
    if (was === false && snap.signedIn) fresh = true;
    was = snap.signedIn;
    if (!snap.signedIn) { fresh = false; firstLinesWaiting = false; return; }
    if (!fresh || !snap.username || snap.recovery || snap.sync === "syncing" || !snap.lastSync) return;
    fresh = false;
    let seen = null;
    try { seen = localStorage.getItem(FIRST_LINES_KEY); } catch (err) { seen = "?"; }
    if (seen) return;
    if (coursesStarted()) { try { localStorage.setItem(FIRST_LINES_KEY, String(Date.now())); } catch (err) { /* fine */ } return; }
    firstLinesWaiting = true;
    // After the toast for a new username, not on top of it.
    setTimeout(firstLinesNow, 600);
  });
}

// The Scout page lives in scoutview.js: the openings and mistakes of the player you are about to face.
function openScout() {
  state.puzzle = null;
  track("view-scout");
  later(() => import("./scoutview.js?v=20261234a"), ({ showScout }) => showScout({
    view, setNav, download, canFetch, toast, miniBoard, INK, track,
    withEngines,
  }), "/scout");
}

// The Quick warm up lives in warmup.js: your own biggest mistakes and the ideas against them, right before a game.
function openWarmup() {
  state.puzzle = null;
  state.replay = null;
  later(() => import("./warmup.js?v=20261234a"), ({ showWarmup }) => showWarmup({
    view, setNav, track, miniBoard, INK, noGames, wireNoGames,
    games: () => (tooFewGames() ? [] : state.games), spots: weakSpots,
    habit: () => (knownHabits() || { list: [] }).list[0] || null,
    drill: (ids) => startDrill(ids, "Quick warm up"),
  }), "/warmup");
}

(async function boot() {
  early.over();
  if (!early.card && !view.firstElementChild) loading("Loading your archive…");
  // The engine (1.2 MB) is fetched the first time a page asks it for anything,
  // not when the site opens: Courses, Books and most pages never need it.
  const startEngine = state.engine.start.bind(state.engine);
  state.engine.start = () => {
    const first = state.engineState === "idle";
    const started = startEngine();
    if (first) {
      state.engineState = "loading";
      showEngine();
      started.then(
        () => { state.engineState = "ready"; showEngine(); },
        () => {
          state.engineState = "failed";
          if (window.e4c5Fault) window.e4c5Fault("engine");
          showEngine();
          if (state.importing || (routes.on && routes.here.deep) || !document.querySelector('#app[data-view="home"]')) return;
          const user = document.getElementById("main-user"), typed = user && user.value;
          showHome();                       // it says so there; a name that was typed meanwhile stays
          if (typed && document.getElementById("main-user")) document.getElementById("main-user").value = typed;
        },
      );
    }
    return started;
  };
  setUpDesktop();
  // What the home page is drawn with: the list of the courses, for its card on top, and the letters of its headings.
  const drawnWith = !routes.on || routes.here.view === "home"
    ? Promise.all([courseIndex(), ...[400, 700].map((weight) => document.fonts.load(`${weight} 1em "Libre Caslon Text"`))]).catch(() => {}) : null;
  const archive = await openArchive();
  state.store = account.wrapStore(archive.store);
  state.games = archive.games;
  state.stats = archive.stats;
  // Games from before today's first visit; anything else is new. The baseline is
  // kept for the whole day, so "what went well" stays on the overview all day.
  const startDay = () => {
    const day = core.today();
    if (state.stats.seenDay !== day) {
      state.stats.seenBase = Array.isArray(state.stats.seen) ? state.stats.seen : null;
      state.stats.seenDay = day;
    }
    state.seenBefore = Array.isArray(state.stats.seenBase) ? new Set(state.stats.seenBase) : null;
  };
  account.init({
    games: () => state.games,
    stats: () => state.stats,
    changed(what) {
      if (what.reset) {
        state.run = null;
        state.seenBefore = null;
        state.open.clear();
        if (state.importing) state.importing.abort();       // those games belong to someone else
        if (backfill) startBackfill();
      } else if (what.stats) startDay();
      fillOptions();
      if (!window.chessCoachStarted || state.puzzle || state.importing || (routes.on && routes.here.deep) || !document.querySelector('#app[data-view="home"]')) return;
      if (view.contains(document.activeElement) && document.activeElement.matches("input")) return;       // someone is typing there
      showHome();
      if (what.games && !what.reset) rememberSeenGames();
    },
    recovery: () => { if (window.chessCoachStarted) go(openAccount); },
  });
  // The home page and the greeting of the day show at once what this device has; what the account
  // brings from other devices is drawn in a moment later (changed, above). Every other page waits for it,
  // and so does the link in an email: its key stands in the address until the account has read it.
  const fromEmail = /[#&?](access_token|code|error_description|token_hash)=/.test(location.hash + location.search);
  const synced = account.ready(3000).then(startDay);
  if (fromEmail || !state.games.length || (routes.on && routes.here.view !== "home")) await synced;
  else {
    if (!greetingDue()) startDay();
    await Promise.race([drawnWith, new Promise((resolve) => setTimeout(resolve, 400))]);       // nearly there: so nothing moves later on
  }
  window.chessCoachStarted = true;
  // Someone who arrives through a password-reset link chooses the new password first.
  // Someone who opens the address of a page gets that page.
  if (early.page && routes.here.view === "endgames") await Promise.all([courseIndex(), coursesView()]).catch(() => {});       // its courses are drawn with it
  await early.free();
  const shared = sharedText();
  if (account.snapshot().recovery) openAccount();
  else if (shared && routes.on && routes.here.view === "board") openBoard({ text: shared });       // a position by its link
  else if (routes.on && routes.here.view !== "home") openRoute(routes.here);
  else if (shared) openShared(shared);
  else if (greetingDue()) morning(synced).then(rememberSeenGames);
  else showHome();
  if (document.getElementById("app").dataset.view !== "greeting") synced.then(rememberSeenGames);
  firstLinesNow();
  tourSoon();
  wall.wallAtStart();
  // A tab that was pressed before the app was there.
  if (early.tap) { const tap = early.tap; early.tap = null; tap.click(); }
  setTimeout(() => (window.requestIdleCallback || setTimeout)(() => coursesView().catch(() => {})), 2000);
  setTimeout(renewKinds, 4000);
  synced.then(startBackfill);
  synced.then(() => setTimeout(() => account.catchUpLooks(), 15000));
})();
