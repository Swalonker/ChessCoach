// Builds the tactics courses: tools/tactics/<theme>.mjs -> courses/tactics/<theme>.json,
// which tacticread.js shows page by page (Learn > Middlegame > a tactic).
//
//   node tools/build_tactics.mjs                      all of them, with every check but the engine
//   node tools/build_tactics.mjs fork --engine 16     one of them, and Stockfish looks at its moves
//
// How a course is written: tools/tactics/README.md. The fields of a page, and what is checked: tools/lessons.mjs.
import { buildAll } from "./lessons.mjs";

await buildAll({ from: "tools/tactics", to: "courses/tactics" });
