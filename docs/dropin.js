// The drop-in: a drop-in run starts zoomed out and zooms into your game in half
// a second, lands with a small shake, and the game's moves play on up to the
// puzzle. Later stages fast-forward on the same board instead, so it feels like
// one game. Gentle mode (an option, and always
// when the system asks for reduced motion) keeps the moves but not the zoom or
// the shake.

const prefersCalm = () => Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
export const DROP_KEY = "chess-coach.dropin";
export function gentle() {
  let mode = "full";
  try { mode = JSON.parse(localStorage.getItem(DROP_KEY)) || "full"; } catch (err) { mode = "full"; }
  return mode === "gentle" || prefersCalm();
}

// The zoom lasts half a second. The game's moves need not fit in it: they keep
// playing on the board after the landing, at a quick but readable pace, and the
// puzzle starts when they are done. A long stretch is thinned to MAX_FRAMES
// positions, always ending on the puzzle. Between stages (fast-forward) there is
// no zoom, and the moves run faster.
const ZOOM_MS = 500, MAX_FRAMES = 24;
export function pace(count, forward = false) {
  if (!count) return { step: 0 };
  // Fast-forward between stages is quicker: about a second at most.
  return forward ? { step: Math.max(40, Math.min(150, 1100 / count)) }
    : { step: Math.max(90, Math.min(300, 2400 / count)) };
}

/**
 * Play the drop-in: the puzzle page starts small and zooms smoothly in to its
 * full size, as if you were dropping into the game, then lands with a small
 * shake while the moves finish. `frames` are the positions shown, in order;
 * `show(frame)` puts one on the board. Resolves when the last move is on the
 * board. A click, a tap or a key skips to the end.
 */
export function dropIn({ root, board, title, frames: all, show, forward = false }) {
  const calm = gentle() || forward;      // fast-forwarding stays on the same board: no zoom, no shake
  const frames = all.length <= MAX_FRAMES ? all
    : Array.from({ length: MAX_FRAMES }, (_, i) => all[Math.round(((i + 1) * all.length) / MAX_FRAMES) - 1]);
  const { step } = pace(frames.length, forward);
  return new Promise((resolve) => {
    let index = 0, timer = null, done = false, fall = null;
    const label = document.createElement("div");
    label.className = `drop-label${calm ? " calm" : ""}${forward ? " forward" : ""}`;
    label.setAttribute("role", "status");
    label.innerHTML = `<span>${title}</span>`;
    document.body.append(label);
    const shake = () => board.animate([
      { transform: "translate(0, 0)" },
      { transform: "translate(-4px, 3px)" },
      { transform: "translate(3px, -3px)" },
      { transform: "translate(-2px, -1px)" },
      { transform: "translate(0, 0)" },
    ], { duration: 180, easing: "ease-out" });
    if (!calm) {
      root.classList.add("dropping");
      // The whole page zooms in, smoothly, from about half its size: one
      // continuous transform, so the browser can draw it at its full frame rate.
      fall = root.animate([
        { transform: "scale(0.55)", opacity: 0.7 },
        { transform: "scale(0.75)", opacity: 1, offset: 0.4 },
        { transform: "scale(1)", opacity: 1 },
      ], { duration: ZOOM_MS, easing: "cubic-bezier(.4, 0, .2, 1)" });
      fall.finished.then(() => { root.classList.remove("dropping"); if (!done) shake(); }, () => {});
    }
    const next = () => {
      if (done) return;
      if (index < frames.length) {
        show(frames[index]);
        index += 1;
        timer = setTimeout(next, step);
        return;
      }
      // The moves are done: start once the zoom has landed too.
      if (fall && fall.playState === "running") fall.finished.then(finish, finish);
      else timer = setTimeout(finish, 60);
    };

    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      removeEventListener("keydown", skip, true);
      root.removeEventListener("click", skip, true);
      if (frames.length && index < frames.length) show(frames[frames.length - 1]);
      if (fall && fall.playState === "running") { fall.cancel(); root.classList.remove("dropping"); shake(); }
      label.remove();
      resolve();
    }
    function skip(event) {
      if (event.type === "keydown" && /^(Shift|Control|Alt|Meta|Tab)$/.test(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      finish();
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
