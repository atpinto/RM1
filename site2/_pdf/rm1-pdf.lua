-- rm1-pdf.lua: turns a module page into printable notes (Typst PDF).
-- Used only by the `typst` format of module pages (see their front matter).
--
--  * R/Stata tabs      -> both shown, one after the other, with a label
--  * quick checks      -> questions numbered Q1, Q2, ... with options (a), (b), ...;
--                         answers + explanations collected at the end of the PDF
--  * embedded videos, iframes, <video> -> a box with the link ({{< video >}} shortcodes
--                         are resolved after this filter and print as a plain link)
--  * widgets (.try-it), derivation animations (.deriv-link) -> a link to the web page
--  * concept videos and interactive boxes -> a link; "How to say it" -> printed
--  * key ideas, margin notes, online-only notes -> shaded boxes
--  * other raw HTML (scripts, styles, pop-ups) -> dropped

local stringify = pandoc.utils.stringify
local SITE = "https://atpinto.github.io/RM1/site2/"

-- URL of this page on the live site, e.g. .../modules/01-simple-linear-regression/
local function page_dir()
  local input = quarto.doc.input_file or ""
  local root = (quarto.project and quarto.project.directory) or ""
  local rel = input:sub(#root + 2):gsub("[^/]*$", "")
  return SITE .. rel
end
local PAGE = page_dir()

local function absolute(url)
  if url:match("^https?:") then return url end
  return PAGE .. url
end

local function box(blocks, fill, stroke)
  local out = { pandoc.RawBlock("typst", string.format(
    "#block(width: 100%%, fill: %s, stroke: %s, inset: 8pt, radius: 4pt, breakable: true)[", fill, stroke)) }
  for _, b in ipairs(blocks) do out[#out + 1] = b end
  out[#out + 1] = pandoc.RawBlock("typst", "]")
  return out
end

local function link_para(label, url, text)
  return pandoc.Para({ pandoc.Strong(label), pandoc.Space(),
    pandoc.Link(text or url, url) })
end

-- iframes (Canvas Studio videos, learnr tutorials) and embedded YouTube videos
local function online_block(src, title)
  local yt = src:match("youtube%.com/embed/([%w_-]+)")
  if yt then
    return box({ link_para("Video (online):", "https://www.youtube.com/watch?v=" .. yt) },
      "rgb(\"#f3f5ee\")", "none")
  end
  local label = "Online only:"
  if src:match("instructuremedia") or src:match("youtube") or src:match("vimeo") or src:match("%.mp4$") then
    label = "Video (online):"
  elseif src:match("shinyapps") then
    label = "Interactive R exercises (online):"
  end
  local blocks = {}
  if title and title ~= "" then
    blocks[1] = pandoc.Para({ pandoc.Strong(label), pandoc.Space(), pandoc.Str(title) })
    blocks[2] = pandoc.Para({ pandoc.Link(src, src) })
  else
    blocks[1] = link_para(label, src)
  end
  return box(blocks, "rgb(\"#f3f5ee\")", "none")
end

local function raw_html(el)
  if el.format ~= "html" then return nil end
  local src = el.text:match('<iframe[^>]-src="([^"]+)"')
  if src then
    return online_block(src, el.text:match('<iframe[^>]-title="([^"]+)"'))
  end
  -- self-hosted videos (<video src="videos/x.mp4">; keep src on the <video> tag,
  -- because pandoc splits <source>/<track> children into separate raw blocks)
  if el.text:match("<video") then
    local vsrc = el.text:match('<video[^>]-src="([^"]+)"')
    if vsrc then
      return online_block(absolute(vsrc), el.text:match('<video[^>]-title="([^"]+)"'))
    end
    return {}
  end
  return {}
end

-- quick checks: number questions and pull answer keys out
local qn, current, keys = 0, 0, {}

local function is_question(para)
  local first = para.content[1]
  if not first or first.t ~= "Strong" then return false end
  local s = stringify(first)
  return s == "Q." or s:match("^%d+%.$") ~= nil
end

local function quick_check(div)
  local blocks = pandoc.List()
  for _, b in ipairs(div.content) do
    if b.t == "Para" and is_question(b) then
      qn = qn + 1; current = qn
      b.content[1] = pandoc.Strong("Q" .. qn .. ".")
      blocks:insert(b)
    elseif b.t == "Div" and b.classes:includes("rm1-key") then
      keys[#keys + 1] = { n = current, content = b.content }
    elseif b.t == "Div" and b.classes:includes("rm1-print-mcq") then
      for _, c in ipairs(b.content) do blocks:insert(c) end
    else
      blocks:insert(b)
    end
  end
  div.content = blocks
  return div
end

local function div_filter(div)
  local cls = div.classes
  -- the picture that opens a module works only on the web page
  if cls:includes("opening-picture") then return {} end
  if cls:includes("concept-video") then
    return box({ link_para("Short video (online):", "https://atpinto.github.io/RM1/site2/videos/" ..
      (div.attributes.name or "") .. ".mp4", div.attributes.title) }, "rgb(\"#f3f5ee\")", "none")
  end
  if cls:includes("interactive") then
    return box({ link_para("Try it (online):", PAGE, div.attributes.title or "interactive explorer") },
      "rgb(\"#f3f5ee\")", "none")
  end
  if cls:includes("say-it") then
    local out = { pandoc.Para({ pandoc.Strong("How to say it") }) }
    for _, b in ipairs(div.content) do out[#out + 1] = b end
    return box(out, "rgb(\"#eef1e6\")", "none")
  end
  if cls:includes("try-it") then
    local head = div.content[1]
    local id = (head and head.t == "Header" and head.identifier ~= "") and ("#" .. head.identifier) or ""
    return { head, table.unpack(box({ pandoc.Para({
      pandoc.Str("This activity is an interactive widget that only works on the web page:"),
      pandoc.Space(), pandoc.Link(PAGE .. id, PAGE .. id) }) },
      "rgb(\"#f3f5ee\")", "none")) }
  end
  if cls:includes("deriv-link") then
    local url
    div:walk({ Link = function(l) url = url or l.target end })
    if url then
      return box({ link_para("Step-by-step derivation (animation, online):", absolute(url)) },
        "rgb(\"#f3f5ee\")", "none")
    end
    return {}
  end
  if cls:includes("key-idea") then
    return box(div.content, "rgb(\"#eef1e6\")", "(left: 3pt + rgb(\"#637238\"))")
  end
  if cls:includes("column-margin") then
    return box(div.content, "luma(246)", "(left: 2pt + luma(180))")
  end
  if cls:includes("rm1-online") then
    return box(div.content, "rgb(\"#f3f5ee\")", "none")
  end
  if cls:includes("rm1-print-num") then
    return div.content
  end
end

-- Callouts drawn as plain boxes: Quarto's own Typst callouts import the
-- fontawesome package from packages.typst.org, which would make the PDF
-- build need internet access.
local callout_colours = { tip = "#637238", note = "#0072B2", warning = "#D55E00",
                          important = "#c0392b", caution = "#D55E00" }
local function callout(c)
  local colour = callout_colours[c.type] or "#6c757d"
  local blocks = pandoc.List()
  if c.title then
    blocks:insert(pandoc.Para({ pandoc.Strong(quarto.utils.as_inlines(c.title)) }))
  end
  blocks:extend(quarto.utils.as_blocks(c.content))
  return box(blocks, "luma(250)", string.format("(left: 3pt + rgb(\"%s\"))", colour))
end

-- R/Stata tabs: every tab shown in turn under a bold label
local function tabset(ts)
  local out = pandoc.List()
  for _, tab in ipairs(ts.tabs) do
    out:insert(pandoc.Para({ pandoc.Strong(quarto.utils.as_inlines(tab.title)) }))
    out:extend(quarto.utils.as_blocks(tab.content))
  end
  return out
end

-- Links to a sibling sub-page (module 1: what-is-regression.qmd#frag): in the
-- PDF every sub-page is a section of the same document, with the file name as
-- its id, so point the link at the section (or the fragment) instead.
local function local_link(l)
  local page, frag = l.target:match("^([%w%-]+)%.[qh][mt][dm]l?(#?[%w%-]*)$")
  if page and page ~= "index" and page ~= "solutions" and not page:match("%-derivation$") then
    l.target = (frag ~= "" and frag) or ("#" .. page)
    return l
  end
end

local function pandoc_filter(doc)
  doc = doc:walk({ Link = local_link })
  -- inner pass: raw HTML/Typst and quick-check boxes, in document order
  doc = doc:walk({ RawBlock = function(el) return raw_html(el) end,
                   RawInline = function(el) if el.format == "html" then return {} end end })
  doc = doc:walk({ Div = function(div)
    if div.classes:includes("quick-check") then return quick_check(div) end
  end })
  doc = doc:walk({ Div = div_filter })

  -- answer key where dataset_modals() left #rm1-answer-key (or at the end)
  local key = pandoc.List()
  if #keys > 0 then
    key:insert(pandoc.Header(2, "Answers to the quick checks", pandoc.Attr("", { "unnumbered" })))
    for _, k in ipairs(keys) do
      local blocks = pandoc.List(k.content)
      if blocks[1] and blocks[1].t == "Para" then
        blocks[1].content:insert(1, pandoc.Space())
        blocks[1].content:insert(1, pandoc.Strong("Q" .. k.n .. "."))
      end
      key:extend(blocks)
    end
  end
  local placed = false
  doc = doc:walk({ Div = function(div)
    if div.identifier == "rm1-answer-key" then placed = true; return key end
  end })
  if not placed then doc.blocks:extend(key) end

  -- note at the top pointing to the web page
  doc.blocks:insert(1, pandoc.Div(box({ pandoc.Para({
    pandoc.Str("Printable version of the web page"), pandoc.Space(),
    pandoc.Link(PAGE, PAGE), pandoc.Str("."), pandoc.Space(),
    pandoc.Str("Videos, interactive widgets, practice exercises and quick-check feedback work only online; here the quick-check answers are at the end.") }) },
    "luma(246)", "none")))
  return doc
end

return { { Callout = callout, Tabset = tabset }, { Pandoc = pandoc_filter } }
