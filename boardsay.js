// The coach's words on the board itself, over the rows with the fewest pieces,
// arrows and rings (Sebastian, 2026-12-23: "more in the center when the chess guy
// is on the board where there's nothing happening ... in one eye catch you can see
// what is happening and what is being explained").
//
// Once there has been time to read them, the words step aside (Sebastian, 2026-12-24:
// "Make the coach go transparent and then to a bubble that you can move around?"):
// the bubble turns see-through, then folds into a small round coach face.
//
// And he is moved by hand (Sebastian, 2026-12-24: "Make it so that you can drag the coach
// bubble and whenever it goes over the board it becomes transparent. More transparent
// than now. When you tap it the text disappears but tap it again and the text appears
// again"): the bubble and the face can be dragged anywhere on the screen, over the board
// they are see-through (class "over"), a tap on the bubble folds it into his face and a
// tap on the face opens the words again, in the same place. Where he was dragged he
// stays, on every board, until he is dragged again. While a piece is picked up the bubble
// lets every tap through to the squares under it (class "picking" on the wrap, app.js).
//
// All of that on a phone only (Sebastian, 2026-12-25: "The bubble with the coach, make that
// only for the mobile. On the computer, I don't mind seeing the chat box next to it"): where
// the page has its column beside the board (DESK) the bubble is always "away", also when he
// was dragged somewhere before, and the box in that column says the words.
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
//     stay    true: the words stay open (no see-through, no face by themselves)
//   Returns the bubble; its dataset.fits is "no" when no band of rows was free enough
//   (it would cover an arrow, a ring, the last move or a third of a piece). It then
//   moves right under the board by itself (class "below") and keeps room for itself
//   there, or with below: false hides itself (class "away"). Only words on the board
//   step aside by themselves: under the board they hide nothing. Once he has been
//   dragged, the words go where he was put instead, and are never "away" on a phone.
//   The same words again leave the bubble as it is (open, see-through or folded).
//   boardSay(wrap, null) hides it. placeSay(wrap) places it again (after a resize) and
//   returns the same yes/no as a boolean.
//   Classes while it steps aside: "faded" (see-through), then "tucked" (folded; the
//   face is then a <button class="say-chip"> in wrap). "held" while a finger drags it.

const SEE = 2600;                                 // ms see-through before it folds
const SPOT = "chess-coach.say-spot";              // where he was dragged: the middle of his face, { x, y } as parts of the board (off it too)
const DESK = "(min-width: 960px)";                // the column beside the board, as in style.css
const onDesk = () => window.matchMedia(DESK).matches;

export function boardSay(wrap, words) {
  if (!wrap) return null;
  let el = wrap.querySelector(":scope > .board-say");
  if (!words || !(words.text || words.html || words.label)) {
    if (el) { el.hidden = true; wrap.style.marginBottom = ""; rest(el); el._key = null; wrap.classList.remove("say-out"); }
    return el;
  }
  if (!el) {
    el = document.createElement("div");
    el.className = "board-say";
    el.innerHTML = `<span class="q-face bs-face"></span><div class="bs-words"><b class="bs-move"></b><p class="bs-text"></p></div>`;
    wrap.append(el);
    watchBoard(wrap);
    // A drag moves the words, a tap folds them into his face (a link in them still works).
    grab(wrap, el, () => tuck(wrap, el, true));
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
  if (fresh) el._asked = false;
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
  if (onDesk()) return stepAside(wrap, el, board);
  const spot = readSpot();
  if (spot) return placeAt(wrap, el, board, spot);
  const size = board.clientWidth / 8;
  el.style.top = `${board.offsetTop}px`;
  el.classList.remove("below", "away", "flip", "rise");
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
  // Out of sight they stay behind the board: under it they would still make the page longer than the window.
  el.style.top = fits ? `${board.offsetTop + best.top}px`
    : `${board.offsetTop + (below ? board.clientHeight + 8 : 0)}px`;
  el.classList.toggle("over", fits);
  settle(wrap, el, fits);
  lift(wrap);
  return fits;
}

// On a computer: off the board, no face left on it, and no room kept for him under it.
function stepAside(wrap, el, board) {
  rest(el);
  el.classList.remove("below", "flip", "rise", "over");
  el.classList.add("away");
  el.dataset.fits = "no";
  wrap.style.marginBottom = "";
  Object.assign(el.style, { left: `${board.offsetLeft}px`, top: `${board.offsetTop}px`, width: `${board.clientWidth}px` });
  lift(wrap);
  return false;
}

// Where he was dragged: his face on that spot, the words beside it, all of it on the screen.
// Over the board the bubble is see-through; off it, it hides nothing and stays open.
function placeAt(wrap, el, board, spot) {
  const W = board.clientWidth, H = board.clientHeight;
  el.classList.remove("below", "away", "rise", "flip");
  wrap.style.marginBottom = "";
  el.style.width = `${(8 - 0.24) * (W / 8)}px`;
  const x = board.offsetLeft + spot.x * W, y = board.offsetTop + spot.y * H, r = wrap.getBoundingClientRect(), w = el.offsetWidth;
  // His face on the spot and the words to its right; to its left when the window has more
  // room there, and above it when there is none under it. So his face stays where it was
  // put, as far as the screen allows.
  let [fx, fy] = faceAt(el);
  const over = Math.max(0, r.left + x - fx + w - (innerWidth - 4));
  if (over > 0) {
    el.classList.add("flip");
    const [gx, gy] = faceAt(el);
    if (Math.max(0, 4 - (r.left + x - gx)) < over) [fx, fy] = [gx, gy]; else el.classList.remove("flip");
  }
  if (y - fy + el.offsetHeight > floorOf(wrap, el) - r.top) { el.classList.add("rise"); [fx, fy] = faceAt(el); }
  const [left, top] = moveTo(wrap, el, x - fx, y - fy);
  el.dataset.fits = "yes";
  const on = overBoard(el, board, left, top);
  el.classList.toggle("over", on);
  settle(wrap, el, on);
  lift(wrap);
  return true;
}

// Off the board the words, or his face, stand above what is around the board (on a computer
// the column beside it); on it they stay inside the board's own layers (style.css).
function lift(wrap) {
  const el = wrap.querySelector(":scope > .board-say"), chip = wrap.querySelector(":scope > .say-chip");
  const shown = el && !el.hidden ? (el._state === "tucked" ? chip : el) : null;
  wrap.classList.toggle("say-out", Boolean(shown) && !shown.hidden && !shown.classList.contains("over") && !shown.classList.contains("below"));
}

// The middle of his face inside the bubble.
function faceAt(el) {
  const face = el.querySelector(".bs-face");
  return face && !face.hidden && face.offsetWidth ? [face.offsetLeft + face.offsetWidth / 2, face.offsetTop + face.offsetHeight / 2] : [20, 20];
}

// A box of wrap at (left, top), kept inside the window and off the buttons at its bottom.
function moveTo(wrap, box, left, top) {
  const r = wrap.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
  const minX = 4 - r.left, maxX = Math.max(minX, innerWidth - r.left - w - 4);
  const x = clamp(left, minX, maxX);
  const minY = 4 - r.top, maxY = Math.max(minY, floorOf(wrap, box, r.left + x) - r.top - h);
  const y = clamp(top, minY, maxY);
  box.style.left = `${x}px`;
  box.style.top = `${y}px`;
  return [x, y];
}

// How low on the screen a box may reach: the window's bottom, or the top of the page's
// buttons under it (fixed at the bottom of a phone), which must stay in reach.
function floorOf(wrap, box, left = wrap.getBoundingClientRect().left + box.offsetLeft) {
  let floor = innerHeight - 4;
  const page = wrap.closest(".course-board, .tr") || document;
  for (const d of page.querySelectorAll(".dock, .tr-dock")) {
    const r = d.getBoundingClientRect();
    if (r.height && r.left < left + box.offsetWidth && r.right > left && r.top > wrap.getBoundingClientRect().top + 40) floor = Math.min(floor, r.top - 4);
  }
  return floor;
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
  if (!fits || el._stay || el._asked) { if (el._state === "faded" || el._clock) rest(el); return; }
  if (el._state === "tucked") { const chip = wrap.querySelector(":scope > .say-chip"); if (chip && !chip.hidden && !chip.classList.contains("held")) placeChip(wrap, el, chip); return; }
  if (el._state === "open" && !el._clock) {
    el._clock = setTimeout(() => {
      if (!el.isConnected || el.hidden) return;
      el._state = "faded";
      el.classList.add("faded");
      el._clock = setTimeout(() => tuck(wrap, el), SEE);
    }, readTime(el));
  }
}

// Folded into his face. By itself only on the board; asked for with a tap, anywhere, and
// then the face stays exactly where it was in the bubble.
function tuck(wrap, el, asked = false) {
  clearTimeout(el._clock);
  el._clock = 0;
  if (!el.isConnected || el.hidden || (!asked && el.dataset.fits !== "yes")) return;
  el._state = "tucked";
  el._exact = asked;
  el.classList.remove("faded");
  el.classList.add("tucked");
  const chip = chipOf(wrap), face = el.querySelector(".bs-face");
  if (chip._face !== face.innerHTML) { chip.firstElementChild.innerHTML = face.innerHTML; chip._face = face.innerHTML; }
  chip.hidden = false;
  placeChip(wrap, el, chip);
}

// Open again where his face is: the words beside it, as long as they fit on the screen.
// Asked for with a tap, they stay until they are tapped away or new words come.
function untuck(wrap, el) {
  rest(el);
  el._asked = true;
  const board = boardOf(wrap);
  if (!board) return;
  if (readSpot()) { placeSay(wrap); return; }
  // Never dragged: where the words were, even if a move since then took some of their room:
  // asked for, they should not jump under the board and push the page down.
  el.classList.toggle("over", overBoard(el, board));
  lift(wrap);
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
  grab(wrap, chip, () => {
    const el = wrap.querySelector(":scope > .board-say");
    if (!el || el.hidden) { chip.hidden = true; return; }
    untuck(wrap, el);
  });
  chip.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    const el = wrap.querySelector(":scope > .board-say");
    if (el && !el.hidden) untuck(wrap, el);
  });
  return chip;
}

// One finger (or the mouse) on the bubble or on his face: a drag moves it anywhere on the
// screen and it stays there, a tap is a tap. Followed on the whole page: a mouse that
// runs ahead of it still drags it.
function grab(wrap, box, tap) {
  box.addEventListener("pointerdown", (e) => {
    if (e.button || e.target.closest("a, .board-say button")) return;
    const board = boardOf(wrap);
    if (!board) return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, left0 = box.offsetLeft, top0 = box.offsetTop, id = e.pointerId;
    const said = (wrap.querySelector(":scope > .board-say") || {})._key;
    let moved = false;
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (!moved) { moved = true; box.classList.add("held"); if (box.classList.contains("board-say")) rest(box); }
      moveTo(wrap, box, left0 + dx, top0 + dy);
      box.classList.toggle("over", overBoard(box, board));
      lift(wrap);
    };
    const up = (ev) => {
      if (ev.pointerId !== id) return;
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      box.classList.remove("held");
      // A tap that the page answered with new words (a square under them was the answer) leaves them open.
      if (!moved) { if (ev.type === "pointerup" && (wrap.querySelector(":scope > .board-say") || {})._key === said) tap(); return; }
      // Where his face is now is where he stays, on every board.
      const [fx, fy] = box.classList.contains("board-say") ? faceAt(box) : [box.offsetWidth / 2, box.offsetHeight / 2], [bx, by] = spotOf(box);
      saveSpot({ x: (bx + fx - board.offsetLeft) / board.clientWidth, y: (by + fy - board.offsetTop) / board.clientHeight });
      const el = wrap.querySelector(":scope > .board-say");
      if (box === el) {
        const over = overBoard(box, board);
        box.dataset.fits = "yes";
        box.classList.remove("below", "away");
        wrap.style.marginBottom = "";
        settle(wrap, box, over);
      } else if (el) placeChip(wrap, el, box);
      lift(wrap);
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
  });
  // A tap is handled on pointerup; the click that follows has nothing left to do.
  box.addEventListener("click", (e) => { if (!e.target.closest("a, .board-say button")) e.preventDefault(); });
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// A move after the words came (the other side's answer, a new arrow or ring) may land
// under them: open words then go to another free part of the board, if there is one, and
// otherwise stay; his face goes to the nearest empty square (and back to where it was
// dragged once that is free). Words put somewhere by hand stay where they were put.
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
      if (el._state !== "open" || el.dataset.fits !== "yes" || readSpot() || el.classList.contains("held")) return;
      const size = board.clientWidth / 8, width = el.style.width, [ex, ey] = spotOf(el);
      if (weigh(costs(wrap, board, el._avoid), size, ey - board.offsetTop, el.offsetHeight, ex - board.offsetLeft, el.offsetWidth) >= 0) return;
      const best = search(wrap, el, board);
      if (!best) { el.style.width = width; return; }
      el.style.width = `${best.width}px`;
      el.style.left = `${board.offsetLeft + best.left}px`;
      el.style.top = `${board.offsetTop + best.top}px`;
    });
  }).observe(wrap, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
}

// Where the face goes: where it was put by hand (dragged there, or folded there with a tap),
// exactly; or, when the words stepped aside by themselves, the empty square nearest to where
// it stood in them: never on a piece, an arrow or a ring, and a move that lands on its square
// sends it to the nearest empty one (watchBoard). Always inside the window.
function placeChip(wrap, el, chip) {
  const board = boardOf(wrap);
  if (!board || !board.clientWidth) return;
  const W = board.clientWidth, H = board.clientHeight, size = W / 8, s = chip.offsetWidth || 40;
  const spot = readSpot(), [fx, fy] = faceAt(el), [ex, ey] = spotOf(el);
  let x = spot ? spot.x * W : ex - board.offsetLeft + fx, y = spot ? spot.y * H : ey - board.offsetTop + fy;
  if (!spot && !el._exact && x >= 0 && y >= 0 && x < W && y < H) {
    const cost = costs(wrap, board, el._avoid);
    if (cost[Math.floor(y / (H / 8))][Math.floor(x / size)]) {
      let near = null;
      for (let r = 0; r < 8; r += 1) for (let f = 0; f < 8; f += 1) {
        if (cost[r][f]) continue;
        const d = Math.hypot((f + 0.5) * size - x, (r + 0.5) * (H / 8) - y);
        if (!near || d < near.d) near = { d, x: (f + 0.5) * size, y: (r + 0.5) * (H / 8) };
      }
      if (near) ({ x, y } = near);
    }
  }
  const [cx, cy] = moveTo(wrap, chip, board.offsetLeft + x - s / 2, board.offsetTop + y - s / 2);
  chip.classList.toggle("over", overBoard(chip, board, cx, cy));
  lift(wrap);
}

// Over the board: half of the words, or the middle of his face, lies on it (words mostly off
// it stay solid, to be read against the page). Measured where the box goes (its style), not
// where a slide of 220 ms still has it.
function overBoard(box, board, left = spotOf(box)[0], top = spotOf(box)[1]) {
  const w = box.offsetWidth, h = box.offsetHeight;
  if (box.classList.contains("say-chip")) {
    const x = left + w / 2 - board.offsetLeft, y = top + h / 2 - board.offsetTop;
    return x >= 0 && y >= 0 && x <= board.clientWidth && y <= board.clientHeight;
  }
  const x = Math.max(0, Math.min(left + w, board.offsetLeft + board.clientWidth) - Math.max(left, board.offsetLeft));
  const y = Math.max(0, Math.min(top + h, board.offsetTop + board.clientHeight) - Math.max(top, board.offsetTop));
  return x * y >= 0.5 * w * h;
}
// Where a box of wrap goes: the left and top of its style, else where it is.
function spotOf(box) {
  const x = parseFloat(box.style.left), y = parseFloat(box.style.top);
  return [Number.isNaN(x) ? box.offsetLeft : x, Number.isNaN(y) ? box.offsetTop : y];
}

// The spot may lie off the board (under it, beside it), within reason.
function readSpot() {
  try {
    const v = JSON.parse(localStorage.getItem(SPOT));
    return v && v.x >= -1 && v.x <= 2 && v.y >= -1 && v.y <= 2 ? v : null;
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
