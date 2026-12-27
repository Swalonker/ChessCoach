// The training log: one entry per puzzle, course line, drill, quiz question,
// endgame, step of a learning path ("path"), section of a book ("read") or Daily routine stage, so the Stats page can set what you practised
// next to how your games went.
//
// Kept in localStorage, one list per month (chess-coach.log-YYYY-MM), so the
// account sync sends it like any other progress list and the warehouse
// (supabase/migrations/20261221000000_warehouse.sql) turns it into the training_attempts table.
// Entry: { id, t (ms), k (kind), r (what), ok, n (tries), ms (time taken) }.

const PREFIX = "chess-coach.log-";
const MAX = 6000;   // entries per month; the oldest go first

const monthOf = (t) => new Date(t).toISOString().slice(0, 7);

export function logAttempt(kind, ref, ok, extra = {}) {
  try {
    const t = Date.now(), key = PREFIX + monthOf(t);
    let list = [];
    try { list = JSON.parse(localStorage.getItem(key)) || []; } catch (err) { list = []; }
    if (!Array.isArray(list)) list = [];
    const entry = { id: t.toString(36) + Math.random().toString(36).slice(2, 6), t, k: kind, r: String(ref || "").slice(0, 80), ok: Boolean(ok) };
    if (Number.isFinite(extra.n)) entry.n = extra.n;
    if (Number.isFinite(extra.ms)) entry.ms = Math.round(extra.ms);
    list.push(entry);
    if (list.length > MAX) list = list.slice(list.length - MAX);
    localStorage.setItem(key, JSON.stringify(list));
  } catch (err) { /* the log is a convenience only */ }
}

const pad = (n) => String(n).padStart(2, "0");
let seen = { mark: "", days: [] };
/** The local dates ("2026-12-27") with an entry, in the month of `now` and the two before it. */
export function days(now = Date.now()) {
  try {
    const d = new Date(now), lists = [];
    // A month of the log is cut by the clock of Greenwich: an evening on the last of the month can fall in the next one.
    for (let back = -1; back <= 2; back++) lists.push(localStorage.getItem(PREFIX + monthOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1))) || "");
    const mark = lists.map((l) => l.length).join();
    if (mark !== seen.mark) {
      const out = new Set();
      for (const text of lists) {
        if (!text) continue;
        const list = JSON.parse(text);
        if (Array.isArray(list)) for (const e of list) { const at = new Date(e.t); out.add(`${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`); }
      }
      seen = { mark, days: [...out] };
    }
    return seen.days;
  } catch (err) { return []; }
}

/** Every logged attempt on this device, oldest first. */
export function attempts() {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(PREFIX)) continue;
      const list = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(list)) out.push(...list);
    }
  } catch (err) { /* nothing readable */ }
  return out.sort((a, b) => a.t - b.t);
}
