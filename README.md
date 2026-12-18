# Material for Tine (Android)

[![CI](https://github.com/CR0CKER/material-for-tine/actions/workflows/ci.yml/badge.svg)](https://github.com/CR0CKER/material-for-tine/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/github/license/CR0CKER/material-for-tine)](LICENSE)

A Material 3 look for [Tine](https://github.com/martinkoutecky/tine), the Logseq-compatible outliner, on Android phones. It moves Tine's controls within thumb reach: a navigation bar at the bottom, a search button above it, and the sidebars as bottom sheets. The colours are GNOME Adwaita's neutral greys with your own accent colour, in light and dark.

It is a single CSS file that you paste into Tine's settings. No app to install, no permissions, and it changes nothing in your notes.

<p>
<img width="24%" alt="A page with the navigation bar and the Search button" src="https://github.com/user-attachments/assets/7cafde0b-5bc9-46b5-bd96-4e134fae5c36" />
<img width="24%" alt="The Menu sheet with Favorites, Recent and Pages" src="https://github.com/user-attachments/assets/79833646-f799-4f74-b1e2-94e74ff4fac6" />
<img width="24%" alt="Settings as a full-screen dialog" src="https://github.com/user-attachments/assets/a03590bf-b3e5-4810-af7f-3fad56cb88d6" />
<img width="24%" alt="Search, full screen with recent pages" src="https://github.com/user-attachments/assets/955061a9-bc83-4a9b-b30d-9acfe4d03da1" />
</p>

## Features

- **Navigation bar** with Journals · Calendar · Panel · Menu, and Search as a round button above it. The top bar is gone.
- **Menu and Panel as bottom sheets:** Tine's left drawer (graph picker, Settings, Favorites, Recent, Pages) and its right sidebar open from the bottom edge. Drag them up to fill the screen.
- **Material 3 components:** date pickers, switches, chips, snackbars, menus, a full-screen search and a full-screen Settings dialog, with 48px touch targets throughout.
- **Page header** as a small app bar: the title, a star and a ⋮ menu at the right edge.
- **All pages** as a list with a search bar and sort buttons. The sort bar stays at the top while you scroll.
- **Colours:** neutral greys with Tine's accent colour (blue unless you pick another), in light and dark, following Tine's own light/dark setting.
- **Roboto**, Android's system font, at Material 3 sizes.
- On a tablet, or a phone held sideways (640px wide and up), Tine keeps its own sidebar and top bar, with the theme's colours and components.

## Requirements

- **Tine Beta 0.10.0-beta.2** on Android (`page.tine.beta`, from the APK on [Tine's releases page](https://github.com/martinkoutecky/tine/releases)). It isn't built for the Play Store version (0.9.3): its layout differs.
- A recent **Android System WebView**. Two details need CSS anchor positioning (Chrome 125 and later): the journals toggle staying in All pages' sort bar, and the place of the Table button. On an older WebView, Tine's own arrangement stays for those two.

## Install

1. In Tine, open **Settings → Appearance** and set **Color scheme** to **Default**. Gallery themes paint over some of the theme's colours.
2. On the same page, turn on **Navigation buttons at the bottom**. Without it, Tine's top bar stays.
3. Open [`material-for-tine.compact.css`](material-for-tine.compact.css) on GitHub, tap **Raw**, then select all of the text and copy it.
4. In Tine, open **Settings → Appearance → Custom CSS → Edit global CSS**, paste, and save.

Use **Edit global CSS**, not "Edit graph CSS". Global CSS stays on the phone. Graph CSS (`logseq/custom.css`) syncs with your notes, and Tine and Logseq on your computer would read it too.

The theme only applies on touch screens (`pointer: coarse`), so the same CSS does nothing on a computer with a mouse.

## Update

Repeat steps 3 and 4 with the new file, replacing everything in Edit global CSS. Tine updates can rename the classes the theme relies on: if something looks wrong after a Tine update, check [the issues](https://github.com/CR0CKER/material-for-tine/issues) or open one.

## Remove

Empty **Edit global CSS** and save. If the theme gets in your way, the **Disable custom CSS** switch on the same page turns all custom CSS off until Tine restarts.

## Changing the accent colour

Pick a colour in **Settings → Appearance → Accent color**. Two of Android's preset colours are mapped to tuned shades: **Yellow** gives the yellow of [Adwaita for Tine](https://github.com/CR0CKER/adwaita-for-tine) (`#c88800`), and **Green** a green close to Tine's logo (`#23a679`). Any other colour is used as picked. **Reset** brings back Tine's blue.

To change the greys as well, edit the `--md-*` values at the top of `material-for-tine.css` (one block for light, one for dark), then run `python3 tools/compact.py` to write the compact file.

## What works differently

- **No Back or Forward buttons.** Use Android's back gesture. Toggle theme is in Settings → Appearance, and Share is in the page's ⋮ menu.
- **Closing the sheets:** tap above the sheet, use the back gesture, or swipe sideways. Dragging a sheet down doesn't close it; Tine doesn't support that yet ([martinkoutecky/tine#1124](https://github.com/martinkoutecky/tine/issues/1124)).
- **Hidden:** the workspace switcher, open tabs, Namespaces, the New page button (search creates pages) and the floating "?" (Help is in Settings → Help & diagnostics).
- **All pages** draws every row instead of only the visible ones, so the page itself can scroll. On very large graphs this may make All pages slower to open.

## Known limits

- **No dynamic colour (Material You):** CSS can't read your wallpaper colours.
- **Android draws** the status bar, the navigation bar and the system pickers, so the theme can't style them.
- **English labels:** the bar's labels (Journals, Calendar, Panel, Menu), "Pages" and All pages' "Name" are English in every language.
- **Animations:** the sheets don't follow Android's "Remove animations" setting yet.
- **Tested on a Pixel 8a running Android 17.** Reports from other phones are welcome.

## Contributing

Bug reports and suggestions are welcome as [issues](https://github.com/CR0CKER/material-for-tine/issues). Please include your Tine version, your Android version, your phone model and a screenshot.

To change the theme, edit `material-for-tine.css` (it has comments), run `python3 tools/compact.py`, and check the result. [`docs/development.md`](docs/development.md) explains the simulator and the two checks that should pass before a pull request.

## Licence

[MIT](LICENSE), except the files in `sim/tine-worktree/`. Those are copied from Tine or patch it, so they stay under Tine's licence, AGPL-3.0-only.

Material for Tine is a community theme. It isn't affiliated with Tine, Google (Material Design) or the GNOME Project (Adwaita).
