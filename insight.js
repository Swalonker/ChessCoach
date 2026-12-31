// Visual aids for games against the coach: draws what the engine's "insight"
// (src/coach/insight.rs in e4c5-engine) says about a position straight onto
// the board, and turns a crucial moment into a step-by-step walkthrough.
//
// Everything is drawn in one SVG layer (#aids) over the board, in board
// squares (viewBox 0 0 8 8), so it scales with the board. No dotted lines:
// tinted squares, rings, badges and solid arrows only.

const NS = "http://www.w3.org/2000/svg";

export const LAYERS = [
  { id: "moved", name: "Last move", tip: "The piece that just moved and every square it covers now" },
  { id: "threat", name: "Threats", tip: "What the opponent wants to do next" },
  { id: "loose", name: "Loose pieces", tip: "Attacked pieces, with attackers ⚔ and defenders 🛡" },
  { id: "pins", name: "Pins", tip: "Pieces that can't move (or shouldn't) because of what's behind them" },
  { id: "kings", name: "King safety", tip: "Squares round each king the enemy hits, and escape squares" },
  { id: "forcing", name: "Checks & captures", tip: "Your forcing moves: look at these first" },
  { id: "control", name: "Control", tip: "Who controls each square: blue yours, red theirs" },
];

export const DEFAULT_LAYERS = ["moved", "threat", "loose", "pins"];

const COLORS = {
  cover: "rgba(66, 165, 245, 0.2)",
  coverEdge: "#42a5f5",
  opened: "rgba(171, 71, 188, 0.35)",
  target: "#e53935",
  threat: "#e53935",
  mine: "#2e9e5b",
  check: "#f0c04a",
  pin: "rgba(229, 57, 53, 0.55)",
  kingHit: "rgba(255, 112, 67, 0.45)",
  escape: "#66bb6a",
  answer: "#2e9e5b",
};

function sq(name, flipped) {
  const f = name.charCodeAt(0) - 97, r = Number(name[1]) - 1;
  return flipped ? { x: 7 - f, y: r } : { x: f, y: 7 - r };
}

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

function layer(wrap) {
  let svg = wrap.querySelector("#aids");
  if (!svg) {
    svg = el("svg", { id: "aids", viewBox: "0 0 8 8", preserveAspectRatio: "none" });
    const defs = el("defs", {}, svg);
    for (const [key, color] of Object.entries(COLORS)) {
      if (!color.startsWith("#")) continue;
      const m = el("marker", { id: `aid-head-${key}`, viewBox: "0 0 10 10", refX: "6", refY: "5",
        markerWidth: "3", markerHeight: "3", orient: "auto-start-reverse" }, defs);
      el("path", { d: "M0,0 L10,5 L0,10 z", fill: color }, m);
    }
    wrap.appendChild(svg);
  }
  return svg;
}

export function clearAids(wrap) {
  const svg = wrap && wrap.querySelector("#aids");
  if (svg) for (const g of [...svg.querySelectorAll("g")]) g.remove();
}

function tint(g, name, flipped, fill, extra = {}) {
  const p = sq(name, flipped);
  return el("rect", { x: p.x, y: p.y, width: 1, height: 1, fill, ...extra }, g);
}

function ring(g, name, flipped, color, cls = "") {
  const p = sq(name, flipped);
  return el("circle", { cx: p.x + 0.5, cy: p.y + 0.5, r: 0.44, fill: "none", stroke: color, "stroke-width": 0.07, class: cls }, g);
}

function badge(g, name, flipped, text, color = "#1c1610", bg = "#fbf1da", corner = "tr") {
  const p = sq(name, flipped);
  const x = corner === "tr" ? p.x + 0.98 : p.x + 0.02;
  const size = text.length > 6 ? 0.16 : 0.2;
  const w = Math.min(0.96, size * 0.62 * [...text].length + 0.1);
  el("rect", { x: corner === "tr" ? x - w : x, y: p.y + 0.02, width: w, height: 0.28, rx: 0.08, fill: bg, opacity: 0.95 }, g);
  const t = el("text", { x: corner === "tr" ? x - w / 2 : x + w / 2, y: p.y + 0.21, "font-size": size,
    "text-anchor": "middle", fill: color, "font-weight": 700, "font-family": "system-ui, sans-serif" }, g);
  t.textContent = text;
}

function arrow(g, uci, flipped, key, width = 0.14, opacity = 0.85) {
  const a = sq(uci.slice(0, 2), flipped), b = sq(uci.slice(2, 4), flipped);
  const x1 = a.x + 0.5, y1 = a.y + 0.5, x2 = b.x + 0.5, y2 = b.y + 0.5;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const shorten = 0.3;
  el("line", { x1, y1, x2: x2 - ((x2 - x1) / len) * shorten, y2: y2 - ((y2 - y1) / len) * shorten,
    stroke: COLORS[key], "stroke-width": width, "stroke-linecap": "round", opacity,
    "marker-end": `url(#aid-head-${key})` }, g);
}

/** Draws the chosen layers of an insight on the board. */
export function drawAids(wrap, insight, flipped, layers, extra = {}) {
  if (!wrap || !insight) return;
  const svg = layer(wrap);
  clearAids(wrap);
  const me = insight.to_move;
  const on = new Set(layers);
  const g = (cls) => el("g", { class: cls }, svg);
  // One badge on a square, the most telling one: two would lie on top of each other.
  const badges = new Map();
  const label = (rank, group, name, ...rest) => { if (!(badges.has(name) && badges.get(name).rank >= rank)) badges.set(name, { rank, group, rest }); };

  if (on.has("control")) {
    const c = g("aid-control");
    insight.control.forEach((n, i) => {
      if (!n) return;
      const name = String.fromCharCode(97 + (i % 8)) + (Math.floor(i / 8) + 1);
      const mine = (me === "white") === n > 0;
      const a = Math.min(0.5, 0.12 + 0.1 * Math.abs(n));
      tint(c, name, flipped, mine ? `rgba(66,165,245,${a})` : `rgba(229,57,53,${a})`);
    });
  }
  if (on.has("kings")) {
    const k = g("aid-kings");
    for (const king of insight.kings) {
      for (const [name, n] of king.zone) {
        if (n > 0) { tint(k, name, flipped, COLORS.kingHit); label(1, k, name, `${n}×`, "#fff", "#d84315", "tl"); }
      }
      ring(k, king.king, flipped, king.attacked_squares >= 3 ? COLORS.target : "#ff8a65");
    }
  }
  if (on.has("moved") && insight.last_move) {
    const m = insight.last_move, mv = g("aid-moved");
    for (const name of m.opened) tint(mv, name, flipped, COLORS.opened);
    for (const name of m.covers) tint(mv, name, flipped, COLORS.cover, { stroke: "rgba(66, 165, 245, 0.75)", "stroke-width": 0.035 });
    tint(mv, m.to, flipped, "none", { stroke: COLORS.coverEdge, "stroke-width": 0.08 });
    for (const t of m.targets) ring(mv, t.square, flipped, COLORS.target, "aid-pulse");
  }
  if (on.has("pins")) {
    const p = g("aid-pins");
    for (const pin of insight.pins) {
      const a = sq(pin.by, flipped), b = sq(pin.behind, flipped);
      el("line", { x1: a.x + 0.5, y1: a.y + 0.5, x2: b.x + 0.5, y2: b.y + 0.5, stroke: COLORS.pin, "stroke-width": 0.1, "stroke-linecap": "round" }, p);
      ring(p, pin.pinned, flipped, COLORS.target);
      label(3, p, pin.pinned, pin.absolute ? "📌 pinned" : "📌", "#fff", "#c62828");
    }
  }
  if (on.has("loose")) {
    const l = g("aid-loose");
    for (const piece of insight.loose) {
      if (piece.hanging) ring(l, piece.square, flipped, COLORS.target, "aid-pulse");
      if (piece.hanging) label(5, l, piece.square, "hanging!", "#fff", "#c62828");
      else label(2, l, piece.square, `⚔${piece.attackers} vs ${piece.defenders}`);
    }
  }
  if (on.has("forcing")) {
    const f = g("aid-forcing");
    for (const c of insight.checks.slice(0, 6)) arrow(f, c.uci, flipped, "check", 0.09, 0.8);
    for (const c of insight.captures.slice(0, 8)) arrow(f, c.uci, flipped, "mine", 0.09, 0.7);
  }
  if (on.has("threat") && insight.threat) {
    const t = g("aid-threat");
    arrow(t, insight.threat.uci, flipped, "threat", 0.18, 0.9);
    label(4, t, insight.threat.uci.slice(2, 4), "threat!", "#fff", "#c62828", "tl");
  }
  for (const [name, { group, rest }] of badges) badge(group, name, flipped, ...rest);
  if (extra.piece) {
    // A hint: the piece to move, without saying where it goes.
    const h = g("aid-piece");
    tint(h, extra.piece, flipped, "rgba(46, 158, 91, 0.45)", { stroke: COLORS.answer, "stroke-width": 0.07 });
    ring(h, extra.piece, flipped, "#ffffff", "aid-pulse");
  }
  if (extra.answer) arrow(g("aid-answer"), extra.answer, flipped, "answer", 0.2, 0.95);
  // "Give a hint" in a calm position: a circle around each piece that has one of the best moves.
  if (extra.pieces) {
    const h = g("aid-pieces");
    for (const name of extra.pieces) {
      ring(h, name, flipped, "#ffffff").setAttribute("stroke-width", 0.13);
      ring(h, name, flipped, COLORS.answer).setAttribute("stroke-width", 0.08);
    }
  }
}

const PIECE = { pawn: "pawn", knight: "knight", bishop: "bishop", rook: "rook", queen: "queen", king: "king" };
const list = (items) => items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/**
 * The coach's walkthrough of a crucial moment: a list of steps, each with a
 * title, explanation (plain text) and the layers to draw.
 */
export function walkthrough(insight, me) {
  const mine = (c) => c === insight.to_move;
  const steps = [];
  const lm = insight.last_move;
  if (lm) {
    const tg = lm.targets.map((t) => `your ${PIECE[t.piece]} on ${t.square}`);
    steps.push({
      title: "1. What just moved?",
      layers: ["moved"],
      text: `They played ${lm.san}: the ${lm.piece} went from ${lm.from} to ${lm.to}. The blue squares are every square it covers now (${lm.covers.length}).`
        + (tg.length ? ` It attacks ${list(tg)} (red rings).` : " It doesn't attack any of your pieces directly.")
        + (lm.gives_check ? " And it gives check!" : "")
        + (lm.opened.length ? ` Moving it also opened lines for their other pieces: the purple squares (${lm.opened.slice(0, 6).join(", ")}) are newly covered.` : "")
        + " Always ask: why did they play that?",
    });
  }
  const t = insight.threat;
  steps.push({
    title: `${steps.length + 1}. What do they threaten?`,
    layers: ["threat", "moved"],
    text: lm && lm.gives_check
      ? "You are in check, so that comes first. There are only three ways out: move the king, block the line, or take the checking piece. Look at all three before you pick one."
      : t
      ? `If you ignore it, they play ${t.line.join(" ")} — a ${t.motif.replace(/_/g, " ")} that wins ${t.wins}. The red arrow shows the first move. You can move the piece, defend it, block the line, or hit back with something bigger.`
      : "Nothing big right now: if you passed, they would win nothing by force. That means you have time for your own plan.",
  });
  const yours = insight.loose.filter((p) => mine(p.color));
  const theirs = insight.loose.filter((p) => !mine(p.color));
  const describe = (p) => `${PIECE[p.piece]} on ${p.square} (${p.attackers} attacker${p.attackers === 1 ? "" : "s"}, ${p.defenders} defender${p.defenders === 1 ? "" : "s"}${p.hanging ? ": it can be won" : ""})`;
  steps.push({
    title: `${steps.length + 1}. Loose pieces`,
    layers: ["loose"],
    text: (yours.length ? `Your attacked pieces: ${list(yours.map(describe))}. ` : "None of your pieces is attacked. ")
      + (theirs.length ? `Their attacked pieces: ${list(theirs.map(describe))}. ` : "None of theirs is attacked yet. ")
      + (yours.length || theirs.length ? "The badges count it for you: \"⚔2 vs 1\" means two attackers against one defender, and \"hanging!\" means that taking it wins something: nothing protects it, a cheaper piece attacks it, or it has too few defenders." : ""),
  });
  if (insight.pins.length) {
    steps.push({
      title: `${steps.length + 1}. Pins`,
      layers: ["pins"],
      text: insight.pins.map((p) => `${mine(p.color) ? "Your" : "Their"} ${p.pinned_piece} on ${p.pinned} is pinned by the piece on ${p.by} to the ${p.behind_piece} on ${p.behind}${p.absolute ? ": it may not move at all" : ": if it moves, the piece behind it falls"}.`).join(" ")
        + " A pinned piece also can't really defend anything. Attack it again!",
    });
  }
  const [myKing, theirKing] = insight.kings;
  steps.push({
    title: `${steps.length + 1}. King safety`,
    layers: ["kings"],
    text: `Your king on ${myKing.king}: ${myKing.attacked_squares} square${myKing.attacked_squares === 1 ? "" : "s"} next to it ${myKing.attacked_squares === 1 ? "is" : "are"} hit by their pieces, ${myKing.escape_squares} free escape square${myKing.escape_squares === 1 ? "" : "s"}, ${myKing.pawn_shield} pawn${myKing.pawn_shield === 1 ? "" : "s"} in front. `
      + `Their king on ${theirKing.king}: ${theirKing.attacked_squares} attacked, ${theirKing.escape_squares} escape square${theirKing.escape_squares === 1 ? "" : "s"}. `
      + (theirKing.escape_squares <= 1 ? "Their king has almost no air: look for checks!" : myKing.escape_squares <= 1 ? "Your king has almost no air: watch out for back-rank tricks." : ""),
  });
  const fc = [];
  if (insight.checks.length) fc.push(`checks: ${insight.checks.slice(0, 6).map((c) => c.san).join(", ")}`);
  if (insight.captures.length) fc.push(`captures: ${insight.captures.slice(0, 8).map((c) => c.san).join(", ")}`);
  if (insight.pawn_breaks.length) fc.push(`pawn breaks: ${insight.pawn_breaks.slice(0, 4).map((c) => c.san).join(", ")}`);
  steps.push({
    title: `${steps.length + 1}. Your forcing moves`,
    layers: ["forcing"],
    text: (fc.length ? `Look at these first, ${list(fc)}. ` : "You have no checks or captures. ")
      + "Gold arrows are checks, green arrows are captures. For each one, picture their best reply before you decide.",
  });
  steps.push({
    title: `${steps.length + 1}. Who controls the board?`,
    layers: ["control"],
    text: "Blue squares are covered more by your pieces, red ones by theirs. The darker, the more pieces. Before you put a piece somewhere, check it isn't a red square.",
  });
  const c = insight.crucial;
  steps.push({
    title: `${steps.length + 1}. Your move`,
    // An attacking chance is found among your checks and captures; anything else starts with their threat.
    layers: c && c.kind === "chance" ? ["forcing", "loose", "pins"] : ["threat", "loose", "pins"],
    text: c
      ? (c.kind === "chance" ? `${c.headline} Start with checks and captures, and look for a move that attacks two things at once.`
        : c.kind === "danger" ? `${c.headline} First make sure that threat is stopped, then look for your best move.`
          : lm && lm.gives_check ? `${c.headline} You are in check: of the ways out (move the king, block, or take the checker) only one keeps you safe. Try each one in your head first.`
          : `${c.headline} Most moves lose something here, so check each candidate: what does it leave undefended?`)
      : "Now pick your move. Ask: what does it attack, what does it leave undefended, and what is their best reply?",
    answer: c ? c.answer_uci : null,
    answerSan: c ? c.answer_san : null,
  });
  return steps;
}
