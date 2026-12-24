// How much of each example's game the board plays while the voice reads the book (bookfollow.js).
//   node tools/follow_check.mjs [book-id ...] [--show] [--short=N]
// For every example: its moves, the moves the text reaches, and what it found. --show prints the
// sentences with what the board does at each one; --short=N lists only examples that leave more
// than N moves of their game unplayed.
import { readFileSync } from "node:fs";
import { Chess } from "../chess.js";
import { follow } from "../bookfollow.js";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const args = process.argv.slice(2);
const show = args.includes("--show");
const short = Number((args.find((a) => a.startsWith("--short=")) || "").split("=")[1] || -1);
const index = JSON.parse(readFileSync(new URL("../courses/index.json", import.meta.url)));
const ids = args.filter((a) => !a.startsWith("--"));
const books = ids.length ? ids : index.filter((c) => c.group === "book").map((c) => c.id);

// The moves a paragraph names in notation, as coursesview.js bookMoves() marks them.
function named(text, line) {
  const start = (line.fen || START).split(" "), first = Number(start[5]) || 1, black = start[1] === "b" ? 1 : 0;
  const bare = (san) => san.replace(/[+#!?]/g, "");
  let last = -2;
  return text.split(" ").map((word) => {
    const core = word.match(/^([("“]*)(.*?)([.,;:!?)”"]*)$/)[2];
    const num = core.match(/^(\d+)(\.\.\.|\.)(.+)$/);
    if (num) {
      const ply = (Number(num[1]) - first) * 2 + (num[2] === "..." ? 1 : 0) - black;
      if (line.moves[ply] && bare(line.moves[ply].san) === bare(num[3])) { last = ply; return ply + 1; }
    } else if (last >= -1 && line.moves[last + 1] && /^([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?|O-O(-O)?)[+#]?$/.test(core) && bare(line.moves[last + 1].san) === bare(core)) {
      last += 1;
      return last + 1;
    }
    last = -2;
    return 0;
  });
}
const textOf = (t) => (typeof t === "string" ? t : t && t.rule ? t.rule : null);

let all = 0, reached = 0, games = 0, untouched = 0;
for (const id of books) {
  const course = JSON.parse(readFileSync(new URL(`../courses/${id}.json`, import.meta.url)));
  let bookAll = 0, bookReached = 0, bookGames = 0, bookNone = 0;
  const kinds = {};
  course.chapters.forEach((ch, c) => {
    for (const line of ch.lines) {
      if (line.test || !line.moves || line.moves.length === 0) continue;
      const fens = [line.fen || START];
      const board = new Chess(fens[0]);
      for (const m of line.moves) { board.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); fens.push(board.fen()); }
      const lead = (line.read || []).map(textOf).filter(Boolean), after = (line.after || []).map(textOf).filter(Boolean);
      const texts = [...lead, ...after];
      const paras = texts.map((text, i) => ({ raw: text.split(" "), mv: named(text, line), after: i >= lead.length }));
      const { plies, anchors } = follow(paras, line.moves, fens);
      const n = line.moves.length, top = Math.max(0, ...plies.flat());
      bookAll += n; bookReached += top; bookGames++;
      if (!anchors.length) bookNone++;
      for (const a of anchors) kinds[a.kind] = (kinds[a.kind] || 0) + 1;
      if (args.includes("--back")) {
        let was = 0;
        for (const a of anchors) {
          if (a.ply < was) {
            const raw = paras[a.p].raw;
            console.log(`${id} §${c + 1} "${line.name}": ${was} -> ${a.ply} [${a.kind}] …${raw.slice(Math.max(0, a.k - 12), a.k + 4).join(" ")}…`);
          }
          was = a.ply;
        }
      }
      if (short >= 0 && n - top <= short) continue;
      if (short >= 0 || show) {
        console.log(`\n${id} §${c + 1} "${line.name}": ${top}/${n} moves`);
        console.log(`  game: ${line.moves.map((m, i) => `${i + 1}:${m.san}`).join(" ")}`);
      }
      if (show) {
        paras.forEach((para, p) => {
          const out = para.raw.map((w, k) => {
            const a = anchors.find((x) => x.p === p && x.k === k);
            const was = k ? plies[p][k - 1] : p ? plies[p - 1][plies[p - 1].length - 1] : 0;
            return a ? `${w}[${a.kind}→${a.ply}]` : plies[p][k] !== was ? `${w}{${plies[p][k]}}` : w;
          });
          console.log(`  ${p < lead.length ? "R" : "A"} ${out.join(" ")}`);
        });
      }
    }
  });
  console.log(`${id}: ${bookGames} examples, ${bookNone} with nothing found, ${bookReached}/${bookAll} moves reached (${Math.round((100 * bookReached) / Math.max(bookAll, 1))}%) ${JSON.stringify(kinds)}`);
  all += bookAll; reached += bookReached; games += bookGames; untouched += bookNone;
}
console.log(`all: ${games} examples, ${untouched} with nothing found, ${reached}/${all} moves (${Math.round((100 * reached) / Math.max(all, 1))}%)`);
