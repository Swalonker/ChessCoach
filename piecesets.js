// The other piece sets a player can choose (look.js), all drawn for this site. A set is
//   shapes: per piece (K = white king, k = black king) the parts it is made of: { part: path }
//   parts:  the parts from the bottom up, each with what it has of its own
//   paint:  what all of them share, on the <svg>
// Paths stand in a square of 45 by 45. Each begins with a point ("M22.5 9") and is relative from
// there, so that a small board can draw all its pieces part by part (stillBoard in pieces.js).
const EACH = [..."kqrbnp"];
/** One drawing for both sides: the white pieces get the part names w-…, the black ones b-…. */
const bothSides = (drawn) => Object.fromEntries(EACH.flatMap((p) => ["w", "b"].map((side) =>
  [side === "w" ? p.toUpperCase() : p, Object.fromEntries(Object.entries(drawn[p]).map(([part, d]) => [`${side}-${part}`, d]))])));
const ball = (x, y, r) => `M${x + r} ${y}a${r} ${r} 0 1 1 ${-2 * r} 0a${r} ${r} 0 1 1 ${2 * r} 0z`;
const LINE = 'stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd"';

// ------------------------------------------------- Bold: chunky blocks, nothing small
const FOOT = "M11.5 40a2 2 0 0 1-2-2c0-3 2-4.5 5-4.5h16c3 0 5 1.5 5 4.5a2 2 0 0 1-2 2z", BELT = "M13.5 30h18v3.5h-18z";
const BOLD = {
  p: { body: `${ball(22.5, 15.5, 5.5)}M18.7 21h7.6c.5 5 2 9 5 12.5h-17.6c3-3.5 4.5-7.5 5-12.5z${FOOT}` },
  r: { body: `M12 8.5h5v4h3.5v-4h4v4h3.5v-4h5v10h-21zM14.5 18.5h16l1.5 15h-19z${FOOT}` },
  b: { body: `${ball(22.5, 7.5, 2.5)}M22.5 10c6 4 8.5 8.5 8.5 12.5 0 3-1.5 5.5-3.5 7h-10c-2-1.5-3.5-4-3.5-7 0-4 2.5-8.5 8.5-12.5zM16 29.5h13l2 4h-17z${FOOT}`, line: "M23.5 22l4-5" },
  n: { body: `M19 7.5l2.5 4c9 .5 13 9 11 22h-19.5c0-5 3-8 6.5-11.5-3 .5-5 1.5-7 3.5l-4-1.5c-.5-4 3-8.5 5.5-11.5 1-2 2.5-3.5 5-5z${FOOT}`, dot: ball(18, 16, 1.3) },
  q: { body: `${ball(8.5, 11, 2.3)}${ball(16.5, 7, 2.3)}${ball(28.5, 7, 2.3)}${ball(36.5, 11, 2.3)}M9 13.3l6 6.2 1.5-10 6 9 6-9 1.5 10 6-6.2-4.5 16.7h-18z${BELT}${FOOT}` },
  k: { body: `M21 3.5h3v3h3v3h-3v3.7h-3v-3.7h-3v-3h3zM22.5 13.5c9-3 14.5 1.5 12.5 7.5-1 3-2.5 5.5-3.5 9h-18c-1-3.5-2.5-6-3.5-9-2-6 3.5-10.5 12.5-7.5z${BELT}${FOOT}`, line: "M22.5 17.5v9" },
};
const bold = (white, black) => ({
  shapes: bothSides(BOLD),
  parts: [["w-body", ""], ["w-line", 'fill="none"'], ["w-dot", `fill="${white.line}" stroke="none"`],
    ["b-body", `fill="${black.fill}" stroke="${black.line}"`], ["b-line", `fill="none" stroke="${black.mark}"`], ["b-dot", `fill="${black.mark}" stroke="none"`]],
  paint: `fill="${white.fill}" stroke="${white.line}" stroke-width="${white.wide}" ${LINE}`,
});

// ------------------------------------------------- Buddies: round little people with hats
// The same body and face for everybody; the hat says who it is. The knight is a horse.
const BLOB = "M9 40.5c-1.5-13 2-22 13.5-22s15 9 13.5 22z";
const face = (y, small = 1) => ({ eye: `${ball(17.5, y, 3.2 * small)}${ball(27.5, y, 3.2 * small)}`, pupil: `${ball(18.2, y + 0.4, 1.7 * small)}${ball(26.8, y + 0.4, 1.7 * small)}`, smile: `M19.5 ${y + 5.5}c1.5 2 4.5 2 6 0` });
const BUDDIES = {
  p: { body: "M11.5 40.5c-1.5-14 1.5-23.5 11-23.5s12.5 9.5 11 23.5z", ...face(27) },
  r: { body: BLOB, ...face(28), hat: "M11.5 7h5.5v4h3v-4h5v4h3v-4h5.5v13c-6 2.5-16 2.5-22 0z" },
  b: { body: BLOB, ...face(29), hat: "M22.5 3.5c6.5 5 9.5 11 9.5 17.5-5.5 2.5-13.5 2.5-19 0 0-6.5 3-12.5 9.5-17.5z", trim: "M22.5 9.5v8M19 13h7" },
  n: { body: "M14 7l5 4c12-1 18 9.5 16.5 29.5h-22c0-5 2-8 4.5-11-3 1.5-7 2-10 .5-3-1.5-3-5-1-8 1.5-2.5 4-5 6-7.5z", hat: "M20 10.5c12-1.5 19 7 18 23-2-1-3-2.5-3.5-4.5-1.5-1-2.5-2-3-4-1.5-.5-3-2-3.5-4-2-.5-4-2-4.5-4.5-1.5-1-3-3-3.5-6z", eye: ball(17, 19, 3.2), pupil: ball(16.4, 19.4, 1.7), smile: "M8.5 27c1.5 1 3 1 4.5.2" },
  q: { body: BLOB, ...face(29), hat: `M9.5 8.5l6 5 7-9 7 9 6-5-2.5 12.5c-6 2.5-15 2.5-21 0z`, trim: "M16.5 18.2c4 .8 8 .8 12 0" },
  k: { body: BLOB, ...face(29), hat: "M20.7 2.5h3.6v2.7h2.7v3.6h-2.7v2.7c5-1.5 9.5 0 9.5 4 0 2-.5 4-1.3 5.5-6 2.5-14 2.5-20 0-.8-1.5-1.3-3.5-1.3-5.5 0-4 4.5-5.5 9.5-4v-2.7h-2.7v-3.6h2.7z", trim: "M16 18.2c4 .8 9 .8 13 0" },
};

// ------------------------------------------------- Anime: sharp corners, flat, one stroke of colour
// ("a little bit anime inspired, but no shades").
const EDGE = "M9.5 40l3-6.5h20l3 6.5z";
const ANIME = {
  p: { body: `M22.5 8l6 7-6 6.5-6-6.5zM19 21.5h7l5 12h-17z${EDGE}`, mark: "M18.5 27h8" },
  r: { body: `M11 6l5.5 3.5v3h3v-5.5h6v5.5h3v-3l5.5-3.5-1.5 13h-20zM15 19h15l2 14.5h-19z${EDGE}`, mark: "M16.5 25.5h12" },
  b: { body: `M22.5 4l9 16-4.5 8h-9l-4.5-8zM16.5 28h12l3 5.5h-18z${EDGE}`, mark: "M26.5 14l-6 10" },
  n: { body: `M17 5l5.5 5.5 8 4.5 3.5 18.5h-20.5l6.5-11-7.5 3.5-5-3.5 5.5-9.5z${EDGE}`, mark: "M25.5 15.5l3.5 14", dot: "M14.5 15l5.5-.5-3 3z" },
  q: { body: `M5.5 9l9 9 2-12 6 10 6-10 2 12 9-9-6 21h-22zM12 30h21v3.5h-21z${EDGE}`, mark: "M22.5 20.5v5" },
  k: { body: `M21 1.5h3v2.5h2.5v3h-2.5v4.5h-3v-4.5h-2.5v-3h2.5zM9 12.5l8 4.5 5.5-5.5 5.5 5.5 8-4.5-4 17.5h-19zM12 30h21v3.5h-21z${EDGE}`, mark: "M17.5 24h10" },
};

// ------------------------------------------------- Pixel: 15 by 15 blocks of 3
// Everything that mirrors is written once, as its left half with the middle column.
const half = (rows) => rows.map((row) => row.padEnd(8, ".")).map((row) => row + [...row].reverse().slice(1).join(""));
const PIXEL = {
  n: ["....#.#", "....#####", "...#+oooo##", "..#+#oooooo#", ".#+ooooooooo#", ".#ooooooo#oo#", ".#o##ooo#ooo#", "..##.#oo#ooo#", "....#+oooooo#", "...#+oooooo#", "...#########", "..#+oooooooo#", "..#ooooooooo#", "..###########"],
  b: ["......###", "......#o#", ".....#####", "....#+oo#o#", "...#+oo#ooo#", "...#+o#oooo#", "...#ooooooo#", "....#ooooo#", ".....#####", "....#+oooo#", ".....#ooo#", "...#########", "..#+oooooooo#", "..###########"],
  p: half(["", "", "", "......##", ".....#+o", ".....#oo", ".....#oo", "......#o", "....####", "......#o", ".....#+o", "....#+oo", "...#+ooo", "...#####"]),
  r: half(["", "..###.##", "..#o#.#o", "..#o###o", "..#+oooo", "..######", "....#+oo", "....#+oo", "....#+oo", "....#+oo", "...#####", "..#+oooo", "..#ooooo", "..######"]),
  q: half(["..#....#", ".#o#..#o", "..#...#o", "..##.#oo", "..#o##oo", "..#oo#oo", "..#+oo#o", "...#+ooo", "...#+ooo", "....#+oo", "...#####", "..#+oooo", "..#ooooo", "..######"]),
  k: half([".......#", "......##", ".......#", "..###.#o", ".#ooo#oo", ".#+ooo#o", ".#+oooo#", ".#ooooo#", "..#oooo#", "...#+ooo", "...#####", "..#+oooo", "..#ooooo", "..######"]),
};
const blocks = (rows, sign) => rows.map((row, y) => [...row.matchAll(new RegExp(`\\${sign}+`, "g"))]
  .map((run) => `M${3 * run.index} ${3 * y + 1.5}h${3 * run[0].length}v3.05h${-3 * run[0].length}z`).join("")).join("");
const pixel = Object.fromEntries(EACH.map((p) => [p, { line: blocks(PIXEL[p], "#"), fill: blocks(PIXEL[p], "o"), shine: blocks(PIXEL[p], "+") }]));

export const SETS = {
  anime: {
    shapes: bothSides(ANIME),
    parts: [["w-body", ""], ["w-mark", 'fill="none" stroke="#e0402f" stroke-width="2.6"'], ["w-dot", 'fill="#25222b" stroke="none"'],
      ["b-body", 'fill="#25222b" stroke="#f1ecf7"'], ["b-mark", 'fill="none" stroke="#39c6ee" stroke-width="2.6"'], ["b-dot", 'fill="#f1ecf7" stroke="none"']],
    paint: `fill="#fdfaf3" stroke="#25222b" stroke-width="1.5" ${LINE.replace("linejoin=\"round", "linejoin=\"miter")}`,
  },
  bold: bold({ fill: "#fbf7ee", line: "#26221e", wide: 1.7 }, { fill: "#33302e", line: "#0d0b0a", mark: "#f1ebdf" }),
  neon: bold({ fill: "#effdff", line: "#0aa5c9", wide: 1.9 }, { fill: "#1d0f33", line: "#ff2f9c", mark: "#ff7cc2" }),
  buddies: {
    shapes: bothSides(BUDDIES),
    parts: [["w-body", ""], ["w-hat", 'fill="#f4a83a"'], ["w-trim", 'fill="none" stroke="#fff"'], ["w-eye", 'fill="#fff" stroke-width="1"'], ["w-pupil", 'fill="#2b2118" stroke="none"'], ["w-smile", 'fill="none"'],
      ["b-body", 'fill="#54407f" stroke="#1c1330"'], ["b-hat", 'fill="#2fb7a6" stroke="#1c1330"'], ["b-trim", 'fill="none" stroke="#e6fffb"'], ["b-eye", 'fill="#fff" stroke="#1c1330" stroke-width="1"'], ["b-pupil", 'fill="#1c1330" stroke="none"'], ["b-smile", 'fill="none" stroke="#f0e8ff"']],
    paint: `fill="#fff3d6" stroke="#4a3018" stroke-width="1.5" ${LINE}`,
  },
  pixel: {
    shapes: bothSides(pixel),
    parts: [["w-fill", ""], ["w-shine", 'fill="#fff"'], ["w-line", 'fill="#2a2320"'], ["b-fill", 'fill="#4a4a5e"'], ["b-shine", 'fill="#8d8fb0"'], ["b-line", 'fill="#0e0d14"']],
    paint: 'fill="#f0e2c4" stroke="none" shape-rendering="crispEdges"',
  },
};
