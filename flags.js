// Little flags: beside your country on the Profile page and beside the opponents in a list of games.
// The pictures in flags/ come from country-flag-icons (MIT, see flags/LICENSE); Windows has no flag emoji.
const V = "2026123131m";
const KEY = "e4c5.flags";                  // whose flag is which, on this device only: {"l:name": "NL", "c:name": ""}
const KEPT = 3000;

// Chess.com has codes of its own for a few places, and both sites have some that are not a place.
const OWN = { XE: "GB-ENG", XS: "GB-SCT", XW: "GB-WLS", XB: "ES-PV", XC: "ES-CT", XK: "XK", EU: "EU" };
const clean = (code) => {
  const c = String(code || "").toUpperCase();
  return OWN[c] || (/^(?!X)[A-Z]{2}$|^GB-(ENG|SCT|WLS|NIR)$|^ES-(CT|PV)$/.test(c) ? c : "");
};
const PARTS = { "GB-ENG": "England", "GB-SCT": "Scotland", "GB-WLS": "Wales", "GB-NIR": "Northern Ireland", "ES-CT": "Catalonia", "ES-PV": "Basque Country" };
const called = (code) => { try { return PARTS[code] || new Intl.DisplayNames(["en"], { type: "region" }).of(code); } catch (err) { return code; } };

/** The flag of a country as a picture, or nothing. `named`: the country's name does not stand beside it. */
export function flag(code, named = false) {
  const c = clean(code);
  return c ? `<img class="flag" src="${new URL(`./flags/${c}.svg?v=${V}`, import.meta.url)}" width="18" height="12" onerror="this.remove()"${named ? ` alt="${called(c)}" title="${called(c)}"` : ` alt=""`}>` : "";
}

let known = null;
function book() {
  if (!known) { try { known = new Map(Object.entries(JSON.parse(localStorage.getItem(KEY)) || {})); } catch (err) { known = new Map(); } }
  return known;
}
function keep() {
  const rows = [...book()].slice(-KEPT);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(rows))); } catch (err) { /* no room: ask again next time */ }
}
const keyOf = (site, name) => `${site === "lichess" ? "l" : "c"}:${String(name).toLowerCase()}`;
const NAME = /^[\w-]{2,30}$/;

/** The place for the flag of a player of Chess.com or Lichess: filled at once if it is known, else by findFlags. */
export function flagOf(site, name) {
  if ((site !== "lichess" && site !== "chesscom") || !NAME.test(name || "")) return "";
  const key = keyOf(site, name);
  return `<span class="flag-of"${book().has(key) ? "" : ` data-flag="${key}"`}>${flag(book().get(key), true)}</span>`;
}

let waiting = [], asking = false, off = false;
/** Look up the flags of the players that come into view in `list`. `download` is the app's own. */
export function findFlags(list, download) {
  const seen = new IntersectionObserver((rows) => {
    for (const row of rows) if (row.isIntersecting) {
      seen.unobserve(row.target);
      if (!waiting.includes(row.target.dataset.flag)) waiting.push(row.target.dataset.flag);
    }
    ask(download);
  });
  for (const el of list.querySelectorAll("[data-flag]:not([data-seen])")) { el.dataset.seen = ""; seen.observe(el); }
}

// Lichess tells about 300 players in one go, Chess.com about one at a time.
async function ask(download) {
  if (asking || off) return;
  asking = true;
  try {
    while (waiting.length) {
      const lichess = waiting.filter((k) => k[0] === "l").slice(0, 300), keys = lichess.length ? lichess : waiting.slice(-1);
      waiting = waiting.filter((k) => !keys.includes(k));
      const names = keys.map((k) => k.slice(2)), found = {};
      try {
        if (lichess.length) for (const u of JSON.parse(await download("https://lichess.org/api/users", { body: names.join(",") }))) found["l:" + u.id] = u.profile && (u.profile.flag || u.profile.country);
        else found[keys[0]] = (JSON.parse(await download(`https://api.chess.com/pub/player/${names[0]}`)).country || "").split("/").pop();
      } catch (err) {
        if (!/not found/.test(err && err.message)) { off = true; return; }          // no answer: not again until the page is opened anew
      }
      for (const k of keys) {
        book().set(k, clean(found[k]));
        for (const el of document.querySelectorAll(`[data-flag="${k}"]`)) { el.removeAttribute("data-flag"); el.innerHTML = flag(book().get(k), true); }
      }
      keep();
    }
  } finally { asking = false; }
}
