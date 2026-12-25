// The Stats page: your games and your training, counted by SQL.
//
// The numbers come from the account's warehouse in Supabase (supabase/migrations/20261221000000_warehouse.sql):
// each section is one stats_* function, called here through account.rpc().
// Every count is over the games of all sites together; ratings stay per site
// (stats_sites, stats_rating_trends: supabase/migrations/20261224000000_sites.sql).
// Nothing is worked out in the browser except the drawing.

import { loadIndex } from "./courses.js?v=20261228r";
import { british, dayText } from "./pieces.js?v=20261228r";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pct = (n) => (n === null || n === undefined ? "–" : Math.round(Number(n)) + "%");
const num = (n, digits = 1) => (n === null || n === undefined ? "–" : Number(n).toFixed(digits).replace(/\.0+$/, ""));
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (err) { return "UTC"; } };

const FUNCTIONS = [
  ["summary", "stats_summary", () => ({})],
  ["openings", "stats_openings", () => ({ min_games: 2 })],
  ["day", "stats_time_of_day", () => ({ tz: tz() })],
  ["gap", "stats_rating_gap", () => ({})],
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

let unsubscribe = null;

export function showStats(deps) {
  const { view, setNav, account } = deps;
  setNav("stats");
  if (unsubscribe) { unsubscribe(); unsubscribe = null; }
  const head = `<div class="card wide st-head"><h2>Stats${deps.newTag("stats-page")}</h2></div>`;

  if (!account.enabled) {
    view.innerHTML = `${head}<div class="card wide"><p>Stats live on <a href="https://e4c5.org/stats">e4c5.org</a>, with an account.</p></div>`;
    return;
  }
  const draw = (snap) => {
    if (!view.querySelector(".st-head")) return;           // another page is showing now
    if (snap.waiting) { view.innerHTML = `${head}<div class="card wide"><p class="muted">Loading…</p></div>`; return; }
    if (!snap.signedIn) {
      view.innerHTML = `<div class="card wide st-head"><h2>Stats</h2>
        <button class="btn" id="st-login">Log in to see yours</button></div>
        <div class="st-example" aria-hidden="true" inert><p class="eyebrow">Example</p>${example(deps)}</div>`;
      view.querySelector("#st-login").onclick = deps.login;
      return;
    }
    load(deps, head);
  };
  view.innerHTML = head;
  let last = null;
  unsubscribe = account.subscribe((snap) => {
    const key = snap.waiting ? "wait" : snap.signedIn ? "in" : "out";
    if (key !== last) { last = key; draw(snap); }
    if (!document.body.contains(view.querySelector(".st-head"))) { unsubscribe && unsubscribe(); unsubscribe = null; }
  });
  const snap = account.snapshot();
  last = snap.waiting ? "wait" : snap.signedIn ? "in" : "out";
  draw(snap);
}

async function load(deps, head) {
  const { view, account } = deps;
  view.innerHTML = `${head}<div class="card wide"><p class="muted">Counting your games…</p></div>`;
  const results = await Promise.allSettled(FUNCTIONS.map(([, fn, args]) => account.rpc(fn, args())));
  const titles = await loadIndex().then((list) => new Map(list.map((c) => [c.id, c.title]))).catch(() => new Map());
  if (!view.querySelector(".st-head")) return;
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
  if (missing) {
    view.innerHTML = `${head}<div class="card wide"><h3>Not switched on yet</h3>
      <p class="muted">The stats database is still being set up.</p></div>`;
    return;
  }
  if (!data.summary) {
    view.innerHTML = `${head}<div class="card wide"><p>Your stats could not be loaded. ${esc(failed && failed.message ? failed.message : "")}</p>
      <button class="btn ghost" id="st-retry">Try again</button></div>`;
    view.querySelector("#st-retry").onclick = () => load(deps, head);
    return;
  }
  const s = data.summary;
  if (!s.games) {
    view.innerHTML = `${head}<div class="card wide"><h3>No games yet</h3>
      <p class="muted">${deps.gameCount() ? "Your games are on their way to your account. Look again in a minute." : "Load your games on the home page first."}</p></div>`;
    return;
  }
  const nameOf = (id) => COURSE_NAME[id] || titles.get(id) || id;
  // One rating chart per site (Lichess and Chess.com ratings are not on the same scale);
  // before the sites migration has run, only the chart of the site you play most.
  const trends = Array.isArray(data.trends) && data.trends.length ? data.trends : data.trend ? [data.trend] : [];
  const charts = trends.map((t) => trendCard(t, data.learning, nameOf, deps.newTag("stats-forecast"), trends.length > 1 ? deps.newTag("stats-sites") : "")).join("");
  view.innerHTML = head + [
    summaryCard(s, data.sites, deps.newTag("stats-sites")),
    data.plan && data.plan.length ? planCard(data.plan, data.openings || [], deps) : "",
    charts,
    data.openings ? openingsCard(data.openings, deps) : "",
    data.phases ? phasesCard(data.phases, s) : "",
    data.day ? dayCard(data.day) : "",
    data.gap ? gapCard(data.gap) : "",
    data.clock ? clockCard(data.clock) : "",
    data.training ? trainingCard(data.training, s) : "",
  ].join("");
  for (const b of view.querySelectorAll("[data-go]")) b.onclick = () => deps.open(b.dataset.go);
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
  return trendCard({ site: "Chess.com", speed: "rapid", points }, learning, (id) => names[id])
    + summaryCard({ games: 184, score: 54, mistakes_per_game: 3.1, wins: 94, draws: 11, losses: 79 })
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
// Both sites together on top, then one row per site.
function summaryCard(s, sites, tag = "") {
  const list = Array.isArray(sites) ? sites.filter((x) => x.games) : [];
  const names = list.map((x) => siteName(x.site));
  const both = list.length > 1;
  const bySite = both ? `<h4>By site</h4><div class="st-sites">${list.map((x) => `
      <div class="st-site">
        <div class="st-site-top"><span class="st-site-name"><i class="st-dot st-dot-${esc(String(x.site).replace(/[^a-z0-9]/g, ""))}"></i><b>${esc(siteName(x.site))}</b></span>
          <span class="st-site-score ${x.score >= 55 ? "st-up" : x.score <= 45 ? "st-down" : ""}">${pct(x.score)}</span></div>
        <div class="st-om">${x.games} games${x.rating ? ` · ${x.rating} ${esc(x.speed || "")}` : ""} · ${num(x.mistakes_per_game)} mistakes a game</div>
        ${wdl(x.wins, x.draws, x.losses)}
      </div>`).join("")}</div>` : "";
  return `<div class="card wide st-card">
    ${both ? `<h3>${esc(names.join(" + "))}${tag}</h3>` : ""}
    <div class="st-tiles">
      <div class="st-tile"><b>${s.games}</b><span>games</span></div>
      <div class="st-tile"><b>${pct(s.score)}</b><span>score</span></div>
      <div class="st-tile"><b>${num(s.mistakes_per_game)}</b><span>mistakes a game</span></div>
    </div>
    ${wdl(s.wins, s.draws, s.losses)}${legend}
    ${bySite}
  </div>`;
}

function trendCard(t, learning, nameOf, tag = "", siteTag = "") {
  const pts = (t.points || []).filter((p) => p.my_rating).slice(-150);
  if (pts.length < 3) return "";
  const L = learning && learning.site === t.site && learning.speed === t.speed ? learning : null;
  const day = (p) => dayText(p.played_at);
  // When you started each course: the first game on or after that day.
  const starts = (L ? L.starts : []).map((s) => ({ ...s, i: pts.findIndex((p) => p.played_at >= s.first_at) }))
    .filter((s) => s.i > 0).slice(-6);
  const best = L && L.forecast && L.forecast[0];
  const W = 340, H = 160, padL = 34, padR = best ? 46 : 8, padT = 16, padB = 20;
  const lastP = pts[pts.length - 1], first = pts[0];
  const vals = pts.flatMap((p) => [p.my_rating, p.avg10]).concat(best ? [lastP.avg10 + best.high] : []);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const span = Math.max(40, hi - lo); lo = Math.floor((lo - span * 0.08) / 10) * 10; hi = Math.ceil((hi + span * 0.08) / 10) * 10;
  const x = (i) => padL + ((W - padL - padR) * i) / (pts.length - 1);
  const y = (v) => padT + ((H - padT - padB) * (hi - v)) / (hi - lo || 1);
  const path = (key) => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join("");
  const change = lastP.avg10 - first.avg10;
  const ticks = [lo, Math.round((lo + hi) / 20) * 10, hi];
  const sign = (n) => (n > 0 ? "+" : n < 0 ? "−" : "±") + Math.abs(n);
  const short = (d) => dayText(Date.parse(d));
  const marks = starts.map((s, k) => `<g class="st-start"><line x1="${x(s.i).toFixed(1)}" x2="${x(s.i).toFixed(1)}" y1="${padT}" y2="${H - padB}"/>
      <circle cx="${x(s.i).toFixed(1)}" cy="${padT - 7}" r="6.5"/><text x="${x(s.i).toFixed(1)}" y="${padT - 4.5}" text-anchor="middle">${k + 1}</text>
      <title>${esc(nameOf(s.topic))}, ${esc(short(s.first_at))}</title></g>`).join("");
  let ahead = "";
  if (best) {
    const x0 = x(pts.length - 1), x1 = W - 6, y0 = y(lastP.avg10);
    ahead = `<path class="st-band" d="M${x0},${y0} L${x1},${y(lastP.avg10 + best.high)} L${x1},${y(lastP.avg10 + best.low)} Z"/>
      <line class="st-ahead" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y(lastP.avg10 + best.gain)}"/>
      <text class="st-axis st-ahead-t" x="${x1}" y="${y(lastP.avg10 + best.gain) - 5}" text-anchor="end">${sign(best.gain)}</text>`;
  }
  const startList = starts.length ? `<h4>When you started</h4><div class="st-starts">${starts.map((s, k) => `
      <div class="st-srow"><span class="st-num">${k + 1}</span><span class="st-sname"><b>${esc(nameOf(s.topic))}</b><small>${esc(short(s.first_at))}</small></span>
        <span class="st-sval">${s.before && s.after ? `${s.before} → ${s.after} <b class="${s.change > 0 ? "st-up" : s.change < 0 ? "st-down" : ""}">${sign(s.change)}</b>` : "–"}</span></div>`).join("")}</div>` : "";
  const forecast = L && L.forecast && L.forecast.length ? `<h4>Forecast · ${L.horizon_days} days</h4><div class="st-fc">${L.forecast.map((f, k) => `
      <div class="st-frow${k ? "" : " st-ftop"}"><span class="st-sname"><b>${esc(nameOf(f.course_id))}</b><small>${num(f.mistakes_per_game)} mistakes a game it trains</small></span>
        <span class="st-fgain"><b>${sign(f.gain)}</b><small>${f.low}–${f.high}</small></span>
        <button class="btn small" data-go="${esc(f.course_id)}">Start</button></div>`).join("")}</div>
      <div class="st-legend"><span>${L.elo_per_mistake} rating a mistake</span><span>−${L.cut}% mistakes after a course</span>${L.corr !== null && L.corr !== undefined ? `<span>Training ↔ rating r = ${num(L.corr, 2)}</span>` : ""}</div>` : "";
  return `<div class="card wide st-card st-rating"><h3><i class="st-dot st-dot-${esc(String(t.site).replace(/[^a-z0-9]/g, ""))}"></i>${esc(siteName(t.site))} rating${L ? tag : siteTag}</h3>
    <p class="st-big">${lastP.my_rating}<span class="${change >= 0 ? "st-up" : "st-down"}">${change >= 0 ? "+" : "−"}${Math.abs(Math.round(change))}</span>
      <small>${esc(t.speed)} · ${t.games || pts.length} games</small></p>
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
    ${startList}${forecast}
  </div>`;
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
  return `<div class="card wide st-card"><h3>Openings</h3>${legend}
    <div class="st-openings">${list.slice(0, 8).map((o) => `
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

function phasesCard(p, s) {
  const names = { opening: "Opening", middlegame: "Middlegame", endgame: "Endgame" };
  const overall = (p.overall || []).map((x) => ({ label: names[x.phase] || x.phase, value: x.per_game, text: num(x.per_game, 2),
    sub: `${x.blunders} blunders`, title: `${x.mistakes} mistakes, ${x.blunders} of them blunders` }));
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
  return `<div class="card wide st-card"><h3>Mistakes a game</h3>
    ${columns(overall.map((x, i) => ({ ...x, cls: ["st-opening", "st-middlegame", "st-endgame"][i] })))}
    ${trend}${tags}</div>`;
}

function dayCard(d) {
  const parts = (d.parts || []);
  if (!parts.length) return "";
  const days = d.days || [];
  return `<div class="card wide st-card"><h3>Time of day</h3>
    ${columns(parts.map((p) => ({ label: p.part, value: p.score, text: pct(p.score), sub: `${p.games} games`,
      title: `${p.wins} won, ${p.draws} drawn, ${p.losses} lost` })), 100, "st-score-cols")}
    ${days.length > 2 ? `<h4>Day of the week</h4>${columns(days.map((x) => ({ label: x.day, value: x.score, text: pct(x.score),
      sub: String(x.games), title: `${x.games} games` })), 100, "st-score-cols st-small")}` : ""}
  </div>`;
}

function gapCard(list) {
  if (list.length < 2) return "";
  const label = (g) => (g === 0 ? "Even" : g > 0 ? `+${g}` : `−${-g}`);
  return `<div class="card wide st-card"><h3>Against stronger and weaker players</h3>
    ${columns(list.map((b) => ({ label: label(b.gap), value: b.score, text: pct(b.score), sub: `${b.games}`,
      title: `${b.games} games: ${b.wins} won, ${b.draws} drawn, ${b.losses} lost` })), 100, "st-score-cols st-small")}
    <div class="st-axis-note"><span>Weaker</span><span>Opponent's rating</span><span>Stronger</span></div>
  </div>`;
}

function clockCard(c) {
  const stages = c.stages || [];
  if (!stages.length) return "";
  const low = c.low_clock || {};
  return `<div class="card wide st-card"><h3>Seconds a move</h3>
    ${columns(stages.map((x) => ({ label: x.stage, value: x.seconds, text: num(x.seconds) + "s", title: `${x.moves} moves` })))}
    ${low.all ? `<p class="st-note"><b>${low.under_30s}</b> of your ${low.all} mistakes came with under 30 seconds left.</p>` : ""}
  </div>`;
}

function trainingCard(t, s) {
  const weeks = (t.weeks || []).slice(-12);
  const kinds = t.kinds || [];
  const names = { puzzle: "Puzzles", course: "Course reviews", learn: "New course lines", quiz: "Quiz questions",
    routine: "Daily routine", endgame: "Endgames", drill: "Drills", book: "Book puzzles", path: "Lessons", read: "Book sections" };
  if (!kinds.length) {
    return `<div class="card wide st-card"><h3>Training</h3><p class="muted">Nothing logged yet.</p></div>`;
  }
  const weekLabel = (w) => { const d = new Date(w + "T12:00:00Z"); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
  const c = t.compare;
  const compare = c ? `<div class="st-compare">
      <div><span>Weeks with more training</span><b>${num(c.more.mistakes, 2)}</b><small>mistakes a game · ${c.more.attempts} tries a week</small></div>
      <div><span>Weeks with less</span><b>${num(c.less.mistakes, 2)}</b><small>mistakes a game · ${c.less.attempts} tries a week</small></div>
    </div>` : "";
  return `<div class="card wide st-card"><h3>Training</h3>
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
    return pickMistake((m, g) => m.phase === "opening" && String(g.opening || "").startsWith(family));
  }
  if (row.step === "clock") return pickMistake((m) => typeof m.clock === "number" && m.clock < 30);
  const phase = String(row.focus).toLowerCase();
  if (["opening", "middlegame", "endgame"].includes(phase)) return pickMistake((m) => m.phase === phase);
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
        <b>${esc(r.focus)}</b>
        <span class="pl-why">${esc(r.why)}</span>
        ${target ? `<button class="btn small" data-go="${esc(target)}">${esc(name || (r.step === "clock" ? "Play a slow game" : "Open the course"))}</button>` : ""}
      </div></div>`;
  };
  const days = [...byDay.keys()].sort((a, b) => a - b);
  const later = days.filter((d) => d !== days[0]);
  return `<div class="card wide st-card pl-card"><h3>Your plan${deps.newTag("stats-plan")}</h3>
    <div class="pl-day pl-today"><h4>${esc(dayName(days[0]))}</h4>${byDay.get(days[0]).map(item).join("")}</div>
    ${later.length ? `<div class="pl-week">${later.map((d) => `<div class="pl-row"><span class="pl-when">${esc(dayName(d))}</span>
      <span class="pl-chips">${byDay.get(d).map((r) => `<span class="pl-chip pl-${esc(r.step)}">${esc(r.focus)}</span>`).join("")}</span></div>`).join("")}</div>` : ""}
  </div>`;
}
