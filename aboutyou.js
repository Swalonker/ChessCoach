// Who you are: a picture, your name, where you live, what you do and a few words of your own.
// A new account fills it in right away (two short screens), an older one is asked on a quiet page and may say Later.
// The answers are one setting, chess-coach.about-you, so account.js saves them to the account like the others.
// Nobody but you sees them on the site. How many people gave which answer: analytics.about_people in supabase/.
import * as account from "./account.js?v=2026123131m";
import { flag } from "./flags.js?v=2026123131m";

const KEY = "chess-coach.about-you", LATER = "e4c5.about-later";
const LOOK = "chess-coach.profile-look";  // how your profile looks: a setting of its own, so it goes along with the account too
const V = "2026123131m";
const DAY = 24 * 60 * 60 * 1000;
const PICTURE = 256;                       // the side of the saved picture in pixels, about 15 kB
export const WORK = { school: "At school", study: "Studying", work: "Working", retired: "Retired", other: "Something else" };
export const GOAL = { better: "Get better", openings: "Learn openings", tournaments: "Play tournaments", fun: "Just for fun" };
const COUNTRIES = `AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ
  DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ
  LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW
  SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW`.split(/\s+/);
const LANGUAGES = "af sq am ar hy az eu be bn bs bg my ca zh hr cs da nl en et fil fi fr gl ka de el gu he hi hu is id ga it ja kn kk km ko ky lo lv lt lb mk ms ml mt mr mn ne no fa pl pt pa ro ru sr si sk sl so es sw sv ta te th tr uk ur uz vi cy zu".split(" ");

const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const names = (type) => { try { return new Intl.DisplayNames(["en"], { type }); } catch (err) { return { of: (code) => code }; } };
const called = (type, code) => { try { return names(type).of(code) || code; } catch (err) { return code; } };

/** The answers so far: {first, last, country, language, work, goal, bio, pic}. */
export function read() {
  let you = null;
  try { you = JSON.parse(localStorage.getItem(KEY)); } catch (err) { /* nothing yet */ }
  you = you && typeof you === "object" ? you : {};
  // Only a picture made here goes into the page.
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(you.pic || "")) you.pic = "";
  return you;
}
export const filled = () => Boolean(read().first);

// The characters you can be instead of a photo: drawings of this site, nobody who exists.
export const AVATARS = `rook-general red-knight knight-prodigy ice-queen detective mathematician trickster pawn-juggler quiet-scholar grand-dame
  sacrifice-artist storm-bringer silent-dragon endgame-wizard endgame-empress gambit-rogue gambit-duchess time-master phoenix-prodigy iron-defender
  desert-oracle theory-professor speed-racer old-guard`.split(/\s+/);
export const COVERS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"];      // "0" = the time machine, the rest a painting of an era
export const PIECE_NAMES = { k: "King", q: "Queen", r: "Rook", b: "Bishop", n: "Knight", p: "Pawn" };
export const avatarUrl = (id, small = false) => `art/${id}${small ? "-s" : ""}.webp?v=${V}`;
export const coverUrl = (id, small = false) => `art/story-banner${id === "0" ? "" : `-${id}`}${small ? "-s" : ""}.webp?v=${V}`;

/** How you made your profile look: {cover, avatar, opening, champion, piece}. Only what this site knows comes back. */
export function readLook() {
  let look = null;
  try { look = JSON.parse(localStorage.getItem(LOOK)); } catch (err) { /* nothing yet */ }
  look = look && typeof look === "object" ? look : {};
  const word = (value) => (typeof value === "string" && /^[a-z0-9-]{1,40}$/.test(value) ? value : "");
  return {
    cover: COVERS.includes(look.cover) ? look.cover : "",          // "" = no cover
    avatar: AVATARS.includes(look.avatar) ? look.avatar : "", opening: word(look.opening), champion: word(look.champion),
    piece: Object.hasOwn(PIECE_NAMES, look.piece) ? look.piece : "",
  };
}
/** Keep it. False when the browser has no room. */
export function saveLook(look) {
  try { localStorage.setItem(LOOK, JSON.stringify({ ...look, at: Date.now() })); return true; } catch (err) { return false; }
}
/** Your few words, changed on their own (the rest of your answers stays). */
export function saveBio(bio) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), bio: String(bio).trim().slice(0, BIO), at: Date.now() })); return true; } catch (err) { return false; }
}
export const BIO = 300;

function face(you, cls = "") {
  const letter = (you.first || account.snapshot().username || "?").trim().charAt(0).toUpperCase();
  const avatar = "avatar" in you ? you.avatar : readLook().avatar;        // a character you chose stands in for the photo
  return `<span class="about-face ${cls}">${avatar ? `<img src="${avatarUrl(avatar, cls === "small")}" alt="">` : you.pic ? `<img src="${you.pic}" alt="">` : `<b aria-hidden="true">${esc(letter)}</b>`}</span>`;
}
/** A face for the form that changes it: `avatar` and `pic` as they are chosen there. */
export const faceOf = (choice, cls = "") => face({ ...read(), ...choice }, cls);

/** Your picture for the button in the header, or nothing. */
export const smallFace = () => (read().pic || readLook().avatar ? face(read(), "small") : "");

/** What the Profile page shows of you: name, facts, bio and your picture (or your first letter). */
export function aboutMe() {
  const you = account.known() ? read() : {};
  const facts = [you.country && called("region", you.country), you.language && called("language", you.language), WORK[you.work], GOAL[you.goal]].filter(Boolean);
  const look = account.known() ? readLook() : { cover: "", avatar: "", opening: "", champion: "", piece: "" };
  return { name: [you.first, you.last].filter(Boolean).join(" "), facts, flag: flag(you.country), bio: you.bio || "", pic: Boolean(you.pic || look.avatar), face: face({ ...you, avatar: look.avatar }), look };
}

/** The card with your details. `edit` in it (data-about) opens the form: wireCard. */
export function aboutCard() {
  if (!account.known()) return "";
  const { name, facts, flag: land, bio, face: pic } = aboutMe();
  return `<div class="card about-card">${pic}
      <div><h2>${esc(name || account.snapshot().username || "You")}</h2>
        ${facts.length ? `<p class="about-facts">${land}${facts.map((f) => `<span>${esc(f)}</span>`).join("")}</p>` : ""}
        ${bio ? `<p class="about-bio">${esc(bio)}</p>` : ""}</div>
      <button class="btn quiet" data-about>${name ? "Edit" : "Fill in your profile"}</button>
    </div>`;
}

/** Make the button in the card work; the card shows the new answers by itself. */
export function wireCard(root) {
  const button = root.querySelector("[data-about]");
  if (button) button.onclick = () => openAbout({ then: () => {
    const card = root.querySelector(".about-card");
    if (card) { card.outerHTML = aboutCard(); wireCard(root); }
  }, out: "Cancel" });
}

// A picture from the phone or the computer: its middle, small, without the place and time a camera writes in it.
export async function shrink(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight), canvas = document.createElement("canvas");
    canvas.width = canvas.height = PICTURE;
    const pen = canvas.getContext("2d");
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, PICTURE, PICTURE);
    pen.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, PICTURE, PICTURE);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally { URL.revokeObjectURL(url); }
}

const options = (type, codes, chosen, empty) => `<option value="">${empty}</option>` + codes
  .map((code) => [code, called(type, code)]).sort((a, b) => a[1].localeCompare(b[1], "en"))
  .map(([code, name]) => `<option value="${code}"${code === chosen ? " selected" : ""}>${esc(name)}</option>`).join("");
const chips = (name, list, chosen) => `<div class="about-chips">${Object.entries(list).map(([id, text]) =>
  `<label><input type="radio" name="${name}" value="${id}"${id === chosen ? " checked" : ""}><span>${text}</span></label>`).join("")}</div>`;

let box = null;

/** The form. `then` runs when it closes, filled in or not; `out` is the word on the button that leaves it empty, if there is one. */
export function openAbout({ then = null, out = "" } = {}) {
  if (box) return;
  const you = { ...account.snapshot().named, ...read() }, el = document.createElement("dialog");
  const mine = (navigator.language || "").slice(0, 2).toLowerCase();
  let pic = you.pic, step = 1, photo = false;
  el.className = "card window about";
  el.setAttribute("aria-label", "About you");
  el.innerHTML = `<form novalidate>
      <section data-step="1">
        <h2>Who are you?</h2>
        <label class="about-pick">${face(you, "big")}<input type="file" accept="image/*"><span class="link">${pic ? "Change your picture" : "Add a picture"}</span></label>
        <div class="pair">
          <label class="field">First name<input type="text" name="first" autocomplete="given-name" maxlength="40" value="${esc(you.first || "")}"></label>
          <label class="field">Last name<input type="text" name="last" autocomplete="family-name" maxlength="40" placeholder="Optional" value="${esc(you.last || "")}"></label>
        </div>
        <div class="pair">
          <label class="field">Country<span class="flag-of">${flag(you.country)}</span><select name="country" autocomplete="country">${options("region", COUNTRIES, you.country, "Choose")}</select></label>
          <label class="field">Language<select name="language">${options("language", LANGUAGES, you.language || mine, "Choose")}</select></label>
        </div>
        <p class="about-private">Other players do not see this.</p>
      </section>
      <section data-step="2" hidden>
        <h2>What do you do?</h2>
        ${chips("work", WORK, you.work)}
        <h3>What brings you to chess?</h3>
        ${chips("goal", GOAL, you.goal)}
        <label class="field">A few words about you<textarea name="bio" rows="3" maxlength="${BIO}" placeholder="Optional">${esc(you.bio || "")}</textarea></label>
      </section>
      <p class="form-error" role="alert" hidden></p>
      <button class="btn" type="submit">Next</button>
      <button class="btn quiet" type="button" data-out>${out}</button>
    </form>`;
  const form = el.querySelector("form"), error = el.querySelector(".form-error"), leave = el.querySelector("[data-out]"), main = form.querySelector("[type=submit]");
  form.elements.country.onchange = (e) => { form.querySelector(".flag-of").innerHTML = flag(e.target.value); };
  const wrong = (text) => { error.textContent = text; error.hidden = !text; };
  const show = (n) => {
    step = n;
    wrong("");
    for (const part of el.querySelectorAll("[data-step]")) part.hidden = Number(part.dataset.step) !== n;
    main.textContent = n === 1 ? "Next" : "Save";
    leave.textContent = n === 1 ? out : "Back";
    leave.hidden = !leave.textContent;
    el.scrollTop = 0;
  };
  const close = () => {
    if (!box) return;
    box = null;
    unsubscribe();
    removeEventListener("storage", elsewhere);
    el.close();
    el.remove();
    dispatchEvent(new Event("about-you"));
    if (then) then();
  };
  // Filled in on another tab or device in the meantime, or logged out: the question is gone.
  const before = filled(), elsewhere = () => { if (!before && filled()) close(); };
  const unsubscribe = account.subscribe((snap) => { if (!snap.signedIn) close(); else elsewhere(); });
  addEventListener("storage", elsewhere);
  box = el;
  show(1);

  form.querySelector("[type=file]").onchange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      pic = await shrink(file);
      photo = true;
      el.querySelector(".about-pick .about-face").outerHTML = face({ pic, avatar: "" }, "big");
      el.querySelector(".about-pick .link").textContent = "Change your picture";
      wrong("");
    } catch (err) { wrong("This picture does not open here. Try a JPG or PNG."); }
  };
  form.oninput = () => wrong("");
  form.onsubmit = (event) => {
    event.preventDefault();
    const answers = Object.fromEntries([...new FormData(form)].filter(([, value]) => typeof value === "string").map(([name, value]) => [name, value.trim()]));
    if (step === 1) {
      const missing = !answers.first ? ["first", "What is your first name?"] : !answers.country ? ["country", "Which country are you from?"]
        : !answers.language ? ["language", "Which language do you speak?"] : null;
      if (missing) { wrong(missing[1]); form.elements[missing[0]].focus(); return; }
      show(2);
      return;
    }
    if (!answers.work) return wrong("What do you do? Pick one.");
    if (!answers.goal) return wrong("What brings you to chess? Pick one.");
    try { localStorage.setItem(KEY, JSON.stringify({ ...answers, pic, at: Date.now() })); }
    catch (err) { return wrong("There is no room left in this browser to save this."); }
    if (photo && readLook().avatar) saveLook({ ...readLook(), avatar: "" });        // a new photo takes the character's place
    close();
  };
  const back = () => {
    if (step === 2) return show(1);
    if (!out) return;
    if (!before) { try { localStorage.setItem(LATER, String(Date.now())); } catch (err) { /* asked again next time */ } }
    close();
  };
  leave.onclick = back;
  el.oncancel = (event) => { event.preventDefault(); back(); };
  document.body.append(el);
  el.showModal();
}

/** An account of today: it gets the questions about you and the tour (app.js). */
export const isNew = (snap) => snap.created && Date.now() - snap.created < DAY;

/** An account was made on the way to something: first who you are, then that (wall.js). */
export function aboutFirst(then) {
  const snap = account.snapshot();
  if (window.e4c5NoWall || !snap.signedIn || !isNew(snap) || filled()) { if (then) then(); return; }
  openAbout({ then });
}

/** Ask once a visit, on a page where nothing is going on (`quiet`). */
export function mountAbout(quiet) {
  if (!account.enabled) return;
  let asked = false;
  const look = (snap) => {
    if (asked || !window.e4c5Routes || window.e4c5NoWall || !snap.signedIn || !snap.username || snap.recovery || filled()) return;
    if (!isNew(snap)) {                     // what the account knows comes first
      if (!snap.lastSync || snap.sync === "syncing") return;
      let later = 0;
      try { later = Number(localStorage.getItem(LATER)) || 0; } catch (err) { /* fine */ }
      if (Date.now() - later < 7 * DAY) return;
    }
    setTimeout(() => {                      // after the page that comes with a login
      if (asked || box || filled() || !account.snapshot().signedIn || document.querySelector("dialog[open]") || !quiet()) return;
      asked = true;
      openAbout({ out: isNew(account.snapshot()) ? "" : "Later" });
    }, 300);
  };
  account.subscribe(look);
  look(account.snapshot());
}
