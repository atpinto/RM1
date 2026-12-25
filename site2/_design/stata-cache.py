"""Collect the Stata output printed on a rendered copy of the site into stata-output.json.

    python3 _design/stata-cache.py                (the last render of this site)
    python3 _design/stata-cache.py ../docs/site   (or another rendered copy)

_setup.R uses that file on a computer without Stata: a Stata chunk whose code is unchanged
shows its stored output; a chunk that is new or edited shows its code only. On a computer
with Stata the chunks are always run and this file is ignored.
Run this script again after a render with Stata to refresh the stored output."""
import sys, glob, json, os
from bs4 import BeautifulSoup
here = os.path.dirname(os.path.abspath(__file__))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "../_site")
out = os.path.join(here, "..", "stata-output.json")
store = json.load(open(out, encoding="utf-8")) if os.path.exists(out) else {}
for f in sorted(glob.glob(os.path.join(src, "modules/*/*.html"))):
    page = BeautifulSoup(open(f, encoding="utf-8").read(), "html.parser")
    for pre in page.select("pre.stata, pre[data-stata]"):
        lines = pre.get_text().rstrip("\n").split("\n")
        code = [l for l in lines if not l.startswith("##")]
        if len(code) == len(lines):       # output printed below the code, not in it?
            cell = pre.find_parent(class_="cell")
            below = cell.select(".cell-output pre") if cell else []
            if not below:
                continue                  # no output on this one
            for b in below:
                lines += ["## " + l for l in b.get_text().rstrip("\n").split("\n")]
        key = "\n".join(l.strip() for l in code if l.strip())
        store[key] = lines
json.dump(store, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(store), "Stata chunks with output in stata-output.json")
