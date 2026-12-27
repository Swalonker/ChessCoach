// When you play your best: your results by the time of day and by the day of the week (Sebastian, 2026-12-26: "on what
// days you play the best and at what time of day you play the best"). A card of the Profile page.
//
// What counts is not how many games you won but how you did against what the two ratings predict, so an evening
// of stronger opponents does not look like a bad evening. A time is named only when luck hardly explains it:
// people plan their games by what stands here. Two more pictures join it when they have something to tell: how you play
// right after a win or a loss, and after how many games in a row you get worse.
// The second card is about stronger and weaker opponents (Sebastian, the same day: "often when you play against somebody
// who's ranked lower than you, you get way less elo points, but you lose a lot"): how many you win, the rating it brought, and
// whether they are worth playing ("say like it's better to avoid these people").
// Hours and days are those of this device, a game counts at the hour it began. Games by mail are left out.

import { listGames, isFinished } from "./core.js?v=2026123131m";
import { SITE_NAME, accountsIn, chesscomMonths, lichessUrl, siteOf, speedOf, tag } from "./sites.js?v=2026123131m";

export const PARTS = [["morning", "Morning", "mornings"], ["afternoon", "Afternoon", "afternoons"], ["evening", "Evening", "evenings"], ["night", "Night", "nights"]]
  .map(([key, name, many]) => ({ key, name, many }));
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((name) => ({ key: name.toLowerCase(), name, many: name + "s" }));
export const AFTER = [["first", "First game"], ["won", "After a win"], ["lost", "After a loss"]].map(([key, name]) => ({ key, name }));
export const TURNS = ["1st", "2nd", "3rd", "4th", "5th", "6th +"].map((name) => ({ key: name, name }));
const partOf = (d) => [3, 0, 1, 2][Math.floor(d.getHours() / 6)];
const dayOf = (d) => (d.getDay() + 6) % 7;

const NEWEST = 1000;         // games: the newest ones, so that it is about how you play now
const MONTHS = 12;           // and how far back they are fetched
const LEAST = 20;            // games in all before there is a card
const DRAWN = 10;            // games at a time before it has a bar
const NAMED = 20;            // and before it can be your best or hardest one ...
const DATES = 6;             // ... on this many different dates
const SITTING = 3600;        // seconds from the start of one game to the next: within them you are still playing on
// How far a time has to stand from all the others, in standard errors: "looks like", and sure. With these, someone
// whose results have nothing to do with the clock is told a best or hardest time by about 1 in 15 of the pictures, and
// for sure by about 1 in 50 (tools/check_besttime.mjs tries it).
const LOOKS = { 3: 2.25, 4: 2.35, 7: 2.55 }, SURE = { 3: 2.85, 4: 2.95, 7: 3.1 };
const CLOSE = 0.05;          // every standard error under this: enough games to say that none stands out

/**
 * One game as [second it began, score 0 to 1, your rating, theirs, site and speed, rating points it brought or null, 0],
 * or null if it does not say. Lichess writes the ratings before the game and the points; Chess.com only the ratings after it.
 */
export function rowOf(pgn, white) {
  const site = siteOf(pgn), day = /^(\d{4})\.(\d\d)\.(\d\d)$/.exec(tag(pgn, "UTCDate")), time = /^(\d\d):(\d\d):(\d\d)$/.exec(tag(pgn, "UTCTime"));
  const score = { "1-0": white ? 1 : 0, "0-1": white ? 0 : 1, "1/2-1/2": 0.5 }[tag(pgn, "Result")];
  const me = Number(tag(pgn, white ? "WhiteElo" : "BlackElo")), them = Number(tag(pgn, white ? "BlackElo" : "WhiteElo"));
  if (!site || !day || !time || score === undefined || !(me > 0) || !(them > 0)) return null;
  const speed = speedOf(tag(pgn, "TimeControl"), site);
  if (["daily", "correspondence"].includes(speed)) return null;
  const began = Date.UTC(day[1], day[2] - 1, day[3], time[1], time[2], time[3]) / 1000;
  const points = tag(pgn, white ? "WhiteRatingDiff" : "BlackRatingDiff");
  return [began, score, me, them, `${site} ${speed}`, points ? Number(points) : /^casual/i.test(tag(pgn, "Event")) ? 0 : null, 0];
}

const USUAL_K = 16, MOST = 60;     // what an even game moves about twice of on Chess.com, and more than any one game does

const mean = (list) => (list.length ? list.reduce((sum, x) => sum + x, 0) / list.length : 0);

// Games of one sitting hang together (a bad evening is five bad games), so the error is counted over dates, not games.
function groupOf(list) {
  const over = mean(list.map((x) => x.over)), dates = new Map();
  for (const x of list) dates.set(x.date, (dates.get(x.date) || 0) + x.over - over);
  const n = list.length, d = dates.size, square = (values) => values.reduce((sum, v) => sum + v * v, 0) / (n * n);
  const error = d > 1 ? Math.sqrt(Math.max(square(list.map((x) => x.over - over)), (square([...dates.values()]) * d) / (d - 1))) : Infinity;
  return { games: n, dates: d, over, error };
}

const percent = (over) => Math.max(0, Math.min(100, Math.round(50 + 100 * over)));

/**
 * The rows, newest first, as games, oldest first: { d, date, score, expected, over (how much better than expected), gap
 * (their rating less yours, before the game), points (rating it brought, or null), about (worked out, not told by the
 * site), turn (which game in a row it was, from 0), before (how the game before it went, or null) }.
 */
function inOrder(rows) {
  const pools = new Map();
  let last = null;
  return rows.slice().reverse().map(([began, score, me, them, pool, told, whole]) => {
    const chesscom = pool.startsWith("chesscom"), was = pools.get(pool);
    pools.set(pool, { me, whole });
    // Chess.com: your rating after this game less the one after the game before it, where none can be missing between them.
    let points = told;
    if (chesscom) {
      points = whole && was && was.whole ? me - was.me : null;
      if (points !== null && (Math.abs(points) > MOST || (score === 1 && points < 0) || (score === 0 && points > 0))) points = null;
    }
    const chance = (mine, theirs) => 1 / (1 + 10 ** ((theirs - mine) / 400));
    // Back to the ratings before the game, or every win would make the opponent look weaker.
    const moved = !chesscom ? 0 : points !== null ? points : USUAL_K * (score - chance(me, them));
    const gap = (them + moved) - (me - moved), expected = chance(0, gap);
    const d = new Date(began * 1000), on = last && began - last.began <= SITTING;
    last = { began, d, date: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, score, expected, over: score - expected, gap, points, pool, about: chesscom, turn: on ? last.turn + 1 : 0, before: on ? last.score : null };
    return last;
  });
}

/** Opponents by their rating against yours, the strongest first: [least gap, name]. */
export const LEVELS = [[150, "150+ above you"], [50, "50 to 150 above"], [-50, "Your level"], [-150, "50 to 150 below"], [-Infinity, "150+ below you"]];
const CLEAR = 2.5;           // standard errors from break-even before it is advice; with five groups, luck alone gives some in about 1 of 10 cards
/**
 * What each group does to your rating: [{ name, games, won, drawn, lost, score, even (the score that keeps your rating), points or
 * null, about, win, loss, verdict: 1 worth it, -1 avoid, 0 about even, null too few games to say }]. Where the games tell the points,
 * those decide: Chess.com and Lichess do not count exactly by the Elo formula, though for someone who plays often the
 * score to break even is within a percent of it (100 points below you: 64%, 200: 76%).
 */
export function byStrength(games) {
  return LEVELS.map(([from, name], i) => {
    const list = games.filter((x) => x.gap >= from && (!i || x.gap < LEVELS[i - 1][0])), n = list.length, known = list.filter((x) => x.points !== null);
    const of = (score) => list.filter((x) => x.score === score).length;
    const gave = (score) => { const those = known.filter((x) => x.score === score && x.points); return those.length >= 5 ? Math.abs(mean(those.map((x) => x.points))) : null; };
    const win = gave(1), loss = gave(0), real = win && loss && known.length >= DRAWN && known.length >= n * 0.8;
    const g = real ? groupOf(known.map((x) => ({ date: x.date, over: x.points / (win + loss) }))) : groupOf(list), far = g.over / g.error;
    const enough = g.games >= NAMED && g.dates >= DATES;
    return { name, games: n, won: of(1), drawn: of(0.5), lost: of(0), score: Math.round(100 * mean(list.map((x) => x.score))),
      even: Math.round(100 * (real ? loss / (win + loss) : mean(list.map((x) => x.expected)))),
      points: known.length >= DRAWN ? known.reduce((sum, x) => sum + x.points, 0) : null, about: known.some((x) => x.about), win, loss,
      verdict: enough && Math.abs(far) >= CLEAR ? Math.sign(far) : enough && g.error <= CLOSE ? 0 : null };
  });
}

/**
 * After how many games in a row your results change: { groups, cut: { games, worse, sure, early, late } or null, steady }.
 * Every place to cut is tried and the clearest one kept, so it has to be as clear as the best of several times.
 */
export function inARow(games) {
  const last = TURNS.length - 1, turn = (x) => Math.min(x.turn, last);
  const groups = TURNS.map((_, i) => { const g = groupOf(games.filter((x) => turn(x) === i)); return { games: g.games, value: g.games ? percent(g.over) : null }; });
  const cuts = [];
  for (let n = 1; n <= last; n++) {
    const early = groupOf(games.filter((x) => x.turn < n)), late = groupOf(games.filter((x) => x.turn >= n));
    if (![early, late].every((g) => g.games >= NAMED && g.dates >= DATES)) continue;
    cuts.push({ games: n, z: (late.over - early.over) / Math.hypot(late.error, early.error), early: percent(early.over), late: percent(late.over), error: Math.max(early.error, late.error) });
  }
  const top = cuts.reduce((a, b) => (a && Math.abs(a.z) >= Math.abs(b.z) ? a : b), null);
  const cut = top && Math.abs(top.z) >= LOOKS[4] ? { ...top, worse: top.z < 0, sure: Math.abs(top.z) >= SURE[4] } : null;
  return { groups, cut, steady: !cut && cuts.length > 1 && cuts.every((c) => c.z > -1) && cuts[1].error <= CLOSE };
}

/**
 * The games in groups: { groups: [{ games, value, z }], best, hardest: { at, sure, value, rest } or null, even }. `value` is
 * your score in 100 against players of your own rating. `even`: there are enough games to say that no time stands out.
 */
export function compare(games, count, groupAt) {
  const list = games.map((x) => ({ at: groupAt(x), date: x.date, over: x.over })).filter((x) => x.at >= 0);
  // How far each time stands from the others; `without`: one that is left out.
  const measure = (without) => Array.from({ length: count }, (_, i) => {
    const g = groupOf(list.filter((x) => x.at === i)), rest = groupOf(list.filter((x) => x.at !== i && x.at !== without));
    const named = i !== without && [g, rest].every((x) => x.games >= NAMED && x.dates >= DATES);
    return { games: g.games, error: g.error, value: g.games ? percent(g.over) : null, rest: percent(rest.over), z: named ? (g.over - rest.over) / Math.hypot(g.error, rest.error) : null };
  });
  const groups = measure(-1);
  const far = (of, sign) => {
    const at = of.reduce((top, g, i) => (g.z !== null && g.z * sign > 0 && (top < 0 || g.z * sign > of[top].z * sign) ? i : top), -1);
    if (at < 0 || Math.abs(of[at].z) < LOOKS[count]) return null;
    return { at, sure: Math.abs(of[at].z) >= SURE[count], value: groups[at].value, rest: groups[at].rest };
  };
  let best = far(groups, 1), hardest = far(groups, -1);
  // Great mornings alone make every evening look bad: the weaker of the two has to stand out among the times that are left.
  if (best && hardest) {
    if (groups[best.at].z >= -groups[hardest.at].z) hardest = far(measure(best.at), -1); else best = far(measure(hardest.at), 1);
  }
  const known = groups.filter((g) => g.z !== null);
  return { groups, best, hardest, even: !best && !hardest && known.length > 1 && known.every((g) => g.error <= CLOSE) };
}

/** The pictures out of the rows: { games, parts, days, after, row, strength }, or null with too few games. */
export function bestTimes(rows) {
  const once = [...new Map(rows.map((r) => [r[0], r])).values()].sort((a, b) => b[0] - a[0]).slice(0, NEWEST);
  if (once.length < LEAST) return null;
  const games = inOrder(once);
  return { games: once.length, parts: compare(games, 4, (x) => partOf(x.d)), days: compare(games, 7, (x) => dayOf(x.d)),
    after: compare(games, 3, (x) => (x.before === null ? 0 : x.before === 1 ? 1 : x.before === 0 ? 2 : -1)), row: inARow(games), strength: strengths(games) };
}

// Each speed of each site has a rating of its own, so their points and their opponents are never added up.
const nameOf = (speed) => speed[0].toUpperCase() + speed.slice(1);
/** Who is worth playing, per speed you play, the most played one first: [{ name, groups }]. */
function strengths(games) {
  const pools = new Map();
  for (const x of games) pools.set(x.pool, [...(pools.get(x.pool) || []), x]);
  const most = [...pools].sort((a, b) => b[1].length - a[1].length).filter(([, list], i) => !i || list.length >= NAMED);
  const sites = new Set(most.map(([pool]) => pool.split(" ")[0])).size;
  return most.map(([pool, list]) => { const [site, speed] = pool.split(" "); return { name: nameOf(speed) + (sites > 1 ? ` · ${SITE_NAME[site]}` : ""), groups: byStrength(list) }; });
}

/** Your rating game by game at every speed, in the shape of stats_rating_trends (statsview.js): [{ site, speed, points }]. */
export function ratingLines(rows) {
  const lines = new Map();
  for (const [began, score, me, , pool] of [...new Map(rows.map((row) => [row[0], row])).values()].sort((a, b) => a[0] - b[0])) {
    if (!lines.has(pool)) lines.set(pool, []);
    const points = lines.get(pool), last = [...points.slice(-9).map((p) => p.my_rating), me];
    points.push({ my_rating: me, avg10: Math.round(mean(last)), played_at: new Date(began * 1000).toISOString(), result: { 1: "Win", 0: "Loss" }[score] || "Draw" });
  }
  return [...lines].map(([pool, points]) => ({ site: pool.startsWith("chesscom") ? "chess.com" : "lichess", speed: pool.split(" ")[1], points }));
}

/** The rows of the games on this device. */
export const rowsHere = (games) => games.map((g) => rowOf(g.pgn, g.colour !== "Black")).filter(Boolean);

// ------------------------------------------------------------ older games
// The games on this device are few, and a best time needs hundreds: the results of the older ones are fetched from
// your own accounts, once a week, without going through their moves. Only the few numbers of rowOf are kept.
const KEEP = "chess-coach.when-games", WEEK = 7 * 86400000;
const read = () => { try { return JSON.parse(localStorage.getItem(KEEP)) || null; } catch (err) { return null; } };
const accountsOf = (games) => { const seen = new Set(); return accountsIn(games).filter((a) => a.games >= 5 && !seen.has(a.site) && seen.add(a.site)); };
// The "2": what was kept before 2026.12.31k lacks the games of Lichess, so it is fetched again.
const whoOf = (accounts) => "2 " + accounts.map((a) => `${a.site}:${a.name.toLowerCase()}`).sort().join(" ");

export function keptRows(games) {
  const kept = read();
  return kept && kept.who === whoOf(accountsOf(games)) && Array.isArray(kept.rows) ? kept.rows : [];
}

/** Fetches them if it is time to: the rows, or null. `stop()` ends it, because the page is gone or an import begins. */
export async function fetchRows(download, games, stop) {
  const accounts = accountsOf(games), who = whoOf(accounts), kept = read();
  if (!accounts.length || (kept && kept.who === who && Date.now() - kept.at < WEEK)) return null;
  const rows = [], since = Date.now() - MONTHS * 31 * 86400000;
  for (const { site, name } of accounts) {
    const add = (text) => {
      const theirs = listGames(text).filter((g) => isFinished(g) && !/^(?!Standard|From Position)./.test(g.headers.Variant || ""));
      const mine = theirs.map((g) => rowOf(g.pgn, (g.headers.White || "").toLowerCase() === name.toLowerCase())).filter(Boolean);
      for (const row of mine) row[6] = 1;          // a whole month, or the newest without a gap
      rows.push(...mine);
      return mine.length;
    };
    if (site === "lichess") {
      add(await download(`${lichessUrl(name, NEWEST, since, "bullet,blitz,rapid,classical")}&moves=false`, { onText: () => !stop() }));
    } else {
      let had = 0;
      for (const url of (await chesscomMonths(download, name)).slice(0, MONTHS)) {
        if (stop()) return null;
        had += add(await download(url + "/pgn", { onText: () => !stop() }));
        if (had >= NEWEST) break;
      }
    }
    if (stop()) return null;
  }
  rows.sort((a, b) => b[0] - a[0]);
  try { localStorage.setItem(KEEP, JSON.stringify({ who, at: Date.now(), rows: rows.slice(0, NEWEST) })); } catch (err) { /* no room: again next time */ }
  return rows;
}

// --------------------------------------------------------------- the card
const SKY = {
  morning: `<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9.5 6.500 12 4l2.500 2.500M4.500 11.500l1.500 1M19.500 11.500l-1.500 1"/>`,
  afternoon: `<circle cx="12" cy="12" r="4.500"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M5.300 18.700l1.800-1.800M16.900 7.100l1.800-1.800"/>`,
  evening: `<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9.500 6.500 12 9l2.500-2.500M4.500 11.500l1.500 1M19.500 11.500l-1.500 1"/>`,
  night: `<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>`,
};
const sky = (key) => (SKY[key] ? `<svg class="bt-sky" viewBox="0 0 24 24" aria-hidden="true">${SKY[key]}</svg>` : "");

const line = (say, how = "") => `<p class="bt-say"><b>${say}</b>${how ? `<span>${how}</span>` : ""}</p>`;

function words(result, names, dayparts) {
  const { best, hardest, even } = result, at = (x) => (dayparts ? (names[x.at].key === "night" ? "at night" : `in the ${names[x.at].key}`) : `on ${names[x.at].many}`);
  const rest = dayparts ? "the rest of the day" : "on the other days";
  const lines = [];
  if (best) lines.push([best.sure ? `You play best ${at(best)}` : `You seem to play best ${at(best)}`, `${best.value}%, against ${best.rest}% ${rest}`]);
  if (hardest) lines.push([hardest.sure ? `Your hardest games are ${at(hardest)}` : `Your hardest games seem to be ${at(hardest)}`, `${hardest.value}%, against ${hardest.rest}% ${rest}`]);
  if (!lines.length) lines.push([even ? (dayparts ? "No time of day stands out" : "No day stands out") : (dayparts ? "No best time of day yet" : "No best day yet"), ""]);
  return lines.map(([say, how]) => line(say, how)).join("");
}

/** What a win or a loss does to your next game, or "" if the games do not tell. */
function afterWords({ groups, best, hardest }) {
  const how = (x) => `${x.value}%, against ${x.rest}% in your other games`;
  const at = (x) => ["in your first game of a session", "right after a win", "right after a loss"][x.at];
  let out = hardest ? line(`You ${hardest.sure ? "" : "seem to "}play worst ${at(hardest)}`, how(hardest)) : "";
  if (best) out += line(`You ${best.sure ? "" : "seem to "}play best ${at(best)}`, how(best));
  if (!out && groups[2].z !== null && groups[2].z > -1 && groups[2].error <= CLOSE) out = line("A loss does not throw you off", `${groups[2].value}% in the next game, against ${groups[2].rest}% in the others`);
  return out;
}

function rowWords({ cut, steady }) {
  if (steady) return line("You keep your level, game after game");
  if (!cut) return "";
  const n = cut.games, games = n === 1 ? "one game" : `${["", "", "two", "three", "four", "five"][n]} games in a row`, how = `${cut.early}% up to there, ${cut.late}% after that`;
  return cut.worse ? line(`You ${cut.sure ? "" : "seem to "}get worse after ${games}`, how) : line(`You ${cut.sure ? "" : "seem to "}get better after ${games}`, how);
}

// A bar per time, up or down from an even score against players of your own rating.
function chart(result, names, dayparts) {
  const { groups, best, hardest, cut } = result, drawn = groups.filter((g) => g.games >= DRAWN);
  const reach = Math.max(10, ...drawn.map((g) => Math.abs(g.value - 50)));
  return `<div class="bt-cols${dayparts ? "" : " bt-days"}">${groups.map((g, i) => {
    const on = g.games >= DRAWN, tall = on ? Math.max(1.5, (50 * Math.abs(g.value - 50)) / reach) : 0, up = g.value >= 50;
    const cls = best && best.at === i ? " best" : hardest && hardest.at === i ? " hardest" : cut && i >= cut.games ? (cut.worse ? " hardest" : " best") : "";
    return `<div class="bt-col${cls}${on ? "" : " few"}">
      <span class="bt-val">${on ? `${g.value}%` : "–"}</span>
      <span class="bt-track">${on ? `<i style="height:${tall.toFixed(1)}%;${up ? "bottom" : "top"}:50%"></i>` : ""}</span>
      ${sky(names[i].key)}<span class="bt-lab">${names === DAYS ? names[i].name.slice(0, 3) : names[i].name}</span>
      <span class="bt-n">${g.games}${dayparts ? ` game${g.games === 1 ? "" : "s"}` : ""}</span></div>`;
  }).join("")}</div>`;
}

export function bestTimesHtml(found, tag = "") {
  const after = afterWords(found.after), row = rowWords(found.row);
  const pictures = [words(found.parts, PARTS, true) + chart(found.parts, PARTS, true), words(found.days, DAYS, false) + chart(found.days, DAYS, false),
    after && after + chart(found.after, AFTER, true), row && row + chart(found.row, TURNS, false)].filter(Boolean);
  return `<h3>When you play your best${tag}</h3>
    <div class="bt-both${pictures.length === 3 ? " bt-three" : ""}">${pictures.map((html) => `<div>${html}</div>`).join("")}</div>
    <p class="bt-foot">Score against players of your rating · ${found.games} games</p>`;
}

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
const ADVICE = { 1: ["Worth it", "good"], "-1": ["Better to avoid", "bad"], 0: ["About even", ""], null: ["Not enough games yet", "few"] };
/** Who is worth playing: a bar per group with your score, and a mark at the score that keeps your rating where it is. */
export function strengthHtml(speeds, at = 0, tag = "") {
  const all = speeds[at].groups.filter((g) => g.games), about = all.some((g) => g.points !== null && g.about);
  const row = (g) => { const [say, cls] = ADVICE[g.verdict]; return `<div class="bs-row ${cls}">
      <div class="bs-top"><b>${g.name}</b><span class="bs-say">${say}</span></div>
      <div class="bs-track" role="img" aria-label="Your score ${g.score}%, ${g.even}% keeps your rating"><i style="width:${g.score}%"></i><u style="left:${g.even}%"></u></div>
      <div class="bs-facts"><span><b>${Math.round((100 * g.won) / g.games)}%</b> won, ${g.won} of ${g.games}</span>
        ${g.win !== null && g.loss !== null ? `<span>win +${Math.round(g.win)}, loss −${Math.round(g.loss)}</span>` : ""}
        ${g.points === null ? "" : `<span class="bs-points"><b>${g.about ? "≈ " : ""}${signed(g.points)}</b> rating</span>`}</div></div>`; };
  const choose = speeds.length > 1 ? `<div class="speed-switch">${speeds.map((x, i) => `<button data-at="${i}" aria-pressed="${i === at}">${x.name}</button>`).join("")}</div>` : "";
  return `<h3>Who is worth playing${tag}</h3>${choose}<div class="bs-rows">${all.map(row).join("")}</div>
    <div class="st-legend bs-legend"><span><i class="bs-score"></i>Your score, a draw counts half</span><span><i class="bs-mark"></i>Keeps your rating where it is</span></div>
    ${about ? `<p class="bt-foot">≈ Worked out from your rating after each game: Chess.com does not give the points.</p>` : ""}`;
}

/** Draws both cards now from what is here, and again when the older games are in. */
export async function mountBestTimes(card, strength, { games, download, busy, newTag, tell }) {
  const here = rowsHere(games), draw = (rows) => {
    const found = bestTimes(rows);
    card.hidden = !found;
    strength.hidden = !found;
    if (!found) return;
    card.innerHTML = bestTimesHtml(found, newTag("best-time"));
    const show = (at) => {
      strength.innerHTML = strengthHtml(found.strength, at, newTag("best-time"));
      for (const b of strength.querySelectorAll(".speed-switch button")) b.onclick = () => { show(Number(b.dataset.at)); strength.querySelectorAll(".speed-switch button")[b.dataset.at].focus(); };
    };
    show(0);
  };
  draw([...here, ...keptRows(games)]);
  if (!download) return;
  try {
    const rows = await fetchRows(download, games, () => !document.body.contains(card) || busy());
    if (rows && document.body.contains(card)) { draw([...here, ...rows]); tell(); }
  } catch (err) { /* the site does not answer: next time */ }
}
