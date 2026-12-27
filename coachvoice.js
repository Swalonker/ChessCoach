// The coach's voice: his lines said out loud, in a voice made for the champion you chose.
//
// The voices are stock voices with the accent each champion would have had (tools/coach_voices.py),
// inspired by him and never a copy of his real voice: the coach picker says so.
// A line has a recording when tools/coach_audio.py made one: voice/coach/<coach>/<key>.mp3, with the
// keys that exist in voice/coach/<coach>.json. Words without a recording are simply not said.

const V = "2026123131m";
const KEY = "chess-coach.coach-voice";      // false once you switched the voice off; goes along with your account
const lists = new Map();                    // coach id -> promise of the Set of keys that are recorded
let sound = null, said = "", turn = 0;

export function voiceOn() {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "true") !== false; } catch (err) { return true; }
}
export function setVoice(on) {
  try { localStorage.setItem(KEY, JSON.stringify(Boolean(on))); } catch (err) { /* private window: for this visit only */ }
  if (!on) quiet();
}

// The same key as tools/coach_audio.py: FNV-1a over the words with single spaces, plus their length.
function keyOf(text) {
  const bytes = new TextEncoder().encode(text.trim().split(/\s+/).join(" "));
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0") + bytes.length.toString(16);
}

function recorded(id) {
  if (!lists.has(id)) lists.set(id, fetch(new URL(`./voice/coach/${id}.json?v=${V}`, import.meta.url))
    .then((res) => (res.ok ? res.json() : []))
    .then((keys) => new Set(keys))
    .catch(() => new Set()));
  return lists.get(id);
}

/** Stops what he is saying. */
export function quiet() {
  turn++;
  said = "";
  if (sound) { sound.pause(); sound = null; }
}

function play(id, name, words) {
  if (typeof Audio === "undefined") return;
  const mine = ++turn;
  if (sound) sound.pause();
  sound = new Audio(new URL(`./voice/coach/${id}/${name}.mp3?v=${V}`, import.meta.url).href);
  said = words;
  const done = () => { if (mine === turn) { sound = null; said = ""; } };
  sound.onended = done;
  // A browser that wants a tap first, or a file that is not there: he stays silent.
  sound.play().catch(done);
}

/** The coach says `text`, if the voice is on and this line was recorded for him. The same words again while he speaks change nothing. */
export async function speak(text, who) {
  const words = String(text || "").trim();
  if (!words || !voiceOn()) return quiet();
  if (words === said && sound) return;
  const mine = ++turn;
  if (sound) { sound.pause(); sound = null; }
  const name = keyOf(words);
  if (!(await recorded(who.id)).has(name) || mine !== turn) return;
  play(who.id, name, words);
}

/** A champion's own line from the coach picker, in his voice. */
export async function hello(who) {
  if (!voiceOn()) return;
  const mine = ++turn;
  if (!(await recorded(who.id)).has("hello") || mine !== turn) return;
  play(who.id, "hello", `hello ${who.id}`);
}
