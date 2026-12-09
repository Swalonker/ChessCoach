// The drop-in: a drop-in run starts zoomed out and zooms smoothly into your
// game while its moves play out. Later stages in the same game fast-forward
// on the same board instead, so it feels like one game. Then the board
// shakes as you land and the puzzle begins. Gentle mode (an option, and always
// when the system asks for reduced motion) keeps the moves but not the zoom or
// the shake.

const prefersCalm = () => Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
export const DROP_KEY = "chess-coach.dropin";
export function gentle() {
  let mode = "full";
  try { mode = JSON.parse(localStorage.getItem(DROP_KEY)) || "full"; } catch (err) { mode = "full"; }
  return mode === "gentle" || prefersCalm();
}

// How long each move of the descent is on the board. A long stretch of moves is
// thinned out to at most MAX_FRAMES positions, always ending on the puzzle.
const DROP_MS = 250, MAX_FRAMES = 8;
export function pace(count) {
  // The whole drop-in lasts a quarter of a second, however many moves it shows.
  if (!count) return { step: 0, total: DROP_MS };
  return { step: (DROP_MS - 30) / count, total: DROP_MS };
}

/**
 * Play the drop-in: the puzzle page starts small and zooms smoothly in to its
 * full size, as if you were dropping into the game.
 * `frames` are the positions shown on the way down, in order; `show(frame)` puts
 * one on the board. Resolves on landing. A click, a tap or a key skips to it.
 */
export function dropIn({ root, board, title, frames: all, show, forward = false }) {
  const calm = gentle() || forward;      // fast-forwarding stays on the same board: no zoom, no shake
  const frames = all.length <= MAX_FRAMES ? all
    : Array.from({ length: MAX_FRAMES }, (_, i) => all[Math.round(((i + 1) * all.length) / MAX_FRAMES) - 1]);
  const { step, total } = pace(frames.length);
  return new Promise((resolve) => {
    let index = 0, timer = null, landed = false, fall = null;
    const label = document.createElement("div");
    label.className = `drop-label${calm ? " calm" : ""}${forward ? " forward" : ""}`;
    label.setAttribute("role", "status");
    label.innerHTML = `<span>${title}</span>`;
    root.classList.add("dropping");
    document.body.append(label);
    if (!calm) {
      // The whole page zooms in, smoothly, from about half its size: one
      // continuous transform, so the browser can draw it at its full frame rate.
      fall = root.animate([
        { transform: "scale(0.55)", opacity: 0.7 },
        { transform: "scale(0.72)", opacity: 1, offset: 0.35 },
        { transform: "scale(1)", opacity: 1 },
      ], { duration: total, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "forwards" });
    }
    const next = () => {
      if (landed) return;
      if (index < frames.length) {
        show(frames[index]);
        index += 1;
        timer = setTimeout(next, step);
        return;
      }
      if (fall) fall.finished.then(land, land);
      else timer = setTimeout(land, 30);
    };

    function land() {
      if (landed) return;
      landed = true;
      clearTimeout(timer);
      removeEventListener("keydown", skip, true);
      root.removeEventListener("click", skip, true);
      if (frames.length && index < frames.length) show(frames[frames.length - 1]);
      if (fall) fall.cancel();
      label.remove();
      root.classList.remove("dropping");
      if (!calm) board.animate([
        { transform: "translate(0, 0)" },
        { transform: "translate(-4px, 3px)" },
        { transform: "translate(3px, -3px)" },
        { transform: "translate(-2px, -1px)" },
        { transform: "translate(0, 0)" },
      ], { duration: 160, easing: "ease-out" });
      resolve();
    }
    function skip(event) {
      if (event.type === "keydown" && /^(Shift|Control|Alt|Meta|Tab)$/.test(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      land();
    }
    label.addEventListener("click", skip);
    root.addEventListener("click", skip, true);
    addEventListener("keydown", skip, true);
    next();
  });
}

/** The banner when the run is won: checkmate, or your opponent resigns. */
export function finaleBanner(board, { headline, line, king }) {
  const el = document.createElement("div");
  el.className = `finale-banner${gentle() ? " calm" : ""}`;
  el.innerHTML = `<div class="finale-king" aria-hidden="true">${king}</div>
    <p class="finale-head">${headline}</p><p class="finale-line">${line}</p>`;
  board.appendChild(el);
  return el;
}
