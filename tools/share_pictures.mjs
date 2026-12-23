// Draws the pictures that go with a shared link: share/<name>.jpg, 1200 x 630.
//
//   node tools/share_pictures.mjs              the ones that are missing or show something old
//   node tools/share_pictures.mjs rep-london   these again
//   node tools/share_pictures.mjs --all        every one again
//
// What is on them comes from tools/pages.mjs. Needs Playwright with Chromium.
// Run tools/build_pages.mjs afterwards: it puts the pictures into the pages.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { drawing, pages } from "./pages.mjs";
import { PIECES } from "../pieces.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const url = (file, type) => `data:${type};base64,${readFileSync(root + file).toString("base64")}`;
const art = (file) => url(file, "image/webp");
const safe = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "’");
const MINE = "#4f8fdb", THEIRS = "#e8913a";

function board({ fen, side, last = [], arrows = [], theirs = [] }) {
  const rows = fen.split(" ")[0].split("/").map((row) => row.replace(/\d/g, (n) => ".".repeat(Number(n))));
  const black = side === "b", files = "abcdefgh";
  let html = "";
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const r = black ? 7 - row : row, f = black ? 7 - col : col, piece = rows[r][f];
    html += `<i class="${(row + col) % 2 ? "dark" : "light"}${last.includes(files[f] + (8 - r)) ? " last" : ""}">${piece === "." ? "" : PIECES[piece]}</i>`;
  }
  const at = (sq) => { const x = files.indexOf(sq[0]) + 0.5, y = 8.5 - Number(sq[1]); return black ? [8 - x, 8 - y] : [x, y]; };
  const arrow = (colour) => (move) => {
    const [x1, y1] = at(move), [x2, y2] = at(move.slice(2)), far = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / far, uy = (y2 - y1) / far;
    const bx = x2 - ux * 0.42, by = y2 - uy * 0.42;
    return `<path d="M${x1 + ux * 0.3} ${y1 + uy * 0.3}L${bx} ${by}" stroke="${colour}" stroke-width="0.17"/>`
      + `<path d="M${x2} ${y2}L${bx - uy * 0.27} ${by + ux * 0.27}L${bx + uy * 0.27} ${by - ux * 0.27}Z" fill="${colour}"/>`;
  };
  return `<div class="board">${html}<svg viewBox="0 0 8 8" opacity="0.92">${arrows.map(arrow(MINE)).join("")}${theirs.map(arrow(THEIRS)).join("")}</svg></div>`;
}

// The site's mark: 1.e4 c5 on the middle of a board.
const logo = `<span class="logo">${Array.from({ length: 16 }, (_, i) => `<i class="${(i + (i >> 2)) % 2 ? "dark" : "light"}">${i === 4 ? PIECES.p : i === 10 ? PIECES.P : ""}</i>`).join("")}</span>`;

const picture = (page) => `
  ${page.art ? `<img class="art" src="${art(page.art)}">` : board(page.board)}
  <div class="text">
    ${page.face ? `<img class="face" src="${art(page.face)}">` : ""}
    <p class="kicker">${safe(page.kicker)}</p>
    <h1>${safe(page.name).replace(/\S+-\S+/g, "<span>$&</span>")}</h1>
    <p class="facts">${safe(page.facts)}</p>
    ${page.faces ? `<div class="faces">${page.faces.map((file) => `<img src="${art(file)}">`).join("")}</div>` : ""}
  </div>
  <div class="site">${logo}<b>e4c5.org</b></div>`;

const style = `
  @font-face { font-family: Caslon; font-weight: 700; src: url(${url("fonts/caslon-2.woff2", "font/woff2")}); }
  @font-face { font-family: Karla; font-weight: 400 700; src: url(${url("fonts/karla-0.woff2", "font/woff2")}); }
  * { box-sizing: border-box; margin: 0; }
  body { position: relative; width: 1200px; height: 630px; background: #17130f; color: #efe6d5; font-family: Karla; overflow: hidden; }
  .board, .art { position: absolute; left: 48px; top: 48px; width: 534px; height: 534px; border: 3px solid #4a3524; outline: 2px solid #cfa85a; border-radius: 2px; }
  .art { object-fit: cover; }
  .board { display: grid; grid-template-columns: repeat(8, 66px); grid-template-rows: repeat(8, 66px); }
  .board > svg { position: absolute; inset: 0; }
  i { display: block; } i svg { display: block; width: 100%; height: 100%; }
  .light { background: #ead7b2; } .dark { background: #a97a52; }
  .light.last { background: #e2c66b; } .dark.last { background: #c39a3b; }
  .text { position: absolute; left: 634px; top: 48px; width: 518px; height: 430px; display: flex; flex-direction: column; align-items: flex-start; }
  .kicker { color: #cfa85a; font-weight: 700; font-size: 36px; line-height: 1.2; }
  h1 { font-family: Caslon; font-weight: 700; line-height: 1.12; margin: 12px 0 18px; text-wrap: balance; }
  h1 span { white-space: nowrap; }
  .facts { color: #c9bba6; font-size: 38px; line-height: 1.25; text-wrap: balance; }
  .face { width: 128px; height: 128px; border-radius: 50%; object-fit: cover; object-position: 50% 12%; border: 3px solid #cfa85a; margin-bottom: 18px; }
  .faces { display: flex; margin-top: 30px; }
  .faces img { width: 92px; height: 92px; border-radius: 50%; object-fit: cover; object-position: 50% 12%; border: 3px solid #cfa85a; margin-right: -8px; }
  .site { position: absolute; left: 634px; bottom: 48px; display: flex; align-items: center; gap: 18px; font-size: 38px; }
  .logo { display: grid; grid-template-columns: repeat(4, 20px); grid-template-rows: repeat(4, 20px); border: 2px solid #4a3524; outline: 2px solid #cfa85a; border-radius: 3px; }`;

const wanted = process.argv.slice(2), every = pages();
const list = new Map([every.about, ...every].reverse().filter((p) => p.picture).map((p) => [p.picture, p]));   // two pages may share one: the first counts
const known = `${root}share/drawn.json`, drawn = existsSync(known) ? JSON.parse(readFileSync(known, "utf8")) : {};
const old = (p) => !existsSync(`${root}share/${p.picture}.jpg`) || drawn[p.picture] !== drawing(p);
const todo = [...list.values()].reverse().filter((p) => (wanted.includes("--all") ? true : wanted.length ? wanted.includes(p.picture) : old(p)));
if (!todo.length) console.log("Every page has its picture.");
else {
  const { chromium } = createRequire(import.meta.url)("playwright");
  mkdirSync(root + "share", { recursive: true });
  const browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await tab.setContent(`<!DOCTYPE html><meta charset="utf-8"><style>${style}</style><body></body>`);
  for (const page of todo) {
    const size = await tab.evaluate(async (html) => {
      document.body.innerHTML = html;
      await Promise.all(Array.from(document.images, (img) => img.decode()));
      await document.fonts.ready;
      const box = document.querySelector(".text"), name = document.querySelector("h1");
      const fits = () => box.scrollHeight <= box.clientHeight && name.scrollWidth <= box.clientWidth;
      let px = 96;
      do name.style.fontSize = `${px}px`; while (!fits() && (px -= 2) > 40);
      return px;
    }, picture(page));
    await tab.screenshot({ path: `${root}share/${page.picture}.jpg`, type: "jpeg", quality: 84 });
    drawn[page.picture] = drawing(page);
    console.log(page.picture, size);
  }
  await browser.close();
  const kept = Object.keys(drawn).filter((name) => list.has(name)).sort();
  writeFileSync(known, JSON.stringify(Object.fromEntries(kept.map((name) => [name, drawn[name]])), null, 1) + "\n");
}
