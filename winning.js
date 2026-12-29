// The positions of "Who is winning?": from the games of strong players on Lichess, each with one clear
// answer and a reason you can see on the board (winning/positions.json, made by tools/build_winning.py).
// The page is winningview.js; the Daily routine takes a few of them with winningQuestions().
//
// A question: { id, fen, me: "w" | "b" (you), last: "e2e4" (the move just played), answer: a place in CHOICES,
//   set: "count" | "look" | "trap" | "fine" | "theory" (the last two: tools/build_winning_hard.py), text: why, in a sentence or two, why: "material" | "king" | "room" | "pawn" |
//   "bishops" | "even", arrows: ["d6d8"], rings: ["g8"], lane: ["e4"] (what the better pieces reach),
//   cp: the verdict in hundredths of a pawn, + is good for you,
//   signs: [pieces, kings, room, pawns] in pawns, + is good for you, line: how it goes on }.
// The arrows, rings and squares belong to the answer: they give it away.

const V = "20261232i";
const KEY = "chess-coach.winning";       // { level (your own choice), seen: { id: [right the last time: 1 or 0, when (ms)] } }

export const CHOICES = ["You're winning", "Even", "You're losing"];
// How hard (Sebastian, 2026-12-28: "make sure that you can select the difficulty and have the standard difficulty
// based on your highest puzzle elo ... more than just counting how many pawns somebody has ... some technical
// insight as well"). Easy: whoever has more, wins. Medium: the same pieces, or more that does not win. Hard: a reason
// of technique decides (a knight nobody can drive away, weak pawns, a rook on the seventh ...). Expert: those, and
// the endings a strong player knows by heart.
export const LEVELS = [{ id: "easy", name: "Easy", sets: ["count"] }, { id: "medium", name: "Medium", sets: ["look", "trap"] },
  { id: "hard", name: "Hard", sets: ["fine"] }, { id: "expert", name: "Expert", sets: ["fine", "theory"] }];
/** The level for a puzzle rating (your highest), until you choose one yourself. */
export const levelFor = (rating) => (!rating || rating < 1000 ? "easy" : rating < 1400 ? "medium" : rating < 1800 ? "hard" : "expert");
const setsOf = (level) => (LEVELS.find((l) => l.id === level) || LEVELS[0]).sets;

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
  for (const id of Object.keys(sets)) sets[id] = sets[id].map((p) => ({ arrows: [], rings: [], lane: [], ...p, answer: 1 - p.answer, set: id }));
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

/** A round of a level on the page, its sets in equal parts. The very first position is the same for everybody: the page comes with it on the board. */
export async function round(level, n) {
  const all = await load(), lists = setsOf(level).map((id) => all[id]), first = Object.keys(read().seen).length ? null : lists[0][0];
  const skip = new Set(first ? [first.id] : []), left = n - skip.size;
  const rest = shuffled(lists.flatMap((list, i) => some(list, Math.floor(left / lists.length) + (i < left % lists.length ? 1 : 0), skip)));
  return first ? [first, ...rest] : rest;
}

/** `count` questions for a player of `rating` (or null), without the ids in `skip`: from the sets of the level that goes with it. */
export async function winningQuestions({ rating = null, count = 3, skip = [] } = {}) {
  const sets = await load(), not = new Set(skip), out = [];
  const mix = shuffled(setsOf(levelFor(rating)));
  for (let i = 0; i < count; i++) {
    const [p] = some(sets[mix[i % mix.length]], 1, not);
    if (!p) continue;
    not.add(p.id);
    out.push(p);
  }
  return out;
}
