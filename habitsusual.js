// What players of a rating do, for the bars beside your own habits (habits.js). Made from Lichess's open database
// (CC0, the games of June 2017).
// `rates`: mistakes per 100 moves of a player by habit, from 5760 games of a player that Stockfish looked at as
// the site does with yours (both sides of 180 games per speed and 200 points of rating; each row is counted with
// its two neighbours). `short`: of 100 moves so many are played short of time. `out`: of 100 games so many are
// lost by running out of time. `left`: the share of the clock that is left after move 10, 20, 30 and 40.
// `games`: how much lower the score is right after a loss in the same sitting, from all 11.5 million games of
// the month.
// A rating is Lichess's; "blitz.12" = 1200 to 1399.

export const USUAL = {
  rates: {
    "blitz.8": { n: 689, threat: 2.4, own: 2.6, chance: 2.8, ahead: 3.4, again: 6.3, rush: 1.2, clock: 0.8, mistakes: 14.2, short: 8.9, out: 14.1, left: [0.81, 0.52, 0.33, 0.26] },
    "blitz.10": { n: 1051, threat: 2.1, own: 2.2, chance: 2.4, ahead: 3, again: 5.2, rush: 1.2, clock: 0.7, mistakes: 12.9, short: 8.2, out: 11.2, left: [0.83, 0.55, 0.36, 0.28] },
    "blitz.12": { n: 1115, threat: 1.7, own: 1.7, chance: 1.9, ahead: 2.4, again: 4.1, rush: 1.2, clock: 0.7, mistakes: 11.4, short: 8.3, out: 10.2, left: [0.86, 0.59, 0.37, 0.28] },
    "blitz.14": { n: 1072, threat: 1.4, own: 1.4, chance: 1.5, ahead: 1.9, again: 3.3, rush: 1.1, clock: 0.8, mistakes: 10.1, short: 9.5, out: 10.7, left: [0.88, 0.62, 0.38, 0.26] },
    "blitz.16": { n: 1060, threat: 1.1, own: 1.2, chance: 1.2, ahead: 1.6, again: 2.7, rush: 1, clock: 0.7, mistakes: 9.1, short: 9.8, out: 11.4, left: [0.89, 0.64, 0.39, 0.25] },
    "blitz.18": { n: 1067, threat: 0.9, own: 1, chance: 1, ahead: 1.4, again: 2.2, rush: 1, clock: 0.7, mistakes: 8, short: 10.3, out: 12.6, left: [0.9, 0.64, 0.39, 0.24] },
    "blitz.20": { n: 1031, threat: 0.7, own: 0.8, chance: 0.8, ahead: 1.1, again: 1.7, rush: 1, clock: 0.8, mistakes: 7, short: 11.2, out: 13, left: [0.91, 0.64, 0.38, 0.23] },
    "blitz.22": { n: 681, threat: 0.6, own: 0.7, chance: 0.7, ahead: 1, again: 1.5, rush: 0.9, clock: 0.8, mistakes: 6.3, short: 11.2, out: 12.2, left: [0.9, 0.64, 0.38, 0.22] },
    "rapid.8": { n: 703, threat: 2.5, own: 2.5, chance: 2.8, ahead: 3.8, again: 6.7, rush: 1.4, clock: 0.2, mistakes: 14.5, short: 3.3, out: 4.3, left: [0.87, 0.69, 0.54, 0.48] },
    "rapid.10": { n: 1078, threat: 2.2, own: 2.3, chance: 2.5, ahead: 3.5, again: 6, rush: 1.3, clock: 0.2, mistakes: 13.7, short: 3.1, out: 4.2, left: [0.88, 0.7, 0.55, 0.47] },
    "rapid.12": { n: 1195, threat: 1.8, own: 1.9, chance: 1.9, ahead: 2.7, again: 4.6, rush: 1.1, clock: 0.2, mistakes: 12, short: 2.6, out: 3.3, left: [0.89, 0.72, 0.57, 0.48] },
    "rapid.14": { n: 1163, threat: 1.3, own: 1.5, chance: 1.3, ahead: 1.8, again: 3.4, rush: 0.9, clock: 0.3, mistakes: 10.1, short: 3, out: 2.6, left: [0.91, 0.74, 0.57, 0.45] },
    "rapid.16": { n: 1198, threat: 1, own: 1.1, chance: 1, ahead: 1.5, again: 2.6, rush: 0.8, clock: 0.4, mistakes: 8.7, short: 4.8, out: 3.4, left: [0.92, 0.74, 0.56, 0.41] },
    "rapid.18": { n: 1185, threat: 0.8, own: 0.9, chance: 0.8, ahead: 1.2, again: 2, rush: 0.7, clock: 0.5, mistakes: 7.6, short: 6.9, out: 5.6, left: [0.92, 0.73, 0.53, 0.39] },
    "rapid.20": { n: 1102, threat: 0.7, own: 0.6, chance: 0.6, ahead: 0.9, again: 1.6, rush: 0.6, clock: 0.6, mistakes: 6.4, short: 8.5, out: 7.3, left: [0.92, 0.71, 0.51, 0.37] },
    "rapid.22": { n: 692, threat: 0.5, own: 0.5, chance: 0.5, ahead: 0.7, again: 1.2, rush: 0.5, clock: 0.6, mistakes: 5.3, short: 9, out: 6.9, left: [0.92, 0.71, 0.5, 0.37] },
  },
  games: {
    "blitz.10": { gap: 0.049 },
    "blitz.12": { gap: 0.043 },
    "blitz.14": { gap: 0.04 },
    "blitz.16": { gap: 0.031 },
    "blitz.18": { gap: 0.031 },
    "blitz.20": { gap: 0.056 },
    "blitz.22": { gap: 0.095 },
    "blitz.8": { gap: 0.061 },
    "bullet.10": { gap: 0.086 },
    "bullet.12": { gap: 0.076 },
    "bullet.14": { gap: 0.052 },
    "bullet.16": { gap: 0.044 },
    "bullet.18": { gap: 0.047 },
    "bullet.20": { gap: 0.082 },
    "bullet.22": { gap: 0.132 },
    "bullet.8": { gap: 0.078 },
    "classical.10": { gap: 0.065 },
    "classical.12": { gap: 0.07 },
    "classical.14": { gap: 0.056 },
    "classical.16": { gap: 0.066 },
    "classical.18": { gap: 0.081 },
    "classical.20": { gap: 0.069 },
    "classical.22": { gap: 0.17 },
    "classical.8": { gap: 0.039 },
    "rapid.10": { gap: 0.061 },
    "rapid.12": { gap: 0.052 },
    "rapid.14": { gap: 0.043 },
    "rapid.16": { gap: 0.041 },
    "rapid.18": { gap: 0.048 },
    "rapid.20": { gap: 0.079 },
    "rapid.22": { gap: 0.101 },
    "rapid.8": { gap: 0.071 },
  },
};
