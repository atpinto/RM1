# RM1 module site (prototype)

One folder per weekly module. Each module is a single page; solutions are a separate page so they can be released later.

```
site/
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
see also runs on their own computers. The existing book is untouched.

## One-time setup

```sh
cd site
quarto add r-wasm/quarto-live   # needed for the in-browser exercises
```

Add your Stata path to `stata_paths` in `_setup.R` if it isn't already listed.

## Render

```sh
cd site
quarto render          # output in site/_site
quarto preview         # live preview while editing
```

`freeze: auto` stores computed output in `site/_freeze/`. Commit that folder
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
