// Who may ask the AI coach, and when he comes in. This part is on every page. The
// coach himself (aicoach.js, with the book principles and an engine of his own)
// loads when an account he answers opens a game, a review or a course line.
//
// app.js and coursesview.js call him through this module only: it passes on what
// happens on the page once he sits there, and says nothing while he does not.

import { SUPABASE_URL, SUPABASE_KEY, AI_COACH_PUBLIC } from "./config.js?v=2026123131m";
import * as account from "./account.js?v=2026123131m";

const ENDPOINT = `${SUPABASE_URL}/functions/v1/coach`;
export const TIPS_KEY = "chess-coach.ai-tips";        // "off" | "few" | "more"
const ACCESS_KEY = "chess-coach.ai-access";            // this device's memory of who may use the coach
const ACCESS_MS = 12 * 60 * 60 * 1000;                // a yes is remembered this long
const NO_ACCESS_MS = 5 * 60 * 1000;                    // a no only briefly, so a changed allow list shows soon

export function tipLevel() {
  let v = "few";
  try { v = JSON.parse(localStorage.getItem(TIPS_KEY)) || "few"; } catch (err) { /* default */ }
  return v === "off" || v === "more" ? v : "few";
}

/** One question to the coach function; throws an Error whose message is the function's code. */
export async function call(body) {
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
  if (!res.ok) {
    const err = new Error(data.error || `http_${res.status}`);
    err.code = `${data.error || "http"} ${data.status || res.status}`;      // e.g. "ai_error 400": what Anthropic answered
    throw err;
  }
  return data;
}

// ------------------------------------------------------------ who may use him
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
  if (snap.waiting) return account.ready(3000).then(() => (account.snapshot().waiting ? { allowed: false, signedIn: false } : access()));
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

/** The function said no after all: ask it again next time. */
export function forget() {
  known = null;
  try { localStorage.removeItem(ACCESS_KEY); } catch (err) { /* nothing to forget */ }
}

// Story games (Quest challengers and champions): 3 questions a game for every
// signed-in account (Sebastian, 2026-12-14), within the function's daily story cap.
let storyKnown = null;
export function storyAccess() {
  const snap = account.snapshot();
  if (snap.waiting) return account.ready(3000).then(() => (account.snapshot().waiting ? { allowed: false, signedIn: false } : storyAccess()));
  if (!snap.enabled || !snap.signedIn) return Promise.resolve({ allowed: false, signedIn: false });
  if (storyKnown && storyKnown.email === snap.email && (storyKnown.allowed || Date.now() - storyKnown.t < NO_ACCESS_MS)) return Promise.resolve({ ...storyKnown, signedIn: true });
  return call({ op: "status", story: true }).then((r) => {
    storyKnown = { email: snap.email, allowed: Boolean(r.allowed), left: r.left ?? null, t: Date.now() };
    return { ...storyKnown, signedIn: true };
  }).catch(() => ({ allowed: false, signedIn: true }));
}

/** True once access() has found that this account may use the coach. Until a remembered login has answered: what it was last time. */
export function available() {
  const snap = account.snapshot();
  if (!snap.waiting) return Boolean(known && known.allowed && snap.signedIn);
  try { return Boolean(JSON.parse(localStorage.getItem(ACCESS_KEY)).allowed); } catch (err) { return false; }
}

// ------------------------------------------------------------ his seat
let coach = null;        // aicoach.js, once it is here

/** Seats him at `on` (a game, a review or a course line), unless its page has gone by then. */
function seat(how, on, hooks) {
  const host = document.getElementById("ai-coach");
  if (!host) return;
  (hooks.story ? storyAccess() : access()).then(async (a) => {
    // Someone without an account gets the card that offers one, where there is such an offer.
    if (!a.allowed && (a.signedIn || !account.enabled || !(hooks.story || AI_COACH_PUBLIC))) return;
    try { coach = coach || await import("./aicoach.js?v=2026123131m"); } catch (err) { return; }
    if (document.getElementById("ai-coach") === host) coach[how](on, hooks);
  });
}
export const mount = (g, hooks) => seat("mount", g, hooks);
export const mountReview = (r, hooks) => seat("mountReview", r, hooks);
export const mountCourse = (c, hooks) => seat("mountCourse", c, hooks);

const tell = (what) => (on, ...rest) => (on && on.ai ? coach[what](on, ...rest) : false);
export const moved = tell("moved");
export const walking = tell("walking");
export const say = tell("say");
export const finish = tell("finish");
export const maybeTip = tell("maybeTip");
export const reviewMove = tell("reviewMove");
export const courseMoved = tell("courseMoved");
export const courseTip = tell("courseTip");
