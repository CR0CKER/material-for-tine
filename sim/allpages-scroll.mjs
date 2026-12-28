// All pages on the phone: what scrolls, and where the headings, title and filter are after a scroll.
// usage: node allpages-scroll.mjs <css-file> <out.png> [light|dark]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
if (!process.env.TINE_DIR) { console.error("Set TINE_DIR to your Tine checkout (see docs/development.md)."); process.exit(2); }
const require = createRequire(path.join(process.env.TINE_DIR, "package.json"));
const { chromium, devices } = require("playwright");
const [cssFile, out, scheme = "dark"] = process.argv.slice(2);
const css = fs.readFileSync(cssFile, "utf8");
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["Pixel 7"], colorScheme: scheme });
const page = await ctx.newPage();
await page.goto(process.env.TINE_URL ?? "http://localhost:5199/?platform=android");
await page.waitForSelector(".app-container", { timeout: 20000 });
if (process.env.NAVBOTTOM) { await page.evaluate(async () => (await import("/src/prefs/navSettings.ts")).setMobileNavigationAtBottom(true)); await page.reload({ waitUntil: "commit" }); await page.waitForFunction(() => document.querySelector(".app-container \.main-content"), null, { timeout: 30000 }); await page.waitForTimeout(1500); }
await page.locator(".toast-close").first().click({ timeout: 800 }).catch(() => {});
await page.evaluate((text) => { let el = document.getElementById("tine-global-css"); if (!el) { el = document.createElement("style"); el.id = "tine-global-css"; } el.textContent = text; document.head.appendChild(el); }, css);
await page.locator('.mobile-navigation-toolbar .icon-btn[title^="Toggle sidebar"], .topbar .icon-btn[title^="Toggle sidebar"]').first().tap();
await page.waitForTimeout(500);
await page.locator(".nav-all-pages-open").evaluate((button) => button.click());
await page.waitForSelector(".all-pages-head", { timeout: 10000 });
await page.waitForTimeout(600);
const measure = () => page.evaluate(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return Math.round(b.top) + ".." + Math.round(b.bottom); };
  const scrollers = [...document.querySelectorAll("body *")].filter((e) => { const c = getComputedStyle(e); return /auto|scroll/.test(c.overflowY) && e.scrollHeight > e.clientHeight + 1 && e.getClientRects().length; }).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")} ${e.clientHeight}/${e.scrollHeight} at ${e.scrollTop}`);
  return { scrollers, title: r(".all-pages h1, .all-pages .page-title, .all-pages > :first-child"), filter: r(".all-pages-controls"), head: r(".all-pages-head"), toggle: r(".all-pages-journals"), toggleX: (()=>{const e=document.querySelector(".all-pages-journals"),h=document.querySelector(".all-pages-head");return e&&h?Math.round(e.getBoundingClientRect().left-h.getBoundingClientRect().right)+"px after head":null})(), bar: r(".topbar"), safeTop: getComputedStyle(document.documentElement).getPropertyValue("--safe-area-inset-top")||"", rows: document.querySelectorAll(".all-pages-row").length };
});
console.log("before:", JSON.stringify(await measure()));
// a finger drag upward over the list, as on the phone
const v = page.viewportSize();
const cdp = await ctx.newCDPSession(page);
const x = v.width / 2;
await page.mouse.move(x, Math.round(v.height * 0.6));
for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(200); }
if (0) for (let i = 0; i < 3; i++) {
  await cdp.send("Input.synthesizeScrollGesture", { x, y: Math.round(v.height * 0.6), yDistance: -300, speed: 1200, gestureSourceType: "touch" });
  await page.waitForTimeout(250);
}
console.log("after: ", JSON.stringify(await measure()));
await page.screenshot({ path: out });
// tap the toggle where it now sits: Show journals must switch on
const tb = await page.locator(".all-pages-journals").boundingBox();
await page.touchscreen.tap(tb.x + tb.width / 2, tb.y + tb.height / 2);
await page.waitForTimeout(400);
console.log("toggle tap:", await page.evaluate(() => document.querySelector(".all-pages-journals input")?.checked ? "on" : "off"));
await browser.close();
