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
