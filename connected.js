// Logging in with an account you have somewhere else: the buttons on the log in and sign up forms, and the list of
// connected accounts. Which services there are is decided in Supabase (account.services): one that is switched on
// there shows up here by itself, one that is not stays away.
import * as account from "./account.js?v=2026123131m";

// In the order in which they are shown. `id` is Supabase's name for it.
const SERVICES = [
  { id: "google", name: "Google", icon: `<path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29A11.86 11.86 0 0 0 0 12c0 1.94.47 3.77 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>` },
  { id: "apple", name: "Apple", icon: `<path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/>` },
  { id: "discord", name: "Discord", icon: `<path fill="currentColor" d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/>` },
  { id: "twitch", name: "Twitch", icon: `<path fill="currentColor" d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"/>` },
  { id: "linkedin_oidc", name: "LinkedIn", icon: `<path fill="currentColor" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>` },
  { id: "facebook", name: "Facebook", icon: `<path fill="currentColor" d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"/>` },
];
const named = (id) => (SERVICES.find((s) => s.id === id) || { name: "that service" }).name;
const icon = (s) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">${s.icon}</svg>`;

// Google does not let anyone log in from the browser inside another app (a link opened in Instagram, for one).
const INSIDE_APP = /FBAN|FBAV|Instagram|LinkedInApp|; wv\)/.test(navigator.userAgent);
const shown = (on) => SERVICES.filter((s) => on.includes(s.id) && !(INSIDE_APP && s.id === "google"));

/** Why it did not work, for what account.cameBack() brought. */
export function whyNot({ id, error }) {
  const name = named(id);
  if (/identity_already_exists|already linked/i.test(error)) return `That ${name} account belongs to another e4c5 account.`;
  if (/email/i.test(error)) return `${name} did not give us a confirmed email address. Confirm it there, or use your email here.`;
  if (/access_denied|cancel/i.test(error)) return `You did not finish at ${name}.`;
  if (/signup_disabled|signups not allowed/i.test(error)) return "New accounts are switched off at the moment.";
  return `${name} did not answer as it should. Try again, or use your email.`;
}

// One tap leaves the page. Whoever comes back with the browser's Back finds the buttons as they were.
function wire(buttons, error, act) {
  const free = (on) => { for (const b of buttons) b.disabled = !on; };
  for (const button of buttons) button.onclick = async () => {
    free(false);
    error.hidden = true;
    try { await act(button.dataset.service, button); } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
      free(true);
    }
  };
  addEventListener("pageshow", (event) => { if (event.persisted) free(true); }, { once: true });
}

/** The buttons above a form, in `slot`: the first service large, the others in a row under it. */
export function serviceButtons(slot, error) {
  let drawn = "";
  const draw = (on) => {
    const list = shown(on), key = list.map((s) => s.id).join();
    if (!slot.isConnected || key === drawn) return;
    drawn = key;
    slot.innerHTML = list.length ? `<div class="svc-list">${list.map((s, i) => `<button type="button" class="svc" data-service="${s.id}"${i ? ` aria-label="Continue with ${s.name}"` : ""}>${icon(s)}<span>${i ? s.name : `Continue with ${s.name}`}</span></button>`).join("")}</div>
      <p class="svc-or"><span>or</span></p>` : "";
    wire(slot.querySelectorAll("button"), error, account.continueWith);
  };
  draw(account.servicesBefore());
  account.services().then(draw);
}

/** "Connected accounts" in `host`: every service with Connect or Disconnect. Nothing when no service is switched on. */
export async function drawConnected(host, toast = () => {}) {
  const back = account.cameBack(true);
  let on, mine;
  try { [on, mine] = await Promise.all([account.services(), account.connections()]); } catch (err) { return; }     // no connection: the rest of the page works
  if (!host.isConnected) return;
  const has = (id) => mine.find((i) => i.provider === id);
  const list = SERVICES.filter((s) => has(s.id) || shown(on).includes(s));
  if (!list.length) { host.innerHTML = ""; return; }
  host.innerHTML = `<div class="card svc-card"><h2>Connected accounts</h2>
      <div class="svc-list all">${list.map((s) => {
        const it = has(s.id), who = it && it.identity_data && (it.identity_data.email || it.identity_data.name);
        if (!it) return `<button type="button" class="svc" data-service="${s.id}">${icon(s)}<span>Connect to ${s.name}</span></button>`;
        // The last way in cannot go: nobody could log in any more.
        return `<div class="svc on" data-service="${s.id}">${icon(s)}<span>${s.name}<small></small></span>${mine.length > 1
          ? `<button type="button" class="link" data-service="${s.id}" data-off aria-label="Disconnect ${s.name}">Disconnect</button>` : `<i aria-label="Connected">✓</i>`}</div>`.replace("<small></small>", who ? `<small>${esc(who)}</small>` : "");
      }).join("")}</div>
      <p class="form-error" role="alert" hidden></p></div>`;
  const error = host.querySelector(".form-error");
  if (back && back.error) { error.textContent = whyNot(back); error.hidden = false; }
  else if (back && has(back.id)) toast(`${named(back.id)} is connected.`);
  wire(host.querySelectorAll("button"), error, async (id, button) => {
    if (!("off" in button.dataset)) return account.connect(id);
    await account.disconnect(has(id));
    toast(`${named(id)} is disconnected.`);
    await drawConnected(host, toast);
  });
}
const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
