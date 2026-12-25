// What players of each rating make of their games, for the bars of skillsgames.js: of 100 games in which they were a
// piece or more ahead, so many they won; of 100 in which they were a piece or more behind, so many they won or drew.
// Counted over 45,444 games of Lichess's open database (CC0, June 2017), both players of each, with the same rule
// as yours (stoodIn). `n`: players' games in the row, which takes in half of each neighbour. "blitz.12" = 1200 to 1399 on
// Lichess; a long game counts as rapid.
export const GAMES_USUAL = {
  "bullet.8": { n: 1728, won: 58, saved: 30 },
  "bullet.10": { n: 5615, won: 64, saved: 36 },
  "bullet.12": { n: 8098, won: 67, saved: 38 },
  "bullet.14": { n: 8335, won: 68, saved: 37 },
  "bullet.16": { n: 8324, won: 69, saved: 36 },
  "bullet.18": { n: 8423, won: 71, saved: 36 },
  "bullet.20": { n: 8253, won: 71, saved: 37 },
  "bullet.22": { n: 5843, won: 72, saved: 38 },
  "blitz.8": { n: 3080, won: 63, saved: 32 },
  "blitz.10": { n: 6785, won: 69, saved: 34 },
  "blitz.12": { n: 8348, won: 73, saved: 33 },
  "blitz.14": { n: 8353, won: 75, saved: 32 },
  "blitz.16": { n: 8467, won: 76, saved: 32 },
  "blitz.18": { n: 8446, won: 76, saved: 33 },
  "blitz.20": { n: 8317, won: 76, saved: 35 },
  "blitz.22": { n: 5995, won: 77, saved: 38 },
  "rapid.8": { n: 2562, won: 65, saved: 32 },
  "rapid.10": { n: 7731, won: 71, saved: 32 },
  "rapid.12": { n: 12010, won: 75, saved: 30 },
  "rapid.14": { n: 12967, won: 78, saved: 28 },
  "rapid.16": { n: 11959, won: 80, saved: 30 },
  "rapid.18": { n: 9618, won: 81, saved: 31 },
  "rapid.20": { n: 5385, won: 83, saved: 33 },
  "rapid.22": { n: 1431, won: 85, saved: 43 },
};
