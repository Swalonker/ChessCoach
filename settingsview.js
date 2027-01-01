// The Settings page (/settings): a menu of sections with a search box, and one section at a time beside it. On a phone
// the menu is a page of its own and each section opens from it.
//
// A setting is not made here. It is one of the .option rows of the menu in the header (index.html, wired in app.js):
// this page shows the same row as a switch or a list and passes every change on to it. So a new option needs its row
// there, and its id in SECTIONS below; without the id it stands under General.

import { drawPicker } from "./coaches.js?v=20261234g";
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

const SECTIONS = [
  { id: "profile", name: "Profile", words: "picture name country language bio username", icon: `<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>` },
  { id: "board", name: "Board", options: ["option-hand", "option-vibration", "option-drop"], icon: `<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M3 12h18"/><path class="solid" d="M3.5 3.5H12V12H3.5zM12 12h8.5v8.5H12z"/>` },
  { id: "appearance", name: "Appearance", words: "board colour color pieces piece set theme look coach highlight speed animation letters numbers dots", icon: `<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.6 1-2.5 2.5-2.5H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3z"/><circle class="solid" cx="8" cy="10" r="1.3"/><circle class="solid" cx="12" cy="7.5" r="1.3"/><circle class="solid" cx="16" cy="10" r="1.3"/>` },
  { id: "training", name: "Training", options: ["option-autoplay", "option-lead", "option-sound"], icon: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle class="solid" cx="12" cy="12" r="1.5"/>` },
  { id: "coach", name: "Coach", words: "portrait champion choose your coach", options: ["option-alerts", "option-tries", "option-ai-tips"], icon: `<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V17c3.5 2.6 8.5 2.6 12 0v-5.5M22 9v6"/>` },
  { id: "games", name: "Games", words: "import chess.com lichess pgn username background older analyse", icon: `<path d="M12 3v11M8 10.5l4 4 4-4M4 16v3.5a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5V16"/>` },
  { id: "account", name: "Account", words: "username password email log out delete connected google", icon: `<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>` },
  { id: "about", name: "About", words: "tour show me around help install app home screen version linkedin made by", icon: `<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/>` },
];
const wide = () => matchMedia("(min-width: 960px)").matches;

// The rows of the header menu that this device and this account have.
const rowOf = (id) => { const field = document.getElementById(id); return field && field.closest(".option"); };
const optionIds = () => [...document.querySelectorAll("#options .option")].filter((row) => !row.hidden).map((row) => row.querySelector("input, select").id);
const wordsOf = (id) => { const row = rowOf(id); return [row.querySelector("strong").textContent, (row.querySelector("small") || {}).textContent || ""]; };

function optionHtml(id) {
  const field = document.getElementById(id), [name, more] = wordsOf(id);
  const say = `<span class="set-say"><b>${esc(name)}</b>${more ? `<small>${esc(more)}</small>` : ""}</span>`;
  return field.type === "checkbox"
    ? `<label class="set-row" data-row="${id}">${say}<input type="checkbox" role="switch" class="set-switch" data-for="${id}"${field.checked ? " checked" : ""}></label>`
    : `<label class="set-row" data-row="${id}">${say}<select data-for="${id}"${field.disabled ? " disabled" : ""}>${[...field.options].map((o) =>
      `<option value="${esc(o.value)}"${o.value === field.value ? " selected" : ""}>${esc(o.textContent)}</option>`).join("")}</select></label>`;
}

export function showSettings(app) {
  const { view, setNav, account, aboutMe, openAbout, drawAccount, toast } = app;
  const listed = optionIds(), placed = new Set(SECTIONS.flatMap((s) => s.options || []));
  const sections = SECTIONS.map((s) => ({ ...s, options: (s.options || []).filter((id) => listed.includes(id)) }));
  const loose = listed.filter((id) => !placed.has(id));
  if (loose.length) sections.splice(1, 0, { id: "general", name: "General", options: loose, icon: `<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>` });
  const asked = sections.find((s) => s.id === app.section), at = asked || (wide() ? sections[0] : null);
  setNav("settings", asked ? { sub: asked.id } : undefined);

  view.innerHTML = `<div class="set-page"><div class="card set${asked ? " in" : ""}">
      <div class="set-side">
        <h2>Settings</h2>
        <label class="set-find">${icon(`<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>`)}<input type="search" placeholder="Search settings" aria-label="Search settings" autocomplete="off"></label>
        <nav class="set-menu" aria-label="Settings">${sections.map((s) =>
          `<button data-section="${s.id}"${at && at.id === s.id ? ` aria-current="page"` : ""}>${icon(s.icon)}<span>${s.name}</span></button>`).join("")}</nav>
      </div>
      <div class="set-main">${at ? `<button class="set-back" aria-label="All settings">${icon(`<path d="M15 5l-7 7 7 7"/>`)}</button><h3>${at.name}</h3><div class="set-body"></div>` : ""}</div>
    </div></div>`;

  const open = (id, focus) => { window.scrollTo(0, 0); app.open(id); if (focus) requestAnimationFrame(() => { const row = view.querySelector(`[data-row="${focus}"]`); if (row) { row.classList.add("found"); row.scrollIntoView({ block: "nearest" }); } }); };
  for (const b of view.querySelectorAll("[data-section]")) b.onclick = () => open(b.dataset.section);
  const back = view.querySelector(".set-back");
  if (back) back.onclick = () => { window.scrollTo(0, 0); app.open(); };

  // Searching lists the settings themselves, each with the section it is in.
  const menu = view.querySelector(".set-menu"), plain = menu.innerHTML;
  view.querySelector(".set-find input").oninput = (event) => {
    const q = event.target.value.trim().toLowerCase(), has = (...texts) => texts.join(" ").toLowerCase().includes(q);
    menu.innerHTML = !q ? plain : sections.flatMap((s) => [
      ...(has(s.name, s.words || "") ? [`<button data-section="${s.id}">${icon(s.icon)}<span>${s.name}</span></button>`] : []),
      ...s.options.filter((id) => has(...wordsOf(id))).map((id) => `<button data-section="${s.id}" data-find="${id}">${icon(s.icon)}<span>${esc(wordsOf(id)[0])}<small>${s.name}</small></span></button>`),
    ]).join("") || `<p class="muted">Nothing found.</p>`;
    for (const b of menu.querySelectorAll("button")) b.onclick = () => open(b.dataset.section, b.dataset.find);
  };

  if (!at) return;
  const body = view.querySelector(".set-body");
  const parts = {
    profile() {
      const you = aboutMe(), name = account.snapshot().username;
      if (!account.known()) return logIn();
      body.innerHTML = `<div class="set-me">${you.face}<div><b>${esc(name || you.name)}</b>${name && you.name ? `<span>${esc(you.name)}</span>` : ""}
          ${you.facts.length ? `<span class="muted">${you.facts.map(esc).join(" · ")}</span>` : ""}${you.bio ? `<p>${esc(you.bio)}</p>` : ""}</div></div>
        <button class="btn" id="set-edit">Edit profile</button>`;
      body.querySelector("#set-edit").onclick = () => openAbout({ out: "Cancel", then: () => { if (body.isConnected) parts.profile(); } });
    },
    appearance() {
      import("./lookview.js?v=20261234g").then(({ drawLook }) => { if (body.isConnected) drawLook(body); }, () => toast("That page could not load. Check your connection and try again.", true));
    },
    games() {
      const all = app.games(), mine = app.accounts();
      body.innerHTML = `${mine.map((one) => `<div class="set-row"><span class="set-say"><b>${esc(app.siteName(one.site))}</b></span><span class="set-value">${esc(one.name)}</span></div>`).join("")}
        <div class="set-row"><span class="set-say"><b>Games on this device</b></span><span class="set-value">${all.length}</span></div>
        ${app.background ? `<label class="set-row"><span class="set-say"><b>Analyse my older games in the background</b></span><input type="checkbox" role="switch" class="set-switch" id="set-background"${app.background.on() ? " checked" : ""}></label>` : ""}
        <button class="btn" id="set-import">Import games</button>`;
      body.querySelector("#set-import").onclick = app.importGames;
      const quiet = body.querySelector("#set-background");
      if (quiet) quiet.onchange = () => app.background.set(quiet.checked);
    },
    account() {
      if (!account.enabled) { body.innerHTML = `<p>Accounts are on <a href="https://e4c5.org/settings/account">e4c5.org</a>.</p>`; return; }
      const host = document.createElement("div");
      host.className = "account set-account";
      body.append(host);
      drawAccount(host, { toast, gameCount: () => app.games().length }, "login");
    },
    about() {
      const foot = document.querySelector("#options .options-foot"), link = foot.querySelector(".linkedin");
      body.innerHTML = `${app.install.way() ? `<div class="set-row"><span class="set-say"><b>e4c5 as an app</b></span><button class="btn quiet" id="set-install">Install</button></div>` : ""}
        ${app.tour ? `<div class="set-row"><span class="set-say"><b>A tour of the site</b></span><button class="btn quiet" id="set-tour">Show me around</button></div>` : ""}
        <div class="set-row"><span class="set-say"><b>Made by</b></span><span class="set-value">Sebastian Walonker ${link.outerHTML}</span></div>
        <div class="set-row"><span class="set-say"><b>Version</b></span><span class="set-value">${esc(app.version)}</span></div>
        <a class="btn quiet link" href="about.html">About e4c5</a>`;
      const install = body.querySelector("#set-install");
      if (install) install.onclick = app.install.go;
      if (app.tour) body.querySelector("#set-tour").onclick = app.tour;
    },
  };
  function logIn() {
    body.innerHTML = `<button class="btn" id="set-login">Log in or create an account</button>`;
    body.querySelector("#set-login").onclick = () => open("account");
  }
  if (parts[at.id]) return parts[at.id]();

  body.innerHTML = `${at.id === "coach" ? `<div class="set-coach"></div>` : ""}${at.options.map(optionHtml).join("")}`;
  if (at.id === "coach") drawPicker(body.firstChild);
  for (const field of body.querySelectorAll("[data-for]")) field.onchange = () => {
    const own = document.getElementById(field.dataset.for);
    if (own.type === "checkbox") own.checked = field.checked; else own.value = field.value;
    own.dispatchEvent(new Event("change", { bubbles: true }));
    // One setting can switch another one on or off.
    for (const other of body.querySelectorAll("[data-for]")) other.disabled = document.getElementById(other.dataset.for).disabled;
  };
}
