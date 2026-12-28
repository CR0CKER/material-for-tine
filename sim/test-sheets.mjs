// Drag the Menu and Panel sheets with simulated touches and check where they end up
// (exit 1 if anything is off). Needs the simulator on port 5199 (see the README).
// usage: node test-sheets.mjs [css-file]     OUT=<dir> sets the screenshot folder
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
if (!process.env.TINE_DIR) { console.error("Set TINE_DIR to your Tine checkout (see docs/development.md)."); process.exit(2); }
const require = createRequire(path.join(process.env.TINE_DIR, "package.json"));
const { chromium, devices } = require("playwright");
const css = fs.readFileSync(process.argv[2] ?? fileURLToPath(new URL("../material-for-tine.css", import.meta.url)), "utf8");
const out = process.env.OUT || tmpdir() + "/material-for-tine";
fs.mkdirSync(out, { recursive: true });

let failed = 0, count = 0;
function check(name, ok, seen) {
  count++;
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : "  got " + JSON.stringify(seen)}`);
}
const near = (a, b, tolerance = 4) => Math.abs(a - b) <= tolerance;

const PANEL = [".right-sidebar", ".right-sidebar-header"];
const MENU = [".left-sidebar", ".left-sidebar-inner > .sidebar-header"];
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ ...devices["Pixel 7"] });
  // The theme under test, whatever file the simulator itself serves.
  await ctx.route("**/__device-global.css", (r) => r.fulfill({ body: css, contentType: "text/css", headers: { "x-revision": "test" } }));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const load = async (p) => {
    await p.goto("http://localhost:5199/?platform=android");
    await p.waitForSelector(".block-content");
    await p.waitForLoadState("networkidle");
  };
  await load(page);
  await page.evaluate(async () => { (await import("/src/prefs/navSettings.ts")).setMobileNavigationAtBottom(true); });
  await load(page);
  await page.locator(".toast-close").first().click({ timeout: 800 }).catch(() => {});
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  const vh = await page.evaluate(() => innerHeight);

  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  async function drag(y1, y2, x1 = 206, x2 = x1) {
    await touch("touchStart", x1, y1);
    for (let i = 1; i <= 15; i++) {
      await touch("touchMove", x1 + (x2 - x1) * i / 15, y1 + (y2 - y1) * i / 15);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(120); // hold still, so the release isn't a fling
    await touch("touchEnd");
  }
  // Where a sheet is once its header has stopped moving for 10 frames.
  async function sheet([panel, header]) {
    await page.waitForSelector(header);
    return page.evaluate(async ([panel, header]) => {
      const p = document.querySelector(panel), h = document.querySelector(header);
      let last = NaN;
      for (let still = 0, frames = 0; still < 10 && frames < 300; frames++) {
        await new Promise(requestAnimationFrame);
        const y = h.getBoundingClientRect().y;
        still = y === last ? still + 1 : 0;
        last = y;
      }
      const y = (s) => { const e = document.querySelector(s); return e && Math.round(e.getBoundingClientRect().y); };
      return { top: Math.round(last), scroll: Math.round(p.scrollTop), max: p.scrollHeight - p.clientHeight,
        radius: getComputedStyle(h).borderTopLeftRadius, gear: y(".mobile-drawer-settings"), graph: y(".graph-switch-btn") };
    }, [panel, header]);
  }
  const closes = ([panel]) => page.locator(panel).waitFor({ state: "detached", timeout: 3000 }).then(() => true, () => false);
  const setPanel = (open) => page.evaluate(async (open) => { (await import("/src/ui.ts")).setRightSidebarOpen(open); }, open);
  const openMenu = () => page.locator('.mobile-navigation-toolbar .icon-btn[title^="Toggle sidebar"]').tap();
  const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
  let s;

  // Navigation bar icons: the icon colour is translucent, so strokes drawn over each other
  // would show as brighter patches. The brightest pixel must be the same in all four.
  const brightest = {};
  for (const [name, button] of Object.entries({
    Journals: '.topbar [data-toolbar-action="journals"]', Calendar: '.topbar [data-toolbar-action="calendar"]',
    Panel: '.topbar [data-toolbar-action="right-sidebar"]', Menu: '.mobile-navigation-toolbar .icon-btn[title^="Toggle sidebar"]',
  })) {
    const png = (await page.locator(`${button} svg`).screenshot()).toString("base64");
    brightest[name] = await page.evaluate(async (png) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const g = new OffscreenCanvas(image.width, image.height).getContext("2d");
      g.drawImage(image, 0, 0);
      return g.getImageData(0, 0, image.width, image.height).data.reduce((max, v, i) => i % 4 === 1 ? Math.max(max, v) : max, 0);
    }, png);
  }
  check("Navigation bar icons are one even colour", brightest.Menu > 120 && Object.values(brightest).every((v) => near(v, brightest.Menu, 3)), brightest);

  // The calendar opens above the bar, centred. Tine writes its own place on it inline.
  await page.locator('.topbar [data-toolbar-action="calendar"]').tap();
  await page.waitForSelector(".calendar-jump-pop");
  await page.waitForTimeout(500);
  await shot("calendar");
  s = await page.evaluate(() => {
    const r = document.querySelector(".calendar-jump-pop").getBoundingClientRect();
    return { left: r.left, right: innerWidth - r.right, top: r.top, gap: document.querySelector(".mobile-navigation-toolbar").getBoundingClientRect().top - r.bottom };
  });
  check("The calendar opens just above the bar, centred", near(s.gap, 8, 2) && near(s.left, s.right, 1) && s.left >= 0 && s.top >= 0, s);
  await page.touchscreen.tap(200, 60);
  check("A tap above the calendar closes it", await closes([".calendar-jump-pop"]));

  // Search covers the whole screen, and its back arrow closes it.
  await page.locator(".mobile-navigation-toolbar [data-search-trigger]").tap();
  await page.waitForSelector(".switcher");
  await page.waitForTimeout(300);
  await shot("search");
  s = await page.evaluate(() => { const r = document.querySelector(".switcher").getBoundingClientRect(); return { left: r.left, top: r.top, right: innerWidth - r.right, bottom: innerHeight - r.bottom }; });
  check("Search covers the whole screen", Object.values(s).every((v) => near(v, 0, 1)), s);
  await page.touchscreen.tap(32, 36);
  check("Search: the back arrow closes it", await closes([".switcher"]));

  // Panel sheet
  await page.evaluate(async () => { (await import("/src/ui.ts")).openWrittenSidebar("Tine"); });
  await setPanel(true);
  s = await sheet(PANEL); await shot("r1");
  check("Panel opens at 62% of the screen with round corners", near(s.top, vh * .38) && s.scroll === 0 && s.radius === "28px", s);
  await drag(345, 60);
  s = await sheet(PANEL); await shot("r2");
  check("Panel: dragging the handle up expands it", s.top < 60 && s.scroll > 200, s);
  await drag(700, 300);
  s = await sheet(PANEL); await shot("r3");
  check("Panel: scrolling on covers the whole screen, square corners, header stays", s.top === 0 && s.radius === "0px" && s.scroll > vh * .38, s);
  await drag(200, 830); await drag(200, 830);
  s = await sheet(PANEL);
  check("Panel: dragging down shrinks it again", s.top > vh * .33 && s.radius === "28px", s);
  await page.touchscreen.tap(200, 120);
  check("Panel: a tap above it closes it", await closes(PANEL));
  await setPanel(true);
  s = await sheet(PANEL);
  check("Panel reopens at its starting height", near(s.top, vh * .38) && s.scroll === 0, s);
  await drag(500, 505, 60, 330);
  check("Panel: a sideways swipe closes it", await closes(PANEL));
  await setPanel(true);
  await sheet(PANEL);
  await page.locator(".rs-item-toggle").first().tap(); // collapse its only item
  await drag(345, 60);
  s = await sheet(PANEL);
  check("Panel with little content can still be pulled up", s.top < 60, s);
  await setPanel(false);
  await closes(PANEL);

  // Menu sheet
  await openMenu();
  s = await sheet(MENU); await shot("l0");
  check("Menu with little in it is only as high as its content", s.max === 0 && s.top > vh * .4 && s.top < vh, s);
  check("Menu: graph picker and Settings gear are in its header", [s.gear, s.graph].every((y) => y >= s.top && y < s.top + 76), s);
  await page.locator(".graph-switch-btn").tap();
  await page.waitForSelector(".graph-switch-menu");
  const menu = await page.evaluate(() => { const r = document.querySelector(".graph-switch-menu").getBoundingClientRect(); return { top: r.y, bottom: r.bottom }; });
  check("Menu: the graph list fits on the screen", menu.top >= 0 && menu.bottom <= vh, menu);
  s = await page.evaluate(() => {
    const m = document.querySelector(".graph-switch-menu"), left = (e) => Math.round(e.getBoundingClientRect().left);
    return { menu: left(m), button: left(document.querySelector(".graph-switch-btn")), rows: [...m.querySelectorAll(".ctx-item")].map((e) => e.clientHeight) };
  });
  check("Menu: the graph list starts at its button's edge, one line per row", near(s.menu, s.button, 1) && s.rows.every((h) => h === s.rows[0]), s);
  await page.touchscreen.tap(390, 700);
  await page.locator(".graph-switch-backdrop").waitFor({ state: "detached" });
  await page.touchscreen.tap(200, 60);
  check("Menu: a tap above it closes it", await closes(MENU));
  await page.evaluate(async () => {
    const favorites = await import("/src/favorites.ts"), ui = await import("/src/ui.ts");
    for (const name of ["Finances", "Tine", "block editor", "A1", "A2", "A3", "A4", "A5", "A6"]) favorites.toggleFavorite(name);
    ui.setRecentPages(Array.from({ length: 12 }, (_, i) => ({ name: "Recent " + i, kind: "page" })));
  });
  await openMenu();
  s = await sheet(MENU); await shot("l1");
  check("Menu with a lot in it opens at 75% of the screen", near(s.top, vh * .25) && s.max > 0 && s.radius === "28px", s);
  await drag(700, 350);
  s = await sheet(MENU); await shot("l2");
  check("Menu: scrolling up covers the whole screen, square corners", s.top === 0 && s.radius === "0px", s);
  await page.locator(".mobile-drawer-settings").tap();
  check("Menu: the gear opens Settings", await page.locator(".settings-modal").waitFor({ timeout: 3000 }).then(() => true, () => false));

  // Favorites and Recent in a short menu: where the sheet's header, Recent and Pages are
  // before a tap on the section, right after it (laid out at once), and when all is still.
  {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    await load(p);
    await p.evaluate(async () => {
      const favorites = await import("/src/favorites.ts"), ui = await import("/src/ui.ts");
      ui.setRightSidebarOpen(false); // a page starts with the panel as it was left
      for (const name of ["Finances", "Tine", "A1"]) if (!favorites.isFavorite?.(name)) favorites.toggleFavorite(name);
      ui.setRecentPages(Array.from({ length: 4 }, (_, i) => ({ name: "Recent " + i, kind: "page" })));
    });
    await p.locator('.mobile-navigation-toolbar .icon-btn[title^="Toggle sidebar"]').tap();
    await p.waitForSelector(MENU[1]);
    await p.waitForTimeout(500); // the slide in
    for (const [section, title] of [["favorites", "Favorites"], ["recent", "Recent"]]) for (const does of ["folds", "opens"]) {
      const seen = await p.evaluate(async (section) => {
        const at = () => [".left-sidebar-inner > .sidebar-header", '[data-sidebar-section="recent"]', ".nav-all-pages-open"]
          .map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top));
        const button = document.querySelector(`.nav-section-header[data-sidebar-section="${section}"]`);
        const before = at();
        button.click();
        const after = at();
        await new Promise((r) => setTimeout(r, 500));
        const height = (e) => e?.getBoundingClientRect().height ?? 0;
        return { before, after, still: at(), spare: Math.round(height(button.parentElement) - height(button) - height(button.nextElementSibling)) };
      }, section);
      // spare: a hairline and its gap at most, or the section kept space (or lost some).
      check(`Menu: ${title} ${does} without a jump`, Math.abs(seen.still[0] - seen.before[0]) > 80 && seen.after.every((y, i) => near(y, seen.before[i], 8)) && seen.spare >= 0 && seen.spare <= 5, seen);
    }
    await p.close();
  }

  // A query in a block: one arrow, at the end of the row, that folds and opens the results.
  {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    await load(p);
    await p.evaluate(async (module) => {
      const { setRightSidebarOpen } = await import("/src/ui.ts"), { setRaw } = await import(module);
      setRightSidebarOpen(false);
      setRaw(document.querySelector("[data-block-id]").dataset.blockId, "{{query (task TODO DOING)}}");
    }, "/src/document/edits/blocks.ts");
    await p.waitForSelector(".query-collapse", { state: "attached" });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/query.png` });
    const seen = await p.evaluate(async () => {
      const row = () => document.querySelector(".query-collapse").closest(".block-main"); // Tine redraws it
      const state = () => ({ own: row().querySelector(".query-collapse").getClientRects().length, folded: row().parentElement.classList.contains("collapsed"), height: Math.round(row().querySelector(".query-block").getBoundingClientRect().height) });
      const seen = [state()];
      for (let i = 0; i < 2; i++) { row().querySelector(":scope > .block-controls > .collapse-toggle").click(); await new Promise((r) => setTimeout(r, 400)); seen.push(state()); }
      return seen;
    });
    const [open, folded, again] = seen;
    check("A query in a block has only the row's arrow", seen.every((s) => s.own === 0), seen);
    check("The row's arrow folds and opens a query", !open.folded && folded.folded && folded.height < open.height && !again.folded && again.height === open.height, seen);
    await p.close();
  }

  // Dialogs, pickers and menus: each opened on its own page, then measured.
  const surfaces = [
    ["Copy / export", ".export-modal", (id) => import("/src/ui.ts").then((ui) => ui.openExportModal([id])), true],
    ["Share", ".share-dialog", () => import("/src/shareState.ts").then((m) => m.openShareDialog({ page: "Tine" })), true],
    ["Page properties", ".page-props-panel", () => import("/src/ui.ts").then((ui) => ui.openPageProps("Tine", 380, 120)), true],
    ["The app link question", ".link-scheme-prompt, .graph-name-prompt", () => import("/src/linkSchemePrompt.ts").then((m) => { m.askLinkScheme("obsidian", "obsidian://open?vault=Notes", () => true); }), false],
    ["The formula editor", ".formula-editor", (id) => import("/src/ui.ts").then((ui) => ui.openFormulaEditor({ mode: "add", ownerId: id, x: 100, y: 300, expr: "", formulas: [], fields: [] })), true],
    ["The CSS editor", ".css-editor", () => import("/src/prefs/cssEditor.ts").then((m) => m.openCssEditor(true, () => {})), true],
    ["The date picker", ".date-picker", (id) => import("/src/ui.ts").then((ui) => ui.openDatePicker(id, "scheduled", 60, 200)), false],
    ["The block menu", ".ctx-menu", (id) => import("/src/ui.ts").then((ui) => ui.openContextMenu(120, 200, id)), false],
  ];
  await Promise.all(surfaces.map(async ([name, selector, open, sheet]) => {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    await load(p);
    await p.evaluate(`(${open})(document.querySelector("[data-block-id]").dataset.blockId).then(() => {})`);
    await p.waitForSelector(selector);
    await p.waitForTimeout(500); // the slide in
    await p.screenshot({ path: path.join(out, `dialog-${selector.match(/[a-z-]+/)[0]}.png`) });
    const seen = await p.evaluate((selector) => {
      const d = document.querySelector(selector), r = d.getBoundingClientRect();
      const inputs = [...d.querySelectorAll("input:is([type=checkbox], [type=radio])")];
      return { left: r.left, right: innerWidth - r.right, top: r.top, bottom: innerHeight - r.bottom, sideways: d.scrollWidth - d.clientWidth,
        native: inputs.filter((e) => getComputedStyle(e).appearance !== "none").length,
        cut: [...d.querySelectorAll("button, .dp-dowcell")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.left < r.left || b.right > r.right); }).length };
    }, selector);
    check(`${name} fits the screen, nothing cut off`, seen.left >= 0 && seen.right >= 0 && seen.top >= 0 && seen.bottom >= 0 && seen.sideways <= 0 && !seen.cut, seen);
    check(`${name} has no checkboxes in Android's own look`, seen.native === 0, seen);
    if (name === "The app link question") check(`${name} is centred`, near(seen.top, seen.bottom, 2) && near(seen.left, seen.right, 1) && seen.left >= 16, seen);
    if (sheet) check(`${name} is a bottom sheet`, near(seen.bottom, 0, 1) && near(seen.left, 0, 1), seen);
    if (name === "Copy / export") for (const format of ["OPML", "Text"]) {
      // The sheet, the format buttons, the level list and the options: where they are
      // before, right after the switch (laid out at once), and when all is still.
      const seen = await p.evaluate(async (format) => {
        const at = () => [".export-modal", ".export-indent-btn", "label.export-opt-row", ".export-toggles", ".export-modal .dialog-actions"]
          .map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top));
        const before = at();
        [...document.querySelectorAll(".export-indent-btn")].find((b) => b.textContent.trim() === format).click();
        const after = at();
        await new Promise((r) => setTimeout(r, 600));
        return { before, after, still: at(), below: Math.round(innerHeight - document.querySelector(".export-modal").getBoundingClientRect().bottom) };
      }, format);
      check(`${name} stays at the bottom for ${format}`, near(seen.below, 0, 1), seen);
      check(`${name} changes height for ${format} without a jump`, Math.abs(seen.still[0] - seen.before[0]) > 40 && seen.after.every((y, i) => near(y, seen.before[i], 8)), seen);
    }
    await p.close();
  }));

  // Play/pause icons: load() returns the faces that cover a character, so ask for each
  // (document.fonts.check() is also true for a font that doesn't exist).
  const faces = await page.evaluate(async () => {
    const found = {};
    for (const char of "⏸▶") found[char] = (await document.fonts.load('36px "Mt Icons"', char).catch(() => [])).map((f) => f.status);
    return found;
  });
  check("The icon font covers both play and pause", Object.values(faces).every((f) => f.length === 1 && f[0] === "loaded"), faces);
  check("No script errors on the page", errors.length === 0, errors);
} finally {
  await browser.close();
}
console.log(failed ? `${failed} of ${count} checks FAILED` : `all ${count} checks passed`);
if (failed) process.exitCode = 1;
