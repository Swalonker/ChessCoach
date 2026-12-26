// The day on the home page: one button, and under it the plan of today with what in your games each step comes from
// (Sebastian, 2026-12-26: "one button and you press it, and then one button on chess.com").
//
// The button goes round: train (the daily routine, routine.js), play a game on your own site, load that game, look it
// over, play the next one. Where it stands is kept for the day. app.js gives every state its action (homeToday).

import { STAGES, GAME, OWN, didToday, doneToday, halfWay, stepsNow } from "./routine.js?v=20261230w";
import { stillBoard } from "./pieces.js?v=20261230w";
import { board as picture, LOOK } from "./routineview.js?v=20261230w";
import { SKILL_NAMES } from "./skilltiles.js?v=20261230w";
import { siteName } from "./sites.js?v=20261230w";

const KEY = "chess-coach.today";      // { day, had: games here when you went to play, at, seen: the game you looked over }
const PLAY = { chesscom: "https://www.chess.com/play/online", lichess: "https://lichess.org/" };
const dayOf = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.day === dayOf() ? v : {}; } catch (err) { return {}; }
}
function write(v) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...v, day: dayOf() })); } catch (err) { /* this visit only */ }
}

/** What the button does now: "train", "play", "load" (you went to play) or "review" (that game is here). */
export function turn(games) {
  if (!doneToday()) return "train";
  const { had } = read();
  return typeof had !== "number" ? "play" : games > had ? "review" : "load";
}
/** You went off to play; `games`: how many are here now. */
export const wentToPlay = (games) => write({ had: games, at: Date.now() });
/** How long ago that was, in ms. */
export const awayFor = () => Date.now() - (read().at || 0);
/** The new game was looked over (or there is nothing to look at): the next one can come. */
export const lookedOver = () => write({});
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

const WORDS = { train: "Start", play: "Play on ", load: "Load my game", review: "Review my game" };
/**
 * The button and the plan. `state`: { turn, why (reasons), pics ({ step: the board of a step as routineview.js draws it }),
 * site, game (the one to review), streak, tag (html), button: false for the plan alone }.
 */
export function todayHtml({ turn: at, why, pics, site, game, streak, tag = "", button = true }) {
  const steps = stepsNow(), did = didToday(), next = at === "train" ? steps.find((i) => i !== GAME && !did[i]) ?? steps[0] : GAME;
  const pic = (i) => (did[i] && did[i].fen ? did[i] : pics[i] || LOOK[i]);
  const name = (i) => (i === GAME ? siteName(site) : STAGES[i]), said = why[next] || {};
  const title = at === "train" ? name(next) : at === "review" ? `Your game against ${game.opponent || "your opponent"}` : at === "load" ? "How did it go?" : "Now play a game";
  const go = at === "play" ? `<a class="btn td-btn" id="today-go" href="${playUrl(site)}" target="_blank" rel="noopener">${WORDS.play}${siteName(site)}</a>`
    : `<button class="btn td-btn" id="today-go">${at === "train" && halfWay() ? "Continue" : WORDS[at]}</button>`;
  const other = at === "load" ? `<a class="btn quiet" id="today-play" href="${playUrl(site)}" target="_blank" rel="noopener">Play on ${siteName(site)}</a>`
    : at === "train" ? "" : `<button class="btn quiet" id="today-more">Train more</button>`;
  const step = (i) => {
    const w = why[i] || {}, done = i === GAME ? at === "review" : Boolean(did[i]), small = done && did[i] && did[i].word ? did[i].word : w.name || "";
    return `<button class="td-step${done ? " done" : ""}${i === next ? " next" : ""}" data-today="${i}">
      <span class="td-pic">${picture(pic(i))}</span>
      <span class="td-what"><b>${done ? `<i class="rt-no" aria-hidden="true">✓</i>` : ""}${name(i)}${done ? `<span class="unseen">, done</span>` : ""}</b>
        ${small ? `<span class="td-name">${esc(small)}</span>` : ""}
        ${w.text ? `${w.share ? `<span class="bar" aria-hidden="true"><i style="width:${Math.max(3, Math.min(100, w.share))}%"></i></span>` : ""}<small>${esc(w.text)}</small>` : ""}</span></button>`;
  };
  return `${!button ? "" : `<div class="td-now">
      <span class="td-board" aria-hidden="true">${at === "review" && game.pic ? stillBoard(game.pic.fen, game.pic.side, game.pic.last) : picture(pic(next))}</span>
      <div class="td-say"><p class="eyebrow">Today${streak.count ? ` · ${streak.count} ${streak.count === 1 ? "day" : "days"} in a row` : ""}${tag}</p>
        <h2>${esc(title)}</h2>${at === "train" && said.name ? `<p class="td-name">${esc(said.name)}</p>` : ""}</div>
      <div class="td-go">${go}${other}</div>
      <ol class="td-dots" aria-hidden="true">${steps.map((i) => `<li class="${(i === GAME ? at === "review" : did[i]) ? "done" : i === next ? "now" : ""}"></li>`).join("")}</ol>
    </div>`}
    <div class="td-plan"><h3>Your plan${button ? "" : tag}</h3><div class="td-steps" style="--n:${steps.length}">${steps.map(step).join("")}</div></div>`;
}
