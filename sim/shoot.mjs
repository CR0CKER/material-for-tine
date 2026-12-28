// Screenshot Tine's Android layout in Chromium, optionally with a CSS file injected
// as #tine-global-css (the element Tine's device CSS uses).
// usage: node shoot.mjs <outdir> [css-file] [light|dark|both]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
if (!process.env.TINE_DIR) { console.error("Set TINE_DIR to your Tine checkout (see docs/development.md)."); process.exit(2); }
const require = createRequire(path.join(process.env.TINE_DIR, "package.json"));
const { chromium, devices } = require("playwright");
const [outDir, cssFile, modes = "both"] = process.argv.slice(2);
const css = cssFile ? fs.readFileSync(cssFile, "utf8") : "";
const URL = process.env.TINE_URL ?? "http://localhost:5199/?platform=android";
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const schemes = modes === "both" ? ["light", "dark"] : [modes];
async function inject(page) {
  if (!css) return;
  await page.evaluate((text) => {
    let el = document.getElementById("tine-global-css");
    if (!el) { el = document.createElement("style"); el.id = "tine-global-css"; document.head.appendChild(el); }
    el.textContent = text;
    // keep it last so it wins like device CSS does after load
    document.head.appendChild(el);
  }, css);
}
const steps = (process.env.STEPS ?? "home,drawer,edit,search,settings,menu,right,pagemenu").split(",");
// Settings: its toolbar button, or (bottom row, Tine 0.10) the drawer's last row.
async function openSettings(page) {
  const btn = page.locator("button[title^='Settings']:visible").first();
  if (await btn.count()) return btn.tap({ timeout: 3000 });
  await page.locator("button[title^='Toggle sidebar']").first().tap({ timeout: 3000 });
  await page.waitForTimeout(500);
  await page.locator(".mobile-drawer-settings").first().tap({ timeout: 3000 });
}
const actions = {
  home: async () => {},
  drawer: async (page) => { await page.locator(process.env.DRAWER_SEL ?? "button[title^='Toggle sidebar']").first().tap({ timeout: 3000 }); },
  edit: async (page) => { await page.locator(".block-content").nth(1).tap({ timeout: 3000 }); },
  search: async (page) => { await page.locator(process.env.SEARCH_SEL ?? "[aria-label*='search' i]").first().tap({ timeout: 3000 }); },
  settings: async (page) => { await openSettings(page); },
  menu: async (page) => { await page.locator(process.env.MENU_SEL ?? ".topbar-overflow-trigger").first().tap({ timeout: 3000 }); },
  pagemenu: async (page) => { await page.locator('.page-actions-trigger').first().tap({ timeout: 3000 }); },
  settings2: async (page) => { await openSettings(page); await page.waitForTimeout(3000); await page.locator(".settings-pane-body").evaluate((el) => { el.scrollTop = el.scrollHeight * 0.45; }); },
  editor: async (page) => { await openSettings(page); await page.waitForTimeout(3000); await page.locator(".settings-nav-item", { hasText: "Editor" }).first().tap(); },
  toast: async () => {},
  calendar: async (page) => { await page.locator('[data-toolbar-action="calendar"]').first().tap({ timeout: 3000 }); },
  searchtyped: async (page) => { await page.locator("[aria-label*='search' i]").first().tap(); await page.waitForTimeout(500); await page.keyboard.type("tine", { delay: 60 }); await page.waitForTimeout(800); },
  right: async (page) => { await page.locator(process.env.RIGHT_SEL ?? "button[title^='Toggle right sidebar']").first().tap({ timeout: 3000 }); },
};
for (const scheme of schemes) {
  for (const name of steps) {
    const dev = { ...devices["Pixel 7"] }; if (process.env.W) dev.viewport = { width: Number(process.env.W), height: 780 };
    const ctx = await browser.newContext({ ...dev, colorScheme: scheme });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.error("pageerror:", e.message));
    try {
      await page.goto(URL);
      await page.waitForSelector(".block-content", { timeout: 20000 });
      await page.waitForTimeout(1500);
      // dismiss the "New: in-app Guide" toast so it doesn't cover content
      if (name !== "toast") await page.locator(".toast button[aria-label*='ismiss' i], .toast-close, [class*='toast'] [aria-label*='close' i]").first().tap({ timeout: 800 }).catch(() => {});
      if (process.env.NAVBOTTOM) { await page.evaluate(async () => { const nav = await import("/src/prefs/navSettings.ts"); nav.setMobileNavigationAtBottom(true); }); await page.waitForTimeout(400); await page.reload(); await page.waitForSelector(".block-content", { timeout: 20000 }); await page.waitForTimeout(1500); if (name !== "toast") await page.locator(".toast-close").first().click({ timeout: 800 }).catch(() => {}); }
      if (scheme === "dark") await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
      await inject(page);
      await actions[name](page);
      await page.waitForTimeout(Number(process.env.WAIT ?? (name.startsWith("settings") || name === "editor" ? 3000 : 600)));
      await page.screenshot({ path: path.join(outDir, `${scheme}-${name}.png`) });
      console.log("shot", scheme, name);
      if (process.env.VERIFY) {
        const res = await page.evaluate(() => {
          const el = document.getElementById("tine-global-css");
          const out = {}; const small = [];
          const walk = (rules) => { for (const r of rules) { if (r.cssRules && !r.selectorText) walk(r.cssRules); if (r.selectorText) for (const sel of r.selectorText.split(/,(?![^(]*\))/)) {
            const bare = sel.replace(/::?(active|hover|focus-visible|placeholder|disabled|last-child)(?![-\w])/g, "").trim() || "*";
            let n = 0; try { n = document.querySelectorAll(bare).length; } catch { n = -1; }
            out[sel.trim()] = n; } } };
          walk(el.sheet.cssRules);
          for (const b of document.querySelectorAll("button, [role=button], [role=checkbox], .settings-toggle")) {
            const r = b.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(b).visibility === "hidden") continue;
            if (r.bottom < 0 || r.top > innerHeight) continue;
            if (r.width < 40 || r.height < 40) small.push(`${Math.round(r.width)}x${Math.round(r.height)} ${b.className || b.tagName} ${(b.getAttribute("aria-label") || b.title || b.textContent).trim().slice(0, 30)}`);
          }
          return { out, small };
        });
        fs.writeFileSync(path.join(outDir, `${scheme}-${name}-verify.json`), JSON.stringify(res, null, 1));
      }
      if (process.env.DUMP) fs.writeFileSync(path.join(outDir, `${scheme}-${name}-dom.html`), await page.content());
    } catch (e) { console.error("step", name, "failed:", e.message.split("\n")[0]); }
    await ctx.close();
  }
}
await browser.close();
