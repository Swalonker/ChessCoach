// How the board looks and feels to this player: its colours, the pieces, how they move, how you move
// them. Chosen in the window "Board and pieces" (lookview.js, opened from Options), kept in this
// browser and with the account. index.html sets the colours before the first paint, from the same key.

const KEY = "chess-coach.look";

export const BOARDS = [["walnut", "Walnut"], ["oak", "Oak"], ["marble", "Marble"], ["forest", "Forest"], ["ocean", "Ocean"], ["ice", "Ice"],
  ["slate", "Slate"], ["midnight", "Midnight"], ["grape", "Grape"], ["arcade", "Arcade"], ["candy", "Candy"], ["coral", "Coral"]];      // their colours: style.css, [data-squares]
export const PIECE_SETS = [["classic", "Classic"], ["wood", "Wooden"], ["bold", "Bold"], ["anime", "Anime"], ["neon", "Neon"], ["buddies", "Buddies"], ["pixel", "Pixel"]];
export const MOTIONS = [["slide", "Simple"], ["anime", "Anime"], ["alive", "Alive"], ["blade", "Blade"], ["arcade", "Arcade"], ["none", "None"]];
export const SPEEDS = [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]];
export const HANDS = [["both", "Tap or drag"], ["tap", "Tap squares"], ["drag", "Drag pieces"]];
const LISTS = { board: BOARDS, pieces: PIECE_SETS, motion: MOTIONS, speed: SPEEDS, hand: HANDS };
const USUAL = { board: "walnut", pieces: "classic", motion: "slide", speed: "normal", hand: "both", dots: true, last: true, coords: true, sound: false };

function read() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (err) { /* the usual look */ }
  const out = { ...USUAL };
  for (const key in USUAL) {
    const value = saved && saved[key];
    if (LISTS[key] ? LISTS[key].some(([id]) => id === value) : typeof value === "boolean") out[key] = value;
  }
  return out;
}

/** What is chosen now. */
export const look = read();

function paint() {
  const root = document.documentElement.dataset;
  root.squares = look.board;
  for (const key of ["dots", "last", "coords"]) if (look[key]) delete root[`no${key}`]; else root[`no${key}`] = "";
}
paint();

const listeners = [];
/** act(before): something was chosen, here or on another device. */
export const onLook = (act) => { listeners.push(act); };
function changed(now) {
  const before = { ...look };
  if (Object.keys(now).every((key) => now[key] === before[key])) return;
  Object.assign(look, now);
  paint();
  for (const act of listeners) act(before);
}
export function choose(key, value) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...look, [key]: value })); } catch (err) { /* for this visit only */ }
  changed({ [key]: value });
}
/** An account can bring other choices from another device. */
export const readLook = () => changed(read());
