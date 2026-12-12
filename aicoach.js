// The AI coach: ask a question in the middle of a game against the coach, and
// get a short tip of its own now and then about what to pay attention to.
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

import { SUPABASE_URL, SUPABASE_KEY, AI_COACH_PUBLIC } from "./config.js?v=20261212a";
import * as account from "./account.js?v=20261212a";
import { Engine } from "./core.js?v=20261212a";
import { Chess } from "./chess.js?v=20261212a";
import { ask as engineAsk } from "./coachgame.js?v=20261212a";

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

const QUICK = [
  ["What to watch?", "What should I watch out for right now?"],
  ["A plan?", "What is a good plan for me here?"],
  ["My last move?", "How was my last move?"],
];

const esc = (text) => String(text).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function tipLevel() {
  let v = "few";
  try { v = JSON.parse(localStorage.getItem(TIPS_KEY)) || "few"; } catch (err) { /* default */ }
  return v === "off" || v === "more" ? v : "few";
}

// ------------------------------------------------------------ the function
const MESSAGES = {
  login: "Log in to ask the coach.",
  not_allowed: "The AI coach is not open for this account yet.",
  limit: "That was today's last question. The coach is back tomorrow.",
  no_key: "The AI coach is not set up yet.",
  bad_key: "The AI coach is not set up yet.",
  not_set_up: "The AI coach is not set up yet.",
  busy: "The coach is busy right now. Try again in a moment.",
};
const friendly = (code) => MESSAGES[code] || "The coach could not answer just now. Try again.";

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
  if (!res.ok) throw new Error(data.error || `http_${res.status}`);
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

/** Everything the coach is told about the position of game `g` right now. */
export async function gatherFacts(g) {
  const ai = g.ai;
  const fen = g.chess.fen();
  const sans = g.chess.history();
  const ply = sans.length;
  const toMove = g.chess.turn();
  const view = (s, mover) => (mover === g.me ? { cp: s.cp, mate: s.mate } : flip(s));
  const fenAt = (n) => {
    const board = new Chess();
    for (const san of sans.slice(0, n)) board.move(san);
    return board.fen();
  };
  // Each position's lines are kept for the game: the next question needs them again.
  const linesAt = async (n, nodes, count) => {
    const have = ai.cache[n];
    if (have && have.count >= count) return have;
    const at = n === ply ? fen : fenAt(n);
    const got = await linesFor(at, nodes, count);
    ai.cache[n] = { ...got, count, fen: at, mover: at.split(" ")[1] };
    return ai.cache[n];
  };

  const now = await linesAt(ply, MAIN_NODES, 3);
  const facts = {
    fen, me: g.me, elo: g.elo, rating: Math.round((g.profile && g.profile.rating) || g.elo),
    moves: sans, material: material(fen, g.me), source: now.source,
    lines: now.lines.map((l) => ({ ...view(l, toMove), pv: toSan(fen, l.pv, 6) })).filter((l) => l.pv.length),
  };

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
  if (insight) {
    const sansOf = (items) => (items || []).map((c) => c.san).filter(Boolean);
    if (insight.threat) {
      const t = insight.threat;
      facts.threat = { san: t.san, motif: t.motif, gain: t.gain, line: t.line || [] };
    }
    facts.loose = (insight.loose || []).slice(0, 8);
    const NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
    facts.pins = (insight.pins || []).slice(0, 6).map((pin) => {
      const by = g.chess.get(pin.by);
      return { ...pin, by_piece: by ? NAMES[by.type] : "" };
    });
    facts.kings = (insight.kings || []).map((k) => ({ color: k.color, king: k.king,
      attacked_squares: k.attacked_squares, escape_squares: k.escape_squares, pawn_shield: k.pawn_shield }));
    facts.checks = sansOf(insight.checks).slice(0, 8);
    facts.captures = sansOf(insight.captures).slice(0, 10);
    facts.breaks = sansOf(insight.pawn_breaks).slice(0, 6);
    if (insight.last_move && toMove === g.me) {
      facts.opp = { san: insight.last_move.san, targets: (insight.last_move.targets || []).slice(0, 6), check: Boolean(insight.last_move.gives_check) };
    }
  }
  if (!facts.opp && toMove === g.me && ply) facts.opp = { san: sans[ply - 1] };

  if (!g.quest && g.profile && g.profile.weaknesses) {
    facts.weak = Object.entries(g.profile.weaknesses).filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([motif]) => motif);
  }
  // An alert the player is still solving: the coach must not give the answer away.
  if (g.crucial && !g.crucial.revealed && g.crucial.answer) {
    facts.alert = { kind: g.crucial.kind, answer: toSan(fen, [g.crucial.answer], 1)[0] || "" };
  }
  return facts;
}

// ------------------------------------------------------------ the chat in a game
const live = (g) => Boolean(g.ai && document.getElementById("ai-coach") && g.ai.host === document.getElementById("ai-coach"));

function render(g) {
  const ai = g.ai;
  if (!live(g)) return;
  const bubbles = ai.log.slice(-8).map((m) =>
    `<p class="ai-msg from-${m.role}${m.error ? " failed" : ""}">${m.tip ? '<span class="ai-tip-mark" aria-hidden="true">💡</span>' : ""}${esc(m.text)}</p>`).join("");
  const waiting = ai.busy === "question" ? '<p class="ai-msg from-coach waiting" aria-label="The coach is thinking"><i></i><i></i><i></i></p>' : "";
  const left = ai.left != null && ai.left <= 10
    ? `<p class="muted ai-left">${ai.left === 0 ? "No questions left today." : `${ai.left} question${ai.left === 1 ? "" : "s"} left today.`}</p>` : "";
  const typed = ai.input ? ai.input.value : "";
  const hadFocus = ai.input && document.activeElement === ai.input;
  ai.host.innerHTML = `<div class="card ai-coach">
      <p class="eyebrow">Ask the coach <span class="ai-tag">AI</span></p>
      ${bubbles || waiting ? `<div class="ai-log" id="ai-log" aria-live="polite">${bubbles}${waiting}</div>`
        : '<p class="muted ai-intro">Stuck, or curious? Ask about the position.</p>'}
      ${g.over ? "" : `<div class="ai-chips">${QUICK.map(([label], i) => `<button type="button" class="aid-pill" data-quick="${i}">${esc(label)}</button>`).join("")}</div>
      <form class="ai-form" id="ai-form">
        <input id="ai-input" type="text" maxlength="${MAX_QUESTION}" placeholder="Ask about this position…" autocomplete="off" enterkeyhint="send" aria-label="Your question for the coach">
        <button class="btn" type="submit" aria-label="Send">➤</button>
      </form>${left}`}
    </div>`;
  const log = document.getElementById("ai-log");
  if (log) log.scrollTop = log.scrollHeight;
  ai.input = document.getElementById("ai-input");
  if (!ai.input) return;
  ai.input.value = typed;
  if (hadFocus) ai.input.focus();
  const busy = ai.busy === "question" || ai.left === 0;
  ai.input.disabled = ai.left === 0;
  document.getElementById("ai-form").onsubmit = (event) => {
    event.preventDefault();
    const text = ai.input.value.trim();
    if (!text || busy) return;
    ai.input.value = "";
    question(g, text);
  };
  for (const b of ai.host.querySelectorAll("[data-quick]")) {
    b.disabled = busy;
    b.onclick = () => question(g, QUICK[Number(b.dataset.quick)][1]);
  }
}

// What goes along as the conversation so far: the latest few messages, errors left out.
const history = (ai) => ai.log.filter((m) => !m.error).slice(-6).map((m) => ({ role: m.role, text: m.text }));

async function question(g, text) {
  const ai = g.ai;
  if (!live(g) || ai.busy === "question") return;
  const earlier = history(ai);
  ai.log.push({ role: "user", text });
  ai.busy = "question";
  render(g);
  try {
    const facts = await gatherFacts(g);
    const r = await call({ kind: "question", question: text, facts, history: earlier });
    ai.log.push({ role: "coach", text: r.text });
    if (r.left != null) ai.left = r.left;
    ai.hooks.track("ai-coach-question");
  } catch (err) {
    ai.log.push({ role: "coach", text: friendly(err.message), error: true });
    if (err.message === "limit") ai.left = 0;
    if (err.message === "not_allowed" || err.message === "login") { known = null; try { localStorage.removeItem(ACCESS_KEY); } catch (e) { /* nothing to forget */ } }
  }
  ai.busy = null;
  render(g);
}

/**
 * Puts the chat into the game page (the #ai-coach element), if this account
 * may use the coach. hooks: { setNote(text), track(name), onAvailable() }.
 */
export function mount(g, hooks) {
  const host = document.getElementById("ai-coach");
  if (!host) return;
  g.ai = { host, hooks, log: [], busy: null, left: null, input: null, cache: {}, tips: 0, lastTip: -99, planned: false, endgame: false, ready: false };
  access().then((a) => {
    if (!live(g)) return;
    if (a.allowed) {
      g.ai.ready = true;
      if (a.left != null) g.ai.left = a.left;
      render(g);
      if (hooks.onAvailable) hooks.onAvailable();
    } else if (!a.signedIn && AI_COACH_PUBLIC && account.enabled) {
      host.innerHTML = `<div class="card ai-coach"><p class="eyebrow">Ask the coach <span class="ai-tag">AI</span></p>
        <p class="muted ai-intro">Log in to ask the coach questions during your game.</p></div>`;
    }
  });
}

/** The game ended: the conversation stays, the input goes. */
export function finish(g) {
  if (g.ai && g.ai.ready) render(g);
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
    const r = await call({ kind: "tip", facts, history: history(ai) });
    if (r.left != null) ai.left = r.left;
    if (!still()) return;
    ai.log.push({ role: "coach", text: r.text, tip: true });
    if (g.view == null) ai.hooks.setNote(`💡 ${r.text}`);
    ai.hooks.track("ai-coach-tip");
  } catch (err) {
    if (err.message === "limit") ai.left = 0;      // tips fail quietly
  } finally {
    if (ai.busy === "tip") ai.busy = null;
    if (live(g)) render(g);
  }
}
