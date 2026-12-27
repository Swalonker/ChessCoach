// The sound of the pieces: a soft knock of wood on felt for every move, a deeper one when a piece is taken, and
// a small bell over the first move of a game (Sebastian, 2026-12-27: "the first move you make has a little ...
// and then after that you make like plop plop, just like normal chess moves").
// Made on the spot, so there is no file to load and nothing borrowed. Settings: Sound.

import { sounds } from "./firststep.js?v=2026123131m";

/** Lays one sound out in an AudioContext (or an OfflineAudioContext) from `t` on: "move", "take" or "first". */
export function lay(ctx, what, t = ctx.currentTime + 0.01) {
  const out = ctx.createGain();
  out.gain.value = 0.55;
  out.connect(ctx.destination);
  // The body of the piece: a low tone that falls quickly.
  const plop = (at, from, to, long, loud) => {
    const tone = ctx.createOscillator(), g = ctx.createGain();
    tone.frequency.setValueAtTime(from, at);
    tone.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    tone.connect(g).connect(out);
    tone.start(at);
    tone.stop(at + long + 0.02);
  };
  // Where it touches the board: a breath of noise, a few thousandths of a second.
  const tap = (at, long, loud, pitch) => {
    const data = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * long), ctx.sampleRate), all = data.getChannelData(0);
    for (let i = 0; i < all.length; i++) all[i] = (Math.random() * 2 - 1) * (1 - i / all.length) ** 3;
    const from = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain();
    from.buffer = data;
    band.type = "bandpass";
    band.frequency.value = pitch;
    band.Q.value = 0.8;
    g.gain.value = loud;
    from.connect(band).connect(g).connect(out);
    from.start(at);
  };
  if (what === "take") {
    plop(t, 300, 95, 0.12, 0.8);
    tap(t, 0.05, 0.5, 1500);
    plop(t + 0.07, 240, 110, 0.07, 0.3);                 // the taken piece leaves the board
    return 0.2;
  }
  plop(t, 380, 150, 0.085, 0.7);
  tap(t, 0.025, 0.35, 2200);
  if (what !== "first") return 0.1;
  // The game begins: two soft notes of a bell, a fifth apart, over the knock.
  for (const [hz, from, loud] of [[783.99, 0.02, 0.16], [1174.66, 0.13, 0.12]]) {
    const bell = ctx.createOscillator(), g = ctx.createGain();
    bell.type = "sine";
    bell.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t + from);
    g.gain.exponentialRampToValueAtTime(loud, t + from + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + from + 0.55);
    bell.connect(g).connect(out);
    bell.start(t + from);
    bell.stop(t + from + 0.6);
  }
  return 0.75;
}

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
const row = (position, rank) => "abcdefgh".split("").map((file) => position[file + rank] || "1").join("");
const isStart = (position) => Object.keys(position).length === 32
  && [8, 7, 2, 1].map((rank) => row(position, rank)).join("/") === START.replace(/\/8/g, "");

/**
 * The sound of the step from one position ({ e2: "P", ... }) to the next: none when nothing moved or when it
 * is another position altogether. A move back to the start of a game is silent: that is setting up the board.
 */
export function soundOf(before, after) {
  if (!before || !after) return "";
  const changed = Object.keys({ ...before, ...after }).filter((sq) => before[sq] !== after[sq]);
  if (!changed.length || changed.length > 6) return "";
  if (!changed.some((sq) => after[sq]) || isStart(after)) return "";
  if (isStart(before)) return "first";
  return Object.keys(after).length < Object.keys(before).length ? "take" : "move";
}

let ctx = null, last = -1;
/** Plays it. A browser is silent until the first tap on the page; a move before that makes no sound. */
export function moveSound(what) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!what || !Audio || !sounds() || document.hidden) return;
  try {
    ctx = ctx || new Audio();
    if (ctx.state !== "running") { ctx.resume().catch(() => {}); if (ctx.state !== "running" && !navigator.userActivation?.isActive) return; }
    if (ctx.currentTime - last < 0.05) return;           // one move, told twice
    last = ctx.currentTime;
    lay(ctx, what);
  } catch (err) { /* without a sound */ }
}
