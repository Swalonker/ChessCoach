// The browser that the tools draw and test pages with: Chrome, driven by Playwright. GitHub's
// machines have Chrome; elsewhere a Playwright that is installed with its own Chromium does it too.
import { createRequire } from "node:module";

/** `alone`: a browser that reaches no other site than the one on this computer. */
export async function openBrowser({ alone = false } = {}) {
  const args = alone ? ["--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost"] : [];
  let last;
  for (const [name, options] of [["playwright", { args }], ["playwright-core", { args, channel: "chrome" }]]) {
    try { return await createRequire(import.meta.url)(name).chromium.launch(options); } catch (err) { last = err; }
  }
  throw last;
}
