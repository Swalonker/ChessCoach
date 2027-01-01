// Profile > Appearance: the board's colours, the pieces, what is marked on the board, how fast the
// pieces go, and your coach. A small board on top shows every choice; what you pick holds at once,
// everywhere on the site (look.js).
import { BOARDS, MARKS, PIECE_SETS, SLIDE, SPEEDS, choose, look, onLook } from "./look.js?v=20261234f";
import { PIECES, drawPiece } from "./pieces.js?v=20261234f";
import { drawPicker } from "./coaches.js?v=20261234f";

// The small board: four ranks, a move just played (g1 to f3) and a bishop in the hand with the squares it can go to.
const ROWS = 4, START = { a4: "r", c4: "k", d4: "n", h4: "q", b3: "p", e3: "p", f3: "N", a1: "Q", c1: "B", e1: "K", h1: "R" };
const LAST = ["g1", "f3"], HELD = "c1", GOALS = ["b2", "a3", "d2"];
const FILES = "abcdefgh";
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const picks = (key, list, n, name, kind, inside) => `<h3 id="look-${key}">${name}</h3><div class="look-row" role="radiogroup" aria-labelledby="look-${key}" style="--n:${n}">
  ${list.map(([id, label]) => `<button type="button" role="radio" class="${kind}" data-key="${key}" data-id="${id}"${key === "board" ? ` data-squares="${id}"` : ""}${key === "mark" ? ` data-mark="${id}"` : ""}>${inside(id)}<span>${label}</span></button>`).join("")}</div>`;
const tick = (key, label) => `<label class="set-row"><span class="set-say"><b>${label}</b></span><input type="checkbox" role="switch" class="set-switch" data-tick="${key}" value="on"${look[key] ? " checked" : ""}></label>`;

let host = null;

function draw() {
  host.querySelector(".look-board").innerHTML = Array.from({ length: 8 * ROWS }, (_, i) => {
    const row = i >> 3, col = i % 8, sq = FILES[col] + (ROWS - row);
    const cls = ["sq", (row + col + 1) % 2 ? "dark" : "light", LAST.includes(sq) && "last", sq === HELD && "selected", GOALS.includes(sq) && "target"].filter(Boolean).join(" ");
    return `<div class="${cls}" data-sq="${sq}">${row === ROWS - 1 ? `<span class="coord file">${FILES[col]}</span>` : ""}${col === 0 ? `<span class="coord rank">${ROWS - row}</span>` : ""}${START[sq] ? `<div class="piece">${PIECES[START[sq]]}</div>` : ""}</div>`;
  }).join("");
}
// The knight comes from g1 once more, at the speed you chose.
function play() {
  draw();
  const piece = host.querySelector('[data-sq="f3"] .piece'), ms = SLIDE[look.speed];
  if (!piece || !ms || calm()) return;
  piece.style.transform = "translate(100%, 200%)";
  piece.style.zIndex = 4;
  piece.getBoundingClientRect();
  piece.style.transition = `transform ${ms}ms cubic-bezier(.3,.7,.2,1)`;
  piece.style.transform = "";
}
function mark() {
  for (const el of host.querySelectorAll("[data-key]")) {
    const on = look[el.dataset.key] === el.dataset.id;
    el.setAttribute("aria-checked", String(on));
    el.tabIndex = on ? 0 : -1;
  }
  for (const el of host.querySelectorAll("[data-tick]")) el.checked = look[el.dataset.tick];
}
onLook(() => { if (host && host.isConnected) { mark(); draw(); } });

/** The choices, drawn into `el`. `coachChanged(coach)` runs when another coach is picked. */
export function drawLook(el, coachChanged) {
  host = el;
  el.innerHTML = `<div class="look"><div class="look-top"><div class="look-wrap"><div class="look-board" data-own-pieces></div></div></div>
    <div class="look-picks">
    ${picks("board", BOARDS, 4, "Board", "look-swatch", () => "<i></i>")}
    ${picks("pieces", PIECE_SETS, 4, "Pieces", "look-set", (id) => `<i data-own-pieces><b>${drawPiece(id, "N")}</b><b>${drawPiece(id, "q")}</b></i>`)}
    <h3>Your coach</h3><div class="look-coach"></div>
    ${picks("mark", MARKS, 4, "Highlight", "look-mark", () => "<i></i>")}
    ${picks("speed", SPEEDS, 4, "Piece speed", "look-speed", () => "")}
    <h3>On the board</h3>
    <div class="look-more">${tick("dots", "Dots where a piece can go")}${tick("last", "The last move")}${tick("coords", "Letters and numbers")}</div>
    </div></div>`;
  drawPicker(el.querySelector(".look-coach"), coachChanged);
  el.onclick = (event) => {
    const pick = event.target.closest("[data-key]");
    if (!pick) return;
    choose(pick.dataset.key, pick.dataset.id);
    if (pick.dataset.key === "speed") play();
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
  mark();
  draw();
}
