// An account comes first. Everyone may look around: every page opens, also from a search engine or a shared
// link. What you start there (a lesson, a puzzle, a game, a book, loading your games) asks for an account.
// It opens behind the question, so it goes on right away once you are in.
//
// Three places ask:
//   startsHere   a tap that starts something on a page that stays the same (START)
//   screen()     setNav, for every screen that is not a page: a lesson, a puzzle, a game, a review
//   ask(then)    loading your games, and turning the page of a book with a swipe
// This is a question, not a lock: the site's files are public and the database has rules of its own.
// Someone who has an account but no connection just goes on (known in account.js).
import * as account from "./account.js?v=20261230f";
import { drawAccount } from "./accountview.js?v=20261230f";
import { whyNot } from "./connected.js?v=20261230f";
import { aboutFirst } from "./aboutyou.js?v=20261230f";
import { early } from "./first.js?v=20261230f";

const START = `[data-win-pick], [data-sqr="go"], #scout-go, #spar-load, #main-file, #import, #end-next, #path-body [data-b="1"], #show-move, #hint,
  #book-read, #book-contents, [data-flip="1"], #app[data-view="books"] [data-step="1"], .an-opt, .an-line, #an-paste`;
const PLAY = ".board-wrap";                // a board you move the pieces on; on an overview it only picks an ending or an opening

let app = null, box = null, went = false;

/** An account was made on the way to something, and that goes on now. */
export const wentOn = () => went;

const free = () => !app || !window.e4c5Routes || window.e4c5Drawing || window.e4c5NoWall || account.known();

/** May this start? If not, the question for an account opens, and `then` runs once there is one. */
export function ask(then = null) {
  if (free()) return true;
  open("create", { then });
  return false;
}

/** A screen that is not a page was opened (setNav), or a page again. */
export function screen(deep) {
  if (!deep) { if (box && box.deep) shut(); return; }
  if (!free()) open("create", { deep: true });
}

function shut() {
  if (!box) return;
  const { el, unsubscribe } = box;
  box = null;
  unsubscribe();
  el.close();
  el.remove();
}

function open(form, { then = null, deep = false, say = "" } = {}) {
  if (box) { box.deep = box.deep || deep; return; }
  const el = document.createElement("dialog");
  el.className = "card window wall";
  el.setAttribute("aria-label", "Your account");
  el.innerHTML = `<p class="early-free">Free for early members</p><div class="account"></div>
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
    if (!target.closest || !target.closest("#view")) return null;
    return target.closest(START) || (app.inside() && target.closest(PLAY));
  };
  const hold = (event) => { event.preventDefault(); event.stopImmediatePropagation(); };
  document.addEventListener("pointerdown", (event) => {
    const el = !free() && startsHere(event.target);
    if (el && el.matches(PLAY)) hold(event);                  // the board would pick up the piece
  }, true);
  document.addEventListener("click", (event) => {
    const el = !free() && startsHere(event.target);
    if (!el) return;
    hold(event);
    ask(() => { if (el.isConnected && !el.matches(PLAY)) el.click(); });
  }, true);
  document.addEventListener("keydown", (event) => {           // the arrow keys turn the page of a book and go through a lesson
    if (box || free() || !["ArrowRight", "PageDown"].includes(event.key) || event.target.matches("input, select, textarea")) return;
    if (!app.inside() || !document.querySelector(`#view :is(${START})`)) return;
    hold(event);
    ask();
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
    if (snap.username || document.getElementById("app").dataset.view === "account") return;       // the account page asks for it itself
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
