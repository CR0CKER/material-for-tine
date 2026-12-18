#!/usr/bin/env python3
"""Write material-for-tine.compact.css: the theme without comments, for pasting on the phone."""
import pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
s = (root / "material-for-tine.css").read_text()
s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
s = "\n".join(l for l in (re.sub(r"\s+", " ", l).strip() for l in s.split("\n")) if l)
s = re.sub(r"\s*\{\s*", "{", s)
s = re.sub(r";\s*\n\s*", ";", s)
s = re.sub(r"\n\}", "}", s)
s = re.sub(r"\s*;\s*\}", "}", s)
# -webkit-mask is an alias of mask in Chromium: one copy of each icon is enough.
s = re.sub(r'-webkit-mask: (url\("[^"]*"\)[^;}]*);\s*mask: \1', r"-webkit-mask: \1", s)
(root / "material-for-tine.compact.css").write_text("/* Material for Tine: phone CSS (Tine 0.10 beta) */\n" + s + "\n")
