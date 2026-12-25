// The endgame questions of the daily quiz: tests of the endings (courses/endtests/, built by
// build_endtests.mjs) that make sense on their own -> courses/quiz/endings.json, which dailyquiz.js reads.
//
//   node tools/build_daily.mjs          run it again after a change in tools/endtests/
//
// LIST: the ending, then what its `say` starts with, by level: 1 the first things to know, 2 under
// about 1600, 3 above. A page that leans on the one before it ("the same board, but …") is not for here.
import { readFileSync, writeFileSync } from "node:fs";
import { Chess } from "../chess.js";

const ROOT = new URL("..", import.meta.url).pathname;
const LIST = {
  1: [["ladder-mate", "Their king attacks the rook on b6"], ["ladder-mate", "The rook goes to c8"], ["lock-in", "Black has two pawns now"], ["pawn-draw", "The kings face each other"],
    ["pawn-win", "The kings face each other"], ["queen-mate", "Qh6 takes every square"], ["rook-mate", "Your rook holds the fourth rank"], ["rook-mate", "Their king attacks the rook"],
    ["square", "The pawn wants to queen on b8"], ["square", "The pawn has not moved yet"], ["square", "Your king is one step from the square"], ["two-bishops", "Two bishops and a king"],
    ["two-bishops", "White gives check"], ["wrong-pawn", "You are a bishop and a pawn up"], ["queen-v-rook", "The rook has left its king"], ["mined", "Each king guards its own pawn"]],
  2: [["bad-bishop", "Their pawns stand"], ["both-wings", "Two pawns against one"], ["both-wings", "Their king guards the right side"], ["exchange-up", "Where does your rook do most"],
    ["exchange-up", "A rook against a bishop"], ["five-bb", "A pawn up, and every pawn"], ["five-bb", "You can take the bishop on f6"], ["good-knight", "Where does your knight stand best"],
    ["knight-outside", "A pawn up, and every pawn"], ["knight-pawn", "Their king waits on a8"], ["lucena", "Your king stands in front"], ["opp-bishops", "White's bishop runs on the light"],
    ["opp-bishops", "Two passed pawns, with one file"], ["outside-passer", "You have one on the a-file"], ["queen-v-rook", "The rook gives check"], ["rook-behind", "Your rook is behind the pawn"],
    ["three-v-two", "Three pawns against two"], ["queen-v-cpawn", "You are White"], ["two-v-one", "Their king attacks your passed pawn"], ["mined", "Both kings hurry"]],
  3: [["five-bn", "Bishop against knight"], ["five-two", "You are a pawn up, and you can take"], ["five-two", "You can trade the knights"], ["four-three", "A pawn down, all on one side"],
    ["four-three", "Their pawn guards the rook on e4"], ["four-three", "Your king stands safe on f3"], ["knight-corner", "Their king fetches the knight"], ["lucena", "Their rook gives check"],
    ["philidor", "Your rook holds the third rank"], ["philidor", "The pawn has just come to d6"], ["philidor", "Your rook only guards the back rank"], ["queen-v-pawn", "You are Black, and your pawn gives check"],
    ["rook-v-bishop-hold", "Your bishop runs on the dark squares"], ["rook-v-knight-hold", "Your knight stands on a1"]],
};

const out = [];
let bad = 0;
for (const [level, list] of Object.entries(LIST)) for (const [end, start] of list) {
  const test = JSON.parse(readFileSync(`${ROOT}courses/endtests/${end}.json`, "utf8")), found = test.pages.filter((p) => p.say.startsWith(start));
  if (found.length !== 1 || !(found[0].ask.pick || found[0].ask.tap) || found[0].moves) { bad += 1; console.log(`✗ ${end}: "${start}" (${found.length} pages, or no question to pick or tap)`); continue; }
  const { say, fen, me, draw, lane, ask } = found[0];
  new Chess(fen);
  out.push({ id: `${end}-${test.pages.indexOf(found[0])}`, level: Number(level), say, fen, me: me || test.me, draw, lane,
    ask: { pick: ask.pick, right: ask.right, tap: ask.tap, yes: ask.yes, no: typeof ask.no === "string" ? ask.no : ask.no["*"], draw: ask.draw, lane: ask.lane } });
}
if (bad) process.exit(1);
writeFileSync(`${ROOT}courses/quiz/endings.json`, `${JSON.stringify(out)}\n`);
console.log(`${out.length} endgame questions`);
