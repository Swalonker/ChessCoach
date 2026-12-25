// Which kind of plan (planskinds.js) the first move of a Lichess puzzle is, for tools/build_lichess_packs.py.
//
//   node tools/plan_kinds.mjs < puzzles > kinds
//
// Reads lines "id|fen|moves" (the position before the opponent's last move, as Lichess writes them) and writes
// "id|kind" for the puzzles that fit one. A plan is a quiet move: no check, no capture, and not the way out of a check.
// Two kinds are captures by nature, and only their plain form counts: a trade is a piece for one of the same worth
// that is taken back, and pawns that take are a pawn for a pawn. Neither may be a mere taking back. A weak pawn has to
// fall in the solution. Kinds whose puzzles are really about something else (looked at by eye) have no set of their own:
// the page of what to improve gives them a theme of Lichess (PLANS in skillsview.js).
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";

const label = readFileSync(new URL("../index.html", import.meta.url), "utf8").match(/app\.js\?v=([0-9a-z]+)/)[1];
const { planOf } = await import(`../planskinds.js?v=${label}`);
const { Position } = await import(`../position.js?v=${label}`);
const KINDS = new Set(["file", "seventh", "outpost", "break", "passed", "trade", "weak", "drive", "king", "centre", "wake", "tension"]);
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const play = (board, uci) => board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

function kindOf(fen, [last, first, reply, ...rest]) {
  const board = new Position(fen);
  play(board, last);
  if (board.inCheck()) return "";
  const at = board.fen(), made = play(board, first);
  if (board.inCheck()) return "";
  const { id: kind, squares } = planOf({ fen: at, best: made.san }), back = last.slice(2, 4) === made.to;
  if (!KINDS.has(kind)) return "";
  if (kind === "weak" && !rest.some((uci, i) => i % 2 === 0 && uci.slice(2, 4) === squares[0])) return "";
  if (kind === "trade") return !back && WORTH[made.piece] === WORTH[made.captured] && reply && reply.slice(2, 4) === made.to ? kind : "";
  if (kind === "tension") return back ? "" : kind;
  return made.captured || (kind === "king" && made.piece !== "k") ? "" : kind;
}

const out = [];
for await (const line of createInterface({ input: process.stdin })) {
  const [id, fen, moves] = line.split("|"), kind = kindOf(fen, moves.split(" "));
  if (kind) out.push(`${id}|${kind}`);
}
process.stdout.write(out.join("\n") + "\n");
