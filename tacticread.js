// A chapter of a tactics course (courses/tactics/<theme>.json, written in
// tools/tactics/ and built by tools/build_tactics.mjs), one page at a time: a board,
// the coach's words on its empty part (boardsay.js; under it when it is full), and
// his questions, answered on the board: tap a square, find the move, or choose. A wrong
// move stays on the board with the answer to it, so that you see why.
// tacticspath.js decides what comes before and after a chapter.

import { Position } from "./position.js?v=20261232g";
import { legalMoves } from "./core.js?v=20261232g";
import { boardSay } from "./boardsay.js?v=20261232g";

const OWN = "#4a8fd6", OTHER = "#d1524b", SPOT = "#e0b93a", THEIRS = "#e8913a";
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const wide = () => window.matchMedia("(min-width: 900px)").matches;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ends = (m) => [m.uci.slice(0, 2), m.uci.slice(2, 4)];

/** The drawings of a page for the board (see tools/build_tactics.mjs); the arrows of `me` are blue. */
export function marks(draw, me) {
  return (draw || []).map((d) => {
    const [kind, rest] = d.split(":"), [v, label] = rest.split("#");
    if (kind === "s" || kind === "t" || kind === "o") return { square: v, color: { s: SPOT, t: OTHER, o: OWN }[kind] };
    const dashed = kind.length > 1;
    return { uci: v, color: kind.slice(-1) === me ? OWN : OTHER, dashed, label, opacity: dashed ? 0.7 : 0.85 };
  });
}
// The coach's words, with the books and games they name as links. A book that is not on the
// Books page (`books` lists the chapters that are) is only named.
const say = (text, books) => esc(text).replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (all, ref, name) => (/^https:/.test(ref)
  ? `<a href="${ref}" target="_blank" rel="noopener">${name}</a>`
  : books && !(ref in books) ? name : `<a href="/books/${ref.split(":")[0]}" data-book="${ref}">${name}</a>`));

function after(fen, moves) {
  if (!moves || !moves.length) return [fen];
  const board = new Position(fen), out = [fen];
  for (const m of moves) { board.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); out.push(board.fen()); }
  return out;
}
/** The position a page ends on, before its question is answered. */
export const endOf = (page) => after(page.fen, page.moves).pop();
const numbered = (fen, san) => `${fen.split(" ")[5]}${fen.split(" ")[1] === "w" ? "." : "..."}${san}`;

/**
 * Shows a chapter in `host`. o: { Board, face (the coach's picture, html), at (page to open),
 * solved (pages whose question was answered before), title and eyebrow (of the card on a
 * computer), up ({ label, go }: what is before the first page), end ({ label, go }: what comes after the last),
 * onPage(i), onSolved(i, first): first = at the first try, book(id, chapter, its title),
 * books (the titles of the chapters that are linked), onShow(page, { wrap, flipped, when, fen }):
 * the board was drawn anew, when = "open" (another page, its moves still to come), "page", "yours"
 * (your move), "found" (one of several squares), "wrong" (a wrong move stands there) or "done" }.
 */
export function readChapter(host, chapter, o) {
  const { Board } = o, pages = chapter.pages, solved = new Set(o.solved || []);
  let i = 0, turn = 0, at = 0, tries = 0, flipped = null, moving = null, mode = "", retry = null, found = [];
  host.innerHTML = `<div class="tr">
    <div class="tr-line"><i></i></div>
    <div class="tr-stage">
      <div class="tr-board"><div class="board-wrap"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg></div></div>
      <div class="card tr-side">
        <div class="tr-about">${o.eyebrow ? `<p class="eyebrow">${esc(o.eyebrow)}</p>` : ""}<h2>${esc(o.title || chapter.name)}</h2></div>
        <div class="course-coach tr-coach" hidden><div class="course-who"><span class="q-face course-face">${o.face}</span><p class="course-move"></p></div><p class="walk-say" aria-live="polite"></p></div>
        <ol class="tr-list">${pages.map((p, k) => `<li><button data-page="${k}">${esc(p.head)}</button></li>`).join("")}</ol>
        <div class="tr-dock"></div>
      </div>
    </div></div>`;
  const wrap = host.querySelector(".board-wrap"), dock = host.querySelector(".tr-dock"), side = host.querySelector(".tr-coach");
  const rows = [...host.querySelectorAll("[data-page]")], bar = host.querySelector(".tr-line i");
  const live = (t) => t === turn && wrap.isConnected;

  // On a computer the words go into the card beside the board, on a phone on its side when the board has no room for them.
  const watch = new MutationObserver(() => { side.hidden = !wrap.querySelector(".board-say.away:not([hidden])"); });
  watch.observe(wrap, { subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
  function speak(label, text, clear = []) {
    const el = boardSay(wrap, { label, html: say(text, o.books), face: o.face, avoid: clear, flipped, below: !wide() });
    el.setAttribute("aria-live", "polite");
    side.querySelector(".course-move").textContent = label;
    side.querySelector(".walk-say").innerHTML = say(text, o.books);
    side.hidden = !el.classList.contains("away");
  }
  host.addEventListener("click", (e) => {
    const link = e.target.closest("[data-book]"), row = e.target.closest("[data-page]");
    if (link) { e.preventDefault(); const [id, ch] = link.dataset.book.split(":"); o.book(id, Number(ch), (o.books || {})[link.dataset.book]); }
    if (row) open(Number(row.dataset.page), false);
  });

  const pose = (fen, more = {}) => Board.show({ fen, legal: [], interactive: false, last: null, arrows: [], lane: null, ...more });
  const shown = (when, fen) => { if (o.onShow) o.onShow(pages[i], { wrap, flipped, when, fen }); };
  function turnTo(me, fen) {
    if (flipped === (me === "b")) return;
    flipped = me === "b";
    Board.mount({ fen, legal: [], flipped, last: null, interactive: false, onMove: played });
  }
  // How often each square was the one: a share in its corner, the stronger the bluer.
  function heat(map) {
    let el = wrap.querySelector(".tr-heat");
    if (el) el.remove();
    if (!map) return;
    const most = Math.max(...Object.values(map));
    el = document.createElement("div");
    el.className = "tr-heat";
    el.innerHTML = Object.entries(map).map(([sq, n]) => {
      const x = "abcdefgh".indexOf(sq[0]) + 1, y = 9 - Number(sq[1]);
      return `<i style="grid-area:${flipped ? 9 - y : y}/${flipped ? 9 - x : x};--h:${(n / most).toFixed(2)}">${n >= 3 ? `${Math.round(n)}%` : ""}</i>`;
    }).join("");
    wrap.append(el);
  }
  // Moves one by one, faster when there are many. Resolves false when something else was opened meanwhile.
  async function run(fens, moves, t, gap = Math.max(260, Math.min(620, 2800 / moves.length))) {
    for (let k = 0; k < moves.length; k += 1) {
      if (!calm()) await wait(gap);
      if (!live(t)) return false;
      pose(fens[k + 1], { last: ends(moves[k]) });
    }
    return true;
  }

  const buttons = (list) => {
    dock.innerHTML = `<div class="tr-buttons" data-n="${list.length}">${list.map((b, k) => `<button class="btn${b.main ? "" : " quiet"}" data-b="${k}"${b.off ? " disabled" : ""}${b.name ? ` aria-label="${esc(b.name)}"` : ""}>${b.text}</button>`).join("")}</div>`;
    list.forEach((b, k) => { dock.querySelector(`[data-b="${k}"]`).onclick = b.go; });
  };
  const back = (small) => ({ text: small ? "&#8249;" : "Back", name: "Back", off: !i && !o.up, go: () => (i ? open(i - 1, false) : o.up.go()) });
  const next = () => (i + 1 < pages.length ? { text: "Next", main: true, go: () => (moving ? settle() : open(i + 1)) }
    : { text: moving ? "Next" : esc(o.end.label), main: true, go: () => (moving ? settle() : leave(o.end.go)) });
  const leave = (go) => { stop(); go(); };

  async function open(k, forward = true) {
    const t = (turn += 1), p = pages[k];
    i = k; at = 0; tries = 0; mode = ""; found = [];
    p.fens = p.fens || after(p.fen, p.moves);
    if (p.ask && p.ask.line && !p.ask.fens) p.ask.fens = after(p.fens[p.fens.length - 1], p.ask.line);
    if (o.onPage) o.onPage(i);
    bar.style.width = `${(100 * (i + 1)) / pages.length}%`;
    rows.forEach((b, n) => { b.classList.toggle("on", n === i); b.classList.toggle("past", n < i); if (n === i) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    if (rows[i].offsetParent) rows[i].parentElement.parentElement.scrollTop = Math.max(0, rows[i].offsetTop - 120);
    turnTo(p.me || chapter.me, p.fens[0]);
    heat(null);
    shown("open", p.fens[0]);
    moving = p.moves && forward && !calm() ? p : null;
    buttons([back(), next()]);
    if (moving) {
      boardSay(wrap, null);
      side.hidden = true;
      pose(p.fens[0]);
      if (!(await run(p.fens, p.moves, t))) return;
      await wait(240);
      if (!live(t)) return;
    }
    settle();
  }
  // The page as it stands: its position, its drawings, the words, and the question if there is one.
  function settle() {
    const p = pages[i], a = p.ask;
    turn += 1;
    moving = null;
    pose(p.fens[p.fens.length - 1], { last: p.moves ? ends(p.moves[p.moves.length - 1]) : null, arrows: marks(p.draw, p.me || chapter.me), lane: p.lane });
    heat(p.heat);
    const aim = a && a.line ? ends(a.line[0]) : a && !a.pick ? spots(a) : [];
    speak(p.move ? `${p.head} · ${p.move}` : p.head, p.say, [...aim, ...(p.lane || []), ...Object.keys(p.heat || {}).filter((sq) => p.heat[sq] >= 3)]);
    if (!a || !a.line) shown("page", p.fens[p.fens.length - 1]);
    if (!a) return buttons([back(), next()]);
    if (a.pick) return choose();
    if (a.line) yours(); else mode = "tap";
    ready();
  }
  // The squares to tap: any one of `tap`, or every one of `find`.
  const spots = (a) => a.find || a.tap.split(" ");
  function tapped(sq) {
    const p = pages[i], a = p.ask, all = spots(a);
    if (found.includes(sq)) return;
    if (!all.includes(sq)) {
      tries += 1;
      Board.react("bad");
      return speak(found.length ? `${p.head} · ${found.length} of ${all.length}` : p.head, a.no, all);
    }
    Board.react("good");
    found.push(sq);
    if (a.tap || found.length === all.length) return finish(a.yes);
    const fen = p.fens[p.fens.length - 1];
    pose(fen, { last: p.moves ? ends(p.moves[p.moves.length - 1]) : null, lane: p.lane,
      arrows: [...marks(p.draw, p.me || chapter.me), ...found.map((square) => ({ square, color: SPOT }))] });
    speak(`${p.head} · ${found.length} of ${all.length}`, p.say, all);
    shown("found", fen);
  }
  // Under a question: a way out of it, or on when it was answered before.
  const ready = () => buttons([back(), solved.has(i) ? next() : { text: "Show me", go: show }]);
  function choose() {
    const a = pages[i].ask;
    buttons([back(true), ...a.pick.map((text, k) => ({ text: esc(text), main: true, go: () => {
      if (k !== a.right) tries += 1;
      Board.react(k === a.right ? "good" : "bad");
      finish(k === a.right ? a.yes : a.no);
    } }))]);
  }
  // Your move at step `at` of the question's line.
  function yours() {
    const p = pages[i], a = p.ask, fen = a.fens[2 * at], me = p.me || chapter.me, reply = at ? a.line[2 * at - 1] : null;
    mode = "play";
    const ring = tries >= 2 ? [{ square: a.line[2 * at].uci.slice(0, 2), color: SPOT }] : [];
    pose(fen, { legal: legalMoves(fen), interactive: true, last: reply ? ends(reply) : p.moves ? ends(p.moves[p.moves.length - 1]) : null,
      arrows: [...(reply ? [{ uci: reply.uci, color: THEIRS, opacity: 0.85 }] : marks(p.draw, me)), ...ring], lane: at ? null : p.lane });
    shown("yours", fen);
    if (at) speak(`${p.head} · ${numbered(a.fens[2 * at - 1], reply.san)}`, p.say, ends(a.line[2 * at]));
  }
  async function played(uci) {
    const p = pages[i], a = p.ask;
    if (mode !== "play") return;
    if (uci === a.line[2 * at].uci) { Board.react("good"); return on(); }
    const board = new Position(a.fens[2 * at]), m = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const good = !at && a.also && a.also[uci] || (m.san.endsWith("#") && "That is mate as well.");
    if (good) {                                        // another move that does it as well
      Board.react("good");
      pose(board.fen(), { last: [m.from, m.to] });
      shown("done", board.fen());
      return done(good, numbered(a.fens[2 * at], m.san));
    }
    tries += 1;
    mode = "";
    Board.react("bad");
    const n = `@${at + 1}`, no = a.no, other = uci.slice(0, 2) !== a.line[2 * at].uci.slice(0, 2);
    const why = (at ? no[uci + n] : no[uci]) || (at && no["*@2"]) || (!at && other && no.piece) || no["*"];
    const answer = ((a.re || [])[at] || "").split(" ").find((x) => x.startsWith(uci));
    pose(board.fen(), { last: [m.from, m.to], arrows: answer ? [{ uci: answer.slice(uci.length), color: OTHER, opacity: 0.85 }] : [] });
    shown("wrong", board.fen());
    speak(`Not ${m.san}`, why, [m.to]);
    mode = "again";
    retry = () => {
      retry = null;
      yours();
      if (!at) speak(p.move ? `${p.head} · ${p.move}` : p.head, p.say, [...ends(a.line[0]), ...(p.lane || [])]);
      ready();
    };
    buttons([back(), { text: "Try again", main: true, go: retry }]);
  }
  // Your move was right: the reply comes, and then your next one, or the end of the question.
  async function on(all = false) {
    const p = pages[i], a = p.ask, t = (turn += 1);
    mode = "";
    for (;;) {
      pose(a.fens[2 * at + 1], { last: ends(a.line[2 * at]) });
      if (2 * at + 1 >= a.line.length) break;
      if (!calm()) await wait(all ? 700 : 480);
      if (!live(t)) return;
      at += 1;
      if (!all) { yours(); return ready(); }
      pose(a.fens[2 * at], { last: ends(a.line[2 * at - 1]) });
      if (!calm()) await wait(700);
      if (!live(t)) return;
    }
    finish(a.yes, numbered(a.fens[2 * at], a.line[2 * at].san));
  }
  // The question is answered: what comes of it on the board, then the words.
  async function finish(text, move = "") {
    const p = pages[i], a = p.ask, t = (turn += 1), from = a.fens ? a.fens[a.fens.length - 1] : p.fens[p.fens.length - 1];
    mode = "";
    const lastOwn = a.line ? a.line[a.line.length - 1] : p.moves ? p.moves[p.moves.length - 1] : null;
    let end = from, last = lastOwn;
    if (a.after) {
      const fens = after(from, a.after);
      boardSay(wrap, null);
      side.hidden = true;
      if (a.pick) pose(from);
      buttons([back(), { text: "Next", main: true, off: true }]);
      if (!(await run(fens, a.after, t, 720))) return;
      if (!calm()) await wait(300);
      if (!live(t)) return;
      end = fens[fens.length - 1]; last = a.after[a.after.length - 1];
    }
    const drawn = a.draw || (a.find ? a.find.map((sq) => `s:${sq}`) : []);
    pose(end, { last: last ? ends(last) : null, arrows: marks(drawn, p.me || chapter.me), lane: a.lane });
    shown("done", end);
    done(text, move);
  }
  function done(text, move) {
    const p = pages[i], a = p.ask;
    mode = "";
    const first = !tries && !solved.has(i);
    solved.add(i);
    if (o.onSolved) o.onSolved(i, first);
    speak(move ? `${p.head} · ${move}` : p.head, text, a.lane || []);
    buttons([back(), next()]);
  }
  function show() {
    const a = pages[i].ask;
    tries += 9;
    if (a.tap || a.find) return finish(a.yes);
    if (mode === "play" || mode === "again") on(true);
  }
  // Taps on the board: the answer to "tap it", and the way back from a wrong move (not the tap that made it).
  let fresh = false;
  wrap.addEventListener("pointerdown", () => { fresh = mode === "again"; }, true);
  wrap.addEventListener("pointerup", (e) => {
    // Through the coach's words and his face (boardsay.js): a square under them takes the tap.
    const el = document.elementsFromPoint(e.clientX, e.clientY).find((x) => !x.closest(".board-say, .say-chip")), sq = el && el.closest(".sq");
    if (!sq) return;
    if (mode === "again" && fresh && retry) return retry();
    if (mode === "tap") tapped(sq.dataset.sq);
  });
  const keys = (e) => {
    if (!wrap.isConnected) return window.removeEventListener("keydown", keys);
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.target.closest && e.target.closest("input, textarea, select"))) return;
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const b = [...dock.querySelectorAll("button")], to = e.key === "ArrowLeft" ? b[0] : b.length === 2 ? b[1] : null;
    if (to && !to.disabled && to.textContent !== "Show me") { e.preventDefault(); to.click(); }
  };
  window.addEventListener("keydown", keys);
  function stop() { turn += 1; mode = ""; watch.disconnect(); window.removeEventListener("keydown", keys); }

  open(Math.min(Math.max(o.at || 0, 0), pages.length - 1), !o.at);
  return { stop, open: (k) => open(k, false) };
}
