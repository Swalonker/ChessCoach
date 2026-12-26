// How strong a password is, worked out in the browser: nothing that is typed here is sent anywhere.
// It counts what a guesser has to try. A well-known word, a row such as 1234 or aaaa, and your own name count for
// almost nothing; length counts most.
const KNOWN = `password passwort wachtwoord welcome welkom qwertyuiop qwerty azerty qwertz asdfgh zxcvbn letmein iloveyou football baseball basketball superman batman pokemon
  dragon monkey princess sunshine shadow master michael jordan charlie secret freedom whatever trustno hello login admin administrator abc123 1q2w3e4r 1q2w3e 1qaz2wsx
  chess checkmate schach schaak e4c5 stockfish lichess magnus carlsen queen knight bishop summer winter spring autumn computer internet samsung google`.split(/\s+/).sort((a, b) => b.length - a.length);
const PLAIN = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" };
export const LEVELS = ["", "Low", "Medium", "High"];

const near = (text, i) => Math.abs(text.charCodeAt(i) - text.charCodeAt(i - 1)) <= 1;

/** 0 (nothing typed), 1 low, 2 medium, 3 high. `own`: words about the person, such as the username. */
export function strength(password, own = []) {
  if (!password) return 0;
  const lower = password.toLowerCase(), plain = lower.replace(/[013457@$!]/g, (c) => PLAIN[c]);
  const counts = new Array(password.length).fill(1);
  for (const word of [...own.map((w) => String(w).toLowerCase()).filter((w) => w.length > 2), ...KNOWN]) {
    for (const text of [lower, plain]) {
      for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) counts.fill(0, at + 1, at + word.length);
    }
  }
  for (let i = 1; i < lower.length; i++) {
    if (i > 1 && near(lower, i) && near(lower, i - 1)) counts[i] = 0;                                // 1234, aaaa, abcd
    if (i >= 4 && lower.slice(0, i - 1).includes(lower.slice(i - 1, i + 1))) counts[i] = 0;          // the same piece again
  }
  const kinds = (/[a-z]/.test(password) ? 26 : 0) + (/[A-Z]/.test(password) ? 26 : 0) + (/\d/.test(password) ? 10 : 0) + (/[^A-Za-z\d]/.test(password) ? 30 : 0);
  const bits = counts.reduce((a, b) => a + b, 0) * Math.log2(kinds);
  return password.length < 8 || bits < 45 ? 1 : bits < 70 ? 2 : 3;
}
