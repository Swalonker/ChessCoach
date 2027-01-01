// Quick warm up: two minutes before a game. It goes over your own biggest mistakes, one board each
// (the moment from a game of yours: what you played, how it was punished, the move that was better),
// with the one idea to take along, then your habit, and at the end the ideas side by side and a few of
// those moments as puzzles. It stands under Scout, where you prepare for a game (Sebastian, 2026-12-30).
//
//   showWarmup(deps)  deps: { view, setNav, track, miniBoard, INK, games(), spots(games), habit(), drill(ids), noGames(line), wireNoGames() }

import { Position } from "./position.js?v=20261234g";
import { stillBoard, miniArrow } from "./pieces.js?v=20261234g";
import { newTag } from "./whatsnew.js?v=20261234g";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const squares = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null);
const TOP = 3, PUZZLES = 5;

function step(fen, move) {
  try {
    const board = new Position(fen);
    const m = typeof move === "string" && /^[a-h][1-8][a-h][1-8]/.test(move)
      ? board.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
      : board.move(move);
    return { fen: board.fen(), san: m.san, last: [m.from, m.to], mate: board.isCheckmate() };
  } catch (err) { return null; }
}

/** One mistake of yours as frames for a small board: the position, your move, what punished it, the better move. */
export function frames(m, ink) {
  const list = [{ fen: m.fen, last: squares(m.last_move), label: `Move ${m.move_no}`, arrows: [], caption: `Move ${m.move_no}` }];
  const played = step(m.fen, m.played);
  if (played) {
    const mark = m.severity === "Blunder" ? "??" : "?";
    list.push({ fen: played.fen, last: played.last, label: m.played + mark,
      arrows: [{ from: played.last[0], to: played.last[1], color: ink.played }], caption: `You played **${m.played}${mark}**` });
    let at = played.fen;
    for (const [i, uci] of (m.refutation || []).slice(0, 3).entries()) {
      const next = step(at, uci);
      if (!next) break;
      list.push({ fen: next.fen, last: next.last, label: next.san,
        arrows: [{ from: next.last[0], to: next.last[1], color: i % 2 === 0 ? ink.reply : ink.best }],
        caption: next.mate ? `**${next.san}** is checkmate.` : `**${next.san}**` });
      at = next.fen;
      if (next.mate) break;
    }
  }
  const best = step(m.fen, m.best);
  if (best) {
    list.push({ fen: m.fen, last: squares(m.last_move), label: "Better",
      arrows: [{ from: best.last[0], to: best.last[1], color: ink.best }], caption: `**${m.best}** was the move.` });
  }
  return list;
}

/** The moment to show for a weak spot: one of its five costliest, another one each day. */
export function momentOf(cat, day = Math.floor(Date.now() / 86400000)) {
  const worst = cat.own.filter((m) => m.fen && m.played && m.best).sort((a, b) => b.drop - a.drop).slice(0, 5);
  return worst.length ? worst[day % worst.length] : null;
}

/** A few of those moments as puzzles: the weak spots in turn, the worst first. */
export function puzzleIds(cats, n = PUZZLES) {
  const ids = [];
  for (let i = 0; ids.length < n && cats.some((c) => c.ids[i]); i++) {
    for (const c of cats) if (c.ids[i] && ids.length < n && !ids.includes(c.ids[i])) ids.push(c.ids[i]);
  }
  return ids;
}

let app = null;

export function showWarmup(deps, at = 0) {
  app = deps;
  app.setNav("warmup");
  app.track("view-warmup");
  const games = app.games(), spots = games.length ? app.spots(games) : null;
  const cats = spots ? spots.cats.slice(0, TOP).map((c) => ({ c, m: momentOf(c) })).filter((x) => x.m) : [];
  if (!cats.length) {
    app.view.innerHTML = app.noGames("Import your games to warm up on your own mistakes.");
    app.wireNoGames();
    return;
  }
  const habit = app.habit();
  const steps = [...cats.map((x) => ({ kind: "spot", ...x })), ...(habit ? [{ kind: "habit", habit }] : []), { kind: "ready" }];
  const ids = puzzleIds(cats.map((x) => x.c));

  const dots = (i) => `<div class="wu-dots" role="img" aria-label="Step ${i + 1} of ${steps.length}">${steps.map((s, j) => `<i class="${j < i ? "done" : j === i ? "now" : ""}"></i>`).join("")}</div>`;
  const foot = (i) => `<div class="wu-foot">${i ? '<button class="btn secondary" data-wu="-1">Back</button>' : ""}
      ${i < steps.length - 1 ? '<button class="btn" data-wu="1">Next</button>' : ""}</div>`;

  function draw(i) {
    const s = steps[i];
    let html = "";
    if (s.kind === "spot") {
      html = `<p class="eyebrow">Quick warm up · your mistakes${i ? "" : newTag("warmup")}</p>
        <h2>${s.c.icon} ${esc(s.c.name)}</h2>
        <div class="wu-board" id="wu-board"></div>
        <p class="weak-habit">${esc(s.c.habit)}</p>`;
    } else if (s.kind === "habit") {
      const pic = s.habit.pic;
      html = `<p class="eyebrow">Quick warm up · your habit</p>
        <h2>${esc(s.habit.title || s.habit.name)}</h2>
        ${pic ? `<div class="wu-board wu-still">${stillBoard(pic.fen, pic.side, pic.last)}<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${(pic.marks || []).filter((a) => a.uci).map((a) => miniArrow(a.uci, a.color, pic.side === "b", a.dashed)).join("")}</svg></div>` : ""}
        ${s.habit.ask ? `<p class="weak-habit">${esc(s.habit.ask)}</p>` : ""}`;
    } else {
      html = `<p class="eyebrow">Quick warm up</p>
        <h2>Take these into your game</h2>
        <ul class="scout-plan wu-ideas">${cats.map((x) => `<li><i>${x.c.icon}</i><span>${esc(x.c.habit)}</span></li>`).join("")}
          ${habit && habit.ask ? `<li><i>?</i><span>${esc(habit.ask)}</span></li>` : ""}</ul>
        ${ids.length ? `<button class="btn" id="wu-drill">${ids.length === 1 ? "Solve one of them" : `Solve ${ids.length} of them`}</button>` : ""}`;
    }
    app.view.innerHTML = `<div class="card wide wu-card">${dots(i)}${html}${foot(i)}</div>`;
    if (s.kind === "spot") {
      app.miniBoard(document.getElementById("wu-board"), { orientation: s.m.fen.split(" ")[1] === "b" ? "b" : "w", frames: frames(s.m, app.INK) });
    }
    for (const b of app.view.querySelectorAll("[data-wu]")) b.onclick = () => { window.scrollTo(0, 0); draw(i + Number(b.dataset.wu)); };
    const drill = document.getElementById("wu-drill");
    if (drill) drill.onclick = () => { app.track("warmup-drill"); app.drill(ids); };
    if (i === steps.length - 1) app.track("warmup-done");
  }
  draw(Math.max(0, Math.min(steps.length - 1, at)));
}
