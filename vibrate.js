// You feel your move in the hand, and a wrong one twice (Options: Vibration).
//
// Android lets every website do it. An iPhone has one thing only: a switch clicks in the hand when a
// finger taps it or its label, once, and not when a script does it. So there the board stands in the
// label of a switch that nobody sees, and the tap that plays a move works the switch. A piece that is
// dragged gives nothing on an iPhone: a drag ends in no tap.

const KEY = "chess-coach.vibration";
const kind = /Android/.test(navigator.userAgent) && navigator.vibrate ? "android"
  : /iPhone|iPod/.test(navigator.userAgent) && "switch" in HTMLInputElement.prototype ? "iphone" : "";

/** "android", "iphone", or "" where nothing can be felt. */
export const feels = kind;

export function vibrates() {
  try { return Boolean(kind) && localStorage.getItem(KEY) !== "false"; } catch (err) { return Boolean(kind); }
}
export function setVibration(on) {
  try { localStorage.setItem(KEY, String(Boolean(on))); } catch (err) { /* a convenience only */ }
}

const PATTERN = { move: 15, take: 30, wrong: [30, 60, 30] };         // milliseconds: on, off, on
let armed = false;                                                   // iPhone: this tap played a move

export function buzz(what) {
  if (!vibrates()) return;
  if (kind === "android") navigator.vibrate(PATTERN[what]);
  else if (what !== "wrong") armed = true;
}

/** On an iPhone: the board in the label of its switch. Elsewhere the board stays where it is. */
export function seat(board) {
  if (kind !== "iphone" || board.closest(".board-tick")) return;
  const label = document.createElement("label");
  label.className = "board-tick";
  label.innerHTML = '<input type="checkbox" switch inert aria-hidden="true">';
  board.before(label);
  label.prepend(board);
  label.addEventListener("pointerdown", () => { armed = false; }, true);
  label.addEventListener("click", (event) => {
    if (event.target === label.lastChild) return;                    // the switch itself: it has just clicked
    if (!armed) event.preventDefault();
    armed = false;
  });
}
