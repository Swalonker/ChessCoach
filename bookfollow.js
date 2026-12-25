// The board follows the voice. The text of an example tells its game: in notation ("after
// 6...Bb6") or in words ("White prepares and plays d4", "the pawn that lands on d6", "Black
// castles", "the pawns are exchanged", "Black has won a rook"). follow() works out which position
// of the game each word of that text is about. The moves before a move the text names are spread
// over the words that lead up to it, so the board plays them while the sentence that sums them up
// is read; the moves after the last one it names are played while the story goes on; and the board
// holds still while the text talks about a position, or asks you to find the move yourself.
//
// Pure: it knows nothing of the page. coursesview.js asks it while the voice reads, and
// tools/follow_check.mjs counts how much of every game the books' texts reach.

const SQUARE = /^[("“‘']*([a-h][1-8])(-pawn)?[.,;:!?)”"’']*$/;
const FROM_TO = /^[("“‘']*([a-h][1-8])[-–]([a-h][1-8])[.,;:!?)”"’']*$/;
const SAN = /^[("“‘']*(?:\.\.\.)?([KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][18]=[QRBN]|O-O(?:-O)?)[+#]?[!?]*[.,;:)”"’']*$/;
const PIECE = { knight: "n", bishop: "b", rook: "r", queen: "q", king: "k", pawn: "p" };
const COUNT = { two: 2, both: 2, three: 3 };
const NUMBER = Object.fromEntries("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ").map((x, i) => [x, i + 1]));
const LONG_DIAGONAL = new Set(["a1", "b2", "c3", "d4", "e5", "f6", "g7", "h8", "h1", "g2", "f3", "e4", "d5", "c6", "b7", "a8"]);
const words = (s) => new Set(s.split(" "));
// Verbs that send a piece somewhere: "the knight comes to f6", "goes back to e2".
const MOTION = words("go goes went going gone come comes came coming move moves moved moving jump jumps jumped jumping retreat retreats retreated retreating return returns returned returning step steps stepped stepping advance advances advanced advancing run runs ran running march marches marched marching walk walks walked walking head heads headed heading drop drops dropped dropping swing swings swung swinging switch switches switched travel travels travelled traveled hop hops hopped push pushes pushed pushing back forward forwards across brought bring brings bringing reach reaches reached reaching escape escapes escaped flee flees fled hurry hurries hurried transfer transfers transferred sent send sends rush rushes rushed play plays played playing withdraw withdraws withdrew withdrawn withdrawing slips slipped wanders wandered");
const TAKE = words("takes took taking take taken captures captured capturing capture recaptures recaptured recapturing recapture exchanges exchanged exchanging exchange trades traded trading trade sacrifices sacrificed sacrificing sacrifice grabs grabbed snaps snapped");
const SWAP = words("exchanges exchanged exchanging exchange trades traded trading trade");
// "takes on d5", "lands on d6".
const ONTO = new Set([...TAKE, ...words("lands landed landing land arrives arrived arriving arrive settles settled settling settle appears appeared appearing appear jumps jumped comes came")]);
// "plays d4", "the push e5".
const PLAYS = words("plays played playing play push pushes pushed pushing advances advanced advancing advance thrust break");
// "answers with d5", "struck with the e-pawn".
const WITH = words("answers answered answer replies replied reply continues continued continue strikes struck strike breaks broke counters countered counter follows followed follow up opens opened open starts started start begins began begin meets met");
// Words that turn the sentence away from what happens in the game: "Black cannot castle", "threatens mate".
const NOT = words("not no never cannot cant couldnt wouldnt dont doesnt didnt isnt wasnt could would might should may can if unless avoid avoids avoided avoiding prevent prevents prevented preventing stop stops stopped stopping without instead threat threats threatens threatened threatening refuse refuses refused decline declines declined before");
// The text asks you to find the moves yourself: the board waits.
const IFFY = words("if would could might unless suppose imagine should wouldnt couldnt");
const ASK = /\b(try|find|guess|yourself|your turn|work it out|how (does|can|would|should|do)|what (does|would|should|do) (he|she|white|black|you)|can you|do you see|think before|before you)\b/i;

const plain = (t) => (t || "").toLowerCase().replace(/[’']s$/, "").replace(/[^a-z-]/g, "");
const pieceOf = (t) => { const m = plain(t).match(/^(knight|bishop|rook|queen|king|pawn)s?$/); return m ? PIECE[m[1]] : ""; };
const fileOf = (t) => { const m = plain(t).match(/^([a-h])-pawns?$/); return m ? m[1] : ""; };
const boardOf = (fen) => {
  const at = {};
  fen.split(" ")[0].split("/").forEach((row, r) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += Number(c); else at["abcdefgh"[f++] + (8 - r)] = c; } });
  return at;
};
const ends = (t) => /[.!?:;]['”’")]*$/.test(t) && !/^\d+\.+$/.test(t);
const full = (t) => /[.!?]['”’")]*$/.test(t) && !/^\d+\.+$/.test(t) && !/^(Dr|Mr|Mrs|St|No|cf|e\.g|i\.e)\.$/.test(t);
const stops = (t) => /[,.!?:;]['”’")]*$/.test(t) && !/^\d+\.+$/.test(t);

/**
 * paras: the example's paragraphs in reading order, each { raw: its words, mv: per word the ply a
 * move in notation names (0 for none), after: true for the text after the moves }. moves: the
 * game's moves ({ san, uci }). fens: the position before each move, and after the last one.
 * Returns { plies: per paragraph, per word, the ply the board should show; anchors: what was found }.
 */
export function follow(paras, moves, fens, { ramp = 16 } = {}) {
  const n = moves.length;
  const start = fens[0].split(" "), first = Number(start[5]) || 1, black = start[1] === "b" ? 1 : 0;
  const boards = [];
  const board = (q) => boards[q] || (boards[q] = boardOf(fens[q]));
  const facts = moves.map((m, i) => {
    const san = m.san.replace(/[!?]+$/, ""), to = m.uci.slice(2, 4);
    const castle = /^O-O-O/.test(san) ? "long" : /^O-O/.test(san) ? "short" : "";
    return {
      san: san.replace(/[+#]/g, ""), from: m.uci.slice(0, 2), to, castle,
      piece: castle ? "k" : /^[KQRBN]/.test(san) ? san[0].toLowerCase() : "p",
      side: fens[i].split(" ")[1],
      took: san.includes("x") ? (board(i)[to] || "p").toLowerCase() : "",
      check: /[+#]/.test(san), mate: san.includes("#"), promo: san.includes("="),
    };
  });
  // The first move from the current position on that fits. The move that made the current
  // position counts too: the text often names the move the board has just shown.
  const find = (cur, span, ok, first = Math.max(cur - 1, 0)) => {
    for (let i = first; i < Math.min(cur + span, n); i++) if (ok(facts[i], i)) return i;
    return -1;
  };
  // A capture, and the capture back on the same square right after it: "the pawns are exchanged".
  const swap = (i) => (facts[i + 1] && facts[i + 1].took && facts[i + 1].to === facts[i].to ? i + 2 : i + 1);
  // A sentence that only supposes ("If White takes on d5...", "Black would lose a pawn") is not the game.
  const iffy = paras.map((para) => {
    const t = para.raw.map(plain), out = new Array(t.length).fill(false);
    for (let a = 0; a < t.length;) {
      let b = a;
      while (b < t.length - 1 && !full(para.raw[b])) b++;
      const say = t.slice(a, b + 1);
      if (say.some((x) => IFFY.has(x)) || /^(had|were|what|suppose|imagine|instead|otherwise|never|avoid|dont)$/.test(say[0]) || (say[0] === "do" && say[1] === "not")) out.fill(true, a, b + 1);
      a = b + 1;
    }
    return out;
  });
  const anchors = [];
  let cur = 0;
  paras.forEach((para, p) => {
    const raw = para.raw, t = raw.map(plain);
    let from = 0;                                      // where the sentence began
    for (let k = 0; k < raw.length; k++) {
      if (k && ends(raw[k - 1])) from = k;
      const maybe = iffy[p][k];
      const back = (j) => (k - j >= from ? t[k - j] : "");
      const before = (span, set) => { for (let j = 1; j <= span; j++) if (set.has(back(j))) return true; return false; };
      // The next few words, up to a comma: "takes the knight", "wins the pawn back".
      const next = [];
      if (!stops(raw[k])) for (let j = k + 1; j < Math.min(k + 6, raw.length); j++) { next.push(t[j]); if (stops(raw[j])) break; }
      const prey = () => { for (const x of next) { if (x === "piece" || x === "pieces") return "nb"; if (x === "exchange") return "r"; if (x === "material") return "pnbrq"; const pc = pieceOf(x); if (pc) return pc; } return ""; };
      const many = () => COUNT[next.find((x) => COUNT[x])] || 1;
      // The side the sentence names just before, in the same clause: "White castles", "Black's knight".
      let side = "";
      for (let j = 1; j <= 4 && !side && back(j); j++) { if (stops(raw[k - j])) break; const w = back(j); if (w === "white") side = "w"; else if (w === "black") side = "b"; }
      const sided = (f) => !side || f.side === side;
      // The piece named just before ("the knight comes to f6"), as the reader's arrows do.
      let named = "";
      for (let j = 1; j <= 6 && !named && k - j >= from; j++) {
        if (SQUARE.test(raw[k - j])) break;
        named = pieceOf(raw[k - j]) || (fileOf(raw[k - j]) ? "p" : "");
        if (!named && stops(raw[k - j])) break;      // not past the clause: "White takes, the knight takes back, and with d4"
      }
      let hit = -1, kind = "";
      const got = (ply, why) => { hit = ply; kind = why; };
      const w = t[k];
      const sq = raw[k].match(SQUARE), ft = !sq && raw[k].match(FROM_TO), san = !sq && !ft && !para.mv[k] && raw[k].match(SAN), file = !sq && fileOf(raw[k]);
      const num = (x) => (/^\d+$/.test(x) ? Number(x) : NUMBER[x] || 0);
      if (para.mv[k]) got(para.mv[k], "named");
      else if ((w === "position" && /^(first|starting|start|original|initial)$/.test(back(1))) || (w === "start" && back(1) === "the" && /^(from|at)$/.test(back(2)))) {
        if (cur !== 0) got(0, "start");                // "in the first position", "from the start"
      }
      else if (w === "move" && k - 1 === from && /^(on|at)$/.test(t[k - 1]) && num(plain(raw[k + 1]).replace(/-/g, ""))) {
        // "On move six Black had a choice": the position before that move.
        const say = num(plain(raw[k + 1]).replace(/-/g, "")), who = t.slice(k + 2, k + 4).includes("black") ? 1 : 0;
        const ply = (say - first) * 2 + who - black;
        if (ply >= 0 && ply <= n && ply !== cur) got(ply, "move-no");
      }
      else if (k === 0 && para.after && w === "here" && cur < n && !iffy[p][k] && !/\b(first|starting|start|original|initial) position\b/i.test(raw.slice(0, 30).join(" "))) got(n, "here");      // after the moves, "Here ..." is the position they lead to
      else if (maybe) { /* a sentence that only supposes moves nothing */ }
      else if (ft) {
        const i = find(cur, 16, (f) => f.from === ft[1] && f.to === ft[2]);
        if (i >= 0) got(i + 1, "from-to");
      } else if (san) {
        const i = before(6, NOT) ? -1 : find(cur, 20, (f) => f.san === san[1]);
        if (i >= 0) got(i + 1, "san");
      } else if (sq) {
        const s = sq[1], w1 = back(1), w2 = back(2);
        const pc = sq[2] ? "p" : named;
        const plan = (verbAt) => back(verbAt + 1) === "to";          // "wants to play d5": maybe much later
        let span = 0, ok = null, also = false, why = "";
        if (w1 === "to" && !before(6, NOT)) {
          const fromSq = plain(raw[k - 3]) === "from" && k - 3 >= from ? (raw[k - 2].match(SQUARE) || [])[1] : "";
          for (let j = 2; j <= 7 && !span; j++) if (MOTION.has(back(j))) { span = plan(j) ? 2 : 16; why = "to"; }
          if (!span && (fromSq || (k - 2 >= from && (pieceOf(raw[k - 2]) || fileOf(raw[k - 2]))))) { span = 16; why = "to"; }      // "from h4 to h2", "the knight to f6"
          ok = (f) => f.to === s && (!pc || f.piece === pc) && sided(f);
          if (fromSq && span) { const i = find(cur, span, (f) => ok(f) && f.from === fromSq); if (i >= 0) { got(i + 1, why); span = 0; } }
        } else if ((w1 === "on" || w1 === "at") && (ONTO.has(w2) || (ONTO.has(back(3)) && /^(back|again|twice|first|once)$/.test(w2))) && !before(5, NOT)) {
          const verb = ONTO.has(w2) ? w2 : back(3);
          span = plan(ONTO.has(w2) ? 2 : 3) ? 2 : 16; why = "on";
          also = SWAP.has(verb);
          // "the knight takes on d5" names the piece that takes, "the knights are traded on e4" the ones taken.
          ok = TAKE.has(verb) ? (f) => f.to === s && f.took && (!pc || f.piece === pc || f.took === pc) && sided(f) : (f) => f.to === s && (!pc || f.piece === pc) && sided(f);
          if (also && pc) {
            const i = find(cur, span, (f) => f.to === s && f.took === pc);
            if (i >= 0) { got(swap(i), why); span = 0; }
          }
        } else if (PLAYS.has(w1) && !before(4, NOT)) {
          span = plan(1) ? 2 : 16; why = "plays";
          ok = (f) => f.to === s && f.piece === (pc || "p") && sided(f);
        } else if (w1 === "with" || ((w1 === "then" || w1 === "after" || w1 === "by") && !before(4, NOT))) {
          span = w1 === "with" && WITH.has(w2) ? 4 : 2; why = w1;
          ok = (f) => f.to === s && f.piece === (pc || "p") && sided(f);
        } else if (/^(falls|fell|drops|dropped)$/.test(plain(raw[k + 1])) && !stops(raw[k])) {
          span = 8; why = "falls";
          ok = (f) => f.to === s && f.took;
        } else {
          // "the knight on d5", "the e4 pawn": if it is not there yet, the text is about the moment it gets there.
          const who = sq[2] ? "p" : w1 === "on" && k - 2 >= from ? pieceOf(raw[k - 2]) : pieceOf(raw[k + 1]);
          if (who && (board(cur)[s] || "").toLowerCase() !== who) { span = 10; why = "there"; ok = (f) => f.to === s && f.piece === who && sided(f); }
        }
        if (span) {
          const i = find(cur, span, ok);
          if (i >= 0) got(also ? swap(i) : i + 1, why);
        }
      } else if (file) {
        // "struck with the e-pawn", "the d-pawn advances", "takes the b-pawn".
        const verbAfter = next.slice(0, 2).some((x) => MOTION.has(x) || PLAYS.has(x));
        const verbBefore = PLAYS.has(back(1)) || PLAYS.has(back(2)) || (back(2) === "with" && WITH.has(back(3))) || (back(1) === "with" && WITH.has(back(2)));
        const taken = TAKE.has(back(1)) || TAKE.has(back(2));
        if (!before(4, NOT) && (verbAfter || verbBefore || taken)) {
          const i = taken ? find(cur, 6, (f) => f.took === "p" && f.to[0] === file && sided(f)) : find(cur, 6, (f) => f.piece === "p" && f.from[0] === file && sided(f), cur);
          if (i >= 0) got(i + 1, "file");
        }
      } else if (/^castl(e|es|ed|ing)$/.test(w) && !before(3, NOT)) {
        const long = next.some((x) => /^(long|queenside|queen-side|queens|queen)$/.test(x)), short = next.some((x) => /^(short|kingside|king-side)$/.test(x));
        const i = find(cur, 12, (f) => f.castle && (!long || f.castle === "long") && (!short || f.castle === "short") && sided(f));
        if (i >= 0) {
          // "both sides castle": the other side's castling too.
          const j = back(1) === "both" || back(2) === "both" || back(3) === "both" ? find(i + 2, 4, (f) => f.castle && f.side !== facts[i].side, i + 1) : -1;
          got((j >= 0 ? j : i) + 1, "castles");
        }
      } else if (/^(diagonal|fianchetto|fianchettoes|fianchettoed|fianchettoing)$/.test(w) && (w !== "diagonal" || back(1) === "long") && !before(4, NOT)) {
        const i = find(cur, 12, (f) => f.piece === "b" && (w === "diagonal" ? LONG_DIAGONAL.has(f.to) : /^[bg][27]$/.test(f.to)) && sided(f), cur);
        if (i >= 0) got(i + 1, "diagonal");
      } else if (((SWAP.has(w) && w !== "exchange" && w !== "trade") || ((w === "exchange" || w === "trade") && (next[0] === "of" || back(1) === "an" || back(1) === "the"))) && !before(3, NOT)) {
        const squareSoon = raw.slice(k + 1, k + 4).some((x) => SQUARE.test(x)) && /^(on|at)$/.test(next[0] || "");
        const forWhat = next.includes("for") || next[0] === "of" ? prey() : "";
        const i = squareSoon ? -1 : find(cur, 6, (f) => f.took && (!forWhat || forWhat.includes(f.took)));
        if (i >= 0) got(swap(i), "exchange");
      } else if (/^(takes|took|captures|captured|recaptures|recaptured|grabs|grabbed|snaps|snapped)$/.test(w) && !before(3, NOT) && !raw.slice(k + 1, k + 3).some((x) => SQUARE.test(x)) && (prey() || named || side || next[0] === "back" || /^re/.test(w))) {
        const what = prey(), count = many();
        let i = cur - 1, found = 0;
        while (found < count) { const j = find(Math.max(i + 1, cur), 4, (f) => f.took && (!what || what.includes(f.took)) && (!named || f.piece === named) && sided(f), found ? i + 1 : Math.max(cur - 1, 0)); if (j < 0) break; i = j; found++; }
        if (found) got(i + 1, "takes");
      } else if (/^(wins|won|winning|collects|collected|picks|picked)$/.test(w) && !before(3, NOT) && back(1) !== "to") {
        const what = next.includes("back") && !prey() ? "pnbrq" : prey();
        const i = what ? find(cur, 12, (f) => f.took && what.includes(f.took) && sided(f)) : -1;
        if (i >= 0) got(i + 1, "wins");
      } else if (/^(falls|fell)$/.test(w) && named && !before(3, NOT)) {
        const i = find(cur, 6, (f) => f.took === named);
        if (i >= 0) got(i + 1, "falls");
      } else if ((w === "checks" || (w === "check" && /^(gives|give|giving|gave|with|a|discovered|double)$/.test(back(1)))) && !before(3, NOT)) {
        const i = find(cur, 4, (f) => f.check && sided(f));
        if (i >= 0) got(i + 1, "check");
      } else if ((/^(mates|mated|checkmates|checkmated)$/.test(w) || (/^(mate|checkmate)$/.test(w) && /^(gives|give|giving|gave|is|and|delivers|delivered|with|forced)$/.test(back(1)))) && !before(4, NOT)) {
        const i = find(cur, 12, (f) => f.mate);
        if (i >= 0) got(i + 1, "mate");
      } else if (/^(resigns|resigned)$/.test(w) && !before(3, NOT) && n > cur) got(n, "resigns");
      else if ((/^(promotes|promoted|promoting|queened)$/.test(w) || (w === "queens" && (back(1) === "pawn" || fileOf(raw[k - 1]) || SQUARE.test(raw[k - 1] || "")))) && !before(3, NOT)) {
        const i = find(cur, 8, (f) => f.promo);
        if (i >= 0) got(i + 1, "promotes");
      } else if ((w === "end" && /^(the|in|at)$/.test(back(1)) && /^(in|at)$/.test(back(2))) || (w === "position" && back(1) === "final")) {
        if (cur < n) got(n, "end");                     // "In the end Black stands better", "the final position"
      }
      if (hit >= 0) { anchors.push({ p, k, ply: hit, kind }); cur = hit; }
    }
  });

  // From the anchors to a ply for every word.
  const offset = [];
  let total = 0;
  for (const para of paras) { offset.push(total); total += para.raw.length; }
  const at = new Array(total).fill(null);
  const spread = (lo, hi, from, to) => {             // plies from+1 .. to over the words lo .. hi, the last one on hi
    const gap = to - from, room = hi - lo;
    for (let j = 1; j <= gap; j++) at[hi - room + Math.round((room * j) / gap)] = from + j;
  };
  let lastG = -1, lastPly = 0;
  for (const a of anchors) {
    const g = offset[a.p] + a.k, gap = a.ply - lastPly;
    if (gap > 0 && gap <= ramp) {
      // The moves before it come one by one over the words that lead up to it, at most three words a move.
      const lo = Math.max(lastG + 1, offset[a.p], g - gap * 3);
      spread(lo, g, lastPly, a.ply);
    } else at[g] = a.ply;
    lastG = g; lastPly = a.ply;
  }
  // The rest of the game, after the furthest move the text names: it plays while the story goes on,
  // over the rest of that paragraph (and the next one, when that is too short for it), unless the
  // text asks you to find those moves yourself. When the text names that move twice ("gives checks
  // ... When the checks stop"), the rest comes after the second time, or the board would go back.
  const top = anchors.reduce((best, a) => (a.ply > 0 && a.ply >= (best ? best.ply : 1) ? a : best), null);
  const reached = top ? top.ply : 0;
  if (reached < n && paras.length) {
    const p0 = top ? top.p : 0, lo = top ? offset[top.p] + top.k + 1 : 0;
    let hi = offset[p0] + paras[p0].raw.length - 1;
    let q = p0 + 1;
    while (q < paras.length && /^You play (White|Black)\.$/.test(paras[q].raw.join(" "))) q++;
    if (hi - lo + 1 < n - reached && q < paras.length) hi = offset[q] + paras[q].raw.length - 1;
    const later = anchors.find((a) => offset[a.p] + a.k > lo - 1 && a !== top && offset[a.p] + a.k <= hi);
    if (later) hi = offset[later.p] + later.k - 1;
    const text = [], open = [];
    for (let g = lo, p = 0; g <= hi; g++) {
      while (p + 1 < paras.length && offset[p + 1] <= g) p++;
      text.push(paras[p].raw[g - offset[p]]);
      if (!iffy[p][g - offset[p]]) open.push(g);       // not over a sentence that only supposes
    }
    if (open.length && !ASK.test(text.join(" "))) {
      // Evenly over those words, at most one move every six of them, in the middle of the stretch.
      const gap = n - reached, room = Math.min(open.length - 1, gap * 6), start = Math.floor((open.length - 1 - room) / 2);
      for (let j = 1; j <= gap; j++) at[open[start + Math.round((room * j) / gap)]] = reached + j;
    }
  }
  const plies = [];
  let now = 0, g = 0;
  for (const para of paras) {
    const row = [];
    for (let k = 0; k < para.raw.length; k++, g++) { if (at[g] !== null) now = at[g]; row.push(now); }
    plies.push(row);
  }
  return { plies, anchors };
}
