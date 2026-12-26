// The five ratings of your game as tiles with a bar, on the home page and on What to improve (skills.js counts them).
// Its own small file, so that the home page can draw them before the rest is there.
const LOW = 600, HIGH = 2200;
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const SKILL_NAMES = [["openings", "Openings"], ["loose", "Loose pieces"], ["tactics", "Tactics"], ["plans", "Plans"], ["endgames", "Endgames"]];

/** `now` is what skills() gives, or null while it is worked out; `on` the part whose page is open. The longer the bar, the better. */
export function ratingTiles(now, on = "") {
  const at = new Map((now ? now.parts : []).map((p) => [p.key, p]));
  return `<div class="skill-row">${SKILL_NAMES.map(([key, name]) => {
    const p = at.get(key) || {}, weak = now && now.weakest === key, long = p.rating ? Math.max(8, Math.min(100, Math.round((100 * (p.rating - LOW)) / (HIGH - LOW)))) : 0;
    return `<button class="skill${weak ? " weak" : ""}${on === key ? " on" : ""}" data-skill="${key}"${on ? ` aria-pressed="${on === key}"` : ""}${p.tip ? ` data-tip="${esc(p.tip)}"` : ""}>
      <strong>${p.rating || "–"}</strong><b>${name}</b><span class="skill-bar" aria-hidden="true"><i style="width:${long}%"></i></span></button>`;
  }).join("")}</div>`;
}

/**
 * What changed in your games, or a part that needs another approach, as a card (skillsview.js changeCards makes `c`): { id, tone:
 * "up" | "down" | "anew" | "quiet" | "", badge, title, pic, wrong, rows: [{ name, was, now, note: "up" | "down" | "" }], unit, note, does: [{ label, open }] }.
 * Each row is two bars, before and since. `draw(pic, wrong)` = its small board (changeBoard).
 */
export function changeCard(c, draw) {
  const top = Math.max(1, ...c.rows.flatMap((r) => [r.was, r.now || 0])) * 1.15, long = (x) => Math.max(2, Math.round((100 * x) / top));
  return `<article class="change ${c.tone}" data-change="${esc(c.id)}">${c.pic ? `<span class="imp-board">${draw(c.pic, c.wrong)}</span>` : ""}
    <div class="change-what"><span class="tile-badge">${esc(c.badge)}</span><h3>${esc(c.title)}</h3>
      ${c.rows.map((r) => `<div class="change-row"><b>${esc(r.name)}</b>
        <span>Before</span><span class="bar"><i class="was" style="width:${long(r.was)}%"></i></span><strong>${esc(r.was)}${esc(r.unit)}</strong>
        <span>Now</span><span class="bar"><i class="now ${r.note}" style="width:${r.now === null ? 0 : long(r.now)}%"></i></span><strong>${r.now === null ? "–" : `${esc(r.now)}${esc(r.unit)}`}</strong></div>`).join("")}
      <small>${esc(c.note)}</small></div>
    ${c.does.length ? `<div class="change-does">${c.does.map((d, i) => `<button class="btn${i ? " quiet" : ""}" data-do="${i}">${esc(d.label)}</button>`).join("")}</div>` : ""}</article>`;
}
