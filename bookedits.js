// What Sebastian changed in the books on the page itself: words, and what the board does at a word.
//
// The books are built files (courses/book-*.json). A change is kept beside them, by the piece of text it
// belongs to, in the table book_edits (supabase/migrations/20261225000000_book_edits.sql). Everyone's
// reader fetches the changes of a book when it opens and lays them over the file (applied). A change that
// is not published yet is a draft in localStorage, on the editor's account only. bookeditor.js makes them.
//
// A change: { was, sec, t } = the text as the file has it, its section, when it was made, and any of
//   text   the new words ("" takes the text away)
//   cues   what the board does: [{ w, hold, fen, moves, mark, side }]. From word w on it shows `fen`, plays
//          `moves` (uci) and draws `mark` (see bookMarks), to the end of the sentence (hold "s") or of the
//          paragraph (hold "p"), or up to the next cue.
//   fen, moves, mark   for a side line or a diagram: its own new position, moves and drawing

import * as core from "./core.js?v=2026123131m";
import * as account from "./account.js?v=2026123131m";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js?v=2026123131m";

const SEEN = "e4c5.book-edits.";                 // the published changes as this device last saw them
const DRAFTS = "chess-coach.book-drafts.";       // synced with the account, like every chess-coach.* entry
const books = new Map();                         // book id -> { live, drafts, rev }

const read = (key) => { try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (err) { return {}; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (err) { return false; } };

const stateOf = (book) => {
  if (!books.has(book)) books.set(book, { live: read(SEEN + book), drafts: read(DRAFTS + book), rev: 0 });
  return books.get(book);
};

/** Fetch the published changes of a book. Waits for them only briefly: a slow answer counts next time. */
export function load(book, ms = Object.keys(stateOf(book).live).length ? 400 : 1200) {
  if (!account.enabled) return Promise.resolve();
  const s = stateOf(book);
  const got = fetch(`${SUPABASE_URL}/rest/v1/book_edits?book=eq.${encodeURIComponent(book)}&select=key,value`, { headers: { apikey: SUPABASE_KEY } })
    .then((res) => { if (!res.ok) throw new Error(String(res.status)); return res.json(); })
    .then((rows) => {
      const live = Object.fromEntries(rows.map((r) => [r.key, r.value]));
      if (JSON.stringify(live) === JSON.stringify(s.live)) return;
      s.live = live; s.rev += 1;
      write(SEEN + book, live);
    }).catch(() => { /* offline: the changes seen last time, or the book as it is */ });
  return Promise.race([got, new Promise((resolve) => setTimeout(resolve, ms))]);
}

let editor = null;
/** May the account signed in here change the books? The database decides, again when something is published. */
export async function mayEdit() {
  if (!account.enabled) return false;
  await account.ready(8000);
  const email = account.snapshot().signedIn && account.snapshot().email;
  if (!email) return false;
  if (editor && editor.email === email) return editor.yes;
  try { editor = { email, yes: await account.rpc("book_editor") === true }; } catch (err) { return false; }
  return editor.yes;
}

// ------------------------------------------------------------ the drafts
let drafting = false;                            // the editor sees drafts, on this device
export const draftsOn = (on) => { if (drafting === on) return; drafting = on; for (const s of books.values()) s.rev += 1; };
export function draft(book, key) { return stateOf(book).drafts[key]; }
/** Keep (or, without a value, forget) the draft of one change. */
export function setDraft(book, key, value) {
  const s = stateOf(book);
  if (value) s.drafts[key] = value; else delete s.drafts[key];
  s.rev += 1;
  return write(DRAFTS + book, s.drafts);
}
export function reread(book) { const s = stateOf(book); s.drafts = read(DRAFTS + book); s.rev += 1; }
/** Drafts that differ from what everyone sees. */
export const waiting = (book) => { const s = stateOf(book); return Object.keys(s.drafts).filter((k) => !s.live[k] || (s.live[k].t || 0) < (s.drafts[k].t || 0)); };
export async function publish(book) {
  const s = stateOf(book), keys = waiting(book), sent = Object.fromEntries(keys.map((k) => [k, s.drafts[k]]));
  if (keys.length) await account.rpc("publish_book_edits", { p_book: book, p_edits: sent });
  Object.assign(s.live, sent);
  for (const k of Object.keys(s.drafts)) if (!sent[k] || s.drafts[k] === sent[k]) delete s.drafts[k];
  s.rev += 1;
  write(SEEN + book, s.live); write(DRAFTS + book, s.drafts);
  return keys.length;
}

// ------------------------------------------------------------ laying them over the book
const hash = (text) => { let a = 5381, b = 52711; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const wordsOf = (text) => String(text).split(" ");

/**
 * Per word of `to`, the word of `from` it stands for: the same word where the two texts agree, else the
 * one that was there. The voice (which says the old words) and the cues find their place with it.
 */
export function align(from, to) {
  const n = from.length, m = to.length, bare = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, "") || w;
  const a = from.map(bare), b = to.map(bare), best = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const out = new Array(m).fill(-1);
  for (let i = 0, j = 0; i < n && j < m;) { if (a[i] === b[j]) out[j++] = i++; else if (best[i + 1][j] >= best[i][j + 1]) i++; else j++; }
  for (let j = 0; j < m; j++) {                  // a run of new words shares the old words that stood there
    if (out[j] >= 0) continue;
    let e = j;
    while (e < m && out[e] < 0) e++;
    const lo = j ? out[j - 1] + 1 : 0, hi = e < m ? out[e] - 1 : n - 1;
    for (let k = j; k < e; k++) out[k] = Math.max(0, Math.min(n - 1, hi >= lo ? lo + Math.floor(((k - j) * (hi - lo + 1)) / (e - j)) : lo - 1));
    j = e - 1;
  }
  return out;
}

const FEN = /^[pnbrqkPNBRQK1-8/]{15,90} [wb] \S+ \S+ \d+ \d+$/, UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const goodFen = (fen) => typeof fen === "string" && FEN.test(fen) && fen.split(" ")[0].split("/").length === 8
  && fen.split(" ")[0].split("/").every((r) => [...r].reduce((k, c) => k + (Number(c) || 1), 0) === 8);
const goodPlay = (x) => goodFen(x.fen) && Array.isArray(x.moves) && x.moves.length <= 60 && x.moves.every((u) => UCI.test(u));

/** The position after a move, also one the rules do not allow (the same side twice, a board without kings). */
export function after(fen, uci) {
  const part = fen.split(" ");
  for (const turn of [part[1], part[1] === "w" ? "b" : "w"]) {
    const f = [part[0], turn, part[2], turn === part[1] ? part[3] : "-", part[4], part[5]].join(" ");
    try { if (core.legalMoves(f).includes(uci)) return core.fenAfter(f, [uci]); } catch (err) { /* no position the rules know */ }
  }
  const at = grid(fen), piece = at[uci.slice(0, 2)];
  if (!piece) return fen;
  delete at[uci.slice(0, 2)];
  at[uci.slice(2, 4)] = uci[4] ? (piece === "P" ? uci[4].toUpperCase() : uci[4]) : piece;
  return fenOf(at, piece === piece.toUpperCase() ? "b" : "w");
}
export function grid(fen) {
  const at = {};
  fen.split(" ")[0].split("/").forEach((row, r) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += Number(c); else at["abcdefgh"[f++] + (8 - r)] = c; } });
  return at;
}
/** The FEN of the pieces in `at`. A king and rook at home may still castle. */
export function fenOf(at, turn = "w") {
  const rows = [8, 7, 6, 5, 4, 3, 2, 1].map((r) => [..."abcdefgh"].map((f) => at[f + r] || "1").join("").replace(/1+/g, (x) => x.length));
  const castle = (at.e1 === "K" ? (at.h1 === "R" ? "K" : "") + (at.a1 === "R" ? "Q" : "") : "") + (at.e8 === "k" ? (at.h8 === "r" ? "k" : "") + (at.a8 === "r" ? "q" : "") : "");
  return `${rows.join("/")} ${turn} ${castle || "-"} - 0 1`;
}
export function fensOf(fen, moves) { const list = [fen]; for (const u of moves) list.push(after(list[list.length - 1], u)); return list; }

const sanOf = (fen, uci) => {
  const turn = grid(fen)[uci.slice(0, 2)], part = fen.split(" ");
  if (turn) part[1] = turn === turn.toUpperCase() ? "w" : "b";
  let san = "";
  try { san = core.sanOf(part.join(" "), uci); } catch (err) { /* not a move the rules know */ }
  return san || `${(turn || "").toUpperCase().replace("P", "")}${uci.slice(2, 4)}`;
};

// A section of the book with every text passed through `put(kind, text, more)`, which gives back { text, ... }.
function walk(chapter, put) {
  const items = (list) => (list || []).map((t) => {
    if (typeof t === "string") return { p: t, ...put("p", t) };
    if (t.rule) return { ...t, ...put("r", t.rule) };
    return { ...t, ...put("s", `${t.cap}|${t.fen}`, t) };
  });
  const title = put("t", chapter.title);
  const lines = chapter.lines.map((line) => {
    const name = put("h", line.name);
    return { ...line, name: name.text ?? line.name, nameId: name.id, read: items(line.read), after: items(line.after),
      moves: line.moves.map((m, i) => { const x = put("n", m.note || "", null, `n-${line.id}-${i}`); return x.text === undefined ? m : { ...m, note: x.text }; }),
      ...(line.puzzles && { puzzles: line.puzzles.map((z) => { const x = put("q", z.q); return { ...z, q: x.text || z.q, qId: x.id }; }) }) };
  });
  return { ...chapter, title: title.text || chapter.title, titleId: title.id, lines,
    read: items(chapter.read && chapter.read.length ? chapter.read : chapter.about ? [chapter.about] : []) };
}

// Changes whose text the file no longer has word for word (it was built again): they go to the text of the
// same kind and section that is most like it.
function placed(raw, edits) {
  const all = new Map();
  for (const chapter of raw.chapters) for (const x of idsOf(raw, chapter)) all.set(x.id, x);
  const out = {};
  for (const [key, value] of Object.entries(edits)) if (all.has(key)) out[key] = value;
  for (const [key, value] of Object.entries(edits)) {
    if (all.has(key) || !value || typeof value.was !== "string") continue;
    const old = new Set(wordsOf(value.was.toLowerCase()));
    let best = null, most = 0.6;
    for (const x of all.values()) {
      if (x.kind !== key[0] || x.kind === "n" || x.sec !== value.sec || out[x.id]) continue;
      const now = new Set(wordsOf(x.was.toLowerCase())), both = [...now].filter((w) => old.has(w)).length, like = (2 * both) / (old.size + now.size);
      if (like > most) { most = like; best = x; }
    }
    if (best) out[best.id] = value;
  }
  return out;
}
const known = new WeakMap();                     // a section -> its texts [{ id, kind, was, sec }]
function idsOf(raw, chapter) {
  if (!known.has(chapter)) { const list = []; walk(chapter, namer(chapter, (x) => { list.push(x); return {}; })); known.set(chapter, list); }
  return known.get(chapter);
}
// Names every text of a section: the same text twice gets a number.
const namer = (chapter, put) => {
  const used = {};
  return (kind, was, item, id) => {
    if (!id) { id = `${kind}-${hash(`${chapter.title}\n${was}`)}`; used[id] = (used[id] || 0) + 1; if (used[id] > 1) id += `-${used[id]}`; }
    return { id, ...put({ id, kind, was, sec: chapter.title }, item) };
  };
};

const done = new Map();                          // book id -> { rev, course }
/** The book with its changes. `raw` is the course as loadCourse gives it (or a book from here). */
export function applied(raw) {
  raw = raw.raw || raw;
  const s = stateOf(raw.id), was = done.get(raw.id);
  if (was && was.rev === s.rev && was.course.raw === raw) return was.course;
  const edits = placed(raw, drafting ? { ...s.live, ...s.drafts } : s.live);
  const chapters = raw.chapters.map((chapter) => {
    const out = walk(chapter, namer(chapter, (x, item) => {
      const e = edits[x.id];
      if (!e) return {};
      const text = typeof e.text === "string" ? e.text : undefined;
      if (x.kind === "s") {
        const more = text === undefined ? {} : { cap: text, gone: !text };
        if (!goodPlay(e)) return more;
        const fens = fensOf(e.fen, e.moves);
        return { ...more, fen: e.fen, moves: e.moves.map((uci, i) => ({ uci, san: sanOf(fens[i], uci) })), mark: typeof e.mark === "string" ? e.mark : item.mark, fens };
      }
      if (x.kind !== "p" && x.kind !== "r") return text === undefined ? {} : { text };
      const now = text === undefined ? x.was : text, more = { was: x.was };
      let cues = (Array.isArray(e.cues) ? e.cues : []).filter((c) => c && Number.isInteger(c.w) && goodPlay(c));
      if (text === undefined && e.was !== x.was && cues.length) { const to = align(wordsOf(e.was), wordsOf(now)); cues = cues.map((c) => ({ ...c, w: Math.max(0, to.findIndex((i) => i >= c.w)) })); }
      if (cues.length) more.cues = cues.sort((a, b) => a.w - b.w);
      if (!now) more.gone = true;
      else more[x.kind === "p" ? "p" : "rule"] = now;
      return more;
    }));
    const keep = (list) => list.filter((t) => drafting || !t.gone);
    out.gone = {};                               // texts taken away: the voice skips them
    for (const list of [out.read, ...out.lines.flatMap((l) => [l.read, l.after])]) for (const t of list) if (t.gone && t.was) out.gone[t.was] = true;
    out.read = keep(out.read);
    for (const l of out.lines) { l.read = keep(l.read); l.after = keep(l.after); }
    return out;
  });
  const course = { ...raw, raw, chapters, lines: chapters.flatMap((ch) => ch.lines) };
  done.set(raw.id, { rev: s.rev, course });
  return course;
}

/** What the change of one text holds now: the draft, else the published one, else nothing. */
export function changeOf(course, id) {
  const raw = course.raw || course, s = stateOf(raw.id);
  return placed(raw, { ...s.live, ...s.drafts })[id] || null;
}

const endOfSentence = (w) => /[.!?:]['”")]*$/.test(w) && !/^\d+\.+$/.test(w);
/** The cue the board follows at word w of a text: { cue, k } or null. */
export function cueAt(cues, words, w) {
  if (!cues) return null;
  let k = -1;
  while (k + 1 < cues.length && cues[k + 1].w <= w) k++;
  if (k < 0) return null;
  const cue = cues[k];
  if (cue.hold !== "p") {
    let end = cue.w;
    while (end < words.length - 1 && !endOfSentence(words[end])) end++;
    if (w > Math.max(end, cue.w + 5)) return null;      // on the last word of a sentence it stays a little into the next
  }
  return { cue, k };
}
/** Cues of a text whose words changed, on the words that stand there now. */
export function moveCues(cues, before, now) {
  const from = align(wordsOf(before), wordsOf(now)), seen = new Set();
  return (cues || []).map((c) => { const j = from.findIndex((i) => i >= c.w); return { ...c, w: j < 0 ? from.length - 1 : j }; }).filter((c) => !seen.has(c.w) && seen.add(c.w));
}
