// The day on the home page: two buttons, Onward (the training) and Play (a game on your own site), and under them your week
// (week.js). Sebastian, 2026-12-26: "one button and you press it, and then one button on chess.com".
//
// The first button always leads to what you learn from now: the training of today (routine.js), the game you just played, or
// another round. Where it stands is kept for the day. app.js gives every state its action (mountToday). In the Stats the week
// stands with the steps of today and what in your games each one comes from.

import { STAGES, GAME, OWN, BOOK, didToday, doneToday, halfWay, minutesToday, stepsNow } from "./routine.js?v=20261233o";
import { PIECES, stillBoard } from "./pieces.js?v=20261233o";
import { board as picture, LOOK } from "./routineview.js?v=20261233o";
import { SKILL_NAMES } from "./skilltiles.js?v=20261233o";
import { siteName } from "./sites.js?v=20261233o";
import { HABIT } from "./week.js?v=20261233o";
import { unseen as newRecap } from "./recap.js?v=20261233o";

export { HABIT, week, works } from "./week.js?v=20261233o";

const KEY = "chess-coach.today";      // { day, had: games here when you went to play, at, played: a game of today was looked over, more: times you went on after the training }
const PLAY = { chesscom: "https://www.chess.com/play/online", lichess: "https://lichess.org/" };
const dayOf = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.day === dayOf() ? v : {}; } catch (err) { return {}; }
}
function write(v) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...v, day: dayOf() })); } catch (err) { /* this visit only */ }
}

/** What the first button does now: "review" (the game you went to play is here), "train", "load" (that game is still to come) or "play" (the training is done: play first). */
export function turn(games) {
  const { had } = read(), away = typeof had === "number";
  if (away && games > had) return "review";
  return !doneToday() ? "train" : away ? "load" : "play";
}
/** Whether you went to play and that game is not here yet. */
export const waiting = (games) => { const { had } = read(); return typeof had === "number" && games <= had; };
/** You went off to play; `games`: how many are here now. */
export const wentToPlay = (games) => write({ ...read(), had: games, at: Date.now() });
/** How long ago that was, in ms. */
export const awayFor = () => Date.now() - (read().at || 0);
/** The new game was looked over (or there is nothing to look at): the next one can come. */
export const lookedOver = () => write({ more: read().more, played: true });
/**
 * The training of today is done and you want more: the part of your game to go to now. Each time it is the next of your weak
 * parts, the weakest first, and the one you trained today comes last. `weak`: weakParts(), `theme`: the key of today's theme.
 */
export function nextPart(weak, theme) {
  const parts = [...weak.filter((p) => p.key !== theme), ...weak.filter((p) => p.key === theme)];
  return parts.length ? parts[(read().more || 0) % parts.length] : null;
}
/** You went on to that part. */
export const wentOn = () => write({ ...read(), more: (read().more || 0) + 1 });
export const PLAY_STEP = GAME;
export const playUrl = (site) => PLAY[site] || PLAY.chesscom;

/**
 * What today's training is built on: the parts of your game (skills.js) that ask for work, the weakest first. A part your
 * training is lifting makes room for the next one (`focus`). [{ key, name, rating, courses, work }]
 */
export function weakParts(skills) {
  if (!skills) return [];
  const parts = skills.parts.filter((p) => p.rating && p.work).sort((a, b) => a.exact - b.exact), first = parts.find((p) => p.key === skills.focus);
  return first ? [first, ...parts.filter((p) => p !== first)] : parts;
}
const PART = new Map(SKILL_NAMES);
/** The part a weak part of a game stands for, as the tiles say it. */
const partName = (p) => PART.get(p.key) || p.name;

/**
 * Why each step is there, in a few words and a bar: { step: { text, share } }. All of it is counted from your games.
 *   spots   weakSpots(games) or null        habit   the habit that costs most { title, share } or null
 *   opening todaysOpening() or null         weak    weakParts()
 *   games   newest first                    site    where you play
 */
export function reasons({ spots, habit, opening, weak, games }) {
  const out = {}, lost = (share) => `${share}% of your lost points`;
  if (spots) {
    const [first, middle, end] = spots.phases, top = spots.cats[0];
    if (first.share) out[0] = { text: lost(first.share), share: first.share };
    if (middle.share) out[1] = { name: "Tactics", text: lost(middle.share), share: middle.share };
    if (end.share) out[2] = { text: lost(end.share), share: end.share };
    if (top) {
      out[3] = { name: top.name, text: lost(top.share), share: top.share };
      out[OWN] = habit && habit.share ? { name: habit.title, text: lost(habit.share), share: habit.share } : { ...out[3] };
    }
  }
  if (opening) {
    const { met } = opening;
    out[0] = { ...(out[0] || {}), ...(met && met.games >= 3 ? { text: `You score ${met.score}% in ${met.games} games`, share: met.score } : {}), name: opening.course.title };
  }
  // Two of three puzzles go to your two weakest parts, and a question of the quiz more to the weakest.
  const [low, next] = weak;
  if (low) {
    const long = (p) => Math.round((p.rating - 600) / 16);
    out[3] = { name: low.work.name === "Other openings" ? partName(low) : `${partName(low)}: ${low.work.name}`, text: `${low.rating}, your lowest rating`, share: long(low) };
    out[4] = { name: next ? `${partName(low)} and ${partName(next).toLowerCase()}` : partName(low), ...(next ? { text: `${partName(next)} ${next.rating}`, share: long(next) } : {}) };
  }
  const last = games.slice(0, 10), won = last.filter((g) => g.result === "Win").length;
  if (last.length > 4) out[GAME] = { text: `${won} of your last ${last.length} won`, share: Math.round((100 * won) / last.length) };
  return out;
}

const WEEKDAY = (d) => d.toLocaleDateString("en-GB", { weekday: "long" });
const bar = (share) => (share ? `<span class="bar" aria-hidden="true"><i style="width:${Math.max(3, Math.min(100, share))}%"></i></span>` : "");
const SAMPLE = { openings: 0, loose: 6, tactics: 3, plans: 1, endgames: 2, [HABIT]: OWN };
const dayPic = (t) => picture(t.pic && t.pic.uci ? { fen: t.pic.fen, side: t.pic.side, last: [], hits: [t.pic.uci] } : t.pic || LOOK[SAMPLE[t.key]]);
const because = (t) => (t.share ? `${t.share}% of your lost points` : t.instead ? `Instead of ${t.instead.toLowerCase()}, which did not move` : t.up ? "Getting better" : t.rating ? (t.lowest ? `${t.rating}, your lowest rating` : `Rated ${t.rating}`) : "");

/** The seven days as boards (week.js), and under them what the training does for each part. */
function weekHtml({ days }, rows, tag) {
  const day = ({ date, state, theme: t }, i) => (!t ? "" : `<button class="td-day ${state}" data-day="${i}">
      <span class="td-pic">${dayPic(t)}</span>
      <span class="td-what"><small>${state === "today" ? "Today" : WEEKDAY(date)}</small><b>${state === "done" ? `<i class="rt-no" aria-hidden="true">✓</i>` : ""}${esc(t.part)}${{ done: `<span class="unseen">, done</span>`, missed: `<span class="unseen">, missed</span>` }[state] || ""}</b>
        ${t.name ? `<span class="td-name">${esc(t.name)}</span>` : ""}${because(t) ? `<small>${esc(because(t))}</small>` : ""}</span></button>`);
  return `<div class="td-plan"><h3 class="td-head">Your week${tag}<button class="td-recap${newRecap() ? " new" : ""}" data-recap>Recap</button></h3><div class="td-week">${days.map(day).join("")}</div>
    ${rows.length ? `<h3>What works for you</h3><div class="td-works">${rows.map((r) => `<button class="td-work ${r.tone}" data-part="${r.key}"><b>${r.tone === "up" ? "▲ " : ""}${esc(r.part)}</b>${bar(r.share)}<small>${esc(r.words)}</small></button>`).join("")}</div>` : ""}</div>`;
}

// The road between the buttons and the week: a pawn sets out at the first sign and is another piece at each one, a king at the last (Sebastian,
// 2026-12-26: "from 1,000 to 2,000, a pawn and a line. The pawn becomes a knight, a bishop, a rook, a queen, and at the 2,000 a king").
const RANKS = [["P", "Pawn"], ["N", "Knight"], ["B", "Bishop"], ["R", "Rook"], ["Q", "Queen"], ["K", "King"]];
/** `rating` on the site whose signs these are (signs() of road.js), or null: the pawn stands at the start. */
export function roadHtml({ rating, signs }) {
  const next = signs.findIndex((sign) => (rating || 0) < sign), at = next < 0 ? signs.length - 1 : Math.max(0, next - 1), step = 100 / (signs.length - 1);
  const far = at * step + (next > 0 ? step * (rating - signs[at]) / (signs[next] - signs[at]) : 0), [piece, name] = RANKS[at];
  return `<button class="td-road" data-road aria-label="${rating ? `${rating}: ` : ""}you are a ${name.toLowerCase()}${next < 0 ? "" : `, ${RANKS[Math.max(1, next)][1].toLowerCase()} at ${signs[Math.max(1, next)]}`}">
      <span class="td-line" style="--far:${far.toFixed(1)}%"><i></i><span class="td-me">${rating ? `<b>${rating}</b>` : ""}${PIECES[piece]}</span></span>
      <span class="td-signs">${signs.map((sign, i) => `<span class="${i <= at ? "past" : ""}">${PIECES[RANKS[i][0]]}<small>${sign}</small></span>`).join("")}</span></button>`;
}

const WORDS = { load: "Load my game", review: "Review my game" };
/**
 * The buttons and the week. `state`: { turn, week (week.js), works (its rows), why (reasons), pics ({ step: the board of a step as
 * routineview.js draws it }), site, game (the one to review), road (what roadHtml takes), more (the part nextPart gave, for when the training is done), tag (html), button: false for the Stats: the week and the steps of today }.
 */
export function todayHtml({ turn: at, week, works, why, pics, site, game, road, more = null, tag = "", button = true }) {
  const steps = stepsNow(), did = didToday(), next = steps.find((i) => i !== GAME && i !== BOOK && !did[i]) ?? GAME, now = week.today;
  if (!button) {
    const pic = (i) => (did[i] && did[i].fen ? did[i] : pics[i] || LOOK[i]), name = (i) => (i === GAME ? siteName(site) : STAGES[i]);
    const step = (i) => {
      const w = why[i] || {}, done = Boolean(did[i]) && i !== GAME, small = done && did[i].word ? did[i].word : w.name || "";
      return `<button class="td-step${done ? " done" : ""}${i === next ? " next" : ""}" data-today="${i}">
      <span class="td-pic">${picture(pic(i))}</span>
      <span class="td-what"><b>${done ? `<i class="rt-no" aria-hidden="true">✓</i>` : ""}${name(i)}${done ? `<span class="unseen">, done</span>` : ""}</b>
        ${small ? `<span class="td-name">${esc(small)}</span>` : ""}
        ${w.text ? `${bar(w.share)}<small>${esc(w.text)}</small>` : ""}</span></button>`;
    };
    return `${weekHtml(week, works, tag)}<div class="td-plan"><h3>Today</h3><div class="td-steps" style="--n:${steps.length}">${steps.map(step).join("")}</div></div>`;
  }
  // The training is done. Until you have played, the game comes first; after it the first button is the main one again and
  // leads to the next part of your game that asks for work, as often as you press it.
  const on = at === "play" && read().played && more, work = more && more.work && more.work.pic;
  const title = at === "train" ? now.part : at === "review" ? `Your game against ${game.opponent || "your opponent"}` : at === "load" ? "Your last game" : on ? partName(more) : "Now play a game";
  const first = at === "play" && !on ? "quiet" : "", small = at === "train" ? `<small>${halfWay() ? `${Object.keys(did).filter((i) => Number(i) !== BOOK).length} of ${steps.filter((i) => i !== GAME && i !== BOOK).length} done` : `${minutesToday().total} min`}</small>` : at === "play" ? `<small>${more ? (on ? "More training" : esc(partName(more))) : "One more round"}</small>` : `<small>${siteName(site)}</small>`;
  return `<div class="td-now">
      <span class="td-board" aria-hidden="true">${at === "review" && game.pic ? stillBoard(game.pic.fen, game.pic.side, game.pic.last) : on && work ? picture(work.uci ? { fen: work.fen, side: work.side, last: [], hits: [work.uci] } : work) : at === "play" || at === "load" ? picture(LOOK[GAME]) : dayPic(now)}</span>
      <div class="td-say">
        <h2>${esc(title)}</h2>${at === "train" && now.name ? `<p class="td-name">${esc(now.name)}</p>` : ""}</div>
      <div class="td-go"><button class="btn td-btn ${first}" id="today-go"><b>${WORDS[at] || "Onward"}</b>${small}</button>
        <a class="btn td-btn ${at === "play" && !on ? "" : "quiet"}" id="today-play" href="${playUrl(site)}" target="_blank" rel="noopener"><b>Play</b><small>on ${siteName(site)}</small></a></div>
      <ol class="td-dots" aria-hidden="true">${steps.filter((i) => i !== GAME && i !== BOOK).map((i) => `<li class="${did[i] || doneToday() ? "done" : i === next ? "now" : ""}"></li>`).join("")}</ol>
    </div>
    ${roadHtml(road)}${weekHtml(week, [], tag)}`;
}
