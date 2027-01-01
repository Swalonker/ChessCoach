import { look, onLook } from "./look.js?v=20261234g";
import { SETS } from "./piecesets.js?v=20261234g";

// Piece drawings from python-chess (GPL-3.0), originally by Colin M.L. Burnett.
// The player can choose another set (look.js); the others are in piecesets.js.
//
// Taken apart by how each part is painted. Pieces stand on their own squares and never cover
// each other, so a whole board is drawn part by part: all the white bodies in one path, all the
// dark lines in the next. A small board is about 12 paths that way; piece by piece it was 225
// elements, and a page with a dozen boards kept a phone busy for a third of a second.
// Every path starts with a point ("M22.5 9") and is relative from there.
const SHAPES = {
  b: { black: "M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2zM15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2zM25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z", light: "M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" },
  k: { under: "M22.5 11.63v-5.63M20 8h5", black: "M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4v3.5-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10v7.5z", light: "M32 29.5s8.5-4 6.03-9.65c-3.88-5.85-13.03-1.85-15.53 4.65l.01 2.1-.01-2.1c-2.5-6.5-12.594-10.5-15.503-4.65-2.497 5.65 4.853 9 4.853 9M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" },
  n: { black: "M22 10c10.5 1 16.5 8 16 29l-23 0c0-9 10-6.5 8-21", black2: "M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12 0 0 1.89-1.9 2-3.5-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5l2 0c0 0 .78-1.992 2.5-3 1 0 1 3 1 3", eye: "M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0zM14.933 15.75a.5 1.5 30.001 1 1-.866-.5.5 1.5 30.001 1 1 .866.5z", mane: "M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75 2.25 4.26 3.25 10.31 2.75 20.25l-.05.5 2.25 0 .05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z" },
  p: { blackPawn: "M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38-1.95 1.12-3.28 3.21-3.28 5.62 0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" },
  q: { under: "M11 38.5a35 35 0 0 0 23 0", black: "M4 12a2 2 0 1 0 4 0 2 2 0 1 0 -4 0zM12 9a2 2 0 1 0 4 0 2 2 0 1 0 -4 0zM20.5 8a2 2 0 1 0 4 0 2 2 0 1 0 -4 0zM29 9a2 2 0 1 0 4 0 2 2 0 1 0 -4 0zM37 12a2 2 0 1 0 4 0 2 2 0 1 0 -4 0zM9 26c8.5-1.5 21-1.5 27 0l2.5-12.5-7.5 11.5-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6-.3 14.1-7.5-11.5 2.5 12.5zM9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z", light: "M11 29a35 35 0 0 1 23 0M12.5 31.5h20M11.5 34.5a35 35 0 0 0 22 0M10.5 37.5a35 35 0 0 0 24 0" },
  r: { black: "M9 39h27v-3h-27v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4h-21zM14 29.5v-13h17v13h-17zM14 16.5l-3-2.5h23l-3 2.5h-17zM11 14v-5h4v2h5v-2h5v2h5v-2h4v5h-23z", thin: "M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" },
  B: { white1: "M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2zM15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2zM25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z", over: "M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" },
  K: { under: "M22.5 11.63v-5.63M20 8h5", white0: "M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5", white1: "M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4v3.5-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10v7.5z", over: "M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" },
  N: { white1: "M22 10c10.5 1 16.5 8 16 29l-23 0c0-9 10-6.5 8-21", white2: "M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12 0 0 1.89-1.9 2-3.5-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5l2 0c0 0 .78-1.992 2.5-3 1 0 1 3 1 3", black: "M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0zM14.933 15.75a.5 1.5 30.001 1 1-.866-.5.5 1.5 30.001 1 1 .866.5z" },
  P: { whitePawn: "M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38-1.95 1.12-3.28 3.21-3.28 5.62 0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" },
  Q: { white1: "M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM24.5 7.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z", white2: "M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11v-14l-5.5 13.5-3-15-3 15-5.5-14v14.5l-7-11 2 12zM9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z", over: "M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" },
  R: { white1: "M9 39h27v-3h-27v3zM12 36v-4h21v4h-21zM11 14v-5h4v2h5v-2h5v2h5v-2h4v5", white2: "M34 14l-3 3h-17l-3-3", white3: "M31 17v12.5h-17v-12.5", white4: "M31 29.5l1.5 2.5h-20l1.5-2.5", over: "M11 14h23" },
};

// The parts from the bottom up, and what they have of their own. The rest is on the <svg>.
const PARTS = [
  ["under", 'fill="none"'],                                  // the cross of a king, the foot of the black queen
  ["white0", ""], ["white1", ""], ["white2", ""], ["white3", ""], ["white4", ""],
  ["whitePawn", 'stroke-linejoin="miter"'],
  ["over", 'fill="none"'],                                   // the lines on a white piece
  ["black", 'fill="#000"'], ["black2", 'fill="#000"'],
  ["blackPawn", 'fill="#000" stroke-linejoin="miter"'],
  ["light", 'fill="none" stroke="#fff"'], ["thin", 'fill="none" stroke="#fff" stroke-width="1"'],
  ["eye", 'fill="#ececec" stroke="#ececec"'], ["mane", 'fill="#ececec" stroke="none"'],
];
const PAINT = 'fill="#fff" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd"';
// The same drawings in the colours of a wooden set.
const WOOD = { "#000": "#5f3118", "#fff": "#e2b67f", "#ececec": "#e2b67f" };
Object.assign(SETS, {
  classic: { shapes: SHAPES, parts: PARTS, paint: PAINT },
  wood: {
    shapes: SHAPES,
    parts: PARTS.map(([part, own]) => [part, own.replace(/#\w+/g, (c) => WOOD[c]) + (/^black/.test(part) ? ' stroke="#2b1208"' : "")]),
    paint: PAINT.replace("#fff", "#f6e0b0").replace("#000", "#4b2a12"),
  },
});

const paths = (set, at) => set.parts.filter(([part]) => at[part]).map(([part, own]) => `<path${own && " " + own} d="${at[part]}"/>`).join("");
/** One piece of a set on its own. */
export const drawPiece = (id, ch) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" ${SETS[id].paint}>${paths(SETS[id], SETS[id].shapes[ch])}</svg>`;

/** The pieces of the chosen set: PIECES.K the white king, PIECES.k the black one. */
export const PIECES = {};
let set = SETS.classic;
function usePieces(id) {
  set = SETS[id];
  for (const ch in SHAPES) PIECES[ch] = drawPiece(id, ch);
}
usePieces(look.pieces);

// Another set: every piece and every small board on the page is drawn again, wherever it stands.
onLook((before) => {
  if (before.pieces === look.pieces) return;
  const read = document.createElement("template"), old = new Map(), colour = /fill="(.*?)"/.exec(set.paint)[1];
  for (const ch in PIECES) { read.innerHTML = PIECES[ch]; old.set(read.content.firstChild.innerHTML, ch); }
  usePieces(look.pieces);
  for (const el of document.querySelectorAll(".mini-board.still[data-b]")) {
    const [fen, side, last] = el.dataset.b.split(" ");
    read.innerHTML = stillBoard(fen, side, last.match(/../g));
    el.replaceChildren(...read.content.firstChild.childNodes);
  }
  for (const el of document.querySelectorAll('svg[viewBox="0 0 45 45"]')) {
    const ch = el.getAttribute("fill") === colour && !el.closest("[data-own-pieces]") && old.get(el.innerHTML);
    if (!ch) continue;
    read.innerHTML = PIECES[ch];
    const now = read.content.firstChild;
    el.removeAttribute("shape-rendering");
    for (const { name, value } of now.attributes) if (name !== "xmlns") el.setAttribute(name, value);
    el.innerHTML = now.innerHTML;
  }
});

const square = (col, row) => `M${45 * col} ${45 * row}h45v45h-45z`;
const DARK = Array.from({ length: 64 }, (_, i) => ((i + (i >> 3)) % 2 ? square(i % 8, i >> 3) : "")).join("");
const near = (n) => Math.round(n * 1000) / 1000;

/** A small board that stands still, seen from `side`; `last` are the squares of the last move. */
export function stillBoard(fen, side, last) {
  const flipped = side === "b", at = {};
  fen.split(" ")[0].split("/").forEach((line, r) => {
    let c = 0;
    for (const ch of line) {
      if (ch >= "1" && ch <= "8") { c += Number(ch); continue; }
      const x = 45 * (flipped ? 7 - c : c), y = 45 * (flipped ? 7 - r : r);
      for (const part in set.shapes[ch]) at[part] = (at[part] || "") + set.shapes[ch][part].replace(/M(-?[\d.]+) ?(-?[\d.]+)/g, (_, a, b) => `M${near(Number(a) + x)} ${near(Number(b) + y)}`);
      c += 1;
    }
  });
  const lit = [...new Set(last || [])].map((sq) => {
    const c = sq.charCodeAt(0) - 97, r = 8 - Number(sq[1]);
    return square(flipped ? 7 - c : c, flipped ? 7 - r : r);
  }).join("");
  return `<div class="mini-board still" data-b="${fen.split(" ")[0]} ${flipped ? "b" : "w"} ${(last || []).join("")}"><svg viewBox="0 0 360 360" ${set.paint}><path class="dark" d="${DARK}"/>${lit && `<path class="last" d="${lit}"/>`}${paths(set, at)}</svg></div>`;
}

// An arrow on a small board (an 8 by 8 drawing laid over it).
export function miniArrow(uci, color, flipped, dashed = false) {
  const at = (sq) => { const f = "abcdefgh".indexOf(sq[0]), r = Number(sq[1]); return [(flipped ? 7 - f : f) + 0.5, (flipped ? r - 1 : 8 - r) + 0.5]; };
  const [x1, y1] = at(uci.slice(0, 2)), [x2, y2] = at(uci.slice(2, 4));
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const bx = x2 - ux * 0.42, by = y2 - uy * 0.42, w = 0.26;       // where the head starts
  const p = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`;
  return `<g fill="${color}" stroke="none" opacity="0.92"><path d="M${p(x1 + ux * 0.3, y1 + uy * 0.3)} L${p(bx, by)}" stroke="${color}" stroke-width="0.17" ${dashed ? 'stroke-dasharray="0.3 0.2"' : 'stroke-linecap="round"'}/>
    <path d="M${p(x2, y2)} L${p(bx - uy * w, by + ux * w)} L${p(bx + uy * w, by - ux * w)} Z"/></g>`;
}

/**
 * Small boards side by side with a word under each: what the end of a session, a lesson, a quiz or a game leaves to look at.
 * A picture is { fen, side, last, marks: [{ uci or square, color, dashed }], word } (word: html); with `act` (attributes)
 * it is a button. `talk`: the words are sentences.
 */
export function boardRow(pics, talk = false) {
  const mark = (m, flipped) => {
    if (m.uci) return miniArrow(m.uci, m.color, flipped, m.dashed);
    const f = "abcdefgh".indexOf(m.square[0]), r = Number(m.square[1]);
    return `<circle cx="${(flipped ? 7 - f : f) + 0.5}" cy="${(flipped ? r - 1 : 8 - r) + 0.5}" r="0.42" fill="none" stroke="${m.color}" stroke-width="0.12"/>`;
  };
  // Four stand two by two on a phone and in one row on a computer; otherwise three in a row at most.
  const n = pics.length, few = Math.min(3, n), narrow = talk || n === 4 ? Math.min(2, n) : few;
  return n ? `<div class="board-row${talk ? " talk" : ""}${talk && n === 1 ? " one" : ""}" style="--n:${narrow};--wide:${n === 4 ? 4 : few}">${pics.map(({ fen, side, last, marks = [], word, act }) => `<${act ? `button ${act}` : "figure"}>
      <span class="tree-board">${stillBoard(fen, side, last)}<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${marks.map((m) => mark(m, side === "b")).join("")}</svg></span>
      ${act ? `<span class="board-word">${word}</span></button>` : `<figcaption>${word}</figcaption></figure>`}`).join("")}</div>` : "";
}

/** Opening names come from Lichess in American spelling; the site writes British English. */
export const british = (name) => String(name ?? "").replace(/\bDefense\b/g, "Defence");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A day as people write it: "27 Dec", with the year when it is not this one. `when`: the date of a game ("2026-12-27") or a time in ms. */
export function dayText(when) {
  const at = typeof when === "number" ? new Date(when) : null;
  const [year, month, day] = at ? [at.getFullYear(), at.getMonth() + 1, at.getDate()] : (/^(\d{4})\D(\d\d)\D(\d\d)/.exec(when || "") || []).slice(1).map(Number);
  return MONTHS[month - 1] ? `${day} ${MONTHS[month - 1]}${year === new Date().getFullYear() ? "" : ` ${year}`}` : "";
}
