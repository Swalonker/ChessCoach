// The chapters of the books on the Road to 2000 (roaddata.js), and a check of every name the road uses.
//
//   node tools/build_road.mjs            writes courses/road.json (tools/build_courses.mjs does this too)
//   node tools/build_road.mjs check      says what is wrong, writes nothing
//
// A book is a list of sections; a section that begins a chapter says so (`part`). The road
// puts a book on its way chapter by chapter, and a chapter is done when its lines are learnt.
// To know which lines belong to a chapter without loading a whole book, the page reads
// courses/road.json: per book its chapters, each with the section it opens at (`at`) and the one after its
// last (`to`), how many lines it has (`n`, in the order of courses/index.json) and a picture (a diagram of
// its first line). A chapter is also done when its sections were read to their end.
//
// It runs with every build of the courses. When courses/road.json does not fit a book any more, the
// page shows that book as one stop; a chapter that roaddata.js does not name follows the book's last stop.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Position } from "../position.js";
import { STAGES, PUZZLE_PICS } from "../roaddata.js";
import { OPENINGS } from "../openingsdata.js";
import { THEMES } from "../tacticsdata.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (file) => JSON.parse(readFileSync(root + file, "utf8"));
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const stops = STAGES.flatMap((stage) => stage.stops);

// A chapter's picture: a diagram of the book (a position it sets up, or one it marks in a game) from
// the chapter's first lines; else its first game, two thirds of the way in.
function at(course, line, plies) {
  const board = new Position(line.fen || START);
  let last = "";
  for (const m of line.moves.slice(0, plies)) {
    board.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] });
    last = m.uci.slice(0, 4);
  }
  return { fen: board.fen(), side: line.as || course.side || "w", ...(last ? { last } : {}) };
}
function picture(course, lines) {
  for (const line of lines.slice(0, 8)) {
    const setUp = Boolean(line.fen) && line.fen !== START, marked = (line.dia || []).find(([, ply]) => ply > 0 || setUp);
    if (marked) return at(course, line, marked[1]);
    if (setUp) return at(course, line, 0);
  }
  return lines.length ? at(course, lines[0], Math.round((lines[0].moves.length * 2) / 3)) : {};
}

/** The chapters of one book: [{ title, of, no, at, to, n, fen, side, last }]. */
export function chaptersOf(id) {
  const course = read(`courses/${id}.json`), out = [];
  course.chapters.forEach((section, at) => {
    if (section.part || !out.length) out.push({ title: (section.part && section.part.title) || section.title, of: (section.part && section.part.of) || "", no: (section.part && section.part.no) || "", at, lines: [] });
    out[out.length - 1].lines.push(...section.lines);
  });
  return out.map(({ lines, ...chapter }, i) => ({ ...chapter, to: out[i + 1] ? out[i + 1].at : course.chapters.length, n: lines.length, ...picture(course, lines) }));
}

/** courses/road.json as it should be now. */
export function made() {
  const books = [...new Set(stops.filter((s) => s.kind === "book").map((s) => s.book))];
  return `{\n${books.map((id) => `${JSON.stringify(id)}: [\n${chaptersOf(id).map((c) => `  ${JSON.stringify(c)}`).join(",\n")}\n]`).join(",\n")}\n}\n`;
}

/** What is wrong with the road: a list of sentences, empty when all is well. */
export async function problems() {
  const out = [], index = read("courses/index.json"), themes = read("puzzles/themes.json").flatMap((g) => g.tiles.map((t) => t.key));
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const { SCENARIOS } = await import("../endgames.js");
  const has = (list, id) => list.some((x) => x.id === id);
  const seen = new Map();
  const once = (what, id) => { if (seen.has(`${what} ${id}`)) out.push(`roaddata.js names the ${what} "${id}" twice.`); seen.set(`${what} ${id}`, true); };
  for (const s of stops) {
    if (s.kind === "tactic") { once("tactic", s.id); if (!has(THEMES, s.id)) out.push(`roaddata.js names a tactic that tacticsdata.js does not have: "${s.id}".`); }
    if (s.kind === "endings") for (const id of s.ids) { once("ending", id); if (!has(SCENARIOS, id)) out.push(`roaddata.js names an ending that endgames.js does not have: "${id}".`); }
    if (s.kind === "openings" || s.kind === "lines") for (const id of s.ids) {
      once(`opening of ${s.kind === "lines" ? "an every-line fork" : "a fork"}`, id);
      const o = OPENINGS.find((x) => x.id === id);
      if (!o) out.push(`roaddata.js names an opening that openingsdata.js does not have: "${id}".`);
      else if (s.kind === "lines" && !has(index, o.course)) out.push(`The opening "${id}" has no course in courses/index.json.`);
    }
    if (s.kind === "puzzles") {
      once("puzzle theme", s.id);
      if (!themes.includes(s.id)) out.push(`roaddata.js names a puzzle theme that puzzles/themes.json does not have: "${s.id}".`);
      if (!PUZZLE_PICS[s.id]) out.push(`The puzzle theme "${s.id}" has no picture in PUZZLE_PICS (roaddata.js).`);
    }
    if (s.kind === "plan") { once("pawn structure", s.id); if (!has(read("courses/plans/index.json").list, s.id)) out.push(`roaddata.js names a pawn structure that courses/plans/index.json does not have: "${s.id}".`); }
    if (s.kind === "course") { once("course", s.id); if (!has(index, s.id)) out.push(`roaddata.js names a course that courses/index.json does not have: "${s.id}".`); }
    if (s.kind === "book") {
      if (!has(index, s.book)) { out.push(`roaddata.js names a book that courses/index.json does not have: "${s.book}".`); continue; }
      const titles = chaptersOf(s.book).map((c) => c.title);
      for (const part of s.parts) { once(`chapter of ${s.book}`, part); if (!titles.includes(part)) out.push(`roaddata.js names a chapter that ${s.book} does not have: "${part}".`); }
    }
  }
  let now = "";
  try { now = readFileSync(`${root}courses/road.json`, "utf8"); } catch (err) { now = ""; }
  if (now !== made()) out.push("courses/road.json no longer fits the books. Run: node tools/build_road.mjs  (and commit courses/road.json).");
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === "check") {
    const wrong = await problems();
    for (const line of wrong) console.error(line);
    console.log(wrong.length ? `The road: ${wrong.length} thing${wrong.length === 1 ? "" : "s"} to fix.` : "The road is in order.");
    process.exit(wrong.length ? 1 : 0);
  }
  writeFileSync(`${root}courses/road.json`, made());
  const wrong = (await problems()).filter((line) => !line.startsWith("courses/road.json"));
  for (const line of wrong) console.error(line);
  console.log(`courses/road.json: ${made().split("\n").length - 2 - 2 * (made().match(/^"/gm) || []).length} chapters.`);
  process.exit(wrong.length ? 1 : 0);
}
