// The numbers of the Profile page: your games and your training, counted by SQL.
//
// The numbers come from the account's warehouse in Supabase (supabase/migrations/20261221000000_warehouse.sql):
// each section is one stats_* function, called here through account.rpc().
// Every count is over the games of all sites together; ratings stay per site
// (stats_sites, stats_rating_trends: supabase/migrations/20261224000000_sites.sql).
// Only the mistakes card is counted here, from the games on this device (slipsCard); the time of day and the strength of opponents are in besttime.js.

import { BADGES } from "./core.js?v=20261230t";
import { loadIndex } from "./courses.js?v=20261230t";
import { keptRows, ratingLines, rowsHere } from "./besttime.js?v=20261230t";
import { british, dayText } from "./pieces.js?v=20261230t";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pct = (n) => (n === null || n === undefined ? "–" : Math.round(Number(n)) + "%");
const num = (n, digits = 1) => (n === null || n === undefined ? "–" : Number(n).toFixed(digits).replace(/\.0+$/, ""));
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (err) { return "UTC"; } };

const FUNCTIONS = [
  ["summary", "stats_summary", () => ({})],
  ["openings", "stats_openings", () => ({ min_games: 2 })],
  ["phases", "stats_phases", () => ({})],
  ["trend", "stats_rating_trend", () => ({})],
  ["clock", "stats_clock", () => ({})],
  ["training", "stats_training", () => ({ tz: tz() })],
  ["plan", "stats_plan", () => ({ days: 7 })],
  ["learning", "stats_learning", () => ({ horizon_days: 30 }), "optional"],
  ["sites", "stats_sites", () => ({}), "optional"],
  ["trends", "stats_rating_trends", () => ({}), "optional"],
];

const SITE_NAME = { lichess: "Lichess", "chess.com": "Chess.com", e4c5: "e4c5", other: "Other" };
const siteName = (s) => SITE_NAME[s] || s;

const wideScreen = () => window.matchMedia("(min-width: 960px)").matches;
const isUp = (n) => (n > 0 ? "st-up" : n < 0 ? "st-down" : "");
const dot = (site) => `<i class="st-dot st-dot-${esc(String(site).replace(/[^a-z0-9]/gi, "").toLowerCase())}"></i>`;

let unsubscribe = null;
let kept = null;          // what the account answered last: { who, data, titles }, so that Back shows the page at once

/** Fills the two parts of the Profile page: `rating` above what your games on this device say, `more` below it. */
export function mountStats(deps) {
  const { rating, more, account } = deps;
  if (unsubscribe) { unsubscribe(); unsubscribe = null; }
  drawOverview(deps);
  if (!account.enabled) {
    more.innerHTML = `<div class="card"><p>Ratings, openings and training are counted on <a href="https://e4c5.org/profile">e4c5.org</a>, with an account.</p></div>`;
    return;
  }
  const wait = `<div class="card st-wait"><p class="muted">Counting your games…</p></div>`;
  const draw = (snap) => {
    if (snap.waiting) { rating.innerHTML = kept ? "" : wait; if (kept) show(deps); return; }
    if (snap.signedIn) return load(deps, snap.email, wait);
    kept = null;
    rating.innerHTML = "";
    more.innerHTML = `<div class="card st-login"><h3>Your rating, openings and training</h3><button class="btn" id="st-login">Log in to see yours</button></div>
      <div class="st-example" aria-hidden="true" inert><p class="eyebrow">Example</p><div class="me-stats">${example(deps)}</div></div>`;
    more.querySelector("#st-login").onclick = deps.login;
  };
  const keyOf = (snap) => (snap.waiting ? "wait" : snap.signedIn ? "in" : "out");
  let last = null;
  const hear = (snap) => {
    if (!document.body.contains(more)) { if (unsubscribe) { unsubscribe(); unsubscribe = null; } return; }      // another page is showing now
    if (keyOf(snap) === last) return;
    last = keyOf(snap);
    draw(snap);
  };
  unsubscribe = account.subscribe(hear);
  hear(account.snapshot());
}

async function load(deps, who, wait) {
  const { rating, more, account, games } = deps;
  if (kept && kept.who === who) show(deps); else { kept = null; rating.innerHTML = wait; more.innerHTML = ""; }
  const results = await Promise.allSettled(FUNCTIONS.map(([, fn, args]) => account.rpc(fn, args())));
  const titles = await loadIndex().then((list) => new Map(list.map((c) => [c.id, c.title]))).catch(() => new Map());
  if (!document.body.contains(more)) return;
  const data = {};
  let missing = false, failed = null;
  FUNCTIONS.forEach(([key, , , optional], i) => {
    const r = results[i];
    if (r.status === "fulfilled") data[key] = r.value;
    else if (optional) { /* its migration may not be run yet */ }
    else {
      const code = r.reason && (r.reason.code || "");
      if (code === "PGRST202" || code === "42883") missing = true;
      else failed = failed || r.reason;
    }
  });
  if (!data.summary) {
    if (kept) return;                       // the numbers of a minute ago are still on the page
    rating.innerHTML = missing ? `<div class="card"><h3>Not switched on yet</h3><p class="muted">The stats database is still being set up.</p></div>`
      : `<div class="card"><p>Your stats could not be loaded. ${esc(failed && failed.message ? failed.message : "")}</p><button class="btn secondary" id="st-retry">Try again</button></div>`;
    const retry = rating.querySelector("#st-retry");
    if (retry) retry.onclick = () => load(deps, who, wait);
    return;
  }
  if (!data.summary.games) {
    rating.innerHTML = games().length ? `<div class="card"><p class="muted">Your games are on their way to your account. Look again in a minute.</p></div>` : "";
    return;
  }
  if (kept && JSON.stringify(kept.data) === JSON.stringify(data)) return;       // it is on the page already
  kept = { who, data, titles };
  show(deps);
}

const OTHER_SPEED = 10;     // games at another speed before it has a line
const chosen = {};          // the speed you look at, per site
const speedSwitch = (i, all, at) => `<div class="speed-switch">${all.map((t, k) => `<button data-at="${i} ${k}" aria-pressed="${k === at}">${esc(t.speed[0].toUpperCase() + t.speed.slice(1))}</button>`).join("")}</div>`;

/** Your older games are in (besttime.js): the charts may have more speeds now. */
export function moreGames(deps) { if (!document.body.contains(deps.rating)) return; if (kept) show(deps); else drawOverview(deps); }

// One rating chart per site (Lichess and Chess.com ratings are not on the same scale), each with the speeds you play
// there: [[line, line …], …]. The account draws the speed you play most on a site, the others come from your games
// here, each a line of its own: "I only play rapid, but if you play blitz, it's in there as well, right?" (Sebastian,
// 2026-12-26). So does the whole chart of a site the account has none of.
function speedsOf(data, games, enough = OTHER_SPEED) {
  const lines = ratingLines([...rowsHere(games), ...keptRows(games)]).filter((l) => l.points.length >= enough).sort((a, b) => b.points.length - a.points.length);
  const trends = (Array.isArray(data.trends) && data.trends.length ? data.trends : data.trend ? [data.trend] : []).filter(hasChart);
  const known = trends.map((t) => [t, ...lines.filter((l) => l.site === t.site && l.speed !== t.speed)]);
  const rest = [...new Set(lines.map((l) => l.site))].filter((site) => !known.some(([t]) => t.site === site));
  return [...known, ...rest.map((site) => lines.filter((l) => l.site === site))];
}

// Draws the charts of `speeds` with `card(i, line, choose)` into `box`; the speed you choose is drawn in its place.
const atSpeed = (all) => Math.max(0, all.findIndex((t) => t.speed === chosen[all[0].site]));
const chartOf = (speeds, i, card) => { const all = speeds[i], at = atSpeed(all); return card(i, all[at], all.length > 1 ? speedSwitch(i, all, at) : ""); };
function chooseSpeed(box, speeds, card, e) {
  const button = e.target.closest(".speed-switch button");
  if (!button) return false;
  const [i, k] = button.dataset.at.split(" ").map(Number);
  chosen[speeds[i][0].site] = speeds[i][k].speed;
  button.closest(".st-rating").outerHTML = chartOf(speeds, i, card);
  box.querySelector(`.speed-switch button[data-at="${i} ${k}"]`).focus();
  return true;
}

// The Overview: those charts with the forecast, there at once from the games on this device. A tap opens Stats, where
// it says why (Sebastian, 2026-12-26: "when you click it, you go to stats so that you see the graph, and then the
// stats tells you why it is this way").
function drawOverview(deps) {
  const box = deps.charts;
  if (!box) return;
  const { data, titles } = kept || { data: {}, titles: new Map() }, speeds = speedsOf(data, deps.games(), 3);
  box.hidden = !speeds.length;
  const width = !wideScreen() ? 340 : speeds.length > 1 ? 520 : 1080;
  const card = (i, line, choose) => trendCard(line, data.learning, (id) => COURSE_NAME[id] || titles.get(id) || id, null, width, choose, true);
  box.innerHTML = `<div class="st-ratings">${speeds.map((_, i) => chartOf(speeds, i, card)).join("")}</div>`;
  box.onclick = (e) => { if (!chooseSpeed(box, speeds, card, e) && e.target.closest(".st-rating")) deps.toStats(); };
}

function show(deps) {
  const { data, titles } = kept, { rating, more, newTag } = deps;
  const nameOf = (id) => COURSE_NAME[id] || titles.get(id) || id;
  drawOverview(deps);
  const speeds = speedsOf(data, deps.games());
  const sites = Array.isArray(data.sites) ? data.sites.filter((x) => x.games) : [];
  const learnt = learningCard(data.learning, nameOf, newTag("stats-forecast"));
  // The chart on a computer: half the page, two thirds beside the courses, or all of it.
  const width = !wideScreen() ? 340 : speeds.length > 1 ? 520 : learnt ? 700 : 1080;
  const card = (i, line, choose) => trendCard(line, data.learning, nameOf, sites.find((x) => x.site === line.site), width, choose);
  const charts = speeds.map((_, i) => chartOf(speeds, i, card));
  const rest = sites.length > 1 ? sites.filter((x) => !speeds.some(([t]) => t.site === x.site)) : [];
  rating.innerHTML = [
    charts.length || learnt ? `<div class="st-ratings${charts.length === 1 && learnt ? " beside" : ""}">${charts.join("")}${learnt}</div>` : "",
    rest.length ? `<div class="card st-card st-rest">${rest.map(siteLine).join("")}</div>` : "",
    data.plan && data.plan.length ? planCard(data.plan, data.openings || [], deps) : "",
  ].join("");
  rating.onclick = (e) => chooseSpeed(rating, speeds, card, e);
  const row = (...cards) => (cards.some(Boolean) ? `<div class="st-pair">${cards.join("")}</div>` : "");
  more.innerHTML = [
    data.openings ? openingsCard(data.openings, deps) : "",
    row(slipsCard(data.phases, deps), data.training ? trainingCard(data.training) : "", data.clock ? clockCard(data.clock) : ""),
  ].join("");
  countSmall(deps);
  for (const b of [...rating.querySelectorAll("[data-go]"), ...more.querySelectorAll("[data-go]")]) b.onclick = () => deps.open(b.dataset.go);
}

// ------------------------------------------------------------ without an account
// What the page looks like, drawn from made-up numbers: a rating that climbs, with the days two
// courses were started, and two openings.
function example(deps) {
  const day = (i) => new Date(Date.UTC(2026, 8, 1 + i * 2)).toISOString();
  const rating = Array.from({ length: 56 }, (_, i) => Math.round(1190 + 4.1 * i + 19 * Math.sin(i * 1.7) + 15 * Math.sin(i * 0.55 + 2)));
  const points = rating.map((my_rating, i) => {
    const last = rating.slice(Math.max(0, i - 9), i + 1);
    return { my_rating, avg10: Math.round(last.reduce((a, b) => a + b, 0) / last.length), played_at: day(i), result: "win" };
  });
  const names = { "rep-london": "The London System", "tactics-double": "Double attacks" };
  const learning = { site: "Chess.com", speed: "rapid", horizon_days: 30, elo_per_mistake: -52, cut: 20,
    starts: [{ topic: "rep-london", first_at: day(17), before: 1231, after: 1276, change: 45 },
      { topic: "tactics-double", first_at: day(36), before: 1322, after: 1361, change: 39 }],
    forecast: [{ course_id: "tactics-double", gain: 35, low: 15, high: 60, mistakes_per_game: 1.2 }] };
  return `<div class="st-ratings beside">${trendCard({ site: "Chess.com", speed: "rapid", points }, learning, (id) => names[id],
      { games: 184, score: 54, mistakes_per_game: 3.1, wins: 94, draws: 11, losses: 79 }, wideScreen() ? 700 : 340)}${learningCard(learning, (id) => names[id])}</div>`
    + openingsCard([
      { family: "London System", colour: "w", games: 46, score: 61, mistakes: 2.4, wins: 27, draws: 2, losses: 17, line: "d4 d5 Bf4 Nf6 e3" },
      { family: "Caro-Kann Defense", colour: "b", games: 38, score: 45, mistakes: 3.6, wins: 16, draws: 2, losses: 20, line: "e4 c6 d4 d5" }], deps);
}

// ------------------------------------------------------------ pieces
// Wins, draws and losses as one bar, each part labelled with its count.
function wdl(w, d, l) {
  const total = w + d + l || 1;
  const part = (n, cls, name) => (n ? `<span class="st-${cls}" style="flex:${n}" title="${n} ${name}">${n / total >= 0.12 ? n : ""}</span>` : "");
  return `<div class="st-wdl" role="img" aria-label="${w} won, ${d} drawn, ${l} lost">${part(w, "win", "won")}${part(d, "draw", "drawn")}${part(l, "loss", "lost")}</div>`;
}

const legend = `<div class="st-legend"><span><i class="st-win"></i>Won</span><span><i class="st-draw"></i>Drawn</span><span><i class="st-loss"></i>Lost</span></div>`;

// Upright bars: [{label, value, text, sub, title}], heights against `max`.
function columns(items, max, cls = "") {
  const top = max || Math.max(1, ...items.map((x) => Number(x.value) || 0));
  return `<div class="st-cols ${cls}">${items.map((x) => `
    <div class="st-col" title="${esc(x.title || "")}">
      <span class="st-val">${esc(x.text)}</span>
      <span class="st-bar-wrap"><span class="st-bar${x.cls ? " " + x.cls : ""}" style="height:${Math.max(2, (100 * (Number(x.value) || 0)) / top)}%"></span></span>
      <span class="st-lab">${esc(x.label)}</span>
      ${x.sub ? `<span class="st-sub">${esc(x.sub)}</span>` : ""}
    </div>`).join("")}</div>`;
}

// Bars lying down: [{label, value, text, title}].
function rows(items, max) {
  const top = max || Math.max(1, ...items.map((x) => Number(x.value) || 0));
  return `<div class="st-rows">${items.map((x) => `
    <div class="st-row" title="${esc(x.title || "")}"><span class="st-row-lab">${esc(x.label)}</span>
      <span class="st-row-track"><span class="st-row-bar" style="width:${Math.max(1, (100 * (Number(x.value) || 0)) / top)}%"></span></span>
      <span class="st-row-val">${esc(x.text)}</span></div>`).join("")}</div>`;
}

// ------------------------------------------------------------ sections
// The games of one site: how many, the score and how they ended.
function siteLine(x) {
  return `<div class="st-site"><p class="st-om">${x.site ? `${dot(x.site)}<b>${esc(siteName(x.site))}</b> · ` : ""}${x.all ? "All speeds · " : ""}${x.games} games · <b class="${isUp(x.score >= 55 ? 1 : x.score <= 45 ? -1 : 0)}">${pct(x.score)}</b> score · ${num(x.mistakes_per_game)} mistakes a game</p>
    ${wdl(x.wins, x.draws, x.losses)}</div>`;
}

const chartPoints = (t) => (t.points || []).filter((p) => p.my_rating).slice(-150);
const hasChart = (t) => chartPoints(t).length >= 3;
const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "±") + Math.abs(n);

// `site`: the row of stats_sites for this chart; `width`: how wide it is drawn, so that its words keep their size.
function trendCard(t, learning, nameOf, site, width, choose = "", brief = false) {
  const pts = chartPoints(t);
  const L = learning && learning.site === t.site && learning.speed === t.speed ? learning : null;
  const day = (p) => dayText(p.played_at);
  // When you started each course: the first game on or after that day.
  const starts = (L ? L.starts || [] : []).slice(-6).map((s, k) => ({ ...s, k, i: pts.findIndex((p) => p.played_at >= s.first_at) }))
    .filter((s) => s.i > 0);
  const best = L && L.forecast && L.forecast[0];
  const W = width, H = W > 340 ? 220 : 160, padL = 34, padR = best ? 46 : 8, padT = 16, padB = 20;
  const lastP = pts[pts.length - 1], first = pts[0];
  const vals = pts.flatMap((p) => [p.my_rating, p.avg10]).concat(best ? [lastP.avg10 + best.high] : []);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const span = Math.max(40, hi - lo); lo = Math.floor((lo - span * 0.08) / 10) * 10; hi = Math.ceil((hi + span * 0.08) / 10) * 10;
  const x = (i) => padL + ((W - padL - padR) * i) / (pts.length - 1);
  const y = (v) => padT + ((H - padT - padB) * (hi - v)) / (hi - lo || 1);
  const path = (key) => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join("");
  const change = lastP.avg10 - first.avg10;
  const ticks = [lo, Math.round((lo + hi) / 20) * 10, hi];
  const marks = starts.map((s) => `<g class="st-start"><line x1="${x(s.i).toFixed(1)}" x2="${x(s.i).toFixed(1)}" y1="${padT}" y2="${H - padB}"/>
      <circle cx="${x(s.i).toFixed(1)}" cy="${padT - 7}" r="6.5"/><text x="${x(s.i).toFixed(1)}" y="${padT - 4.5}" text-anchor="middle">${s.k + 1}</text>
      <title>${esc(nameOf(s.topic))}, ${esc(dayText(Date.parse(s.first_at)))}</title></g>`).join("");
  let ahead = "";
  if (best) {
    const x0 = x(pts.length - 1), x1 = W - 6, y0 = y(lastP.avg10);
    ahead = `<path class="st-band" d="M${x0},${y0} L${x1},${y(lastP.avg10 + best.high)} L${x1},${y(lastP.avg10 + best.low)} Z"/>
      <line class="st-ahead" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y(lastP.avg10 + best.gain)}"/>
      <text class="st-axis st-ahead-t" x="${x1}" y="${y(lastP.avg10 + best.gain) - 5}" text-anchor="end">${signed(best.gain)}</text>`;
  }
  return `<div class="card st-card st-rating"><div class="st-rating-top"><h3>${dot(t.site)}${esc(siteName(t.site))}</h3>
      <p class="st-big">${lastP.my_rating}<span class="${change >= 0 ? "st-up" : "st-down"}">${change >= 0 ? "+" : "−"}${Math.abs(Math.round(change))}</span>
        <small>${esc(t.speed)}</small></p>${brief ? `<button class="st-why">Why? ›</button>` : ""}</div>${choose}
    <svg class="st-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="Rating from ${first.my_rating} to ${lastP.my_rating}">
      ${ticks.map((v) => `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" class="st-grid"/><text x="${padL - 4}" y="${y(v) + 3}" class="st-axis" text-anchor="end">${v}</text>`).join("")}
      ${marks}
      <path d="${path("my_rating")}" class="st-raw"/>
      <path d="${path("avg10")}" class="st-avg"/>
      ${ahead}
      ${pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.my_rating).toFixed(1)}" r="6" class="st-hit"><title>${esc(day(p))}: ${p.my_rating} (${esc(p.result)})</title></circle>`).join("")}
      <text x="${padL}" y="${H - 4}" class="st-axis">${esc(day(first))}</text>
      <text x="${W - padR}" y="${H - 4}" class="st-axis" text-anchor="end">${esc(day(lastP))}</text>
    </svg>
    <div class="st-legend"><span><i class="st-key-raw"></i>Each game</span><span><i class="st-key-avg"></i>Last 10 games</span>${starts.length ? `<span><i class="st-key-start"></i>Started a course</span>` : ""}${best ? `<span><i class="st-key-ahead"></i>With ${esc(nameOf(best.course_id))}</span>` : ""}</div>
    ${brief && best ? `<p class="st-soon"><b>${signed(best.gain)}</b><span>Forecast for ${L.horizon_days} days with ${esc(nameOf(best.course_id))}</span></p>` : ""}
    ${site ? siteLine({ ...site, site: "", all: Boolean(choose) }) : ""}
  </div>`;
}

// What you studied and what your rating did after it, and the course that promises most. The numbers are those in the chart.
function learningCard(L, nameOf, tag = "") {
  if (!L) return "";
  const starts = (L.starts || []).slice(-6), forecast = (L.forecast || []).slice(0, 4);
  if (!starts.length && !forecast.length) return "";
  const startList = starts.length ? `<div><h4>When you started</h4><div class="st-starts">${starts.map((s, k) => `
      <div class="st-srow"><span class="st-num">${k + 1}</span><span class="st-sname"><b>${esc(nameOf(s.topic))}</b><small>${esc(dayText(Date.parse(s.first_at)))}</small></span>
        <span class="st-sval">${s.before && s.after ? `${s.before} → ${s.after} <b class="${isUp(s.change)}">${signed(s.change)}</b>` : "–"}</span></div>`).join("")}</div></div>` : "";
  const next = forecast.length ? `<div><h4>Forecast · ${L.horizon_days} days</h4><div class="st-fc">${forecast.map((f) => `
      <div class="st-frow"><span class="st-sname"><b>${esc(nameOf(f.course_id))}</b><small>${num(f.mistakes_per_game)} mistakes a game it trains</small></span>
        <span class="st-fgain"><b>${signed(f.gain)}</b><small>${f.low}–${f.high}</small></span>
        <button class="btn small" data-go="${esc(f.course_id)}">Start</button></div>`).join("")}</div></div>` : "";
  return `<div class="card st-card st-learning"><h3>Courses and your rating${tag}</h3><div class="st-learning-parts">${startList}${next}</div></div>`;
}

function openingsCard(list, deps) {
  if (!list.length) return "";
  const board = (o) => {
    try {
      const chess = new deps.Chess();
      const sans = String(o.line || "").split(" ").filter(Boolean);
      let last = [];
      for (const san of sans) { const m = chess.move(san); last = [m.from, m.to]; }
      return deps.stillBoard(chess.fen(), o.colour, last);
    } catch (err) { return ""; }
  };
  const written = (line) => String(line || "").split(" ").filter(Boolean)
    .map((m, i) => (i % 2 ? m : `${i / 2 + 1}. ${m}`)).join(" ");
  return `<div class="card st-card"><h3>Openings</h3>${legend}
    <div class="st-openings" style="--n:${[3, 5, 6].includes(Math.min(8, list.length)) ? 3 : Math.min(4, list.length)}">${list.slice(0, 8).map((o) => `
      <div class="st-orow">
        <div class="st-ob">${board(o)}</div>
        <div class="st-oi">
          <div class="st-on"><b>${esc(british(o.family))}</b><span class="st-score ${o.score >= 55 ? "st-up" : o.score <= 45 ? "st-down" : ""}">${pct(o.score)}</span></div>
          <div class="st-om">${o.colour === "w" ? "White" : "Black"} · ${o.games} games · ${num(o.mistakes)} mistakes a game</div>
          ${wdl(o.wins, o.draws, o.losses)}
          <div class="st-line-text">${esc(written(o.line))}</div>
        </div>
      </div>`).join("")}</div></div>`;
}

const PHASES = ["opening", "middlegame", "endgame"];
const NEWEST = 20;                        // the games whose slips are counted by weight
const newest = (games) => games.filter((g) => g.pgn).sort((a, b) => String(b.when || b.date || "").localeCompare(String(a.when || a.date || ""))).slice(0, NEWEST);
const yours = (g) => g.mistakes.filter((m) => !m.lichess);
const phaseIn = (m) => String(m.phase || "").toLowerCase();

// Counted from the games on this device, in the shape of stats_phases.
function phasesOf(games) {
  const per = (list, k) => list.reduce((n, g) => n + yours(g).filter((m) => phaseIn(m) === k).length, 0) / list.length;
  const months = new Map(), tags = new Map();
  for (const g of games) {
    const month = String(g.date || "").slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(month)) months.set(month, [...(months.get(month) || []), g]);
    for (const m of yours(g)) if (m.tag) tags.set(m.tag, (tags.get(m.tag) || 0) + 1);
  }
  return { overall: PHASES.map((phase) => ({ phase, per_game: per(games, phase) })),
    tags: [...tags].map(([tag, n]) => ({ tag, n })).sort((a, b) => b.n - a.n).slice(0, 6),
    months: [...months].sort(([a], [b]) => (a < b ? -1 : 1)).map(([month, list]) => ({ month, games: list.length, ...Object.fromEntries(PHASES.map((k) => [k, per(list, k)])) })) };
}

// Every slip has one kind: a missed mate or a missed tactic is a miss, the others go by what they cost.
const SLIPS = [["inaccuracy", "Inaccuracies", BADGES.Inaccuracy], ["mistake", "Mistakes", BADGES.Mistake],
  ["miss", "Misses", { icon: "✕", color: "#b0705f" }], ["blunder", "Blunders", BADGES.Blunder]];
const slipKind = (m) => (/^Missed/.test(m.tag || "") ? "miss" : m.severity === "Blunder" ? "blunder" : "mistake");

function slipsTable(games) {
  const counted = games.filter((g) => g.inaccuracies).length, of = Object.fromEntries(SLIPS.map(([key]) => [key, [0, 0, 0]]));
  for (const g of games) {
    for (const m of yours(g)) { const i = PHASES.indexOf(phaseIn(m)); if (i >= 0) of[slipKind(m)][i] += 1; }
    for (const [phase, n] of Object.entries(g.inaccuracies || {})) of.inaccuracy[PHASES.indexOf(phase.toLowerCase())] += n;
  }
  const line = ([key, name, badge]) => {
    const wait = key === "inaccuracy" && counted < games.length, all = of[key].reduce((a, b) => a + b, 0);
    return `<tr><th scope="row"><i class="st-badge" style="background:${badge.color}">${badge.icon}</i>${name}</th>${
      wait ? `<td colspan="4" class="st-om">${counted} of ${games.length} games</td>` : of[key].map((n) => `<td>${n}</td>`).join("") + `<td><b>${all}</b></td>`}</tr>`;
  };
  return `<thead><tr><td></td><th scope="col">Opening</th><th scope="col">Middle</th><th scope="col">End</th><th scope="col">All</th></tr></thead><tbody>${SLIPS.map(line).join("")}</tbody>`;
}

// The engine may have to look at a game again for its inaccuracies: the row is filled in when it is done.
function countSmall({ more, games, countInaccuracies }) {
  const table = more.querySelector(".st-slips"), list = newest(games());
  if (!table || list.every((g) => g.inaccuracies)) return;
  countInaccuracies(list, () => { table.innerHTML = slipsTable(list); }, () => !document.body.contains(table));
}

function slipsCard(counted, { games }) {
  const all = games(), p = all.length ? phasesOf(all) : counted, list = newest(all);
  if (!p) return "";
  const names = { opening: "Opening", middlegame: "Middlegame", endgame: "Endgame" };
  const overall = (p.overall || []).map((x) => ({ label: names[x.phase] || x.phase, value: x.per_game, text: num(x.per_game, 2) }));
  const slips = list.length ? `<h4>${list.length === 1 ? "Your last game" : `Your last ${list.length} games`}</h4><table class="st-slips">${slipsTable(list)}</table>` : "";
  const months = (p.months || []).slice(-6);
  const top = Math.max(0.1, ...months.flatMap((m) => [m.opening, m.middlegame, m.endgame].map(Number)));
  const monthName = (m) => new Date(m + "-01T12:00:00Z").toLocaleString("en", { month: "short" });
  const trend = months.length > 1 ? `<h4>Month by month</h4><div class="st-months">${months.map((m) => `
      <div class="st-month" title="${esc(m.month)}: ${m.games} games">
        <div class="st-trio">${["opening", "middlegame", "endgame"].map((k) =>
          `<span class="st-bar st-${k}" style="height:${Math.max(2, (100 * Number(m[k])) / top)}%" title="${names[k]}: ${num(m[k], 2)} a game"></span>`).join("")}</div>
        <span class="st-lab">${esc(monthName(m.month))}</span></div>`).join("")}</div>
    <div class="st-legend"><span><i class="st-opening"></i>Opening</span><span><i class="st-middlegame"></i>Middlegame</span><span><i class="st-endgame"></i>Endgame</span></div>` : "";
  const tags = (p.tags || []).length ? `<h4>Most common</h4>${rows(p.tags.map((t) => ({ label: t.tag, value: t.n, text: String(t.n) })))}` : "";
  return `<div class="card st-card"><h3>Mistakes a game</h3>
    ${columns(overall.map((x, i) => ({ ...x, cls: ["st-opening", "st-middlegame", "st-endgame"][i] })))}
    ${slips}${trend}${tags}</div>`;
}

function clockCard(c) {
  const stages = c.stages || [];
  if (!stages.length) return "";
  const low = c.low_clock || {};
  return `<div class="card st-card"><h3>Seconds a move</h3>
    ${columns(stages.map((x) => ({ label: String(x.stage).replace(/^Moves? /, ""), value: x.seconds, text: num(x.seconds) + "s", title: `${x.moves} moves` })))}
    ${low.all ? `<p class="st-note"><b>${low.under_30s}</b> of your ${low.all} mistakes came with under 30 seconds left.</p>` : ""}
  </div>`;
}

function trainingCard(t) {
  const weeks = (t.weeks || []).slice(-12);
  const kinds = t.kinds || [];
  const names = { puzzle: "Puzzles", course: "Course reviews", learn: "New course lines", quiz: "Quiz questions",
    routine: "Daily routine", endgame: "Endgames", drill: "Drills", book: "Book puzzles", path: "Lessons", read: "Book sections" };
  if (!kinds.length) {
    return `<div class="card st-card"><h3>Training</h3><p class="muted">Nothing logged yet.</p></div>`;
  }
  const weekLabel = (w) => { const d = new Date(w + "T12:00:00Z"); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
  const c = t.compare;
  const compare = c ? `<div class="st-compare">
      <div><span>Weeks with more training</span><b>${num(c.more.mistakes, 2)}</b><small>mistakes a game · ${c.more.attempts} tries a week</small></div>
      <div><span>Weeks with less</span><b>${num(c.less.mistakes, 2)}</b><small>mistakes a game · ${c.less.attempts} tries a week</small></div>
    </div>` : "";
  return `<div class="card st-card"><h3>Training</h3>
    ${rows(kinds.map((k) => ({ label: names[k.kind] || k.kind, value: k.n, text: `${k.n} · ${pct(k.solved)}`, title: `${pct(k.solved)} right` })))}
    ${weeks.length > 1 ? `<h4>Tries a week</h4>
      ${columns(weeks.map((w) => ({ label: weekLabel(w.week), value: w.attempts, text: String(w.attempts), title: `${w.solved ?? "–"}% right` })), 0, "st-small st-weeks")}
      <h4>Mistakes a game, same weeks</h4>
      ${columns(weeks.map((w) => ({ label: weekLabel(w.week), value: w.mistakes || 0, text: w.games ? num(w.mistakes) : "", cls: "st-mis",
        title: `${w.games} games${w.rating_change ? `, rating ${w.rating_change > 0 ? "+" : ""}${w.rating_change}` : ""}` })), 0, "st-small st-weeks")}` : ""}
    ${compare}
  </div>`;
}

// ------------------------------------------------------------ your plan
// Rows of stats_plan(7): {day, step, focus, course_id, why, weight}. Each step gets a board
// from your own games: the opening you play, or your costliest mistake of that kind.
const STEP_NAME = { opening: "Study the course", "change-opening": "Try another opening", phase: "Course",
  keep: "Keep going", switch: "Try something else", puzzles: "Puzzles", clock: "Slow down" };
const COURSE_NAME = { puzzles: "Your puzzles", endgames: "Endgames", "tactics-double": "Double attacks",
  "tactics-king": "Attack the king", "tactics-mates": "Checkmate patterns", "tactics-lure": "Lure and deflect",
  "tactics-surprise": "Surprise moves", "endgame-pawns": "Pawns in the ending",
  "endgame-pieces": "Pieces in the ending", "endgame-rooks": "Rook endings", "endgame-essentials": "Endgame Essentials",
  "endgame-five-pawns": "Five-pawn endings" };

function planBoard(row, openings, deps) {
  const games = deps.games ? deps.games() : [];
  const pickMistake = (test) => {
    let best = null;
    for (const g of games) for (const m of g.mistakes || []) {
      if (m.fen && test(m, g) && (!best || m.drop > best.m.drop)) best = { m, g };
    }
    return best ? deps.stillBoard(best.m.fen, best.g.colour === "Black" ? "b" : "w") : "";
  };
  if (row.step === "opening" || row.step === "change-opening") {
    const family = row.focus.replace(/ as (White|Black)$/, ""), colour = / as Black$/.test(row.focus) ? "b" : "w";
    const o = openings.find((x) => x.family === family && x.colour === colour);
    if (o && o.line) {
      try {
        const chess = new deps.Chess();
        let last = [];
        for (const san of o.line.split(" ")) { const m = chess.move(san); last = [m.from, m.to]; }
        return deps.stillBoard(chess.fen(), colour, last);
      } catch (err) { /* fall through to a mistake */ }
    }
    return pickMistake((m, g) => String(m.phase).toLowerCase() === "opening" && String(g.opening || "").startsWith(family));
  }
  if (row.step === "clock") return pickMistake((m) => typeof m.clock === "number" && m.clock < 30);
  const phase = String(row.focus).toLowerCase();
  if (["opening", "middlegame", "endgame"].includes(phase)) return pickMistake((m) => String(m.phase).toLowerCase() === phase);
  return pickMistake(() => true);
}

function dayName(n) {
  if (n === 1) return "Today";
  if (n === 2) return "Tomorrow";
  const d = new Date(Date.now() + (n - 1) * 86400000);
  return d.toLocaleDateString("en", { weekday: "long" });
}

function planCard(rows, openings, deps) {
  const byDay = new Map();
  for (const r of rows) { if (!byDay.has(r.day)) byDay.set(r.day, []); byDay.get(r.day).push(r); }
  const boards = new Map();     // one picture per step, reused on later days
  const item = (r) => {
    const key = r.step + "|" + r.focus;
    if (!boards.has(key)) boards.set(key, planBoard(r, openings, deps));
    const target = r.step === "clock" ? "coach" : r.course_id;
    const name = COURSE_NAME[r.course_id] || "";
    return `<div class="pl-item">
      <div class="pl-board">${boards.get(key)}</div>
      <div class="pl-text">
        <span class="pl-step">${esc(STEP_NAME[r.step] || r.step)}</span>
        <b>${esc(british(r.focus))}</b>
        <span class="pl-why">${esc(r.why)}</span>
        ${target ? `<button class="btn small" data-go="${esc(target)}">${esc(name || (r.step === "clock" ? "Play a slow game" : "Open the course"))}</button>` : ""}
      </div></div>`;
  };
  const days = [...byDay.keys()].sort((a, b) => a - b);
  const later = days.filter((d) => d !== days[0]);
  return `<div class="card st-card pl-card"><h3>Your plan${deps.newTag("stats-plan")}</h3>
    <div class="pl-both"><div class="pl-day pl-today"><h4>${esc(dayName(days[0]))}</h4>${byDay.get(days[0]).map(item).join("")}</div>
    ${later.length ? `<div class="pl-week">${later.map((d) => `<div class="pl-row"><span class="pl-when">${esc(dayName(d))}</span>
      <span class="pl-chips">${byDay.get(d).map((r) => `<span class="pl-chip pl-${esc(r.step)}">${esc(british(r.focus))}</span>`).join("")}</span></div>`).join("")}</div>` : ""}</div>
  </div>`;
}
