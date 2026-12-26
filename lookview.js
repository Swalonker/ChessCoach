// "Board and pieces" (Options): a window where you see every choice on a small board that stays in
// view. What you pick holds at once, on the page behind it too (look.js).
import { BOARDS, HANDS, MOTIONS, PIECE_SETS, SPEEDS, choose, look, onLook } from "./look.js?v=20261230a";
import { clearFx, showMoves } from "./movefx.js?v=20261230a";
import { PIECES, drawPiece } from "./pieces.js?v=20261230a";

// The small board: four ranks. Each kind of piece takes something once.
const ROWS = 4, START = { a4: "r", b3: "p", c1: "N", c4: "k", d2: "p", d4: "n", e1: "K", f1: "B", g3: "b", h1: "R", h4: "q", e4: "p", a1: "Q" };
const SHOW = [["h1", "h4"], ["c1", "b3"], ["f1", "g2"], ["g2", "e4"], ["a1", "a4"], ["e1", "d2"]];
const FILES = "abcdefgh", xy = (sq) => [FILES.indexOf(sq[0]), ROWS - Number(sq[1])];
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const line = (body) => `<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const MOTION_SIGNS = {
  slide: line('<path d="M7 22h27M27 14l8 8-8 8"/>'),
  anime: line('<path d="M5 22h19" stroke="#59d2ff" stroke-width="7"/><path d="M5 22h20" stroke="#fff" stroke-width="2.5"/><path d="M33 7l1.5 9 7-3.5-4 7.5 5 4-7 1.5 1 9-6-6-6 5 1-8-5-2.5 6-4-2.5-8 6 4z" fill="#ffd34d" stroke="#ff8a2b" stroke-width="1.5"/>'),
  alive: line('<path d="M6 34c5-28 24-28 30-3M29 27l7 5 3-8"/><path d="M4 39h9M31 39h9" stroke="#cfa85a"/>'),
  blade: line('<path d="M8 36L36 8" stroke="#fff" stroke-width="3"/><path d="M12 14a10 10 0 0 1 14-3M32 30a10 10 0 0 1-14 3"/>'),
  arcade: line('<path d="M19 19h7v7h-7zM8 9h5v5H8zM31 7h5v5h-5zM6 30h5v5H6zM33 31h5v5h-5zM20 5h4v4h-4zM20 36h4v4h-4z" fill="#ffe14d" stroke="none"/>'),
  none: line('<circle cx="22" cy="22" r="13"/><path d="M13 31L31 13"/>'),
};
const hand = (body) => `<svg viewBox="0 0 66 44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h20v20H3zM43 12h20v20H43z" stroke="#a99a88"/>${body}</svg>`;
const TAPS = '<circle cx="13" cy="22" r="4" fill="#cfa85a" stroke="none"/><circle cx="53" cy="22" r="4" fill="#cfa85a" stroke="none"/><circle cx="53" cy="22" r="8" stroke="#cfa85a"/>';
const HAND_SIGNS = { both: hand(`${TAPS}<path d="M13 22c10-16 27-17 35-7M48 7v8h-8"/>`), tap: hand(TAPS), drag: hand('<path d="M13 22h36M42 15l7 7-7 7"/>') };

const picks = (key, list, n, name, kind, inside) => `<h3 id="look-${key}">${name}</h3><div class="look-row" role="radiogroup" aria-labelledby="look-${key}" style="--n:${n}">
  ${list.map(([id, label]) => `<button type="button" role="radio" class="${kind}" data-key="${key}" data-id="${id}"${key === "board" ? ` data-squares="${id}"` : ""}>${inside(id)}<span>${label}</span></button>`).join("")}</div>`;
const tick = (key, label) => `<label class="option"><input type="checkbox" data-tick="${key}"><span><strong>${label}</strong></span></label>`;

let box = null, board = null, position = {}, playing = 0;

function draw() {
  board.innerHTML = Array.from({ length: 8 * ROWS }, (_, i) => {
    const row = i >> 3, col = i % 8, sq = FILES[col] + (ROWS - row);
    return `<div class="sq ${(row + col + 1) % 2 ? "dark" : "light"}" data-sq="${sq}">${row === ROWS - 1 ? `<span class="coord file">${FILES[col]}</span>` : ""}${position[sq] ? `<div class="piece">${PIECES[position[sq]]}</div>` : ""}</div>`;
  }).join("");
}
function rest() {
  clearTimeout(playing);
  clearFx(box.querySelector(".look-wrap"));
  position = { ...START };
  draw();
}
// Every kind of piece shows what it does, once.
function play() {
  rest();
  if (look.motion === "none" || calm()) return;
  let at = 0;
  const next = () => {
    if (!box) return;
    if (at === SHOW.length) return void (playing = setTimeout(rest, 900));
    const [from, to] = SHOW[at++], symbol = position[from], taken = position[to] ? { at: xy(to), symbol: position[to] } : null;
    position[to] = symbol;
    delete position[from];
    draw();
    showMoves({ wrap: box.querySelector(".look-wrap"), size: [8, ROWS], moves: [{ el: board.querySelector(`[data-sq="${to}"] .piece`), from: xy(from), to: xy(to), symbol }], taken });
    playing = setTimeout(next, look.speed === "slow" ? 1350 : 900);
  };
  playing = setTimeout(next, 250);
}
function mark() {
  for (const el of box.querySelectorAll("[data-key]")) {
    const on = look[el.dataset.key] === el.dataset.id;
    el.setAttribute("aria-checked", String(on));
    el.tabIndex = on ? 0 : -1;
  }
  for (const el of box.querySelectorAll("[data-tick]")) el.checked = look[el.dataset.tick];
}
onLook(() => { if (box) { mark(); draw(); } });

export function showLook() {
  if (box) return;
  const el = document.createElement("dialog");
  box = el;
  el.className = "card window look";
  el.setAttribute("aria-labelledby", "look-name");
  el.innerHTML = `<div class="look-top"><div class="look-head"><h2 id="look-name">Board and pieces</h2><button type="button" class="btn" data-done>Done</button></div>
      <button type="button" class="look-wrap" aria-label="Play the animation again"><div class="look-board" data-own-pieces></div></button></div>
    ${picks("board", BOARDS, 4, "Board", "look-swatch", () => "<i></i>")}
    ${picks("pieces", PIECE_SETS, 4, "Pieces", "look-set", (id) => `<i data-own-pieces><b>${drawPiece(id, "N")}</b><b>${drawPiece(id, "q")}</b></i>`)}
    ${picks("motion", MOTIONS, 3, "Animation", "look-motion", (id) => MOTION_SIGNS[id])}
    ${picks("speed", SPEEDS, 3, "Speed", "look-speed", () => "")}
    ${picks("hand", HANDS, 3, "How you move", "look-hand", (id) => HAND_SIGNS[id])}
    <div class="look-more">${tick("dots", "Show where a piece can go")}${tick("last", "Show the last move")}${tick("coords", "Letters and numbers")}${tick("sound", "Sound of the pieces")}</div>`;
  board = el.querySelector(".look-board");
  document.body.append(el);
  const close = () => { if (el.close) el.close(); else el.onclose(); };
  el.onclick = (event) => {
    if (event.target === el || event.target.closest("[data-done]")) return close();
    if (event.target.closest(".look-wrap")) return play();
    const pick = event.target.closest("[data-key]");
    if (!pick) return;
    choose(pick.dataset.key, pick.dataset.id);
    if (pick.dataset.key === "motion" || pick.dataset.key === "speed") play();
  };
  el.onchange = (event) => { const key = event.target.dataset.tick; if (key) choose(key, event.target.checked); };
  // The arrow keys go from one choice to the next, as between radio buttons.
  el.onkeydown = (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key], here = event.target.closest("[data-key]");
    if (!step || !here) return;
    const row = [...here.parentNode.children], to = row[(row.indexOf(here) + step + row.length) % row.length];
    event.preventDefault();
    to.focus();
    to.click();
  };
  el.onclose = () => { clearTimeout(playing); el.remove(); box = null; };
  mark();
  rest();
  if (el.showModal) el.showModal(); else { el.setAttribute("open", ""); el.classList.add("old"); }       // Safari before 15.4
}
