// How a move looks (Sebastian, 2026-12-26: "make some piece animations as well, but make them better
// than chess.com ... I want it to be like cool"). Everything happens on the board and is over within
// half a second; the rest of the site stays calm. The player chooses (look.motion):
//   slide   a plain slide: the usual one, and for moves that follow each other quickly
//   anime   every piece has its own strike ("if you want to do something with a rook, you shoot like
//           a laser at them"): rook laser, bishop blade, knight shockwave, queen burst, pawn punch;
//           smoke when you castle, an aura for a new queen, lightning on a king in check
//   alive   every piece moves in its own way: a knight leaps, a bishop cuts across, a rook slams,
//           a queen leaves a trail; what is taken breaks into pieces
//   blade   a dash, and what is taken falls apart in two halves
//   arcade  steps like an old game; what is taken bursts into blocks, with its points
//   none    nothing moves
import { look } from "./look.js?v=20261230a";
import { PIECES } from "./pieces.js?v=20261230a";

const PACE = { slow: 1.7, normal: 1, fast: 0.6 };
const POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const QUICK = 330;          // moves closer together than this (ms) just slide
let last = 0;

/** The layer of a board for what flies about: over the pieces that stand, under the one that moves. */
function layerOf(wrap) {
  let layer = wrap.querySelector(":scope > .fx");
  if (!layer) {
    layer = document.createElement("div");
    layer.className = "fx";
    layer.setAttribute("aria-hidden", "true");
    wrap.append(layer);
  }
  return layer;
}
export const clearFx = (wrap) => { const layer = wrap && wrap.querySelector(":scope > .fx"); if (layer) layer.remove(); };

/**
 * What changed on a board, shown as moves.
 *   wrap     what the board fills (position: relative)
 *   moves    [{ el, from: [col, row], to: [col, row], symbol }]: el already stands on its new square
 *   taken    { at: [col, row], symbol } or null
 *   size     [columns, rows]
 *   check    [col, row] of a king that is in check now, or null
 *   dropped  the first piece was put down by hand: it is there already, only the landing shows
 */
export function showMoves({ wrap, moves, taken, check = null, size = [8, 8], dropped = false }) {
  const now = performance.now(), quick = now - last < QUICK;
  last = now;
  if (look.motion === "none") return;
  const style = quick ? "slide" : look.motion, pace = quick ? Math.min(1, PACE[look.speed]) : PACE[look.speed];
  const layer = layerOf(wrap);
  // A box of one square on the layer; it goes when its animation is over.
  const put = ([col, row], html, frames, options, css = "") => {
    const el = document.createElement("i");
    el.style.cssText = `left:${(100 * col) / size[0]}%;top:${(100 * row) / size[1]}%;width:${100 / size[0]}%;height:${100 / size[1]}%;${css}`;
    el.innerHTML = html;
    layer.append(el);
    const move = el.animate(frames, { fill: "both", ...options, duration: options.duration * pace, delay: (options.delay || 0) * pace });
    move.onfinish = move.oncancel = () => el.remove();
    return el;
  };
  const go = (el, frames, duration, easing) => el.animate(frames.map((f) => ({ zIndex: 4, ...f })), { duration: duration * pace, easing });
  let hit = 0;                                   // when the piece arrives

  moves.forEach(({ el, from, to, symbol }, i) => {
    const dx = 100 * (from[0] - to[0]), dy = 100 * (from[1] - to[1]), far = Math.hypot(dx, dy) / 100, kind = symbol.toLowerCase();
    const at = (part, more = "") => `translate(${dx * (1 - part)}%, ${dy * (1 - part)}%) ${more}`;
    if (dropped && i === 0) {
      if (style === "alive" || style === "anime") go(el, [{ transform: "scale(1.12)" }, { transform: "scale(1.06, 0.92)", offset: 0.5 }, { transform: "none" }], 170, "ease-out");
      return;
    }
    if (style === "slide") {
      go(el, [{ transform: at(0) }, { transform: "none" }], 240, "cubic-bezier(.3,.7,.2,1)");
      if (i === 0) hit = 150;
    } else if (style === "arcade") {
      const steps = Math.max(3, Math.min(8, Math.round(far * 2)));
      const frames = Array.from({ length: steps + 1 }, (_, k) => ({ transform: at(k / steps, `translateY(${k % 2 && k < steps ? -16 : 0}%)`), easing: "steps(1, end)" }));
      go(el, frames, 60 * steps, "linear");
      if (i === 0) hit = 60 * steps - 40;
    } else if (style === "blade") {
      // Gone from its square, and there: a streak of light is all you see of the way.
      go(el, [{ transform: at(0), opacity: 1 }, { transform: at(0.12), opacity: 0.2, offset: 0.35 }, { transform: at(0.9), opacity: 0.2, offset: 0.5 }, { transform: "none", opacity: 1 }], 260, "ease-in-out");
      streak(from, to, 90, "#fff");
      if (i === 0) hit = 130;
    } else if (style === "anime" && taken && kind === "r" && i === 0) {
      // It loads, fires from where it stands, is thrown back a little, and takes the empty square.
      const kick = `translate(${(dx / (far || 1)) * 0.12}%, ${(dy / (far || 1)) * 0.12}%)`;
      go(el, [{ transform: at(0) }, { transform: at(0, "scale(1.14)"), offset: 0.22 }, { transform: at(0, `${kick} scale(1.04)`), offset: 0.32 }, { transform: at(0), offset: 0.62 }, { transform: "none", offset: 0.92 }, { transform: "none" }], 700, "ease-in-out");
      put(from, "", [{ opacity: 0, transform: "scale(1.9)" }, { opacity: 0.9, transform: "scale(0.7)" }], { duration: 150, easing: "ease-in" }, "border-radius:50%;background:radial-gradient(closest-side, #fff, #59d2ff 45%, transparent);");
      hit = 190;
    } else if (kind === "n") {
      // Up, over whatever is in the way, and down on its feet.
      const lift = (part) => Math.sin(Math.PI * part);
      const frames = Array.from({ length: 9 }, (_, k) => k / 8).map((p) => ({ offset: 0.82 * p, transform: at(p, `translateY(${-62 * lift(p)}%) scale(${1 + 0.34 * lift(p)}) rotate(${(dx > 0 ? -1 : 1) * 9 * Math.sin(2 * Math.PI * p)}deg)`) }));
      go(el, [...frames, { offset: 0.9, transform: "translateY(5%) scale(1.12, 0.86)" }, { offset: 1, transform: "none" }], 430, "linear");
      put(from, "", [{ transform: "scale(0.5)", opacity: 0.3 }, { transform: `translate(${-dx}%, ${-dy}%) scale(0.75)`, opacity: 0.3 }], { duration: 350 }, SHADOW);
      dust(to, 345);
      if (i === 0) hit = 345;
    } else if (kind === "b") {
      go(el, [{ transform: at(0) }, { transform: at(1, "scale(1.05)"), offset: 0.85 }, { transform: "none" }], 260, "cubic-bezier(.7,0,.2,1)");
      streak(from, to, 70, "#ffe9a8");
      if (i === 0) hit = 170;
    } else if (kind === "r") {
      // Heavy: slow to start, and then it is there.
      const push = Math.hypot(dx, dy) || 1, over = `translate(${(-dx / push) * 7}%, ${(-dy / push) * 7}%)`;
      go(el, [{ transform: at(0), easing: "cubic-bezier(.7,0,1,.6)" }, { transform: over, offset: 0.78, easing: "ease-out" }, { transform: "none" }], 360, "linear");
      dust(to, 275);
      if (i === 0) hit = 270;
    } else if (kind === "q") {
      go(el, [{ transform: at(0) }, { transform: at(1, "scale(1.08)"), offset: 0.85 }, { transform: "none" }], 340, "cubic-bezier(.5,0,.2,1)");
      for (const [k, p] of [0.1, 0.3, 0.5, 0.7].entries()) if (far > 1.5) {
        put([from[0] + (to[0] - from[0]) * p, from[1] + (to[1] - from[1]) * p], PIECES[symbol], [{ opacity: 0 }, { opacity: 0.42, offset: 0.2 }, { opacity: 0 }], { duration: 300, delay: 70 + 32 * k });
      }
      if (i === 0) hit = 235;
    } else {
      // Kings and pawns: a small hop, a king with more dignity.
      const up = kind === "p" ? -14 : -7, time = kind === "p" ? 230 : 320;
      go(el, [{ transform: at(0) }, { transform: at(0.55, `translateY(${up}%) scale(1.07)`), offset: 0.5 }, { transform: at(1, "scale(1.04, 0.95)"), offset: 0.85 }, { transform: "none" }], time, "ease-in-out");
      if (i === 0) hit = 0.8 * time;
    }
  });

  if (style === "anime") extras();
  const first = moves[0], striker = first.symbol.toLowerCase();
  if (dropped) hit = taken && style === "anime" ? 50 : 0;
  if (taken && !(quick || style === "slide")) {
    const way = [first.to[0] - first.from[0], first.to[1] - first.from[1]], length = Math.hypot(...way) || 1;
    if (style === "anime") strike(hit);
    broken(taken, way.map((n) => n / length), hit);
  } else if (taken) {
    put(taken.at, PIECES[taken.symbol], [{ opacity: 1 }, { opacity: 0 }], { duration: quick ? 120 : 200 });
  }
  if (look.sound && !quick) knock(taken, hit * pace);

  function extras() {
    const [one, two] = moves, arrives = dropped ? 0 : Math.max(hit, 150);
    if (two) for (const m of moves) smoke(m.from, 0), smoke(m.to, 170);                         // castling
    if (one.promoted) {
      put(one.to, `<b class="fx-aura" style="--glow:#ffcf4d"></b>`, [{ opacity: 0, transform: "scale(0.8, 0.3)" }, { opacity: 0.95, transform: "scale(1.7, 2)", offset: 0.35 }, { opacity: 0.8, transform: "scale(1.5, 1.8)", offset: 0.7 }, { opacity: 0, transform: "scale(1.2, 2.5)" }], { duration: 720, delay: arrives, easing: "ease-out" }, "transform-origin:50% 90%;");
      put(one.to, BOLTS, [{ opacity: 0, transform: "scale(1.4)" }, { opacity: 1, transform: "scale(2.2)", offset: 0.3 }, { opacity: 0, transform: "scale(2.8) rotate(10deg)" }], { duration: 520, delay: arrives + 80 });
    }
    if (check) {
      const [x, y] = check.map((n, k) => (100 * (n + 0.5)) / size[k]);
      put([0, 0], `<b class="fx-lines" style="--x:${x}%;--y:${y}%;background-position:0 0"></b>`, [{ opacity: 0 }, { opacity: 0.55, offset: 0.3 }, { opacity: 0 }], { duration: 420, delay: arrives }, "width:100%;height:100%;");
      put(check, '<b class="fx-ring" style="border-color:#ff5a4d;box-shadow:0 0 8px #ff2d1f, inset 0 0 8px #ff2d1f"></b>', [{ opacity: 0, transform: "scale(1.9)" }, { opacity: 1, transform: "scale(0.95)", offset: 0.4 }, { opacity: 1, transform: "scale(1.02)", offset: 0.7 }, { opacity: 0, transform: "scale(1)" }], { duration: 620, delay: arrives, easing: "ease-out" });
      put(check, BOLTS, [{ opacity: 0, transform: "scale(1.2)" }, { opacity: 1, offset: 0.35 }, { opacity: 0.2, offset: 0.5 }, { opacity: 1, offset: 0.65 }, { opacity: 0, transform: "scale(1.9) rotate(-8deg)" }], { duration: 560, delay: arrives + 60 });
    }
  }
  function smoke(at, delay) {
    for (const [x, y, big] of [[-26, 16, 0.5], [22, 20, 0.46], [-4, -14, 0.56], [30, -10, 0.34], [-32, -18, 0.32]]) {
      put(at, '<b class="fx-puff"></b>', [{ opacity: 0, transform: "scale(0.1)" }, { opacity: 0.95, transform: `translate(${x}%, ${y}%) scale(${big})`, offset: 0.35 }, { opacity: 0, transform: `translate(${x * 1.7}%, ${y * 1.6 - 16}%) scale(${big * 0.6})` }], { duration: 430, delay, easing: "ease-out" });
    }
  }
  // The strikes of the anime style, each at the moment it lands.
  function strike(delay) {
    const at = taken.at;
    if (striker === "r") return beam(first.from, at, delay - 40);
    if (striker === "b") {
      const turn = 180 * Math.atan2(first.to[1] - first.from[1], first.to[0] - first.from[0]) / Math.PI;
      put(at, '<b class="fx-slash"></b>', [{ opacity: 1, transform: `rotate(${turn}deg) scale(0, 1)` }, { opacity: 1, transform: `rotate(${turn}deg) scale(2.6, 1)`, offset: 0.4 }, { opacity: 0, transform: `rotate(${turn}deg) scale(3, 0)` }], { duration: 380, delay: delay - 40, easing: "ease-out" });
    } else if (striker === "n") {
      for (const [late, wide] of [[0, 3.4], [70, 2.3]]) put(at, '<b class="fx-ring"></b>', [{ opacity: 1, transform: "scale(0.3)" }, { opacity: 0, transform: `scale(${wide})` }], { duration: 460, delay: delay + late, easing: "cubic-bezier(.1,.7,.3,1)" });
      put(at, star(9, 0.8, "#ffd76a", "none"), [{ opacity: 0.9, transform: "scale(0.4)" }, { opacity: 0, transform: "scale(1.9)" }], { duration: 260, delay });
    } else if (striker === "q") {
      put(at, star(14, 0.5, "#ff5fb4", "#ffd34d"), [{ opacity: 1, transform: "scale(0.2)" }, { opacity: 1, transform: "scale(2) rotate(18deg)", offset: 0.4 }, { opacity: 0, transform: "scale(2.6) rotate(26deg)" }], { duration: 460, delay, easing: "ease-out" });
      put(at, BOLTS, [{ opacity: 0, transform: "scale(1)" }, { opacity: 1, transform: "scale(2.5)", offset: 0.2 }, { opacity: 0.2, offset: 0.4 }, { opacity: 1, offset: 0.55 }, { opacity: 0, transform: "scale(3.2) rotate(8deg)" }], { duration: 480, delay });
    } else {
      put(at, star(11, 0.55, "#fff", striker === "k" ? "#ffc23d" : "#ff8a2b"), [{ opacity: 1, transform: "scale(0.3)" }, { opacity: 1, transform: "scale(1.55) rotate(-10deg)", offset: 0.35 }, { opacity: 0, transform: "scale(1.8) rotate(-14deg)" }], { duration: 340, delay, easing: "ease-out" });
    }
  }
  // The laser: a white core in a blue glow, from the rook to the edge of what it hits, and a flash there.
  function beam([x1, y1], [x2, y2], delay) {
    const el = document.createElement("i"), w = wrap.offsetWidth / size[0], h = wrap.offsetHeight / size[1];
    const turn = `rotate(${Math.atan2((y2 - y1) * h, (x2 - x1) * w)}rad)`;
    el.className = "fx-beam";
    el.style.cssText = `left:${(x1 + 0.5) * w}px;top:${(y1 + 0.5) * h}px;width:${Math.hypot((x2 - x1) * w, (y2 - y1) * h)}px;height:${w * 0.46}px;margin-top:${-w * 0.23}px;`;
    layer.append(el);
    const move = el.animate([{ transform: `${turn} scale(0, 0.5)`, opacity: 1 }, { transform: `${turn} scale(1, 1.15)`, opacity: 1, offset: 0.16 }, { transform: `${turn} scale(1, 0.8)`, opacity: 1, offset: 0.3 }, { transform: `${turn} scale(1, 1.1)`, opacity: 1, offset: 0.55 }, { transform: `${turn} scale(1, 0)`, opacity: 0.6 }], { duration: 330 * pace, delay: delay * pace, fill: "both" });
    move.onfinish = move.oncancel = () => el.remove();
    put([x2, y2], star(10, 0.45, "#fff", "#4cc9ff"), [{ opacity: 0, transform: "scale(0.3)" }, { opacity: 1, transform: "scale(1.9) rotate(12deg)", offset: 0.4 }, { opacity: 0, transform: "scale(2.4) rotate(20deg)" }], { duration: 400, delay: delay + 40, easing: "ease-out" });
  }

  // A line of light along the way, gone at once.
  function streak([x1, y1], [x2, y2], delay, color) {
    const el = document.createElement("i"), w = wrap.offsetWidth / size[0], h = wrap.offsetHeight / size[1];
    const long = Math.hypot((x2 - x1) * w, (y2 - y1) * h), turn = Math.atan2((y2 - y1) * h, (x2 - x1) * w);
    el.style.cssText = `left:${(x1 + 0.5) * w}px;top:${(y1 + 0.5) * h}px;width:${long}px;height:${w * 0.13}px;margin-top:${-w * 0.065}px;transform-origin:0 50%;border-radius:99px;background:linear-gradient(90deg, transparent, ${color});`;
    layer.append(el);
    const line = `rotate(${turn}rad)`;
    const move = el.animate([{ transform: `${line} scaleX(0)`, opacity: 0.95 }, { transform: `${line} scaleX(1)`, opacity: 0.8, offset: 0.4 }, { transform: `${line} scale(1, 0)`, opacity: 0 }], { duration: 330 * pace, delay: delay * pace, fill: "both", easing: "ease-out" });
    move.onfinish = move.oncancel = () => el.remove();
  }
  function dust(at, delay) {
    for (const side of [-1, 1]) put(at, "", [{ opacity: 0, transform: `translate(${side * 18}%, 38%) scale(0.12)` }, { opacity: 0.55, offset: 0.15, transform: `translate(${side * 24}%, 36%) scale(0.2)` }, { opacity: 0, transform: `translate(${side * 58}%, 26%) scale(0.36)` }], { duration: 260, delay, easing: "ease-out" }, "border-radius:50%;background:#f4e9d2;");
  }

  function broken({ at, symbol }, [wx, wy], delay) {
    const svg = PIECES[symbol];
    // Whole until it is hit.
    if (delay) put(at, svg, [{ opacity: 1 }, { opacity: 1 }], { duration: delay });
    if (style === "anime" && striker === "p") {
      // Punched off the board, spinning.
      put(at, svg, [{ transform: "none", opacity: 1 }, { transform: `translate(${wx * 260}%, ${wy * 260}%) rotate(${wx < 0 ? -430 : 430}deg) scale(0.6)`, opacity: 0 }], { duration: 480, delay, easing: "cubic-bezier(.1,.6,.6,1)" });
      return;
    }
    if (style === "blade" || (style === "anime" && striker === "b")) {
      // Cut from the lower left to the upper right: the upper half slides off.
      const halves = [["polygon(0 0, 100% 0, 100% 22%, 0 72%)", 26, -16, 12], ["polygon(0 72%, 100% 22%, 100% 100%, 0 100%)", -14, 14, -7]];
      for (const [clip, x, y, turn] of halves) put(at, svg, [{ opacity: 1, transform: "none" }, { opacity: 1, transform: "none", offset: 0.22 }, { opacity: 0, transform: `translate(${x}%, ${y}%) rotate(${turn}deg)` }], { duration: 480, delay, easing: "ease-in" }, `clip-path:${clip};`);
      if (style === "blade") put(at, '<b class="fx-cut"></b>', [{ opacity: 0, transform: "scale(0.2)" }, { opacity: 1, transform: "scale(1.25)", offset: 0.35 }, { opacity: 0, transform: "scale(1.45)" }], { duration: 260, delay });
      return;
    }
    if (style === "arcade") {
      const fill = symbol === symbol.toUpperCase() ? ["#fff6df", "#e8d3a4", "#c9a76a"] : ["#3a3746", "#5d5970", "#17151e"];
      for (let k = 0; k < 14; k++) {
        const turn = (2 * Math.PI * k) / 14, away = 45 + ((k * 37) % 40), x = Math.cos(turn) * away, y = Math.sin(turn) * away;
        put(at, `<b style="position:absolute;inset:42%;background:${fill[k % 3]}"></b>`, [{ transform: "none", opacity: 1 }, { transform: `translate(${x}%, ${y - 22}%)`, opacity: 1, offset: 0.55 }, { transform: `translate(${x * 1.25}%, ${y + 34}%)`, opacity: 0 }], { duration: 520, delay, easing: "steps(9, end)" });
      }
      const points = POINTS[symbol.toLowerCase()];
      if (points) put(at, `<b class="fx-points">+${points}</b>`, [{ opacity: 0, transform: "translateY(0)" }, { opacity: 1, transform: "translateY(-30%)", offset: 0.2 }, { opacity: 1, transform: "translateY(-55%)", offset: 0.75 }, { opacity: 0, transform: "translateY(-62%)" }], { duration: 760, delay, easing: "steps(12, end)" }, `z-index:2;${at[1] === 0 ? "margin-top:6%;" : ""}`);
      return;
    }
    // Eight shards around a point off the middle. They fly on in the direction of the blow.
    const heart = [46, 58], rim = [[0, 0], [42, 0], [100, 0], [100, 48], [100, 100], [58, 100], [0, 100], [0, 44]];
    rim.forEach((a, k) => {
      const b = rim[(k + 1) % rim.length], mid = [(a[0] + b[0]) / 2 - heart[0], (a[1] + b[1]) / 2 - heart[1]], long = Math.hypot(...mid);
      const x = (mid[0] / long) * 48 + wx * 62, y = (mid[1] / long) * 42 + wy * 62, turn = (k % 2 ? 1 : -1) * (50 + 17 * k);
      put(at, svg, [{ opacity: 1, transform: "none" }, { opacity: 1, transform: `translate(${x * 0.65}%, ${y * 0.65 - 10}%) rotate(${turn * 0.6}deg)`, offset: 0.45 }, { opacity: 0, transform: `translate(${x}%, ${y + 16}%) rotate(${turn}deg) scale(0.7)` }],
        { duration: 500, delay, easing: "cubic-bezier(.15,.6,.5,1)" }, `clip-path:polygon(${heart[0]}% ${heart[1]}%, ${a[0]}% ${a[1]}%, ${b[0]}% ${b[1]}%);transform-origin:${heart[0]}% ${heart[1]}%;`);
    });
  }
}
/** Mate in the anime style: a red and gold aura around the king that lost, and lines that run to it. */
export function mateFx(wrap, [col, row], size = [8, 8]) {
  if (look.motion !== "anime" || !wrap) return;
  const layer = layerOf(wrap), pace = PACE[look.speed];
  for (const [css, html, frames, time] of [
    ["inset:0;", `<b class="fx-lines" style="--x:${(100 * (col + 0.5)) / size[0]}%;--y:${(100 * (row + 0.5)) / size[1]}%"></b>`, [{ opacity: 0 }, { opacity: 0.7, offset: 0.2 }, { opacity: 0 }], 900],
    [`left:${(100 * col) / size[0]}%;top:${(100 * row) / size[1]}%;width:${100 / size[0]}%;height:${100 / size[1]}%;transform-origin:50% 90%;`, '<b class="fx-aura" style="--glow:#ff5a2b"></b>',
      [{ opacity: 0, transform: "scale(1, 0.4)" }, { opacity: 1, transform: "scale(2.6, 3.1)", offset: 0.25 }, { opacity: 0.85, transform: "scale(2.2, 2.7)", offset: 0.45 }, { opacity: 0.95, transform: "scale(2.5, 3)", offset: 0.65 }, { opacity: 0, transform: "scale(1.6, 3.8)" }], 1200]]) {
    const el = document.createElement("i");
    el.style.cssText = css;
    el.innerHTML = html;
    layer.append(el);
    el.animate(frames, { duration: time * pace, fill: "both", easing: "ease-out" }).onfinish = () => el.remove();
  }
}

/** The square of a king of `side` ("w", "b") that something attacks, or "". position: { e4: "P" }. */
export function checked(position, side) {
  const own = (ch) => (ch === ch.toUpperCase()) === (side === "w");
  const king = Object.keys(position).find((sq) => position[sq] === (side === "w" ? "K" : "k"));
  if (!king) return "";
  const at = (x, y) => position["abcdefgh"[x] + y] || "", x0 = "abcdefgh".indexOf(king[0]), y0 = Number(king[1]);
  const hits = (x, y, kinds) => { const ch = at(x, y); return Boolean(ch) && !own(ch) && kinds.includes(ch.toLowerCase()); };
  for (const [a, b] of [[1, 2], [2, 1]]) for (const sx of [1, -1]) for (const sy of [1, -1]) if (hits(x0 + a * sx, y0 + b * sy, "n")) return king;
  const up = side === "w" ? 1 : -1;
  if (hits(x0 - 1, y0 + up, "p") || hits(x0 + 1, y0 + up, "p")) return king;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) {
    let x = x0 + dx, y = y0 + dy;
    while (x >= 0 && x < 8 && y > 0 && y < 9 && !at(x, y)) { x += dx; y += dy; }
    if (hits(x, y, dx && dy ? "bq" : "rq")) return king;
  }
  return "";
}

/** A star with `n` points on one square; `deep`: how far the hollows go in. */
const star = (n, deep, inside, outside) => {
  const ring = (big) => Array.from({ length: 2 * n }, (_, k) => {
    const far = big * (k % 2 ? deep : k % 4 ? 0.82 : 1), turn = (Math.PI * k) / n;
    return `${(22.5 + far * Math.sin(turn)).toFixed(1)},${(22.5 - far * Math.cos(turn)).toFixed(1)}`;
  }).join(" ");
  return `<svg class="fx-star" viewBox="0 0 45 45"><polygon points="${ring(22)}" fill="${outside}"/><polygon points="${ring(15)}" fill="${inside}"/></svg>`;
};
const BOLTS = `<svg class="fx-star" viewBox="0 0 45 45" fill="none" stroke="#fff3b0" stroke-width="1.3" stroke-linejoin="bevel">${[20, 95, 160, 235, 310].map((turn) => `<path transform="rotate(${turn} 22.5 22.5)" d="M22.5 17l-2-5 3.5-1-2.5-5 3-1-1.5-4"/>`).join("")}</svg>`;
const SHADOW = "border-radius:50%;background:radial-gradient(closest-side, #000, transparent);";

// Wood on wood, made on the spot: a short low tone and a click; a capture is deeper and has a crack in it.
let audio = null;
function knock(taken, delay) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const at = audio.currentTime + delay / 1000;
    const tone = (from, to, long, loud) => {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.setValueAtTime(from, at);
      osc.frequency.exponentialRampToValueAtTime(to, at + long);
      gain.gain.setValueAtTime(loud, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + long);
      osc.connect(gain).connect(audio.destination);
      osc.start(at); osc.stop(at + long);
    };
    const crack = (long, loud, pitch) => {
      const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * long), audio.sampleRate), data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
      const from = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
      from.buffer = buffer; filter.type = "bandpass"; filter.frequency.value = pitch; gain.gain.value = loud;
      from.connect(filter).connect(gain).connect(audio.destination);
      from.start(at);
    };
    tone(taken ? 210 : 320, taken ? 90 : 170, taken ? 0.13 : 0.08, 0.35);
    crack(taken ? 0.12 : 0.03, taken ? 0.5 : 0.35, taken ? 1500 : 2400);
  } catch (err) { /* a browser without sound */ }
}
