// Chess.com and Lichess, the two places people bring their games from: what stands in their game
// files, how their ratings compare, and how the games get here.
//
// Two rules for the rest of the site:
//   1. A rating of one site is never compared with a number of the other one, or with a fixed level,
//      without onLichess() or onChesscom(): the same player has about 340 points more on Lichess.
//   2. Someone may have an account on both. "Your games" are the ones in the archive, whoever they
//      were played as (yourNames, accountsIn), not the ones of the last name that was typed.

export const SITE_NAME = { chesscom: "Chess.com", lichess: "Lichess" };
export const siteName = (site) => SITE_NAME[site] || "";
export const otherSite = (site) => (site === "lichess" ? "chesscom" : "lichess");
export const USERNAME = /^[A-Za-z0-9_-]{2,30}$/;

/** The switch between the two (siteSwitch in first.js), used like a pull-down menu: value and onchange. */
export function siteBox(name) {
  const all = [...document.querySelectorAll(`input[name="${name}"]`)];
  return {
    get value() { return (all.find((radio) => radio.checked) || all[0]).value; },
    set value(site) { for (const radio of all) radio.checked = radio.value === site; },
    set onchange(run) { for (const radio of all) radio.onchange = run; },
  };
}

// ------------------------------------------------------ what a game file says
/** One line of a PGN's head: tag(pgn, "WhiteElo"). The head ends at the first empty line; the moves behind it are not looked at. */
export function tag(pgn, name) {
  const text = pgn || "", end = text.indexOf("\n\n");
  const line = new RegExp(`^\\[${name} "([^"]*)"\\]`, "m").exec(end < 0 ? text : text.slice(0, end));
  return line ? line[1] : "";
}

/** The site a game was played on: "lichess", "chesscom", or "" for a game from anywhere else. */
export function siteOf(pgn) {
  const at = tag(pgn, "Site");
  if (/lichess\.org/i.test(at)) return "lichess";
  return /chess\.com/i.test(at) || /chess\.com/i.test(tag(pgn, "Link")) ? "chesscom" : "";
}

/** Do these games come from more than one site? Then a list of them says which. */
export function mixed(games) {
  let first = "";
  return games.some((game) => { const site = siteOf(game.pgn); first = first || site; return Boolean(site) && site !== first; });
}

/** The page of a game on the site it was played on, or "". On Lichess it opens at the same move and from your side. */
export function gameLink(pgn, colour = "w", ply = 0) {
  const lichess = /^https?:\/\/(?:www\.)?lichess\.org\/(\w{8})/.exec(tag(pgn, "Site"));
  if (lichess) return `https://lichess.org/${lichess[1]}${colour === "b" ? "/black" : ""}${ply ? `#${ply}` : ""}`;
  const chesscom = /^https:\/\/www\.chess\.com\/[\w/]+$/.exec(tag(pgn, "Link"));
  return chesscom ? chesscom[0] : "";
}

/**
 * The speed of a game by its time control ("300+3"), as its own site counts it: ten minutes are where
 * rapid begins on Chess.com, on Lichess it begins at eight. Both take the clock and 40 times the increment.
 */
export function speedOf(control, site = "") {
  const [base, more] = String(control || "-").split("+").map(Number);
  if (!Number.isFinite(base)) return site === "chesscom" ? "daily" : "correspondence";
  const seconds = base + 40 * (more || 0);
  if (seconds < 180) return "bullet";
  if (site === "chesscom") return seconds < 600 ? "blitz" : "rapid";
  return seconds < 480 ? "blitz" : seconds < 1500 ? "rapid" : "classical";
}

const own = (game, what) => tag(game.pgn, (game.colour === "Black" ? "Black" : "White") + what);

/** The names you play under, out of the games in the archive (records with `colour` and `pgn`). */
export const yourNames = (games) => [...new Set(games.map((game) => own(game, "")).filter(Boolean))];

/** Your accounts as the archive shows them: [{ site, name, games }], the one with the most games first. */
export function accountsIn(games) {
  const all = new Map();
  for (const game of games) {
    const site = siteOf(game.pgn), name = site && own(game, "");
    if (!name) continue;
    const key = `${site} ${name.toLowerCase()}`;
    if (!all.has(key)) all.set(key, { site, name, games: 0 });
    all.get(key).games += 1;
  }
  return [...all.values()].sort((a, b) => b.games - a.games);
}

// -------------------------------------------------------------- ratings
// [Chess.com, Lichess] of the same player: between what 20,000 players gave (chessgoals.com/rating-comparison,
// July 2026) and what 75,000 games say (lichess.org/@/lucb3, April 2025). From 1000 to 2000 those two are at
// most 75 points apart.
const SCALE = [[400, 880], [600, 1060], [800, 1230], [1000, 1390], [1200, 1540], [1400, 1685], [1600, 1820],
  [1800, 1960], [2000, 2110], [2200, 2250], [2400, 2420], [2800, 2800]];

function across(rating, from, to) {
  const next = SCALE.findIndex((row) => rating < row[from]);
  if (next <= 0) {                           // past either end the distance stays what it is there
    const end = SCALE[next ? SCALE.length - 1 : 0];
    return rating + end[to] - end[from];
  }
  const low = SCALE[next - 1], high = SCALE[next];
  return low[to] + ((rating - low[from]) * (high[to] - low[to])) / (high[from] - low[from]);
}

/** What a rating of `site` is on Lichess, and on Chess.com. One of another site stays as it is. */
export const onLichess = (rating, site) => (site === "chesscom" ? Math.round(across(rating, 0, 1)) : rating);
export const onChesscom = (rating, site) => (site === "lichess" ? Math.max(100, Math.round(across(rating, 1, 0))) : rating);

const RECENT = 20;
/**
 * Your rating today: { rating, site, speed }, or null. It is the newest one at the speed and on the site you
 * play most in your last twenty games. Chess.com writes the rating after the game, Lichess the one before it
 * and what the game changed.
 */
export function yourRating(games) {
  const kinds = new Map();
  const at = (game) => String(game.when || game.date), newest = games.slice().sort((a, b) => (at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : 0));
  let seen = 0;
  for (const game of newest) {
    const rating = Number(own(game, "Elo"));
    if (!(rating > 0)) continue;
    const site = siteOf(game.pgn), speed = speedOf(tag(game.pgn, "TimeControl"), site), key = `${site} ${speed}`;
    if (!kinds.has(key)) kinds.set(key, { rating: rating + (Number(own(game, "RatingDiff")) || 0), site, speed, games: 0 });
    kinds.get(key).games += 1;
    if (++seen === RECENT) break;
  }
  return [...kinds.values()].sort((a, b) => b.games - a.games)[0] || null;
}

// -------------------------------------------------- the names of openings
/**
 * Chess.com names an opening in a link, where apostrophes, colons and some hyphens are lost: this puts back
 * the ones that belong to a name.
 */
export const openingWords = (name) => name.replace(/\b(King|Queen|Bishop|Alekhine|Bird|Petrov|Philidor|Larsen|Grob|Owen|Anderssen|Van t Kruij)s\b/g, "$1's")
  .replace(/\bCaro Kann\b/, "Caro-Kann").replace(/\b(Nimzo|Bogo|Old|Anglo|Neo) (Indian|Larsen|Grunfeld)\b/g, "$1-$2")
  .replace(/\bKings Fianchetto\b/, "King's Fianchetto").replace(/\bNimzowitsch Larsen\b/, "Nimzowitsch-Larsen");

// ------------------------------------------------------------- downloads
// `download` is app.js's: download(url, { onText, body }) gives the text. onText hears what is there so far
// and ends the download with false.

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The whole games of a PGN text that is still coming in: its last one may be cut off. */
const whole = (text) => text.slice(0, Math.max(0, text.lastIndexOf("\n[Event ")));
const countGames = (text) => (text.match(/^\[Event /gm) || []).length;

// Lichess gives one download at a time, and after "too many requests" it wants a full minute of quiet
// (lichess.org/page/api-tips). So the page waits that minute itself and goes on.
async function patiently(ask, report, signal) {
  for (let tries = 0; ; tries++) {
    try { return await ask(); } catch (err) {
      if (!err || !err.busy || tries === 2) throw err;
      for (let left = 60; left > 0; left--) {
        if (signal && signal.aborted) throw err;
        report(`Lichess asks for a minute's break. Going on in ${left} second${left === 1 ? "" : "s"}…`);
        await pause(1000);
      }
    }
  }
}

// The speeds of standard chess on Lichess. What someone plays in ultraBullet or by mail says little about how they open.
const SPEEDS = "ultraBullet,bullet,blitz,rapid,classical,correspondence", USUAL = "bullet,blitz,rapid,classical";
/** Where Lichess gives out a player's finished games of standard chess, newest first. */
export const lichessUrl = (name, max, since = 0, speeds = SPEEDS) => `https://lichess.org/api/games/user/${encodeURIComponent(name)}?max=${max}` +
  `${since ? `&since=${since}` : ""}&clocks=true&opening=true&finished=true&perfType=${speeds}`;

/**
 * A player's newest games from Lichess as one PGN text, `max` at most. They come in one by one, about 25 a
 * second, so `report` hears how many are in, and `enough(text)` can say that no more are needed.
 */
export function lichessGames(download, name, { max, since = 0, speeds, enough = null, signal = null }, report) {
  return patiently(async () => {
    let had = 0, sofar = "", cut = false;
    const onText = (text) => {
      const now = countGames(text);
      sofar = text;
      if (now === had) return true;
      had = now;
      if (now > 1) report(`Downloading from Lichess: ${now - 1} game${now === 2 ? "" : "s"}`);
      cut = Boolean(enough) && enough(whole(text));
      return !cut;
    };
    report("Downloading from Lichess…");
    try {
      const text = await download(lichessUrl(name, max, since, speeds), { onText });
      return cut ? whole(text) : text;
    } catch (err) {
      if (countGames(whole(sofar))) return whole(sofar);      // the connection broke: what is in, is in
      throw err;
    }
  }, report, signal);
}

/** Games of Lichess by their ids, as PGN. */
export const lichessById = (download, ids, report = () => {}) => patiently(() =>
  download("https://lichess.org/api/games/export/_ids?clocks=true&opening=true", { body: ids.join(",") }), report);

const MONTH_URL = /^https:\/\/api\.chess\.com\/pub\/player\/[a-z0-9_-]{2,30}\/games\/\d{4}\/\d{2}$/;
/** The months in which someone played on Chess.com, newest first, as the addresses of their games. */
export async function chesscomMonths(download, name) {
  const list = JSON.parse(await download(`https://api.chess.com/pub/player/${encodeURIComponent(name.toLowerCase())}/games/archives`));
  return (Array.isArray(list.archives) ? list.archives : []).filter((url) => typeof url === "string" && MONTH_URL.test(url)).reverse();
}

/**
 * A game of Chess.com by its number, as PGN. The site hands out whole months of a player and no single games, so
 * it is looked for in the newest `months` of these players; "" if it is in none of them.
 */
export async function chesscomById(download, names, id, report, months = 3) {
  for (const name of names) {
    report(`Looking for that game among those of ${name}…`);
    for (const url of (await chesscomMonths(download, name)).slice(0, months)) {
      const text = await download(url + "/pgn"), at = text.search(new RegExp(`^\\[Link "[^"]*/${id}"\\]`, "m"));
      if (at < 0) continue;
      const next = text.indexOf("\n[Event ", at);
      return text.slice(text.lastIndexOf("[Event ", at), next < 0 ? undefined : next);
    }
  }
  return "";
}

/** What else Lichess hands out by its link: a chapter of a study as PGN, or the moves that lead to a puzzle. */
export async function lichessPath(download, path) {
  const text = await download(`https://lichess.org/api/${path}`);
  return path.startsWith("puzzle") ? JSON.parse(text).game.pgn : text;
}

/** Someone else's newest games from either site, at least `max` where there are as many, no more than `months` of Chess.com. */
export async function gamesOf(download, site, name, { max, months }, report) {
  if (site === "lichess") return lichessGames(download, name, { max, speeds: USUAL }, report);
  report(`Looking up ${name} on Chess.com…`);
  const texts = [];
  let games = 0;
  for (const [i, url] of (await chesscomMonths(download, name)).slice(0, months).entries()) {
    report(`Downloading from Chess.com: ${i ? `${games} games, one month further back` : "the newest month"}…`);
    const text = await download(url + "/pgn");
    texts.push(text);
    games += countGames(text);
    if (games >= max) break;
  }
  return texts.join("\n\n");
}

/** What Lichess says about a player: { name, games, puzzle } with `puzzle` the puzzle rating once it is sure; null if there is none. */
export async function lichessPlayer(download, name) {
  const user = JSON.parse(await download(`https://lichess.org/api/user/${encodeURIComponent(name)}`));
  if (!user || user.disabled) return null;
  const puzzle = (user.perfs && user.perfs.puzzle) || {};
  return { name: user.username || name, games: Number(user.count && user.count.all) || 0,
    puzzle: puzzle.rating > 0 && !puzzle.prov ? puzzle.rating : null };
}

/**
 * Nobody of this name on `site`: is there someone on the other one? The sentence that says so, or "". A name is
 * sent there only after the site it was meant for has said no.
 */
export async function elsewhere(download, site, name) {
  try {
    if (otherSite(site) === "lichess") {
      const player = await lichessPlayer(download, name);
      return player && player.games ? `Lichess has ${player.name}, with ${player.games.toLocaleString("en-US")} game${player.games === 1 ? "" : "s"}.` : "";
    }
    return (await chesscomMonths(download, name)).length ? `Chess.com has a player called ${name}.` : "";
  } catch (err) { return ""; }
}
