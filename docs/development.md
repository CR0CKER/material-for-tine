# Developing Material for Tine

This page is for changing the theme. For installing it, see the [README](../README.md).

## Files

- `material-for-tine.css`: the theme, with comments. Edit this one.
- `material-for-tine.compact.css`: the same theme without comments, which people paste into Tine. Don't edit it by hand: `python3 tools/compact.py` writes it from the full file. It also shortens the theme's own variable names (`--md-surface` becomes `--m8` or similar) and refuses to write 100,000 characters or more: text copied on Android can be cut off there without a message, and the end of the theme is then missing on the phone.
- `tools/palette.mjs`: prints a Material 3 palette for a seed colour, as a source of values. Its names (`--md-sys-color-*`) aren't the theme's, so copy the values over by hand.
- `sim/`: the simulator scripts (below). `sim/tine-worktree/` holds the files that turn a Tine checkout into the simulator; they are AGPL-3.0-only like Tine.

## How the theme works

- Everything is inside `@media (pointer: coarse)`, and the phone layout is scoped to `.app-container[data-mobile-drawer-mode="true"]`, which Tine sets below 640px. Wide screens keep Tine's own layout with the theme's colours.
- The colours are `--md-*` custom properties in two blocks at the top, one for light and one for dark, picked by Tine's `html[data-theme]`. The accent comes from Tine's Accent color setting.
- The navigation bar reuses the top bar's own buttons (found by `data-toolbar-action`), pinned into the bar with `position: fixed`. They show even if Tine's toolbar settings hide or reorder them, and they hide while the editing toolbar is up. Removing one from the toolbar in Tine's settings removes it from the bar too. The Menu button is found by its English tooltip.
- The Menu and Panel sheets are Tine's drawers. The panel element is full height and see-through, with a spacer above the content, so dragging up is native scrolling: the sheet grows to the full screen, then its content scrolls. They open in 250ms and close in 200ms: an `!important` transform overrides Tine's script animation and the slide runs on `translate`. Dragging down can't close them, and they rest where you let go instead of snapping (CSS can't do either; see [martinkoutecky/tine#1124](https://github.com/martinkoutecky/tine/issues/1124)).
- Two tiny embedded fonts: one draws the audio player's play and pause (Android shows Tine's "⏸" as a coloured emoji), the other ("Mt Sort") turns All pages' "▾"/"▴" sort arrows into Material arrows.
- All pages: the page scrolls as one, the sort bar is `position: sticky`, and the journals toggle is anchored to it with CSS anchor positioning (behind `@supports`). Tine assumes 32px rows, so the list is enlarged with `zoom: 1.75` instead of taller rows.
- Block highlights (`background-color::`) are matched by Tine's inline rgba value and redrawn as a tint with a 3px bar.
- Tine draws every popup in a `.floating-box` at the end of `<body>` and writes its place and size inline (since 0.10.0-beta.4). So a popup can't be styled through the element it was opened from, and a place or size of the theme's own needs `!important`. The rule for the sheets and the search view is above "Dialogs and Settings".
- The theme targets Tine's class names. A Tine update can rename them: check the theme after each update.

## The simulator

There is no need for an Android emulator. Tine's web UI runs in Chromium, the engine behind Android's System WebView, with Tine's built-in mock backend in Android mode (`?platform=android` and an Android user agent) and a phone viewport with touch.

### Setting it up

1. Check out Tine at the version the theme targets (now `v0.10.0-beta.4`) and install its dependencies (`npm install`, plus `npx playwright install chromium`).
2. Copy the contents of `sim/tine-worktree/` into the checkout and run `git apply mock.patch` there. The patch makes the mock's Settings → Appearance → Custom CSS → **Edit global CSS** read and save the theme file itself, as on the phone. Each save keeps the previous version as `material-for-tine.css.bak`. Without the patch, the mock pretends to save and throws the text away.
3. Start it from the checkout:

   ```bash
   MATERIAL_CSS=/path/to/material-for-tine/material-for-tine.css \
     npx vite --config vite.sim.config.ts --port 5199
   ```

4. Open `http://localhost:5199/?platform=android` in a phone-sized Chromium window. Start Chromium with `--blink-settings=primaryPointerType=2` so `pointer: coarse` matches, and use a separate profile.

The scripts in `sim/` use the checkout's Playwright: set `TINE_DIR` to its path (`export TINE_DIR=/path/to/tine`). Without Roboto installed, the simulator falls back to another sans-serif font.

### Checks

Run both before a pull request. Each exits with 1 when something is wrong. [CI](../.github/workflows/ci.yml) runs them on every push and pull request, against a fresh Tine checkout at the targeted version, together with the compact-file check and Tine's layout check with the theme.

- `node sim/check-compact.mjs`: the compact CSS parses the same as the full theme. It fails if `tools/compact.py` wasn't run after an edit.
- `node sim/test-sheets.mjs [css]`: drags the Menu and Panel sheets with simulated touches and checks where they end up, plus the folding of Favorites and Recent (no jump), the arrow of a query in a block, the dialogs (Copy / export, Share, Page properties, a question, the date picker, the formula and CSS editors, the block menu: on the screen, in their place, nothing cut off, no Android checkboxes), the calendar, the search view, the graph menu, the navigation bar icons (one even colour) and the play/pause font. It needs the simulator running.

Two copies of Tine's own `scripts/check-mobile-layout.mjs` (copied into the checkout's `scripts/` in step 2) check the outline geometry and the touch paths for bullets, fold arrows and text. Tine's own script fails in 0.10.0-beta.4 because its test page skips a startup step (`installRenderSlots`); the copies add it. They print two "No browser backend installed" errors, which don't matter. Run them from the checkout, one after the other (they use the same port); both should pass:

```bash
export MATERIAL_CSS=/path/to/material-for-tine/material-for-tine.css
node scripts/check-mobile-layout.stock.mjs
EXTRA_CSS=$MATERIAL_CSS node scripts/check-mobile-layout.material.mjs
```

### Screenshots and measurements

- `NAVBOTTOM=1 node sim/shoot.mjs <out-dir> material-for-tine.css both` takes screenshots of the main screens in light and dark (`shots/` is ignored by git). With `VERIFY=1` it also checks that every selector in the theme matches something on some screen, and lists buttons under 40px.
- `python3 sim/sheet.py <dir> <light|dark> <out.png>` puts them on one contact sheet.
- `node sim/allpages-scroll.mjs material-for-tine.css <out.png>` measures All pages: which element scrolls, where the sort bar and journals toggle sit, and whether a tap on the toggle works.

`NAVBOTTOM=1` turns on Tine's "Navigation buttons at the bottom" and reloads; that reload is sometimes slow, so a timeout there is worth a second run before suspecting the theme.

### Palette

`tools/palette.mjs` needs bundling under Node:

```bash
cd tools && npm install
npx esbuild palette.mjs --bundle --platform=node --format=esm --outfile=/tmp/palette.mjs
node /tmp/palette.mjs '#c88800'
```

## Before a pull request

- Edit `material-for-tine.css`, run `python3 tools/compact.py`, and commit both files.
- Run the two checks above, and look at the changed screens in light and dark.
- Say in the pull request which Tine version you tested with, and whether you saw it on a real phone.
