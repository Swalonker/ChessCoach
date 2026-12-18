// Checks of the book principles (principles.js): node tools/test_principles.mjs
import assert from "node:assert/strict";
import { pick, broken, fits, situation, PRINCIPLES } from "../principles.js";

const ids = (fen, me, lines) => pick(fen, me, { lines, max: 10 }).map((p) => p.id);
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const OPEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
const FRENCH = "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3";

// Every principle has a source and tags, and ids are unique.
assert.equal(new Set(PRINCIPLES.map((p) => p.id)).size, PRINCIPLES.length);
for (const p of PRINCIPLES) assert.ok(p.at && p.text && p.when.length, p.id);

// The opening: a knight move backs "knights first".
const first = pick(START, "w", { lines: [{ cp: 30, pv: ["g1f3"] }, { cp: 25, pv: ["e2e4"] }] });
assert.equal(first[0].id, "cap-knights-first");
assert.equal(first[0].backed, "g1f3");
assert.equal(first[0].best, true);

// The engine overrules the book: when its best move is a rook-pawn move, that principle is left out.
assert.ok(ids(OPEN, "w", [{ cp: 20, pv: ["f1b5"] }]).includes("cap-pieces-not-pawns"));
assert.ok(!ids(OPEN, "w", [{ cp: 20, pv: ["a2a3"] }]).includes("cap-pieces-not-pawns"));
// ... but not when a move just as good follows it.
assert.ok(ids(OPEN, "w", [{ cp: 20, pv: ["a2a3"] }, { cp: 15, pv: ["f1b5"] }]).includes("cap-pieces-not-pawns"));
// A far worse move does not count as backing.
assert.equal(pick(OPEN, "w", { lines: [{ cp: 20, pv: ["d2d4"] }, { cp: -200, pv: ["f1b5"] }], max: 10 }).find((p) => p.id === "cap-develop").backed, "");

// A slip against a principle.
assert.deepEqual(broken(OPEN, "w", "h2h3", "f1b5").map((p) => p.id), ["cap-pieces-not-pawns"]);
assert.deepEqual(broken(OPEN, "w", "h2h3", "a2a3"), []);

// Structures and endings.
assert.equal(pick(FRENCH, "b", { lines: [{ cp: -10, pv: ["c7c5"] }] })[0].id, "cap-chain-defend");
assert.equal(ids("8/8/8/4k3/8/4K3/4P3/8 w - - 0 1", "w")[0], "cap-king-before-pawn");
assert.equal(ids("8/8/8/4k3/8/4K3/4P3/8 b - - 0 1", "b")[0], "cap-block-pawn");
assert.equal(ids("7k/8/8/8/8/8/P7/K1B5 w - - 0 1", "w")[0], "cap-wrong-bishop");
assert.ok(!ids("7k/8/8/8/8/8/P7/KB6 w - - 0 1", "w").includes("cap-wrong-bishop"));
assert.equal(ids("8/8/8/4k3/8/8/8/KQ6 w - - 0 1", "w")[0], "cap-basic-mate");
assert.equal(ids("8/8/8/4k3/8/8/8/KBN5 w - - 0 1", "w")[0], "cap-bishop-knight-mate");
assert.equal(ids("8/8/8/4k3/8/8/8/KNN5 w - - 0 1", "w")[0], "cap-two-knights");
assert.equal(ids("8/8/4r3/4k3/8/8/8/KQ6 w - - 0 1", "w")[0], "cap-queen-vs-rook");
assert.equal(ids("8/5pk1/6p1/8/R7/6P1/r4PK1/8 w - - 0 40", "w")[0], "cap-rook-free");
assert.equal(ids("8/5pk1/6p1/8/R7/8/r4PK1/8 w - - 0 40", "w")[0], "cap-rook-counter");
assert.equal(ids("8/pp3kpp/8/3n4/8/1B6/PP3PPP/6K1 w - - 0 30", "w")[0], "cap-bishop-beats-knight");
assert.equal(ids("8/pp3kpp/8/3n4/8/1B6/PP3PPP/6K1 b - - 0 30", "b")[0], "cap-knight-needs-block");
assert.equal(pick("8/pp3kpp/8/8/8/8/PPP2KPP/8 w - - 0 30", "w", { lines: [{ cp: 200, pv: ["c2c4"] }] })[0].id, "cap-free-pawn");
assert.equal(fits("cap-opposition", "8/8/4k3/8/8/4K3/4P3/8 w - - 0 1", "e3e4", "w"), true);
// A hole on e5 for a knight: no black d- or f-pawn can ever attack it.
const hole = situation("r4rk1/pp5p/2p1p1p1/3p1p2/3P1P2/2N5/PPP3PP/R4RK1 w - - 0 20", "w");
assert.ok(hole.tags.has("outpost") && hole.info.holes.includes("e5"));

console.log(`principles: all checks passed (${PRINCIPLES.length} principles).`);
