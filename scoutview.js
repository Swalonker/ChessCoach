// The Scout page: type the username of the player you are about to face and see
// what they open with, how those openings go for them, and the mistakes they
// keep making, each one shown on a board.
//
// app.js hands in what this page needs (see showScout), as it does for Bots.

import { readMany, isFinished, nameFrom, analyseGame } from "./core.js?v=20261224w";
import { british } from "./pieces.js?v=20261224w";
import { openingsReport, mistakesReport, exampleFrames, lineFrames, trimRecord, toAnalyse,
  newestChunks, scoutStore, SCOUT_GAMES, OTHER } from "./scout.js?v=20261224w";

const USERNAME = /^[A-Za-z0-9_-]{2,30}$/;
const ARCHIVE_URL = /^https:\/\/api\.chess\.com\/pub\/player\/[a-z0-9_-]{2,30}\/games\/\d{4}\/\d{2}$/;
const SITE_NAME = { lichess: "Lichess", chesscom: "Chess.com" };
const BATCH = 10;                 // games the engine goes through at a time
const NODES = 30000;              // the same budget as a quick import of your own games

let app = null;                   // what app.js hands in
let open = null;                  // the report on screen: { report, own, run }
let lastGames = null;             // the games of the last download, kept while the site is open: { id, own }

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const rich = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const remembered = (key, fallback) => { try { return localStorage.getItem("chess-coach." + key) || fallback; } catch (err) { return fallback; } };
const remember = (key, value) => { try { localStorage.setItem("chess-coach." + key, value); } catch (err) { /* convenience */ } };
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const other = (c) => (c === "w" ? "b" : "w");

/** deps: { view, setNav, download, canFetch, toast, miniBoard, withEngines, INK, track } */
export function showScout(deps, id = null) {
  app = deps;
  stop();
  app.setNav("scout");
  const saved = id ? scoutStore.get(id) : null;
  if (saved) return showReport(saved);
  open = null;
  const site = remembered("scout.site", "lichess");
  const recent = scoutStore.list();
  app.view.innerHTML = `
    <div class="card scout-find wide">
      <p class="eyebrow">Scout</p>
      <h2>Who are you playing?</h2>
      <div class="bot-form">
        <select id="scout-site" aria-label="Site">
          <option value="lichess" ${site === "lichess" ? "selected" : ""}>Lichess</option>
          <option value="chesscom" ${site === "chesscom" ? "selected" : ""}>Chess.com</option>
        </select>
        <input id="scout-user" placeholder="Their username" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120" enterkeyhint="search">
        <button class="btn" id="scout-go">Scout</button>
      </div>
      <p class="muted" id="scout-status" role="status"></p>
      ${recent.length ? `<div class="scout-recent">${recent.map((r) => `<span class="scout-chip">
          <button data-open="${esc(r.id)}"><strong>${esc(r.name)}</strong>${r.rating ? ` ${r.rating}` : ""} <small>${esc(SITE_NAME[r.site] || "")}</small></button>
          <button class="x" data-forget="${esc(r.id)}" aria-label="Remove ${esc(r.name)}">×</button></span>`).join("")}</div>` : ""}
    </div>`;
  const go = document.getElementById("scout-go"), user = document.getElementById("scout-user"), at = document.getElementById("scout-site");
  go.onclick = () => {
    const who = nameFrom(user.value);
    if (who.site) remember("scout.site", at.value = who.site);
    user.value = who.name;
    scout(at.value, who.name);
  };
  user.onkeydown = (e) => { if (e.key === "Enter") go.click(); };
  at.onchange = () => remember("scout.site", at.value);
  for (const b of app.view.querySelectorAll("[data-open]")) b.onclick = () => showScout(app, b.dataset.open);
  for (const b of app.view.querySelectorAll("[data-forget]")) b.onclick = () => { scoutStore.remove(b.dataset.forget); showScout(app); };
}

function stop() {
  if (open && open.run) open.run.abort();
  if (open) open.run = null;
}

// ------------------------------------------------------------ the download

async function fetchFor(site, username, report) {
  if (site === "lichess") {
    report(`Downloading ${username}'s games from Lichess…`);
    return app.download(`https://lichess.org/api/games/user/${encodeURIComponent(username)}` +
      `?max=${SCOUT_GAMES}&clocks=true&opening=true&finished=true&perfType=bullet,blitz,rapid,classical`);
  }
  report(`Looking up ${username} on Chess.com…`);
  const listing = JSON.parse(await app.download(
    `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/archives`));
  const archives = (Array.isArray(listing.archives) ? listing.archives : [])
    .filter((url) => typeof url === "string" && ARCHIVE_URL.test(url)).reverse();
  // Newest months first, until there are enough games or four months are read.
  const texts = [];
  let count = 0;
  for (const [i, url] of archives.slice(0, 4).entries()) {
    report(`Downloading month ${i + 1} from Chess.com…`);
    const text = await app.download(url + "/pgn");
    texts.push(text);
    count += (text.match(/\[Event /g) || []).length;
    if (count >= SCOUT_GAMES) break;
  }
  return texts.join("\n\n");
}

async function scout(site, username, thenAnalyse = false) {
  const status = document.getElementById("scout-status"), button = document.getElementById("scout-go");
  const say = (t) => { if (status && status.isConnected) status.textContent = t; };
  if (!USERNAME.test(username)) return say("Type their username first.");
  if (!app.canFetch()) return say("Scouting works on e4c5.org and in the desktop app.");
  if (button) button.disabled = true;
  try {
    const text = await fetchFor(site, username, say);
    const games = (await readMany(newestChunks(text), (n, all) => say(`Reading game ${n} of ${all}…`))).filter(isFinished);
    const [report, own] = openingsReport(games, username, site);
    if (!report) return say(`No finished games by ${username} on ${SITE_NAME[site]}.`);
    // A fresh look keeps the engine's work on games that are still in the new download.
    const before = scoutStore.get(report.id);
    if (before) report.analysed = before.analysed || [];
    scoutStore.save(report);
    app.track("scout-made");
    if (!document.getElementById("scout-status") && !document.getElementById("scout-root")) return;   // they left the page
    lastGames = { id: report.id, own };
    showReport(report, thenAnalyse);
  } catch (err) {
    const message = err && err.message ? err.message : "";
    say(message === "not found" ? `No player called "${username}" on ${SITE_NAME[site]}.`
      : "The download did not work" + (message ? ": " + message.slice(0, 160) : "."));
  } finally {
    if (button && button.isConnected) button.disabled = false;
  }
}

// ------------------------------------------------------------ the report

const firstMove = (san) => `1.${san}`;

function planLines(r, spots) {
  const lines = [];
  const w = r.sides.w, b = r.sides.b;
  if (w.first.length) {
    const f = w.first[0], top = w.openings.find((o) => o.name !== OTHER);
    lines.push(["♔", `Opens **${firstMove(f.san)}** in ${f.share}% of White games${top && top.games >= 2 ? `, most often the **${top.name}**` : ""}.`]);
  }
  if (b.answers.length) {
    lines.push(["♚", b.answers.slice(0, 2).map((a) => `Against ${firstMove(a.to)}: **${a.replies[0].san}** (${a.replies[0].share}%)`).join(". ") + "."]);
  }
  for (const [side, word] of [[w, "White"], [b, "Black"]]) {
    const o = side.worst && side.openings.find((x) => x.name === side.worst);
    if (o) lines.push(["↓", o.wins + o.draws === 0 ? `Lost all ${o.games} games in the **${o.name}** with ${word}.`
      : `Scores only ${o.score}% in the **${o.name}** with ${word} (${plural(o.games, "game")}).`]);
  }
  if (spots && spots.cats.length) {
    const c = spots.cats[0];
    lines.push(["✦", `Biggest weakness: **${c.name.toLowerCase()}**, ${c.count === 1 ? "once" : c.count + " times"} in ${plural(spots.games, "game")}.`]);
    if (spots.rushed !== null && spots.rushed >= 40) lines.push(["⏱", `${spots.rushed}% of their mistakes come with under 30 seconds left.`]);
  }
  if (r.losses >= 6 && r.timeLosses / r.losses >= 0.3) lines.push(["⏱", `Lost on time in ${r.timeLosses} of ${r.losses} losses.`]);
  return lines;
}

const wdl = (o) => `<span class="wdl" role="img" aria-label="${o.wins} won, ${o.draws} drawn, ${o.losses} lost">
    <i class="w" style="flex:${o.wins}"></i><i class="d" style="flex:${o.draws}"></i><i class="l" style="flex:${o.losses}"></i></span>`;

function sideCard(r, colour) {
  const s = r.sides[colour];
  const title = colour === "w" ? "With White" : "With Black";
  if (!s.games) return `<div class="card scout-side"><h2>${title}</h2><p class="muted">No games.</p></div>`;
  const firsts = colour === "w"
    ? s.first.map((f) => `<span><strong>${esc(firstMove(f.san))}</strong> ${f.share}%</span>`).join("")
    : s.answers.map((a) => `<span>${esc(firstMove(a.to))} <strong>${a.replies.map((x) => `${esc(x.san)}</strong> ${x.share}%`).join(" · <strong>")}</span>`).join("");
  return `<div class="card scout-side" data-side="${colour}">
      <h2>${title}</h2>
      <p class="scout-sub">${plural(s.games, "game")} · ${s.wins} won · ${s.draws} drawn · ${s.losses} lost</p>
      <div class="scout-firsts">${firsts}</div>
      ${s.openings.map((o, i) => `<div class="scout-op${o.name === s.worst ? " worst" : ""}">
        <button class="scout-op-head" data-op="${colour}|${i}" aria-expanded="false">
          <span class="line"><span>${esc(british(o.name))}</span><span class="count">${o.games} · ${o.score}%</span></span>
          ${wdl(o)}
        </button>
        <div class="scout-op-board" hidden></div>
      </div>`).join("")}
    </div>`;
}

function showReport(report, thenAnalyse = false) {
  stop();
  const own = lastGames && lastGames.id === report.id ? lastGames.own : null;
  open = { report, own, run: null, cat: null, example: 0 };
  app.setNav("scout", { deep: true });
  const r = report;
  const sub = [r.rating ? `${r.rating} ${r.speed}` : r.speed, `${plural(r.games, "game")} on ${SITE_NAME[r.site] || r.site}`].join(" · ");
  app.view.innerHTML = `
    <div class="card scout-head wide" id="scout-root" data-id="${esc(r.id)}">
      <div class="scout-top">
        <button class="scout-back" id="scout-back">‹ Scout</button>
        <button class="scout-back" id="scout-refresh">↻ Refresh</button>
      </div>
      <div class="bot-head">
        <span class="avatar">${esc((r.name || "?")[0].toUpperCase())}</span>
        <span><strong class="scout-name">${esc(r.name)}</strong><small>${esc(sub)}</small></span>
      </div>
      <div class="scout-record">${wdl(r)}<span>${r.wins} won · ${r.draws} drawn · ${r.losses} lost</span></div>
      <ul class="scout-plan" id="scout-plan"></ul>
      <p class="muted" id="scout-status" role="status"></p>
    </div>
    ${sideCard(r, "w")}${sideCard(r, "b")}
    <div class="card scout-wrong wide" id="scout-wrong"></div>`;
  document.getElementById("scout-back").onclick = () => showScout(app);
  document.getElementById("scout-refresh").onclick = () => scout(r.site, r.username);
  for (const b of app.view.querySelectorAll("[data-op]")) b.onclick = () => toggleOpening(b);
  // The opening they play most with each colour starts open.
  for (const c of ["w", "b"]) {
    const first = app.view.querySelector(`[data-op="${c}|0"]`);
    if (first) toggleOpening(first);
  }
  paintMistakes();
  if (open.own && (thenAnalyse || !r.analysed.length)) analyseMore();
}

function toggleOpening(button) {
  const [colour, index] = button.dataset.op.split("|");
  const box = button.nextElementSibling;
  const opening = open.report.sides[colour].openings[Number(index)];
  const show = box.hidden;
  box.hidden = !show;
  button.setAttribute("aria-expanded", String(show));
  if (!show || box.firstChild) return;
  const frames = lineFrames(opening.line);
  if (frames.length < 2) { box.innerHTML = `<p class="muted">No line they repeat.</p>`; return; }
  // The board is seen from your side of it: across from them.
  app.miniBoard(box, { orientation: other(colour), frames, start: Math.min(frames.length - 1, 2) });
}

// ------------------------------------------------------------ their mistakes

function paintPlan(spots) {
  const el = document.getElementById("scout-plan");
  if (!el) return;
  el.innerHTML = planLines(open.report, spots).map(([icon, text]) => `<li><i>${icon}</i><span>${rich(text)}</span></li>`).join("");
}

function paintMistakes(progress = null) {
  const el = document.getElementById("scout-wrong");
  if (!el || !open) return;
  const r = open.report;
  const spots = mistakesReport(r.analysed);
  paintPlan(spots);
  const running = Boolean(open.run);
  const bar = running && progress ? `<div class="scout-progress"><div class="bar tall"><i style="width:${Math.round(progress.done * 100)}%"></i></div>
      <p class="muted">Game ${Math.min(progress.total, progress.finished + 1)} of ${progress.total}</p></div>` : "";
  // Without the games at hand (a saved report), the button downloads them again first.
  const left = open.own ? toAnalyse(open.own, r.analysed, BATCH).length : BATCH;
  const more = running || !left ? ""
    : `<button class="btn quiet" id="${open.own ? "scout-more" : "scout-load"}">${r.analysed.length ? `Check ${open.own ? left : ""} more games`.replace("  ", " ") : "Find their mistakes"}</button>`;
  // A board that is already showing this example stays as it is, mid-move and all.
  const kept = el.querySelector("#scout-example");
  if (!spots) {
    el.innerHTML = `<h2>Where they go wrong</h2>
      ${running ? bar || `<p class="muted">Starting the engine…</p>` : r.analysed.length ? `<p class="muted">No mistakes in ${plural(r.analysed.length, "game")}.</p>` : ""}${more}`;
  } else {
    // Until you pick a category yourself, the one they get wrong most is open.
    if (!open.picked || !spots.cats.some((c) => c.key === open.cat)) {
      if (open.cat !== spots.cats[0].key) open.example = 0;
      open.cat = spots.cats[0].key;
    }
    const top = spots.cats[0].count;
    el.innerHTML = `<h2>Where they go wrong</h2>
      <p class="scout-sub">${plural(spots.mistakes, "mistake")} in ${plural(spots.games, "game")}</p>
      ${bar}
      ${spots.cats.slice(0, 6).map((c) => `<div class="scout-cat${c.key === open.cat ? " on" : ""}">
        <button class="scout-cat-head" data-cat="${c.key}" aria-expanded="${c.key === open.cat}">
          <span class="line"><span>${esc(c.name)}</span><span class="count">${c.count}×</span></span>
          <span class="bar"><i style="width:${Math.max(6, Math.round((100 * c.count) / top))}%"></i></span>
        </button>
        ${c.key === open.cat ? `<div class="scout-cat-body">
          <p class="scout-tip">${esc(c.tip)}</p>
          ${c.examples.length > 1 ? `<div class="scout-examples">${c.examples.map((x, i) => `<button class="chip${i === open.example ? " current" : ""}" data-example="${i}">Example ${i + 1}</button>`).join("")}</div>` : ""}
          <p class="scout-game" id="scout-game"></p>
          <div id="scout-example"></div>
        </div>` : ""}
      </div>`).join("")}
      <div class="weak-phases">${spots.phases.map((p) => `<span>${p.name} <strong>${p.count}</strong></span>`).join("")}</div>
      ${more}`;
    for (const b of el.querySelectorAll("[data-cat]")) b.onclick = () => {
      if (open.cat !== b.dataset.cat) open.example = 0;
      open.cat = b.dataset.cat;
      open.picked = true;
      paintMistakes(open.progress);
    };
    for (const b of el.querySelectorAll("[data-example]")) b.onclick = () => { open.example = Number(b.dataset.example); paintMistakes(open.progress); };
    const cat = spots.cats.find((c) => c.key === open.cat);
    const x = cat.examples[Math.min(open.example, cat.examples.length - 1)];
    if (x) {
      const them = x.g.colour === "White" ? "w" : "b";
      document.getElementById("scout-game").textContent =
        `${x.g.colour} against ${x.g.opponent}${x.g.opening ? ` · ${british(x.g.opening)}` : ""} · ${x.g.result === "Win" ? "won" : x.g.result === "Loss" ? "lost" : "drew"}`;
      const slot = document.getElementById("scout-example");
      if (kept && kept.dataset.m === x.m.id) slot.replaceWith(kept);
      else {
        slot.dataset.m = x.m.id;
        app.miniBoard(slot, { orientation: other(them), frames: exampleFrames(x.m, app.INK) });
      }
    }
  }
  const moreButton = document.getElementById("scout-more");
  if (moreButton) moreButton.onclick = () => analyseMore();
  const load = document.getElementById("scout-load");
  if (load) load.onclick = () => { load.disabled = true; scout(r.site, r.username, true); };
}

/** The engine goes through their newest games that it has not seen, a few side by side. */
async function analyseMore() {
  const session = open;
  if (!session || session.run || !session.own) return;
  const games = toAnalyse(session.own, session.report.analysed, BATCH);
  if (!games.length) return;
  const controller = new AbortController();
  session.run = controller;
  const here = () => open === session && Boolean(document.getElementById("scout-root"));
  const parts = games.map(() => 0);
  let finished = 0, lastPaint = 0;
  const progress = () => ({ done: parts.reduce((a, b) => a + b, 0) / games.length, finished, total: games.length });
  session.progress = progress();
  paintMistakes(session.progress);
  try {
    let next = 0;
    const work = async (engine) => {
      while (next < games.length) {
        const i = next++;
        const record = await analyseGame(games[i], session.report.name, engine, NODES, {
          signal: controller.signal,
          onPosition(done, total) {
            if (!here()) return controller.abort();
            parts[i] = done / total;
            // The bar moves without redrawing the boards under it.
            const now = Date.now();
            if (now - lastPaint < 400) return;
            lastPaint = now;
            const fill = document.querySelector("#scout-wrong .scout-progress .bar > i");
            if (fill) fill.style.width = Math.round(progress().done * 100) + "%";
          },
        });
        parts[i] = 1;
        finished += 1;
        if (record) {
          session.report.analysed.push(trimRecord(record, games[i].headers));
          scoutStore.save(session.report);
        }
        session.progress = progress();
        if (here()) paintMistakes(session.progress);
      }
    };
    const outcomes = await app.withEngines(games.length, work);
    const failure = outcomes.find((o) => o.status === "rejected");
    if (failure && !(failure.reason && failure.reason.name === "AbortError")) throw failure.reason;
  } catch (err) {
    if (here()) app.toast("The engine stopped before it was done.", true);
  } finally {
    if (session.run === controller) session.run = null;
    session.progress = null;
    if (here()) paintMistakes();
  }
}
