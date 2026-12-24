// The coach's words on the board itself, over the rows with the fewest pieces,
// arrows and rings (Sebastian, 2026-12-23: "more in the center when the chess guy
// is on the board where there's nothing happening ... in one eye catch you can see
// what is happening and what is being explained"). The bubble never takes a tap.
//
//   boardSay(wrap, { label, text, html, face, avoid, flipped })
//     wrap    the element around the board (position: relative), holding a .sq grid
//             in display order (#board) and, if there is one, the arrows <svg viewBox="0 0 8 8">
//     label   small line above the words ("Your move · 3.Bc4"), optional
//     text    his words; or html (already escaped by the caller, e.g. with a link)
//     face    <img> markup of the portrait, optional
//     below   false: when nothing is free, hide the bubble (class "away") instead of
//             putting it under the board
//     avoid   extra squares to keep clear (["e4", "f7"]), with flipped = Black at the bottom
//   Returns the bubble; its dataset.fits is "no" when no band of rows was free enough
//   (it would cover an arrow, a ring, the last move or a third of a piece). It then
//   moves right under the board by itself (class "below") and keeps room for itself
//   there, or with below: false hides itself (class "away").
//   boardSay(wrap, null) hides it. placeSay(wrap) places it again (after a resize) and
//   returns the same yes/no as a boolean.

export function boardSay(wrap, words) {
  if (!wrap) return null;
  let el = wrap.querySelector(":scope > .board-say");
  if (!words || !(words.text || words.html || words.label)) { if (el) { el.hidden = true; wrap.style.marginBottom = ""; } return el; }
  if (!el) {
    el = document.createElement("div");
    el.className = "board-say";
    el.innerHTML = `<span class="q-face bs-face"></span><div class="bs-words"><b class="bs-move"></b><p class="bs-text"></p></div>`;
    wrap.append(el);
  }
  el.hidden = false;
  const face = el.querySelector(".bs-face");
  if (words.face !== undefined && face.dataset.face !== words.face) { face.innerHTML = words.face; face.dataset.face = words.face; }
  face.hidden = !face.innerHTML;
  el.querySelector(".bs-move").textContent = words.label || "";
  const p = el.querySelector(".bs-text");
  if (words.html) p.innerHTML = words.html; else p.textContent = words.text || "";
  p.hidden = !p.textContent;
  el._below = words.below !== false;
  el._avoid = (words.avoid || []).map((sq) => {
    const f = "abcdefgh".indexOf(sq[0]), r = Number(sq[1]);
    return words.flipped ? [r - 1, 7 - f] : [8 - r, f];
  });
  el.dataset.fits = placeSay(wrap) === false ? "no" : "yes";
  // Once more after the arrows are drawn (they come a frame later on some pages).
  requestAnimationFrame(() => placeSay(wrap));
  return el;
}

const heights = new Map();

export function placeSay(wrap) {
  const el = wrap && wrap.querySelector(":scope > .board-say"), board = wrap && wrap.querySelector(".sq") && wrap.querySelector(".sq").parentElement;
  if (!el || el.hidden || !board || !board.clientWidth) return undefined;
  const size = board.clientWidth / 8, cost = Array.from({ length: 8 }, () => Array(8).fill(0));
  const add = (x, y, n) => { const r = Math.floor(y), f = Math.floor(x); if (r >= 0 && r < 8 && f >= 0 && f < 8) cost[r][f] += n; };
  // pieces 3, last move 3, arrow body 1 a step, arrow head 6, ring or avoided square 8
  [...board.querySelectorAll(".sq")].slice(0, 64).forEach((c, i) => {
    if (c.querySelector(".piece")) cost[i >> 3][i & 7] += 3;
    if (c.classList.contains("last")) cost[i >> 3][i & 7] += 3;
  });
  for (const [r, f] of el._avoid || []) cost[r][f] += 8;
  const svg = wrap.querySelector(":scope > svg");
  for (const ln of svg ? svg.querySelectorAll("line") : []) {
    const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) => Number(ln.getAttribute(k)));
    for (let t = 0; t <= 1.001; t += 0.1) add(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 1);
    add(x2, y2, 6);
  }
  for (const c of svg ? svg.querySelectorAll("circle") : []) add(Number(c.getAttribute("cx")), Number(c.getAttribute("cy")), 8);
  el.style.top = `${board.offsetTop}px`;
  el.classList.remove("below", "away");
  const span = board.clientHeight;
  // Try the whole width of the board, then narrower boxes along it. Slide each down a
  // quarter of a row at a time; a square counts once the bubble covers a fifth of it, a
  // piece once it covers almost half of it.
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
      let n = 0, pieces = 0, marks = 0;
      for (let r = Math.floor(top / size); r < 8 && r * size < top + h; r += 1) {
        const down = (Math.min(top + h, (r + 1) * size) - Math.max(top, r * size)) / size;
        if (down <= 0.2) continue;
        for (let f = from; f < from + cols; f += 1) {
          const across = (Math.min(left + width, (f + 1) * size) - Math.max(left, f * size)) / size, c = cost[r][f];
          if (across <= 0.2) continue;
          n += c;
          if (c === 3) pieces += down > 0.3 && across > 0.3 ? 1 : 0; else if (c) marks += 1;
        }
      }
      if (marks || pieces) continue;
      n += Math.abs(top + h / 2 - span / 2) / size * 0.6 + (8 - cols) * 0.5;   // the middle, and the whole width, when as empty
      if (!best || n < best.n) best = { n, top, left, width, h };
    }
  }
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
  return fits;
}

if (typeof window !== "undefined") {
  // A phone that is turned: the words may have to move from the board to the column beside it, or back.
  window.addEventListener("resize", () => { for (const el of document.querySelectorAll(".board-say:not([hidden])")) {
    const page = el.closest(".course-board"), fits = placeSay(el.parentElement);
    if (page && fits !== undefined) page.classList.toggle("talk-on-board", !el.classList.contains("away"));
  } });
}
