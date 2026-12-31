# RM1 course site, alternative format (`alternative_format_2027`)

The same modules as the main site in a conventional layout. Live at
<https://atpinto.github.io/RM1/alternative_format_2027/>. This folder used to be called `site`.

One folder per weekly module. Each module is a single page; solutions are a separate page so they can be released later.

```
alternative_format_2027/
  _quarto.yml        site config: sidebar, theme, freeze, drafts
  _setup.R           shared setup: data path, Stata path, figure theme, quiz helpers
  quiz.css, quiz.js  quick-check questions (no extra R package needed)
  index.qmd          unit home
  modules/01-simple-linear-regression/
    index.qmd        the whole module: objectives, activity checklist,
                     numbered sections (videos, readings, figures, R/Stata
                     tabs, quick checks), exercises (webR + independent),
                     key concepts
    _ols-widget.qmd  interactive least squares scatterplot (included in index)
    solutions.qmd    draft: true until released
    images/
```

Datasets are read from the public `atpinto/Datasets` GitHub repository (see
`data_url` in `_setup.R`), not from a local folder, so the same code students
see also runs on their own computers.

## One-time setup

The quarto-live extension (in-browser webR exercises) is committed in
`_extensions/r-wasm/live`, so no `quarto add` is needed.

Add your Stata path to `stata_paths` in `_setup.R` if it isn't already listed.

In `{stata}` chunks, write chunk options with Stata's comment character,
`*| collapse: true`, not `#|`. knitr 1.51 and later stop with "The chunk options
should start with '*| '" when a Stata chunk uses `#|`.

## Render

```sh
cd alternative_format_2027
quarto render          # output in alternative_format_2027/_site
quarto preview         # live preview while editing
```

`freeze: auto` stores computed output in `alternative_format_2027/_freeze/`. Commit that folder
after rendering on a computer with Stata, and the site can then be rebuilt
anywhere (including CI) without Stata.

## Releasing solutions

Each `solutions.qmd` has `draft: true`, so it is left out of the built site.
Delete that line (or set it to false) and re-render to release it.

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
`index.pdf` beside `index.html`. The page shows a "Download the notes (PDF)"
button under the title and in Other Formats (added by `quiz.js`). Typst ships
with Quarto, so no LaTeX install is needed, and the build needs no internet
beyond the datasets.

For a new module, copy the `format:` block from the front matter of
`modules/01-simple-linear-regression/index.qmd` (it and `exercises.qmd` use
`live-html:` in place of `html:`, plus a `webr:` block and the quarto-live
include, because the practice exercises are webR chunks) (page-specific HTML options go
under `html:`, not at the top level, or they leak into the PDF).

What the PDF does with the interactive parts (`_pdf/rm1-pdf.lua`, plus the
`is_pdf()` branches in `_setup.R`):

- R/Stata tabs: both shown, one after the other. Stata output appears only when
  the page is rendered on a computer with Stata.
- Code that only draws a figure (chunks labelled `fig-...`) is left out; the
  analysis code is kept.
- Quick checks: questions numbered Q1, Q2, ... with options (a), (b), ...; the
  answers and explanations are listed at the end.
- Videos, in-browser (webR) exercises, simulations, the drag-the-points widget and the
  derivation animations: a box with the link to the online version.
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
- Sub-pages link to the module PDF with `other-links`; `quiz.js` turns that
  into the "Download the notes (PDF)" button. The right-margin "Other formats"
  / "Other links" entries are hidden (`quiz.css`), and the site has no
  "On this page" table of contents (`toc: false`).
- `_pdf/rm1-pdf.lua` rewrites links to sibling pages (`least-squares.qmd`) into
  links to the matching section of the PDF, so a page's file name must equal its
  section id in `index.qmd`.
- Old links such as `index.html#least-squares` are redirected to the section's
  page by a small script in `index.qmd`.
- Figure cross-references (`@fig-...`) only work within one page.
- Sidebar entries are nested under each module in `_quarto.yml`; Quarto's
  previous/next links then step through the sections in order.
- For a new module, write it as one page first, then split it the same way.
