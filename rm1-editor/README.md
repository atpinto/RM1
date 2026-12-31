# RM1 lecturer editor

Choose **Lecturer editor** at the foot of the course homepage or a module page. Click an outlined passage or use **Find text**. Preview the edit, enter a summary and save the draft. Repeat for other fields on that page. Drafts are stored in this tab and are lost when it closes.

**Publish changes** lets you review the draft. Copy the edits and open the linked GitHub workflow. Sign in with a repository account that has write access, choose **Run workflow** on `main`, paste the complete copied text into the edits field and run it. Leave the test box unchecked for publication. Submit only your own reviewed edits. The repository, workflow logs and published changes are public.

A successful publishing run confirms the deployed HTML and PDF. If the page changed since you started, the workflow rejects the stale draft. Copy the revised wording somewhere safe, refresh and reapply it. If verification fails after a successful push, check GitHub Pages before retrying. The **Recent changes** links lead to GitHub history and workflow runs.

## Maintenance: `alternative_format_2027/`

The publisher accepts one page per run. Homepage edits update the homepage and search index without rebuilding any module PDFs. It checks the source version and editable field indices and uses Pandoc and Quarto to render the source. It builds in a temporary directory, retaining the existing Stata transcripts when the displayed commands match. It commits the source, HTML, generated assets, search index and edited module’s PDF together. It never force-pushes. The workflow uses its temporary GitHub token only in the publication step.

After an external rebuild of that version, run `node rm1-editor/run.mjs install` at the repository root with Pandoc on PATH to restore editor metadata. The GitHub workflow also accepts the maintenance input `install` for this operation. The editor is enabled on the course homepage and published module overviews and lessons, including the matrix algebra supplement. A rebuild does not release solutions.

The HTML reader, parse5, is bundled as `parse5.js`, so there are no packages to install.

The bundled Quarto Live extension is used when indexing other course modules. Markdown-it provides approximate browser previews. The final rendering uses Quarto.

The workflow keeps its original filename so existing bookmarks continue to work. Module folders and lessons are discovered from the course sources and published HTML. Draft solutions and standalone interactive diagrams are excluded. Each draft includes the module folder, page and a source fingerprint. For backwards compatibility, drafts without a module folder are checked against Module 1 only.

## Maintenance: the main site

The editor on the main site looks and works the same but publishes through its own workflow, `.github/workflows/site2-editor.yml` (*Publish RM1 edits*). `site2.mjs` tags the editable passages when the site is built (`_design/redesign.js` calls it) and applies the drafts. It shares `fields.mjs` with the alternative format. The page side is `editor/`. The files keep "site2" in their names because that was the folder's name until December 2026.

An edit in one version doesn't change the other: they have separate sources.

Both workflows use R 4.6, because `dfbetas()` gives different values for logistic models in Ubuntu's older R. On the main site, if any R or Stata output on the edited page comes out different from the published page, nothing is published.

Tests, from the repository root: `node --test rm1-editor/site2.test.mjs rm1-editor/model.test.mjs`.
