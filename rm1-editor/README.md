# Module 1 lecturer editor

Choose **Lecturer editor** at the foot of a Module 1 page. Click an outlined passage or use **Find text**. Preview the edit, enter a summary and save the draft. Repeat for other fields on that page. Drafts are stored in this tab and are lost when it closes.

**Publish changes** lets you review the draft. Copy the edits and open the linked GitHub workflow. Sign in with a repository account that has write access, choose **Run workflow** on `main`, paste the complete copied text into the edits field and run it. Leave the test box unchecked for publication. Submit only your own reviewed edits. The repository, workflow logs and published changes are public.

A successful publishing run confirms the deployed HTML and PDF. If the page changed since you started, the workflow rejects the stale draft. Copy the revised wording somewhere safe, refresh and reapply it. If verification fails after a successful push, check GitHub Pages before retrying. The **Recent changes** links lead to GitHub history and workflow runs.

## Maintenance

The publisher accepts one page per run. It checks the source version and editable field indices and uses Pandoc and Quarto to render the source. It builds in a temporary directory, retaining the existing Stata transcripts when the displayed commands match. It commits the source, HTML, generated assets, search index and Module 1 PDF together. It never force-pushes. The workflow uses its temporary GitHub token only in the publication step.

After an external rebuild of Module 1, run `npm ci --prefix rm1-editor` followed by `node rm1-editor/run.mjs install` at the repository root with Pandoc on PATH to restore editor metadata. The GitHub workflow also accepts the maintenance input `install` for this operation. The editor is only enabled on the six published pages in Module 1. A rebuild does not release solutions.

The bundled Quarto Live extension is used when indexing other course modules. Markdown-it provides approximate browser previews. The final rendering uses Quarto.
