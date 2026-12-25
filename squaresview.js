// The Squares page (e4c5.org/squares, Train menu): learn the names of the squares.
//
// The board starts with the names on it. A round takes them away: a name shows (and is said, if you
// want), you tap the square, for half a minute. From the four squares in the middle to the sixteen around
// them to all 64. A wrong tap stops the clock and shows the file and the rank that meet on the right
// square. After a round the board says which squares were quick, slow or missed, and those come back
// more often in the next one.
//
// app.js passes `deps`: { view, setNav, track, newTag, buzz, mounted() } (mounted: gives the board its size).

const V = "20261229o";
const KEY = "chess-coach.squares";       // { set, side, edge, voice, best: { "all-w": 14 }, hard: { "e4w": 0 to 1 } }
const SECONDS = 30;
const GOAL = 12;                         // right in one round: on to the next set
const SLOW = 2500;                       // ms: longer than this and you had to count
const SLOT = 1.2;                        // seconds per square in voice/squares.mp3 (tools/square_voice.py)
const FILES = "abcdefgh";

const block = (files, ranks) => [...files].flatMap((f) => [...ranks].map((r) => f + r));
export const ALL = block(FILES, "12345678");
const CENTRE = block("de", "45"), AROUND = block("cdef", "3456");
const SETS = [{ id: "centre", name: "Centre", squares: CENTRE }, { id: "around", name: "Around it", squares: AROUND }, { id: "all", name: "All 64", squares: ALL }];

let app = null;
let my = null;            // what is kept, see KEY
let round = null;         // { left, ask, since, asked: [], right, missed, marks: { e4: "quick" | "slow" | "missed" }, fix }
let ticking = 0;

function read() {
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { /* a first visit */ }
  const { set, side, edge, voice, best, hard } = kept;
  return { set: SETS.some((s) => s.id === set) ? set : "centre", side: side === "b" ? "b" : "w", edge: Boolean(edge), voice: Boolean(voice), best: best || {}, hard: hard || {} };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(my)); } catch (err) { /* this visit only */ }
}
const setNow = () => SETS.find((s) => s.id === my.set);
const bestOf = (id) => my.best[`${id}-${my.side}`] || 0;
const el = (id) => document.getElementById(id);

// ------------------------------------------------------------ the voice
let sound = null, words = null;          // the AudioContext, and a promise of the 64 names
// Browsers let a page speak only after a tap, so this is called from one.
function wakeVoice() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!my.voice || !Audio) return;
  sound = sound || new Audio();
  if (sound.state !== "running") sound.resume().catch(() => {});
  words = words || fetch(new URL(`./voice/squares.mp3?v=${V}`, import.meta.url))
    .then((res) => { if (!res.ok) throw new Error(`voice: ${res.status}`); return res.arrayBuffer(); })
    .then((data) => new Promise((done, fail) => sound.decodeAudioData(data, done, fail)))
    .catch(() => { words = null; return null; });
}
let speaking = null;
async function say(square) {
  const names = my.voice && words && await words;
  if (!names || !round || round.ask !== square) return;
  if (speaking) speaking.stop();
  speaking = sound.createBufferSource();
  speaking.buffer = names;
  speaking.connect(sound.destination);
  speaking.start(0, ALL.indexOf(square) * SLOT, SLOT - 0.05);
}

// ------------------------------------------------------------ the board
// looks: { e4: "a class" }, names: the squares that show their name, edge: the letters and numbers along it.
function draw(looks, names, edge) {
  const flipped = my.side === "b";
  let html = "";
  for (let i = 0; i < 64; i++) {
    const row = i >> 3, col = i % 8, file = FILES[flipped ? 7 - col : col], rank = flipped ? row + 1 : 8 - row, name = file + rank;
    html += `<div class="sq ${(row + col) % 2 ? "dark" : "light"}${looks[name] ? ` ${looks[name]}` : ""}" data-sq="${name}">`
      + (edge && row === 7 ? `<span class="coord file">${file}</span>` : "") + (edge && col === 0 ? `<span class="coord rank">${rank}</span>` : "")
      + (names.includes(name) ? `<b class="sqr-name">${name}</b>` : "") + "</div>";
  }
  el("board").innerHTML = html;
}
// Before a round: the squares it asks, with their names. What the set before it had is gold.
function drawSet() {
  const { id, squares } = setNow(), looks = {};
  if (id !== "all") for (const s of squares) looks[s] = CENTRE.includes(s) ? "sqr-gold" : "sqr-blue";
  draw(looks, squares, true);
}

// One of these squares, the hard ones more often.
function drawn(squares, hard, side) {
  const weight = (s) => 0.15 + (hard[s + side] ?? 0.5);
  let at = Math.random() * squares.reduce((sum, s) => sum + weight(s), 0);
  return squares.find((s) => (at -= weight(s)) < 0) || squares[squares.length - 1];
}

// ------------------------------------------------------------ the quiz of the daily routine (dailyquiz.js)
/** A square to ask, seen from `side`. */
export const askSquare = (side) => drawn(ALL, read().hard, side);
/** How it went: "quick", "slow" or "missed". Counts for this page too. */
export function markSquare(square, side, how) {
  my = read();
  my.hard[square + side] = harder(my.hard[square + side] ?? 0.5, how);
  save();
}
/** Whether you know the squares: the goal of all 64 reached here, or half the board asked and hardly any trouble with it. */
export function squaresKnown() {
  const { best, hard } = read(), all = Object.values(hard);
  return Math.max(best["all-w"] || 0, best["all-b"] || 0) >= GOAL || (all.length >= 32 && all.reduce((sum, h) => sum + h, 0) / all.length < 0.25);
}

// ------------------------------------------------------------ a round
function nextSquare() {
  const { squares } = setNow(), before = round.asked.slice(squares.length > 4 ? -4 : -1);
  const left = squares.filter((s) => !before.includes(s));
  const ask = drawn(left, my.hard, my.side);
  round.ask = ask;
  round.asked.push(ask);
  round.since = 0;
  el("sqr-ask").textContent = ask;
  say(ask);
}

function start() {
  round = { left: SECONDS * 1000, ask: "", since: 0, asked: [], right: 0, missed: 0, marks: {}, fix: false };
  app.track("squares-round");
  wakeVoice();
  page();
  window.scrollTo(0, 0);                 // the name stands above the board
  draw({}, [], my.edge);
  nextSquare();
  let last = performance.now();
  clearInterval(ticking);
  ticking = setInterval(() => {
    const now = performance.now(), passed = now - last;
    last = now;
    if (!round || !el("sqr-page")) { round = null; return clearInterval(ticking); }        // another page
    if (round.fix || document.hidden || passed > 1000) return;                                // a correction, or away
    round.left -= passed;
    round.since += passed;
    el("sqr-time").textContent = Math.max(0, Math.ceil(round.left / 1000));
    el("sqr-bar").style.width = `${Math.max(0, round.left / SECONDS / 10)}%`;
    if (round.left <= 0) finish();
  }, 100);
}

// How hard a square is now, after it was "quick", "slow" or "missed".
const harder = (was, how) => (how === "missed" ? 1 : Math.round((how === "slow" ? 0.3 + was * 0.5 : was * 0.4) * 100) / 100);
// What a square was like this time; a miss stays a miss for the round.
function mark(square, how) {
  const key = square + my.side;
  my.hard[key] = harder(my.hard[key] ?? 0.5, how);
  if (round.marks[square] !== "missed") round.marks[square] = how;
}

function tap(square) {
  const { ask } = round;
  if (square === ask) {
    if (!round.fix) {
      round.right += 1;
      mark(ask, round.since > SLOW ? "slow" : "quick");
      app.buzz("move");
    }
    round.fix = false;
    el("sqr-score").textContent = round.right;
    draw({}, [], my.edge);
    // The square you found says its name for a moment.
    const found = el("board").querySelector(`[data-sq="${ask}"]`);
    found.innerHTML += `<b class="sqr-name sqr-found">${ask}</b>`;
    return nextSquare();
  }
  if (!round.fix) {
    round.missed += 1;
    mark(ask, "missed");
    app.buzz("wrong");
  }
  round.fix = true;
  // The file and the rank that meet there.
  const looks = {};
  for (const s of ALL) if (s[0] === ask[0] || s[1] === ask[1]) looks[s] = "sqr-lane";
  looks[square] = "sqr-missed";
  looks[ask] = "sqr-quick";
  draw(looks, [square, ask], false);
  // Letters along the rank, numbers along the file: counted to the square.
  for (const s of ALL) {
    if (s === ask || s === square || looks[s] !== "sqr-lane") continue;
    el("board").querySelector(`[data-sq="${s}"]`).innerHTML = `<i class="sqr-count">${s[1] === ask[1] ? s[0] : s[1]}</i>`;
  }
}

function finish() {
  clearInterval(ticking);
  const done = round, key = `${my.set}-${my.side}`, before = my.best[key] || 0;
  round = null;
  if (done.right > before) my.best[key] = done.right;
  save();
  page({ ...done, record: before > 0 && done.right > before });
  const looks = {};
  for (const [s, how] of Object.entries(done.marks)) looks[s] = `sqr-${how}`;
  draw(looks, Object.keys(looks), true);
}

// ------------------------------------------------------------ the page
// `result`: the round that has just ended.
function page(result) {
  const at = SETS.indexOf(setNow()), on = (yes) => `class="plan-chip${yes ? " on" : ""}" aria-pressed="${yes}"`;
  const best = bestOf(my.set), next = result && result.right >= GOAL && SETS[at + 1];
  el("sqr-top").innerHTML = round
    ? `<div class="sqr-run"><span class="sqr-side"><b id="sqr-time">${SECONDS}</b><small>seconds</small></span><strong id="sqr-ask"></strong><span class="sqr-side"><b id="sqr-score">0</b><small>right</small></span></div>
      <div class="sqr-track"><i id="sqr-bar"></i></div>`
    : `<div class="pz-tabs">${SETS.map((s) => `<button class="side-pick${s.id === my.set ? " on" : ""}" data-sqr-set="${s.id}" aria-pressed="${s.id === my.set}">${s.name}${bestOf(s.id) >= GOAL ? ` <span class="sqr-done">✓</span>` : ""}</button>`).join("")}</div>`;
  el("sqr-side").innerHTML = round ? "" : `<div class="card sqr-card">
      ${result ? `<h2>${result.right} right${result.missed ? `, ${result.missed} missed` : ""}</h2>
        <p class="legend"><span><i class="sqr-quick"></i>Quick</span><span><i class="sqr-slow"></i>Slow</span><span><i class="sqr-missed"></i>Missed</span></p>`
    : `<h2>Learn the squares${app.newTag("squares")}</h2>`}
      <p class="muted">${result && result.record ? "Your best so far" : best ? `Best ${best}` : `Goal: ${GOAL} in ${SECONDS} seconds`}${best && best < GOAL ? ` · goal ${GOAL}` : ""}</p>
      <div class="plan-chips">
        <button data-sqr="w" ${on(my.side === "w")}>White</button><button data-sqr="b" ${on(my.side === "b")}>Black</button>
        <button data-sqr="edge" ${on(my.edge)}>a–h, 1–8</button><button data-sqr="voice" ${on(my.voice)}>Voice</button>
      </div></div>`;
  el("sqr-dock").innerHTML = round ? `<button class="btn quiet" data-sqr="stop">Stop</button>`
    : next ? `<div class="pair"><button class="btn quiet" data-sqr="go">Again</button><button class="btn" data-sqr="next">${SETS[at + 1].name}</button></div>`
      : `<button class="btn" data-sqr="go">${result ? "Again" : "Start"}</button>`;
  app.mounted();
}
function idle() {
  page();
  drawSet();
}

function pressed(event) {
  const button = event.target.closest("[data-sqr], [data-sqr-set]");
  if (!button) return;
  const what = button.dataset.sqr;
  if (what === "go") return start();
  if (what === "stop") { clearInterval(ticking); round = null; save(); }
  else if (what === "next") my.set = SETS[SETS.indexOf(setNow()) + 1].id;
  else if (what === "w" || what === "b") my.side = what;
  else if (what) { my[what] = !my[what]; wakeVoice(); }
  else my.set = button.dataset.sqrSet;
  save();
  idle();
  const again = what ? el("sqr-page").querySelector(`[data-sqr="${what}"]`) : el("sqr-page").querySelector(`[data-sqr-set="${my.set}"]`);
  if (again) again.focus({ preventScroll: true });
}

export function showSquares(deps) {
  app = deps;
  my = read();
  round = null;
  clearInterval(ticking);
  app.setNav("squares");
  document.getElementById("app").dataset.view = "puzzle";       // the layout of a board page
  app.track("view-squares");
  app.view.innerHTML = `<div class="puzzle sqr" id="sqr-page"><div class="stage">
      <div class="sqr-top" id="sqr-top"></div>
      <div class="board-wrap"><div id="board"></div></div>
    </div><div class="side"><div class="scroll" id="sqr-side"></div><div class="dock"><div id="sqr-dock"></div></div></div></div>`;
  el("sqr-page").onclick = pressed;
  // On the way down, not on the click: fast taps all count.
  el("board").onpointerdown = (event) => {
    const square = event.isPrimary && !event.button && event.target.closest("[data-sq]");
    if (square && round) tap(square.dataset.sq);
  };
  idle();
}
