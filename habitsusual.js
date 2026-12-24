// What players of a rating do, for the bars beside your own habits (habits.js). Made from Lichess's open database
// (CC0, the games of June 2017).
// `rates`: mistakes per 100 moves of a player by habit, from 3200 games of a player that Stockfish looked at as
// the site does with yours (both sides of 100 games per speed and 200 points of rating; each row is counted with
// its two neighbours). `short`: of 100 moves so many are played short of time. `out`: of 100 games so many are
// lost by running out of time. `left`: the share of the clock that is left after move 10, 20, 30 and 40.
// `games`: how much lower the score is right after a loss in the same sitting, from all 11.5 million games of
// the month.
// A rating is Lichess's; "blitz.12" = 1200 to 1399.

export const USUAL = {
  rates: {
    "blitz.8": { n: 385, threat: 2.3, own: 2.7, chance: 2.8, ahead: 3.4, again: 6.3, rush: 1.3, clock: 0.9, mistakes: 14.1, short: 9, out: 13.9, left: [0.81, 0.52, 0.34, 0.24] },
    "blitz.10": { n: 586, threat: 2, own: 2.1, chance: 2.3, ahead: 2.9, again: 5, rush: 1.1, clock: 0.7, mistakes: 12.5, short: 8.2, out: 11.2, left: [0.83, 0.56, 0.37, 0.28] },
    "blitz.12": { n: 627, threat: 1.6, own: 1.7, chance: 1.8, ahead: 2.3, again: 3.7, rush: 1.1, clock: 0.7, mistakes: 10.9, short: 8.3, out: 10.5, left: [0.86, 0.59, 0.38, 0.29] },
    "blitz.14": { n: 585, threat: 1.3, own: 1.4, chance: 1.4, ahead: 1.8, again: 3, rush: 1.1, clock: 0.8, mistakes: 9.9, short: 9.8, out: 11.5, left: [0.87, 0.61, 0.37, 0.26] },
    "blitz.16": { n: 581, threat: 1.1, own: 1.3, chance: 1.2, ahead: 1.6, again: 2.7, rush: 1, clock: 0.7, mistakes: 9.1, short: 10.1, out: 12.4, left: [0.89, 0.63, 0.38, 0.25] },
    "blitz.18": { n: 582, threat: 0.9, own: 1, chance: 1, ahead: 1.4, again: 2.3, rush: 1, clock: 0.7, mistakes: 8.1, short: 9.6, out: 12.8, left: [0.9, 0.64, 0.38, 0.24] },
    "blitz.20": { n: 572, threat: 0.7, own: 0.8, chance: 0.8, ahead: 1.1, again: 1.6, rush: 1, clock: 0.8, mistakes: 6.9, short: 10, out: 12.6, left: [0.91, 0.64, 0.39, 0.23] },
    "blitz.22": { n: 375, threat: 0.6, own: 0.7, chance: 0.7, ahead: 0.9, again: 1.3, rush: 0.9, clock: 0.8, mistakes: 6.1, short: 10.5, out: 12, left: [0.9, 0.63, 0.38, 0.23] },
    "rapid.8": { n: 385, threat: 2.5, own: 2.4, chance: 2.9, ahead: 3.9, again: 6.6, rush: 1.4, clock: 0.3, mistakes: 14.7, short: 3.1, out: 5, left: [0.87, 0.7, 0.53, 0.48] },
    "rapid.10": { n: 597, threat: 2.2, own: 2.2, chance: 2.5, ahead: 3.6, again: 5.9, rush: 1.4, clock: 0.3, mistakes: 13.9, short: 3.1, out: 4.5, left: [0.88, 0.69, 0.54, 0.46] },
    "rapid.12": { n: 665, threat: 1.8, own: 1.9, chance: 1.9, ahead: 2.7, again: 4.7, rush: 1.2, clock: 0.2, mistakes: 12.3, short: 2.7, out: 3.2, left: [0.89, 0.71, 0.55, 0.44] },
    "rapid.14": { n: 656, threat: 1.4, own: 1.4, chance: 1.3, ahead: 1.8, again: 3.5, rush: 1, clock: 0.3, mistakes: 10.3, short: 3, out: 2.6, left: [0.91, 0.73, 0.57, 0.43] },
    "rapid.16": { n: 680, threat: 1, own: 1.1, chance: 1, ahead: 1.5, again: 2.6, rush: 0.8, clock: 0.4, mistakes: 8.7, short: 4.5, out: 3.6, left: [0.92, 0.74, 0.56, 0.41] },
    "rapid.18": { n: 672, threat: 0.8, own: 0.8, chance: 0.7, ahead: 1.2, again: 2.1, rush: 0.7, clock: 0.5, mistakes: 7.6, short: 6.3, out: 5.4, left: [0.92, 0.73, 0.53, 0.39] },
    "rapid.20": { n: 617, threat: 0.7, own: 0.7, chance: 0.6, ahead: 0.9, again: 1.6, rush: 0.7, clock: 0.5, mistakes: 6.6, short: 7.4, out: 7.3, left: [0.92, 0.71, 0.5, 0.36] },
    "rapid.22": { n: 381, threat: 0.5, own: 0.5, chance: 0.5, ahead: 0.7, again: 1.3, rush: 0.6, clock: 0.6, mistakes: 5.6, short: 7.5, out: 7.5, left: [0.92, 0.7, 0.49, 0.35] },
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
