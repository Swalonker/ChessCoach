// The drop-in: each stage of a drop-in run starts high above the board. The
// camera falls through the clouds towards it, the game's moves play out on the
// board as it comes closer, and the board shakes when you land and the puzzle
// begins. Gentle mode (an option, and always when the system asks for reduced
// motion) keeps the moves but drops the zoom, the clouds and the shake.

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

const CLOUDS = 9, STREAKS = 14;

/**
 * Play the drop-in. `frames` are the positions to show on the way down, in
 * order; `show(frame)` puts one on the board. `ticker(frame)` gives the text of
 * the move just played. Resolves when the player has landed. A click, a tap or
 * a key press skips straight to the landing.
 */
export function dropIn({ root, board, title, subtitle, frames, show, ticker }) {
  const calm = gentle();
  const { step, total } = pace(frames.length);
  return new Promise((resolve) => {
    let index = 0, timer = null, landed = false;
    const anims = [];
    const sky = document.createElement("div");
    sky.className = `drop-sky${calm ? " calm" : ""}`;
    sky.setAttribute("role", "status");
    sky.innerHTML = `
      ${calm ? "" : `<div class="drop-streaks">${"<i></i>".repeat(STREAKS)}</div>`}
      <div class="drop-hud">
        <p class="drop-stage">${title}</p>
        <p class="drop-sub">${subtitle}</p>
        ${calm ? "" : `<p class="drop-alt"><span>Altitude</span> <b>1200</b> m</p>`}
        <p class="drop-ticker" aria-live="polite"></p>
        <p class="drop-skip">Tap anywhere to land now</p>
      </div>`;
    const clouds = document.createElement("div");
    clouds.className = "drop-clouds";
    if (!calm) clouds.innerHTML = Array.from({ length: CLOUDS }, (_, i) => {
      // Spread the clouds round the edges, so the board stays in view.
      const angle = (i / CLOUDS) * Math.PI * 2 + Math.random() * 0.5;
      const x = 50 + Math.cos(angle) * (28 + Math.random() * 14), y = 50 + Math.sin(angle) * (26 + Math.random() * 14);
      return `<i style="left:${x}%;top:${y}%;--dx:${(x - 50) * 2.2}vw;--dy:${(y - 50) * 2.2}vh;--s:${0.7 + Math.random() * 0.8};animation-delay:${(i * total) / CLOUDS / 1.6}ms;animation-duration:${Math.max(1300, total / 2.2)}ms"></i>`;
    }).join("");
    root.classList.add("dropping");
    if (calm) root.classList.add("calm-drop");
    document.body.append(sky, clouds);
    const alt = sky.querySelector(".drop-alt b"), tick = sky.querySelector(".drop-ticker");
    const started = performance.now();

    if (!calm) {
      anims.push(board.animate([
        { transform: "perspective(900px) translateY(-6%) rotateX(62deg) rotateZ(-14deg) scale(0.16)", filter: "blur(3px) saturate(0.6)", opacity: 0.2 },
        { transform: "perspective(900px) translateY(-3%) rotateX(44deg) rotateZ(-8deg) scale(0.38)", filter: "blur(1px) saturate(0.8)", opacity: 0.85, offset: 0.35 },
        { transform: "perspective(900px) rotateX(18deg) rotateZ(-2deg) scale(0.78)", filter: "blur(0) saturate(1)", opacity: 1, offset: 0.8 },
        { transform: "none", filter: "none", opacity: 1 },
      ], { duration: total, easing: "cubic-bezier(.25,.6,.35,1)", fill: "forwards" }));
      const count = () => {
        if (landed) return;
        const f = Math.min(1, (performance.now() - started) / total);
        alt.textContent = String(Math.round(1200 * (1 - f) ** 1.6));
        requestAnimationFrame(count);
      };
      requestAnimationFrame(count);
    }

    const next = () => {
      if (landed) return;
      if (index < frames.length) {
        show(frames[index]);
        if (tick) tick.textContent = ticker(frames[index]);
        index += 1;
        timer = setTimeout(next, step);
        return;
      }
      timer = setTimeout(land, Math.max(0, total - (performance.now() - started)));
    };

    function land() {
      if (landed) return;
      landed = true;
      clearTimeout(timer);
      removeEventListener("keydown", skip, true);
      if (frames.length && index < frames.length) show(frames[frames.length - 1]);
      for (const a of anims) a.cancel();
      sky.classList.add("gone");
      clouds.remove();
      setTimeout(() => sky.remove(), 450);
      root.classList.remove("dropping", "calm-drop");
      if (!calm) {
        board.animate([
          { transform: "translate(0, 0) rotate(0)" },
          { transform: "translate(-9px, 6px) rotate(-1.2deg)" },
          { transform: "translate(8px, -7px) rotate(1deg)" },
          { transform: "translate(-6px, -4px) rotate(-0.6deg)" },
          { transform: "translate(5px, 5px) rotate(0.5deg)" },
          { transform: "translate(-3px, 2px) rotate(-0.2deg)" },
          { transform: "translate(0, 0) rotate(0)" },
        ], { duration: 520, easing: "ease-out" });
        const ring = document.createElement("div");
        ring.className = "drop-ring";
        board.appendChild(ring);
        setTimeout(() => ring.remove(), 900);
      }
      resolve();
    }
    function skip(event) {
      if (event.type === "keydown" && /^(Shift|Control|Alt|Meta|Tab)$/.test(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      land();
    }
    sky.addEventListener("click", skip);
    clouds.addEventListener("click", skip);
    root.addEventListener("click", (e) => { if (!landed) skip(e); }, { capture: true, once: false });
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
