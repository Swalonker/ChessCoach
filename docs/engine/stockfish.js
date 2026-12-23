// The worker that runs Stockfish 19 (vendor/stockfish-19-lite-single.js; core.js starts it).
// The engine script reports a failed download or start of its .wasm file only as
// an unhandled promise rejection, which the page cannot see. Passed on as a
// message, it lets the page switch to its fallback engine at once.
self.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason;
  postMessage("engine failed: " + ((reason && reason.message) || reason));
});
importScripts("../vendor/stockfish-19-lite-single.js" + self.location.search);
