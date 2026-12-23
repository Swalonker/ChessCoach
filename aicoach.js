// The AI coach: ask a question in the middle of a game against the coach, and
// get a short tip of its own now and then about what to pay attention to. In a
// game review it explains each important move and answers questions about the
// move on the board.
//
// The words come from Claude, but the chess does not: before every question
// this module collects the facts about the position (Stockfish's best lines
// and evaluations, and the e4c5 engine's "insight": threats, loose pieces,
// pins, king safety) and sends them along. The model only puts them into words.
//
// The AI key is not in the browser. Questions go to the "coach" function of
// the site's Supabase project (supabase/functions/coach), which checks the
// login, who may use the coach, and a daily limit. So the coach exists for
// signed-in accounts only, and only those the function lets in.

import { SUPABASE_URL, SUPABASE_KEY, AI_COACH_PUBLIC } from "./config.js?v=20261223y";
import * as account from "./account.js?v=20261223y";
import { Engine } from "./core.js?v=20261223y";
import { Chess } from "./chess.js?v=20261223y";
import { pick as bookPick, broken as bookBroken } from "./principles.js?v=20261223y";
import { ask as engineAsk } from "./coachgame.js?v=20261223y";

const ENDPOINT = `${SUPABASE_URL}/functions/v1/coach`;
export const TIPS_KEY = "chess-coach.ai-tips";        // "off" | "few" | "more"
const ACCESS_KEY = "chess-coach.ai-access";            // this device's memory of who may use the coach
const ACCESS_MS = 12 * 60 * 60 * 1000;                // a yes is remembered this long
const NO_ACCESS_MS = 5 * 60 * 1000;                    // a no only briefly, so a changed allow list shows soon
const MAIN_NODES = 150000, SIDE_NODES = 60000;         // Stockfish budget per question
const MAX_QUESTION = 300;
// How sparse the coach's own tips are: at most `max` per game, `gap` half-moves apart.
const TIP_PACE = { few: { max: 3, gap: 12 }, more: { max: 8, gap: 6 } };
const TIP_STAKE = 200;                                 // centipawns a threat must win to earn a tip

const EXPLAINED_KEY = "chess-coach.ai-explained";      // explanations already paid for, by position
const EXPLAINED_MAX = 80;
const EXPLAIN_WAIT_MS = 700;                           // stepping past a move quickly does not ask about it

const QUICK = [
  ["A hint?", "Give me a hint: which moves should I look at here?"],
  ["What to watch?", "What should I watch out for right now?"],
  ["A plan?", "What is a good plan for me here?"],
  ["My last move?", "How was my last move?"],
];
const REVIEW_QUICK = [
  ["A plan?", "What is a good plan from this position?"],
  ["Any threats?", "What are the threats in this position?"],
];

const esc = (text) => String(text).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// What the coach draws for what it says: arrows for ideas (blue), the
// opponent's threats (red) and squares that matter (yellow rings).
const MARK = { idea: "#4a8fd6", danger: "#d1524b", square: "#e0b93a" };
const SQ = /^[a-h][1-8]$/;
function marksOf(draw) {
  if (!draw || typeof draw !== "object") return [];
  const pair = (a) => Array.isArray(a) && SQ.test(a[0]) && SQ.test(a[1]) && a[0] !== a[1];
  const arrows = (list, color) => (Array.isArray(list) ? list : []).filter(pair).slice(0, 3).map((a) => ({ uci: a[0] + a[1], color }));
  const rings = (Array.isArray(draw.squares) ? draw.squares : []).filter((x) => SQ.test(x)).slice(0, 3).map((square) => ({ square, color: MARK.square }));
  return [...arrows(draw.arrows, MARK.idea), ...arrows(draw.danger, MARK.danger), ...rings];
}

// Advice nobody asked for only circles pieces: arrows would give the answer away.
const ringsOnly = (marks) => (marks || []).filter((m) => m.square);

/** Puts a coach message's drawings on the board, if the board still shows its position. */
function showMarks(ai, m) {
  if (!m || !m.marks || !m.marks.length || !ai.hooks.mark) return false;
  return ai.hooks.mark(m.marks, m.fen);
}

export function tipLevel() {
  let v = "few";
  try { v = JSON.parse(localStorage.getItem(TIPS_KEY)) || "few"; } catch (err) { /* default */ }
  return v === "off" || v === "more" ? v : "few";
}

// ------------------------------------------------------------ the function
const MESSAGES = {
  login: "Log in to ask the coach.",
  story: "Make an account to ask the coach 3 questions in every story game.",
  not_allowed: "The AI coach is not open for this account yet.",
  limit: "That was today's last question. The coach is back tomorrow.",
  no_key: "The AI coach is not set up yet.",
  bad_key: "The AI coach is not set up yet.",
  not_set_up: "The AI coach is not set up yet.",
  busy: "The coach is busy right now. Try again in a moment.",
};
// A failure without a message of its own shows its code while the coach is still
// closed to the public: the one account using it is the one that can fix it.
const friendly = (err) => MESSAGES[err.message]
  || `The coach could not answer just now. Try again.${AI_COACH_PUBLIC ? "" : ` (${err.code || err.message})`}`;

async function call(body) {
  const token = await account.accessToken();
  if (!token) throw new Error("login");
  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch (err) { throw new Error("offline"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `http_${res.status}`);
    err.code = `${data.error || "http"} ${data.status || res.status}`;      // e.g. "ai_error 400": what Anthropic answered
    throw err;
  }
  return data;
}

// ------------------------------------------------------------ who may use it
let known = null;        // { email, allowed, left } for the account signed in now
let asking = null;

function remembered(email) {
  try {
    const v = JSON.parse(localStorage.getItem(ACCESS_KEY));
    if (v && v.email === email && Date.now() - v.t < (v.allowed ? ACCESS_MS : NO_ACCESS_MS)) return v;
  } catch (err) { /* ask again */ }
  return null;
}

/** May the signed-in account use the AI coach? Asks the function at most twice a day. */
export function access() {
  const snap = account.snapshot();
  if (!snap.enabled || !snap.signedIn) { known = null; return Promise.resolve({ allowed: false, signedIn: false }); }
  if (known && known.email === snap.email && (known.allowed || Date.now() - known.t < NO_ACCESS_MS)) return Promise.resolve({ ...known, signedIn: true });
  const saved = remembered(snap.email);
  if (saved) { known = { email: snap.email, allowed: saved.allowed, left: null, t: saved.t }; return Promise.resolve({ ...known, signedIn: true }); }
  if (!asking) {
    asking = call({ op: "status" }).then((r) => {
      known = { email: snap.email, allowed: Boolean(r.allowed), left: r.left ?? null, t: Date.now() };
      try { localStorage.setItem(ACCESS_KEY, JSON.stringify({ email: snap.email, allowed: known.allowed, t: Date.now() })); } catch (err) { /* a convenience only */ }
      return { ...known, signedIn: true };
    }).catch(() => ({ allowed: false, signedIn: true })).finally(() => { asking = null; });
  }
  return asking;
}

// Story games (Quest challengers and champions): 3 questions a game for every
// signed-in account (Sebastian, 2026-12-14), within the function's daily story cap.
let storyKnown = null;
export function storyAccess() {
  const snap = account.snapshot();
  if (!snap.enabled || !snap.signedIn) return Promise.resolve({ allowed: false, signedIn: false });
  if (storyKnown && storyKnown.email === snap.email && (storyKnown.allowed || Date.now() - storyKnown.t < NO_ACCESS_MS)) return Promise.resolve({ ...storyKnown, signedIn: true });
  return call({ op: "status", story: true }).then((r) => {
    storyKnown = { email: snap.email, allowed: Boolean(r.allowed), left: r.left ?? null, t: Date.now() };
    return { ...storyKnown, signedIn: true };
  }).catch(() => ({ allowed: false, signedIn: true }));
}

/** True once access() has found that this account may use the coach. */
export const available = () => Boolean(known && known.allowed && account.snapshot().signedIn);

// ------------------------------------------------------------ Stockfish, several lines at once
class LineEngine extends Engine {
  /** The best `count` lines; scores from the point of view of the side to move. */
  lines(fen, nodes, count) {
    const run = async () => {
      await this.start();
      if (this.multi !== count) { this.worker.postMessage(`setoption name MultiPV value ${count}`); this.multi = count; }
      return new Promise((resolve) => {
        const found = new Map();
        this.listener = (line) => {
          if (line.startsWith("info") && line.includes(" pv ") && line.includes(" score ")) {
            const score = line.match(/ score (cp|mate) (-?\d+)/);
            const k = Number((line.match(/ multipv (\d+)/) || [0, 1])[1]);
            const pv = line.match(/ pv (.+)$/);
            if (!score || !pv) return;
            const value = Number(score[2]);
            found.set(k, { cp: score[1] === "cp" ? value : null, mate: score[1] === "mate" ? value : null, pv: pv[1].trim().split(/\s+/) });
          } else if (line.startsWith("bestmove")) {
            this.listener = null;
            resolve([...found.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v));
          }
        };
        this.worker.postMessage("position fen " + fen);
        this.worker.postMessage("go nodes " + nodes);
      });
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }
}
let stockfish = null;

/** Engine lines for a position, Stockfish first and the e4c5 engine if it cannot load. */
async function linesFor(fen, nodes, count) {
  const board = new Chess(fen);
  if (board.isGameOver()) return { source: "stockfish", lines: [] };
  try {
    if (!stockfish) stockfish = new LineEngine();
    const lines = await stockfish.lines(fen, nodes, count);
    if (lines.length) return { source: "stockfish", lines };
  } catch (err) { stockfish = null; }
  try {
    const r = await engineAsk({ cmd: "analyse", fen, nodes: Math.round(nodes / 2) });
    const mate = Math.abs(r.score) > 20000;
    return { source: "e4c5", lines: r.pv && r.pv.length ? [{ cp: mate ? null : r.score, mate: mate ? Math.sign(r.score) : null, pv: r.pv }] : [] };
  } catch (err) { return { source: "stockfish", lines: [] }; }
}

/** A line of UCI moves from a position, in SAN (it stops at a move that does not fit). */
function toSan(fen, ucis, max) {
  const board = new Chess(fen), out = [];
  for (const uci of ucis.slice(0, max)) {
    try {
      const mv = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
      if (!mv) break;
      out.push(mv.san);
    } catch (err) { break; }
  }
  return out;
}

/**
 * What the chess books say about this kind of position (principles.js), as ids
 * for the function. The engine's lines for the side to move decide: a principle
 * its best move goes against is not sent.
 */
function bookFacts(fen, me, lines) {
  try {
    const mine = fen.split(" ")[1] === me;
    return bookPick(fen, me, { lines: mine ? lines : [], max: 3 }).map((p) => {
      const san = p.backed ? toSan(fen, [p.backed], 1)[0] : "";
      return san ? { id: p.id, move: san } : { id: p.id };
    });
  } catch (err) { return []; }
}

const flip = (s) => ({ cp: s.cp == null ? null : -s.cp, mate: s.mate == null ? null : -s.mate });
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };

function material(fen, me) {
  let white = 0, black = 0;
  for (const c of fen.split(" ")[0]) {
    const v = VALUE[c.toLowerCase()];
    if (v) { if (c === c.toLowerCase()) black += v; else white += v; }
  }
  return me === "w" ? { me: white, them: black } : { me: black, them: white };
}

/** Engine lines per half-move of one game, kept for the next question: fenAt(n) is the position after n half-moves. */
function lineCache(cache, fenAt) {
  return async (n, nodes, count) => {
    const have = cache[n];
    if (have && have.count >= count) return have;
    const at = fenAt(n);
    const got = await linesFor(at, nodes, count);
    cache[n] = { ...got, count, fen: at, mover: at.split(" ")[1] };
    return cache[n];
  };
}

/** The rule-based facts of the e4c5 engine, in the shape the function expects. */
function addInsight(facts, insight, board, withOpp) {
  const sansOf = (items) => (items || []).map((c) => c.san).filter(Boolean);
  if (insight.threat) {
    const t = insight.threat;
    facts.threat = { san: t.san, motif: t.motif, gain: t.gain, line: t.line || [] };
  }
  facts.loose = (insight.loose || []).slice(0, 8);
  const NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
  facts.pins = (insight.pins || []).slice(0, 6).map((pin) => {
    const by = board.get(pin.by);
    return { ...pin, by_piece: by ? NAMES[by.type] : "" };
  });
  facts.kings = (insight.kings || []).map((k) => ({ color: k.color, king: k.king,
    attacked_squares: k.attacked_squares, escape_squares: k.escape_squares, pawn_shield: k.pawn_shield }));
  facts.checks = sansOf(insight.checks).slice(0, 8);
  facts.captures = sansOf(insight.captures).slice(0, 10);
  facts.breaks = sansOf(insight.pawn_breaks).slice(0, 6);
  if (insight.last_move && withOpp) {
    facts.opp = { san: insight.last_move.san, targets: (insight.last_move.targets || []).slice(0, 6), check: Boolean(insight.last_move.gives_check) };
  }
}

/**
 * Is the best move one the player can find without help? A recapture, taking
 * a piece that is simply left hanging, or a mate in one: then the coach says
 * so instead of naming it.
 */
function easyMove(g, best, insight) {
  if (!best || !best.pv || !best.pv.length) return null;
  const board = new Chess(g.chess.fen());
  let mv = null;
  try { mv = board.move({ from: best.pv[0].slice(0, 2), to: best.pv[0].slice(2, 4), promotion: best.pv[0][4] || undefined }); } catch (err) { return null; }
  if (!mv) return null;
  const hist = g.chess.history({ verbose: true });
  const theirs = hist[hist.length - 1];
  const out = (why) => ({ san: mv.san, uci: best.pv[0].slice(0, 4) + (best.pv[0][4] || ""), why });
  if (mv.san.endsWith("#")) return out("mate");
  if (mv.captured && theirs && theirs.captured && theirs.to === mv.to) return out("recapture");
  const mine = g.me === "w" ? "white" : "black";
  const loose = (insight && insight.loose) || [];
  if (mv.captured && loose.some((l) => l.square === mv.to && l.color !== mine && l.hanging)) return out("free");
  return null;
}

/** Everything the coach is told about the position of game `g` right now. */
export async function gatherFacts(g) {
  const ai = g.ai;
  const fen = g.chess.fen();
  const sans = g.chess.history();
  const ply = sans.length;
  const toMove = g.chess.turn();
  const view = (s, mover) => (mover === g.me ? { cp: s.cp, mate: s.mate } : flip(s));
  // Each position's lines are kept for the game: the next question needs them again.
  const linesAt = lineCache(ai.cache, (n) => {
    if (n === ply) return fen;
    const board = new Chess();
    for (const san of sans.slice(0, n)) board.move(san);
    return board.fen();
  });

  const now = await linesAt(ply, MAIN_NODES, 3);
  const facts = {
    fen, me: g.me, elo: g.elo, rating: Math.round((g.profile && g.profile.rating) || g.elo),
    moves: sans, material: material(fen, g.me), source: now.source,
    lines: now.lines.map((l) => ({ ...view(l, toMove), pv: toSan(fen, l.pv, 6) })).filter((l) => l.pv.length),
  };

  facts.principles = bookFacts(fen, g.me, now.lines);

  // The player's last move: what the engine thought before and after it.
  const mine = ply - 1 - (toMove === g.me ? 1 : 0);
  if (mine >= 0) {
    const before = await linesAt(mine, SIDE_NODES, 1);
    const after = await linesAt(mine + 1, SIDE_NODES, 1);
    if (before.lines.length) {
      facts.last = {
        san: sans[mine], best: toSan(before.fen, before.lines[0].pv, 1)[0] || "",
        before: view(before.lines[0], g.me),
        after: after.lines.length ? view(after.lines[0], after.mover) : null,
      };
      if (!facts.last.after) delete facts.last.after;
    }
  }

  // The rule-based facts of the e4c5 engine; during your move the game has them already.
  let insight = toMove === g.me ? g.insight : null;
  if (!insight && !g.chess.isGameOver()) {
    try { insight = await engineAsk({ cmd: "insight", moves: g.moves, depth: 4 }); } catch (err) { insight = null; }
  }
  if (insight) addInsight(facts, insight, g.chess, toMove === g.me);
  if (!facts.opp && toMove === g.me && ply) facts.opp = { san: sans[ply - 1] };

  if (!g.quest && g.profile && g.profile.weaknesses) {
    facts.weak = Object.entries(g.profile.weaknesses).filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([motif]) => motif);
  }
  // An alert the player is still solving: the coach must not give the answer away.
  if (g.crucial && !g.crucial.revealed && g.crucial.answer) {
    facts.alert = { kind: g.crucial.kind, answer: toSan(fen, [g.crucial.answer], 1)[0] || "", uci: g.crucial.answer };
  } else if (toMove === g.me) {
    const easy = easyMove(g, now.lines[0], insight);
    if (easy) facts.easy = easy;
  }
  return facts;
}

// ------------------------------------------------------------ the chat card
// One card for both places. A game has one conversation (ai.log); a review has
// one per move (ai.threads), so the card always shows what belongs to the board.
const live = (g) => Boolean(g.ai && document.getElementById("ai-coach") && g.ai.host === document.getElementById("ai-coach"));
const thread = (g) => (g.ai.review ? (g.ai.threads[g.index] || (g.ai.threads[g.index] = [])) : g.ai.log);
const waitingFor = (g) => (g.ai.review ? g.ai.waiting.has(g.index) : g.ai.busy === "question");
// In a game the card waits until you have made a move of your own: before that
// the page is still the start of the game (the level, the opponent).
// Moves played for you before the game starts (g.preset, if a game sets one) don't count.
const begun = (g) => g.ai.review || g.ai.course || g.moves.some((_, i) => i >= (g.preset || 0) && (i % 2 === 0) === (g.me === "w"));
const V = "20261223y";
const FACE = `<span class="q-face ai-face"><img src="art/ai-coach.webp?v=${V}" alt="Coach"></span>`;

function render(g) {
  const ai = g.ai;
  if (!live(g)) return;
  if (!begun(g) && !ai.intro) { ai.host.innerHTML = ""; return; }
  if (ai.login) {
    ai.host.innerHTML = `<div class="card ai-coach"><div class="ai-top">${FACE}<div><p class="muted ai-intro">${ai.login === true ? MESSAGES.login : esc(ai.login)}</p>
      ${ai.hooks.onLogin ? '<button class="btn secondary" id="ai-login">Make an account</button>' : ""}</div></div></div>`;
    const b = document.getElementById("ai-login");
    if (b) b.onclick = ai.hooks.onLogin;
    return;
  }
  if (!ai.ready) return;
  // A game that opens with the coach's own line (the daily routine) has it as his first bubble.
  const shown = [...(ai.intro ? [{ role: "coach", text: ai.intro }] : []), ...thread(g).filter((m) => !(ai.course && m.tip))].slice(-8);
  const bubbles = shown.map((m, k) =>
    `<p class="ai-msg from-${m.role}${m.error ? " failed" : ""}${m.marks && m.marks.length ? " has-marks" : ""}" data-msg="${k}">${m.tip ? '<span class="ai-tip-mark" aria-hidden="true">💡</span>' : ""}${esc(m.text)}</p>`).join("");
  const waiting = waitingFor(g) ? '<p class="ai-msg from-coach waiting" aria-label="The coach is thinking"><i></i><i></i><i></i></p>' : "";
  const left = ai.story != null
    ? `<p class="muted ai-left">${ai.story === 0 ? "No questions left in this game." : `${ai.story} question${ai.story === 1 ? "" : "s"} left in this game.`}</p>`
    : ai.left != null && ai.left <= 10
    ? `<p class="muted ai-left">${ai.left === 0 ? "No questions left today." : `${ai.left} question${ai.left === 1 ? "" : "s"} left today.`}</p>` : "";
  const typed = ai.input ? ai.input.value : "";
  const hadFocus = ai.input && document.activeElement === ai.input;
  const quick = ai.review ? reviewQuick(g) : ai.course ? courseQuick(g) : QUICK.map(([label, text]) => ({ label, run: () => question(g, text) }));
  const placeholder = ai.review ? "Ask about this move…" : "Ask about this position…";
  const closed = !ai.review && !ai.course && g.over;      // a finished game keeps its conversation, nothing else
  if (closed && !bubbles) { ai.host.innerHTML = ""; return; }
  // While the coach talks you through a moment, he has one card: the chips and
  // the question box sit under his walkthrough, the conversation waits.
  if (ai.walking && !closed) {
    ai.host.innerHTML = `<div class="ai-coach ai-in-walk" role="group" aria-label="Ask the coach">
      <div class="ai-chips">${quick.map((q, i) => `<button type="button" class="aid-pill" data-quick="${i}">${esc(q.label)}</button>`).join("")}</div>
      <form class="ai-form" id="ai-form">
        <input id="ai-input" type="text" maxlength="${MAX_QUESTION}" placeholder="${placeholder}" autocomplete="off" enterkeyhint="send" aria-label="Your question for the coach">
        <button class="btn" type="submit" aria-label="Send">➤</button>
      </form>${left}</div>`;
  } else ai.host.innerHTML = `<div class="card ai-coach" role="group" aria-label="Coach">
      <div class="ai-top">${ai.course ? "" : FACE}${closed ? "" : `<div class="ai-chips">${quick.map((q, i) => `<button type="button" class="aid-pill${q.go ? " ai-next" : ""}" data-quick="${i}">${esc(q.label)}</button>`).join("")}</div>`}</div>
      ${bubbles || waiting ? `<div class="ai-log" id="ai-log" aria-live="polite">${bubbles}${waiting}</div>` : ""}
      ${closed ? "" : `<form class="ai-form" id="ai-form">
        <input id="ai-input" type="text" maxlength="${MAX_QUESTION}" placeholder="${placeholder}" autocomplete="off" enterkeyhint="send" aria-label="Your question for the coach">
        <button class="btn" type="submit" aria-label="Send">➤</button>
      </form>${left}`}
    </div>`;
  const log = document.getElementById("ai-log");
  if (log) {
    log.scrollTop = log.scrollHeight;
    // Tapping an answer puts its arrows back on the board.
    for (const b of log.querySelectorAll(".has-marks")) b.onclick = () => showMarks(ai, shown[Number(b.dataset.msg)]);
  }
  ai.input = document.getElementById("ai-input");
  if (!ai.input) return;
  ai.input.value = typed;
  if (hadFocus) ai.input.focus();
  const used = ai.left === 0 || ai.story === 0;
  const busy = waitingFor(g) || used;
  ai.input.disabled = used;
  document.getElementById("ai-form").onsubmit = (event) => {
    event.preventDefault();
    const text = ai.input.value.trim();
    if (!text || busy) return;
    ai.input.value = "";
    question(g, text);
  };
  for (const b of ai.host.querySelectorAll("[data-quick]")) {
    const q = quick[Number(b.dataset.quick)];
    b.disabled = busy && !q.go;
    b.onclick = q.run;
  }
}

// What goes along as the conversation so far: the latest few messages, errors left out.
const history = (log) => log.filter((m) => !m.error && !m.own).slice(-6).map((m) => ({ role: m.role, text: m.text }));

function failed(ai, err) {
  if (err.message === "limit") ai.left = 0;
  if (err.message === "not_allowed" || err.message === "login") { known = null; try { localStorage.removeItem(ACCESS_KEY); } catch (e) { /* nothing to forget */ } }
  return { role: "coach", text: friendly(err), error: true };
}

async function question(g, text) {
  const ai = g.ai;
  if (!live(g) || waitingFor(g) || ai.story === 0) return;
  // In a review the answer belongs to the move it was asked about, wherever the board is by then.
  // A question in the middle of a walkthrough: the walkthrough steps aside and
  // the coach answers in his own card.
  if (ai.walking && ai.hooks.onAsk) ai.hooks.onAsk();
  const log = thread(g), at = g.index;
  const earlier = history(log);
  log.push({ role: "user", text });
  if (ai.review) { clearTimeout(ai.timer); ai.waiting.add(at); } else ai.busy = "question";
  render(g);
  try {
    const facts = ai.review ? await reviewFacts(g, at) : ai.course ? await courseFacts(g) : await gatherFacts(g);
    const r = await call({ kind: "question", question: text, facts, history: earlier, ...(ai.story != null ? { story: true } : {}) });
    if (ai.story != null) ai.story -= 1;
    const said = { role: "coach", text: r.text, marks: marksOf(r.draw), fen: facts.fen };
    log.push(said);
    showMarks(ai, said);
    if (r.left != null) ai.left = r.left;
    ai.hooks.track(ai.review ? "ai-coach-review-question" : ai.course ? "ai-coach-course-question" : "ai-coach-question");
  } catch (err) {
    log.push(failed(ai, err));
  }
  if (ai.review) ai.waiting.delete(at); else ai.busy = null;
  render(g);
}

/**
 * Puts the chat into the game page (the #ai-coach element), if this account
 * may use the coach. hooks: { setNote(text), track(name), onAvailable() }.
 */
export function mount(g, hooks) {
  const host = document.getElementById("ai-coach");
  if (!host) return;
  g.ai = { host, hooks, intro: hooks.intro || "", log: [], busy: null, left: null, input: null, cache: {}, tips: 0, lastTip: -99, planned: false, endgame: false, ready: false,
    story: hooks.story || null };
  (hooks.story ? storyAccess() : access()).then((a) => {
    if (!live(g)) return;
    if (hooks.story && !a.signedIn && account.enabled) {
      g.ai.login = MESSAGES.story;
      render(g);
    } else if (a.allowed) {
      g.ai.ready = true;
      if (a.left != null) g.ai.left = a.left;
      render(g);
      if (hooks.onAvailable) hooks.onAvailable();
    } else if (!a.signedIn && AI_COACH_PUBLIC && account.enabled) {
      g.ai.login = true;
      render(g);
    }
  });
}

/** A move was played: after your first one the card appears. */
export function moved(g) {
  if (g.ai && !g.ai.shown && begun(g)) { g.ai.shown = true; render(g); }
}

/** The walkthrough opened (true) or closed (false): see render(). */
export function walking(g, on) {
  if (!g.ai || Boolean(g.ai.walking) === Boolean(on)) return;
  g.ai.walking = Boolean(on);
  render(g);
}

/** Words of the page's own (not the AI's), said in the coach's bubble. */
export function say(g, text) {
  if (!g.ai || !g.ai.ready || !text) return false;
  g.ai.log.push({ role: "coach", text, own: true });
  render(g);
  return true;
}

/** The game ended: the conversation stays, the input goes. */
export function finish(g) {
  if (g.ai && g.ai.ready) render(g);
}

// ------------------------------------------------------------ the coach in a game review
// `r` is the review of app.js: r.plies (uci, san, before, after per half-move),
// r.me, r.index (the move on the board, 0 = the start), r.review (the engine's
// labels) and r.insight (the rule-based facts of the position on the board).
const SLIPS = ["inaccuracy", "mistake", "blunder"];

/** Moves the coach explains by itself: every mistake and blunder, and your key moments. */
function important(r, i) {
  const m = r.review && r.review.moves[i - 1];
  if (!m) return false;
  return m.class === "mistake" || m.class === "blunder" || (r.review.key_moments || []).includes(i - 1);
}

function nextImportant(r) {
  for (let i = r.index + 1; i <= r.plies.length; i++) if (important(r, i)) return i;
  return 0;
}

// Explanations are remembered on this device, so going over a game again asks nothing new.
const explainedKey = (r, i) => {
  let h = 5381;
  const text = `${r.me}:${r.plies.slice(0, i).map((p) => p.uci).join("")}`;
  for (let k = 0; k < text.length; k++) h = ((h << 5) + h + text.charCodeAt(k)) >>> 0;
  return `${i}.${h.toString(36)}`;
};
function explainedStore() {
  try { const v = JSON.parse(localStorage.getItem(EXPLAINED_KEY)); if (Array.isArray(v)) return v; } catch (err) { /* start again */ }
  return [];
}
function remember(key, text, marks) {
  try {
    const all = explainedStore().filter((e) => e[0] !== key);
    all.push(marks && marks.length ? [key, text, marks] : [key, text]);
    localStorage.setItem(EXPLAINED_KEY, JSON.stringify(all.slice(-EXPLAINED_MAX)));
  } catch (err) { /* a convenience only */ }
}

/** Everything the coach is told about move `i` of a review (the position after it is on the board). */
async function reviewFacts(r, i) {
  const ai = r.ai, plies = r.plies, me = r.me;
  const start = new Chess().fen();
  const fen = i ? plies[i - 1].after : start;
  const toMove = fen.split(" ")[1];
  const view = (s, mover) => (mover === me ? { cp: s.cp, mate: s.mate } : flip(s));
  const linesAt = lineCache(ai.cache, (n) => (n ? plies[n - 1].after : start));
  const inSan = (at, lines, mover) => lines.map((l) => ({ ...view(l, mover), pv: toSan(at, l.pv, 6) })).filter((l) => l.pv.length);

  const now = await linesAt(i, MAIN_NODES, 3);
  const facts = {
    mode: "review", fen, me, moves: plies.slice(0, i).map((p) => p.san),
    material: material(fen, me), source: now.source, lines: inSan(fen, now.lines, toMove),
  };
  const rating = ai.hooks.rating ? Math.round(ai.hooks.rating()) : 0;
  if (rating) facts.rating = rating;
  facts.principles = bookFacts(fen, me, now.lines);
  const board = new Chess(fen);
  if (board.isCheckmate()) facts.over = "checkmate";
  else if (board.isGameOver()) facts.over = "draw";

  if (i > 0) {
    const p = plies[i - 1], m = r.review.moves[i - 1];
    const mover = p.before.split(" ")[1];
    const before = await linesAt(i - 1, MAIN_NODES, 3);
    facts.shown = {
      san: p.san, mine: mover === me, class: m.class,
      best: inSan(p.before, before.lines, mover),
      next: plies.slice(i, i + 4).map((x) => x.san),
    };
    if (before.lines.length) facts.shown.before = view(before.lines[0], mover);
    if (now.lines.length) facts.shown.after = view(now.lines[0], toMove);
    // What the page shows as the better move (the green arrow), when it calls this move a slip.
    if (SLIPS.includes(m.class) && m.best_line && m.best_line.length) facts.shown.better = m.best_line.slice(0, 5);
    // A slip that went against a book principle, when Stockfish's own choice did not.
    if (SLIPS.includes(m.class) && p.uci && before.lines.length) {
      try { facts.shown.broke = bookBroken(p.before, mover, p.uci, before.lines[0].pv[0]).map((x) => ({ id: x.id })); } catch (err) { /* no book facts */ }
    }
  }

  if (!facts.over) {
    let insight = r.index === i ? r.insight : null;
    if (!insight) {
      try { insight = await engineAsk({ cmd: "insight", moves: plies.slice(0, i).map((x) => x.uci), depth: 3 }); } catch (err) { insight = null; }
    }
    if (insight) addInsight(facts, insight, board, false);
  }
  return facts;
}

function reviewQuick(r) {
  const ai = r.ai, i = r.index, out = [];
  const told = (ai.threads[i] || []).some((m) => m.explains);
  if (i > 0 && !told) out.push({ label: "Explain this move", run: () => explain(r, i) });
  for (const [label, text] of REVIEW_QUICK) out.push({ label, run: () => question(r, text) });
  const next = nextImportant(r);
  if (next) out.push({ label: "Next key moment ▶", go: true, run: () => r.go(next) });
  return out;
}

/** The coach's own words on move `i`: asked once, then remembered. */
async function explain(r, i) {
  const ai = r.ai;
  if (!live(r) || ai.waiting.has(i) || ai.left === 0) return;
  const log = ai.threads[i] || (ai.threads[i] = []);
  if (log.some((m) => m.explains)) return;
  ai.waiting.add(i);
  render(r);
  try {
    const facts = await reviewFacts(r, i);
    const res = await call({ kind: "explain", facts });
    const said = { role: "coach", text: res.text, explains: true, marks: marksOf(res.draw), fen: facts.fen };
    log.unshift(said);
    remember(explainedKey(r, i), res.text, said.marks);
    if (r.index === i) showMarks(ai, said);
    if (res.left != null) ai.left = res.left;
    ai.hooks.track("ai-coach-explain");
  } catch (err) {
    log.push(failed(ai, err));
  }
  ai.waiting.delete(i);
  render(r);
}

/**
 * Puts the coach into a game review (the #ai-coach element), if this account
 * may use it. hooks: { track(name), rating(), onAvailable() }.
 */
export function mountReview(r, hooks) {
  const host = document.getElementById("ai-coach");
  if (!host) return;
  r.ai = { review: true, host, hooks, threads: {}, waiting: new Set(), left: null, input: null, cache: {}, timer: null, ready: false };
  access().then((a) => {
    if (!live(r) || !a.allowed) return;
    r.ai.ready = true;
    if (a.left != null) r.ai.left = a.left;
    if (hooks.onAvailable) hooks.onAvailable();
    reviewMove(r);
  });
}

/**
 * The review went to another move. The card shows that move's conversation;
 * an important move gets the coach's explanation without asking (unless the
 * "AI coach tips" option is off), once the board has rested on it for a moment.
 */
export function reviewMove(r) {
  const ai = r.ai;
  if (!ai || !ai.ready || !r.review || !live(r)) return;
  clearTimeout(ai.timer);
  const i = r.index;
  const log = ai.threads[i] || (ai.threads[i] = []);
  if (i > 0 && !log.some((m) => m.explains)) {
    const key = explainedKey(r, i);
    const saved = explainedStore().find((e) => e[0] === key);
    if (saved) log.unshift({ role: "coach", text: saved[1], explains: true, marks: Array.isArray(saved[2]) ? saved[2] : [], fen: i ? r.plies[i - 1].after : null });
    else if (important(r, i) && tipLevel() !== "off" && !log.length) {
      ai.timer = setTimeout(() => { if (live(r) && r.index === i) explain(r, i); }, EXPLAIN_WAIT_MS);
    }
  }
  // Back on a move the coach talked about: its arrows come back with it.
  showMarks(ai, log.find((m) => m.explains));
  render(r);
}

// ------------------------------------------------------------ the coach in a course
// `c` is a course line on the board (coursesview.js): c.spot() says what the
// board shows now: { start, ucis, sans, fen, me, course, chapter, line,
// shown: the move that led here { san, label, mine, note }, next: the course's
// next move { san, uci, mine, note }, test: the player must find `next` alone }.

function courseQuick(c) {
  const p = c.spot(), out = [];
  if (p.shown) out.push({ label: `Why ${p.shown.label}?`, run: () => question(c, `Why is ${p.shown.label} played here?`) });
  out.push({ label: "Other moves?", run: () => question(c, "What other moves are there here, and how do they compare?") });
  out.push({ label: "The plan?", run: () => question(c, "What is the plan in this line?") });
  return out;
}

/** Everything the coach is told about the course position on the board (or about `p`, a spot taken earlier). */
async function courseFacts(c, p = c.spot()) {
  const ai = c.ai, fen = p.fen;
  const toMove = fen.split(" ")[1];
  const view = (s) => (toMove === p.me ? { cp: s.cp, mate: s.mate } : flip(s));
  const now = ai.cache[fen] || (ai.cache[fen] = await linesFor(fen, MAIN_NODES, 3));
  const facts = {
    mode: "course", fen, me: p.me, from: p.start, moves: p.sans, material: material(fen, p.me), source: now.source,
    lines: now.lines.map((l) => ({ ...view(l), pv: toSan(fen, l.pv, 6) })).filter((l) => l.pv.length),
    course: { title: p.course, chapter: p.chapter, line: p.line, test: Boolean(p.test) },
  };
  facts.principles = bookFacts(fen, p.me, now.lines);
  if (p.shown) facts.course.shown = { san: p.shown.san, mine: p.shown.mine, note: p.shown.note || "" };
  // While the player is being tested on the next move, its note stays home: it may name the move.
  if (p.next) facts.course.next = { san: p.next.san, uci: p.next.uci, mine: p.next.mine, note: p.test ? "" : p.next.note || "" };
  const board = new Chess(fen);
  if (board.isCheckmate()) facts.over = "checkmate";
  else if (board.isGameOver()) facts.over = "draw";
  else {
    let insight = null;
    try { insight = await engineAsk({ cmd: "insight", fen: p.start, moves: p.ucis, depth: 3 }); } catch (err) { insight = null; }
    if (insight) addInsight(facts, insight, board, toMove === p.me);
  }
  return facts;
}

/**
 * Puts the chat under a course line (the #ai-coach element), if this account
 * may use the coach. One conversation per line on the board.
 * hooks: { track(name), mark(list, fen), say(text), onReady() }.
 */
export function mountCourse(c, hooks) {
  const host = document.getElementById("ai-coach");
  if (!host) return;
  c.ai = { course: true, host, hooks, log: [], busy: null, left: null, input: null, cache: {}, ready: false, tips: 0 };
  access().then((a) => {
    if (!live(c) || !a.allowed) return;
    c.ai.ready = true;
    if (a.left != null) c.ai.left = a.left;
    render(c);
    if (hooks.onReady) hooks.onReady();
  });
}

// The coach's own advice in a course: what a line is about when you start
// learning it, what a wrong move misses, and (on "more") a word on your moves
// while stepping through. Each is asked once per position and kept on this
// device, so going over a line again costs nothing.
const COURSE_TIPS_KEY = "chess-coach.ai-course-tips";
const COURSE_TIPS_MAX = 150;
const COURSE_TIP_PACE = { few: 3, more: 10 };          // new tips per line on the board
const COURSE_TIP_WAIT = { line: 900, move: 1400, slip: 0 };

function courseTipStore() {
  try { const v = JSON.parse(localStorage.getItem(COURSE_TIPS_KEY)); if (Array.isArray(v)) return v; } catch (err) { /* start again */ }
  return [];
}
function rememberCourseTip(key, text, marks) {
  try {
    const all = courseTipStore().filter((e) => e[0] !== key);
    all.push(marks && marks.length ? [key, text, marks] : [key, text]);
    localStorage.setItem(COURSE_TIPS_KEY, JSON.stringify(all.slice(-COURSE_TIPS_MAX)));
  } catch (err) { /* a convenience only */ }
}

/**
 * The coach speaks without being asked. kind: "line" (starting to learn a
 * line), "move" (a move of yours while stepping through; only on "more") or
 * "slip" (you just tried `wrong` = { san, uci } instead of the course's move;
 * the answer stays hidden). The words go to hooks.say while the board still
 * shows that position.
 */
export async function courseTip(c, kind, wrong) {
  const ai = c && c.ai, level = tipLevel();
  if (!ai || !ai.ready || !live(c) || level === "off" || ai.left === 0 || ai.busy) return;
  if (kind === "move" && level !== "more") return;
  const p = c.spot();
  const key = `${p.id}|${p.ucis.join(" ")}|${kind}${wrong ? "|" + wrong.uci : ""}`;
  const here = () => live(c) && c.spot().fen === p.fen;
  const tell = (said) => {
    ai.log.push(said);
    if (here()) { ai.hooks.say(said.text); showMarks(ai, said); }
  };
  const saved = courseTipStore().find((e) => e[0] === key);
  if (saved) return tell({ role: "coach", text: saved[1], tip: true, marks: ringsOnly(saved[2]), fen: p.fen });
  if (ai.tips >= COURSE_TIP_PACE[level]) return;
  ai.busy = "tip";
  try {
    if (COURSE_TIP_WAIT[kind]) await new Promise((resolve) => setTimeout(resolve, COURSE_TIP_WAIT[kind]));
    if (!here() || ai.busy !== "tip") return;
    const facts = await courseFacts(c, p);
    if (wrong) {
      const board = new Chess(p.fen);
      let after = null;
      try { board.move({ from: wrong.uci.slice(0, 2), to: wrong.uci.slice(2, 4), promotion: wrong.uci[4] || undefined }); after = board.fen(); } catch (err) { after = null; }
      if (!after) return;
      const l = (await linesFor(after, SIDE_NODES, 1)).lines[0];
      facts.course.wrong = { san: wrong.san, ...(l ? flip(l) : {}) };
    }
    if (!here() || ai.busy !== "tip") return;
    ai.tips += 1;                                    // from here on it counts
    const r = await call({ kind: "tip", tip: kind, facts, history: history(ai.log) });
    if (r.left != null) ai.left = r.left;
    const said = { role: "coach", text: r.text, tip: true, marks: ringsOnly(marksOf(r.draw)), fen: p.fen };
    rememberCourseTip(key, r.text, said.marks);
    if (live(c)) tell(said);
    ai.hooks.track("ai-coach-course-tip");
  } catch (err) {
    if (err.message === "limit") ai.left = 0;      // tips fail quietly
  } finally {
    if (ai.busy === "tip") ai.busy = null;
    if (live(c)) render(c);
  }
}

/** The course board moved on: the quick questions follow the move on the board. */
export function courseMoved(c) {
  if (c && c.ai && c.ai.ready && live(c)) render(c);
}

// ------------------------------------------------------------ tips of its own
const TIP_WAIT_MS = 1500;      // someone who moves at once is not waiting for advice

function tipReason(g, insight) {
  const ai = g.ai, level = tipLevel();
  if (level === "off" || !ai || !ai.ready || ai.busy || g.over || ai.left === 0) return "";
  const pace = TIP_PACE[level], ply = g.moves.length;
  if (ai.tips >= pace.max || ply - ai.lastTip < pace.gap) return "";
  const mine = g.me === "w" ? "white" : "black";
  // Once a game each: the plan when the opening is over, and the switch to an endgame.
  const board = g.chess.fen().split(" ")[0];
  if (!ai.endgame && ply >= 30 && !/[qQ]/.test(board)) return "endgame";
  if (!ai.planned && ply >= 16) return "plan";
  // Otherwise only for something that costs about two pawns or more and was not
  // loud enough for an alert: a pawn here and there is not worth a word.
  if (insight && insight.threat && insight.threat.gain >= TIP_STAKE) return "threat";
  if (insight && (insight.loose || []).some((l) => l.color === mine && l.hanging && l.piece !== "pawn")) return "loose";
  return "";
}

/**
 * Called on the player's turn when no alert is running. Now and then (see
 * TIP_PACE) the coach says one sentence about what to watch; it lands under
 * the board and in the chat, and never interrupts the game.
 */
export async function maybeTip(g, insight) {
  if (!g.ai || g.ai.story != null) return;      // story games: questions only
  const reason = tipReason(g, insight);
  if (!reason) return;
  const ai = g.ai, ply = g.moves.length;
  const still = () => live(g) && g.moves.length === ply && !g.over && !g.crucial;
  ai.busy = "tip";
  try {
    await new Promise((resolve) => setTimeout(resolve, TIP_WAIT_MS));
    if (!still() || ai.busy !== "tip") return;
    const facts = await gatherFacts(g);
    if (!still() || ai.busy !== "tip") { ai.lastTip = Math.max(ai.lastTip, ply - TIP_PACE[tipLevel() === "more" ? "more" : "few"].gap + 4); return; }
    // From here on it counts, whether or not the answer arrives in time.
    ai.tips += 1;
    ai.lastTip = ply;
    if (reason === "plan") ai.planned = true;
    if (reason === "endgame") ai.endgame = true;
    const r = await call({ kind: "tip", facts, history: history(ai.log) });
    if (r.left != null) ai.left = r.left;
    if (!still()) return;
    const said = { role: "coach", text: r.text, tip: true, marks: ringsOnly(marksOf(r.draw)), fen: facts.fen };
    ai.log.push(said);
    if (g.view == null) showMarks(ai, said);
    ai.hooks.track("ai-coach-tip");
  } catch (err) {
    if (err.message === "limit") ai.left = 0;      // tips fail quietly
  } finally {
    if (ai.busy === "tip") ai.busy = null;
    if (live(g)) render(g);
  }
}
