#!/usr/bin/env python3
"""Write material-for-tine.compact.css: the theme without comments, for pasting on the phone."""
import pathlib, re, sys

# Text copied on Android can lose everything after 100,000 characters, without a word:
# the end of the theme then goes missing on the phone. Stay below that.
LIMIT = 100_000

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
# Everything outside quotes: no spaces where CSS doesn't need them.
parts = re.split(r'("[^"]*")', s)
for i in range(0, len(parts), 2):
    parts[i] = re.sub(r"([:,;])[ \t]+", r"\1", re.sub(r" > ", ">", parts[i]))
s = "".join(parts)
# The theme's own names (--md-*, --mt-*) become --m0, --m1, ... in order of appearance.
names = {}
s = re.sub(r"--m[dt]-[\w-]+", lambda m: names.setdefault(m[0], f"--m{len(names)}"), s)
s = "/* Material for Tine: phone CSS (Tine 0.10 beta) */\n" + s + "\n"
if len(s) >= LIMIT:
    sys.exit(f"compact.py: {len(s):,} characters, but a paste on Android can stop at {LIMIT:,}: nothing written")
(root / "material-for-tine.compact.css").write_text(s)
print(f"{len(s):,} characters (limit {LIMIT:,})")
