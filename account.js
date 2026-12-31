// Accounts for the website: sign-in with email and password or with another
// service such as Google (Supabase), a public username, and the archive and progress saved to the account.
//
// The app keeps working from this browser's own storage exactly as before.
// While someone is signed in, every save is also sent to their account, and
// what another device saved is fetched at start-up and when the page is opened
// again. Nothing in here draws anything: the page is in accountview.js.
//
// What is saved to an account, one row per key in the `user_data` table:
//   game:<id>   one archive record (a game with its mistakes)
//   stats       the statistics record
//   ls:<key>    one localStorage entry of the app (settings, progress, bots)
// Each row carries `t`, the time of its last change in milliseconds.

import { SUPABASE_URL, SUPABASE_KEY, PASSWORD_EMAILS } from "./config.js?v=20261233t";

const INSIDE_CLAUDE = Boolean(window.claude && typeof window.claude.use === "function");
/** Accounts exist only on the website, and only once a Supabase project is filled in. */
export const enabled = Boolean(SUPABASE_URL && SUPABASE_KEY) && !INSIDE_CLAUDE;
export const canResetPassword = Boolean(PASSWORD_EMAILS);
export const USERNAME = /^[A-Za-z0-9_-]{3,20}$/;
export const MIN_PASSWORD = 8;

const SDK = "vendor/supabase.js?v=2.120.0";
const SESSION_KEY = "e4c5.auth", META_KEY = "e4c5.sync", OWNER_KEY = "e4c5.owner";
const PREFIX = "chess-coach.";
// Entries that belong to this device or are only a cache: never sent to the account.
const DEVICE_ONLY = new Set(["run", "news", "daily", "daily-shown", "demo-game", "best-move", "dropped", "youvs", "quest-seen", "quest-run", "ai-access", "ai-explained", "fair-play", "new-since", "streamer-faces", "when-games", "backfill"]
  .map((k) => PREFIX + k));
const MAX_VALUE = 900000;          // characters of JSON; anything larger stays on the device
const FLUSH_MS = 2500;             // a save is sent this long after the last change
const RESYNC_MS = 5 * 60 * 1000;   // coming back to the page after this long checks the account again

const watched = (key) => typeof key === "string" && key.startsWith(PREFIX) && !DEVICE_ONLY.has(key);

// ------------------------------------------------------------ state
const acct = {
  user: null,            // the signed-in Supabase user
  username: "",
  profileKnown: false,   // the profile row was looked up (so "no username" is a fact)
  wanted: "",            // the username typed on the sign-up form, claimed once signed in
  sync: "idle",          // idle | syncing | error
  last: null,            // what the latest sync brought: {games, stats, keys, sent}
  syncError: "",
  lastSync: 0,
  recovery: false,       // arrived through a password-reset link
  gone: false,           // logged out because the account was deleted somewhere else
};
let hooks = null, raw = null;

// Someone who went to Google or another service comes back to the page they left, with the answer in the address.
// `came` is what they went for: {id, link (connecting it to the account they have), error}. A "no" is taken out of
// the address here, before Supabase reads it: it would log out the person who only wanted to connect a service.
const WENT_KEY = "e4c5.went", SERVICES_KEY = "e4c5.services";
const inAddress = (name) => new URLSearchParams(location.hash.slice(1)).get(name) || new URLSearchParams(location.search).get(name) || "";
let came = null;
if (enabled) {
  try { came = JSON.parse(sessionStorage.getItem(WENT_KEY)); sessionStorage.removeItem(WENT_KEY); } catch (err) { /* did not go anywhere */ }
  if (!came || typeof came.id !== "string" || !/[#&?](access_token|code|error|error_code|error_description)=/.test(location.hash + location.search)) came = null;
  else {
    came.error = [inAddress("error"), inAddress("error_code"), inAddress("error_description")].filter(Boolean).join(" ");
    if (came.error) history.replaceState(history.state, "", location.pathname);
  }
}
/** What someone brought back from another service: {id, link, error}, or null. It is told once; `link` asks for one kind only. */
export function cameBack(link) {
  if (!came || Boolean(came.link) !== link) return null;
  const back = came;
  came = null;
  return back;
}
const listeners = new Set();

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() {
  const snap = snapshot();
  for (const fn of listeners) { try { fn(snap); } catch (err) { console.warn("Account listener:", err); } }
}
export function snapshot() {
  const waiting = enabled && !acct.user && hasStoredSession() && !settled;       // a remembered login that has not answered yet
  return {
    enabled,
    signedIn: Boolean(acct.user),
    email: acct.user ? acct.user.email || "" : "",
    username: acct.username || (meta && (waiting || (acct.user && meta.uid === acct.user.id)) ? meta.username : "") || "",
    needsUsername: Boolean(acct.user) && acct.profileKnown && !acct.username,
    sync: acct.sync, syncError: acct.syncError, lastSync: acct.lastSync, last: acct.last,
    recovery: acct.recovery,
    gone: acct.gone,
    named: acct.user ? namesFrom(acct.user) : null,
    created: acct.user ? Date.parse(acct.user.created_at) || 0 : 0,
    waiting,
  };
}

// The first and last name a service gave, to fill in the form about yourself with. Discord and Twitch only have nicknames.
function namesFrom(user) {
  const known = user.user_metadata || {}, by = (user.app_metadata || {}).provider;
  if (!["google", "linkedin_oidc", "facebook"].includes(by)) return null;
  const words = String(known.full_name || known.name || "").trim().split(/\s+/);
  return { first: String(known.given_name || words[0] || "").slice(0, 40), last: String(known.family_name || words.slice(1).join(" ")).slice(0, 40) };
}

function hasStoredSession() {
  try { return Boolean(localStorage.getItem(SESSION_KEY)); } catch (err) { return false; }
}

// ------------------------------------------------------------ what this device knows about the account
// base[key]  = the account's `t` for that key when this device last matched it
// dirty[key] = the time of a change made here that the account does not have yet
let meta = enabled ? readMeta() : null;
const store = {
  set: Storage.prototype.setItem,
  remove: Storage.prototype.removeItem,
};
function readMeta() {
  try {
    const saved = JSON.parse(localStorage.getItem(META_KEY));
    if (saved && saved.uid && saved.base && saved.dirty) return saved;
  } catch (err) { /* start again */ }
  return null;
}
let metaTimer = null;
function saveMeta() {
  clearTimeout(metaTimer); metaTimer = null;
  try {
    if (meta) store.set.call(localStorage, META_KEY, JSON.stringify(meta));
    else store.remove.call(localStorage, META_KEY);
  } catch (err) { /* the next sync compares everything again */ }
}
function saveMetaSoon() { if (!metaTimer) metaTimer = setTimeout(saveMeta, 400); }
function openMeta(uid) {
  if (!meta || meta.uid !== uid) meta = { uid, username: "", base: {}, dirty: {} };
  saveMetaSoon();
}

// The archive in this browser belongs to the account that last used it, also
// after logging out. Someone else who logs in here starts from their own
// account and does not inherit the previous player's games.
function owner() {
  try { return localStorage.getItem(OWNER_KEY) || ""; } catch (err) { return ""; }
}
/** True when the games in this browser would go into an account created here now. */
export function keepsLocalGames() { return !owner(); }

async function adopt(uid) {
  const previous = owner();
  if (previous && previous !== uid) {
    hooks.games().length = 0;
    looksQueue.clear(); looksSent = null;
    refill(hooks.stats(), { attempts: 0, correct: 0, player: "" });
    if (raw && raw.clear) await raw.clear().catch(() => {});
    try {
      const mine = [];
      for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i).startsWith(PREFIX)) mine.push(localStorage.key(i));
      for (const k of mine) store.remove.call(localStorage, k);
    } catch (err) { /* nothing to clear */ }
    meta = null;
    if (hooks.changed) { try { hooks.changed({ games: 0, stats: true, keys: [], reset: true }); } catch (err) { console.warn("Account change:", err); } }
  }
  try { store.set.call(localStorage, OWNER_KEY, uid); } catch (err) { /* asked again next time */ }
  openMeta(uid);
}

/** A change was made on this device: remember it and send it soon. */
function touch(key) {
  if (!meta) return;                     // nobody is signed in on this device
  meta.dirty[key] = Math.max(Date.now(), (meta.base[key] || 0) + 1);
  saveMetaSoon();
  scheduleFlush();
}

// Settings and progress are written to localStorage from all over the app.
// Watching the two write functions catches every one of them in one place.
function watchLocalStorage() {
  let own;
  try { own = window.localStorage; } catch (err) { return; }
  Storage.prototype.setItem = function setItem(key, value) {
    const mine = this === own && watched(key);
    const before = mine ? this.getItem(key) : null;
    store.set.call(this, key, value);
    if (mine && before !== String(value)) touch("ls:" + key);
  };
  Storage.prototype.removeItem = function removeItem(key) {
    const mine = this === own && watched(key) && this.getItem(key) !== null;
    store.remove.call(this, key);
    if (mine) touch("ls:" + key);
  };
}

/** The archive store, with every save also noted for the account. */
export function wrapStore(local) {
  raw = local;
  if (!enabled) return local;
  return {
    get kind() { return acct.user || snapshot().waiting ? "account" : local.kind; },
    load: () => local.load(),
    async saveGame(game) { await local.saveGame(game); touch("game:" + game.id); },
    async saveStats(stats) { await local.saveStats(stats); touch("stats"); },
    // What the engine saw in a game: on this device first, else from the account, so another device need not look again.
    looks: local.looks && (async (id) => {
      const here = await local.looks(id);
      if (here || !acct.user) return here;
      const there = await looksFromAccount(id);
      if (there) local.saveLooks(id, there).catch(() => {});
      return there || here;
    }),
    saveLooks: local.saveLooks && (async (id, text) => { await local.saveLooks(id, text); looksToAccount(id, text); }),
  };
}

// ------------------------------------------------------------ what the engine saw (table game_looks)
// About 3 KB of text a game. It has a table of its own, so the list of everything else an account holds stays short.
// Without that table (supabase/migrations/20261228000000_game_looks.sql not run yet) nothing is sent and nothing breaks.
const LOOKS_WAIT = 2500, LOOKS_ROWS = 20, LOOKS_MAX = 60000;
let looksOff = false, looksTimer = null, looksSent = null;
const looksQueue = new Map();
const noTable = (error) => Boolean(error) && (error.code === "PGRST205" || error.code === "42P01" || /game_looks/.test(error.message || ""));
async function looksFromAccount(id) {
  if (looksOff || !acct.user) return undefined;
  const uid = acct.user.id;
  try {
    const ask = client().then((c) => c.from("game_looks").select("looks").eq("user_id", uid).eq("game_id", id).maybeSingle());
    const answer = await Promise.race([ask, new Promise((resolve) => setTimeout(() => resolve(null), LOOKS_WAIT))]);       // a review does not wait longer for it
    if (!answer) return undefined;
    if (noTable(answer.error)) looksOff = true;
    return answer.data ? answer.data.looks : undefined;
  } catch (err) { return undefined; }
}
function looksToAccount(id, text) {
  if (looksOff || !acct.user || !text || text.length > LOOKS_MAX) return;
  looksQueue.set(id, text);
  if (!looksTimer) looksTimer = setTimeout(sendLooks, FLUSH_MS);
}
async function sendLooks() {
  looksTimer = null;
  if (looksOff || !acct.user) return looksQueue.clear();
  const uid = acct.user.id, rows = [...looksQueue].slice(0, LOOKS_ROWS);
  for (const [id] of rows) looksQueue.delete(id);
  try {
    const { error } = await (await client()).from("game_looks")
      .upsert(rows.map(([game_id, looks]) => ({ user_id: uid, game_id, looks })), { onConflict: "user_id,game_id" });
    if (noTable(error)) looksOff = true;
    else if (!error && looksSent) for (const [id] of rows) looksSent.add(id);
  } catch (err) { /* the next visit sends what is missing (catchUpLooks) */ }
  if (looksQueue.size && !looksOff && !looksTimer) looksTimer = setTimeout(sendLooks, 400);
}
/** Once a visit: what this device has seen and the account has not is sent, a little at a time. */
export async function catchUpLooks() {
  if (looksOff || !acct.user || !raw || !raw.looksIds || looksSent) return;
  const uid = acct.user.id, there = new Set();
  try {
    const c = await client();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await c.from("game_looks").select("game_id").eq("user_id", uid).order("game_id").range(from, from + 999);
      if (error) { if (noTable(error)) looksOff = true; return; }
      for (const row of data) there.add(row.game_id);
      if (data.length < 1000) break;
    }
    looksSent = there;
    const mine = new Set(hooks.games().map((g) => g.id));
    for (const id of await raw.looksIds()) {
      if (looksOff || !acct.user || acct.user.id !== uid) return;
      if (there.has(id) || looksQueue.has(id) || !mine.has(id)) continue;
      const text = await raw.looks(id);
      if (text) looksToAccount(id, text);
      while (looksQueue.size >= LOOKS_ROWS) await new Promise((resolve) => setTimeout(resolve, 500));
    }
  } catch (err) { /* another visit */ }
}

// ------------------------------------------------------------ the Supabase client
let clientPromise = null;
function client() {
  if (!enabled) return Promise.reject(new Error("Accounts are not switched on."));
  if (!clientPromise) {
    clientPromise = new Promise((resolve, reject) => {
      const begin = () => {
        try {
          const c = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
            auth: { storageKey: SESSION_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
          });
          // Supabase asks that nothing else of it is called from inside this callback.
          c.auth.onAuthStateChange((event, session) => { setTimeout(() => onAuth(event, session), 0); });
          resolve(c);
        } catch (err) { reject(err); }
      };
      if (window.supabase && window.supabase.createClient) return begin();
      const script = document.createElement("script");
      script.src = SDK;
      script.onload = begin;
      script.onerror = () => reject(new Error("The sign-in service could not be loaded. Check your connection and try again."));
      document.head.appendChild(script);
    });
    clientPromise.catch(() => { clientPromise = null; });
  }
  return clientPromise;
}

/** Someone has an account here: signed in, or remembered from before (also without a connection). */
export const known = () => !enabled || Boolean(acct.user) || hasStoredSession();

let settled = false, settle = null;
const firstSync = new Promise((resolve) => { settle = () => { settled = true; resolve(); }; });

// A page that opens signed in hears of the same person twice, each time as a new object: compare who it is.
const still = (user) => Boolean(acct.user) && acct.user.id === user.id;

async function onAuth(event, session) {
  if (event === "PASSWORD_RECOVERY") acct.recovery = true;
  const user = session ? session.user : null;
  const before = acct.user ? acct.user.id : null;
  acct.user = user;
  if (!user) {
    acct.username = ""; acct.profileKnown = false; acct.sync = "idle"; acct.syncError = "";
    settle();
    emit();
    return;
  }
  acct.gone = false;
  if (user.id !== before) {
    await adopt(user.id);
    if (!still(user)) return;
    emit();
    await Promise.all([loadProfile().then(emit), sync(settle)]);
    settle();
  } else emit();
  if (event === "PASSWORD_RECOVERY" && hooks && hooks.recovery) hooks.recovery();
}

/**
 * Start accounts. `h` is how this module reaches the app's data:
 *   games() / stats()     the live archive
 *   changed({games, stats, keys})   the account brought something new
 *   recovery()            someone arrived through a password-reset link
 */
export function init(h) {
  hooks = h;
  if (!enabled) return;
  meta = readMeta();
  watchLocalStorage();
  const returning = /[#&?](access_token|code|error_description|token_hash)=/.test(location.hash + location.search);
  // Visitors without an account do not load the sign-in library at all.
  if (hasStoredSession() || returning) client().catch((err) => { console.warn("Chess Coach account:", err.message); settle(); });
  else { if (meta) { meta = null; saveMeta(); } settle(); }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { flush(); saveMeta(); }
    else if (acct.user && Date.now() - acct.lastSync > RESYNC_MS) sync();
  });
  window.addEventListener("pagehide", () => { flush(); saveMeta(); });
  window.addEventListener("online", () => { if (acct.user) sync(); });
}

/** Resolves once a remembered sign-in has fetched the account's data, or after `ms`. */
export function ready(ms) {
  if (!enabled || settled || navigator.onLine === false) return Promise.resolve();
  return Promise.race([firstSync, new Promise((resolve) => setTimeout(resolve, ms))]);
}

// ------------------------------------------------------------ signing in and out
function friendly(error) {
  const text = String((error && (error.message || error.error_description)) || error || "");
  const code = error && error.code;
  if (/manual_linking_disabled|manual linking is disabled/i.test(text + code)) return "Connecting another account is not possible at the moment.";
  if (/provider is not enabled|provider_disabled/i.test(text + code)) return "Logging in this way is switched off at the moment.";
  if (/invalid login credentials/i.test(text)) return "That email and password do not match an account.";
  if (/already registered|already been registered|user_already_exists/i.test(text + code)) return "That email already has an account. Log in instead.";
  if (/email not confirmed/i.test(text)) return "Confirm your email first: open the link in the email you were sent.";
  if (/password should be at least|weak_password/i.test(text + code)) return `Choose a longer password, at least ${MIN_PASSWORD} characters.`;
  if (/unable to validate email|invalid format|email_address_invalid/i.test(text + code)) return "That does not look like an email address.";
  if (/signups? (are )?(not allowed|disabled)/i.test(text)) return "New accounts are switched off at the moment.";
  if (/email rate limit|over_email_send_rate_limit/i.test(text + code)) return "No more emails can be sent right now. Try again in an hour.";
  if (/you can only request this after/i.test(text)) return "An email was sent a moment ago. Wait a minute, then try again.";
  if (/error sending|email address not authorized|email_address_not_authorized/i.test(text + code)) return "The confirmation email could not be sent. Try again later.";
  if (/rate limit|too many/i.test(text)) return "Too many tries. Wait a minute and try again.";
  if (/failed to fetch|networkerror|load failed|fetch/i.test(text)) return "The account service could not be reached. Check your connection and try again.";
  return text || "Something went wrong. Try again.";
}
const fail = (error) => { throw new Error(friendly(error)); };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function needEmail(email) {
  if (!EMAIL.test(email)) throw new Error("Type your email address.");
}

export function checkUsername(name) {
  if (!USERNAME.test(name)) return "A username is 3 to 20 letters, digits, _ or -.";
  return "";
}

async function usernameTaken(c, name) {
  const { data, error } = await c.from("profiles").select("id").eq("username_lower", name.toLowerCase()).limit(1);
  if (error) fail(error);
  return data.length > 0 && !(acct.user && data[0].id === acct.user.id);
}

// Names that sound official are kept back by the database (reserved_names). It is asked first, so the form can say so;
// a database that does not know the question yet has no such names.
const RESERVED = (name) => new Error(`The username ${name} is reserved. Pick another.`);
async function notReserved(c, name) {
  let kept = false;
  try { kept = (await c.rpc("name_reserved", { name })).data === true; } catch (err) { /* saving the name says it too */ }
  if (kept) throw RESERVED(name);
}

/** Create an account. Resolves {confirm: true} when the email must be confirmed first. */
export async function signUp(email, password, username) {
  const bad = checkUsername(username);
  if (bad) throw new Error(bad);
  needEmail(email);
  if (password.length < MIN_PASSWORD) throw new Error(`Choose a longer password, at least ${MIN_PASSWORD} characters.`);
  const c = await client().catch(fail);
  await notReserved(c, username);
  if (await usernameTaken(c, username)) throw new Error(`The username ${username} is taken. Pick another.`);
  acct.wanted = username;
  const { data, error } = await c.auth.signUp({
    email, password,
    options: { data: { username }, emailRedirectTo: location.origin + "/" },
  }).catch((err) => ({ data: null, error: err }));
  if (error) { acct.wanted = ""; fail(error); }
  // With email confirmation on, an address that already has an account comes
  // back looking like a new one, only without identities.
  if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length && !data.session) {
    throw new Error("That email already has an account. Log in instead.");
  }
  return { confirm: !data.session };
}

export async function signIn(email, password) {
  needEmail(email);
  if (!password) throw new Error("Type your password.");
  const c = await client().catch(fail);
  const { error } = await c.auth.signInWithPassword({ email, password }).catch((err) => ({ error: err }));
  if (error) {
    if (error.code === "email_not_confirmed" || /email not confirmed/i.test(String(error.message))) throw Object.assign(new Error(friendly(error)), { unconfirmed: true });
    fail(error);
  }
}

// ------------------------------------------------------------ other services: Google, Discord and so on
let asking = null;
/** The services that are switched on in Supabase (Authentication, Sign In / Providers), so a new one needs no new version of the site. */
export function services() {
  if (!enabled) return Promise.resolve([]);
  if (!asking) {
    asking = fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then(({ external }) => {
        const on = Object.keys(external || {}).filter((id) => external[id] === true);
        try { localStorage.setItem(SERVICES_KEY, JSON.stringify(on)); } catch (err) { /* asked again next time */ }
        return on;
      });
    asking.catch(() => { asking = null; });
  }
  return asking.catch(() => servicesBefore());
}
/** The same as this browser heard it last time, so the buttons are there at once. */
export function servicesBefore() {
  try { const on = JSON.parse(localStorage.getItem(SERVICES_KEY)); return Array.isArray(on) ? on : []; } catch (err) { return []; }
}

// The page is left here. It comes back at the same address, `came` above.
async function goTo(id, link) {
  const c = await client().catch(fail);
  const options = { redirectTo: location.origin + location.pathname };
  if (id === "google") options.queryParams = { prompt: "select_account" };
  if (link) await flush();
  try { sessionStorage.setItem(WENT_KEY, JSON.stringify({ id, link })); } catch (err) { /* it comes back without a word about it */ }
  const { error } = await (link ? c.auth.linkIdentity({ provider: id, options }) : c.auth.signInWithOAuth({ provider: id, options })).catch((err) => ({ error: err }));
  if (!error) return;
  try { sessionStorage.removeItem(WENT_KEY); } catch (err) { /* fine */ }
  fail(error);
}
/** Log in with a service, or make an account with it. An account with the same confirmed email is the same account. */
export const continueWith = (id) => goTo(id, false);
/** Connect a service to the account you are logged in to. */
export const connect = (id) => goTo(id, true);

/** The ways into this account: [{provider, identity_id, …}]; "email" is one of them. */
export async function connections() {
  const c = await client().catch(fail);
  const { data, error } = await c.auth.getUserIdentities().catch((err) => ({ error: err }));
  if (error) fail(error);
  return data.identities;
}
export async function disconnect(identity) {
  const c = await client().catch(fail);
  const { error } = await c.auth.unlinkIdentity(identity).catch((err) => ({ error: err }));
  if (error) fail(error);
}

/** Send the email with the confirmation link once more. */
export async function resendConfirmation(email) {
  needEmail(email);
  const c = await client().catch(fail);
  const { error } = await c.auth.resend({ type: "signup", email, options: { emailRedirectTo: location.origin + "/" } }).catch((err) => ({ error: err }));
  if (error) fail(error);
}

// A link from an email that no longer works brings its reason along in the address (#error_code=otp_expired).
/** True when this page was opened with such a link. */
export const badLink = /[#&?]error_(code|description)=/.test(location.hash + location.search);

/** Calls one of the account's SQL functions (the Stats page's stats_* functions). */
export async function rpc(name, args) {
  if (!enabled || !acct.user) throw new Error("Not signed in.");
  const c = await client();
  const { data, error } = await c.rpc(name, args || {});
  if (error) throw error;
  return data;
}

/** The signed-in person's access token, for the site's own server functions (the AI coach). */
export async function accessToken() {
  if (!enabled || !acct.user) return "";
  try {
    const c = await client();
    const { data } = await c.auth.getSession();
    return data && data.session ? data.session.access_token : "";
  } catch (err) { return ""; }
}

/** Log out on this device. The games and progress stay in this browser. */
/** Log out on this device. It always works, also without a connection or when the server refuses. The games stay here. */
export async function signOut() {
  const wait = (job, ms) => Promise.race([Promise.resolve(job).catch(() => {}), new Promise((resolve) => setTimeout(resolve, ms))]);
  await wait(flush(), 4000);
  await wait(client().then((c) => c.auth.signOut({ scope: "local" })), 4000);
  try { localStorage.removeItem(SESSION_KEY); } catch (err) { /* nothing was remembered */ }
  meta = null; saveMeta();
  acct.recovery = false;
  if (acct.user) await onAuth("SIGNED_OUT", null);
}

// The account was deleted somewhere else while this device was still logged in: saving to it fails because its person
// is not there any more (foreign key, 23503). Log out and say so (snapshot().gone). The next account made here takes
// this device's games along, as after "Delete my account".
const GONE = "This account does not exist any more. Your games are still on this device.";
const isGone = (error) => Boolean(error) && error.code === "23503";
async function gone(user) {
  if (!still(user)) return;
  acct.gone = true;
  disown();
  await signOut();
}
function disown() { try { localStorage.removeItem(OWNER_KEY); } catch (err) { /* fine */ } }

export async function sendReset(email) {
  needEmail(email);
  const c = await client().catch(fail);
  const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/" })
    .catch((err) => ({ error: err }));
  if (error) fail(error);
}

export async function changePassword(password) {
  if (password.length < MIN_PASSWORD) throw new Error(`Choose a longer password, at least ${MIN_PASSWORD} characters.`);
  const c = await client().catch(fail);
  const { error } = await c.auth.updateUser({ password }).catch((err) => ({ error: err }));
  if (error) fail(error);
  acct.recovery = false;
  emit();
}

/** Remove the account with everything saved to it. This device keeps its own copy. */
export async function deleteAccount() {
  const c = await client().catch(fail);
  const { error } = await c.rpc("delete_my_account");
  if (error) fail(error);
  disown();
  await c.auth.signOut({ scope: "local" }).catch(() => {});
  meta = null; saveMeta();
}

// ------------------------------------------------------------ the username
async function loadProfile() {
  const user = acct.user;
  if (!user) return;
  try {
    const c = await client();
    const { data, error } = await c.from("profiles").select("username").eq("id", user.id).limit(1);
    if (error) throw error;
    if (!still(user)) return;
    if (data.length) acct.username = data[0].username;
    else {
      // A new account: claim the name from the sign-up form.
      const wanted = acct.wanted || (user.user_metadata && user.user_metadata.username) || "";
      acct.username = "";
      if (USERNAME.test(wanted)) {
        const made = await c.from("profiles").insert({ id: user.id, username: wanted });
        if (!made.error) acct.username = wanted;
        else if (made.error.code === "23505") {          // another tab with the same login was first: then the name is there
          const again = await c.from("profiles").select("username").eq("id", user.id).limit(1);
          if (!still(user)) return;
          if (again.data && again.data.length) acct.username = again.data[0].username;
        } else if (isGone(made.error)) return void await gone(user);
      }
    }
    acct.wanted = "";
    acct.profileKnown = true;
    if (meta && acct.username) { meta.username = acct.username; saveMetaSoon(); }
  } catch (err) {
    console.warn("Chess Coach account: the username could not be read.", err && err.message);
  }
}

/** Choose or change the username. */
export async function setUsername(name) {
  const bad = checkUsername(name);
  if (bad) throw new Error(bad);
  if (!acct.user) throw new Error("Log in first.");
  const c = await client().catch(fail);
  // Ask the account, not this page, if there is a name already: another tab may have made it, or looking it up failed.
  // Only then does "already there" always mean that someone else has the name.
  const change = () => c.from("profiles").update({ username: name }).eq("id", acct.user.id).select("username");
  let { data, error } = await change();
  if (!error && !data.length) {
    ({ error } = await c.from("profiles").insert({ id: acct.user.id, username: name }));
    if (error && error.code === "23505" && /profiles_pkey/.test(error.message)) ({ error } = await change());
  }
  if (error) {
    if (error.code === "23505") throw new Error(`The username ${name} is taken. Pick another.`);
    if (isGone(error)) { await gone(acct.user); throw new Error(GONE); }
    if (error.code === "23514" && /reserved/.test(error.message)) throw RESERVED(name);
    fail(error);
  }
  acct.username = name; acct.profileKnown = true;
  if (meta) { meta.username = name; saveMetaSoon(); }
  emit();
}

// ------------------------------------------------------------ reading and writing this device's copy
const gamesById = () => new Map(hooks.games().map((g) => [g.id, g]));

function localKeys() {
  const keys = new Set(["stats"]);
  for (const g of hooks.games()) keys.add("game:" + g.id);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (watched(k)) keys.add("ls:" + k);
    }
  } catch (err) { /* no settings to send */ }
  return keys;
}

function localValue(key, byId) {
  if (key === "stats") return hooks.stats();
  if (key.startsWith("game:")) return byId.get(key.slice(5));
  let v = null;
  try { v = localStorage.getItem(key.slice(3)); } catch (err) { /* treated as absent */ }
  return v === null ? undefined : { v };
}

// Replace what an object holds without replacing the object: a puzzle that is
// open keeps pointing at the same game and the same mistake.
function refill(target, source) {
  for (const k of Object.keys(target)) if (!(k in source)) delete target[k];
  Object.assign(target, source);
  return target;
}

async function applyLocal(key, value, changed, byId) {
  if (key === "stats") {
    if (!value || typeof value !== "object") return;
    refill(hooks.stats(), value);
    await raw.saveStats(hooks.stats()).catch(() => {});
    changed.stats = true;
  } else if (key.startsWith("game:")) {
    if (!value || typeof value !== "object" || value.id !== key.slice(5) || !Array.isArray(value.mistakes)) return;
    const mine = byId.get(value.id);
    if (mine) {
      const old = new Map((mine.mistakes || []).map((m) => [m.id, m]));
      const mistakes = value.mistakes.map((m) => (old.has(m.id) ? refill(old.get(m.id), m) : m));
      refill(mine, value);
      mine.mistakes = mistakes;
    } else { hooks.games().push(value); byId.set(value.id, value); }
    await raw.saveGame(byId.get(value.id)).catch(() => {});
    changed.games += 1;
  } else if (key.startsWith("ls:") && watched(key.slice(3))) {
    try {
      if (value && typeof value.v === "string") store.set.call(localStorage, key.slice(3), value.v);
      else store.remove.call(localStorage, key.slice(3));
    } catch (err) { /* a full browser store keeps its old value */ }
    changed.keys.push(key.slice(3));
  }
}

// ------------------------------------------------------------ when both sides changed
function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => same(a[k], b[k]));
}

// A puzzle further along its review boxes is the one that was practised more.
function mergeMistake(a, b) {
  const ahead = (a.box || 0) !== (b.box || 0) ? ((a.box || 0) > (b.box || 0) ? a : b) : (String(a.due) >= String(b.due) ? a : b);
  const out = Object.assign({}, ahead === a ? b : a, ahead);
  if (a.fav || b.fav) out.fav = true;
  return out;
}

function mergeGame(mine, theirs) {
  const out = Object.assign({}, theirs, mine);
  const other = new Map((theirs.mistakes || []).map((m) => [m.id, m]));
  out.mistakes = (mine.mistakes || []).map((m) => (other.has(m.id) ? mergeMistake(m, other.get(m.id)) : m));
  return out;
}

function mergeStats(mine, theirs) {
  const out = Object.assign({}, theirs, mine);
  out.attempts = Math.max(mine.attempts || 0, theirs.attempts || 0);
  out.correct = Math.max(mine.correct || 0, theirs.correct || 0);
  out.player = mine.player || theirs.player || "";
  if (Array.isArray(mine.seen) || Array.isArray(theirs.seen)) out.seen = [...new Set([...(theirs.seen || []), ...(mine.seen || [])])];
  return out;
}

// A setting or a progress list. Lists are joined; a single value takes the
// account's on a device that signs in for the first time, else the newer one here.
function mergeEntry(mine, theirs, firstTime) {
  if (!theirs || typeof theirs.v !== "string") return mine;
  if (!mine) return theirs;
  let a, b;
  try { a = JSON.parse(mine.v); b = JSON.parse(theirs.v); } catch (err) { return firstTime ? theirs : mine; }
  const plain = (x) => x && typeof x === "object" && !Array.isArray(x);
  // Woodpecker rounds: the device that is further on in the newer set counts (an older set never comes back).
  if (plain(a) && plain(b) && Array.isArray(a.rounds) && Array.isArray(b.rounds)) {
    const far = (x) => parseInt(x.set, 36) * 1e5 + x.rounds.reduce((n, r) => n + r.marks.length, 0);
    return far(b) > far(a) ? theirs : mine;
  }
  if (plain(a) && plain(b)) return { v: JSON.stringify(Object.assign({}, b, a)) };
  if (Array.isArray(a) && Array.isArray(b)) {
    const id = (x) => (x && typeof x === "object" && "id" in x ? "id:" + x.id : JSON.stringify(x));
    const seen = new Set(a.map(id));
    return { v: JSON.stringify([...a, ...b.filter((x) => !seen.has(id(x)))]) };
  }
  return firstTime ? theirs : mine;
}

function merge(key, mine, theirs, firstTime) {
  if (theirs === null || theirs === undefined) return mine;
  if (key === "stats") return mergeStats(mine, theirs);
  if (key.startsWith("game:")) return mergeGame(mine, theirs);
  return mergeEntry(mine, theirs, firstTime);
}

// ------------------------------------------------------------ talking to the account
async function fetchIndex(c, uid) {
  const index = new Map();
  for (let from = 0; ;) {
    const { data, error, count } = await c.from("user_data").select("key,t", { count: "exact" })
      .eq("user_id", uid).order("key").range(from, from + 999);
    if (error) throw error;
    for (const row of data) index.set(row.key, Number(row.t));
    from += data.length;
    if (!data.length || (typeof count === "number" ? from >= count : data.length < 1000)) break;
  }
  return index;
}

async function fetchValues(c, uid, keys) {
  const rows = new Map();
  if (!keys.length) return rows;
  if (keys.length <= 8) {
    const found = await Promise.all(keys.map((key) =>
      c.from("user_data").select("key,value,t").eq("user_id", uid).eq("key", key).limit(1)));
    for (const { data, error } of found) {
      if (error) throw error;
      if (data.length) rows.set(data[0].key, { value: data[0].value, t: Number(data[0].t) });
    }
    return rows;
  }
  const wanted = new Set(keys);
  for (let from = 0; ;) {
    const { data, error, count } = await c.from("user_data").select("key,value,t", { count: "exact" })
      .eq("user_id", uid).order("key").range(from, from + 99);
    if (error) throw error;
    for (const row of data) if (wanted.has(row.key)) rows.set(row.key, { value: row.value, t: Number(row.t) });
    from += data.length;
    if (!data.length || (typeof count === "number" ? from >= count : data.length < 100)) break;
  }
  return rows;
}

async function push(c, uid, keys) {
  const byId = gamesById();
  let batch = [], size = 0;
  const send = async () => {
    if (!batch.length) return;
    const rows = batch; batch = []; size = 0;
    const { error } = await c.from("user_data")
      .upsert(rows.map((r) => ({ user_id: uid, key: r.key, value: r.value, t: r.t })), { onConflict: "user_id,key" });
    if (error) throw error;
    if (!meta || meta.uid !== uid) return;
    for (const r of rows) {
      meta.base[r.key] = r.t;
      if (meta.dirty[r.key] === r.t) delete meta.dirty[r.key];   // unless it changed again meanwhile
    }
    saveMetaSoon();
  };
  for (const key of keys) {
    if (!meta || meta.uid !== uid) return;
    const value = localValue(key, byId);
    if (value === undefined && !key.startsWith("ls:")) { delete meta.dirty[key]; continue; }
    const json = JSON.stringify(value === undefined ? null : value);
    if (json.length > MAX_VALUE) { delete meta.dirty[key]; continue; }
    const t = meta.dirty[key] || (meta.dirty[key] = Math.max(Date.now(), (meta.base[key] || 0) + 1));
    batch.push({ key, value: JSON.parse(json), t });
    size += json.length;
    if (batch.length >= 25 || size > 300000) await send();
  }
  await send();
}

// One job talks to the account at a time.
let chain = Promise.resolve();
const queued = (job) => { const run = chain.then(job, job); chain = run.catch(() => {}); return run; };

let flushTimer = null;
function scheduleFlush() {
  if (!acct.user || flushTimer) return;
  flushTimer = setTimeout(() => { flushTimer = null; flush(); }, FLUSH_MS);
}

/** Send what changed on this device since the last send. */
function flush() {
  clearTimeout(flushTimer); flushTimer = null;
  if (!acct.user || !meta || !Object.keys(meta.dirty).length) return Promise.resolve();
  const uid = acct.user.id;
  return queued(async () => {
    if (!meta || meta.uid !== uid) return;
    try {
      await push(await client(), uid, Object.keys(meta.dirty));
      if (acct.sync === "error") { acct.sync = "idle"; acct.syncError = ""; emit(); }
    } catch (err) {
      acct.sync = "error"; acct.syncError = friendly(err); emit();
      if (isGone(err) && acct.user) gone(acct.user);
    }
  });
}

/**
 * Compare this device with the account, key by key, and bring both up to date.
 * Resolves what the account brought here: {games, stats, keys, sent}.
 */
export function sync(pulled = () => {}) {            // pulled: this device has what the account had, and only sends its own now
  if (!acct.user) return Promise.resolve(null);
  const uid = acct.user.id;
  return queued(async () => {
    if (!acct.user || acct.user.id !== uid || !meta || meta.uid !== uid) return null;
    acct.sync = "syncing"; acct.syncError = ""; emit();
    const changed = { games: 0, stats: false, keys: [], sent: 0 };
    let told = false;
    const tell = () => {
      if (told || !hooks.changed || !(changed.games || changed.stats || changed.keys.length)) return;
      told = true;
      try { hooks.changed(changed); } catch (err) { console.warn("Account change:", err); }
    };
    try {
      const c = await client();
      const remote = await fetchIndex(c, uid);
      const local = localKeys();
      const pulls = [], pushes = [], conflicts = [];
      for (const key of new Set([...local, ...remote.keys(), ...Object.keys(meta.base), ...Object.keys(meta.dirty)])) {
        const r = remote.get(key), b = meta.base[key], d = meta.dirty[key], has = local.has(key);
        if (r === undefined) {
          if (has) pushes.push(key);
          else { delete meta.base[key]; delete meta.dirty[key]; }
        } else if (r === b) {
          if (d !== undefined) pushes.push(key);
          else if (!has && !key.startsWith("ls:")) pulls.push(key);
        } else if (!has) pulls.push(key);
        else if (d === undefined && b !== undefined) pulls.push(key);
        else conflicts.push(key);
      }
      const rows = await fetchValues(c, uid, [...pulls, ...conflicts]);
      const byId = gamesById();
      for (const key of pulls) {
        const row = rows.get(key);
        if (!row) continue;
        if (meta.dirty[key] !== undefined) { conflicts.push(key); continue; }       // changed here while the answer was on its way
        await applyLocal(key, row.value, changed, byId);
        meta.base[key] = row.t; delete meta.dirty[key];
      }
      for (const key of conflicts) {
        const row = rows.get(key);
        if (!row) { pushes.push(key); continue; }
        const mine = localValue(key, byId);
        const merged = merge(key, mine, row.value, meta.base[key] === undefined);
        if (!same(merged, mine)) await applyLocal(key, merged, changed, byId);
        meta.base[key] = row.t;
        if (same(merged, row.value)) delete meta.dirty[key];
        else { meta.dirty[key] = Math.max(Date.now(), row.t + 1); pushes.push(key); }
      }
      saveMetaSoon();
      tell();
      pulled();
      await push(c, uid, pushes);
      changed.sent = pushes.length;
      acct.sync = "idle"; acct.lastSync = Date.now(); acct.last = changed;
    } catch (err) {
      console.warn("Chess Coach account sync:", err && err.message ? err.message : err);
      acct.sync = "error"; acct.syncError = friendly(err);
      if (isGone(err) && acct.user) gone(acct.user);
    }
    emit();
    tell();
    return changed;
  });
}
