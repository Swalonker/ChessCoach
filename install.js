// e4c5 as an app: on a phone's home screen or in a window of its own on a computer.
//
// The browser needs manifest.webmanifest and sw.js for it. This file is the way in: one entry in
// the Options menu and, on a phone, one card on the home page that stays away once it is closed.
//
// Chrome, Edge and Samsung Internet hand over their own question (beforeinstallprompt, which
// index.html keeps in window.e4c5Install, because it can come before the app). An iPhone has no
// such thing: there the button shows the steps. Where neither works, there is no button.

const CLOSED = "chess-coach.install-closed";
const agent = navigator.userAgent;
const iphone = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
const android = /Android/.test(agent);
// The browser inside another app (a link opened in LinkedIn) cannot add to the home screen.
const inside = /LinkedInApp|FBAN|FBAV|Instagram|; wv\)/.test(agent);

export const asApp = () => navigator.standalone === true || ["standalone", "minimal-ui", "fullscreen"].some((m) => matchMedia(`(display-mode: ${m})`).matches);

/** "ask": the browser asks; "steps": we show how; "": it is an app already, or it cannot be one here. */
export function way() {
  if (asApp() || window.e4c5Installed) return "";
  if (window.e4c5Install) return "ask";
  return iphone || android ? "steps" : "";
}

const closed = () => { try { return Boolean(localStorage.getItem(CLOSED)); } catch (err) { return false; } };
export const closeCard = () => { try { localStorage.setItem(CLOSED, "1"); } catch (err) { /* it comes back next time */ } };

/** The card on the home page: phones only, and only for someone who has games here. */
export const card = (games) => (games && (iphone || android) && !closed() && way() ? `<div class="card wide install-card" id="install-card">
    <img src="icon-192.png?v=2" width="48" height="48" alt="">
    <div><strong>Put e4c5 on your home screen</strong><small>${android ? "It opens like an app, and you can share a game with it from Lichess or Chess.com: its review opens." : "It opens like an app, also without a connection."}</small></div>
    <button class="btn secondary" data-install>Add</button>
    <button class="install-close" id="install-close" aria-label="Close">&times;</button></div>` : "");

function steps() {
  const list = iphone
    ? [inside ? "Open <b>e4c5.org</b> in Safari" : "", "Tap <b>Share</b>, the square with an arrow. In Safari it can be behind the <b>•••</b> button", "Scroll down and choose <b>Add to Home Screen</b>", "Tap <b>Add</b>"]
    : [inside ? "Open <b>e4c5.org</b> in Chrome" : "", "Open the browser's menu, <b>⋮</b>", "Choose <b>Install app</b> or <b>Add to Home screen</b>"];
  // An iPhone keeps the app's storage apart from Safari's.
  const apart = iphone ? `<p class="muted">The app starts empty on an iPhone. Log in there, or load your games again.</p>` : "";
  const box = document.createElement("dialog");
  box.className = "card install-steps";
  box.setAttribute("aria-labelledby", "install-title");
  box.innerHTML = `<h2 id="install-title">Add e4c5 to your home screen</h2>
    <ol>${list.filter(Boolean).map((s) => `<li>${s}</li>`).join("")}</ol>${apart}<button class="btn" autofocus>Got it</button>`;
  box.onclick = (event) => { if (event.target === box || event.target.closest(".btn")) box.close(); };
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
}

/** Straight from the click, as the browser requires. */
export async function install(track) {
  const ask = window.e4c5Install;
  if (!ask) { track("install-steps"); return steps(); }
  window.e4c5Install = null;                     // it can be used once; the browser sends a new one
  ask.prompt();
  const { outcome } = await ask.userChoice;
  track(`install-${outcome}`);
  changed();
}

let changed = () => {};
/** `then` runs when installing becomes possible, or is done. */
export function watch(then) {
  changed = then;
  addEventListener("e4c5-install", () => then());
  then();
}
