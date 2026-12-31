// Everyone may look around, and try a bit of everything (FREE): some puzzles, a lesson, a game, a review, your
// first games loaded. After that, what you start asks for an account. It opens behind the question, so it goes
// on right away once you are in. What was tried once stays open: the same lesson or puzzle never counts twice.
//
// Three places ask:
//   startsHere   a tap that starts something on a page that stays the same (START)
//   screen()     setNav, for every screen that is not a page. It says what it is: setNav(null, { tries: ["puzzle", id] }),
//                or { tries: [] } when it only shows how something went. One that says nothing needs an account.
//   ask(then)    loading your games, and turning the page of a book with a swipe
// This is a question, not a lock: the site's files are public and the database has rules of its own.
// Someone who has an account but no connection just goes on (known in account.js).
import * as account from "./account.js?v=20261233z";
import { drawAccount } from "./accountview.js?v=20261233z";
import { whyNot } from "./connected.js?v=20261233z";
import { aboutFirst } from "./aboutyou.js?v=20261233z";
import { early } from "./first.js?v=20261233z";

const START = `[data-win-pick], [data-sqr="go"], #scout-go, #spar-load, #main-file, #import, #end-next, #path-body [data-b="1"], #show-move, #hint,
  #book-read, #book-go, #book-contents, [data-flip="1"], #app[data-view="books"] [data-step="1"], .an-opt, .an-line, #an-paste`;
const PLAY = ".board-wrap";                // a board you move the pieces on; on an overview it only picks an ending or an opening

// How much of each there is without an account, and what the question says when it is used up. A tactic or
// an ending has a page with steps (/endgames/lucena): that whole page is one thing.
const FREE = {
  puzzle: [5, "You have played your 5 free puzzles"],
  lesson: [1, "You have had your free lesson"],
  quiz: [1, "You have had your free quiz"],
  openings: [1, "You have had your free opening"],
  middlegame: [1, "You have had your free middlegame theme"],
  endgames: [1, "You have had your free endgame"],
  game: [1, "You have played your free game"],
  review: [2, "You have seen your 2 free game reviews"],
  page: [10, "You have read your 10 free pages"],
  question: [5, "You have answered your 5 free questions"],
  round: [2, "You have played your 2 free rounds"],
  move: [30, "You have had your free look at the Analysis board"],
};
const TRIED = "e4c5.tried";

let app = null, box = null, went = false;
let allowed = false;                       // the screen you are on is one of the things you may try
let memory = {};                           // in private mode, where nothing is kept

function triedSoFar() {
  try { memory = JSON.parse(localStorage.getItem(TRIED)) || memory; } catch (err) { /* the copy here counts */ }
  return memory;
}
/** May `what` ([kind, id]) be tried? It counts from now on, unless you only `look`. */
function mayTry(what, look = false) {
  if (!what) return false;
  const [kind, id] = what;
  if (!kind) return true;
  const tried = triedSoFar(), had = tried[kind] || [], key = String(id);
  if (had.includes(key)) return true;
  if (had.length >= FREE[kind][0]) return false;
  if (look) return true;
  memory = { ...tried, [kind]: [...had, key] };
  try { localStorage.setItem(TRIED, JSON.stringify(memory)); } catch (err) { /* counts until the page closes */ }
  return true;
}
const usedUp = (what) => (what && what[0] ? FREE[what[0]][1] : "");
const each = () => `${Date.now()}-${Math.random()}`;           // counts every time

/** What the address says you are on: a tactic or an ending counts as one, whatever you do there; the routine and the Story need an account. */
function byAddress(what) {
  if (what && !what.length) return what;
  const [area, sub] = location.pathname.split("/").filter(Boolean);
  if (area === "openings" && what) return what;                // a lesson or a game from its page: an opening is a whole course
  if (["openings", "middlegame", "endgames"].includes(area) && sub) return sub === "plans" ? [] : [area, sub];
  return ["routine", "story", "scout"].includes(area) ? null : what;
}

/** An account was made on the way to something, and that goes on now. */
export const wentOn = () => went;

const free = () => !app || !window.e4c5Routes || window.e4c5Drawing || window.e4c5NoWall || account.known();

/** May this start? If not, the question for an account opens, and `then` runs once there is one. */
export function ask(then = null, what = null) {
  if (free() || mayTry(what)) return true;
  open("create", { then, title: usedUp(what) });
  return false;
}
/** The next page of a book. */
export const askPage = () => ask(null, ["page", each()]);

/** A screen that is not a page was opened (setNav), or a page again. `tries`: what it is, see above. */
export function screen(deep, tries = null) {
  allowed = false;
  if (!deep) { if (box && box.deep) shut(); return; }
  if (free()) return;
  const what = byAddress(tries);
  allowed = mayTry(what);
  if (!allowed) open("create", { deep: true, title: usedUp(what) });
  else if (box && box.deep) shut();
}

// What a tap on a page starts.
function startOf(el) {
  if (el.matches("#main-file, #import, #spar-load")) return app.gameCount() ? null : [];
  const area = location.pathname.split("/")[1];
  if (area === "books" && el.matches(".hearing [data-step]")) return [];      // through the moves on the board, no page is turned
  if (area === "books") return el.matches("[data-flip], [data-step]") ? ["page", each()] : el.matches(PLAY) ? [] : null;
  if (area === "winning") return ["question", each()];
  if (area === "squares") return ["round", each()];
  if (area === "analysis") return ["move", each()];
  return byAddress(null);
}

function shut() {
  if (!box) return;
  const { el, unsubscribe } = box;
  box = null;
  unsubscribe();
  el.close();
  el.remove();
}

function open(form, { then = null, deep = false, say = "", title = "" } = {}) {
  if (box) { box.deep = box.deep || deep; return; }
  const el = document.createElement("dialog");
  el.className = "card window wall";
  el.setAttribute("aria-label", "Your account");
  el.innerHTML = `${title ? `<h2>${title}</h2>` : ""}<p class="early-free">Free for early members</p><div class="account"></div>
    <button class="btn quiet" id="wall-back">Back</button>`;
  const back = () => {
    const out = box && box.deep;
    shut();
    if (out) app.leave();
  };
  el.querySelector("#wall-back").onclick = back;
  el.oncancel = (event) => { event.preventDefault(); back(); };
  document.body.append(el);
  box = { el, deep, unsubscribe: account.subscribe((snap) => {
    if (!snap.signedIn) return;
    went = Boolean(then || box.deep);
    shut();
    aboutFirst(then);
  }) };
  drawAccount(el.querySelector(".account"), app, form, say);
  el.showModal();
  app.track("account-asked");
}

/** `a`: toast, gameCount, track, inside() (a page below an overview, or the analysis board), leave() (back to the page). */
export function mountWall(a) {
  if (!account.enabled) return;
  app = a;
  const startsHere = (target) => {
    if (allowed || !target.closest || !target.closest("#view")) return null;
    return target.closest(START) || (app.inside() && target.closest(PLAY));
  };
  let pressed = null;
  const hold = (event) => { event.preventDefault(); event.stopImmediatePropagation(); };
  document.addEventListener("pointerdown", (event) => {
    const el = !free() && startsHere(event.target);
    if (!el || !el.matches(PLAY)) return;
    pressed = startOf(el);
    if (!mayTry(pressed)) hold(event);                        // the board would pick up the piece
  }, true);
  document.addEventListener("click", (event) => {
    const el = !free() && startsHere(event.target);
    if (!el) return;
    const play = el.matches(PLAY), what = play && pressed ? pressed : startOf(el);         // a tap on the board has counted already
    if (mayTry(what)) return;
    hold(event);
    ask(() => { if (el.isConnected && !play) el.click(); }, what);
  }, true);
  document.addEventListener("keydown", (event) => {           // the arrow keys turn the page of a book and go through a lesson
    if (box || allowed || free() || !["ArrowRight", "PageDown"].includes(event.key) || event.target.matches("input, select, textarea")) return;
    const el = app.inside() && document.querySelector(`#view :is(${START})`);
    if (!el) return;
    const what = location.pathname.startsWith("/books") ? ["page", each()] : startOf(el);
    if (mayTry(what, true)) return;                           // turning the page counts it (askPage)
    hold(event);
    ask(null, what);
  }, true);
  early.form = (form) => { if (!free()) open(form); };
}

// A new account made with Google or another service has no username yet: that comes first, then who you are.
// Someone who said no there, or whom the service did not let in, gets the form again with the reason.
function nameAfterService() {
  const back = account.cameBack(false);
  if (!back) return;
  if (back.error) { if (!account.known()) open("login", { say: whyNot(back) }); return; }
  let done = false;
  const look = (snap) => {
    if (done || !snap.signedIn || !(snap.username || snap.needsUsername)) return;
    done = true;
    setTimeout(() => stop(), 0);
    if (snap.username || /^\/(settings\/)?account$/.test(location.pathname)) return;       // the account page asks for it itself
    chooseName();
  };
  const stop = account.subscribe(look);
  look(account.snapshot());
}
function chooseName() {
  const el = document.createElement("dialog");
  el.className = "card window wall";
  el.setAttribute("aria-label", "Your account");
  el.innerHTML = `<div class="account"></div>`;
  el.oncancel = (event) => event.preventDefault();       // Log out is the way out
  document.body.append(el);
  const stop = account.subscribe((snap) => {
    if (snap.signedIn && !snap.username) return;
    stop();
    el.close();
    el.remove();
    if (snap.signedIn) { went = app.inside(); aboutFirst(null); }
  });
  drawAccount(el.querySelector(".account"), app, "login");
  el.showModal();
}

/** What waited for the app: a button of the welcome, or a link from an email that is too old. */
export function wallAtStart() {
  nameAfterService();
  if (account.badLink) history.replaceState(history.state, "", location.pathname);
  if (account.badLink && !account.known()) open("login", { say: "That link does not work any more. Log in, and you can have a new one sent." });
  else if (early.asked) early.form(early.asked);
  early.asked = "";
}
