"""Lays out the pages that Quarto has rendered in the full-width design.

Quarto runs this by itself after `quarto render` (post-render in _quarto.yml). It needs
Python 3.9 or later with Beautiful Soup:  python3 -m pip install beautifulsoup4

It reads the pages in _site/ and writes the finished site to ../docs/site2/. After a render
of one page it redoes only the module that page belongs to; `--all` redoes everything."""
import glob, html, json, os, re, shutil, subprocess, sys, tempfile
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
try:
    import bs4  # noqa: F401
except ImportError:
    sys.exit("The page design needs Beautiful Soup. Install it once with:\n    " + (sys.executable or "python3") + " -m pip install beautifulsoup4\nthen render again.")
from blocks import B, Module, inner
from layout import layout

PROJECT = os.path.dirname(HERE)
RAW = os.path.join(PROJECT, "_site")
OUT = os.path.normpath(os.path.join(PROJECT, "..", "docs", "site2"))
SOURCE = "https://github.com/atpinto/RM1/"
KATEX = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/"
read = lambda f: open(f, encoding="utf-8").read()


def write(f, text):
    os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f, "w", encoding="utf-8") as h:
        h.write(text)


# ---- the lecturer editor (see rm1-editor/README.md) ----------------------------------
# rm1-editor/site2.mjs tags the passages that can be edited; the tags go through the layout
# with the text. Without Node or its one package, the pages are built without the editor.
MARKED = None


def mark_passages():
    global MARKED
    tool = os.path.join(PROJECT, "..", "rm1-editor")
    if not (shutil.which("node") and os.path.isdir(os.path.join(tool, "node_modules", "parse5"))):
        print("  Lecturer editor left out. To include it, install Node, run\n"
              "      npm ci --prefix rm1-editor\n  in the RM1 folder, then python3 _design/redesign.py --all")
        return
    out = tempfile.mkdtemp(prefix="rm1-marked-")
    env = dict(os.environ)
    if not shutil.which("pandoc"):                          # Quarto has one
        q = os.environ.get("QUARTO_BIN_PATH") or os.path.dirname(os.path.realpath(shutil.which("quarto") or ""))
        env["PATH"] = os.pathsep.join([env.get("PATH", "")] + [os.path.dirname(x) for x in glob.glob(os.path.join(q, "tools", "**", "pandoc*"), recursive=True) if os.path.isfile(x)])
    r = subprocess.run(["node", os.path.join(tool, "site2.mjs"), "mark", RAW, out], cwd=os.path.join(PROJECT, ".."), env=env)
    if r.returncode:
        sys.exit("The lecturer editor could not read the pages (see above).")
    MARKED = out


def raw_page(path):
    """a page as Quarto made it, with the editor's tags if there are any"""
    f = os.path.join(MARKED, os.path.relpath(path, RAW)) if MARKED else ""
    return read(f if f and os.path.exists(f) else path)


def attach_editor(page, rel, root):
    """keeps the passages that are on the finished page and adds the editor's data"""
    f = os.path.join(MARKED, rel[:-4] + "json") if MARKED else ""
    if not os.path.exists(f):
        return re.sub(r'<span data-rm-edit="\d+">', "<span>", page) if MARKED else page
    data, new = json.loads(read(f)), {}
    for i in re.findall(r'data-rm-edit="(\d+)"', page):
        new.setdefault(int(i), len(new))
    order = sorted(new)                                    # in the order of the source
    new = {i: k for k, i in enumerate(order)}
    data["blocks"] = [dict(data["blocks"][i], i=new[i]) for i in order]
    page = re.sub(r'data-rm-edit="(\d+)"', lambda m: f'data-rm-edit="{new[int(m[1])]}"', page)
    tail = ('<script id="rm1-data" type="application/json">' + json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
            + f'</script><script src="{root}editor/editor.js"></script>\n</body>')
    page = page.replace("</footer>", ' <a class="rm1-lecturer" href="#edit">Lecturer editor</a></footer>', 1)
    return page[:page.rindex("</body>")] + tail + page[page.rindex("</body>") + 7:]


# ---- the site's structure, from the sidebar in _quarto.yml --------------------------
def structure():
    y = read(os.path.join(PROJECT, "_quarto.yml"))
    mods = []
    for t, d in re.findall(r'- section: "([^"]+)"\s+href: modules/([\w-]+)/index\.qmd', y):
        n = re.match(r"(\d+)\.\s*", t)
        pages = re.findall(r'text: "([\d.]+?)\.? ([^"]+)"\s+href: modules/%s/([\w-]+)\.qmd' % d, y)
        mods.append(dict(dir=d, n=int(n[1]) if n else 0, name=t[n.end():] if n else t,
                         pages=[dict(no=a, title=b, page=p) for a, b, p in pages]))
    return mods


SHORT = json.loads(read(os.path.join(HERE, "short-names.json")))
MODS = structure()


# ---- in-browser R exercises, from the {webr} cells of the .qmd files -----------------
def exercises(folder):
    ex, setups, packages = {}, [], []
    for f in sorted(glob.glob(os.path.join(folder, "_*.qmd"))):
        q = read(f)
        for k in re.findall(r"```\{webr\}\n(.*?)```", q, re.S):
            o = dict(re.findall(r"#\|\s*([\w-]+):\s*(.*)", k))
            body = re.sub(r"(?m)^#\|.*\n", "", k).rstrip()
            if o.get("setup") == "true":
                g = o.get("exercise")
                setups.append(([x.strip() for x in g.strip("[]").split(",")] if g else None, body))
            elif "exercise" in o:
                ex.setdefault(o["exercise"], dict(code="", check="", sol="", note="", hint=""))["check" if o.get("check") == "true" else "code"] = body
        for kind, k, body in re.findall(r'::: \{\.(solution|hint) exercise="([\w-]+)"\}\n(.*?)\n:::', q, re.S):
            e = ex.setdefault(k, dict(code="", check="", sol="", note="", hint=""))
            if kind == "hint":
                e["hint"] = body.strip()
            else:
                e["sol"] = "\n".join(re.findall(r"```\w*\s*\n(.*?)```", body, re.S)).rstrip() or body.strip()
                e["note"] = re.sub(r"```\w*\s*\n.*?```", "", body, flags=re.S).strip() if "```" in body else ""
    page = os.path.join(folder, "exercises.qmd")
    if os.path.exists(page):
        m = re.search(r"^webr:\s*\n\s+packages:\s*\[([^\]]*)\]", read(page), re.M)
        packages = [p.strip(" '\"") for p in m[1].split(",") if p.strip()] if m else []
    setup = {k: "\n".join(b for g, b in setups if not g or k in g) for k in ex}
    return dict(ex=ex, setup=setup, live="\n".join(b for g, b in setups if not g), packages=packages)


# ---- pieces of the page --------------------------------------------------------------
def drawer(root, here):
    li = lambda m: '<li><a href="%smodules/%s/index.html"%s><b>%s</b><span>%s</span></a></li>' % (root, m["dir"], ' class="on"' if m["dir"] == here else "", m["n"] or "", m["name"])
    extra = "".join(li(m) for m in MODS if not m["n"])
    return ('<dialog class="draw" id="dlg" aria-label="All modules"><header><strong>Regression Modelling for Biostatistics 1</strong><button id="shut">Close</button></header>'
            '<div class="find"><label for="find">Search the notes</label><input type="search" id="find" autocomplete="off"><div id="found" aria-live="polite"></div></div>'
            '<ol id="mods"><li><a href="%sindex.html"%s><b></b><span>Unit home</span></a></li>%s<li class="more"><strong>Extra material</strong></li>%s</ol></dialog>'
            % (root, "" if here else ' class="on"', "".join(li(m) for m in MODS if m["n"]), extra))


def shell(title, main, root, mod=None, page="", nav="", css=(), data=None, foot=""):
    """a finished page: bar, drawer, content, footer and only the scripts this page uses"""
    widgets = "data-w=" in main or 'id="hero"' in main or 'class="weeks' in main
    js = ["lib.js"] + (["data.js", "data2.js", "widgets9.js", "widgets2.js"] if widgets else [])
    if 'class="ex' in main:
        js.append("rlive.js")
    js.append("app.js")
    d = root + "design/"
    key = "home" if not mod else str(mod["n"])
    live = ("<script>const RX=" + json.dumps(data, ensure_ascii=False).replace("</", "<\\/") + ";</script>\n") if data else ""
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>{html.escape(html.unescape(re.sub("<[^>]+>", "", title)))}</title>
<meta name="generator" content="Quarto, RM1 design">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="{root}images/favicon.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono&family=IBM+Plex+Sans:wght@400;500;600&family=Spectral:wght@500;600&display=swap">
<link rel="stylesheet" href="{KATEX}katex.min.css">{"".join(f'<link rel="stylesheet" href="{x}">' for x in sorted(css))}<link rel="stylesheet" href="{d}style.css"></head>
<body data-root="{root}" data-n="{key}" data-page="{page}">
<div class="bar pad"><a class="logo" href="{root}index.html" aria-label="Unit home"><img src="{root}images/bca-logo.png" width="440" height="435" alt="Biostatistics Collaboration of Australia"></a><button class="menu" id="menu"><i></i>Modules</button><nav aria-label="Sections in this module">{nav}</nav><div class="seg" id="lang" role="group" aria-label="Software"><button data-k="r" aria-pressed="true">R</button><button data-k="stata" aria-pressed="false">Stata</button></div></div>
{drawer(root, mod["dir"] if mod else "")}
<dialog class="pop" id="zoom" aria-label="Enlarged figure"><header><strong>Figure</strong><button data-close>Close</button></header><div class="pb"></div></dialog>
<main>
{main}
</main>
<footer class="pad">{foot}</footer>
<script src="{KATEX}katex.min.js"></script><script src="{KATEX}contrib/auto-render.min.js"></script>
{live}{"".join(f'<script src="{d}{x}"></script>' for x in js)}
</body></html>
'''


def hero(m, title, pic):
    """the band that opens a module; pic is the .opening-picture block of index.qmd"""
    if not pic:
        return f'<header class="hero pad"><div class="top"><h1>{title}</h1></div></header>'
    modes = [x.split(":", 1) for x in (pic.get("data-modes") or pic.get("modes") or "").split("|") if ":" in x]
    alt = html.escape(pic.get("alt") or pic.get("data-alt") or "", quote=True)
    seg = '<div class="seg" id="herom">' + "".join('<button aria-pressed="%s" data-m="%s">%s</button>' % ("false" if i else "true", k.strip(), t.strip()) for i, (k, t) in enumerate(modes)) + "</div>" if modes else ""
    return (f'<header class="hero pad"><div class="top"><h1>{title}</h1><div>{inner(pic)}</div></div><canvas id="hero" role="img" aria-label="{alt}"></canvas>'
            f'<div class="btns under"><div class="read-out" id="heroo" aria-live="polite"></div>{seg}</div></header>')


def plan(main, m):
    ob, act = main.select_one(".plan-objectives"), ""
    ob.find("h2").extract()
    for tr in main.select(".plan-activities tbody tr"):
        td = tr.find_all("td")
        a = td[2].find("a")
        act += '<li><label><input type="checkbox"><span>%s%s</span>%s</label></li>' % (inner(td[1]), "" if a or not td[2].get_text(strip=True) else " (%s)" % td[2].get_text(strip=True), '<a href="%s">%s</a>' % (a["href"], a.get_text(strip=True)) if a else "")
    for o in ob.find_all("ol"):
        o["class"] = "obj"
    for p in ob.find_all("p"):
        if p.get_text(strip=True) == "By the end of this week you should be able to:":
            p.decompose()
    note = main.select_one(".column-margin")
    return ('<div class="plan pad"><div><h2>By the end of this %s</h2>%s</div><div><h2>%s</h2><ul class="steps" data-steps="%s">%s</ul>%s</div></div>'
            % ("week" if m["n"] else "module", inner(ob), "This week’s activities" if m["n"] else "Activities", m["dir"], act, '<div class="note book">%s</div>' % inner(note) if note else ""))


def links(m, page=None):
    where = f'blob/main/site2/modules/{m["dir"]}/_{page}.qmd' if page else f'tree/main/site2/modules/{m["dir"]}'
    return f'<div class="get"><a class="btn nx" href="index.pdf">Download the notes (PDF)</a><a class="btn nx" href="{SOURCE}{where}">Quarto source</a></div>'


def pager(a, b):
    f = lambda x, k, t: f'<a class="{k}" href="{x[0]}"><small>{t}</small>{x[1]}</a>' if x else "<span></span>"
    return f'<nav class="pager" aria-label="Previous and next page">{f(a, "pv", "Previous")}{f(b, "nt", "Next")}</nav>'


# ---- a module: overview page and one page per section --------------------------------
def content(path):
    return B(raw_page(path)).select_one("main#quarto-document-content")


def module(m, foot):
    folder, raw = f'modules/{m["dir"]}/', os.path.join(RAW, "modules", m["dir"])
    pages = [p for p in m["pages"] if os.path.exists(os.path.join(raw, p["page"] + ".html"))]
    if not os.path.exists(os.path.join(raw, "index.html")):
        return
    # solutions are drafts until released: shown when Quarto has rendered them
    if os.path.exists(os.path.join(raw, "solutions.html")) and content(os.path.join(raw, "solutions.html")):
        pages.append(dict(no="", title="Solutions", page="solutions"))
    M = Module(m["n"], raw, exercises(os.path.join(PROJECT, folder)), PROJECT)
    short = SHORT.get(m["dir"], {})
    name = lambda p: short.get(p["page"]) or ("Exercises" if p["page"] == "exercises" else p["title"])
    nav = lambda at: "".join('<a href="%s.html"%s>%s</a>' % (k, ' class="on" aria-current="page"' if k == at else "", t)
                             for k, t in [("index", "Overview")] + [(p["page"], (p["no"] + " " + name(p)).strip()) for p in pages])
    main = M.clean(content(os.path.join(raw, "index.html")))
    title = inner(B(raw_page(os.path.join(raw, "index.html"))).select_one("h1.title"))
    i = MODS.index(m)
    label = lambda x: (f'Module {x["n"]}: ' if x["n"] else "") + x["name"]
    before = (f'../{MODS[i-1]["dir"]}/index.html', label(MODS[i-1])) if i else ("../../index.html", "Unit home")
    after = (f'../{MODS[i+1]["dir"]}/index.html', label(MODS[i+1])) if i + 1 < len(MODS) else ("../../index.html", "Unit home")
    seq = [("index.html", label(m))] + [(p["page"] + ".html", (p["no"] + " " + p["title"]).strip()) for p in pages]
    # overview
    old = next((str(s) for s in main.find_all("script") if "var moved" in s.get_text()), "")
    body = (hero(m, title, main.select_one(".opening-picture")) + plan(main, m) + '<div class="toc pad"><h2>The notes for this %s</h2><div class="cards">' % ("week" if m["n"] else "module")
            + "".join(f'<a href="{p["page"]}.html"><b>{p["no"]}</b>{p["title"]}</a>' for p in pages) + f'</div>{links(m)}</div><div class="pad">{pager(before, seq[1] if len(seq) > 1 else after)}</div>' + old)
    pop = lambda h: "".join(f'<dialog class="pop" id="{k}"><header><strong>{t}</strong><button data-close>Close</button></header><div class="pb">{b}</div></dialog>'
                            for k, (t, b) in M.dlg.items() if f'data-dlg="{k}"' in h)
    done = {"index": (title, body + pop(body), None)}
    # sections
    for j, p in enumerate(pages):
        M.dlg = {}
        rows = layout(M.section(content(os.path.join(raw, p["page"] + ".html"))))
        k = M.key
        body = (f'<section class="s pad" id="{p["page"]}"><div class="crumb"><a href="index.html">{label(m)}</a>{links(m, p["page"] if p["no"] else None)}</div>'
                f'<div class="sh{"" if k else " one"}"><h2><small>{p["no"]}</small>{p["title"]}</h2>' + (f'<div class="key">{k}</div>' if k else "") + f'</div>{rows}'
                + pager(seq[j], seq[j + 2] if j + 2 < len(seq) else after) + "</section>")
        data = None
        if 'class="ex' in body:
            E = M.EX
            data = dict(packages=E["packages"], live=E["live"], ex={x: dict(setup=E["setup"][x], check=e["check"]) for x, e in E["ex"].items()})
        done[p["page"]] = ((p["no"] + " " + p["title"]).strip(), body + pop(body), data)

    # figure numbers in the links to figures: the numbers run through the module
    def number(a):
        f = M.figs.get(a[1])
        return f'<a class="quarto-xref" href="#{a[1]}">{f[0]} {str(m["n"]) + "." if m["n"] else ""}{f[1]}</a>' if f else a[0]
    for k, (t, body, data) in done.items():
        body = re.sub(r'<a class="quarto-xref"[^>]*href="#([\w-]+)"[^>]*>.*?</a>', number, body, flags=re.S)
        write(os.path.join(OUT, folder, k + ".html"), attach_editor(shell(t + " | RM1", body, "../../", m, k, nav(k), M.css, data, foot), folder + k + ".html", "../../"))
    print(f'  {m["dir"]}: {len(done)} pages, {M.nf} figures, {getattr(M, "q", 0)} quick-check questions')


# ---- home page -----------------------------------------------------------------------
def home(foot):
    M = Module(0, RAW, dict(ex={}, setup={}, live="", packages=[]), PROJECT)
    main = content(os.path.join(RAW, "index.html"))
    banner = main.select_one("figure.rm1-banner picture").extract()
    main = M.clean(main)
    f = main.select_one("figure.rm1-banner")
    f and f.decompose()
    weeks = ""
    for tr in main.select("#modules > table tbody tr"):
        n, t, about = tr.find_all("td")
        a = t.find("a")
        weeks += f'<a href="{a["href"]}"><canvas data-n="{n.get_text(strip=True)}" aria-hidden="true"></canvas><strong>{n.get_text(strip=True)}. {inner(a)}</strong><span>{inner(about)}</span></a>'
    main.select_one("#modules > table").decompose()
    col = "".join(f"<div>{inner(M.tables(s))}</div>" for s in main.select("section.level2") if s.get("id") != "modules")
    body = f'<header class="mast"><h1>{banner}</h1></header><div class="weeks pad">{weeks}</div><div class="pad about row r3">{col}</div>'
    write(os.path.join(OUT, "index.html"), attach_editor(shell("Regression Modelling for Biostatistics 1", body, "", foot=foot), "index.html", ""))


def raw_pages():
    """the pages Quarto made, except drafts (which it leaves empty)"""
    for f in glob.glob(os.path.join(RAW, "**", "*.html"), recursive=True):
        if "site_libs" not in f and 'id="quarto-document-content"' in read(f):
            yield os.path.relpath(f, RAW).replace(os.sep, "/")


def copy_files(pages):
    """figures, PDFs, videos, scripts and stand-alone pages: copied as they are"""
    keep = set(pages)
    drafts = {os.path.dirname(f) for f in glob.glob(os.path.join(RAW, "modules", "*", "solutions.html")) if os.path.relpath(f, RAW).replace(os.sep, "/") not in pages}
    for d, _, names in os.walk(RAW):
        rel = os.path.relpath(d, RAW)
        if rel.split(os.sep)[0] == "site_libs" or any(d.startswith(os.path.join(x, "solutions_files")) for x in drafts):
            continue
        for n in names:
            r = os.path.normpath(os.path.join(rel, n)).replace(os.sep, "/")
            a, b = os.path.join(d, n), os.path.join(OUT, r)
            if r in pages or r == "quiz.css" or (n == "solutions.html" and d in drafts):
                continue
            keep.add(r)
            if not os.path.exists(b) or os.path.getmtime(a) > os.path.getmtime(b) or os.path.getsize(a) != os.path.getsize(b):
                os.makedirs(os.path.dirname(b), exist_ok=True)
                shutil.copy2(a, b)
    for d, _, names in os.walk(OUT, topdown=False):         # files that are no longer part of the site
        for n in names:
            if os.path.relpath(os.path.join(d, n), OUT).replace(os.sep, "/") not in keep:
                os.remove(os.path.join(d, n))
        if not os.listdir(d):
            os.rmdir(d)


def run():
    pages = set(raw_pages())
    if not pages:
        sys.exit("Nothing in _site yet: run `quarto render` first.")
    copy_files(pages)
    old = lambda r: "--all" in sys.argv or not os.path.exists(os.path.join(OUT, r)) or os.path.getmtime(os.path.join(RAW, r)) > os.path.getmtime(os.path.join(OUT, r))
    fresh = {r for r in pages if old(r)}
    if any(os.path.getmtime(f) > os.path.getmtime(os.path.join(OUT, "index.html")) for f in glob.glob(os.path.join(HERE, "*")) + [os.path.join(PROJECT, "_quarto.yml")] if os.path.isfile(f)) if os.path.exists(os.path.join(OUT, "index.html")) else True:
        fresh = pages                                       # the design or the menu has changed
    print("Laying out the pages in docs/site2")
    mark_passages()
    raw = B(read(os.path.join(RAW, "index.html"))).select_one(".rm1-credits")
    foot = inner(raw) if raw else "Regression Modelling for Biostatistics 1"
    if "index.html" in fresh:
        home(foot)
    for m in MODS:
        if any(x.startswith(f'modules/{m["dir"]}/') for x in fresh):
            module(m, foot)
    left = [r for r in pages if not os.path.exists(os.path.join(OUT, r))]
    if left:
        print("  not in the menu of _quarto.yml, so not in the site:", *sorted(left))
    if MARKED:
        shutil.rmtree(MARKED, ignore_errors=True)


run()
