// The Lichess side of the Puzzles page (Sebastian, 2026-12-23: "include your puzzles
// from your games, but also put in all of the other ones from Lichess"): a board for
// every theme, and puzzles that keep coming at a level of your own.
//
// The boards are puzzles/themes.json and the puzzles the packs beside it, both made by
// tools/build_lichess_packs.py. Your puzzle rating moves with the first try at each
// puzzle and picks the next one. Once the packs near your level are used up, fresh
// puzzles come from Lichess itself.
//
// app.js draws the page and plays the puzzles (showTactic); it passes `deps`:
//   stillBoard(fen, side, last)  a small board
//   start                        your rating for the first puzzle, or null
//   live(angle, rating)          puzzles straight from Lichess, ready to play

import { Chess } from "./chess.js?v=20261234f";
import * as quest from "./quest.js?v=20261234f";
import { tiles } from "./learnpath.js?v=20261234f";
import { logAttempt } from "./traininglog.js?v=20261234f";

// { r: your puzzle rating, n: puzzles it is based on, by: -1 easier | 0 | 1 harder,
//   tab: the group that is open, sets: { fork: [solved first time, played] } }
const KEY = "chess-coach.lichess-puzzles";
export const MIXED = "mixed";
const MIXED_PACKS = [MIXED, "mixed-b", "mixed-c"];
const START = 1000, LOWEST = 500, HIGHEST = 2900;
const STEP = 200;             // how far "Easier" and "Harder" are from your level
const NEAR = 40;              // the next puzzle is one of the 40 nearest to your level
const MARKS = 8;              // results shown above the board
const YOURS = 0.4;            // how often a run with puzzles from your own games gives one of those
const KEY_MOVE = "#2e9e5b", HITS = "#c94f4f";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { return {}; }
}
function write(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { /* this visit only */ }
}

// ------------------------------------------------------------ the sets
let groups = [], held = 0;
export async function load() {
  if (groups.length) return;
  const [themes, index] = await Promise.all([quest.puzzleThemes(), quest.packIndex()]);
  held = index.puzzles || 0;
  groups = themes;
}
const slug = (name) => name.normalize("NFD").replace(/[^a-zA-Z0-9]+/g, (c) => (/^['’\u0300-\u036f]+$/.test(c) ? "" : "-")).toLowerCase().replace(/^-|-$/g, "");
const allSets = () => groups.flatMap((g) => g.tiles);
/** A set by its key ("Queens_Gambit") or its address ("queens-gambit"): { key, name, … }, or null. */
export const find = (id) => (id === MIXED ? { key: MIXED, name: "Mixed" } : allSets().find((t) => t.key === id || slug(t.name) === id) || null);
/** How many different puzzles there are, in thousands: "213,000". */
export const total = () => (Math.floor(held / 1000) * 1000).toLocaleString("en-US");

// ---------------------------------------------------------- your level
export const level = (deps) => read().r || deps.start || START;
export const difficulty = () => read().by || 0;
export function setDifficulty(by) {
  write({ ...read(), by });
  waiting.clear();
}
// The first puzzles move your rating a lot, most of all when nothing was known about you; later ones a little.
// A solved puzzle gives half of what a missed one takes (Sebastian, 2026-12-31: "make it harder to progress in
// puzzles because I'm at a rating and I'm failing most"): your level settles where you solve about two of three,
// not one of two. And while you miss nearly all of them (4 of the last 5), a miss takes double, so a level that
// is too high comes down fast. `last` in the state: the latest results, "1" solved first time, "0" missed.
const GAIN = 0.5, RECENT = 5, MOSTLY_MISSED = 4;
function rate(deps, puzzle, clean) {
  const s = read(), mine = level(deps), n = s.n || 0;
  const expected = 1 / (1 + 10 ** (((puzzle.rating || mine) - mine) / 400));
  const step = Math.max(24, (deps.start ? 60 : 100) - 4 * n);
  const last = (String(s.last || "") + (clean ? "1" : "0")).slice(-RECENT);
  const sinking = !clean && last.split("0").length - 1 >= MOSTLY_MISSED;
  const move = clean ? step * GAIN * (1 - expected) : -step * (sinking ? 2 : 1) * expected;
  const r = Math.max(LOWEST, Math.min(HIGHEST, Math.round(mine + move)));
  write({ ...s, r, n: n + 1, last });
  return r - mine;
}
function count(key, clean) {
  const s = read(), sets = s.sets || {}, [solved, played] = sets[key] || [0, 0];
  write({ ...s, sets: { ...sets, [key]: [solved + (clean ? 1 : 0), played + 1] } });
}

// ----------------------------------------------------- the next puzzle
// A pack's puzzle as showTactic plays it: the position after the opponent's last move.
function playable(p) {
  const board = new Chess(p.fen), first = p.moves[0];
  const move = board.move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] });
  return { id: p.id, fen: board.fen(), me: board.turn(), solution: p.moves.slice(1), last: first, lastSan: move.san, rating: p.rating,
    themes: p.themes, lead: { frames: quest.leadFrames(p.fen, p.before), moves: [first] } };
}

async function pick(set, want, deps) {
  const seen = new Set(quest.seenIds());
  const nearest = (list) => {
    const fresh = list.filter((p) => !seen.has(p.id)).sort((a, b) => Math.abs(a.rating - want) - Math.abs(b.rating - want));
    // The very first one is the same for everybody: its page comes with that board (tools/build_site.mjs).
    return fresh[seen.size ? Math.floor(Math.random() * Math.min(NEAR, fresh.length)) : 0] || null;
  };
  const fromPacks = async (levels) => {
    for (const n of levels) for (const pack of set.key === MIXED ? MIXED_PACKS : [set.key]) {
      try {
        const p = nearest(await quest.packPuzzles(pack, n));
        if (p) return playable(p);
      } catch (err) { /* that pack did not load: the next one, or Lichess */ }
    }
    return null;
  };
  const levels = quest.levelsAround(quest.packForRating(want));
  const near = await fromPacks(levels.slice(0, 3));
  if (near) return near;
  // You have had all of those: Lichess has millions more.
  let live = [];
  try { live = await deps.live(set.key === MIXED ? "mix" : set.angle || set.key, want); } catch (err) { live = []; }
  const other = nearest(live) || await fromPacks(levels.slice(3));
  if (other || !seen.size) return other;
  seen.clear();                                   // nothing new anywhere: again from the start
  return fromPacks(levels);
}

// The puzzle each set shows next. It waits until you have played it, so the board
// on the page is the one you get, and a puzzle you left comes back.
const waiting = new Map();
export async function upNext(id, deps) {
  const set = find(id);
  if (!set) return null;
  if (!waiting.has(set.key)) {
    const p = await pick(set, level(deps) + STEP * difficulty(), deps);
    if (!p) return null;
    waiting.set(set.key, p);
  }
  return waiting.get(set.key);
}

// ------------------------------------------------------------- the run
/**
 * Puzzles of one set, or of all of them mixed, that keep coming: a run for showTactic.
 * `yours`: puzzles from your own games on the same thing, ready to play. They come in between at random and never
 * first (Sebastian, 2026-12-25: "do some ones from Lichess and then do some ones that you had", "but do it random").
 * `feed` is what makes it go on: strip(run) is the line above the board, missed(run, puzzle) scores a first
 * wrong try at once, done(run, puzzle, clean) scores a puzzle solved first time and gets the next one, more(run) adds it.
 */
export async function run(id, deps, yours = []) {
  const set = find(id), first = set && await upNext(set.key, deps);
  if (!first) return null;
  const mine = yours.slice();
  const following = () => (mine.length && Math.random() < YOURS ? Promise.resolve(mine.shift()) : upNext(set.key, deps));
  let coming = null, step = 0, scored = null;
  const score = (puzzle, clean) => {
    scored = puzzle.id;
    step = rate(deps, puzzle, clean);
    count(set.key, clean);
    quest.markSeen([puzzle.id]);
    logAttempt("puzzle", `lichess/${set.key}/${puzzle.id}`, clean);
    waiting.delete(set.key);
  };
  const feed = {
    slug: set.key === MIXED ? MIXED : slug(set.name),
    title: set.key === MIXED ? "Mixed puzzles" : set.name,
    strip: (now) => {
      const shown = now.results.slice(-MARKS), open = now.results.length <= now.pos;
      const solved = now.results.filter((r) => r.clean).length;
      return `<div class="run-strip">
        <button class="run-back" id="run-back">&#8249; ${esc(now.back ? now.back.name : "Puzzles")}</button>
        <span class="run-marks" role="img" aria-label="${solved} of ${now.results.length} solved first time">${shown.map((r) => `<i class="${r.clean ? "ok" : "no"}"></i>`).join("")}${open ? `<i class="now"></i>` : ""}</span>
        <span class="run-level" aria-label="Your level"><b>${level(deps)}</b>${open || !step ? "" : ` <em class="${step > 0 ? "up" : "down"}">${step > 0 ? "+" : "&minus;"}${Math.abs(step)}</em>`}</span>
      </div>`;
    },
    // The first wrong try (or "Show me the move") counts at once: leaving the puzzle does not save your level.
    missed: (now, puzzle) => {
      if (puzzle.own || scored === puzzle.id) return;
      score(puzzle, false);
    },
    done: (now, puzzle, clean) => {
      if (puzzle.own) {                             // it has no rating, so your level stays
        step = 0;
        deps.tried(puzzle.id, clean);
        coming = following();
        return;
      }
      if (scored !== puzzle.id) score(puzzle, clean);
      coming = following();
    },
    more: async (now) => {
      const next = await (coming || following()).catch(() => null);
      coming = null;
      if (next) now.puzzles.push(next);
      return Boolean(next);
    },
    // What a mixed puzzle was about: each opens a run of its own.
    themes: (puzzle) => (set.key === MIXED && !puzzle.own
      ? allSets().filter((t) => (puzzle.themes || []).includes(t.key) && !/^(opening|middlegame|endgame|master|superGM|veryLong)$/.test(t.key)).slice(0, 4) : []),
  };
  return { angle: set.key, name: set.name, puzzles: [first], pos: 0, results: [], feed };
}

// ------------------------------------------------------------ the page
/** The switch under your level: puzzles below it, at it or above it. */
export const levelHtml = () => [[-1, "Easier"], [0, "Normal"], [1, "Harder"]].map(([by, name]) =>
  `<button class="plan-chip${difficulty() === by ? " on" : ""}" data-pz-by="${by}" aria-pressed="${difficulty() === by}">${name}</button>`).join("");

// An arrow that reads on a board the size of a stamp (viewBox 0 0 8 8).
function arrow(uci, colour, flipped) {
  const at = (sq) => { const f = "abcdefgh".indexOf(sq[0]), r = Number(sq[1]); return [(flipped ? 7 - f : f) + 0.5, (flipped ? r - 1 : 8 - r) + 0.5]; };
  const [x1, y1] = at(uci.slice(0, 2)), [x2, y2] = at(uci.slice(2, 4)), len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const point = (along, aside) => `${(x2 - ux * along - uy * aside).toFixed(2)},${(y2 - uy * along + ux * aside).toFixed(2)}`;
  return `<g fill="${colour}" stroke="${colour}"><path d="M${(x1 + ux * 0.2).toFixed(2)},${(y1 + uy * 0.2).toFixed(2)} L${point(0.6, 0)}" stroke-width="0.3" stroke-linecap="round"/><path d="M${point(0, 0)} L${point(0.72, 0.42)} L${point(0.72, -0.42)} Z" stroke="none"/></g>`;
}
// A theme's board has its key move in green and what that hits in red; an opening's its last move.
function picture(tile, group, deps) {
  const side = tile.black ? "b" : "w";
  if (group.id === "openings") return deps.stillBoard(tile.fen, side, [tile.move.slice(0, 2), tile.move.slice(2, 4)]);
  return board(deps, tile.fen, side, [...(tile.hits || []).map((u) => [u, HITS]), [tile.move, KEY_MOVE]]);
}
/** The board that stands for a theme, by its key. */
export const themePic = (key, deps) => { const group = groups.find((g) => g.tiles.some((t) => t.key === key)); return picture(group.tiles.find((t) => t.key === key), group, deps); };
const board = (deps, fen, side, arrows) => `${deps.stillBoard(fen, side)}<svg class="mini-arrows" viewBox="0 0 8 8">${arrows.map(([u, c]) => arrow(u, c, side === "b")).join("")}</svg>`;
/** A position of yours with the move you played in red. */
export const slipBoard = (deps, fen, side, uci) => board(deps, fen, side, [[uci, HITS]]);

/**
 * The boards under a row of tabs, drawn into `box`: "Your games" (`mine`: tiles of your own
 * weak spots, { id, name, pic, tag }) and the groups of Lichess. onPick(id) when one is tapped.
 */
export function drawSets(box, mine, deps, onPick) {
  const tabs = [...(mine.length ? [{ id: "mine", name: "Your games" }] : []), ...groups];
  const wanted = read().tab, at = tabs.find((t) => t.id === wanted) || groups[0];
  const sets = read().sets || {};
  const list = at.id === "mine" ? mine : at.tiles.map((t) => ({ id: t.key, name: t.name, pic: picture(t, at, deps),
    tag: sets[t.key] ? `${sets[t.key][0]} of ${sets[t.key][1]}` : "" }));
  box.innerHTML = `<div class="pz-tabs">${tabs.map((t) => `<button class="side-pick${t === at ? " on" : ""}" data-pz-tab="${esc(t.id)}" aria-pressed="${t === at}">${esc(t.name)}</button>`).join("")}</div>${tiles(list)}`;
  for (const b of box.querySelectorAll("[data-pz-tab]")) b.onclick = () => {
    write({ ...read(), tab: b.dataset.pzTab });
    drawSets(box, mine, deps, onPick);
    box.querySelector(`[data-pz-tab="${b.dataset.pzTab}"]`).focus({ preventScroll: true });
  };
  for (const b of box.querySelectorAll("[data-path-pick]")) b.onclick = () => onPick(b.dataset.pathPick);
}
