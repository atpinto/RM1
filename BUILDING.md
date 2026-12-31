# Building the course site

How the main site is written, rendered and published. Everything here is in the top folder of
the repository; the other two versions have their own folders (see [README.md](README.md)).
Live at <https://atpinto.github.io/RM1/>.

```
RM1/
  _quarto.yml          site config; the sidebar entries become the menus
  _setup.R             shared setup: data path, Stata path, figure theme, quiz helpers
  _run-me.R            finds the earlier code that each live R example needs
  index.qmd            unit home
  modules/NN-name/     index.qmd (overview page and the PDF), one page per section
                       (x.qmd) and its text (_x.qmd), exercises, solutions (drafts)
  videos/              the short concept videos, posters and captions
  editor/              the page side of the lecturer editor
  design/              style sheet and scripts of the design
  _design/             redesign.js, run by Quarto after rendering (see below)
  _pdf/                filter for the PDF notes
  stata-output.json    Stata output, for computers without Stata
  rm1-editor/          the publishing side of the lecturer editor
  docs/                the published sites (made by the render, not edited by hand)
```

## One-time setup

1. Quarto 1.10 or later, and R with the packages the pages load: ggplot2, knitr,
   rmarkdown, commonmark, htmltools, jsonlite, patchwork, car, multcomp, rms, boot,
   sandwich, lmtest, pROC, mfp, scales, mvtnorm, MASS.
2. If you have Stata, the Statamarkdown R package, and your Stata path in
   `stata_paths` in `_setup.R`.

## Render

```sh
quarto render                                        # the whole site
quarto render modules/09-logistic-regression/odds.qmd   # one page
```

Quarto builds plain pages in `_site`, then runs `_design/redesign.js`, which lays them out
and writes the finished site to `docs/`. Commit the sources and `docs/`, and GitHub
Pages serves it. The script runs on the JavaScript engine that comes with Quarto, so there is
nothing else to install. `quarto preview` shows the plain pages; to look at the finished ones on
your computer, open `docs/index.html` in a browser (only the search box and the live R
code need the web version).

The script removes from `docs/` whatever is missing from `_site`, so render the whole site once
before rendering single pages. It never touches `docs/material_2026/` or
`docs/alternative_format_2027/`.

In `_quarto.yml`, the paths under `render:` and `resources:` start with `/`. Without it, Quarto
also picks up the files with those names inside the other two versions.

`freeze: auto` skips a page whose own `.qmd` hasn't changed. It doesn't notice an edit to
a partial (`_odds.qmd`), so after editing one, render its page by name as above. For the
PDF, render the module's `index.qmd` too. To redo everything, delete `_freeze/` first.

After changing only `design/` or `_design/`, there is no need to run R again:
`quarto run _design/redesign.js --all` lays the pages out again from the last render (for
`design/`, copy the changed file to `_site/design/` first).

## Writing a page

Edit the text in the partials (`_odds.qmd`), in ordinary Quarto Markdown.
Figures, call-outs, tab sets, margin readings, quick checks (`quiz_mcq()`, `quiz_num()`),
`{webr}` exercises and derivations are written as in the existing pages. Five blocks belong to this design:

```markdown
::: {.concept-video name="three-scales" title="One chance, three scales"}
:::
```
plays `videos/three-scales.mp4`, with its poster (`.jpg`) and captions (`.vtt`).

```markdown
::: {.interactive widget="scales" title="Move the probability"}
:::
```
puts an interactive box there. Each `widget` is one `mount('scales', ...)` in
`design/widgets9.js` (Modules 9 and 10) or `design/widgets2.js` (the others). A box works
on any page of the module whose `START[n]` contains it.

```markdown
::: {.say-it}
**Write:** The odds of CHD were 1.64 times as high in men with arcus ...

**Not:** The risk of CHD was 1.64 times as high.
:::
```
prints a "How to say it" box. The numbers in these boxes are typed, not computed: check
them if the analysis changes.

```markdown
::: {.opening-picture alt="..." modes="crude: Compare the groups | adj: Compare at the same BMI"}
The text beside the title.
:::
```
in a module's `index.qmd` is the band at the top of the overview page.

````markdown
```{r}
#| run-me: true
#| code-fold: false
#| collapse: true
summary(lm.hers)
```
````
makes an R example live: readers edit it and press **Run me!**, and R runs in their browser
(webR). The output appears when they run it; the rendered output is shown only if R can't
start. For examples that take more than about 15 seconds (`rms`, `boot`, `car`), use
`#| run-me: slow`: their printed output stays on the page until the reader runs the code. It works in an R/Stata
tab set or on its own. The example can use objects made earlier on the page or in earlier
sections: `_run-me.R` finds the code that makes them and runs it first, out of sight. The
PDF is not affected.

Leave the option out of examples that call `lrm()`, `val.prob()` or `validate()`: the logistic
models in `rms` 8.1-1 crash in webR 0.6.0. `ols()` works.

Colour has one meaning in Modules 9 to 12: `[text]{.cp}` blue is probability, `{.co}`
orange is odds, `{.cl}` purple is log-odds, `{.cc}` raspberry is an event.

`_design/layout.js` decides the layout: text sits beside the figure, code or video that
follows it, long text without a figure runs in two columns, and wide things take the whole
width. The order of the blocks in the partial is the order on the page.

## Stata output

With Stata, the `{stata}` chunks are run. Without it, a chunk whose code is unchanged shows
the output stored in `stata-output.json`, and a new or edited chunk shows its code only.
To refresh the store after a render with Stata, run `quarto run _design/stata-cache.js`.

In `{stata}` chunks, write chunk options with Stata's comment character,
`*| collapse: true`, not `#|`.

## Releasing solutions

Each `solutions.qmd` has `draft: true`, so it is left out of the built site. Delete that
line and render the module again: a Solutions link appears in the strip at the top.

## Concept videos

23 videos of 30 to 45 seconds. The narration in Modules 1 to 10 was made with ElevenLabs
(voice: Lee), which the home page credits. Check that the ElevenLabs plan it was made on
allows the way the site is used.

## Lecturer editor

**Lecturer editor**, the button at the foot of every page, lets someone with write access to the
repository change text without opening Quarto. Click an outlined
passage, preview, save the draft, then **Publish changes**, which goes through the GitHub
workflow *Publish RM1 edits*. The workflow changes the `.qmd`, rebuilds the page and
the module's PDF, and publishes them. See `rm1-editor/README.md`.

The editor's data is put on each page by `_design/redesign.js`, with the files in
`rm1-editor/`. Without that folder the site is still built, but without the editor. After editing a `.qmd` by hand, render and push the
page as well: the editor refuses edits to a page whose source has changed since it was built.

Not editable there: code, figures, tables of activities, section titles (in `_quarto.yml`),
the titles of videos and interactive boxes, and the text inside the interactive boxes.

## Rounding

Results we write ourselves (prose, tables, inline `r` values, figure labels,
quick checks, solutions) are rounded to what the measurement supports. Raw
R/Stata output is left as printed. Helpers in `_setup.R`: `num(x, d)`,
`pval(p)`, `p_is(p)`.

- Blood pressure, glucose, cholesterol (mmHg, mg/dL) and birth weight (g):
  levels, means and predictions as whole numbers.
- Differences and slopes: about 2–3 significant figures, at most 1 decimal
  unless the value is small (a slope of 0.64 mmHg per year keeps 2).
- BMI, ages, percentages: 1 decimal.
- Odds ratios and their CIs: 2 decimals. Log-odds coefficients: 2 decimals
  (3 when small).
- p-values: "< 0.001", otherwise 3 decimals below 0.1 and 2 decimals above.
- Test statistics (t, F, chi-squared, LRT): 1 decimal (2 if below 10).
  AIC/BIC: 1 decimal. R²: 2 decimals or a whole-number percentage.
- AUC: 2 decimals; 3 only when comparing values that differ in the third.
- Worked arithmetic keeps enough digits for the steps to reproduce the answer.
- Quick-check tolerances accept the answer rounded as the question asks.

## PDF notes

Every module page (and the matrix extra) has a `typst` format, so it also renders a printable
`index.pdf` beside `index.html`. Every page of the module has a
"Download the notes (PDF)" button. Typst ships
with Quarto, so no LaTeX install is needed, and the build needs no internet
beyond the datasets.

For a new module, copy the `format:` block from the front matter of
`modules/01-simple-linear-regression/index.qmd` (it and `exercises.qmd` use
`live-html:` in place of `html:`, plus a `webr:` block and the quarto-live
include, because the practice exercises are webR chunks) (page-specific HTML options go
under `html:`, not at the top level, or they leak into the PDF).

What the PDF does with the interactive parts (`_pdf/rm1-pdf.lua`, plus the
`is_pdf()` branches in `_setup.R`):

- R/Stata tabs: both shown, one after the other. Stata output comes from
  Stata, or from `stata-output.json` on a computer without it.
- Code that only draws a figure (chunks labelled `fig-...`) is left out; the
  analysis code is kept.
- Quick checks: questions numbered Q1, Q2, ... with options (a), (b), ...; the
  answers and explanations are listed at the end.
- Videos, in-browser (webR) exercises, simulations, the drag-the-points widget and the
  derivation animations: a box with the link to the online version.
- Concept videos and "Try it" boxes: a link. "How to say it" boxes are printed.
- Dataset chips: the file name; the description and data dictionary are printed
  as an appendix.
- Callouts are printed open.

## Modules split into sub-pages

Every module (and the matrix extra) is split into one page per numbered
section. `index.qmd` is the landing page (objectives and activities panels
inside the text column, links to the sections) and still builds the PDF of the
whole module. Each section's text lives once, in a partial (`_<id>.qmd`), which
is included by the section's own page (`<id>.qmd`) and by the
`when-format="typst"` block of `index.qmd`. Edit the partials, not the wrappers.
Summary, key concepts and the live tutorial note sit at the end of the last
(Exercises) page.

- A section page has the module's setup chunk, then `run_earlier()` (in
  `_setup.R`), which quietly runs the R code of the earlier sections' partials
  so their objects exist, and a hidden Stata chunk repeating the earlier
  `collectcode: true` Stata code (data loaded, models fitted). Then the
  partial and `dataset_modals()`.
- `_pdf/rm1-pdf.lua` rewrites links to sibling pages (`least-squares.qmd`) into
  links to the matching section of the PDF, so a page's file name must equal its
  section id in `index.qmd`.
- Old links such as `index.html#least-squares` are redirected to the section's
  page by a small script in `index.qmd`.
- Figure cross-references (`@fig-...`) only work within one page.
- The menu, the strip of section links and the previous/next links are made from the
  sidebar entries in `_quarto.yml`. Short names for the strip are in
  `_design/short-names.json`.
- For a new module, write it as one page first, then split it the same way.
