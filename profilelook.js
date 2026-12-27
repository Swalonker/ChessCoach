// Make your profile your own: a painting across the top, a character or your photo, a few words,
// and the opening, the champion and the piece you like best (Sebastian, 2026-12-26: "make the
// profiles be more customizable ... like a bio and things like this").
// Everything is chosen by looking: a tap on a picture, and the card at the top shows it at once.
// What is chosen is the setting chess-coach.profile-look (aboutyou.js), which goes along with the account.
import { AVATARS, BIO, COVERS, PIECE_NAMES, avatarUrl, coverUrl, faceOf, read, readLook, saveBio, saveLook, shrink } from "./aboutyou.js?v=2026123131m";
import { COACHES } from "./coaches.js?v=2026123131m";
import { OPENINGS } from "./openingsdata.js?v=2026123131m";
import { PIECES, british, stillBoard } from "./pieces.js?v=2026123131m";
import { Chess } from "./chess.js?v=2026123131m";

const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** The champions someone can look up to: the late ones, as everywhere on this site. */
export const HEROES = COACHES.filter((c) => c.reign);

/** The board after an opening's first moves, seen from its own side. */
export function openingBoard(id) {
  const opening = OPENINGS.find((o) => o.id === id);
  if (!opening) return "";
  const game = new Chess();
  try { for (const san of opening.line[0].split(" ")) game.move(san); } catch (err) { return ""; }
  return stillBoard(game.fen(), opening.side);
}

/** The three favourites as tiles for the card at the top of Profile; "" when none is chosen. */
export function favourites(look) {
  const opening = OPENINGS.find((o) => o.id === look.opening), hero = HEROES.find((c) => c.id === look.champion);
  const tiles = [
    opening && `<figure class="player-fav"><span class="fav-pic fav-board">${openingBoard(opening.id)}</span><figcaption><small>Opening</small>${esc(british(opening.name))}</figcaption></figure>`,
    hero && `<figure class="player-fav"><span class="fav-pic"><img src="${hero.face}?v=2026123131m" alt="" width="200" height="200"></span><figcaption><small>Champion</small>${esc(hero.short)}</figcaption></figure>`,
    look.piece && `<figure class="player-fav"><span class="fav-pic fav-piece">${PIECES[look.piece.toUpperCase()]}</span><figcaption><small>Piece</small>${PIECE_NAMES[look.piece]}</figcaption></figure>`,
  ].filter(Boolean);
  return tiles.length ? `<div class="player-favs">${tiles.join("")}</div>` : "";
}

let box = null;

/** The window. `then` runs when it closes; `details` opens the form with your name and country. */
export function openLook({ then = null, details = null } = {}) {
  if (box) return;
  const el = document.createElement("dialog"), look = readLook(), was = read();
  let pic = was.pic || "", tab = "cover";
  el.className = "card window look";
  el.setAttribute("aria-label", "Your profile");
  const pressed = (on) => `aria-pressed="${on ? "true" : "false"}"`;
  const TABS = { cover: "Cover", face: "Picture", bio: "Bio", opening: "Opening", champion: "Champion", piece: "Piece" };
  const draw = () => {
    el.querySelector(".look-now").innerHTML = `<div class="look-cover"${look.cover ? ` style="background-image:url('${coverUrl(look.cover, true)}')"` : ""}></div>
      <div class="look-who">${faceOf({ avatar: look.avatar, pic })}<p>${esc(el.querySelector("textarea").value.trim())}</p></div>${favourites(look)}`;
    for (const b of el.querySelectorAll("[data-set]")) b.setAttribute("aria-pressed", String((look[b.dataset.set] || "") === b.dataset.value));
    const mine = el.querySelector("[data-photo]");
    mine.querySelector(".about-face").outerHTML = faceOf({ avatar: "", pic });
    mine.classList.toggle("chosen", Boolean(pic) && !look.avatar);
  };
  el.innerHTML = `<form novalidate>
      <div class="look-now" aria-hidden="true"></div>
      <div class="look-tabs" role="tablist">${Object.entries(TABS).map(([id, word]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${id === tab}">${word}</button>`).join("")}</div>
      <section data-part="cover"><div class="look-grid covers">
        <button type="button" data-set="cover" data-value="" ${pressed(!look.cover)} aria-label="No cover"><span class="look-none"></span></button>
        ${COVERS.map((id, i) => `<button type="button" data-set="cover" data-value="${id}" ${pressed(look.cover === id)} aria-label="Painting ${i + 1}"><img src="${coverUrl(id, true)}" alt="" width="480" height="160" loading="lazy"></button>`).join("")}</div></section>
      <section data-part="face" hidden><div class="look-grid faces">
        <label class="look-photo" data-photo><input type="file" accept="image/*">${faceOf({ avatar: "", pic })}<span class="link">Your photo</span></label>
        ${AVATARS.map((id) => `<button type="button" data-set="avatar" data-value="${id}" ${pressed(look.avatar === id)} aria-label="${esc(id.replace(/-/g, " "))}"><img src="${avatarUrl(id, true)}" alt="" width="128" height="128" loading="lazy"></button>`).join("")}</div></section>
      <section data-part="bio" hidden><textarea name="bio" rows="5" maxlength="${BIO}" aria-label="Bio" placeholder="A few words about you">${esc(was.bio || "")}</textarea>
        <p class="look-count" aria-hidden="true"></p></section>
      <section data-part="opening" hidden><div class="look-grid boards">${OPENINGS.map((o) => `<button type="button" data-set="opening" data-value="${o.id}" ${pressed(look.opening === o.id)}>${openingBoard(o.id)}<span>${esc(british(o.name))}</span></button>`).join("")}</div></section>
      <section data-part="champion" hidden><div class="look-grid faces named">${HEROES.map((c) => `<button type="button" data-set="champion" data-value="${c.id}" ${pressed(look.champion === c.id)}><img src="${c.face}?v=2026123131m" alt="" width="200" height="200" loading="lazy"><span>${esc(c.short)}</span></button>`).join("")}</div></section>
      <section data-part="piece" hidden><div class="look-grid pieces">${Object.entries(PIECE_NAMES).map(([p, name]) => `<button type="button" data-set="piece" data-value="${p}" ${pressed(look.piece === p)}>${PIECES[p.toUpperCase()]}<span>${name}</span></button>`).join("")}</div></section>
      <p class="form-error" role="alert" hidden></p>
      <div class="look-foot"><button class="btn quiet" type="button" data-out>Cancel</button><button class="btn" type="submit">Save</button>
        ${details ? `<button class="link" type="button" data-details>Name, country and language</button>` : ""}</div>
    </form>`;
  const form = el.querySelector("form"), error = el.querySelector(".form-error"), words = el.querySelector("textarea"), count = el.querySelector(".look-count");
  const wrong = (text) => { error.textContent = text; error.hidden = !text; };
  const counted = () => { count.textContent = `${words.value.length} / ${BIO}`; };
  const close = (after = then) => {
    if (!box) return;
    box = null;
    el.close();
    el.remove();
    if (after) after();
  };
  box = el;

  for (const b of el.querySelectorAll("[data-tab]")) b.onclick = () => {
    tab = b.dataset.tab;
    for (const t of el.querySelectorAll("[data-tab]")) t.setAttribute("aria-selected", String(t === b));
    for (const part of el.querySelectorAll("[data-part]")) part.hidden = part.dataset.part !== tab;
    if (tab === "bio") words.focus();
  };
  // A tap chooses; a tap on what is chosen takes it away again (a favourite is never a must).
  for (const b of el.querySelectorAll("[data-set]")) b.onclick = () => {
    const { set, value } = b.dataset;
    look[set] = look[set] === value && set !== "cover" ? "" : value;
    wrong("");
    draw();
  };
  el.querySelector("[type=file]").onchange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try { pic = await shrink(file); look.avatar = ""; wrong(""); draw(); }
    catch (err) { wrong("This picture does not open here. Try a JPG or PNG."); }
  };
  // The photo you have: a tap on it chooses it again instead of a character.
  el.querySelector("[data-photo]").onclick = (event) => { if (pic && look.avatar) { event.preventDefault(); look.avatar = ""; draw(); } };
  words.oninput = () => { counted(); draw(); };
  form.onsubmit = (event) => {
    event.preventDefault();
    const ok = saveLook(look) && (words.value.trim() === (was.bio || "") && pic === (was.pic || "") ? true : keep());
    if (!ok) return wrong("There is no room left in this browser to save this.");
    dispatchEvent(new Event("about-you"));
    close();
  };
  // Your words and your photo belong to your other answers (aboutyou.js): one setting, changed in one go.
  const keep = () => {
    if (!saveBio(words.value)) return false;
    if (pic === (was.pic || "")) return true;
    try { localStorage.setItem("chess-coach.about-you", JSON.stringify({ ...read(), pic, at: Date.now() })); return true; } catch (err) { return false; }
  };
  el.querySelector("[data-out]").onclick = () => close();
  el.oncancel = (event) => { event.preventDefault(); close(); };
  const more = el.querySelector("[data-details]");
  if (more) more.onclick = () => close(details);
  document.body.append(el);
  counted();
  draw();
  el.showModal();
}
