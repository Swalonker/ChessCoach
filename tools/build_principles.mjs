// Copies the book principles of principles.js into the coach function, which
// is one file pasted into Supabase and cannot import from the site.
//   node tools/build_principles.mjs          write
//   node tools/build_principles.mjs --check  fail when the function is out of date
import { readFileSync, writeFileSync } from "node:fs";
import { PRINCIPLES } from "../principles.js";
import { BOOKS } from "../authors.js";

const file = new URL("../supabase/functions/coach/index.ts", import.meta.url);
const ids = new Set();
for (const p of PRINCIPLES) {
  if (!/^[a-z0-9-]{3,40}$/.test(p.id) || ids.has(p.id)) throw new Error(`bad or repeated id: ${p.id}`);
  if (!BOOKS[p.book]) throw new Error(`${p.id}: unknown book ${p.book}`);
  if (!p.at || !p.text || p.text.length > 260 || /[<>{}`]/.test(p.text)) throw new Error(`${p.id}: text or source missing, too long or with odd characters`);
  if (!Array.isArray(p.when) || !p.when.length) throw new Error(`${p.id}: no situation tags`);
  ids.add(p.id);
}
const rows = PRINCIPLES.map((p) => `  ${JSON.stringify(p.id)}: [${JSON.stringify(`${BOOKS[p.book].author}, ${BOOKS[p.book].title}`)}, ${JSON.stringify(p.text)}],`);
const block = `// BOOK:START (written by tools/build_principles.mjs from principles.js; do not edit by hand)\nconst BOOK: Record<string, [string, string]> = {\n${rows.join("\n")}\n};\n// BOOK:END`;
const old = readFileSync(file, "utf8");
const at = old.indexOf("// BOOK:START"), end = old.indexOf("// BOOK:END");
if (at < 0 || end < at) throw new Error("BOOK markers not found in the coach function");
const next = old.slice(0, at) + block + old.slice(end + "// BOOK:END".length);
if (process.argv.includes("--check")) {
  if (next !== old) { console.error("The coach function's BOOK table is out of date: run node tools/build_principles.mjs"); process.exit(1); }
  console.log(`BOOK table up to date (${PRINCIPLES.length} principles).`);
} else {
  writeFileSync(file, next);
  console.log(`Wrote ${PRINCIPLES.length} principles into the coach function.`);
}
