// The page of your week, looked back on (e4c5.org/recap): the days you trained, what you trained as boards, the games
// you played, and beside them what your games show since you began to train those things. recap.js counts the week;
// what changed in your games is the same card as on What to improve (changes.js, skills.js), with its own rules: it
// says "since you started", never that the training did it, and it says nothing where the games do not carry it.

import { recap, seen, starts, unseen } from "./recap.js?v=20261231x";
import { works } from "./week.js?v=20261231x";
import { miniArrow, stillBoard } from "./pieces.js?v=20261231x";
import { board as picture, LOOK } from "./routineview.js?v=20261231x";
import { loadIndex } from "./courses.js?v=20261231x";
import { puzzleThemes } from "./quest.js?v=20261231x";
import { THEMES } from "./tacticsdata.js?v=20261231x";
import { OPENINGS } from "./openingsdata.js?v=20261231x";
import { SCENARIOS } from "./endgames.js?v=20261231x";
import { siteName, siteOf, speedOf, tag } from "./sites.js?v=20261231x";
import { changeCard } from "./skilltiles.js?v=20261231x";
import { newTag } from "./whatsnew.js?v=20261231x";
import { studied, timeOf, partOfMistake } from "./skills.js?v=20261231x";
import { changeBoard, changesNow, wireChange } from "./skillsview.js?v=20261231x";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const RIGHT = "#6f9d4f";
const SHOWN = 6;                  // things trained, as boards
const UNGRADED = new Set(["learn", "read", "path"]);      // nothing to get wrong there
const SPEED = { bullet: "Bullet", blitz: "Blitz", rapid: "Rapid", classical: "Classical", daily: "Daily" };
const words = (id) => { const t = String(id).replace(/[-_]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase(); return t[0].toUpperCase() + t.slice(1); };

/** What an entry of the training log was, as an id. */
function thingOf(e, courses) {
  const [first, second] = e.r.split("/");
  if (e.k === "puzzle") return first === "lichess" ? `set:${second}` : "own";
  if (e.k === "endgame") { const sc = SCENARIOS.find((s) => s.id === e.r); return sc ? `end:${sc.type.id}` : null; }
  if (e.k === "path") return `path:${first}/${second}`;
  if (e.k === "winning") return "winning";
  if (e.k === "quiz" && first.startsWith("daily-")) return "quiz";
  return ["learn", "course", "quiz", "book", "read"].includes(e.k) && courses.has(first) ? `course:${first}` : null;
}

/** A thing as the page shows it: { name, board (html), open: [what, ...] | null }. */
function describe(id, { courses, tiles, games }) {
  const [kind, key] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)], still = (fen, side, uci) => `${stillBoard(fen, side)}${uci ? `<svg class="mini-arrows" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(uci, RIGHT, side === "b")}</svg>` : ""}`;
  const ofSet = (set) => { const t = tiles.get(set); return t ? still(t.fen, t.black ? "b" : "w", t.move) : picture(LOOK[3]); };
  const ofCourse = (c) => still(c.cover || LOOK[5].fen, c.side === "b" ? "b" : "w");
  if (id === "own") {
    const game = games.find((g) => g.mistakes && g.mistakes.some((m) => !m.lichess)), m = game && game.mistakes.find((x) => !x.lichess);
    return { name: "Your own mistakes", board: m ? still(m.fen, game.colour === "Black" ? "b" : "w") : picture(LOOK[6]), open: null };
  }
  if (id === "quiz") return { name: "Quiz", board: picture(LOOK[4]), open: null };
  if (id === "winning") return { name: "Who is winning?", board: picture(LOOK[3]), open: null };
  if (kind === "set") return { name: (tiles.get(key) || {}).name || words(key), board: ofSet(key), open: key === "mixed" ? null : ["puzzles", key, []] };
  if (kind === "course") { const c = courses.get(key); return { name: c.title, board: ofCourse(c), open: c.group === "book" ? ["book", key, 0] : ["course", key] }; }
  if (kind === "end") { const sc = SCENARIOS.find((s) => s.type.id === key); return { name: sc.type.name, board: still(sc.fen, sc.fen.split(" ")[1] === "b" ? "b" : "w"), open: null }; }
  const [area, what] = key.split("/"), theme = area === "tactics" && THEMES.find((t) => t.id === what), opening = area === "openings" && OPENINGS.find((o) => o.id === what);
  if (theme) return { name: theme.name, board: ofSet(theme.set), open: ["tactic", theme.id] };
  if (opening) return { name: opening.name, board: courses.has(opening.course) ? ofCourse({ ...courses.get(opening.course), side: opening.side }) : picture(LOOK[0]), open: ["opening", opening.id] };
  return { name: words(what || area), board: picture(LOOK[area === "endgames" ? 2 : area === "openings" ? 0 : 1]), open: null };
}

const side = (g) => (g.colour === "Black" ? "Black" : "White");
/** Your rating after a game, or 0. Lichess writes the one before it and the change. */
const ratingAfter = (g) => { const elo = Number(tag(g.pgn, `${side(g)}Elo`)) || 0; return elo && elo + (Number(tag(g.pgn, `${side(g)}RatingDiff`)) || 0); };
const kindOf = (g) => `${siteOf(g.pgn)}|${speedOf(tag(g.pgn, "TimeControl"), siteOf(g.pgn))}`;

/** The games of a week: how they ended, and your rating before the week and after it at the speed you played most. */
function gamesOf(week, all) {
  const n = { Win: 0, Draw: 0, Loss: 0 }, count = {};
  for (const g of week) { if (g.result in n) n[g.result] += 1; if (g.pgn) count[kindOf(g)] = (count[kindOf(g)] || 0) + 1; }
  const [most] = Object.entries(count).sort((a, b) => b[1] - a[1])[0] || [], same = most ? week.filter((g) => g.pgn && kindOf(g) === most) : [];
  const first = same.length ? timeOf(same[same.length - 1]) : 0;
  const before = most && all.filter((g) => g.pgn && kindOf(g) === most && timeOf(g) && timeOf(g) < first).sort((a, b) => timeOf(b) - timeOf(a))[0];
  const was = before ? ratingAfter(before) : 0, now = same.length ? ratingAfter(same[0]) : 0, [site, speed] = (most || "|").split("|");
  return { ...n, rating: was && now ? { was, now, name: [SPEED[speed], siteName(site)].filter(Boolean).join(" on ") } : null };
}

const DAY = (d) => d.toLocaleDateString("en-GB", { weekday: "short" });
const span = (a, b) => (a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : `${a.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${b.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`);

/**
 * The page. deps: view, loading, setNav, track, nav, games(), skills() (what the home page knows of your parts, or null),
 * open (as on What to improve), part(key), train() (today's training).
 */
export async function showRecap(deps, which = null) {
  deps.setNav("recap");
  deps.track("view-recap");
  const nav = deps.nav();
  deps.loading();
  const games = deps.games(), at = starts(), last = which ? which === "last" : unseen();
  const [index, sets, cards] = await Promise.all([loadIndex().catch(() => []), puzzleThemes().catch(() => []), games.length ? changesNow(games).catch(() => []) : []]);
  if (deps.nav() !== nav) return;
  if (last) seen();
  const courses = new Map(index.map((c) => [c.id, c])), tiles = new Map(sets.flatMap((g) => g.tiles.map((t) => [t.key, t])));
  const mine = new Map();
  for (const g of games) for (const m of g.mistakes || []) if (!m.lichess) mine.set(m.id, () => partOfMistake(m, g.colour));
  const parts = new Set();
  const week = recap({ from: last ? at.last : at.now, games, timeOf, thing: (e) => {
    const what = studied(e, (id) => (mine.has(id) ? mine.get(id)() : null));
    if (what) parts.add(what.part);
    return thingOf(e, courses);
  } });
  const things = week.things.map((t) => ({ ...t, ...describe(t.id, { courses, tiles, games }) })), played = gamesOf(week.games, games);
  // What your games show since you began to train the things of this week: the cards of What to improve, then the parts that cannot be told yet.
  const changed = cards.filter((c) => c.parts.some((p) => parts.has(p))), told = new Set(changed.filter((c) => c.id.startsWith("part:")).map((c) => c.parts[0]));
  // A part without games from before the training has nothing to be set against: it is left out.
  const known = deps.skills(), can = new Set((known ? known.parts : []).filter((p) => p.trend && p.trend.state !== "none").map((p) => p.key));
  const rows = works(known).filter((r) => parts.has(r.key) && can.has(r.key) && !told.has(r.key));
  const total = week.games.length, share = (n) => (total ? (100 * n) / total : 0), r = played.rating, moved = r ? r.now - r.was : 0;
  // Nothing of yours is in this week: no dates either, so the page is the same on any day (it comes ready-made with the address).
  const empty = !week.done && !week.active && !total;
  const thing = (t, i) => {
    const graded = [...t.kinds].some((k) => !UNGRADED.has(k));
    return `<${t.open ? "button" : "div"} class="rc-thing" data-thing="${i}"><span class="imp-board">${t.board}</span>
      <b>${esc(t.name)}</b>${graded ? `<span class="bar" aria-hidden="true"><i style="width:${Math.max(3, Math.round((100 * t.right) / t.done))}%"></i></span>` : ""}
      <small>${graded ? `${t.right} of ${t.done} right` : `${t.done} done`}</small></${t.open ? "button" : "div"}>`;
  };
  deps.view.innerHTML = `<section class="recap wide">
    <div class="pz-tabs rc-tabs">${[["now", "This week"], ["last", "Last week"]].map(([key, name]) => `<button class="side-pick${(key === "last") === last ? " on" : ""}" data-week="${key}" aria-pressed="${(key === "last") === last}">${name}</button>`).join("")}</div>
    <div class="card rc-top">
      <h2>Your week${newTag("recap")}${empty ? "" : ` <small>${span(week.from, week.to)}</small>`}</h2>
      <ol class="rc-days">${week.days.map((d) => `<li class="${empty ? "next" : d.state}"><i aria-hidden="true">${d.state === "done" ? "✓" : ""}</i>${empty ? "" : `<span>${DAY(d.date)}</span>`}<span class="unseen">${{ done: ", trained", missed: ", missed", today: ", today", next: "" }[d.state]}</span></li>`).join("")}</ol>
      <div class="rc-nums"><div><strong>${week.active}</strong><span>of 7 days</span></div><div><strong>${week.done}</strong><span>exercises</span></div><div><strong>${total}</strong><span>games</span></div></div>
      ${!week.done && !last ? `<button class="btn" id="rc-train">Onward</button>` : ""}
    </div>
    ${things.length ? `<div class="card"><h2>What you trained</h2><div class="rc-things">${things.slice(0, SHOWN).map(thing).join("")}</div>${things.length > SHOWN ? `<small class="rc-more">and ${things.length - SHOWN} more</small>` : ""}</div>` : ""}
    ${total ? `<div class="card rc-games"><h2>Your games</h2>
      <div class="rc-wdl" role="img" aria-label="${played.Win} won, ${played.Draw} drawn, ${played.Loss} lost">${[["win", played.Win], ["draw", played.Draw], ["loss", played.Loss]].map(([k, n]) => (n ? `<i class="${k}" style="width:${share(n)}%"></i>` : "")).join("")}</div>
      <div class="rc-key"><span class="win"><b>${played.Win}</b> won</span><span class="draw"><b>${played.Draw}</b> drawn</span><span class="loss"><b>${played.Loss}</b> lost</span></div>
      ${r ? `<div class="rc-rating"><span>${esc(r.name)}</span><strong>${r.was}</strong><i aria-hidden="true">→</i><strong class="${moved > 0 ? "up" : moved < 0 ? "down" : ""}">${r.now}</strong>${moved ? `<small class="${moved > 0 ? "up" : "down"}">${moved > 0 ? "▲" : "▼"} ${Math.abs(moved)}</small>` : ""}</div>` : ""}</div>` : ""}
    ${changed.length || rows.length ? `<div class="card imp-changes"><h2>Your games before and now</h2>
      ${changed.length ? `<div class="changes">${changed.map((c) => changeCard(c, changeBoard)).join("")}</div>` : ""}
      ${rows.length ? `<div class="td-works">${rows.map((w) => `<button class="td-work ${w.tone}" data-part="${w.key}"><b>${w.tone === "up" ? "▲ " : ""}${esc(w.part)}</b><span class="bar" aria-hidden="true"><i style="width:${Math.max(3, w.share)}%"></i></span><small>${esc(w.words)}</small></button>`).join("")}</div>` : ""}</div>` : ""}
  </section>`;
  for (const b of deps.view.querySelectorAll("[data-week]")) b.onclick = () => { if ((b.dataset.week === "last") !== last) showRecap(deps, b.dataset.week); };
  for (const b of deps.view.querySelectorAll("button[data-thing]")) b.onclick = () => {
    const t = things[Number(b.dataset.thing)], [what, ...rest] = t.open;
    deps.track("recap-thing");
    window.scrollTo(0, 0);
    deps.open[what](t.name, ...rest);
  };
  for (const b of deps.view.querySelectorAll("[data-part]")) b.onclick = () => { window.scrollTo(0, 0); deps.part(b.dataset.part); };
  for (const box of deps.view.querySelectorAll("[data-change]")) wireChange(box, changed.find((c) => c.id === box.dataset.change), deps);
  const train = document.getElementById("rc-train");
  if (train) train.onclick = () => { window.scrollTo(0, 0); deps.train(); };
}
