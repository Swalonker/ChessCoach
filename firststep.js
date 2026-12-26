// The sound of the big button on the home page: one deep footstep, then a low horn that opens (Sebastian, 2026-12-26: "it is a
// long road. But when you press this button, it feels like the first step. And it has a sound like this as well").
// Made on the spot, so there is no file to load. Settings: Sound.

const KEY = "chess-coach.sound";
export function sounds() {
  try { return localStorage.getItem(KEY) !== "false"; } catch (err) { return true; }
}
export function setSounds(on) {
  try { localStorage.setItem(KEY, String(Boolean(on))); } catch (err) { /* a convenience only */ }
}

const LONG = 2.6;                     // seconds
/** Lays the sound out in an AudioContext (or an OfflineAudioContext) from `t` on. */
export function lay(ctx, t = ctx.currentTime + 0.02) {
  const out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(ctx.destination);
  const env = (points) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    for (const [at, v] of points) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t + at);
    g.connect(out);
    return g;
  };
  // The foot comes down: a low knock, and the ground under it.
  const knock = ctx.createOscillator();
  knock.frequency.setValueAtTime(130, t);
  knock.frequency.exponentialRampToValueAtTime(42, t + 0.16);
  knock.connect(env([[0.006, 0.9], [0.34, 0.0001]]));
  knock.start(t);
  knock.stop(t + 0.4);
  const gravel = ctx.createBufferSource(), data = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.2), ctx.sampleRate), low = ctx.createBiquadFilter();
  data.getChannelData(0).forEach((x, i, all) => { all[i] = Math.random() * 2 - 1; });
  gravel.buffer = data;
  low.type = "lowpass";
  low.frequency.value = 700;
  gravel.connect(low).connect(env([[0.004, 0.22], [0.15, 0.0001]]));
  gravel.start(t);
  // The horn: D, its fifth and the octave, two voices each, opening from dark to clear.
  const horn = ctx.createBiquadFilter();
  horn.type = "lowpass";
  horn.frequency.setValueAtTime(140, t);
  horn.frequency.exponentialRampToValueAtTime(1100, t + 1.1);
  horn.frequency.exponentialRampToValueAtTime(220, t + LONG);
  horn.connect(env([[0.14, 0.0002], [0.75, 0.26], [1.3, 0.24], [LONG, 0.0001]]));
  for (const [hz, from, loud] of [[73.42, 0.12, 0.5], [110, 0.12, 0.4], [146.83, 0.5, 0.34]]) for (const off of [-4, 4]) {
    const tone = ctx.createOscillator(), g = ctx.createGain();
    tone.type = "sawtooth";
    tone.frequency.value = hz;
    tone.detune.value = off;
    g.gain.setValueAtTime(0.0001, t + from);
    g.gain.exponentialRampToValueAtTime(loud, t + from + 0.4);
    tone.connect(g).connect(horn);
    tone.start(t + from);
    tone.stop(t + LONG);
  }
  return LONG;
}

let ctx = null;
/** Plays it. Call it from a tap: a browser is silent before one. */
export function firstStep() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!sounds() || !Audio) return;
  try {
    ctx = ctx || new Audio();
    Promise.resolve(ctx.state === "running" ? null : ctx.resume()).then(() => lay(ctx)).catch(() => {});
  } catch (err) { /* without a sound */ }
}
