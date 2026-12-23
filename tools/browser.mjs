// The browser that the tools draw and test pages with: Chrome, driven by Playwright. GitHub's
// machines have Chrome; elsewhere a Playwright that is installed with its own Chromium does it too.
import { createRequire } from "node:module";

export async function openBrowser() {
  let last;
  for (const [name, options] of [["playwright", {}], ["playwright-core", { channel: "chrome" }]]) {
    try { return await createRequire(import.meta.url)(name).chromium.launch(options); } catch (err) { last = err; }
  }
  throw last;
}
