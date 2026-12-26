// How often the card "When you play your best" (besttime.js) is wrong, on made-up players:
//   node tools/check_besttime.mjs [players]
// Without an effect of the clock it should name a time in about 1 of 15 pictures; with one it should find the right one.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// compare() alone, without the browser modules it stands between.
const root = new URL("..", import.meta.url), dir = mkdtempSync(join(tmpdir(), "besttime-"));
writeFileSync(join(dir, "m.mjs"), readFileSync(new URL("besttime.js", root), "utf8").replace(/^import .*$/gm, ""));
const { bestTimes } = await import(pathToFileURL(join(dir, "m.mjs")).href);
rmSync(dir, { recursive: true });

const players = Number(process.argv[2]) || 1500;
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
// Two ratings that predict this score, as Lichess writes them (rowOf).
const pair = (expected) => [1500, 1500 + 400 * Math.log10(1 / expected - 1), "lichess blitz", null, 0];
const START = new Date(2026, 0, 1).getTime() / 1000;

/** `lift`: what a morning adds to the score; `mood`: how much one day's games hang together. */
function player(count, lift, mood) {
  const rows = [], shape = [0.15, 0.3, 0.45, 0.1];
  while (rows.length < count) {
    const date = Math.floor(rnd() * 360), form = (rnd() - 0.5) * 2 * mood;
    let pick = rnd(), part = 0;
    while (part < 3 && (pick -= shape[part]) > 0) part++;
    const hour = [6, 12, 18, 0][part] + rnd() * 4;
    for (let k = 1 + Math.floor(rnd() * 6); k > 0 && rows.length < count; k--) {
      const expected = 0.35 + rnd() * 0.3, win = expected - 0.04 + form + (part === 0 ? lift : 0), r = rnd();
      rows.push([START + date * 86400 + Math.round(hour * 3600) + k * 600 + Math.floor(rnd() * 60), r < win ? 1 : r < win + 0.08 ? 0.5 : 0, ...pair(expected)]);
    }
  }
  return rows;
}
// Opponents 100 below you, against whom you score `lift` more or less than the ratings say; the rest is as it should be.
for (const lift of [0, -0.1, 0.1]) for (const count of [300, 1000]) {
  let advice = 0, right = 0;
  for (let i = 0; i < players; i++) {
    const rows = [];
    for (let k = 0; k < count; k++) {
      const gap = [-200, -100, 0, 100, 200][Math.floor(rnd() * 5)], expected = 1 / (1 + 10 ** (gap / 400)), win = expected + (gap === -100 ? lift : 0), score = rnd() < win ? 1 : 0;
      rows.push([START + Math.floor(rnd() * 360 * 86400), score, 1500, 1500 + gap, "lichess rapid", Math.round(16 * (score - expected)), 0]);
    }
    const groups = bestTimes(rows).strength[0].groups;
    if (groups.some((g) => g.verdict)) advice++;
    if (lift && groups[3].verdict === Math.sign(lift)) right++;
  }
  console.log(`100 below you ${lift * 100}, ${count} games | some advice ${((100 * advice) / players).toFixed(1)}% right about them ${((100 * right) / players).toFixed(1)}%`);
}
const named = (r) => r.best || r.hardest, sure = (r) => (r.best && r.best.sure) || (r.hardest && r.hardest.sure);
const share = (list, test) => `${((100 * list.filter(test).length) / list.length).toFixed(1)}%`.padStart(6);
let bad = 0;
// The other two pictures: a loss that costs `tilt` in the next game, and `tired` from the fourth game in a row on.
function sessions(count, tilt, tired) {
  const rows = [];
  while (rows.length < count) {
    const date = Math.floor(rnd() * 360);
    for (let k = 0, lost = false, n = 1 + Math.floor(rnd() * 7); k < n && rows.length < count; k++) {
      const expected = 0.35 + rnd() * 0.3, win = expected - 0.04 - (lost ? tilt : 0) - (k > 2 ? tired : 0), r = rnd(), score = r < win ? 1 : r < win + 0.08 ? 0.5 : 0;
      rows.push([START + date * 86400 + 64800 + k * 900 + Math.floor(rnd() * 60), score, ...pair(expected)]);
      lost = score === 0;
    }
  }
  return rows;
}
for (const [tilt, tired] of [[0, 0], [0.12, 0], [0, 0.15]]) for (const count of [300, 1000]) {
  const all = Array.from({ length: players }, () => bestTimes(sessions(count, tilt, tired)));
  const after = all.filter((f) => named(f.after)).length / all.length, cut = all.filter((f) => f.row.cut).length / all.length;
  if (!tilt && !tired && Math.max(after, cut) > 0.14) bad++;
  console.log(`after a loss -${tilt * 100}, from the 4th game -${tired * 100}, ${String(count).padStart(4)} games | after named ${share(all, (f) => named(f.after))} worst after a loss ${share(all, (f) => f.after.hardest && f.after.hardest.at === 2)}`
    + ` | worse in a row ${share(all, (f) => f.row.cut && f.row.cut.worse)} better ${share(all, (f) => f.row.cut && !f.row.cut.worse)} steady ${share(all, (f) => f.row.steady)}`);
}
for (const [lift, mood] of [[0, 0], [0, 0.15], [0.08, 0.1], [0.15, 0.1]]) for (const count of [100, 300, 1000]) {
  const all = Array.from({ length: players }, () => bestTimes(player(count, lift, mood)));
  const wrong = all.filter((f) => named(f.parts)).length / all.length, wrongDay = all.filter((f) => named(f.days)).length / all.length;
  if ((!lift && wrong > 0.14) || wrongDay > 0.14) bad++;
  console.log(`morning +${lift * 100} mood ${mood} ${String(count).padStart(4)} games | time named ${share(all, (f) => named(f.parts))} sure ${share(all, (f) => sure(f.parts))}`
    + ` morning best ${share(all, (f) => f.parts.best && f.parts.best.at === 0)} even ${share(all, (f) => f.parts.even)} | day named ${share(all, (f) => named(f.days))} sure ${share(all, (f) => sure(f.days))}`);
}
process.exit(bad ? 1 : 0);
