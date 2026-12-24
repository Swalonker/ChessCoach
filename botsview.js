// The Bots page: make a bot from any Lichess or Chess.com player, then let two
// bots play each other on a big board, move by move.
//
// app.js hands in what this page needs (see showBots), so this file has no other
// ties to the rest of the app.

import { Chess } from "./chess.js?v=20261225l";
import { readMany, nameFrom, winPct } from "./core.js?v=20261225l";
import { buildBot, botStore, styleNotes, strength, BotEngine, battle, battlePgn } from "./bots.js?v=20261225l";

const USERNAME = /^[A-Za-z0-9_-]{2,30}$/;
const ARCHIVE_URL = /^https:\/\/api\.chess\.com\/pub\/player\/[a-z0-9_-]{2,30}\/games\/\d{4}\/\d{2}$/;
const SPEEDS = { slow: 1500, normal: 850, fast: 350 };
const SITE_NAME = { lichess: "Lichess", chesscom: "Chess.com", mine: "your games", broadcast: "official games" };
const ME = "#2e9e5b", THEM = "#d9a441";

let app = null;          // what app.js hands in
let engine = null;       // one engine for battles, separate from the coach's
let live = null;         // the battle on screen: { stop, ... }

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pct = (x) => `${Math.round(x * 100)}%`;
const remembered = (key, fallback) => { try { return localStorage.getItem("chess-coach." + key) || fallback; } catch (err) { return fallback; } };
const remember = (key, value) => { try { localStorage.setItem("chess-coach." + key, value); } catch (err) { /* convenience */ } };

/**
 * deps: { view, setNav, download, canFetch, toast, PIECES, myGames }
 * myGames() returns { pgn, name } for the games already in the coach, or null.
 */
export function showBots(deps) {
  app = deps;
  stopBattle();
  app.setNav("bots");
  const bots = botStore.list();
  const own = app.myGames && app.myGames();
  const hasMine = bots.some((b) => b.source.site === "mine");
  const site = remembered("bots.site", "lichess");
  app.view.innerHTML = `
    <div class="card bots-hero wide">
      <p class="eyebrow">Bot battles</p>
      <h2>Turn any player into a bot, then watch two bots play</h2>
      <p class="muted">Type a Lichess or Chess.com username. The bot learns that player's openings move by move,
        how sharp they play, and plays at their rating, slips included. Pick two bots and they play a whole game,
        one move at a time.</p>
      <div class="bot-form">
        <select id="bot-site" aria-label="Site">
          <option value="lichess" ${site === "lichess" ? "selected" : ""}>Lichess</option>
          <option value="chesscom" ${site === "chesscom" ? "selected" : ""}>Chess.com</option>
        </select>
        <input id="bot-user" placeholder="Username" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120">
        <button class="btn" id="bot-make">Make bot</button>
      </div>
      ${own && !hasMine ? `<button class="btn quiet" id="bot-mine">Make my own bot from my ${own.count} games</button>` : ""}
      <p class="muted" id="bot-status" role="status"></p>
    </div>
    ${bots.length >= 2 ? battleCard(bots) : ""}
    ${bots.length ? `<div class="card wide"><h2>Your bots</h2>
      <div class="bot-list">${bots.map(botCard).join("")}</div></div>`
      : `<div class="card wide"><p class="muted">No bots yet. Make two and they can play each other.
        Any public account works, for example your own, a friend's, or a famous player's.</p></div>`}
    ${bots.length === 1 ? `<div class="card wide"><p class="muted">One more bot and the battle can start.</p></div>` : ""}`;

  const make = document.getElementById("bot-make");
  const user = document.getElementById("bot-user");
  const at = document.getElementById("bot-site");
  make.onclick = () => {
    const who = nameFrom(user.value);
    if (who.site) remember("bots.site", at.value = who.site);
    user.value = who.name;
    makeBot(at.value, who.name);
  };
  user.onkeydown = (e) => { if (e.key === "Enter") make.click(); };
  at.onchange = () => remember("bots.site", at.value);
  const mine = document.getElementById("bot-mine");
  if (mine) mine.onclick = () => makeMine();
  for (const b of app.view.querySelectorAll("[data-remove]")) {
    b.onclick = () => { botStore.remove(b.dataset.remove); showBots(app); };
  }
  for (const b of app.view.querySelectorAll("[data-pick]")) {
    b.onclick = () => {
      const [side, id] = b.dataset.pick.split("|");
      const select = document.getElementById(side === "w" ? "battle-white" : "battle-black");
      if (select) { select.value = id; select.scrollIntoView({ behavior: "smooth", block: "center" }); }
    };
  }
  const start = document.getElementById("battle-start");
  if (start) {
    start.onclick = () => {
      const w = botStore.get(document.getElementById("battle-white").value);
      const b = botStore.get(document.getElementById("battle-black").value);
      if (!w || !b) return;
      remember("bots.white", w.id); remember("bots.black", b.id);
      showBattle(w, b);
    };
    document.getElementById("battle-swap").onclick = () => {
      const ws = document.getElementById("battle-white"), bs = document.getElementById("battle-black");
      [ws.value, bs.value] = [bs.value, ws.value];
    };
  }
}

function battleCard(bots) {
  let w = remembered("bots.white", bots[0].id), b = remembered("bots.black", bots[1].id);
  if (!bots.some((x) => x.id === w)) w = bots[0].id;
  if (!bots.some((x) => x.id === b) || b === w) b = (bots.find((x) => x.id !== w) || bots[1]).id;
  const options = (sel) => bots.map((x) => `<option value="${esc(x.id)}" ${x.id === sel ? "selected" : ""}>${esc(x.name)} (${x.rating})</option>`).join("");
  return `<div class="card battle-pick wide">
    <h2>Start a battle</h2>
    <div class="versus">
      <label><span><i class="dot w"></i>White</span><select id="battle-white">${options(w)}</select></label>
      <button class="swap" id="battle-swap" aria-label="Swap colours">⇄</button>
      <label><span><i class="dot b"></i>Black</span><select id="battle-black">${options(b)}</select></label>
    </div>
    <button class="btn" id="battle-start">Start the battle ▶</button>
  </div>`;
}

function botCard(bot) {
  const st = strength(bot.rating);
  const first = (list, colour) => list.length
    ? list.map((f) => `${esc(colour === "w" ? "1." + f.what : f.what.replace(/^(\S+) (\S+)$/, "1.$1 $2"))} <small>${pct(f.count / Math.max(1, list.reduce((a, x) => a + x.count, 0)))}</small>`).join(" · ")
    : "<small>no games</small>";
  const openings = (list) => list.length ? list.map((o) => esc(o.what)).join(", ") : "";
  const r = bot.record;
  return `<div class="bot-card">
    <div class="bot-head">
      <span class="avatar">${esc((bot.name || "?")[0].toUpperCase())}</span>
      <span><strong>${esc(bot.name)}</strong>
        <small>${bot.rating} · ${esc(bot.speed)} · ${bot.games} games from ${esc(SITE_NAME[bot.source.site] || bot.source.site)}</small></span>
    </div>
    <dl class="bot-facts">
      <dt>As White</dt><dd>${first(bot.firstMoves.w, "w")}${openings(bot.openings.w) ? `<br><small>${openings(bot.openings.w)}</small>` : ""}</dd>
      <dt>As Black</dt><dd>${first(bot.firstMoves.b, "b")}${openings(bot.openings.b) ? `<br><small>${openings(bot.openings.b)}</small>` : ""}</dd>
      <dt>Results</dt><dd>${r.wins} won · ${r.draws} drawn · ${r.losses} lost</dd>
    </dl>
    <ul class="bot-style">${styleNotes(bot).map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
    <p class="muted small">Knows ${Object.keys(bot.book).length} opening positions by heart. Looks ${st.nodes.toLocaleString("en-US")} positions deep per move.</p>
    <div class="bot-actions">
      <button class="btn quiet" data-pick="w|${esc(bot.id)}">Play as White</button>
      <button class="btn quiet" data-pick="b|${esc(bot.id)}">Play as Black</button>
      <button class="btn secondary" data-remove="${esc(bot.id)}">Remove</button>
    </div>
  </div>`;
}

// ------------------------------------------------------------ making a bot

async function fetchFor(site, username, report) {
  if (site === "lichess") {
    report(`Downloading ${username}'s last 300 games from Lichess…`);
    return app.download(`https://lichess.org/api/games/user/${encodeURIComponent(username)}` +
      "?max=300&opening=true&finished=true&perfType=bullet,blitz,rapid,classical");
  }
  report(`Looking up ${username} on Chess.com…`);
  const listing = JSON.parse(await app.download(
    `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/archives`));
  const archives = (Array.isArray(listing.archives) ? listing.archives : [])
    .filter((url) => typeof url === "string" && ARCHIVE_URL.test(url)).reverse();
  // Newest months first, until there are enough games or six months are read.
  const texts = [];
  let count = 0;
  for (const [i, url] of archives.slice(0, 6).entries()) {
    report(`Downloading month ${i + 1} from Chess.com (${count} games so far)…`);
    const text = await app.download(url + "/pgn");
    texts.push(text);
    count += (text.match(/\[Event /g) || []).length;
    if (count >= 300) break;
  }
  return texts.join("\n\n");
}

async function makeBot(site, username) {
  const status = document.getElementById("bot-status"), button = document.getElementById("bot-make");
  const report = (t) => { if (status) status.textContent = t; };
  if (!USERNAME.test(username)) return report("Type a username first (letters, numbers, - and _).");
  if (!app.canFetch()) return report("Downloading games works on e4c5.org and in the desktop app.");
  button.disabled = true;
  try {
    const text = await fetchFor(site, username, report);
    const games = await readMany(text, (n, all) => report(`Reading game ${n} of ${all}…`));
    const bot = buildBot(games, username, site);
    if (!bot) return report(`No standard games by ${username} were found.`);
    if (bot.games < 10) report(`Only ${bot.games} games found, so the bot knows little. Made it anyway.`);
    botStore.save(bot);
    app.toast(`${bot.name}'s bot is ready: ${bot.rating}, ${bot.games} games learned.`);
    showBots(app);
  } catch (err) {
    const message = err && err.message ? err.message : "";
    report(message === "not found" ? `No player called "${username}" on ${SITE_NAME[site]}.`
      : "The download did not work" + (message ? ": " + message.slice(0, 160) : "."));
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

async function makeMine() {
  const own = app.myGames();
  if (!own) return;
  const bot = buildBot(await readMany(own.pgn), own.name, "mine");
  if (!bot) return app.toast("Your games could not be read for a bot.", true);
  bot.id = "mine:" + own.name.toLowerCase();
  botStore.save(bot);
  app.toast(`Your bot is ready: ${bot.rating}, ${bot.games} games learned.`);
  showBots(app);
}

// ------------------------------------------------------------ the battle

function stopBattle() {
  if (live) { live.stopped = true; live = null; }
}

const placement = (fen) => {
  const out = {};
  fen.split(" ")[0].split("/").forEach((row, r) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { file += Number(ch); continue; }
      out["abcdefgh"[file] + (8 - r)] = ch;
      file += 1;
    }
  });
  return out;
};

function plate(bot, colour) {
  return `<div class="plate ${colour}" data-side="${colour}">
    <span class="avatar">${esc((bot.name || "?")[0].toUpperCase())}</span>
    <span class="who"><strong>${esc(bot.name)}</strong> <small>${bot.rating} bot · ${esc(SITE_NAME[bot.source.site] || "")}</small></span>
    <span class="tally" data-tally="${colour}"></span>
    <span class="thinking" data-thinking="${colour}" hidden>thinking…</span>
  </div>`;
}

function showBattle(white, black, seed = Date.now()) {
  app.setNav("bots", { deep: true });
  mountBattle(app.view, white, black, { full: true, seed });
}

/**
 * A battle inside `root`: the Bots page fills the whole view with it, the News
 * page puts one in a card. opts: { full, seed, flip (Black at the bottom),
 * eyebrow, deps (when this page was never opened) }.
 */
export function mountBattle(root, white, black, opts = {}) {
  if (opts.deps) app = opts.deps;
  stopBattle();
  const seed = opts.seed || Date.now(), flip = Boolean(opts.flip);
  const state = { root, opts, flip, white, black, seed, frames: [{ fen: new Chess().fen(), last: null }], at: 0, done: null,
    stopped: false, paused: false, speed: remembered("bots.speed", "normal"), stats: { w: { book: 0, slip: 0, mistakes: 0 }, b: { book: 0, slip: 0, mistakes: 0 } } };
  live = state;
  root.innerHTML = `
    <div class="battle${opts.full ? "" : " embedded"}${flip ? " flipped" : ""}">
      <p class="eyebrow">${esc(opts.eyebrow || "Bot battle")}</p>
      ${flip ? plate(white, "w") : plate(black, "b")}
      <div class="battle-board-row">
        <div class="eval" aria-hidden="true"><i></i></div>
        <div class="battle-board"><div class="mini-board" id="bb"></div><svg class="mini-arrows" id="ba" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div>
      </div>
      ${flip ? plate(black, "b") : plate(white, "w")}
      <p class="battle-caption" id="bcap">The bots shake hands…</p>
      <div class="battle-moves" id="bmoves"></div>
      <div class="battle-controls">
        <button class="step" id="bprev" data-key="-1" aria-label="Previous move">‹</button>
        <button class="step" id="bplay" aria-label="Pause">❚❚</button>
        <button class="step" id="bnext" data-key="1" aria-label="Next move">›</button>
        <select id="bspeed" aria-label="Speed">
          <option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option>
        </select>
      </div>
      <div id="bend"></div>
      ${opts.full ? `<button class="btn secondary" id="bback">Back to the bots</button>` : ""}
    </div>`;
  document.getElementById("bspeed").value = state.speed;
  document.getElementById("bspeed").onchange = (e) => { state.speed = e.target.value; remember("bots.speed", state.speed); };
  if (opts.full) document.getElementById("bback").onclick = () => showBots(app);
  document.getElementById("bplay").onclick = () => { state.paused = !state.paused; if (!state.paused && state.at >= state.frames.length - 1 && state.done) state.at = 0; controls(state); pump(state); };
  document.getElementById("bprev").onclick = () => { state.paused = true; show(state, state.at - 1); };
  document.getElementById("bnext").onclick = () => { state.paused = true; show(state, state.at + 1); };
  draw(state, null);
  controls(state);

  if (!engine) engine = new BotEngine();
  const thinking = (side) => {
    for (const el of root.querySelectorAll("[data-thinking]")) el.hidden = !(side && el.dataset.thinking === side && state.at >= state.frames.length - 1);
  };
  thinking("w");
  battle(white, black, engine, {
    seed,
    shouldStop: () => state.stopped,
    onMove: async (move) => {
      state.frames.push({ fen: move.fen, last: move.last, move });
      // Keep at most a few moves ahead of what is shown.
      while (!state.stopped && state.frames.length - 1 - state.at > 6) await new Promise((r) => setTimeout(r, 120));
      thinking(move.color === "w" ? "b" : "w");
      pump(state);
    },
  }).then((game) => {
    if (state.stopped) return;
    state.done = game;
    thinking(null);
    pump(state);
  }, (err) => {
    if (state.stopped) return;
    document.getElementById("bcap").textContent = "The engine could not start, so the bots cannot think. Check your connection and try again.";
    console.error(err);
  });
}

// Shows the next move when it is time.
function pump(state) {
  if (state.stopped || state.paused || state.timer) return;
  if (state.at < state.frames.length - 1) {
    state.timer = setTimeout(() => {
      state.timer = null;
      if (state.stopped || state.paused) return;
      show(state, state.at + 1);
      pump(state);
    }, state.at === 0 ? 600 : SPEEDS[state.speed] || 850);
  } else if (state.done && !state.ended) {
    state.ended = true;
    finish(state);
  }
}

function show(state, i) {
  if (state.stopped || !document.getElementById("bb")) { state.stopped = true; return; }
  const previous = state.at;
  state.at = Math.max(0, Math.min(state.frames.length - 1, i));
  draw(state, previous);
  controls(state);
  if (state.done && state.at === state.frames.length - 1 && !state.ended) { state.ended = true; finish(state); }
}

function controls(state) {
  const play = document.getElementById("bplay");
  if (!play) return;
  play.textContent = state.paused ? "▶" : "❚❚";
  play.setAttribute("aria-label", state.paused ? "Play" : "Pause");
  document.getElementById("bprev").disabled = state.at === 0;
  document.getElementById("bnext").disabled = state.at >= state.frames.length - 1;
}

function caption(state, move) {
  if (!move) return "The bots shake hands…";
  const bot = move.color === "w" ? state.white : state.black;
  const label = `<strong>${move.no}${move.color === "w" ? "." : "…"} ${esc(move.san)}</strong>`;
  let text;
  if (move.kind === "book") {
    text = `${label} from ${esc(bot.name)}'s own games: they played it here ${move.times} of ${move.total} time${move.total === 1 ? "" : "s"}.`;
  } else if (move.kind === "slip") {
    text = `${label} <span class="tag quick">Quick move</span> played without checking, as a ${bot.rating} player does now and then.`;
  } else if (move.rank === 1) {
    text = `${label} ${esc(bot.name)} thinks and finds the engine's top move.`;
  } else {
    text = `${label} ${esc(bot.name)} thinks and picks the ${["", "", "second", "third", "fourth", "fifth"][move.rank] || move.rank + "th"} best move, as a ${bot.rating} player might.`;
  }
  if (move.grade) text += ` <span class="tag ${move.grade}">${move.grade === "blunder" ? "Blunder" : "Mistake"}</span> winning chances drop from ${move.chances[0]}% to ${move.chances[1]}%.`;
  if (/#$/.test(move.san)) text += " Checkmate!";
  else if (/\+$/.test(move.san)) text += " Check!";
  return text;
}

function draw(state, previous) {
  const boardEl = document.getElementById("bb"), svg = document.getElementById("ba");
  if (!boardEl) return;
  const f = state.frames[state.at];
  const pieces = placement(f.fen), last = new Set(f.last || []);
  let html = "";
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const sq = state.flip ? "abcdefgh"[7 - col] + (row + 1) : "abcdefgh"[col] + (8 - row);
    const coords = (row === 7 ? `<span class="coord file">${sq[0]}</span>` : "") + (col === 0 ? `<span class="coord rank">${sq[1]}</span>` : "");
    html += `<div class="sq ${(row + col) % 2 ? "dark" : "light"}${last.has(sq) ? " last" : ""}" data-sq="${sq}">${coords}${pieces[sq] ? `<div class="piece">${app.PIECES[pieces[sq]]}</div>` : ""}</div>`;
  }
  boardEl.innerHTML = html;
  const centre = (sq) => state.flip ? [7.5 - "abcdefgh".indexOf(sq[0]), Number(sq[1]) - 0.5]
    : ["abcdefgh".indexOf(sq[0]) + 0.5, 8.5 - Number(sq[1])];
  // One step forward: slide the piece in from where it was.
  const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (previous === state.at - 1 && f.last && !calm) {
    const piece = boardEl.querySelector(`[data-sq="${f.last[1]}"] .piece`);
    if (piece) {
      const [x1, y1] = centre(f.last[0]), [x2, y2] = centre(f.last[1]);
      piece.style.transform = `translate(${(x1 - x2) * 100}%, ${(y1 - y2) * 100}%)`;
      piece.style.zIndex = 4;
      piece.getBoundingClientRect();
      piece.style.transition = "transform 320ms cubic-bezier(.3,.7,.2,1)";
      piece.style.transform = "";
    }
  }
  const m = f.move;
  if (m) {
    const [x1, y1] = centre(m.last[0]), [x2, y2] = centre(m.last[1]);
    const len = Math.hypot(x2 - x1, y2 - y1), cut = 0.22 / len;
    const color = m.grade ? "#d9695c" : m.color === "w" ? ME : THEM;
    svg.innerHTML = `<defs><marker id="bhead" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${color}"/></marker></defs>
      <line x1="${x1}" y1="${y1}" x2="${x2 - (x2 - x1) * cut}" y2="${y2 - (y2 - y1) * cut}" stroke="${color}" stroke-width="0.17" stroke-linecap="round" opacity="0.85" marker-end="url(#bhead)"/>`;
  } else svg.innerHTML = "";
  document.getElementById("bcap").innerHTML = caption(state, m);

  // Winning chances for White, from the last engine look at or before this move.
  let cp = 0;
  for (let i = state.at; i >= 1; i--) {
    const mv = state.frames[i].move;
    if (mv.after !== undefined) { cp = mv.color === "w" ? mv.after : -mv.after; break; }
    if (mv.eval !== undefined) { cp = mv.color === "w" ? mv.eval : -mv.eval; break; }
  }
  const bar = state.root.querySelector(".eval > i");
  // The bar fills from the bottom player's side.
  if (bar) bar.style.height = `${state.flip ? winPct(cp) : 100 - winPct(cp)}%`;

  // Tallies: book moves and slips so far.
  for (const side of ["w", "b"]) {
    let book = 0, slips = 0, errors = 0;
    for (let i = 1; i <= state.at; i++) {
      const mv = state.frames[i].move;
      if (mv.color !== side) continue;
      if (mv.kind === "book") book++;
      if (mv.kind === "slip") slips++;
      if (mv.grade) errors++;
    }
    const el = state.root.querySelector(`[data-tally="${side}"]`);
    if (el) el.innerHTML = `<span title="Moves from their own games">📖 ${book}</span><span title="Mistakes and blunders">⚠ ${errors}</span>`;
  }

  const list = document.getElementById("bmoves");
  list.innerHTML = state.frames.slice(1).map((fr, i) => {
    const mv = fr.move;
    const cls = [i + 1 === state.at ? "current" : "", mv.kind === "book" ? "book" : "",
      mv.grade || ""].join(" ");
    return `${mv.color === "w" ? `<span class="no">${mv.no}.</span>` : ""}<button class="chip ${cls}" data-at="${i + 1}">${esc(mv.san)}</button>`;
  }).join("");
  for (const b of list.querySelectorAll("[data-at]")) b.onclick = () => { state.paused = true; show(state, Number(b.dataset.at)); };
  const current = list.querySelector(".current");
  if (current) list.scrollLeft = current.offsetLeft - list.clientWidth / 2;
}

function finish(state) {
  const game = state.done, end = document.getElementById("bend");
  if (!end || !game || game.result === "*") return;
  const { white, black } = state;
  const winner = game.result === "1-0" ? white : game.result === "0-1" ? black : null;
  const loser = winner === white ? black : white;
  const how = game.reason === "checkmate" ? `${esc(winner.name)} wins by checkmate`
    : game.reason === "resigns" ? `${esc(loser.name)} resigns. ${esc(winner.name)} wins`
    : `Draw: ${esc(game.reason)}`;
  const count = (side, test) => game.moves.filter((m) => m.color === side && test(m)).length;
  const row = (bot, side) => `<tr><td><i class="dot ${side}"></i>${esc(bot.name)}</td>
    <td>${count(side, (m) => m.kind === "book")}</td><td>${count(side, (m) => m.kind === "think" && m.rank === 1)}</td>
    <td>${count(side, (m) => m.grade === "mistake")}</td><td>${count(side, (m) => m.grade === "blunder")}</td></tr>`;
  end.innerHTML = `<div class="card battle-end">
    <p class="eyebrow">${esc(game.result.replace("1/2-1/2", "½-½"))} after ${Math.ceil(game.moves.length / 2)} moves</p>
    <h2>${how}</h2>
    <table class="battle-stats"><thead><tr><th></th><th>Book</th><th>Top move</th><th>Mistakes</th><th>Blunders</th></tr></thead>
      <tbody>${row(white, "w")}${row(black, "b")}</tbody></table>
    <button class="btn" id="brematch">Rematch, colours swapped ▶</button>
    <button class="btn quiet" id="bagain">Same bots, new game ▶</button>
    <button class="btn quiet" id="bpgn">Copy the game (PGN)</button>
  </div>`;
  const again = (w, b, flip) => (state.opts.full ? showBattle(w, b) : mountBattle(state.root, w, b, { ...state.opts, seed: 0, flip }));
  document.getElementById("brematch").onclick = () => again(black, white, !state.flip);
  document.getElementById("bagain").onclick = () => again(white, black, state.flip);
  document.getElementById("bpgn").onclick = async () => {
    try { await navigator.clipboard.writeText(battlePgn(white, black, game)); app.toast("Copied. Paste it into Lichess or Chess.com to study it."); }
    catch (err) { app.toast("Copying is not allowed here.", true); }
  };
  end.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
