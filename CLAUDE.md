# RM1: Regression Modelling for Biostatistics 1

Course notes in Quarto, with R and Stata examples. GitHub Pages serves `docs/` on `main`,
so merging to `main` publishes. The repository is public.

## Which copy to edit

| Source | Published to | What it is |
|---|---|---|
| `site2/` | `docs/site2/` | The redesign. Work here unless told otherwise. |
| `site/` | `docs/site/` | The earlier version, still live. |
| `001-*.qmd` to `012-*.qmd`, `index.qmd` | `docs/` | The original book. Leave it alone unless asked. |

The three have separate sources, so a change in one doesn't reach the others. If you correct
a mistake in `site2/`, check whether `site/` has it too and say so.

Read `site2/README.md` before editing or building `site2/`, and `site/README.md` for `site/`.
They cover page structure, custom blocks, rounding, PDFs and solutions. The browser editor
is described in `rm1-editor/README.md`.

## Before you edit

- Section text is in the partials (`_odds.qmd`), not the wrapper pages (`odds.qmd`).
- Don't edit the HTML in `docs/` by hand. Change the source and render it.
- Pages with `live-html:` don't inherit the `html:` options in `_quarto.yml`. Copy the
  `format:` block from an existing page.
- `site/` and `site2/` read data and data dictionaries from the `atpinto/Datasets` repository,
  under `RM1/`, not from the local `Data/` folder, which only the original book uses.

## Building

- **Original book:** use `quarto render --no-clean`. Without it, Quarto empties `docs/` and
  deletes both published sites.
- **`site2/`:** render the whole site once before rendering single pages. The build deletes
  anything in `docs/site2/` that is missing from `site2/_site/`, so a partial `_site/` can
  remove published modules. Check `git status` for unexpected deletions before committing.
- **Edited a partial?** `freeze` doesn't notice. Render its page by name, and the module's
  `index.qmd` for the PDF.
- **Stata:** new or changed Stata output needs a computer with Stata. Without it, `site2/`
  reuses stored output for unchanged code and `site/` shows none, so don't publish a
  `site/` render made without Stata.
- **`site/`:** the render goes to `site/_site/` and has to be copied to `docs/site/`. Then run `node rm1-editor/run.mjs install` (needs Pandoc) to restore
  the lecturer editor.
- Commit a source change together with its rendered page. The lecturer editor refuses edits
  when the two don't match.
- After changing `rm1-editor/`, run
  `node --test rm1-editor/site2.test.mjs rm1-editor/model.test.mjs`.

## Writing rules

- Write ratios as "1.68 times as high" or "68% higher", never "1.68 times higher".
- Round results we write ourselves. Blood pressure levels, means and predictions have no
  decimals; slopes and differences may keep one or two. The full list is under "Rounding" in the
  READMEs. Leave raw R and Stata output as printed.
- Every content section has at least two quick-check questions. Exercise sections have none:
  put those questions in the section they test.
- The take-home exercise is called "Homework", not "Independent exercise".
- Comment the code in examples so that students can follow it.

## "Run me!" examples (`site2/` only)

- `#| run-me: true` for quick examples. Their output stays hidden until the reader runs them.
- `#| run-me: slow` for examples over about 15 seconds. Their printed output stays visible.
- Never run R when the page loads.
- Don't use either on code that calls `lrm()`, `val.prob()` or `validate()`, which crash in the
  browser.

## Stata chunks

Write chunk options with `*|`, not `#|`. knitr 1.51 and later stop with an error otherwise.
