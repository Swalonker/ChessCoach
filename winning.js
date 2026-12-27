// The positions of "Who is winning?": from the games of strong players on Lichess, each with one clear
// answer and a reason you can see on the board (winning/positions.json, made by tools/build_winning.py).
// The page is winningview.js; the Daily routine takes a few of them with winningQuestions().
//
// A question: { id, fen, me: "w" | "b" (you), last: "e2e4" (the move just played), answer: a place in CHOICES,
//   set: "count" | "look" | "trap", text: why, in a sentence or two, why: "material" | "king" | "room" | "pawn" |
//   "bishops" | "even", arrows: ["d6d8"], rings: ["g8"], lane: ["e4"] (what the better pieces reach),
//   cp: the verdict in hundredths of a pawn, + is good for you,
//   signs: [pieces, kings, room, pawns] in pawns, + is good for you, line: how it goes on }.
// The arrows, rings and squares belong to the answer: they give it away.

const V = "2026123131m";
const KEY = "chess-coach.winning";       // { set, seen: { id: [right the last time: 1 or 0, when (ms)] } }

export const CHOICES = ["You're winning", "Even", "You're losing"];
export const SETS = [{ id: "count", name: "Count" }, { id: "look", name: "Same pieces" }, { id: "trap", name: "Traps" }];

export function read() {
  try { return { seen: {}, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (err) { return { seen: {} }; }
}
export function write(kept) {
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (err) { /* this visit only */ }
}
/** How a position went: a missed one comes back. */
export function remember(id, right) {
  const kept = read();
  kept.seen[id] = [right ? 1 : 0, Date.now()];
  write(kept);
}

const GOOD = "#2e9e5b", BAD = "#c94f4f", LEVEL = "#d9a441";
/** What the board shows with the answer, for Board.show: { arrows, lane }. Your pieces' arrows are green, theirs red. */
export function marksOf(p) {
  // Whose the drawing is: of the pieces its arrows start from, or of the king or the shut-in pieces that are ringed.
  const at = (sq) => { let f = 0; for (const c of p.fen.split(" ")[0].split("/")[8 - Number(sq[1])]) { if (/\d/.test(c)) f += Number(c); else { if ("abcdefgh"[f] === sq[0]) return c < "a" ? "w" : "b"; f += 1; } } return ""; };
  const mine = p.arrows.length ? at(p.arrows[0]) === p.me : p.rings.length ? at(p.rings[0]) !== p.me : true;
  const color = p.why === "bishops" ? LEVEL : mine ? GOOD : BAD;
  return { arrows: [...p.rings.map((square) => ({ square, color })), ...p.arrows.map((uci) => ({ uci, color }))], lane: p.lane };
}

let all = null;
export async function load() {
  if (all) return all;
  const res = await fetch(new URL(`./winning/positions.json?v=${V}`, import.meta.url));
  if (!res.ok) throw new Error(`positions: ${res.status}`);
  const sets = await res.json();
  for (const { id } of SETS) sets[id] = sets[id].map((p) => ({ arrows: [], rings: [], lane: [], ...p, answer: 1 - p.answer, set: id }));
  return (all = sets);
}

const shuffled = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
/** `n` positions of a set: up to three you missed, then ones you have not seen, then the ones seen longest ago. */
function some(list, n, skip = new Set()) {
  const { seen } = read(), open = list.filter((p) => !skip.has(p.id));
  const missed = shuffled(open.filter((p) => seen[p.id] && !seen[p.id][0])).slice(0, Math.floor(n * 0.3));
  // The three answers in turn, so that none can be guessed from what came before.
  const kinds = shuffled([0, 1, 2]).map((a) => shuffled(open.filter((p) => !seen[p.id] && p.answer === a))), fresh = [];
  while (kinds.some((k) => k.length)) for (const k of kinds) if (k.length) fresh.push(k.pop());
  const old = open.filter((p) => seen[p.id] && !missed.includes(p)).sort((a, b) => seen[a.id][1] - seen[b.id][1]);
  return shuffled([...missed, ...fresh, ...old].slice(0, n));
}

/** A round on the page. The very first position is the same for everybody: the page comes with it on the board. */
export async function round(set, n) {
  const list = (await load())[set], first = Object.keys(read().seen).length ? null : list[0];
  return first ? [first, ...some(list, n - 1, new Set([first.id]))] : some(list, n);
}

/** `count` questions for a player of `rating` (or null), without the ids in `skip`: the lower the rating, the more there is to count. */
export async function winningQuestions({ rating = null, count = 3, skip = [] } = {}) {
  const sets = await load(), not = new Set(skip), out = [];
  const mix = !rating || rating < 1000 ? ["count", "count", "look"] : rating < 1400 ? ["count", "look", "trap"] : ["look", "trap", "trap"];
  for (let i = 0; i < count; i++) {
    const [p] = some(sets[mix[i % mix.length]], 1, not);
    if (!p) continue;
    not.add(p.id);
    out.push(p);
  }
  return out;
}
