// Check that the compact CSS parses to the same rules as the full theme (exit 1 if not).
// The compact file has shorter names for the theme's own variables and fewer spaces, so
// both sides get their variables numbered in order of appearance and those spaces removed.
// usage: node check-compact.mjs [full.css] [compact.css]
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
if (!process.env.TINE_DIR) { console.error("Set TINE_DIR to your Tine checkout (see docs/development.md)."); process.exit(2); }
const require = createRequire(path.join(process.env.TINE_DIR, "package.json"));
const { chromium } = require("playwright");
const repo = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const [fullFile = repo("material-for-tine.css"), compactFile = repo("material-for-tine.compact.css")] = process.argv.slice(2);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const parse = (file) => page.evaluate((css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    return [...sheet.cssRules].map((rule) => rule.cssText).join("\n").replace(/\s+/g, " ");
  }, fs.readFileSync(file, "utf8"));
  const normal = (css) => {
    const names = new Map();
    return css.replace(/--m(?:[dt]-[\w-]+|\d+)/g, (name) => names.get(name) ?? names.set(name, `--#${names.size}`).get(name))
      .replace(/([:,;]) +/g, "$1").replace(/ > /g, ">");
  };
  const full = normal(await parse(fullFile)), compact = normal(await parse(compactFile));
  if (!full) {
    console.log("FAIL: the full theme has no rules");
    process.exitCode = 1;
  } else if (full !== compact) {
    let i = 0;
    while (full[i] === compact[i]) i++;
    const near = (css) => JSON.stringify(css.slice(Math.max(0, i - 150), i + 100));
    console.log(`FAIL: differs at ${i} (run python3 tools/compact.py?)\n full:    ${near(full)}\n compact: ${near(compact)}`);
    process.exitCode = 1;
  } else console.log("IDENTICAL");
} finally {
  await browser.close();
}
