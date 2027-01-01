// The Woodpecker page (e4c5.org/woodpecker, Train menu): one fixed set of puzzles, solved seven times over, each round in
// half the days of the one before, so that the patterns stick (the method of Smith and Tikkanen's book, in our own words).
//
// Sebastian, 2026-12-30: "you analyze the games, then you see like where the mistakes are mostly, and what else is
// possible to learn, and then based on this, you throw a bunch of puzzles ... and then you do the woodpecker drill on
// that. So I'm not talking about puzzles made from your own past games." So your games only decide the themes; the
// puzzles are Lichess's (the packs of quest.js), a little above your level, from openings, middlegames and endgames.
//
// Sebastian, 2026-12-31: "divide the puzzles per day. Because now I'm on day 1 and it says 5 out of 500". So every day has
// its portion (dayPlan), and that is what you see. Round 1 has no limit. Every later round has a goal in days. There is no clock on a puzzle, only the time it took;
// a wrong move counts as missed. After a round you rest until tomorrow.
// Sebastian, 2026-12-31: "I do want to be able to solve the puzzles myself even if I get them wrong." So after a miss the
// position comes back until you find the move or ask for the answer; only the first go counts, in the score and the time.
// Later that day: "Add a hint button to the woodpecker puzzles", "And also show what rating they are." The hint is a ring
// around the piece to move; a puzzle solved with one is not solved from memory, so it counts as missed too.
// Sebastian, 2027-01-01: "make it that with the woodpecker you can do the whole puzzle again after finishing it with hints and
// redo's". So "Again" on a puzzle you missed starts it from its first move; that go is practice and changes no count.
//
// app.js passes `deps`: { view, setNav, track, newTag, Board, askTwice, toast, spots() (weakspots.js, or null), level (your
// puzzle level), explain(fen, uci, me) (a sentence about a move) }.

import * as core from "./core.js?v=20261234e";
import * as quest from "./quest.js?v=20261234e";
import { boardRow } from "./pieces.js?v=20261234e";
import { faceImg } from "./coaches.js?v=20261234e";
import { logAttempt } from "./traininglog.js?v=20261234e";

const SET = "chess-coach.woodpecker-set";     // { id, list: ["id|fen|moves|rating|theme|stage"] }: written once
const KEY = "chess-coach.woodpecker";         // { set: its id, size, rounds: [{ from, to, ms, marks: "1011…", day, n }] }; two devices: account.js
const SIZES = [[100, 3], [250, 8], [500, 17]];      // puzzles, and hours of solving in the first round
const A_DAY = 25;                             // minutes a day in the first round
const ROUNDS = 7;
const LONGEST = 10 * 60 * 1000;               // more than this on one puzzle: you were away
const TOP = 9;                                // boards shown before "All themes"
const MINE = "#2e9e5b", WRONG = "#c94f4f", SPOT = "#e0b93a";

let app = null;
let size = 250;           // chosen on the first page
let all = false;          // every theme is shown
let my = null;            // the puzzle on the board
let turn = 0;             // grows with every screen, so that moves that still play stop
let themes = new Map();   // the Puzzles page's tiles by key
const el = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const squares = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);

// ------------------------------------------------------------ which themes
// What a weak spot (weakspots.js) asks for: themes with their weight.
const WEAK = {
  missedMate: { mateIn2: 3, mateIn3: 2, backRankMate: 2, kingsideAttack: 1 },
  allowedMate: { defensiveMove: 3, exposedKing: 2, mateIn2: 1 },
  hanging: { hangingPiece: 3, trappedPiece: 2, defensiveMove: 2 },
  free: { hangingPiece: 3, capturingDefender: 2 },
  takeback: { intermezzo: 2, hangingPiece: 2 },
  fork: { fork: 1 },
  pin: { pin: 3, skewer: 2, xRayAttack: 1 },
  tactic: { discoveredAttack: 3, deflection: 2, attraction: 2, sacrifice: 2, capturingDefender: 1 },
  opening: { opening: 3, attackingF2F7: 1 },
  middlegame: { quietMove: 3, kingsideAttack: 1, clearance: 1 },
  endgame: { rookEndgame: 3, pawnEndgame: 3, promotion: 1, knightEndgame: 1, bishopEndgame: 1 },
};
const ENDINGS = ["pawnEndgame", "rookEndgame", "knightEndgame", "bishopEndgame", "queenEndgame", "promotion"];
const EVERY = ["fork", "pin", "skewer", "discoveredAttack", "hangingPiece", "trappedPiece", "capturingDefender", "deflection", "attraction",
  "sacrifice", "intermezzo", "clearance", "interference", "xRayAttack", "quietMove", "defensiveMove", "exposedKing", "kingsideAttack",
  "attackingF2F7", "advancedPawn", "mateIn2", "mateIn3", "backRankMate", "opening", ...ENDINGS];
const NEW = 0.3;                              // the share of what your games did not ask for
const STAGES = ["Opening", "Middlegame", "Endgame"], USUAL = [0.2, 0.55, 0.25];

/** The parts of a set by stage: the usual mix, leaning to where your mistakes are, at least half of it middlegame. */
export function stagesFor(spots) {
  if (!spots) return USUAL;
  const mean = USUAL.map((u, i) => (u + (spots.phases[i].share || 0) / 100) / 2);
  const open = Math.max(0.15, mean[0]), end = Math.max(0.15, mean[2]), over = Math.max(1, (open + end) / 0.5);
  return [open / over, 1 - (open + end) / over, end / over];
}
/** How many puzzles of each theme: [[theme, count]], most first. `spots`: weakSpots() of your games, or null. */
export function mix(spots, count) {
  const weight = new Map(), add = (t, w) => weight.set(t, (weight.get(t) || 0) + w);
  const cats = spots ? spots.cats.filter((c) => WEAK[c.key] && c.lost > 0) : [], lost = cats.reduce((n, c) => n + c.lost, 0);
  for (const c of cats) {
    const parts = Object.entries(WEAK[c.key]), sum = parts.reduce((n, [, w]) => n + w, 0);
    for (const [t, w] of parts) add(t, ((1 - NEW) * c.lost * w) / lost / sum);
  }
  const rest = EVERY.filter((t) => !weight.has(t));
  for (const t of rest) add(t, (cats.length ? NEW : 1) / rest.length);
  // Whole puzzles: the largest remainders get what is left.
  const total = [...weight.values()].reduce((a, b) => a + b, 0);
  const rows = [...weight].map(([t, w]) => { const x = (count * w) / total; return { t, n: Math.floor(x), left: x % 1 }; });
  let open = count - rows.reduce((n, r) => n + r.n, 0);
  for (const r of rows.slice().sort((a, b) => b.left - a.left)) if (open > 0) { r.n += 1; open -= 1; }
  // The endings and the opening theme keep to their part of the set.
  const [first, , last] = stagesFor(spots), most = (list) => list.reduce((a, b) => (b.n > a.n ? b : a));
  const keep = (is, limit) => {
    const inside = rows.filter((r) => is(r.t)), others = rows.filter((r) => r.t !== "opening" && !ENDINGS.includes(r.t));
    while (inside.reduce((n, r) => n + r.n, 0) > limit) { most(inside).n -= 1; others.reduce((a, b) => (b.n < a.n ? b : a)).n += 1; }
  };
  keep((t) => ENDINGS.includes(t), Math.round(count * last));
  keep((t) => t === "opening", Math.round(count * first));
  return rows.filter((r) => r.n > 0).sort((a, b) => b.n - a.n).map((r) => [r.t, r.n]);
}

/** Opening 0, middlegame 1, endgame 2, by the theme and else by the position. */
export function stageOf(fen, theme) {
  if (theme === "opening") return 0;
  if (ENDINGS.includes(theme)) return 2;
  const [men, , , , , move] = fen.split(" "), pieces = men.replace(/[^qrbn]/gi, "").length;
  return pieces <= 6 ? 2 : Number(move) <= 12 && pieces >= 11 ? 0 : 1;
}

/** The set itself: `count` puzzles as lines of text, in the order you will always get them. */
export async function build(spots, count, level) {
  const wants = mix(spots, count), part = stagesFor(spots), seen = new Set(quest.seenIds()), used = new Set();
  const held = (await quest.packIndex()).packs, has = (t, n) => held[`${t}-${String(n).padStart(2, "0")}`] > 0;
  const goals = [level - 150, level + 75, level + 250].map((r) => Math.max(600, Math.min(2700, r)));      // easy, medium, hard
  const pool = async (theme, few, at) => {
    const near = (r) => quest.levelsAround(quest.packForRating(r)).find((n) => has(theme, n));
    const levels = [...new Set((few ? [goals[at % 3]] : goals).map(near))].filter(Boolean);
    return (await Promise.all(levels.map((n) => quest.packPuzzles(theme, n)))).flat().map((p) => ({ p, theme, stage: stageOf(p.fen, theme) }));
  };
  const pools = await Promise.all(wants.map(([t, n], i) => pool(t, n < 3, i)));
  const left = part.map((x) => x * count), out = [];
  const take = (list, goal) => {
    let best = null, low = Infinity;
    const need = Math.max(...left);
    for (const c of list) {
      if (used.has(c.p.id)) continue;
      const cost = Math.abs(c.p.rating - goal) + (400 * (need - left[c.stage])) / count * 5 + (seen.has(c.p.id) ? 500 : 0) + Math.random() * 90;
      if (cost < low) { low = cost; best = c; }
    }
    if (!best) return;
    used.add(best.p.id);
    left[best.stage] -= 1;
    out.push([best.p.id, best.p.fen, best.p.moves.join(" "), best.p.rating, best.theme, best.stage].join("|"));
  };
  // Themes with one stage first, so that the free ones fill up what is missing.
  const order = wants.map((w, i) => i).sort((a, b) => (stageFixed(wants[b][0]) - stageFixed(wants[a][0])));
  for (const i of order) for (let k = 0; k < wants[i][1]; k++) take(pools[i], goals[(k + i) % 3]);
  if (out.length < count) {                     // a theme with too few at your level
    const spare = await pool("middlegame", false, 0);
    for (let k = 0; out.length < count && k < count; k++) take(spare, goals[k % 3]);
  }
  if (out.length < count) throw new Error(`only ${out.length} of ${count} puzzles`);
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const stageFixed = (t) => (t === "opening" || ENDINGS.includes(t) ? 1 : 0);

// ------------------------------------------------------------ the rounds
const pad = (n) => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const daysFrom = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const lasted = (r, until = today()) => daysFrom(r.from, r.to || until) + 1;
/** The days a round may take: none for the first, then half of the one before (16, 8, 4, 2, 1, 1, 1). */
export function goalOf(rounds, i) {
  if (i < 1 || !rounds[0] || !rounds[0].to) return 0;
  let days = lasted(rounds[0]);
  for (let k = 0; k < i; k++) days = Math.max(1, Math.ceil(days / 2));
  return days;
}
/** The puzzles of a day in the first round, and the days that makes. */
const portion = (count) => Math.ceil(count / Math.round(((SIZES.find(([n]) => n === count) || [0, count / 30])[1] * 60) / A_DAY));
export const firstDays = (count) => Math.ceil(count / portion(count));
/** Today in the round you are in: { day, days: of the round, share: today's puzzles, mine: played today }.
 * Round 1 keeps the same portion, so a day off makes it a day longer. A later round divides what is left over the days that are left. */
export function dayPlan(d) {
  const r = d.rounds[d.at], n = d.size, day = r ? lasted(r) : 1, mine = r && r.day === today() ? r.n : 0;
  const open = n - (r ? r.marks.length : 0) + mine, goal = goalOf(d.rounds, d.at);       // open: this morning
  if (!goal) { const share = Math.min(open, portion(n)); return { day, days: day - 1 + Math.ceil(open / portion(n)), share, mine }; }
  const share = day <= goal ? Math.ceil(open / (goal - day + 1)) : Math.min(open, Math.ceil(n / goal));       // late: the usual portion
  return { day, days: goal, share, mine };
}
const dayName = ({ day, days, share, mine }) => (mine >= share ? `Day ${day} done` : day > days ? `Day ${day}` : `Day ${day} of ${days}`);
function json(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (err) { return null; } }
/** Your drill: { size, list, rounds, at: the round you are in (from 0), over }, or null. */
function drill() {
  const set = json(SET), kept = json(KEY);
  if (!set || !Array.isArray(set.list) || !set.list.length) return null;
  const rounds = kept && kept.set === set.id && Array.isArray(kept.rounds) ? kept.rounds : [];
  const done = rounds.filter((r) => r.to).length;
  return { id: set.id, size: set.list.length, list: set.list, rounds, at: Math.min(done, ROUNDS - 1), over: done >= ROUNDS };
}
function save(d) {
  try { localStorage.setItem(KEY, JSON.stringify({ set: d.id, size: d.size, rounds: d.rounds })); } catch (err) { app.toast("Your browser is full, so this round is not kept.", true); }
}
const puzzleAt = (d, i) => { const [id, fen, moves, rating, theme, stage] = d.list[i].split("|"); return { id, fen, moves: moves.split(" "), rating: Number(rating), theme, stage: Number(stage) }; };
const right = (r) => r.marks.split("1").length - 1;
const nameOf = (theme) => (themes.get(theme) || { name: theme }).name;
const clock = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${pad(m % 60)}`; };
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// ------------------------------------------------------------ the page
// A theme's board: the key move in green, what it hits in red.
function themeRow(rows) {
  const shown = all ? rows : rows.slice(0, TOP);
  return boardRow(shown.map(([key, word]) => {
    const t = themes.get(key) || {};
    return { fen: t.fen || "8/8/8/8/8/8/8/8 w - - 0 1", side: t.black ? "b" : "w", word: `<b>${esc(nameOf(key))}</b><small>${word}</small>`,
      marks: t.move ? [...(t.hits || []).map((uci) => ({ uci, color: WRONG })), { uci: t.move, color: MINE }] : [] };
  })) + (rows.length > shown.length ? `<button class="btn quiet" data-wdp="all">All ${rows.length} themes</button>` : "");
}
const stageCounts = (spots) => { const [a, , c] = stagesFor(spots).map((x) => Math.round(x * size)); return [a, size - a - c, c]; };
// The seven rounds as steps going down: the days of each at half an hour a day.
function stairs(first) {
  const days = [first];
  while (days.length < ROUNDS) days.push(Math.max(1, Math.ceil(days.at(-1) / 2)));
  return `<div class="wdp-stairs" role="img" aria-label="Seven rounds with the same puzzles, in ${days.join(", ")} days">${days.map((n, i) => `<span><b>${n}</b><i style="height:${Math.max(4, (72 * n) / first)}px"></i><small>${i ? i + 1 : "Round 1"}</small></span>`).join("")}</div>`;
}
const stageBar = (n) => { const sum = n.reduce((a, b) => a + b, 0) || 1;
  return `<div class="wdp-stages">${n.map((x, i) => `<span style="flex:${Math.max(0.12, x / sum)}"><i></i><b>${x}</b> ${STAGES[i]}</span>`).join("")}</div>`; };

function page() {
  turn += 1;
  my = null;
  app.setNav("woodpecker");
  document.getElementById("app").dataset.layout = "narrow";
  const d = drill();
  app.view.innerHTML = `<div id="wdp-page">${d ? overview(d) : setup()}</div>`;
  el("wdp-page").onclick = pressed;
  const fresh = app.view.querySelector('[data-wdp="fresh"]');
  if (fresh) app.askTwice(fresh, "Drop this set?", () => {
    try { localStorage.removeItem(SET); localStorage.removeItem(KEY); } catch (err) { /* nothing was kept */ }
    all = false;
    page();
    window.scrollTo(0, 0);
  });
}

function setup() {
  const spots = app.spots();
  return `<div class="card win-end"><h2>Woodpecker${app.newTag("woodpecker")}</h2>
      <div class="wdp-sizes">${SIZES.map(([n, time]) => `<button class="side-pick${n === size ? " on" : ""}" data-wdp-size="${n}" aria-pressed="${n === size}"><b>${n}</b> ${portion(n)} a day<br>${time} hours</button>`).join("")}</div>
      ${stairs(firstDays(size))}
      ${stageBar(stageCounts(spots))}
      <button class="btn" data-wdp="build">Start round 1</button></div>
    <div class="card"><h3>${spots ? "What your games ask for" : "In your set"}</h3>${themeRow(mix(spots, size).map(([t, n]) => [t, plural(n, "puzzle")]))}</div>`;
}

function overview(d) {
  const { rounds, at, over, size: n } = d, r = rounds[at], done = r ? r.marks.length : 0, before = rounds[at - 1];
  const rest = !over && !r && before && before.to === today(), goal = goalOf(rounds, at);
  const { day, days, share, mine } = over ? {} : dayPlan(d), full = !over && mine >= share;
  const head = over ? "Seven rounds done" : rest ? "Rest today" : dayName({ day, days, share, mine });
  const last = rounds.filter((x) => x.to).at(-1), now = r && done ? r : last;
  const row = (x, i) => {
    const got = x && x.marks.length ? Math.round((100 * right(x)) / x.marks.length) : 0, g = goalOf(rounds, i);
    return `<li class="${i === at && !over ? "now" : x ? "" : "later"}"><b>${i + 1}</b><span class="lvl-bar"><i style="width:${got}%"></i></span>
      <span>${x && x.marks.length ? `${got}%` : ""}</span><span>${x && x.marks.length ? clock(x.ms) : ""}</span><span>${x && x.to ? plural(lasted(x), "day") : g ? `goal ${plural(g, "day")}` : ""}</span></li>`;
  };
  const count = new Map();                    // per theme: [solved, played, in the set]
  d.list.forEach((line, i) => { const { theme } = puzzleAt(d, i), c = count.get(theme) || [0, 0, 0]; c[2] += 1; if (now && i < now.marks.length) { c[1] += 1; c[0] += Number(now.marks[i]); } count.set(theme, c); });
  const rows = [...count].sort((a, b) => b[1][2] - a[1][2]).map(([t, c]) => [t, c[1] ? `${c[0]} of ${c[1]}` : plural(c[2], "puzzle")]);
  const missed = last && !(r && done) ? [...last.marks].map((m, i) => (m === "0" ? i : -1)).filter((i) => i >= 0).slice(0, TOP) : [];
  return `<div class="card win-end"><p class="eyebrow">Woodpecker${over ? "" : ` · Round ${at + 1} of ${ROUNDS}`}</p><h2>${head}</h2>
      ${over ? "" : `${rest ? `<p>Round ${at + 1} opens tomorrow, with a goal of ${plural(goal, "day")}.</p>` : `<div class="progress"><div class="track"><i style="width:${Math.min(100, (100 * mine) / share)}%"></i></div><span class="label">${full ? `${mine} today` : `${mine} of ${share} today`}</span></div>
      ${done ? `<p class="wdp-all">${done} of ${n} in round ${at + 1}</p>` : ""}`}
      <button class="btn${rest || full ? " quiet" : ""}" data-wdp="go">${rest ? "Start early" : full ? "Keep going" : done ? "Go on" : `Start round ${at + 1}`}</button>`}
      <ol class="wdp-rounds">${Array.from({ length: ROUNDS }, (x, i) => row(rounds[i], i)).join("")}</ol></div>
    ${missed.length ? `<div class="card"><h3>Missed in round ${rounds.indexOf(last) + 1}</h3>${boardRow(missed.map((i) => { const p = puzzleAt(d, i), s = startOf(p);
      return { fen: s.fen, side: s.me, last: squares(p.moves[0]), marks: [{ uci: p.moves[1], color: MINE }], word: `<b>${esc(nameOf(p.theme))}</b>` }; }))}</div>` : ""}
    <div class="card"><h3>Themes</h3>${themeRow(rows)}<button class="btn quiet" data-wdp="fresh">New set</button></div>`;
}

async function start(button) {
  const me = (turn += 1);
  button.disabled = true;
  button.textContent = "Picking your puzzles…";
  try {
    const list = await build(app.spots(), size, app.level), id = Date.now().toString(36);
    if (me !== turn || !el("wdp-page")) return;
    localStorage.setItem(SET, JSON.stringify({ id, list }));
    localStorage.removeItem(KEY);
    quest.markSeen(list.map((line) => line.split("|")[0]));        // the Puzzles page brings other ones
    app.track("woodpecker", { size });
    solve();
  } catch (err) {
    if (me !== turn || !el("wdp-page")) return;
    button.disabled = false;
    button.textContent = "Start round 1";
    app.toast("The puzzles could not be loaded. Check your connection and try again.", true);
  }
}

// ------------------------------------------------------------ a puzzle
const startOf = (p) => { const fen = core.fenAfter(p.fen, [p.moves[0]]); return { fen, me: fen.split(" ")[1] }; };
const fenNow = () => core.fenAfter(my.fen, my.line.slice(0, my.ply));
const lastNow = () => squares(my.ply ? my.line[my.ply - 1] : my.p.moves[0]);

const helpButtons = (answer) => `<div class="pair"><button class="btn quiet" data-wdp="hint">Hint</button><button class="btn quiet" data-wdp="pass">${answer}</button></div>`;
function solve() {
  const d = drill();
  if (!d || d.over) return page();
  const r = d.rounds[d.at];
  return put(d, r ? r.marks.length : 0, dayPlan(d));
}
const again = () => put(my.d, my.i, my.plan, true);
async function put(d, i, plan, again = false) {
  const p = puzzleAt(d, i), s = startOf(p), me = (turn += 1), { share, mine } = plan;
  my = { d, i, p, plan, again, fen: s.fen, me: s.me, line: p.moves.slice(1), ply: 0, scored: false, told: false, slip: null, hint: -1, ms: 0, since: 0 };
  app.setNav("woodpecker", { deep: true, tries: ["puzzle", p.id] });
  document.getElementById("app").dataset.view = "puzzle";          // the layout of a board page
  app.view.innerHTML = `<div class="puzzle win wdp" id="wdp-page"><div class="stage">
      <div class="win-top"><div class="run-strip"><button class="run-back" data-wdp="back">&#8249; Woodpecker</button><span></span><span class="run-level">${again ? "Again · not counted" : `Round ${d.at + 1}`}</span></div>
        <div class="progress"><div class="track"><i style="width:${Math.min(100, (100 * mine) / share)}%"></i></div><span class="label">${mine < share ? `${mine + 1} of ${share} today` : `${mine + 1} today`}</span></div>
        <p class="win-line"><b id="wdp-line">${s.me === "w" ? "White" : "Black"} to move</b><span class="wdp-rating">Rated ${p.rating}</span></p><div class="win-say" id="win-say" hidden></div></div>
      <div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>
    </div><div class="side"><div class="scroll" id="wdp-side"></div><div class="dock"><div id="wdp-dock">${helpButtons("I don't see it")}</div></div></div></div>`;
  el("wdp-page").onclick = pressed;
  window.scrollTo(0, 0);
  // Their last move first, so that you see what changed.
  app.Board.mount({ fen: p.fen, legal: [], flipped: s.me === "b", last: null, interactive: false, onMove: played });
  await wait(420);
  if (me === turn && el("wdp-page")) { my.since = Date.now(); ask(); }
}
// `wrong`: the move you just tried, in red until you touch the board.
function ask(wrong) {
  const fen = fenNow();
  app.Board.show({ fen, legal: core.legalMoves(fen), interactive: true, last: lastNow(), brief: wrong ? [{ uci: wrong, color: WRONG }] : [],
    arrows: my.hint === my.ply ? [{ square: my.line[my.ply].slice(0, 2), color: SPOT }] : [] });
  el("wdp-dock").querySelector('[data-wdp="hint"]').disabled = my.hint === my.ply;
}
function hint() {
  if (!my || my.told || my.ply % 2 || (!my.scored && !my.since)) return;     // not while their move is being played
  if (!my.scored) { score(false); el("wdp-line").textContent = "With a hint"; }
  if (!my.slip) my.slip = { ply: my.ply, uci: null };
  my.hint = my.ply;
  el("wdp-dock").innerHTML = helpButtons("Show the answer");
  ask();
}
// The time runs while the page is in view.
function stopClock() { if (my && my.since) { my.ms += Date.now() - my.since; my.since = 0; } }
document.addEventListener("visibilitychange", () => {
  if (!my || my.scored || !el("wdp-side")) return;
  if (document.hidden) stopClock(); else if (!my.since) my.since = Date.now();
});

async function played(uci) {
  if (!my || my.told) return;
  const fen = fenNow(), next = core.fenAfter(fen, [uci]);
  // Lichess's puzzles have one answer; only a mate may be another one.
  const mate = uci !== my.line[my.ply] && my.ply === my.line.length - 1 && core.sanOf(fen, uci).endsWith("#");
  if (uci !== my.line[my.ply] && !mate) return slip(uci);
  const me = (turn += 1);
  my.ply += 1;
  app.Board.show({ fen: next, legal: [], interactive: false, last: squares(uci) });
  if (my.ply >= my.line.length) {
    if (my.scored) { app.Board.react("good"); my.ply = my.slip.ply; return tell(`<b class="good">You found it.</b>`); }
    score(true);
    my.told = true;
    app.Board.react("good");
    el("wdp-line").innerHTML = `<span class="good">Right</span> · ${esc(nameOf(my.p.theme))}`;
    for (const b of el("wdp-dock").querySelectorAll(".btn")) b.disabled = true;
    await wait(1100);
    if (me === turn && el("wdp-side")) forward();
    return;
  }
  await wait(450);
  if (me !== turn || !el("wdp-side")) return;
  my.ply += 1;
  ask();
}

// Counted once per puzzle and kept at once, so you can stop at any puzzle.
function score(ok) {
  stopClock();
  my.scored = true;
  if (my.again) return;
  const { d, p } = my, ms = Math.min(LONGEST, my.ms), day = today();
  const r = d.rounds[d.at] || (d.rounds[d.at] = { from: day, to: null, ms: 0, marks: "", day, n: 0 });
  r.marks += ok ? "1" : "0";
  r.ms += ms;
  r.n = r.day === day ? r.n + 1 : 1;
  r.day = day;
  if (r.marks.length >= d.size) { r.to = day; app.track("woodpecker-round", { round: d.at + 1, size: d.size, right: right(r) }); }
  save(d);
  logAttempt("puzzle", `woodpecker/${d.at + 1}/${p.id}`, ok, { ms });
}
// A wrong move: counted as missed the first time, and the same position again.
function slip(uci) {
  turn += 1;
  if (!my.scored) score(false);
  if (!my.slip || !my.slip.uci) my.slip = { ply: my.ply, uci };
  my.missed = true;
  my.wrong = { ply: my.ply, uci };
  app.Board.react("bad");
  el("wdp-line").innerHTML = `<span class="bad">${my.again ? "Not this one" : "Missed"}</span> · try again`;
  el("wdp-dock").innerHTML = helpButtons("Show the answer");
  ask(uci);
}
// "I don't see it", or "Show the answer" after a wrong move.
function pass() {
  if (!my || my.told || my.ply % 2) return;
  turn += 1;
  my.missed = true;
  if (!my.scored) score(false);
  if (!my.wrong || my.wrong.ply !== my.ply) my.wrong = null;
  my.slip = { ply: my.ply, uci: my.wrong && my.wrong.uci };
  tell(my.again ? "The answer:" : `<b class="bad">Missed.</b>`);
  answerBoard();
}
// The coach's words on the move at my.ply, with the buttons under it.
function tell(head) {
  my.told = true;
  const answer = my.line[my.ply], words = app.explain(fenNow(), answer, my.me);
  const text = `${head} <b>${esc(core.sanOf(fenNow(), answer))}</b> · ${esc(nameOf(my.p.theme))}. ${esc(words)}`;
  el("wdp-line").innerHTML = `${!my.missed ? "With a hint" : my.again ? "Again" : `<span class="bad">Missed</span>`} · ${esc(nameOf(my.p.theme))}`;
  el("win-say").innerHTML = `${faceImg()}<p>${text}</p>`;
  el("win-say").hidden = false;
  el("wdp-side").innerHTML = `<div class="course-coach routine-say"><div class="course-who"><span class="q-face ai-face">${faceImg()}</span></div><p class="walk-say">${text}</p></div>`;
  el("wdp-page").classList.add("told");
  el("wdp-dock").innerHTML = `<div class="pair wdp-three"><button class="btn quiet" data-wdp="line">Show me</button><button class="btn quiet" data-wdp="again">Again</button><button class="btn" data-wdp="next">Next</button></div>`;
}
const answerBoard = () => app.Board.show({ fen: fenNow(), legal: [], interactive: false, last: lastNow(),
  arrows: [...(my.slip.uci ? [{ uci: my.slip.uci, color: WRONG }] : []), { uci: my.line[my.ply], color: MINE }] });
// The rest of the solution, a move a second, then back to the question.
async function showLine() {
  const me = (turn += 1);
  for (let k = my.ply; k < my.line.length; k++) {
    app.Board.show({ fen: core.fenAfter(my.fen, my.line.slice(0, k + 1)), legal: [], interactive: false, last: squares(my.line[k]) });
    await wait(950);
    if (me !== turn || !el("wdp-side")) return;
  }
  await wait(900);
  if (me === turn && el("wdp-side")) answerBoard();
}
// The page comes back when the round or the day's portion is done.
function forward() {
  const r = my.d.rounds[my.d.at], plan = r.to ? null : dayPlan(my.d);
  if (!plan || plan.mine === plan.share) { page(); window.scrollTo(0, 0); } else solve();
}

function pressed(event) {
  const b = event.target.closest("[data-wdp], [data-wdp-size]");
  if (!b) return;
  if (b.dataset.wdpSize) { size = Number(b.dataset.wdpSize); return page(); }
  ({ all: () => { all = true; page(); }, build: () => start(b), go: solve, hint, pass, line: showLine, again, next: forward,
    back: () => { page(); window.scrollTo(0, 0); }, fresh: () => {} })[b.dataset.wdp]();
}

/** What the first page needs: the board of every theme. */
export async function load() {
  if (!themes.size) themes = new Map((await quest.puzzleThemes()).flatMap((g) => g.tiles).map((t) => [t.key, t]));
}
export function showWoodpecker(deps, straight = false) {
  app = deps;
  all = false;
  app.track("view-woodpecker");
  page();
  // From the home page's Woodpecker side the button goes on with the round at once.
  const d = straight ? drill() : null;
  if (d && !d.over && !(!d.rounds[d.at] && d.at && d.rounds[d.at - 1].to === today())) solve();
}

// ------------------------------------------------------------ the home page's second side
// Sebastian, 2026-12-31: "make the home screen slidable. So then you can slide to the woodpecker section, and then on the
// woodpecker section, I want you to have a chessboard that counts the days", "maybe a chessboard is too big ... it's not as
// many days", "make sure it's still very minimal". So: his picture, the day, a board with a square for every day (a row per
// round, each half as long as the one before; a pawn on a day that is done, today in gold) and one button.
/** The days of the seven rounds: what they took, the goal, or (the round you are in) the days of dayPlan. */
export function dayRows(d) {
  const first = d && d.rounds[0], plan = d && !d.over ? dayPlan(d) : null, rows = [];
  let goal = first && first.to ? lasted(first) : plan ? plan.days : firstDays(250);
  for (let i = 0; i < ROUNDS; i++) {
    if (i) goal = Math.max(1, Math.ceil(goal / 2));
    const r = d && d.rounds[i], spent = r ? lasted(r) : 0, days = r && r.to ? spent : Math.max(goal, spent), full = r && !r.to && plan.mine >= plan.share;
    rows.push({ days, done: r ? (r.to || full ? spent : spent - 1) : 0, today: r && !r.to && !full ? spent - 1 : -1 });
  }
  return rows;
}
export function homeSide() {
  const d = drill(), rows = dayRows(d), wide = rows[0].days > 16 ? 12 : 8;
  let head = "Woodpecker", eye = "", count = "", word = "Start";
  if (d && d.over) { head = "Seven rounds done"; word = "Open"; }
  else if (d) {
    const r = d.rounds[d.at], before = d.rounds[d.at - 1], rest = !r && before && before.to === today();
    const plan = dayPlan(d), full = plan.mine >= plan.share;
    eye = `Round ${d.at + 1} of ${ROUNDS}`;
    count = rest ? "" : full ? `${plan.mine} today` : `${plan.mine} of ${plan.share} today`;
    head = rest ? "Rest today" : dayName(plan);
    word = rest ? "Open" : full ? "Keep going" : r && r.marks.length ? "Go on" : `Start round ${d.at + 1}`;
  }
  let row = 0;
  const board = rows.map((x, i) => {
    const cells = Array.from({ length: x.days }, (_, k) => `<i class="${(row + Math.floor(k / wide) + k) % 2 ? "d" : "l"}${k < x.done ? " done" : ""}${k === x.today ? " now" : ""}"></i>`).join("");
    row += Math.ceil(x.days / wide);
    return `<div class="hw-row" style="--n:${wide}" role="img" aria-label="Round ${i + 1}: ${plural(x.days, "day")}${x.done ? `, ${x.done} done` : ""}">${cells}</div>`;
  }).join("");
  // A few numbers (Sebastian, 2026-12-31: "what rating your puzzles are, how many you got right, how many you got wrong"):
  // of the round you are in, or of the last one when this one has not begun.
  let facts = "";
  if (d) {
    const rating = Math.round(d.list.reduce((n, line) => n + Number(line.split("|")[3]), 0) / d.size / 10) * 10;
    const r = [...d.rounds].reverse().find((x) => x.marks.length), ok = r ? right(r) : 0;
    facts = `<dl class="hw-facts"><div><dt>${rating}</dt><dd>rating</dd></div>${r ? `<div><dt>${ok}</dt><dd>right</dd></div><div><dt>${r.marks.length - ok}</dt><dd>wrong</dd></div>` : ""}</dl>`;
  }
  return `<div class="hw-side"><img class="hw-art" src="art/woodpecker-home.webp?v=20261234e" alt="" width="1080" height="1920"><div class="hw-head">${eye ? `<p class="eyebrow">${eye}</p>` : ""}<h2>${head}</h2>${count ? `<p class="hw-count">${count}</p>` : ""}
      <p class="hw-what">${d ? `${d.size} puzzles` : "One set of puzzles"}, seven rounds, each twice as fast.</p></div>
    <div class="hw-low">${facts}<div class="hw-board${wide > 8 ? " many" : ""}">${board}</div><button class="btn" data-hw="go">${word}</button></div></div>`;
}
