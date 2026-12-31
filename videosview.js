// The Videos page (e4c5.org/videos, Learn menu): videosdata.js as tiles, and a page for each video: the video, its
// drill of DRILL puzzles, and the next one. Nothing is asked of YouTube before you press play.
//
// app.js passes `deps`: { view, setNav, track, newTag, pic(theme): its small board, setName(theme),
//   drill(video, next): plays its puzzles, open(id): a video's page or (null) all of them, theme(id): the lesson on Middlegame }

import * as path from "./learnpath.js?v=20261234a";
import { SERIES, VIDEOS } from "./videosdata.js?v=20261234a";

export const DRILL = 5;
const AREA = "videos";
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const PLAY = `<svg class="vid-play" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22"/><path d="M19 14.5v19l15-9.5z"/></svg>`;
const picOf = (v, app) => `${app.pic(v.pic || v.set)}${PLAY}`;

export const find = (id) => VIDEOS.find((v) => v.id === id) || null;
export const nextOf = (v) => VIDEOS[VIDEOS.indexOf(v) + 1] || null;
/** Its drill is played to the end. */
export const drilled = (v) => path.stepDone(AREA, v.id, "drill");
const state = (v) => { const p = path.progress(AREA, v.id); return p.done.includes("drill") ? "✓ Done" : p.at ? "Watched" : ""; };
const tile = (v, app, tag = state(v)) => ({ id: v.id, name: v.title, sub: `${v.by}${v.on.includes(v.by.replace(/^\w+ /, "")) ? "" : ` · ${v.on}`}`, pic: picOf(v, app), tag });

export function showVideos(id, app) {
  const v = id && find(id);
  if (v) return showVideo(v, app);
  app.setNav("videos");
  app.track("view-videos");
  app.view.innerHTML = `<div class="path-pick vid-list">${SERIES.map((s, i) => `<section>
      <h3 class="section">${esc(s.name)}${i ? "" : app.newTag("videos")}</h3>
      ${path.tiles(s.videos.map((x) => tile(x, app)))}
      ${s.read ? `<p class="vid-read"><b>To read</b>${s.read.map((r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)} <small>${esc(r.by)}</small> ↗</a>`).join("")}</p>` : ""}
    </section>`).join("")}</div>`;
  path.wirePick(app.view, app.open);
}

function showVideo(v, app) {
  const series = SERIES.find((s) => s.videos.includes(v)), next = nextOf(v), set = app.setName(v.set);
  app.setNav("videos", { sub: v.id, name: v.title });
  document.getElementById("app").dataset.layout = "theme";
  app.track("view-video");
  app.view.innerHTML = `<div class="path vid">
    <header class="path-head">
      <button class="btn quiet path-back" id="path-back" aria-label="Videos">&#8249;</button>
      <div class="path-name"><p class="eyebrow">${esc(series.name)} · ${series.videos.indexOf(v) + 1} of ${series.videos.length}</p><h2>${esc(v.title)}</h2></div>
    </header>
    <div class="vid-body">
      <div class="card vid-main">
        <div class="player-frame" id="vid-frame"><button class="vid-poster" id="vid-play" aria-label="Play the video">${picOf(v, app)}</button></div>
        <div class="player-bar"><span class="vid-by">${esc(tile(v, app).sub)}</span>
          <a class="player-open" href="https://www.youtube.com/watch?v=${v.yt}" target="_blank" rel="noopener">YouTube ↗</a></div>
      </div>
      <div class="card vid-drill">
        <button class="vid-board" id="vid-board" aria-label="Start the drill">${app.pic(v.set === "mixed" ? v.pic : v.set)}</button>
        <div><p class="eyebrow">Drill${path.progress(AREA, v.id).done.includes("drill") ? " · ✓ Done" : ""}</p><h3>${v.set === "mixed" ? "Find the move" : esc(set)}</h3>
          <button class="btn" id="vid-drill">Solve ${DRILL}</button>
          ${v.theme ? `<button class="btn quiet" id="vid-theme">The full lesson</button>` : ""}</div>
      </div>
      ${next ? `<div class="vid-next"><h3 class="section">Next</h3>${path.tiles([tile(next, app)])}</div>` : ""}
    </div></div>`;
  const on = (name, act) => { const el = document.getElementById(name); if (el) el.onclick = act; };
  on("path-back", () => app.open(null));
  on("vid-play", () => {
    path.stepAt(AREA, v.id, "video");
    app.track("play-video");
    document.getElementById("vid-frame").innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${v.yt}?autoplay=1&rel=0&playsinline=1" title="${esc(v.title)}"
      allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  });
  on("vid-drill", () => app.drill(v, next));
  on("vid-board", () => app.drill(v, next));
  on("vid-theme", () => app.theme(v.theme));
  path.wirePick(app.view, app.open);
}
