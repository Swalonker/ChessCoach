// The move tree: the moves played so far as a trunk, then a fork with the book moves from
// here (Sebastian, 2026-12-21: "a tree from all the positions which leads to the next move").
// It stands above the Analysis board (board.js) and above the board of the Openings page
// (openpath.js; Sebastian, 2026-12-29: "with the analysis board, you have the tree ... move the
// tree to the opening as well").
//
// The book is courses/openings.json, built by tools/build_board.mjs: the named positions of the
// Lichess list and the moves of the courses. A position counts however it was reached.

import * as core from "./core.js?v=20261233e";
import { Position } from "./position.js?v=20261233e";
import { british } from "./pieces.js?v=20261233e";

const V = "20261233e";
export const ROW = 26, GAP = 4;            // a fork row and the space between two, in px (as in style.css)

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// The same hash as tools/build_board.mjs: keep the two equal.
function hash(text) {
  let x = 0x811c9dc5, y = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    x = Math.imul(x ^ c, 0x01000193) >>> 0;
    y = Math.imul(y ^ c, 0x5bd1e995) >>> 0;
    y ^= y >>> 13;
  }
  return x.toString(36) + "." + (y >>> 8).toString(36);
}
export const keyOf = (fen) => hash(fen.split(" ").slice(0, 3).join(" "));

let data = null;      // Promise of courses/openings.json
export function loadBook() {
  if (!data) data = fetch(new URL(`./courses/openings.json?v=${V}`, import.meta.url))
    .then((res) => { if (!res.ok) throw new Error(`openings: ${res.status}`); return res.json(); })
    .catch((err) => { data = null; throw err; });
  return data;
}

export const weightOf = (p) => (Array.isArray(p) ? p[0] : p || 0);

/** The latest named position among `fens` (the first position, then the one after each move): { eco, name, at } or null. */
export function namedAt(d, fens) {
  for (let k = fens.length - 1; k >= 0; k--) {
    const p = d.p[keyOf(fens[k])];
    if (Array.isArray(p)) return { eco: p[1], name: p[2], at: k };
  }
  return null;
}

/** Book moves from here, most played first: [{uci, san, name, full, w}]. `current` = namedAt(): a name says only what is new. */
export function bookMoves(d, fen, current, max = 4) {
  const out = [], notes = d.m[keyOf(fen)] || [];
  for (const uci of core.legalMoves(fen)) {
    const m = new Position(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const p = d.p[keyOf(m.after)];
    const inCourse = notes.some((x) => x[0] === uci);
    const w = weightOf(p) + (inCourse ? 1 : 0);
    if (!w) continue;
    let name = Array.isArray(p) ? p[2] : "";
    // Only the part that is new: "English Attack", not "Sicilian Defense: Najdorf Variation, English Attack".
    if (name && current && name === current.name) name = "";
    else if (name && current && name.startsWith(current.name + ", ")) name = name.slice(current.name.length + 2);
    else if (name && current && name.split(":")[0] === current.name.split(":")[0]) name = name.split(":").slice(1).join(":").trim();
    out.push({ uci, san: m.san, name, full: Array.isArray(p) ? p[2] : "", w });
  }
  return out.sort((x, y) => y.w - x.w).slice(0, max);
}

/** A move with its number, as it is written from `fen`: "3.Bb5", "3...a6". */
export const numbered = (fen, san) => `${fen.split(" ")[5]}${fen.split(" ")[1] === "w" ? "." : "..."}${san}`;

/**
 * The tree as html. fen: the position on the board, moves: [{san, fen}] (fen = the position after the move), at: how many of them are
 * played, opts: the fork [{uci, san, name, guide, engine, ahead}], most: its rows; more stand behind
 * "+N more" unless `wide`. `folded`: only the trunk. The buttons carry data-at (a move of the trunk),
 * data-uci (a move of the fork), data-more, data-less and data-fold.
 */
export function treeHtml({ fen, moves, at, opts, most, wide = false, folded = false }) {
  const trunk = [`<button class="an-node root${at ? "" : " current"}" data-at="0" aria-label="Start"></button>`];
  moves.slice(0, at).forEach((m, i) => {
    const white = m.fen.split(" ")[1] === "b";
    const n = Number(m.fen.split(" ")[5]) - (white ? 0 : 1);
    trunk.push(`<button class="an-node${i + 1 === at ? " current" : ""}" data-at="${i + 1}">${esc(white ? `${n}.${m.san}` : i ? m.san : `${n}...${m.san}`)}</button>`);
  });
  if (folded) opts = [];
  const open = wide && opts.length > most;
  const extra = wide || opts.length <= most ? 0 : opts.length - (most - 1);
  if (extra) {
    // The picked opening's move and the move you played before stay in sight.
    const keep = (m) => m.guide || m.ahead;
    opts = [...opts.filter(keep), ...opts.filter((m) => !keep(m))].slice(0, most - 1);
  }
  const rows = opts.length + (extra ? 1 : 0);
  const height = rows * ROW + Math.max(0, rows - 1) * GAP;
  const y = (i) => i * (ROW + GAP) + ROW / 2;
  const twigs = Array.from({ length: rows }, (_, i) => `<path d="M0 ${height / 2}C11 ${height / 2} 11 ${y(i)} 22 ${y(i)}"/>`).join("");
  const fork = rows ? `<svg class="an-twigs" width="22" height="${height}" viewBox="0 0 22 ${height}" preserveAspectRatio="none" aria-hidden="true">${twigs}</svg>
    <div class="an-fork">${opts.map((m) => `<button class="an-opt${m.guide ? " guide" : ""}${m.engine ? " engine" : ""}${m.ahead ? " ahead" : ""}" data-uci="${m.uci}"><b>${esc(numbered(fen, m.san))}</b>${m.name ? `<span>${esc(british(m.name))}</span>` : ""}</button>`).join("")}${extra ? `<button class="an-opt more" data-more="1"><span>+${extra} more</span></button>` : ""}</div>` : "";
  const less = open ? `<button class="an-opt more an-less" data-less="1"><span>Show less</span></button>` : "";
  return { rows, html: `<button class="an-fold" data-fold="1" aria-expanded="${!folded}" aria-label="${folded ? "Show the next moves" : "Hide the next moves"}">${folded ? "▸" : "▾"}</button>
    <div class="an-trunk">${trunk.join("")}</div>${fork}${less}` };
}
