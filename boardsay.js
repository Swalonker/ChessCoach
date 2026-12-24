// The coach's words on the board itself, over the rows with the fewest pieces,
// arrows and rings (Sebastian, 2026-12-23: "more in the center when the chess guy
// is on the board where there's nothing happening ... in one eye catch you can see
// what is happening and what is being explained"). The bubble never takes a tap.
//
// Once there has been time to read them, the words step aside (Sebastian, 2026-12-24:
// "Make the coach go transparent and then to a bubble that you can move around?"):
// the bubble turns see-through, then folds into a small round coach face. The face
// can be dragged anywhere on the board, and a tap on it opens the words again. It
// stays where it was dragged, on every board, until it is dragged again.
//
//   boardSay(wrap, { label, text, html, face, avoid, flipped, below, stay })
//     wrap    the element around the board (position: relative), holding a .sq grid
//             in display order (#board) and, if there is one, the arrows <svg viewBox="0 0 8 8">
//     label   small line above the words ("Your move · 3.Bc4"), optional
//     text    his words; or html (already escaped by the caller, e.g. with a link)
//     face    <img> markup of the portrait, optional
//     below   false: when nothing is free, hide the bubble (class "away") instead of
//             putting it under the board
//     avoid   extra squares to keep clear (["e4", "f7"]), with flipped = Black at the bottom
//     stay    true: the words stay open (no see-through, no face)
//   Returns the bubble; its dataset.fits is "no" when no band of rows was free enough
//   (it would cover an arrow, a ring, the last move or a third of a piece). It then
//   moves right under the board by itself (class "below") and keeps room for itself
//   there, or with below: false hides itself (class "away"). Only words on the board
//   step aside: under the board they hide nothing.
//   The same words again leave the bubble as it is (open, see-through or folded).
//   boardSay(wrap, null) hides it. placeSay(wrap) places it again (after a resize) and
//   returns the same yes/no as a boolean.
//   Classes while it steps aside: "faded" (see-through), then "tucked" (folded; the
//   face is then a <button class="say-chip"> in wrap).

const SEE = 2600;                                 // ms see-through before it folds
const SPOT = "chess-coach.say-chip";              // where the face was dragged: { x, y } as parts of the board

export function boardSay(wrap, words) {
  if (!wrap) return null;
  let el = wrap.querySelector(":scope > .board-say");
  if (!words || !(words.text || words.html || words.label)) {
    if (el) { el.hidden = true; wrap.style.marginBottom = ""; rest(el); el._key = null; }
    return el;
  }
  if (!el) {
    el = document.createElement("div");
    el.className = "board-say";
    el.innerHTML = `<span class="q-face bs-face"></span><div class="bs-words"><b class="bs-move"></b><p class="bs-text"></p></div>`;
    wrap.append(el);
    watchBoard(wrap);
  }
  const key = `${words.label || ""}|${words.html || words.text || ""}`, fresh = el.hidden || el._key !== key;
  el._key = key;
  el.hidden = false;
  const face = el.querySelector(".bs-face");
  if (words.face !== undefined && face.dataset.face !== words.face) { face.innerHTML = words.face; face.dataset.face = words.face; }
  face.hidden = !face.innerHTML;
  el.querySelector(".bs-move").textContent = words.label || "";
  const p = el.querySelector(".bs-text");
  if (words.html) p.innerHTML = words.html; else p.textContent = words.text || "";
  p.hidden = !p.textContent;
  el._below = words.below !== false;
  el._stay = Boolean(words.stay);
  el._avoid = (words.avoid || []).map((sq) => {
    const f = "abcdefgh".indexOf(sq[0]), r = Number(sq[1]);
    return words.flipped ? [r - 1, 7 - f] : [8 - r, f];
  });
  // New words are read in full first.
  if (fresh || el._stay) rest(el);
  el.dataset.fits = placeSay(wrap) === false ? "no" : "yes";
  // Once more after the arrows are drawn (they come a frame later on some pages).
  requestAnimationFrame(() => placeSay(wrap));
  return el;
}

const heights = new Map();

// What stands on each square of the board as it is shown (rows from the top, files
// from the left): pieces 3, last move 3, arrow body 1 a step, arrow head 6, ring or
// avoided square 8.
function costs(wrap, board, avoid) {
  const cost = Array.from({ length: 8 }, () => Array(8).fill(0));
  const add = (x, y, n) => { const r = Math.floor(y), f = Math.floor(x); if (r >= 0 && r < 8 && f >= 0 && f < 8) cost[r][f] += n; };
  [...board.querySelectorAll(".sq")].slice(0, 64).forEach((c, i) => {
    if (c.querySelector(".piece")) cost[i >> 3][i & 7] += 3;
    if (c.classList.contains("last")) cost[i >> 3][i & 7] += 3;
  });
  for (const [r, f] of avoid || []) cost[r][f] += 8;
  const svg = wrap.querySelector(":scope > svg");
  for (const ln of svg ? svg.querySelectorAll("line") : []) {
    const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) => Number(ln.getAttribute(k)));
    for (let t = 0; t <= 1.001; t += 0.1) add(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 1);
    add(x2, y2, 6);
  }
  for (const c of svg ? svg.querySelectorAll("circle") : []) add(Number(c.getAttribute("cx")), Number(c.getAttribute("cy")), 8);
  return cost;
}
const boardOf = (wrap) => { const sq = wrap && wrap.querySelector(".sq"); return sq ? sq.parentElement : null; };

// What a box (px from the board's top left) would cover: -1 when that is an arrow, a
// ring, the last move or almost half of a piece; else what it touches (lower is better).
// A square counts once the box covers a fifth of it, a piece once it covers almost half.
function weigh(cost, size, top, h, left, width) {
  let n = 0;
  for (let r = Math.max(0, Math.floor(top / size)); r < 8 && r * size < top + h; r += 1) {
    const down = (Math.min(top + h, (r + 1) * size) - Math.max(top, r * size)) / size;
    if (down <= 0.2) continue;
    for (let f = Math.max(0, Math.floor(left / size)); f < 8 && f * size < left + width; f += 1) {
      const across = (Math.min(left + width, (f + 1) * size) - Math.max(left, f * size)) / size, c = cost[r][f];
      if (across <= 0.2 || !c) continue;
      if (c !== 3 || (down > 0.3 && across > 0.3)) return -1;
      n += c;
    }
  }
  return n;
}

// The best free place on the board for the words, or null: the whole width of the board,
// then narrower boxes along it, each slid down a quarter of a row at a time.
function search(wrap, el, board) {
  const size = board.clientWidth / 8, span = board.clientHeight, cost = costs(wrap, board, el._avoid);
  let best = null;
  // Narrower shapes only where a square is big enough for a few words across.
  const shapes = [[0, 8], [0, 6], [2, 6], [0, 5], [3, 5]].concat(size >= 56 ? [0, 1, 2, 3, 4].map((f) => [f, 4]) : []);
  for (const [from, cols] of shapes) {
    const left = (from + 0.12) * size, width = (cols - 0.24) * size;
    // Heights are kept per words and width, so a move costs one layout read, not ten.
    const key = `${Math.round(width)}|${el.textContent}`;
    let h = heights.get(key);
    if (h === undefined) { el.style.width = `${width}px`; h = el.offsetHeight; heights.set(key, h); if (heights.size > 400) heights.clear(); }
    if (h >= span) continue;
    for (let top = 0; top + h <= span + 0.5; top += size / 4) {
      let n = weigh(cost, size, top, h, left, width);
      if (n < 0) continue;
      n += Math.abs(top + h / 2 - span / 2) / size * 0.6 + (8 - cols) * 0.5;   // the middle, and the whole width, when as empty
      if (!best || n < best.n) best = { n, top, left, width, h };
    }
  }
  return best;
}

export function placeSay(wrap) {
  const el = wrap && wrap.querySelector(":scope > .board-say"), board = boardOf(wrap);
  if (!el || el.hidden || !board || !board.clientWidth) return undefined;
  const size = board.clientWidth / 8;
  el.style.top = `${board.offsetTop}px`;
  el.classList.remove("below", "away");
  let best = search(wrap, el, board);
  const fits = Boolean(best);
  el.dataset.fits = fits ? "yes" : "no";
  if (!fits) { el.style.width = `${(8 - 0.24) * size}px`; best = { top: 0, left: 0.12 * size, h: heights.get(`${Math.round((8 - 0.24) * size)}|${el.textContent}`) ?? el.offsetHeight }; }
  else el.style.width = `${best.width}px`;
  el.style.left = `${board.offsetLeft + best.left}px`;
  const h = best.h;
  // Nowhere free enough: right under the board instead, with room kept for it there,
  // or (below: false) out of sight, for the page to say it elsewhere.
  const below = !fits && el._below && getComputedStyle(wrap).position !== "fixed";      // fixed: a phone on its side, with nothing under the board
  el.classList.toggle("below", below);
  el.classList.toggle("away", !fits && !below);
  wrap.style.marginBottom = below ? `${h + 14}px` : "";
  el.style.top = fits ? `${board.offsetTop + best.top}px`
    : `${board.offsetTop + board.clientHeight + 8}px`;
  settle(wrap, el, fits);
  return fits;
}

// ---- stepping aside

// Long enough to read it and look at the board once: about 190 words a minute.
function readTime(el) {
  const words = (el.textContent.match(/\S+/g) || []).length;
  return Math.min(15000, Math.max(3500, 1800 + words * 320));
}

// Open in full again, with no clock running.
function rest(el) {
  clearTimeout(el._clock);
  el._clock = 0;
  el._state = "open";
  el.classList.remove("faded", "tucked");
  const chip = el.parentElement && el.parentElement.querySelector(":scope > .say-chip");
  if (chip) chip.hidden = true;
}

// After a placing: words on the board start their clock; under it or away they stay open.
function settle(wrap, el, fits) {
  if (!fits || el._stay) { if (el._state !== "open" || el._clock) rest(el); return; }
  if (el._state === "tucked") { const chip = wrap.querySelector(":scope > .say-chip"); if (chip && !chip.hidden) placeChip(wrap, el, chip); return; }
  if (el._state === "open" && !el._clock) {
    el._clock = setTimeout(() => {
      if (!el.isConnected || el.hidden) return;
      el._state = "faded";
      el.classList.add("faded");
      el._clock = setTimeout(() => tuck(wrap, el), SEE);
    }, readTime(el));
  }
}

function tuck(wrap, el) {
  el._clock = 0;
  if (!el.isConnected || el.hidden || el.dataset.fits !== "yes") return;
  el._state = "tucked";
  el.classList.add("tucked");
  const chip = chipOf(wrap), face = el.querySelector(".bs-face");
  if (chip._face !== face.innerHTML) { chip.firstElementChild.innerHTML = face.innerHTML; chip._face = face.innerHTML; }
  chip.hidden = false;
  placeChip(wrap, el, chip);
}

function chipOf(wrap) {
  let chip = wrap.querySelector(":scope > .say-chip");
  if (chip) return chip;
  chip = document.createElement("button");
  chip.type = "button";
  chip.className = "say-chip";
  chip.setAttribute("aria-label", "Coach");
  chip.hidden = true;
  chip.innerHTML = `<span class="q-face"></span>`;
  wrap.append(chip);
  // A tap opens the words; a drag moves the face (and it stays there).
  chip.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const board = boardOf(wrap);
    if (!board) return;
    const x0 = e.clientX, y0 = e.clientY, left0 = chip.offsetLeft, top0 = chip.offsetTop, id = e.pointerId;
    let moved = false;
    chip._dragged = false;
    // Followed on the whole page: a mouse that runs ahead of the face still drags it.
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true;
      chip.classList.add("held");
      const s = chip.offsetWidth;
      chip.style.left = `${clamp(left0 + dx, board.offsetLeft, board.offsetLeft + board.clientWidth - s)}px`;
      chip.style.top = `${clamp(top0 + dy, board.offsetTop, board.offsetTop + board.clientHeight - s)}px`;
    };
    const up = (ev) => {
      if (ev.pointerId !== id) return;
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      chip.classList.remove("held");
      if (!moved) return;
      chip._dragged = true;
      const s = chip.offsetWidth;
      saveSpot({ x: (chip.offsetLeft - board.offsetLeft + s / 2) / board.clientWidth, y: (chip.offsetTop - board.offsetTop + s / 2) / board.clientHeight });
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
  });
  chip.addEventListener("click", () => {
    if (chip._dragged) { chip._dragged = false; return; }
    const el = wrap.querySelector(":scope > .board-say");
    if (!el || el.hidden) { chip.hidden = true; return; }
    // Open where it was, even if a move since then took some of its room: asked for, it
    // should not jump under the board and push the page down; it steps aside again soon.
    rest(el);
    settle(wrap, el, true);
  });
  return chip;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// A move after the words came (the other side's answer, a new arrow or ring) may land
// under them: open words then go to another free part of the board, if there is one, and
// otherwise stay; his face goes to the nearest empty square (and back to where it was
// dragged once that is free).
function watchBoard(wrap) {
  let queued = false;
  new MutationObserver((list) => {
    if (queued || list.every((m) => m.target.closest && m.target.closest(".board-say, .say-chip"))) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const el = wrap.querySelector(":scope > .board-say"), chip = wrap.querySelector(":scope > .say-chip"), board = boardOf(wrap);
      if (!el || el.hidden || !board || !board.clientWidth) return;
      if (el._state === "tucked") { if (chip && !chip.hidden && !chip.classList.contains("held")) placeChip(wrap, el, chip); return; }
      if (el._state !== "open" || el.dataset.fits !== "yes") return;
      const size = board.clientWidth / 8, width = el.style.width;
      if (weigh(costs(wrap, board, el._avoid), size, el.offsetTop - board.offsetTop, el.offsetHeight, el.offsetLeft - board.offsetLeft, el.offsetWidth) >= 0) return;
      const best = search(wrap, el, board);
      if (!best) { el.style.width = width; return; }
      el.style.width = `${best.width}px`;
      el.style.left = `${board.offsetLeft + best.left}px`;
      el.style.top = `${board.offsetTop + best.top}px`;
    });
  }).observe(wrap, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
}

// Where the face goes: where it was dragged to, or where it stood in the bubble. Never
// on a piece, an arrow or a ring: then on the nearest empty square. A move that lands
// on its square sends it to the nearest empty one too (watchBoard).
function placeChip(wrap, el, chip) {
  const board = boardOf(wrap);
  if (!board || !board.clientWidth) return;
  const W = board.clientWidth, H = board.clientHeight, size = W / 8, s = chip.offsetWidth || 40;
  const spot = readSpot();
  let x, y;
  if (spot) { x = spot.x * W; y = spot.y * H; }
  else {
    const face = el.querySelector(".bs-face");
    x = el.offsetLeft - board.offsetLeft + face.offsetLeft + face.offsetWidth / 2;
    y = el.offsetTop - board.offsetTop + face.offsetTop + face.offsetHeight / 2;
  }
  // Not dragged yet: in the middle of the empty square nearest to where his face was.
  const cost = costs(wrap, board, el._avoid), r = clamp(Math.floor(y / (H / 8)), 0, 7), f = clamp(Math.floor(x / size), 0, 7);
  if (!spot || cost[r][f]) {
    let near = null;
    for (let rr = 0; rr < 8; rr += 1) for (let ff = 0; ff < 8; ff += 1) {
      if (cost[rr][ff]) continue;
      const d = Math.hypot((ff + 0.5) * size - x, (rr + 0.5) * (H / 8) - y);
      if (!near || d < near.d) near = { d, x: (ff + 0.5) * size, y: (rr + 0.5) * (H / 8) };
    }
    if (near) ({ x, y } = near);
  }
  chip.style.left = `${board.offsetLeft + clamp(x - s / 2, 0, W - s)}px`;
  chip.style.top = `${board.offsetTop + clamp(y - s / 2, 0, H - s)}px`;
}

function readSpot() {
  try {
    const v = JSON.parse(localStorage.getItem(SPOT));
    return v && v.x >= 0 && v.x <= 1 && v.y >= 0 && v.y <= 1 ? v : null;
  } catch (err) { return null; }
}
function saveSpot(v) { try { localStorage.setItem(SPOT, JSON.stringify({ x: +v.x.toFixed(4), y: +v.y.toFixed(4) })); } catch (err) { /* a convenience only */ } }

if (typeof window !== "undefined") {
  // A phone that is turned: the words may have to move from the board to the column beside it, or back.
  window.addEventListener("resize", () => { for (const el of document.querySelectorAll(".board-say:not([hidden])")) {
    const page = el.closest(".course-board"), fits = placeSay(el.parentElement);
    if (page && fits !== undefined) page.classList.toggle("talk-on-board", !el.classList.contains("away"));
  } });
}
