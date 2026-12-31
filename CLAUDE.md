# RM1: Regression Modelling for Biostatistics 1

Course notes in Quarto, with R and Stata examples. GitHub Pages serves `docs/` on `main`,
so merging to `main` publishes. The repository is public.

## Which copy to edit

| Source | Published to | What it is |
|---|---|---|
| The main folder: `modules/`, `index.qmd`, `design/`, ... | `docs/` | The current course. Work here unless told otherwise. |
| `alternative_format_2027/` | `docs/alternative_format_2027/` | The same modules in a conventional layout. |
| `material_2026/` | `docs/material_2026/` | The original book, solutions and data. Leave it alone unless asked. |

The three have separate sources, so a change in one doesn't reach the others. If you correct
a mistake in the current course, check whether `alternative_format_2027/` has it too and say so.

Read `BUILDING.md` before editing or building the current course, and
`alternative_format_2027/README.md` for that version. They cover page structure, custom blocks,
rounding, PDFs and solutions. The browser editor is described in `rm1-editor/README.md`.
Until December 2026 the main folder's site was in `site2/` and the alternative in `site/`.

## Before you edit

- Section text is in the partials (`_odds.qmd`), not the wrapper pages (`odds.qmd`).
- Don't edit the HTML in `docs/` by hand. Change the source and render it.
- Pages with `live-html:` don't inherit the `html:` options in `_quarto.yml`. Copy the
  `format:` block from an existing page.
- The current course and `alternative_format_2027/` read data and data dictionaries from the
  `atpinto/Datasets` repository, under `RM1/`. `Data/` only holds copies for links in old 2026
  PDFs, and `material_2026/` has its own `Data/`.

## Building

- **Original book:** render it from `material_2026/`. It writes to `docs/material_2026/`.
- **Current course:** render the whole site once before rendering single pages. The build deletes
  anything in `docs/` that is missing from `_site/` (except the other two versions), so a partial `_site/` can
  remove published modules. Check `git status` for unexpected deletions before committing.
- **Edited a partial?** `freeze` doesn't notice. Render its page by name, and the module's
  `index.qmd` for the PDF.
- **Stata:** new or changed Stata output needs a computer with Stata. Without it, the
  current course reuses stored output for unchanged code and `alternative_format_2027/` shows
  none, so don't publish a render of that version made without Stata.
- **`alternative_format_2027/`:** the render goes to its own `_site/` and has to be copied to
  `docs/alternative_format_2027/`. Then run `node rm1-editor/run.mjs install` (needs Pandoc) to restore
  the lecturer editor.
- Commit a source change together with its rendered page. The lecturer editor refuses edits
  when the two don't match.
- After changing `rm1-editor/`, run
  `node --test rm1-editor/site2.test.mjs rm1-editor/model.test.mjs`.

## Writing rules

- Write ratios as "1.68 times as high" or "68% higher", never "1.68 times higher".
- Round results we write ourselves. Blood pressure levels, means and predictions have no
  decimals; slopes and differences may keep one or two. The full list is under "Rounding" in
  `BUILDING.md`. Leave raw R and Stata output as printed.
- Every content section has at least two quick-check questions. Exercise sections have none:
  put those questions in the section they test.
- The take-home exercise is called "Homework", not "Independent exercise".
- Comment the code in examples so that students can follow it.

## "Run me!" examples (current course only)

- `#| run-me: true` for quick examples. Their output stays hidden until the reader runs them.
- `#| run-me: slow` for examples over about 15 seconds. Their printed output stays visible.
- Never run R when the page loads.
- Don't use either on code that calls `lrm()`, `val.prob()` or `validate()`, which crash in the
  browser.

## Stata chunks

Write chunk options with `*|`, not `#|`. knitr 1.51 and later stop with an error otherwise.
