// Which opening to learn next, counted from your games (Sebastian, 2026-12-27: "I want the app to also say ... this would be
// the time to study a new opening. Or this would be the time to learn the Alapin").
//
// Your games are sorted by what the other side did first: as White their answer to your first move (1.e4 c5), as Black
// their first move. Each of those has one opening of the site that answers it: the one you study, else the one you play,
// else the usual one. What costs you points, comes often and has few lines learned is what to learn next. It is time for it
// when it costs you a lot, when you already began it, or when you are not in the middle of two other openings.
//
// No page and no storage here: openpath.js hands in the openings with their lines and draws the answer.

/** Parts of the courses that answer something and have no page of their own among the openings (openingsdata.js has the same fields). */
export const MORE = [
  { id: "vs-french", name: "Against the French", side: "w", course: "rep-e4", key: "e2e4 e7e6", line: ["e4 e6"] },
  { id: "vs-caro", name: "Against the Caro-Kann", side: "w", course: "rep-e4", key: "e2e4 c7c6", line: ["e4 c6"] },
  { id: "vs-scandi", name: "Against the Scandinavian", side: "w", course: "rep-e4", key: "e2e4 d7d5", line: ["e4 d5"] },
  { id: "vs-pirc", name: "Against the Pirc", side: "w", course: "rep-e4", key: "e2e4 d7d6", line: ["e4 d6"] },
  { id: "vs-alekhine", name: "Against the Alekhine", side: "w", course: "rep-e4", key: "e2e4 g8f6", line: ["e4 Nf6"] },
  { id: "vs-english", name: "Against the English", side: "b", course: "rep-qgd", key: "c2c4", line: ["c4"] },
  { id: "vs-reti", name: "Against 1.Nf3", side: "b", course: "rep-qgd", key: "g1f3", line: ["Nf3"] },
];
// Where you neither study nor play anything yet, the opening that is simplest to begin with comes first.
const USUAL = ["italian", "alapin", "london", "e5", "qgd"];

const NEWEST = 200;        // your games of now
const FEW = 3;             // games before something counts as met
const OFTEN = 0.08;        // and it comes in at least one game in twelve of that colour
const KNOWN = 0.5;         // half of its lines learned: you have an answer
const IN_HAND = 0.3;       // an opening you study is no longer "in the middle" from here ...
const IN_HAND_LINES = 6;   // ... or from this many lines
const COSTS = 40;          // a score under this, in at least COSTS_GAMES games, cannot wait
const COSTS_GAMES = 5;
const BUSY = 2;            // openings in the middle at once

const begins = (moves, way, n = Math.min(moves.length, way.length)) => n > 0 && way.slice(0, n).every((uci, i) => moves[i] === uci);

/**
 * openings: [{ id, name, side, ways: [[uci, ...]], lines: [{ id, ucis: [uci, ...] }], learned: how many of them you know }]
 * games:    [{ me: "w" | "b", ucis: its first moves (four are enough), result: "Win" | "Draw" | "Loss" }], newest first
 * Returns null when your games show nothing to learn, else
 *   { now: it is time, pick, first: the opening to finish before it (when !now), then: [the next ones] }, each one
 *   { o (the opening), moves (UCI: what was played before your answer), reply (your answer, UCI, or ""), games, of (your games with
 *     that colour), share (0 to 1), score (0 to 100), learned, total, fresh: [ids of its lines you do not know] }.
 */
export function nextOpening({ openings, games }) {
  const recent = games.filter((g) => g.ucis && g.ucis.length >= (g.me === "w" ? 2 : 1)).slice(0, NEWEST);
  const sides = { w: 0, b: 0 }, met = new Map();
  for (const g of recent) {
    const moves = g.ucis.slice(0, g.me === "w" ? 2 : 1), key = `${g.me}:${moves.join(" ")}`;
    sides[g.me] += 1;
    if (!met.has(key)) met.set(key, { side: g.me, moves, games: [] });
    met.get(key).games.push(g);
  }
  const part = (o) => (o.lines.length ? o.learned / o.lines.length : 0);
  const found = [];
  for (const m of met.values()) {
    const n = m.games.length, of = sides[m.side], share = n / of;
    if (n < FEW || share < OFTEN) continue;
    // The openings that answer it, and the one that is yours: studied, played, usual.
    const fits = openings.filter((o) => o.side === m.side && o.lines.length && o.ways.some((w) => begins(m.moves, w)));
    if (!fits.length) continue;
    const plays = (o) => m.games.filter((g) => o.ways.some((w) => w.length > m.moves.length && begins(g.ucis, w))).length / n;
    const worth = (o) => 2 * part(o) + plays(o) + (USUAL.includes(o.id) ? 0.05 : 0);
    const o = fits.reduce((best, x) => (worth(x) > worth(best) ? x : best));
    if (part(o) >= KNOWN) continue;
    const points = m.games.reduce((sum, g) => sum + (g.result === "Win" ? 1 : g.result === "Loss" ? 0 : 0.5), 0), score = Math.round((100 * points) / n);
    const way = o.ways.find((w) => w.length > m.moves.length && begins(m.moves, w)), line = o.lines.find((l) => l.ucis.length > m.moves.length && begins(m.moves, l.ucis));
    found.push({ o, moves: m.moves, reply: way ? way[m.moves.length] : line ? line.ucis[m.moves.length] : "", games: n, of, share, score,
      learned: o.learned, total: o.lines.length, fresh: o.fresh || [],
      need: share * (1 - part(o)) * (0.5 + 2 * (Math.max(0, 50 - score) / 50) * Math.min(1, n / 6)) });
  }
  // One opening can answer several things (the English, the London): it is named once, with what weighs most.
  found.sort((a, b) => b.need - a.need);
  const list = found.filter((f, i) => found.findIndex((x) => x.o.id === f.o.id) === i);
  if (!list.length) return null;
  // What costs you a lot does not wait; else the one that weighs most.
  const costs = (f) => f.score < COSTS && f.games >= COSTS_GAMES;
  const pick = list.find(costs) || list[0], then = list.filter((f) => f !== pick);
  // What you are in the middle of: begun, and neither far along nor the one picked.
  const busy = openings.filter((o) => o.id !== pick.o.id && o.learned > 0 && o.learned < o.lines.length && part(o) < IN_HAND && o.learned < IN_HAND_LINES)
    .sort((a, b) => part(b) - part(a));
  const now = pick.learned > 0 || costs(pick) || busy.length < BUSY;
  const first = now ? null : { o: busy[0], learned: busy[0].learned, total: busy[0].lines.length };
  return { now, pick, first, then: then.filter((f) => !first || f.o.id !== first.o.id).slice(0, 2) };
}
