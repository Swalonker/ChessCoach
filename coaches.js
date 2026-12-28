// Who your coach is: the portrait beside the coach's words everywhere on the site, and the name in
// a game against them. You pick one on the Coach page. The words themselves stay the same.
//
// A new coach is one line in COACHES and one square picture, 400 pixels or more. `plain`: a picture without
// the card's frame, speaking, which stands beside his words. Never a living
// player: that is a rule of this site.

import { hello, setVoice, speak, voiceOn } from "./coachvoice.js?v=20261232g";

const V = "20261232g";
const KEY = "chess-coach.coach-who";       // goes along with your account

// name: under the portrait. short: in a game ("Tal played Nf3"). reign: the years as champion.
export const COACHES = [
  { id: "steinitz", name: "Wilhelm Steinitz", short: "Steinitz", reign: "1886–1894", face: "art/champions/wilhelm-steinitz.webp", plain: "art/poses/steinitz/talk.webp", says: "I was the first world champion. Collect small advantages, then attack." },
  { id: "lasker", name: "Emanuel Lasker", short: "Lasker", reign: "1894–1921", face: "art/champions/emanuel-lasker.webp", plain: "art/poses/lasker/talk.webp", says: "I was champion for 27 years, longer than anyone since." },
  { id: "capablanca", name: "José Capablanca", short: "Capablanca", reign: "1921–1927", face: "art/champions/jose-capablanca.webp", plain: "art/poses/capablanca/open.webp", says: "Clear, simple moves. Then the endgame wins itself." },
  { id: "alekhine", name: "Alexander Alekhine", short: "Alekhine", reign: "1927–1935, 1937–1946", face: "art/champions/alexander-alekhine.webp", plain: "art/poses/alekhine/talk.webp", says: "Attack, and calculate one move deeper than the other side." },
  { id: "euwe", name: "Max Euwe", short: "Euwe", reign: "1935–1937", face: "art/champions/max-euwe.webp", plain: "art/poses/euwe/talk.webp", says: "I taught maths in Amsterdam. Logic wins chess games too." },
  { id: "botvinnik", name: "Mikhail Botvinnik", short: "Botvinnik", reign: "1948–1957, 1958–1960, 1961–1963", face: "art/champions/mikhail-botvinnik.webp", plain: "art/poses/botvinnik/talk.webp", says: "Prepare well and learn from every loss. I won my title back twice." },
  { id: "smyslov", name: "Vasily Smyslov", short: "Smyslov", reign: "1957–1958", face: "art/champions/vasily-smyslov.webp", plain: "art/poses/smyslov/talk.webp", says: "Harmony: give every piece its place." },
  { id: "tal", name: "Mikhail Tal", short: "Tal", reign: "1960–1961", face: "art/champions/mikhail-tal.webp", plain: "art/poses/tal/talk.webp", says: "They called me the Magician from Riga. Shall we sacrifice something?" },
  { id: "petrosian", name: "Tigran Petrosian", short: "Petrosian", reign: "1963–1969", face: "art/champions/tigran-petrosian.webp", says: "See what they want first, and stop it before it starts." },
  { id: "spassky", name: "Boris Spassky", short: "Spassky", reign: "1969–1972", face: "art/champions/boris-spassky.webp", says: "Attack, defend, play the endgame: learn to do it all." },
  { id: "fischer", name: "Bobby Fischer", short: "Fischer", reign: "1972–1975", face: "art/champions/bobby-fischer.webp", says: "Play every game to win. A draw is not enough." },
];

const FIRST = "capablanca";                // until you choose (first.js shows him in the welcome too)

/** The coach you chose. */
export function coach() {
  let id = "";
  try { id = JSON.parse(localStorage.getItem(KEY) || '""'); } catch (err) { /* not readable: the first one */ }
  return COACHES.find((c) => c.id === id) || COACHES.find((c) => c.id === FIRST);
}
/** Your coach says these words out loud, where they were recorded for him (coachvoice.js). No words: he stops. */
export const say = (text) => speak(text, coach());
export const faceUrl = (c = coach()) => `${c.face}?v=${V}`;
/** His whole card, with the frame and his name: for a square place with room for it. Round places take faceUrl. */
export const cardUrl = (c = coach()) => `${c.face.replace("art/champions/", "art/champ-")}?v=${V}`;
/** The coach's picture, for inside a .q-face. Ask for it when you draw: the choice can change. */
// The one way the coach is drawn beside his words: the whole square picture, never a round cut of it (Sebastian,
// 2026-12-27: "Show the little square thing always"). Where he has a plain picture of himself speaking (`plain`,
// art/poses/<name>/), that one; the card with the frame and his name is for the list you choose from
// (Sebastian, 2026-12-28). The class tells the frame around it to be square too.
export const faceImg = () => { const c = coach(); return c.plain ? `<img class="coach-card" src="${c.plain}?v=${V}" alt="${c.name}" width="320" height="320">` : `<img class="coach-card" src="${cardUrl(c)}" alt="${c.name}" width="328" height="322">`; };

/**
 * The choice itself, drawn into `host`: the chosen coach with a word from them, and everybody's
 * portrait below. A tap chooses. `changed(coach)` runs after each choice.
 */
export function drawPicker(host, changed = () => {}) {
  host.innerHTML = `<div class="pick-coach"><div class="pick-now"><span class="q-face course-face"></span><p class="walk-say" aria-live="polite"></p></div>
    <div class="pick-grid" role="group" aria-label="Your coach">${COACHES.map((c) => `<button type="button" data-coach="${c.id}"><img src="${cardUrl(c)}" alt="" width="328" height="322" loading="lazy"><span>${c.name}</span></button>`).join("")}</div>
    <div class="pick-voice"><button type="button" class="pick-sound" aria-pressed="true">Voice</button><span>Voices inspired by the champions, not their real voices.</span></div></div>`;
  const sound = host.querySelector(".pick-sound");
  sound.setAttribute("aria-pressed", String(voiceOn()));
  sound.onclick = () => {
    const on = !voiceOn();
    setVoice(on);
    sound.setAttribute("aria-pressed", String(on));
    if (on) hello(coach());
  };
  const show = () => {
    const c = coach();
    host.querySelector(".pick-now .q-face").innerHTML = faceImg();
    host.querySelector(".pick-now .walk-say").innerHTML = `<b>${c.name}</b><span class="pick-years">World champion ${c.reign}</span>${c.says}`;
    for (const b of host.querySelectorAll("[data-coach]")) b.setAttribute("aria-pressed", String(b.dataset.coach === c.id));
  };
  for (const b of host.querySelectorAll("[data-coach]")) b.onclick = () => {
    try { localStorage.setItem(KEY, JSON.stringify(b.dataset.coach)); } catch (err) { /* private window: nothing is kept */ }
    show();
    hello(coach());
    changed(coach());
  };
  show();
}
