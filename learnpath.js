// The shared shell of the learning paths (openings, middlegame tactics,
// endgames): a grid of picture tiles to pick what you learn, and a page per
// pick with numbered steps, each a picture. A path's own module fills the
// pictures and the body of each step; this file only gives the three pages one
// look and remembers which steps are done.
//
// Markup (style.css, block "learning paths"):
//   .path-pick                    the pick page: .path-pick-board (a board on top or
//                                 at the left) and .path-tiles (what you can pick)
//   .path-tile[data-path-pick]    one thing to learn: picture, name, a line under it
//   .path                         the page of one pick
//   .path-head                    back button, small picture, eyebrow and name
//   .path-steps > .path-step[data-path-step]   the numbered steps
//   .path-body#path-body          the open step

import { logAttempt } from "./traininglog.js?v=20261228k";

const KEY = "chess-coach.paths";   // { "<area>:<id>": { done: [step ids], at: step id, t: when } }

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { return {}; }
}
function write(all) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (err) { /* this visit only */ }
}

/** What is kept of one path: { done: [step ids], at, t }. `area` = "openings", "tactics", "endgames". */
export function progress(area, id) {
  const p = read()[`${area}:${id}`] || {};
  return { done: Array.isArray(p.done) ? p.done : [], at: p.at || "", t: p.t || 0 };
}
/** Marks a step done. */
export function stepDone(area, id, step) {
  const all = read(), p = progress(area, id);
  if (!p.done.includes(step)) { p.done.push(step); logAttempt("path", `${area}/${id}/${step}`, true); }
  all[`${area}:${id}`] = { ...p, t: Date.now() };
  write(all);
}
/** Remembers the step that is open, so you come back to it. */
export function stepAt(area, id, step) {
  const all = read(), p = progress(area, id);
  all[`${area}:${id}`] = { ...p, at: step, t: Date.now() };
  write(all);
}
/** The paths of an area you started, the one touched last first: [{ id, done, at, t }]. */
export function started(area) {
  return Object.entries(read()).filter(([k]) => k.startsWith(area + ":"))
    .map(([k, p]) => ({ id: k.slice(area.length + 1), done: p.done || [], at: p.at || "", t: p.t || 0 }))
    .sort((a, b) => b.t - a.t);
}

/**
 * The tiles of a pick page. list: [{ id, name, sub, pic (html of a small board),
 * tag (html, e.g. "2 of 5"), on }]. Wire with wirePick().
 */
export function tiles(list) {
  return `<div class="path-tiles" style="--n:${list.length};--half:${Math.ceil(list.length / 2)}">${list.map((t) => `<button class="path-tile${t.on ? " on" : ""}" data-path-pick="${esc(t.id)}">
      <span class="path-tile-pic">${t.pic || ""}</span>
      <b>${esc(t.name)}</b>${t.sub ? `<small>${esc(t.sub)}</small>` : ""}${t.tag ? `<span class="path-tag">${t.tag}</span>` : ""}
    </button>`).join("")}</div>`;
}
export function wirePick(root, onPick) {
  for (const b of root.querySelectorAll("[data-path-pick]")) b.onclick = () => onPick(b.dataset.pathPick);
}

/**
 * The numbered steps. list: [{ id, name, pic (html of a small picture), done }];
 * `at` = the id of the open one.
 */
export function steps(list, at) {
  return `<ol class="path-steps" style="--path-n:${list.length}">${list.map((s, i) => `<li>
      <button class="path-step${s.id === at ? " on" : ""}${s.done ? " done" : ""}" data-path-step="${esc(s.id)}" aria-current="${s.id === at ? "step" : "false"}">
        <span class="path-num">${s.done ? "✓" : i + 1}</span>
        <span class="path-step-pic">${s.pic || ""}</span>
        <b>${esc(s.name)}</b>
      </button></li>`).join("")}</ol>`;
}

/**
 * The page of one pick: { back (label of the back button), pic (html), eyebrow,
 * title, steps: [...], at }. The open step's body goes into #path-body.
 */
export function shell(p) {
  return `<div class="path">
    <header class="path-head">
      <button class="btn quiet path-back" id="path-back" aria-label="${esc(p.back || "Back")}">&#8249;</button>
      ${p.pic ? `<span class="path-head-pic">${p.pic}</span>` : ""}
      <div class="path-name">${p.eyebrow ? `<p class="eyebrow">${esc(p.eyebrow)}</p>` : ""}<h2>${esc(p.title)}</h2></div>
    </header>
    ${steps(p.steps, p.at)}
    <div class="path-body" id="path-body"></div>
  </div>`;
}
/** onStep(id) when a step is tapped, onBack() for the back button. */
export function wireShell(root, onStep, onBack) {
  const back = root.querySelector("#path-back");
  if (back) back.onclick = onBack;
  for (const b of root.querySelectorAll("[data-path-step]")) b.onclick = () => onStep(b.dataset.pathStep);
}
/** Redraws the steps in place (after one is done or opened). */
export function drawSteps(root, list, at, onStep) {
  const old = root.querySelector(".path-steps");
  if (!old) return;
  old.outerHTML = steps(list, at);
  for (const b of root.querySelectorAll("[data-path-step]")) b.onclick = () => onStep(b.dataset.pathStep);
}

/** A "Next: <step>" button for the end of a step's body. */
export const nextButton = (name, quiet = false) => `<button class="btn${quiet ? " secondary" : ""} path-next" id="path-next">Next: ${esc(name)} &#8250;</button>`;
