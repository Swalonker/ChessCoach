// The account page: create an account, log in, choose a username, and see what
// is saved. All the work is in account.js; this file only draws.
//
// showAccount({view, setNav, toast, gameCount}) draws the page into `view` and
// keeps it up to date while it is showing.

import * as account from "./account.js?v=2026123131m";
import { LEVELS, strength } from "./passwords.js?v=2026123131m";
import { drawConnected, serviceButtons, whyNot } from "./connected.js?v=2026123131m";
import { aboutCard, smallFace, wireCard } from "./aboutyou.js?v=2026123131m";

function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

let stop = null;       // stops listening when another page is shown
let mode = "login";    // login | create | reset | check
let note = "";         // a line shown once above the form, such as "Check your email"
let mail = "";         // the email typed so far: it stays when you go from one form to the other
let unsure = null;     // {email, password, sent}: an account whose email is not confirmed yet (mode "check")
const WAIT = 60;       // seconds between two emails; Supabase refuses a second one sooner

const field = (id, label, attrs, hint = "") => `<label class="field" for="${id}">${label}
    <input id="${id}" ${attrs}>${hint ? `<small>${hint}</small>` : ""}</label>`;

const NAME = `type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" required`;
const EMAIL = `type="email" autocomplete="email" autocapitalize="none" spellcheck="false" inputmode="email" required`;
const pass = (kind) => `type="password" autocomplete="${kind}" minlength="${account.MIN_PASSWORD}" required`;

// A password you choose is typed twice: a slip would lock you out.
// The bar under the first one shows how strong it is, while you type.
const METER = `<span class="acct-strength" data-level="0"><i></i><i></i><i></i></span><span class="acct-level" role="status">At least ${account.MIN_PASSWORD} characters.</span>`;
const twice = (label) => field("acct-password", label, `${pass("new-password")} data-strength`, METER)
  + field("acct-repeat", `Confirm your ${label.toLowerCase()}`, pass("new-password"));
function sameTwice({ password, repeat }) {
  if (password !== repeat) throw new Error(repeat ? "The two passwords are not the same." : "Type your password a second time to confirm it.");
}

function measure(input) {
  const form = input.form, level = strength(input.value, [form.querySelector("#acct-username"), form.querySelector("#acct-email")]
    .map((el) => (el ? el.value.split("@")[0] : "")).concat(account.snapshot().username));
  form.querySelector(".acct-strength").dataset.level = level;
  form.querySelector(".acct-level").textContent = !level ? `At least ${account.MIN_PASSWORD} characters.`
    : `${LEVELS[level]} strength${level < 3 ? ". Longer is stronger." : ""}`;
}
document.addEventListener("input", (event) => {
  const form = event.target.form, input = form && form.querySelector("[data-strength]");
  if (input) measure(input);                      // also when the name changes: a password with your name in it is weak
});

function ago(ms) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/** Run a form's action with its button showing that it is busy; errors go under the form. */
function submit(form, busy, action) {
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]"), error = form.querySelector(".form-error");
    const label = button.textContent;
    button.disabled = true; button.textContent = busy;
    error.hidden = true;
    try {
      await action(Object.fromEntries([...form.querySelectorAll("input")].map((i) => [i.id.replace("acct-", ""), i.value])));
    } catch (err) {
      error.textContent = err && err.message ? err.message : "Something went wrong. Try again.";
      error.hidden = false;
    }
    if (button.isConnected) { button.disabled = false; button.textContent = label; }
  };
}

export function showAccount(deps) {
  const { view, setNav } = deps;
  setNav("account");
  const page = document.createElement("div");
  page.className = "account";
  view.innerHTML = "";
  view.appendChild(page);
  drawAccount(page, deps, unsure ? "check" : mode === "check" ? "login" : mode);
}

/** The forms in a box of their own, not on the account page: `start` is "create" or "login", `say` a line above the form. */
export function drawAccount(page, { toast, gameCount }, start, say = "") {
  if (stop) stop();
  mode = start;
  note = say;
  const back = account.cameBack(false);
  if (back && back.error) note = whyNot(back);

  let drawn = "", person = "";
  const draw = (snap) => {
    if (!page.isConnected) { if (stop) stop(); stop = null; return; }
    // Typing is never interrupted: the page is redrawn only when what it shows changes.
    const key = JSON.stringify([snap.signedIn, snap.needsUsername, snap.username, snap.recovery, snap.waiting,
      snap.sync, snap.syncError, snap.lastSync, mode, note]);
    if (key === drawn) return;
    drawn = key;
    // The same person, saved once more: only the lines about saving change. A form that is open or half filled in stays.
    const now = JSON.stringify([snap.signedIn, snap.needsUsername, snap.username, snap.email, snap.recovery, snap.waiting]);
    const state = now === person && page.querySelector(".acct-state");
    person = now;
    if (state) { state.innerHTML = savedLines(snap, gameCount()); return; }
    if (snap.signedIn) { mode = "login"; unsure = null; }     // after logging out, the page offers to log in again
    if (snap.waiting) page.innerHTML = `<div class="card"><p class="muted">Loading your account…</p></div>`;
    else if (snap.signedIn && snap.recovery) newPassword(page, toast);
    else if (snap.signedIn && snap.needsUsername) chooseName(page, snap, toast);
    else if (snap.signedIn) signedIn(page, snap, toast, gameCount, () => { drawn = ""; draw(account.snapshot()); });
    else signedOut(page, gameCount, () => { drawn = ""; draw(account.snapshot()); });
  };
  stop = account.subscribe(draw);
  draw(account.snapshot());
}

// ------------------------------------------------------------ not signed in
function keepMail(page) {
  const input = page.querySelector("#acct-email");
  input.value = mail;
  input.oninput = () => { mail = input.value; };
}

function signedOut(page, gameCount, redraw) {
  const games = gameCount();
  const keep = games && account.keepsLocalGames()
    ? `The ${games} game${games === 1 ? "" : "s"} and the progress in this browser go into your new account.`
    : games
      ? "A new account starts empty. The games in this browser belong to the account that was logged in here before."
      : "Your games, puzzles and progress are saved to it and follow you to your phone and your computer.";
  const tabs = `<div class="acct-tabs" role="tablist">
      <button type="button" role="tab" data-mode="login" aria-selected="${mode !== "create"}">Log in</button>
      <button type="button" role="tab" data-mode="create" aria-selected="${mode === "create"}">Create account</button>
    </div>`;
  if (!note && account.snapshot().gone) note = "This account does not exist any more, so you are logged out. Your games are still on this device.";
  const noteLine = note ? `<p class="acct-note" role="status">${esc(note)}</p>` : "";

  if (mode === "check" && unsure) return checkInbox(page, redraw);

  if (mode === "reset") {
    page.innerHTML = `<div class="card"><p class="eyebrow">Your account</p>
      <h2>Forgot your password?</h2>
      <p class="muted">Type the email of your account. You get a link to choose a new password.</p>
      <form novalidate>${noteLine}
        ${field("acct-email", "Email", EMAIL)}
        <p class="form-error" role="alert" hidden></p>
        <button class="btn" type="submit">Send the link</button>
        <button class="btn secondary" type="button" id="acct-back">Back to log in</button>
      </form></div>`;
    keepMail(page);
    document.getElementById("acct-back").onclick = () => { mode = "login"; note = ""; redraw(); };
    submit(page.querySelector("form"), "Sending…", async ({ email }) => {
      await account.sendReset(email.trim());
      mode = "login"; note = "If that email has an account, a link is on its way. Open it on this device.";
      redraw();
    });
    return;
  }

  if (mode === "create") {
    page.innerHTML = `<div class="card"><p class="eyebrow">Your account</p>
      <h2>Create your account</h2>
      <p class="muted${games ? "" : " known"}">${esc(keep)}</p>
      ${tabs}
      <form novalidate>${noteLine}<div class="svc-slot"></div>
        ${field("acct-username", "Username", NAME, "Letters, digits, _ or -. Other players see it.")}
        ${field("acct-email", "Email", EMAIL, "Only used to log in. Nobody else sees it.")}
        ${twice("Password")}
        <p class="form-error" role="alert" hidden></p>
        <button class="btn" type="submit">Create account</button>
      </form></div>`;
    submit(page.querySelector("form"), "Creating your account…", async ({ username, email, password, repeat }) => {
      sameTwice({ password, repeat });
      const made = await account.signUp(email.trim(), password, username.trim());
      if (made.confirm) {
        unsure = { email: email.trim(), password, sent: Date.now() };
        mode = "check"; note = "";
        redraw();
      }
    });
  } else {
    page.innerHTML = `<div class="card"><p class="eyebrow">Your account</p>
      <h2>Log in</h2>
      <p class="muted known">Your games, puzzles and progress follow you to every device you log in on.</p>
      ${tabs}
      <form novalidate>${noteLine}<div class="svc-slot"></div>
        ${field("acct-email", "Email", EMAIL)}
        ${field("acct-password", "Password", pass("current-password"))}
        <p class="form-error" role="alert" hidden></p>
        <button class="btn" type="submit">Log in</button>
        ${account.canResetPassword ? `<button class="btn secondary" type="button" id="acct-forgot">Forgot your password?</button>` : ""}
      </form></div>`;
    submit(page.querySelector("form"), "Logging in…", async ({ email, password }) => {
      try { await account.signIn(email.trim(), password); } catch (err) {
        if (!err.unconfirmed) throw err;
        unsure = { email: email.trim(), password, sent: 0 };
        mode = "check"; note = "";
        redraw();
      }
    });
    const forgot = document.getElementById("acct-forgot");
    if (forgot) forgot.onclick = () => { mode = "reset"; note = ""; redraw(); };
  }
  keepMail(page);
  serviceButtons(page.querySelector(".svc-slot"), page.querySelector(".form-error"));
  for (const tab of page.querySelectorAll(".acct-tabs button")) {
    tab.onclick = () => { mode = tab.dataset.mode; note = ""; redraw(); };
  }
}

// The account is made and waits for the link in the email. Opened in this browser, the link logs in here too
// (Supabase tells the other tabs); opened somewhere else, "I opened the link" does it.
function checkInbox(page, redraw) {
  const { email, password } = unsure;
  page.innerHTML = `<div class="card acct-check"><p class="eyebrow">Your account</p>
    <svg class="acct-mail" viewBox="0 0 64 48" aria-hidden="true"><rect x="2" y="2" width="60" height="44" rx="5"/><path d="M4 6l28 22L60 6"/></svg>
    <h2>Check your inbox</h2>
    <p class="muted">Open the link we sent to <strong>${esc(email)}</strong>. Not there? Look in your spam folder.</p>
    <form novalidate>
      <p class="form-error" role="alert" hidden></p>
      <button class="btn" type="submit">I opened the link</button>
      <button class="btn secondary" type="button" id="acct-resend">Send it again</button>
      <button class="btn quiet" type="button" id="acct-other">Use another email</button>
    </form></div>`;
  const form = page.querySelector("form"), again = page.querySelector("#acct-resend"), error = page.querySelector(".form-error");
  submit(form, "Logging in…", async () => {
    try { await account.signIn(email, password); } catch (err) {
      throw err.unconfirmed ? new Error("Your email is not confirmed yet. Open the link in the email first.") : err;
    }
  });
  const count = () => {
    if (!again.isConnected) return;
    const left = unsure ? Math.ceil(WAIT - (Date.now() - unsure.sent) / 1000) : 0;
    again.disabled = left > 0;
    again.textContent = left > 0 ? `Send it again in ${left} s` : "Send it again";
    if (left > 0) setTimeout(count, 1000);
  };
  count();
  again.onclick = async () => {
    again.disabled = true;
    error.hidden = true;
    try { await account.resendConfirmation(email); if (unsure) unsure.sent = Date.now(); } catch (err) { error.textContent = err.message; error.hidden = false; }
    count();
  };
  page.querySelector("#acct-other").onclick = () => { unsure = null; mail = ""; mode = "create"; redraw(); };
}

// ------------------------------------------------------------ signed in
function chooseName(page, snap, toast) {
  page.innerHTML = `<div class="card"><p class="eyebrow">Your account</p>
    <h2>Choose your username</h2>
    <p class="muted">You are logged in as ${esc(snap.email)}. Pick the name other players will see.</p>
    <form novalidate>
      ${field("acct-username", "Username", NAME, "3 to 20 letters, digits, _ or -.")}
      <p class="form-error" role="alert" hidden></p>
      <button class="btn" type="submit">Save username</button>
      <button class="btn quiet" type="button" id="acct-out">Log out</button>
    </form></div>`;
  page.querySelector("#acct-out").onclick = (event) => { event.currentTarget.disabled = true; account.signOut(); };
  submit(page.querySelector("form"), "Saving…", async ({ username }) => {
    await account.setUsername(username.trim());
    toast(`You are ${username.trim()} now.`);
  });
}

function newPassword(page, toast) {
  page.innerHTML = `<div class="card"><p class="eyebrow">Your account</p>
    <h2>Choose a new password</h2>
    <form novalidate>
      ${twice("New password")}
      <p class="form-error" role="alert" hidden></p>
      <button class="btn" type="submit">Save password</button>
    </form></div>`;
  submit(page.querySelector("form"), "Saving…", async ({ password, repeat }) => {
    sameTwice({ password, repeat });
    await account.changePassword(password);
    toast("Your new password is saved.");
  });
}

/** What is saved, and since when: the only part of the page that changes by itself. */
function savedLines(snap, games) {
  let status;
  if (snap.sync === "syncing") status = `<p class="acct-sync busy" role="status"><i></i>Saving to your account…</p>`;
  else if (snap.sync === "error") status = `<p class="acct-sync bad" role="status"><i></i>Not saved to your account yet. ${esc(snap.syncError)}</p>`;
  else status = `<p class="acct-sync ok" role="status"><i></i>Everything is saved to your account${snap.lastSync ? ` · checked ${esc(ago(snap.lastSync))}` : ""}.</p>`;
  return `${status}
      <p class="muted">${games ? `${games} game${games === 1 ? "" : "s"} with ${games === 1 ? "its" : "their"} puzzles,` : "Your games and puzzles,"}
        your progress, your bots and your options follow you to every device you log in on.</p>`;
}

function signedIn(page, snap, toast, gameCount, redraw) {
  page.innerHTML = `${aboutCard()}
    <div class="card"><p class="eyebrow">Your account</p>
      <h2>${esc(snap.username || "Your account")}</h2>
      <p class="muted">Logged in as ${esc(snap.email)}.</p>
      <div class="acct-state">${savedLines(snap, gameCount())}</div>
      <div class="pair">
        <button class="btn quiet" id="acct-sync">Check now</button>
        <button class="btn secondary" id="acct-out">Log out</button>
      </div>
    </div>
    <div class="svc-host"></div>
    <details class="card acct-more"><summary>Change username or password</summary>
      <form novalidate id="acct-name-form">
        ${field("acct-username", "Username", `${NAME} value="${esc(snap.username)}"`, "3 to 20 letters, digits, _ or -.")}
        <p class="form-error" role="alert" hidden></p>
        <button class="btn quiet" type="submit">Save username</button>
      </form>
      <form novalidate id="acct-pass-form">
        ${twice("New password")}
        <p class="form-error" role="alert" hidden></p>
        <button class="btn quiet" type="submit">Save password</button>
      </form>
    </details>
    <details class="card acct-more"><summary>Delete my account</summary>
      <p class="muted">This removes your login, your username and everything saved to the account. It cannot be undone.
        The games in this browser stay here.</p>
      <form novalidate id="acct-delete-form">
        ${field("acct-confirm", `Type <strong>${esc(snap.username || "delete")}</strong> to confirm`, `type="text" autocomplete="off" autocapitalize="none" spellcheck="false"`)}
        <p class="form-error" role="alert" hidden></p>
        <button class="btn danger" type="submit">Delete my account for good</button>
      </form>
    </details>`;

  wireCard(page);
  drawConnected(page.querySelector(".svc-host"), toast);
  document.getElementById("acct-sync").onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    await account.sync();
    button.disabled = false;
    redraw();
  };
  document.getElementById("acct-out").onclick = async (event) => {
    event.currentTarget.disabled = true;
    try { await account.signOut(); toast("You are logged out. Your games stay in this browser."); }
    catch (err) { toast(err.message, true); redraw(); }
  };
  submit(document.getElementById("acct-name-form"), "Saving…", async ({ username }) => {
    await account.setUsername(username.trim());
    toast(`You are ${username.trim()} now.`);
  });
  submit(document.getElementById("acct-pass-form"), "Saving…", async ({ password, repeat }) => {
    sameTwice({ password, repeat });
    await account.changePassword(password);
    document.getElementById("acct-pass-form").reset();
    measure(document.querySelector("#acct-pass-form [data-strength]"));
    toast("Your new password is saved.");
  });
  submit(document.getElementById("acct-delete-form"), "Deleting…", async ({ confirm }) => {
    if (confirm.trim().toLowerCase() !== (snap.username || "delete").toLowerCase()) throw new Error("That is not the same. Nothing was deleted.");
    await account.deleteAccount();
    toast("Your account is deleted.");
  });
}

// ------------------------------------------------------------ the button in the header
/** Put the account button beside Options and keep its label up to date. */
export function mountAccountButton(open) {
  const options = document.getElementById("options-button"), there = document.getElementById("account-button");
  if (!account.enabled) return there && there.remove();
  if (!options || (there && there.onclick)) return;
  const button = there || document.createElement("button");     // first.js puts it there on a first visit
  button.id = "account-button";
  button.className = "options-button account-button";
  button.onclick = () => open(account.snapshot());
  if (!there) options.parentNode.insertBefore(button, options);
  const label = (snap) => {
    const known = snap.signedIn || snap.waiting, name = known ? (snap.username || "Account") : "Log in";
    const pic = known && snap.sync !== "error" ? smallFace() : "";
    button.innerHTML = `${pic || `<span class="acct-dot${known ? (snap.sync === "error" ? " bad" : " on") : ""}" aria-hidden="true"></span>`}<span class="acct-name">${esc(name)}</span>`;
    button.setAttribute("aria-label", known ? `Your account: ${name}` : "Log in or create an account");
    button.classList.toggle("attention", snap.signedIn && snap.needsUsername);
  };
  account.subscribe(label);
  addEventListener("about-you", () => label(account.snapshot()));
  label(account.snapshot());
}
