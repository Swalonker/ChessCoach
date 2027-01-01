// How the board looks to this player: its colours, the pieces, how fast they move, what is marked on it.
// Chosen under Profile > Appearance (lookview.js), kept in this browser and with the account.
// index.html sets the colours before the first paint, from the same key.

const KEY = "chess-coach.look";

export const BOARDS = [["walnut", "Walnut"], ["oak", "Oak"], ["marble", "Marble"], ["forest", "Forest"], ["ocean", "Ocean"], ["ice", "Ice"],
  ["slate", "Slate"], ["midnight", "Midnight"], ["grape", "Grape"], ["arcade", "Arcade"], ["candy", "Candy"], ["coral", "Coral"]];      // their colours: style.css, [data-squares]
export const PIECE_SETS = [["classic", "Classic"], ["wood", "Wooden"], ["bold", "Bold"], ["anime", "Anime"], ["neon", "Neon"], ["buddies", "Buddies"], ["pixel", "Pixel"]];
export const SPEEDS = [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"], ["none", "Instant"]];
export const MARKS = [["gold", "Gold"], ["green", "Green"], ["blue", "Blue"], ["red", "Red"]];          // the colour of the last move and the chosen piece
const LISTS = { board: BOARDS, pieces: PIECE_SETS, speed: SPEEDS, mark: MARKS };
const USUAL = { board: "walnut", pieces: "classic", speed: "normal", mark: "gold", dots: true, last: true, coords: true };
/** How long a piece takes from one square to the next, in milliseconds. */
export const SLIDE = { slow: 480, normal: 240, fast: 120, none: 0 };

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
  root.mark = look.mark;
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
