// Edit mode for a book, for whoever may change the books (bookedits.js says who): tap a word and set what the
// board does there, tap a heading, a question or a caption and change its words. Every change is kept at
// once as a draft on the editor's account; Publish puts the drafts of this book live for everyone.
//
// coursesview.js opens it on the page of the book that is open (showBook) and hands in what it needs.

import * as E from "./bookedits.js?v=2026123131m";
import { PIECES, miniArrow } from "./pieces.js?v=2026123131m";
import { MARK_COLOURS } from "./coursesview.js?v=2026123131m";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const TOOLS = [["move", "Move"], ["arrow", "Arrow"], ["ring", "Circle"], ["lit", "Square"], ["put", "Pieces"]];
const undone = [];                               // what Undo takes back: [book, key, the draft before]
let tool = "move", colour = "b", hand = "";       // hand: the piece Pieces puts down, "x" takes one away

export function mount(ctx) {
  const { course, panel, stage, desk, bar } = ctx, book = course.id, sec = (course.raw || course).chapters[course.chapters.indexOf(ctx.chapter)].title;
  stage.classList.add("editing"); desk.classList.add("editing");
  bar.classList.add("editing");
  const tools = document.createElement("div");
  tools.className = "bed";
  panel.box.append(tools);
  let sel = null;                                // { span?, id, w?, was, me, fen, moves, marks, hold, own, game, ply }

  // ---------------------------------------------------------- the bar above the page
  const top = document.createElement("div");
  top.className = "bed-top";
  bar.append(top);
  const drawTop = () => {
    const n = E.waiting(book).length;
    top.innerHTML = `<button class="btn secondary" data-do="undo"${undone.some((u) => u[0] === book) ? "" : " disabled"}>Undo</button>
      <button class="btn${n ? "" : " secondary"}" data-do="publish"${n ? "" : " disabled"}>${n ? `Publish ${n}` : "Published"}</button>
      <button class="btn secondary" data-do="done">Done</button>`;
  };
  top.onclick = async (ev) => {
    const b = ev.target.closest("[data-do]");
    if (!b || b.disabled) return;
    if (b.dataset.do === "done") { ctx.close(); return; }
    if (b.dataset.do === "undo") {
      const k = undone.map((u) => u[0]).lastIndexOf(book), [, key, was] = undone.splice(k, 1)[0];
      E.setDraft(book, key, was);
      ctx.again();
      return;
    }
    b.disabled = true; b.textContent = "Publishing";
    try {
      const count = await E.publish(book);
      for (let i = undone.length - 1; i >= 0; i--) if (undone[i][0] === book) undone.splice(i, 1);
      ctx.toast(`${count} ${count === 1 ? "change is" : "changes are"} live for everyone.`);
    } catch (err) { ctx.toast(`Not published: ${err.message || "no connection"}. Your changes are kept.`, true); }
    drawTop();
  };

  /** Keep a change of text `id`. `more` is laid over what the change holds already; undefined takes a part away. */
  const save = (id, was, more, step = true) => {
    const before = E.draft(book, id), value = { ...(E.changeOf(course, id) || {}), was, sec, t: Date.now(), ...more };
    for (const k of Object.keys(value)) if (value[k] === undefined) delete value[k];
    if (step) undone.push([book, id, before]);
    if (!E.setDraft(book, id, value)) ctx.toast("This device has no room left to keep the change.", true);
    drawTop();
    return value;
  };

  // ---------------------------------------------------------- words
  const write = ({ id, was, now, empty, name }) => {
    const box = document.createElement("dialog");
    box.className = "bed-words";
    box.innerHTML = `<form method="dialog"><h3>${esc(name)}</h3><textarea aria-label="${esc(name)}"></textarea>
      <div class="pair"><button class="btn secondary" value="no" type="button" data-no>Cancel</button><button class="btn" value="ok">Save</button></div>
      <div class="bed-more">${now !== was ? `<button class="link" type="button" data-back>Back to the first words</button>` : ""}${empty ? `<button class="link" type="button" data-gone>Take it out of the book</button>` : ""}</div></form>`;
    document.body.append(box);
    const area = box.querySelector("textarea");
    area.value = now;
    const end = (text) => {
      box.close(); box.remove();
      if (text === null || text === now) return;
      const had = E.changeOf(course, id) || {};
      save(id, was, { text: text === was ? undefined : text, ...(had.cues && text ? { cues: E.moveCues(had.cues, now || was, text) } : {}) });
      ctx.again();
    };
    box.addEventListener("cancel", (ev) => { ev.preventDefault(); end(null); });
    box.querySelector("[data-no]").onclick = () => end(null);
    box.querySelector("form").onsubmit = (ev) => {
      ev.preventDefault();
      const text = area.value.replace(/\s+/g, " ").trim();
      end(text || (empty || id[0] === "n" ? "" : null));
    };
    const back = box.querySelector("[data-back]"), gone = box.querySelector("[data-gone]");
    if (back) back.onclick = () => end(was);
    if (gone) gone.onclick = () => end("");
    box.showModal();
  };
  const KIND = { p: "Paragraph", r: "Principle", s: "Caption", t: "Title of the section", h: "Name of the example", q: "Question", n: "Words with this move" };
  // What a text was in the file, for a heading or a question: the change keeps it, else it is what stands there.
  const wordsAt = (id, now, empty = false) => {
    const e = E.changeOf(course, id);
    write({ id, was: e ? e.was : now, now, empty, name: KIND[id[0]] });
  };

  // ---------------------------------------------------------- the board at a word
  const markList = (mark) => {
    const out = []; let kind = "";
    for (const w of String(mark || "").split(/\s+/)) { if (/^(lit|ring|arrow)$/.test(w)) kind = w; else if (/^(dot|border)$/.test(w)) { out.push([w]); kind = ""; } else if (kind && w) out.push([kind, ...w.split(":")]); }
    return out;
  };
  const markText = (list) => list.map(([kind, at, c]) => (at ? `${kind} ${at}${c ? `:${c}` : ""}` : kind)).join(" ");
  const now = () => { const f = E.fensOf(sel.fen, sel.moves); return f[f.length - 1]; };

  const owner = {
    kind: "edit", at: 0, ucis: [], fen: () => now(), wants: () => false, leave() {},
    draw() {
      panel.drawn();
      const last = sel.moves[sel.moves.length - 1];
      ctx.draw(now(), sel.me, last ? [last.slice(0, 2), last.slice(2, 4)] : [], markText(sel.marks));
      panel.head(sel.span ? "At the word" : "Diagram", sel.span ? `“${sel.word}”` : "", null);
      panel.label.textContent = sel.moves.length ? `${sel.moves.length} ${sel.moves.length === 1 ? "move" : "moves"}` : "";
      panel.say("");
      const g = sel.game;
      panel.back.disabled = !(sel.moves.length || (g && sel.ply > 0));
      panel.next.disabled = !(g && sel.ply + sel.moves.length < g.ucis.length && g.fen(sel.ply + sel.moves.length) === now());
      panel.next.textContent = "›";
      panel.memory.hidden = true;
      drawTools();
    },
    // Back takes the last move away, or goes back in the example's game; Next plays the game's next move.
    step(d) {
      const g = sel.game;
      if (d > 0) sel.moves.push(g.ucis[sel.ply + sel.moves.length]);
      else if (sel.moves.length) sel.moves.pop();
      else { sel.ply -= 1; sel.fen = g.fen(sel.ply); }
      sel.marks = [];
      keep();
    },
  };

  // The first change at a word is one step for Undo; what follows at the same word is in it.
  const keep = () => {
    const play = { fen: sel.fen, moves: [...sel.moves], mark: markText(sel.marks) };
    if (sel.span) {
      const had = (E.changeOf(course, sel.id) || {}).cues || [];
      const cues = had.filter((c) => c.w !== sel.w).concat({ w: sel.w, hold: sel.hold, side: sel.me, ...play }).sort((a, b) => a.w - b.w);
      save(sel.id, sel.was, { cues }, !sel.step);
      sel.span.classList.add("cued");
    } else save(sel.id, sel.was, play, !sel.step);
    sel.step = true; sel.own = true;
    refresh();
    owner.draw();
  };
  // The cues the reader follows while you listen are those of the open page.
  const refresh = () => { const item = ctx.item(sel.id), e = E.changeOf(course, sel.id); if (item && e && sel.span) ctx.recue(sel.span, e.cues); };

  const pickWord = (span) => {
    ctx.quiet();
    const box = span.closest("[data-id]"), id = box.dataset.id, w = Number(span.dataset.w), words = ctx.words(span), e = E.changeOf(course, id) || {};
    const item = ctx.item(id) || {}, was = item.was || words.join(" "), at = E.cueAt(e.cues, words, w), auto = ctx.auto(span);
    const base = { span, id, w, was, me: auto.me || "w", hold: "s", word: words[w].replace(/^[^\w]+|[^\w]+$/g, "") || words[w], now: words.join(" "), moves: [], marks: [] };
    if (at && at.cue.w === w) sel = { ...base, ...at.cue, span, moves: [...at.cue.moves], marks: markList(at.cue.mark), me: at.cue.side || base.me, own: true };
    else if (at) { const f = E.fensOf(at.cue.fen, at.cue.moves); sel = { ...base, fen: f[f.length - 1], me: at.cue.side || base.me }; }
    else if (auto.game) sel = { ...base, fen: auto.game.fen(auto.ply), game: auto.game, ply: auto.ply };
    else sel = { ...base, fen: auto.fen, marks: markList(auto.mark) };
    if (!at) {                                   // what the words light by themselves is there to go on from
      const on = E.grid(sel.fen);
      for (const [sq, pc] of ctx.marksIn(auto.words)) if (!pc || (on[sq] || "").toLowerCase() === pc) sel.marks.push([pc ? "ring" : "lit", sq, "r"]);
    }
    show();
  };
  const pickSide = (box) => {
    ctx.quiet();
    const item = ctx.item(box.dataset.id), e = E.changeOf(course, item.id);
    sel = { id: item.id, was: e ? e.was : `${item.cap}|${item.fen}`, me: item.me || "w", fen: item.fen, moves: item.moves.map((m) => m.uci), marks: markList(item.mark), own: Boolean(e && e.fen), cap: item.cap };
    show(box);
  };
  const show = (box) => {
    for (const x of stage.querySelectorAll(".bed-on")) x.classList.remove("bed-on");
    (sel.span || box).classList.add("bed-on");
    panel.owner === owner ? owner.draw() : panel.use(owner);
  };
  const drop = () => { sel = null; for (const x of stage.querySelectorAll(".bed-on")) x.classList.remove("bed-on"); if (panel.owner === owner) ctx.home(); drawTools(); };

  // ---------------------------------------------------------- the tools under the board
  const drawTools = () => {
    if (!sel) { tools.innerHTML = `<p class="bed-tip">Tap a word to set the board there.</p>`; return; }
    const tray = tool === "put"
      ? `<div class="bed-tray">${[..."KQRBNPkqrbnp"].map((p) => `<button data-hand="${p}" aria-pressed="${hand === p}" aria-label="${p}">${PIECES[p]}</button>`).join("")}</div>`
      : tool === "move" ? "" : `<span class="bed-colours">${Object.entries(MARK_COLOURS).map(([k, c]) => `<button data-colour="${k}" aria-pressed="${colour === k}" aria-label="${{ b: "Blue", r: "Red", g: "Green", y: "Yellow" }[k]}" style="--c:${c}"></button>`).join("")}</span>`;
    tools.innerHTML = `<div class="bed-tools">${TOOLS.map(([k, name]) => `<button data-tool="${k}" aria-pressed="${tool === k}">${name}</button>`).join("")}</div>
      <div class="bed-extra">${tray}${tool === "put" ? `<button class="bed-small" data-hand="x" aria-pressed="${hand === "x"}">Take away</button><button class="bed-small" data-act="empty">Empty board</button>` : ""}
        ${tool !== "put" && sel.marks.length ? `<button class="bed-small" data-act="clear">Clear drawing</button>` : ""}
        ${sel.span && tool === "move" ? `<button class="bed-small" data-act="hold">Stays for the ${sel.hold === "p" ? "paragraph" : "sentence"}</button>` : ""}
        ${sel.own && tool === "move" ? `<button class="bed-small" data-act="auto">${sel.span ? "Remove this change" : "Back to the first diagram"}</button>` : ""}</div>
      <div class="bed-row"><button class="btn secondary" data-act="words">Change the words</button>${sel.span ? `<button class="btn secondary" data-act="play">${ctx.reading() ? "Stop" : "Play from here"}</button>` : ""}</div>`;
  };
  tools.onclick = (ev) => {
    const b = ev.target.closest("button");
    if (!b || !sel) return;
    const d = b.dataset;
    if (d.tool) { tool = d.tool; hand = ""; owner.draw(); return; }
    if (d.colour) { colour = d.colour; drawTools(); return; }
    if (d.hand) { hand = hand === d.hand ? "" : d.hand; drawTools(); return; }
    if (d.act === "clear") { sel.marks = []; keep(); }
    if (d.act === "empty") { sel.fen = "8/8/8/8/8/8/8/8 w - - 0 1"; sel.moves = []; sel.marks = []; sel.game = null; keep(); }
    if (d.act === "hold") { sel.hold = sel.hold === "p" ? "s" : "p"; keep(); }
    if (d.act === "words") { if (sel.span) write({ id: sel.id, was: sel.was, now: sel.now, empty: true, name: KIND[sel.id[0]] }); else write({ id: sel.id, was: sel.was, now: sel.cap, empty: true, name: KIND.s }); }
    if (d.act === "play") { const span = sel.span; drop(); ctx.play(span); }
    if (d.act === "auto") {
      if (sel.span) {
        const cues = ((E.changeOf(course, sel.id) || {}).cues || []).filter((c) => c.w !== sel.w), span = sel.span;
        save(sel.id, sel.was, { cues: cues.length ? cues : undefined });
        span.classList.remove("cued");
        ctx.recue(span, cues.length ? cues : null);
        pickWord(span);
      } else { save(sel.id, sel.was, { fen: undefined, moves: undefined, mark: undefined }); ctx.again(); }
    }
  };

  // ---------------------------------------------------------- the board: a tap, two taps, or a drag
  const board = panel.board;
  let from = null, down = null;
  const act = (a, b) => {
    if (tool === "arrow") {
      if (a !== b) toggle(["arrow", a + b, colour]);
    } else if (a !== b && E.grid(now())[a]) {
      if (tool === "put") { const at = E.grid(now()); at[b] = at[a]; delete at[a]; setUp(at); }
      else {
        const piece = E.grid(now())[a], last = piece === "P" ? "8" : piece === "p" ? "1" : "";
        sel.moves.push(a + b + (b[1] === last ? "q" : ""));
        sel.marks = [];
        keep();
      }
    }
  };
  const setUp = (at) => { sel.fen = E.fenOf(at, now().split(" ")[1]); sel.moves = []; sel.game = null; keep(); };
  const toggle = (m) => {
    const k = sel.marks.findIndex((x) => x[0] === m[0] && x[1] === m[1]), same = k >= 0 && (sel.marks[k][2] || "b") === m[2];
    if (k >= 0) sel.marks.splice(k, 1);
    if (!same) sel.marks.push(m);
    keep();
  };
  const tap = (sq) => {
    if (tool === "ring" || tool === "lit") { toggle([tool, sq, colour]); return; }
    if (tool === "put" && hand) { const at = E.grid(now()); if (hand === "x" || at[sq] === hand) delete at[sq]; else at[sq] = hand; setUp(at); return; }
    if (from && from !== sq) { const a = from; from = null; act(a, sq); return; }
    board.querySelector(".sq.selected")?.classList.remove("selected");
    if (from === sq || (tool !== "arrow" && !E.grid(now())[sq])) { from = null; return; }
    from = sq;
    board.querySelector(`[data-sq="${sq}"]`)?.classList.add("selected");
  };
  const squareAt = (ev) => { const el = document.elementFromPoint(ev.clientX, ev.clientY), sq = el && el.closest(".sq"); return sq && board.contains(sq) ? sq.dataset.sq : null; };
  board.onpointerdown = (ev) => {
    const sq = sel && panel.owner === owner && squareAt(ev);
    if (!sq) return;
    ev.preventDefault();
    down = { sq, x: ev.clientX, y: ev.clientY, to: sq, piece: tool === "move" || (tool === "put" && !hand) ? board.querySelector(`[data-sq="${sq}"] .piece`) : null };
    board.setPointerCapture(ev.pointerId);
  };
  board.onpointermove = (ev) => {
    if (!down) return;
    down.to = squareAt(ev);
    if (down.piece) { down.piece.style.zIndex = 6; down.piece.style.pointerEvents = "none"; down.piece.style.transform = `translate(${ev.clientX - down.x}px, ${ev.clientY - down.y}px)`; }
    if (tool === "arrow") {
      board.querySelector(".bed-draft")?.remove();
      if (down.to && down.to !== down.sq) board.querySelector(".mini-board").insertAdjacentHTML("beforeend", `<svg class="mini-arrows bed-draft" viewBox="0 0 8 8" preserveAspectRatio="none">${miniArrow(down.sq + down.to, MARK_COLOURS[colour], sel.me === "b")}</svg>`);
    }
  };
  board.onpointerup = (ev) => {
    if (!down) return;
    const d = down, to = squareAt(ev);
    down = null;
    board.querySelector(".bed-draft")?.remove();
    if (d.piece) { d.piece.style.transform = ""; d.piece.style.zIndex = ""; d.piece.style.pointerEvents = ""; }
    if (to === d.sq) tap(to);
    else if (to && tool !== "ring" && tool !== "lit") { from = null; act(d.sq, to); }
  };
  board.onpointercancel = () => { if (down && down.piece) down.piece.style.transform = ""; down = null; };

  // ---------------------------------------------------------- the page
  stage.addEventListener("click", (ev) => {
    if (!stage.classList.contains("editing") || ev.target.closest("button")) return;
    from = null;
    const w = ev.target.closest(".w"), line = ev.target.closest(".book-line"), gone = ev.target.closest(".book-gone"), id = ev.target.closest("[data-id]");
    if (w) pickWord(w);
    else if (line) pickSide(line);
    else if (gone) { const e = E.changeOf(course, gone.dataset.id); write({ id: gone.dataset.id, was: e.was, now: "", empty: false, name: KIND[gone.dataset.id[0]] }); }
    else if (id) wordsAt(id.dataset.id, id.textContent);
  });
  panel.note.onclick = () => {
    const o = panel.owner;
    if (!o || o.kind !== "game" || !o.at) return;
    const id = `n-${o.id}-${o.at - 1}`, e = E.changeOf(course, id), raw = (course.raw || course).lines.find((l) => l.id === o.id).moves[o.at - 1].note || "";
    write({ id, was: raw, now: e && typeof e.text === "string" ? e.text : raw, empty: false, name: KIND.n });
  };
  drawTop();
  drawTools();
  ctx.relay();
}
