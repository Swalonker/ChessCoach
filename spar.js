// Opening sparring: a bot that opens the way your own opponents did.
//
// From the games you loaded, every move the other side played in the first
// twelve moves is counted. The bot then plays those moves as often as your
// opponents did, so the positions you get are the ones you really meet. Once a
// position was never on your board before, the coach plays on at your level.
//
// Two views of the same games:
//   tree   the moves in order from the first one, for the page (what they play,
//          how often, how you scored, what you usually answer)
//   book   what they played per position, for the game (a position reached by
//          another move order still counts)

export const SPAR_PLIES = 24;

const spot = (fen) => fen.split(" ").slice(0, 4).join(" ");
const node = (up, m, ply) => ({ up, uci: m ? m.uci : "", san: m ? m.san : "", fen: m ? m.after : START, ply,
  n: 0, wins: 0, draws: 0, losses: 0, names: {}, kids: new Map() });
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

// "Sicilian Defense: Najdorf Variation" as a name, "B90" (all Chess.com keeps) as none.
const named = (text) => (text && !/^[A-E]\d\d$/.test(text) ? text : "");

/**
 * games: the analysed games (colour "White"/"Black", result, opening, pgn);
 * me: "w" or "b"; plies(game): its moves as [{ uci, san, before, after }].
 * Returns { tree, book, games } for your games with that colour.
 */
export function sparData(games, me, plies) {
  const tree = node(null, null, 0), book = {};
  let count = 0;
  for (const g of games) {
    if ((g.colour === "White" ? "w" : "b") !== me) continue;
    const moves = plies(g).slice(0, SPAR_PLIES);
    if (!moves.length || spot(moves[0].before) !== spot(START)) continue;
    count += 1;
    const name = named(g.opening);
    const tally = (n) => {
      n.n += 1;
      if (g.result === "Win") n.wins += 1; else if (g.result === "Loss") n.losses += 1; else n.draws += 1;
      if (name) n.names[name] = (n.names[name] || 0) + 1;
    };
    let at = tree;
    tally(at);
    moves.forEach((m, i) => {
      let kid = at.kids.get(m.uci);
      if (!kid) { kid = node(at, m, i + 1); at.kids.set(m.uci, kid); }
      at = kid;
      tally(at);
      if ((i % 2 === 0) !== (me === "w")) {
        const entry = book[spot(m.before)] || (book[spot(m.before)] = {});
        entry[m.uci] = (entry[m.uci] || 0) + 1;
      }
    });
  }
  return { tree, book, games: count, me };
}

const byCount = (a, b) => b.n - a.n;
export const kidsOf = (n) => [...n.kids.values()].sort(byCount);
export const mineAt = (n, me) => (n.ply % 2 === 0) === (me === "w");

/** From `n`, your usual moves are followed until the other side has a choice to show. */
export function theirTurn(n, me) {
  let at = n;
  while (mineAt(at, me) && at.kids.size) at = kidsOf(at)[0];
  return at;
}

/** The moves from the first one to `n`. */
export function pathTo(n) {
  const out = [];
  for (let at = n; at && at.up; at = at.up) out.unshift(at);
  return out;
}

/** The node the moves lead to, or null when your games never went there. */
export function nodeAt(tree, moves) {
  let at = tree;
  for (const uci of moves) { at = at.kids.get(uci); if (!at) return null; }
  return at;
}

/** "1. e4 c5 2. Nf3" */
export function written(nodes) {
  return nodes.map((n) => (n.ply % 2 ? `${(n.ply + 1) / 2}. ${n.san}` : n.san)).join(" ");
}
export const label = (n) => `${Math.ceil(n.ply / 2)}${n.ply % 2 ? "." : "..."}${n.san}`;

/**
 * The opening's name for the games through `n`: the family ("Sicilian Defense")
 * most of them share, with the variation when most of them share that too.
 */
export function nameOf(n) {
  const fams = {}, full = Object.entries(n.names);
  if (!full.length) return "";
  for (const [name, k] of full) { const f = name.split(":")[0].trim(); fams[f] = (fams[f] || 0) + k; }
  const total = full.reduce((a, [, k]) => a + k, 0);
  const [fam] = Object.entries(fams).sort((a, b) => b[1] - a[1])[0];
  const [top, k] = full.filter(([name]) => name.split(":")[0].trim() === fam).sort((a, b) => b[1] - a[1])[0];
  return k * 2 > total ? top : fam;
}

/** Your score in the games through `n`, 0 to 100. */
export const scoreOf = (n) => (n.n ? Math.round((100 * (n.wins + n.draws / 2)) / n.n) : 0);

/**
 * The bot's move in this position: one your opponents played here, picked as
 * often as they played it. Returns { uci, times, total } or null.
 */
export function sparMove(book, fen, legal, rnd = Math.random) {
  const entry = book[spot(fen)];
  if (!entry) return null;
  const ok = new Set(legal);
  const options = Object.entries(entry).filter(([uci]) => ok.has(uci));
  const total = options.reduce((a, [, k]) => a + k, 0);
  if (!total) return null;
  let pick = rnd() * total;
  for (const [uci, k] of options) { pick -= k; if (pick < 0) return { uci, times: k, total }; }
  return { uci: options[0][0], times: options[0][1], total };
}

// ---------------------------------------------------------------- middlegames
// The same games a dozen moves further on: the opening is over, the pieces are
// out, and it is your move. These are the boards you play "until you are winning".
export const MID_MOVES = 12;
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9 };

/** Both sides still have their pieces, and about as much of them. */
function evenMiddlegame(fen) {
  let white = 0, black = 0, pieces = 0;
  for (const ch of fen.split(" ")[0]) {
    const v = WORTH[ch.toLowerCase()];
    if (!v) continue;
    if (ch === ch.toLowerCase()) black += v; else white += v;
    if (v > 1) pieces += 1;
  }
  return pieces > 8 && Math.abs(white - black) <= 1;
}

/**
 * Middlegame positions out of your games as `me` that began with `start` (uci moves), the newest game
 * first: [{ key, opponent, game, moves (uci, up to the position), fen, last (uci) }], at most `max`.
 */
export function middlegames(games, me, plies, start = [], max = 12) {
  const at = MID_MOVES * 2 + (me === "w" ? 0 : 1), out = [], seen = new Set();
  for (let k = games.length - 1; k >= 0 && out.length < max; k--) {
    const g = games[k];
    if ((g.colour === "White" ? "w" : "b") !== me) continue;
    let moves;
    try { moves = plies(g); } catch (err) { continue; }
    if (moves.length < at + 6 || spot(moves[0].before) !== spot(START) || start.some((uci, i) => moves[i].uci !== uci)) continue;
    const fen = moves[at].before, where = spot(fen);
    if (seen.has(where) || !evenMiddlegame(fen)) continue;
    seen.add(where);
    out.push({ key: g.key, opponent: g.opponent || "", game: g, moves: moves.slice(0, at).map((m) => m.uci), fen, last: moves[at - 1].uci });
  }
  return out;
}
