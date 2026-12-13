// Builds champions/<slug>.json, the champion bosses of Quest, from the games
// in tools/champions/games/<slug>.pgn.zst (see fetch_games.py).
//
// Each file is a bot as bots.js buildBot makes it (opening book from the
// champion's own games, style numbers), trimmed to stay small: the book keeps
// the first BOOK_MOVES moves, and positions deeper than SURE_PLIES only when the
// champion reached them at least twice.
//
//   node tools/champions/build_champions.mjs [--only=slug,slug]
//
// The site's modules are ES modules with ?v= imports; this script copies them
// to a temporary folder as .mjs so Node can load them.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const GAMES = join(ROOT, "tools", "champions", "games");
const OUT = join(ROOT, "champions");
const BOOK_PLIES = 20;          // the book covers the first 10 moves
const SURE_PLIES = 8;           // beyond this, a position needs more than one visit

// Must match fetch_games.py.
const NAMES = {
  "wilhelm-steinitz": /^Steinitz\b/i,
  "emanuel-lasker": /^Lasker,\s*(Emanuel|Em\.?|E\.?)\s*$|^Lasker\s*$/i,
  "jose-capablanca": /^Capablanca\b/i,
  "alexander-alekhine": /^(Alekhine|Aljechin|Alechin)\b/i,
  "max-euwe": /^Euwe\b/i,
  "mikhail-botvinnik": /^Botvinnik\b/i,
  "vasily-smyslov": /^Smyslov\b/i,
  "mikhail-tal": /^Tal,\s*(Mikhail|Mihail|M\.?)(\s*N\.?)?\s*$|^Tal\s*$/i,
  "tigran-petrosian": /^Petrosian,\s*(Tigran|T\.?)(\s*V\.?|\s*Vartanovich)?\s*$|^Petrosian\s*$/i,
  "boris-spassky": /^Spassky\b/i,
  "bobby-fischer": /^Fischer,\s*(Robert|R\.?|Bobby)/i,
  "anatoly-karpov": /^Karpov,\s*(Anatoly|An\.?|A\.?)(\s*E\.?)?\s*$|^Karpov\s*$/i,
  "garry-kasparov": /^Kasparov,\s*(Garry|Gary|G\.?)\s*$|^Kasparov\s*$/i,
  "vladimir-kramnik": /^Kramnik\b/i,
  "viswanathan-anand": /^Anand,?\s*(Viswanathan|V\.?)?\s*$/i,
  "magnus-carlsen": /^Carlsen,?\s*(Magnus|M\.?)?\s*$/i,
  "ding-liren": /^Ding,?\s*Liren\s*$/i,
  "gukesh-dommaraju": /^Gukesh\b|^(Dommaraju|D\.?),?\s*Gukesh/i,
  "javokhir-sindarov": /^Sindarov\b/i,
};

// Load the site's modules.
const tmp = mkdtempSync(join(tmpdir(), "champ-"));
for (const f of readdirSync(ROOT).filter((f) => f.endsWith(".js"))) {
  const src = readFileSync(join(ROOT, f), "utf8").replace(/\.\/([a-z]+)\.js\?v=[0-9a-z]+/g, "./$1.mjs");
  writeFileSync(join(tmp, f.replace(/\.js$/, ".mjs")), src);
}
const core = await import(pathToFileURL(join(tmp, "core.mjs")));
const bots = await import(pathToFileURL(join(tmp, "bots.mjs")));

const only = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
if (!existsSync(OUT)) mkdirSync(OUT);
const summary = {};
for (const slug of Object.keys(NAMES)) {
  if (only.length && !only.includes(slug)) continue;
  const file = join(GAMES, `${slug}.pgn.zst`);
  if (!existsSync(file)) { console.log(`${slug}: no games file`); continue; }
  const text = execFileSync("zstd", ["-dc", file], { maxBuffer: 1 << 30 }).toString("utf8");
  const me = "champion";
  // One name for the champion, whatever the source wrote.
  // The same game can come from two sources with names written differently.
  const seen = new Set();
  const games = core.readGames(text).filter((g) => {
    const key = (g.headers.Date || "").slice(0, 4) + g.moves.map((m) => m.uci).join("");
    if (seen.has(key)) return false;
    seen.add(key);
    const w = NAMES[slug].test(g.headers.White || ""), b = NAMES[slug].test(g.headers.Black || "");
    if (w === b) return false;
    if (w) g.headers.White = me; else g.headers.Black = me;
    g.headers.TimeControl = g.headers.TimeControl || "-";
    return true;
  });
  const bot = bots.buildBot(games, me, "champion");
  if (!bot) { console.log(`${slug}: no games read`); continue; }
  const depth = {};
  for (const g of games) {
    g.moves.forEach((m, i) => {
      const k = m.before.split(" ").slice(0, 4).join(" ");
      depth[k] = Math.min(depth[k] ?? i, i);
    });
  }
  const book = {}, need = Math.max(2, Math.round(games.length / 1500));
  for (const [k, entry] of Object.entries(bot.book)) {
    const total = Object.values(entry).reduce((a, b) => a + b, 0);
    if ((depth[k] ?? 99) >= BOOK_PLIES) continue;
    if (total < need && (depth[k] ?? 99) >= SURE_PLIES) continue;
    book[k] = entry;
  }
  const out = { slug, games: bot.games, record: bot.record, openings: bot.openings, firstMoves: bot.firstMoves, style: bot.style, book };
  const json = JSON.stringify(out);
  writeFileSync(join(OUT, `${slug}.json`), json);
  summary[slug] = { games: bot.games, positions: Object.keys(book).length, kb: Math.round(json.length / 1024) };
  console.log(slug, JSON.stringify(summary[slug]), JSON.stringify(bot.style));
}
