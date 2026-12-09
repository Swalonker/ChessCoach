// The drop-in: each stage of a drop-in run starts high above the board and
// zooms straight down into it while the game's moves play out, then the board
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

// How long each move of the descent is on the board: a short stretch of moves
// plays at a readable pace, a whole game is sped up to fit in about ten seconds.
export function pace(count) {
  if (!count) return { step: 0, total: 2400 };
  const step = Math.max(110, Math.min(650, 9000 / count));
  return { step, total: Math.max(2400, step * count + 500) };
}

/**
 * Play the drop-in: the board starts as a speck far below and grows until it
 * fills its place, faster and faster, as if you were falling straight into it.
 * `frames` are the positions shown on the way down, in order; `show(frame)` puts
 * one on the board. Resolves on landing. A click, a tap or a key skips to it.
 */
export function dropIn({ root, board, title, frames, show }) {
  const calm = gentle();
  const { step, total } = pace(frames.length);
  return new Promise((resolve) => {
    let index = 0, timer = null, landed = false, fall = null;
    const label = document.createElement("div");
    label.className = `drop-label${calm ? " calm" : ""}`;
    label.setAttribute("role", "status");
    label.innerHTML = `<span>${title}</span><small>Tap to land now</small>`;
    root.classList.add("dropping");
    document.body.append(label);
    if (!calm) {
      // Seen from a falling camera the board grows exponentially: equal steps
      // in time double its size, so the fall feels faster and faster.
      const keys = [];
      const from = 0.07, steps = 24;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, eased = 0.75 * t + 0.25 * t * t;        // a little faster towards the end
        keys.push({ transform: `scale(${(from * (1 / from) ** eased).toFixed(4)})`, offset: t });
      }
      fall = board.animate(keys, { duration: total, easing: "linear", fill: "forwards" });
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
      else timer = setTimeout(land, 400);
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
        { transform: "translate(-10px, 7px)" },
        { transform: "translate(9px, -8px)" },
        { transform: "translate(-7px, -5px)" },
        { transform: "translate(5px, 5px)" },
        { transform: "translate(-2px, 2px)" },
        { transform: "translate(0, 0)" },
      ], { duration: 480, easing: "ease-out" });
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
