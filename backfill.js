// Every game you ever played, analysed while the site is open, without a word about it.
//
// An import looks at your newest games and shows them at once. From then on this goes back through the rest, month by
// month on Chess.com and page by page on Lichess, the newest first. It waits while you import something yourself, and
// while a phone runs low. Where it got to is kept on this device (KEY), so the next visit goes on from there.

import { chesscomMonths, lichessUrl } from "./sites.js?v=20261232g";

const KEY = "chess-coach.backfill";         // { "lichess:name": { until, whole, end }, "chesscom:name": { done: [], seen: {} } }
export const SWITCH = "chess-coach.background";      // false: switched off in the settings
const PAGE = 30;                 // games of Lichess asked for at a time
const CHUNK = 20;                // games read and handed to the engines at a time
const START_MS = 6000, IDLE_MS = 20000, LATER_MS = 5 * 60 * 1000, DONE_MS = 60 * 60 * 1000;
const LOW = 0.25;                // a battery under a quarter that is not charging is left alone
const FULL = 0.8;                // of the space the browser gives this site

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (err) { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* it starts over next time */ } };
// A tab in the background gets its timers once a second at best, later once a minute: there a short pause is none.
const sleep = (ms) => (document.hidden && ms <= 2000 ? Promise.resolve() : new Promise((go) => setTimeout(go, ms)));
const breathe = () => (document.hidden ? Promise.resolve() : new Promise((go) => (window.requestIdleCallback || setTimeout)(() => go())));
const today = () => new Date().toISOString().slice(0, 10);

export const backgroundOn = () => read(SWITCH, true) !== false;
export const setBackground = (on) => write(SWITCH, Boolean(on));

/** When a game of Lichess began, in milliseconds; 0 if its PGN does not say. */
export function startedAt(headers) {
  const day = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(headers.UTCDate || ""), time = /^(\d{2}):(\d{2}):(\d{2})$/.exec(headers.UTCTime || "");
  return day && time ? Date.UTC(+day[1], +day[2] - 1, +day[3], +time[1], +time[2], +time[3]) : 0;
}

/** A month of Chess.com ("2026/11") that can still get games: it is not over for two days yet. */
export function monthOpen(ym, now = Date.now()) {
  const [y, m] = ym.split("/").map(Number);
  return Date.UTC(y, m, 3) > now;          // month m (1-12) ends where month index m begins
}

/**
 * Answers of the engine to positions of the opening, kept for the games that follow: the same person reaches the same
 * first positions hundreds of times. `engine.evaluate` gives exactly what it gave before, so no label changes.
 */
export function remembering(engine, wait, seen = new Map(), size = 20000) {
  const quiet = Object.create(engine);
  quiet.hits = 0;
  quiet.asked = 0;
  quiet.evaluate = async (fen, nodes, maxMs) => {
    const early = Number(fen.split(" ")[5]) <= 12, key = early ? `${nodes} ${fen.split(" ").slice(0, 4).join(" ")}` : "";
    quiet.asked += 1;
    if (early && seen.has(key)) { quiet.hits += 1; return structuredClone(seen.get(key)); }
    await wait();
    const answer = await engine.evaluate(fen, nodes, maxMs);
    if (early) {
      if (seen.size >= size) seen.delete(seen.keys().next().value);
      seen.set(key, structuredClone(answer));
    }
    return answer;
  };
  return quiet;
}

/**
 * Start it. `d`:
 *   core, download          the site's own
 *   accounts()              [{site, name}] you loaded games under
 *   known()                 the ids of the games that are on the site already, as a Set
 *   busy()                  an import of your own is running, or someone else just logged in
 *   active()                you are busy on a board right now (only asked where the engine is shared)
 *   engines()               the engines to use, the first one may be shared with the page
 *   analyse(game, player, engine, signal)   looks at one game and keeps it; true if it is new on the site
 *   batch(count)            so many games were added since the last call
 *   allowed()               the page may download here at all
 * Returns { stop(), state() }.
 */
export function startBackfill(d) {
  let stopped = false, added = 0, battery = null;
  const tried = new Set();                   // games that could not be read or analysed: not again in this visit
  const months = new Map();                  // account -> { at, list } the months of Chess.com, asked once an hour
  let cache = { url: "", games: [] };        // the month that is being worked through
  const info = { running: false, games: 0, at: "" };

  if (navigator.getBattery) navigator.getBattery().then((b) => { battery = b; }, () => {});
  const low = () => Boolean(battery) && !battery.charging && battery.level <= LOW;
  const saver = () => Boolean(navigator.connection && navigator.connection.saveData);
  const may = () => backgroundOn() && !saver() && navigator.onLine !== false && d.allowed();
  const hold = (shared) => d.busy() || low() || (shared && d.active());
  const wait = (shared) => async () => { while (!stopped && hold(shared)) await new Promise((go) => setTimeout(go, 1500)); };

  const all = () => read(KEY, {});
  const placeOf = (acct) => all()[`${acct.site}:${acct.name.toLowerCase()}`] || {};
  const keep = (acct, place) => write(KEY, { ...all(), [`${acct.site}:${acct.name.toLowerCase()}`]: place });

  const is = (acct, name) => (name || "").toLowerCase() === acct.name.toLowerCase();
  const theirs = (acct, text) => d.core.listGames(text).filter((g) => d.core.isFinished(g) && (is(acct, g.headers.White) || is(acct, g.headers.Black)));
  const fresh = (games) => { const here = d.known(); return games.filter((g) => { const id = d.core.gameId(g); return !here.has(id) && !tried.has(id); }); };
  const newest = (games) => games.sort((a, b) => d.core.gameWhen(b).localeCompare(d.core.gameWhen(a)));

  // The next games of this account that are not here: { games, mark() }, or null when there are none for now.
  async function nextLichess(acct) {
    const place = placeOf(acct);
    if (place.end === today()) return null;
    if (place.end) { delete place.until; delete place.end; }          // a new day: from the top again, down to what is known
    const text = await d.download(`${lichessUrl(acct.name, PAGE)}${place.until ? `&until=${place.until}` : ""}`);
    const page = theirs(acct, text), count = d.core.listGames(text).length, todo = newest(fresh(page));
    const oldest = Math.min(...page.map((g) => startedAt(g.headers)).filter(Boolean));
    const bottom = count < PAGE || !Number.isFinite(oldest);
    const mark = () => {
      if (bottom) keep(acct, { whole: true, end: today() });
      else if (place.whole && !todo.length) keep(acct, { whole: true, end: today() });      // it has caught up with what it had
      else keep(acct, { ...place, until: oldest - 1 });
    };
    info.at = Number.isFinite(oldest) ? new Date(oldest).toISOString().slice(0, 7) : info.at;
    return { games: todo, mark };
  }
  async function nextChesscom(acct) {
    const key = acct.name.toLowerCase(), had = months.get(key);
    if (!had || Date.now() - had.at > DONE_MS) months.set(key, { at: Date.now(), list: await chesscomMonths(d.download, acct.name) });
    const place = placeOf(acct), done = new Set(place.done || []), seen = place.seen || {};
    for (const url of months.get(key).list) {
      const ym = url.slice(-7), open = monthOpen(ym);
      if (done.has(ym) || (open && seen[ym] === today())) continue;
      if (cache.url !== url) cache = { url, games: theirs(acct, await d.download(url + "/pgn")) };
      const todo = newest(fresh(cache.games));
      info.at = ym.replace("/", "-");
      if (todo.length > CHUNK) return { games: todo.slice(0, CHUNK), mark() {} };          // the rest of this month follows
      const mark = () => {
        const now = placeOf(acct);
        if (open) keep(acct, { ...now, seen: { [ym]: today() } });
        else keep(acct, { ...now, done: [...new Set([...(now.done || []), ym])] });
        cache = { url: "", games: [] };
      };
      return { games: todo, mark };
    }
    return null;
  }

  async function roomLeft() {
    try {
      const { usage, quota } = await navigator.storage.estimate();
      return !quota || usage / quota < FULL;
    } catch (err) { return true; }
  }

  const memo = new Map();                    // what the engines saw in the openings of this visit
  async function work(batch, acct) {
    const queue = await d.core.readMany(batch.games.map((g) => g.pgn));
    for (const g of batch.games) tried.add(d.core.gameId(g));        // one that cannot be read is left alone too
    const all = d.engines(), engines = battery && !battery.charging ? all.slice(0, 1) : all;
    const signal = { get aborted() { return stopped || d.busy(); } };
    const phone = matchMedia("(pointer: coarse)").matches;
    const one = async (engine, shared, i) => {
      const quiet = remembering(engine, wait(shared), memo);
      while (queue.length && !stopped) {
        if (i && i >= d.engines().length) return;          // you are back at the site: the extra engines stop after their game
        await wait(shared)();
        const game = queue.shift(), began = performance.now();
        if (!game || stopped) return;
        try {
          if (await d.analyse(game, acct.name, quiet, signal)) { added += 1; info.games += 1; }
        } catch (err) {
          if (stopped) return;
          if (err && err.name === "AbortError") { queue.unshift(game); continue; }       // your own import goes first
          if (/engine/.test(String(err && err.message))) throw err;       // no engine here: nothing more to do
        }
        info.hits = (info.hits || 0) + quiet.hits; info.asked = (info.asked || 0) + quiet.asked; quiet.hits = quiet.asked = 0;
        if (phone) await new Promise((go) => setTimeout(go, Math.min(4000, (performance.now() - began) / 2)));       // a phone gets half as long to cool as it worked
        else await breathe();
      }
    };
    const ends = await Promise.allSettled(engines.map((engine, i) => one(engine, i === 0 && all.shared, i)));
    if (added) { d.batch(added); added = 0; }
    if (ends.length && ends.every((e) => e.status === "rejected")) throw ends[0].reason;
  }

  (async () => {
    await sleep(START_MS);
    info.running = true;
    while (!stopped) {
      if (!may() || d.busy()) { await sleep(IDLE_MS); continue; }
      const accounts = d.accounts();
      if (!accounts.length) { await sleep(IDLE_MS); continue; }
      let did = false;
      try {
        if (!(await roomLeft())) { await sleep(DONE_MS); continue; }
        for (const acct of accounts) {
          const batch = await (acct.site === "lichess" ? nextLichess(acct) : nextChesscom(acct));
          if (!batch) continue;
          did = true;
          if (batch.games.length) await work(batch, acct);
          if (stopped) return;
          batch.mark();
          break;
        }
      } catch (err) {
        await sleep(err && err.busy ? 90000 : LATER_MS);       // the site did not answer, or no engine: later
        continue;
      }
      await sleep(did ? 300 : DONE_MS);
    }
  })().finally(() => { info.running = false; });

  return { stop() { stopped = true; }, state: () => ({ ...info, here: d.known().size, busy: d.busy(), places: all() }) };
}
