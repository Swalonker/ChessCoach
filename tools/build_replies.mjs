// What players of each rating open with, for the Road to 2000 (foes.js): courses/replies.json.
//
//   python3 tools/replies/count.py <parquet files>     counts the games (tools/replies/counted.json)
//   node tools/build_replies.mjs                       writes courses/replies.json
//
// { tree: [[san, [share per stage of the road, in games out of 10,000], name, kids], ...] }: the name is the one of
// the Lichess opening list (CC0, by way of courses/openings.json) that begins with this move, "" when none does.
import { readFileSync, writeFileSync } from "node:fs";
import { Position } from "../position.js";
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };

const root = new URL("..", import.meta.url).pathname;
const { games, tree } = JSON.parse(readFileSync(`${root}tools/replies/counted.json`, "utf8"));
const names = JSON.parse(readFileSync(`${root}courses/openings.json`, "utf8")).p;
// The same hash as in board.js and tools/build_board.mjs.
function hash(text) {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0;
    b ^= b >>> 13;
  }
  return a.toString(36) + "." + (b >>> 8).toString(36);
}
let named = 0, all = 0;
const build = (kids, fen) => kids.map(([san, n, more]) => {
  const board = new Position(fen);
  if (!board.move(san)) throw new Error(`${san} in ${fen}`);
  const entry = names[hash(board.fen().split(" ").slice(0, 3).join(" "))], name = Array.isArray(entry) ? entry[2] : "";
  all += 1;
  if (name) named += 1;
  return [san, n.map((k, i) => Math.round((10000 * k) / games[i])), name, ...(more.length ? [build(more, board.fen())] : [])];
});
const out = JSON.stringify({ tree: build(tree, new Position().fen()) });
writeFileSync(`${root}courses/replies.json`, out);
console.log(`courses/replies.json: ${all} moves, ${named} with a name, ${Math.round(out.length / 1024)} KB.`);
