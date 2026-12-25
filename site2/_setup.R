# Shared setup sourced at the top of every module page.

library(ggplot2)

# ---- Output format ------------------------------------------------------
# Module pages also render to PDF (Typst) for printing; the helpers below
# return plain Markdown there instead of interactive HTML.
is_pdf <- function() identical(knitr::pandoc_to(), "typst")

# ---- Data -------------------------------------------------------------
# Every dataset is read from the public atpinto/Datasets repository, so the
# code students see is the code they can run anywhere, with no local files.
data_url <- "https://raw.githubusercontent.com/atpinto/Datasets/main/RM1/"
data_page <- "https://github.com/atpinto/Datasets/blob/main/RM1/"

# ---- Dataset pop-ups ----------------------------------------------------
# `r dataset("hers_subset")` in the text gives a clickable chip. Clicking it
# opens a pop-up with the description and data dictionary from the dataset's
# .md file in the Datasets repo. Put `dataset_modals()` in an asis chunk at
# the end of the page to emit the pop-ups themselves.
# dictionary = "hersdata" borrows the dictionary from another .md file, for
# files (like hers_subset.md) that only say "same variables as ...".
.ds_env <- new.env()
.ds_env$modals <- list()
.ds_env$md <- list()

.read_md <- function(name) {
  # RM1_MD_URL can point at a branch of the Datasets repo to preview a
  # dictionary before it is merged; the links on the page still use data_url.
  md_url <- Sys.getenv("RM1_MD_URL", data_url)
  txt <- tryCatch(readLines(paste0(md_url, name, ".md"), warn = FALSE,
                            encoding = "UTF-8"),
                  error = function(e) character(0))
  txt
}

.md_section <- function(txt, heading) {
  start <- grep(paste0("^##\\s+", heading), txt, ignore.case = TRUE)
  if (!length(start)) return(character(0))
  rest <- txt[(start[1] + 1):length(txt)]
  stop_at <- grep("^##\\s", rest)
  if (length(stop_at)) rest <- rest[seq_len(stop_at[1] - 1)]
  rest
}

dataset <- function(name, label = paste0(name, ".csv"), dictionary = NULL) {
  id <- paste0("ds-", gsub("[^A-Za-z0-9]", "-", name))
  if (is.null(.ds_env$modals[[id]])) {
    txt <- .read_md(name)
    title <- sub("^#\\s+", "", grep("^#\\s", txt, value = TRUE)[1])
    if (is.na(title)) title <- name
    body <- txt[!grepl("^#\\s", txt)]
    # "**Files:** ..." / "**Dimensions:** ..." lines: keep each on its own line
    lab <- grepl("^\\*\\*[^*]+:\\*\\*", body)
    body[lab] <- paste0(body[lab], "  ")
    if (!is.null(dictionary)) {
      dict <- .md_section(.read_md(dictionary), "Data dictionary")
      own  <- grep("^##\\s+Data dictionary", body, ignore.case = TRUE)
      if (length(own)) body <- body[seq_len(own[1] - 1)]
      body <- c(body, "## Data dictionary", "",
                paste0("*Taken from `", dictionary, ".md`.*"), "", dict)
    }
    .ds_env$md[[id]] <- list(title = title, name = name,
                             body = sub("^##", "###", body))
    html <- if (length(body)) {
      commonmark::markdown_html(paste(body, collapse = "\n"),
                                extensions = c("table", "strikethrough"))
    } else "<p>Description not available.</p>"
    html <- gsub("<h2>", "<h3>", gsub("</h2>", "</h3>", html, fixed = TRUE),
                 fixed = TRUE)
    html <- gsub("<table>", '<table class="table table-sm ds-dict">', html,
                 fixed = TRUE)
    .ds_env$modals[[id]] <- sprintf(
'<div class="modal fade ds-modal" id="%s" tabindex="-1" aria-labelledby="%s-title" aria-hidden="true">
<div class="modal-dialog modal-lg modal-dialog-scrollable"><div class="modal-content">
<div class="modal-header"><h2 class="modal-title" id="%s-title">%s</h2>
<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
<div class="modal-body">%s</div>
<div class="modal-footer"><a href="%s%s.csv">Download CSV</a><a href="%s%s.md" target="_blank" rel="noopener">View on GitHub</a></div>
</div></div></div>', id, id, id, htmltools::htmlEscape(title), html,
      data_url, name, data_page, name)
  }
  if (is_pdf()) return(knitr::asis_output(sprintf("`%s`", label)))
  knitr::asis_output(sprintf(
    '<button type="button" class="ds-chip" data-bs-toggle="modal" data-bs-target="#%s" title="About this dataset"><span class="ds-icon" aria-hidden="true"></span>%s</button>',
    id, label))
}

dataset_modals <- function() {
  # In the PDF: an appendix with the quick-check answers (filled in by
  # assets/pdf-notes.lua) and each dataset's description and dictionary.
  if (is_pdf()) {
    ds <- vapply(.ds_env$md, function(d) paste(c(
      sprintf("## Dataset: %s.csv {.unnumbered}", d$name), "",
      sprintf("*%s*", d$title), "", d$body, "",
      sprintf("Download: <%s%s.csv>", data_url, d$name), ""), collapse = "\n"), "")
    return(knitr::asis_output(paste0(
      "\n\n::: {#rm1-answer-key}\n:::\n\n", paste(ds, collapse = "\n"), "\n")))
  }
  knitr::asis_output(paste0("\n```{=html}\n",
                            paste(unlist(.ds_env$modals), collapse = "\n"),
                            "\n```\n"))
}

# ---- Sub-pages ----------------------------------------------------------
# A module split into one page per section: each page runs, quietly, the R
# code of the module's earlier sections (their partials, _<id>.qmd), so the
# objects they made exist on this page too, as they did on the single page.
run_earlier <- function(files) {
  grDevices::pdf(NULL); on.exit(grDevices::dev.off())
  for (f in files) {
    L <- readLines(f, warn = FALSE)
    i <- 1
    while (i <= length(L)) {
      if (grepl("^```\\{r[ ,}]", L[i])) {
        j <- i + 1
        while (j <= length(L) && !grepl("^```\\s*$", L[j])) j <- j + 1
        code <- if (j > i + 1) L[(i + 1):(j - 1)] else character()
        opts <- code[grepl("^#\\|", code)]
        if (length(code) && !any(grepl("eval:\\s*false", opts)))
          invisible(utils::capture.output(suppressMessages(suppressWarnings(
            try(eval(parse(text = code), envir = knitr::knit_global()), silent = TRUE)))))
        i <- j
      }
      i <- i + 1
    }
  }
}

# ---- Stata ------------------------------------------------------------
# First path that exists wins; add yours here instead of editing each page.
stata_paths <- c(
  "/Applications/StataNow/StataBE.app/Contents/MacOS/StataBE",
  "/Applications/Stata/StataBE.app/Contents/MacOS/StataBE",
  "C:/Program Files/Stata18/StataSE-64.exe",
  "C:/Program Files/Stata18/StataSE-64"
)
stataexe <- stata_paths[file.exists(stata_paths)][1]
has_stata <- !is.na(stataexe)

if (has_stata) {
  library(Statamarkdown)
  knitr::opts_chunk$set(engine.path = list(stata = stataexe))
}

# Without Stata: a chunk whose code is unchanged shows the output stored in
# stata-output.json (collected from a render with Stata, see
# _design/stata-cache.js); a new or edited chunk is shown as code only.
.stata_store <- local({
  f <- file.path(Sys.getenv("QUARTO_PROJECT_DIR", "../.."), "stata-output.json")
  if (!has_stata && file.exists(f)) jsonlite::read_json(f, simplifyVector = TRUE) else list()
})
knitr::opts_hooks$set(engine = function(options) {
  if (tolower(options$engine) == "stata" && !has_stata) {
    code <- trimws(options$code)
    stored <- .stata_store[[paste(code[nzchar(code)], collapse = "\n")]]
    if (!is.null(stored) && !isFALSE(options$eval)) options$code <- stored
    options$eval <- FALSE
  }
  options
})

# ---- Figures ------------------------------------------------------------
# In the PDF, the code that only draws a figure (chunks labelled fig-...) is
# left out; analysis code students run is kept.
knitr::opts_hooks$set(label = function(options) {
  if (is_pdf() && grepl("^fig-", options$label)) options$echo <- FALSE
  options
})
knitr::opts_chunk$set(fig.width = 7, fig.height = 4.5, dpi = 150,
                      fig.retina = 2, out.width = "85%")

rm1_green  <- "#637238"
rm1_orange <- "#D55E00"
rm1_blue   <- "#0072B2"
rm1_grey   <- "grey55"

theme_set(
  theme_minimal(base_size = 13) +
    theme(panel.grid.minor = element_blank(),
          plot.title = element_text(face = "bold"),
          plot.title.position = "plot")
)

# ---- Presenting numbers ------------------------------------------------------
# Round results to the precision the measurement supports, not to what the
# software prints (see "Rounding" in site2/README.md). Raw R/Stata output is
# left as printed.
#   num(x, d)  x rounded to d decimals, with a thousands separator
#   pval(p)    "< 0.001", 3 decimals below 0.1, 2 decimals above
#   p_is(p)    "p < 0.001" or "p = 0.029", for running text
num <- function(x, d = 1) formatC(round(as.numeric(x), d), format = "f", digits = d, big.mark = ",")
pval <- function(p) {
  p <- as.numeric(p)
  ifelse(p < 0.001, "< 0.001", ifelse(p < 0.1, sprintf("%.3f", p), sprintf("%.2f", p)))
}
p_is <- function(p) ifelse(as.numeric(p) < 0.001, "p < 0.001", paste("p =", pval(p)))

# ---- Quick-check questions ---------------------------------------------------
# Self-contained replacement for webexercises: no extra package needed.
# quiz_mcq(c("wrong", answer = "right", "wrong")) gives radio buttons that turn
# green/red when clicked. quiz_num(42, tol = 1) gives a number box.
# Styling and behaviour live in quiz.css / quiz.js at the site root.
.quiz_id <- local({ i <- 0; function() { i <<- i + 1; paste0("rm1q", i) } })

quiz_mcq <- function(opts, why = NULL) {
  # why: one short explanation per option, in the same order as opts. The
  # explanation for the option the student picks appears under the options,
  # whether the pick is right or wrong.
  id <- .quiz_id()
  if (is.null(names(opts))) stop("mark the correct option with answer = ...")
  is_ans <- names(opts) == "answer"
  if (!is.null(why) && length(why) != length(opts)) stop("why needs one entry per option")
  if (is_pdf()) {
    # Options as (a), (b), ...; the answer and its explanation go in a
    # .rm1-key div that assets/pdf-notes.lua moves to the end of the PDF.
    k <- which(is_ans)[1]
    return(paste0("\n\n::: {.rm1-print-mcq}\n",
      paste(sprintf("(%s) %s", letters[seq_along(opts)], opts), collapse = "\\\n"),
      "\n:::\n\n::: {.rm1-key}\n\\(", letters[k], "\\) ", opts[[k]],
      if (!is.null(why)) paste0(". ", why[[k]]) else "", "\n:::\n\n"))
  }
  items <- vapply(seq_along(opts), function(i) sprintf(
    '<label class="rm1-quiz-opt"><input type="radio" name="%s" value="%s" data-k="%d"> <span>%s</span></label>',
    id, if (is_ans[i]) "1" else "0", i, opts[[i]]), "")
  fb <- if (is.null(why)) "" else paste(vapply(seq_along(why), function(i) sprintf(
    '<div class="rm1-why %s" data-k="%d"><strong>%s</strong> %s</div>',
    if (is_ans[i]) "is-right" else "is-wrong", i,
    if (is_ans[i]) "Correct." else "Not quite.", why[[i]]), ""), collapse = "")
  paste0('\n\n<div class="rm1-quiz rm1-mcq">', paste(items, collapse = ""), fb, '</div>\n\n')
}

quiz_num <- function(answer, tol = 0, why = NULL) {
  # why: worked explanation, shown once the student has entered an answer
  # (on leaving the box or pressing Enter), right or wrong.
  if (is_pdf()) {
    return(paste0("\n\n::: {.rm1-print-num}\nAnswer: \\_\\_\\_\\_\\_\\_\\_\\_\n:::\n\n",
      "::: {.rm1-key}\n", answer, if (tol > 0) paste0(" (±", tol, " accepted)") else "",
      # "\\." not ".": "3. Because ..." would otherwise become a numbered list
      if (!is.null(why)) paste0("\\. ", why) else "", "\n:::\n\n"))
  }
  fb <- if (is.null(why)) "" else sprintf(
    '<span class="rm1-why rm1-num-why"><strong class="if-right">Correct.</strong><strong class="if-wrong">Not quite.</strong> %s</span>', why)
  sprintf('<span class="rm1-quiz rm1-num"><input type="text" size="6" data-answer="%s" data-tol="%s" aria-label="your answer"><span class="rm1-num-mark"></span>%s</span>',
          answer, tol, fb)
}

# ---- Simulations from atpinto.github.io ------------------------------------
# sim_embed(url, title, height) embeds one of the interactive simulations as an
# iframe, with a link to open it full screen. Use in an asis chunk or inline.
sim_embed <- function(url, title, height = 900, note = NULL) {
  if (is_pdf()) return(knitr::asis_output(sprintf(
    "\n\n::: {.rm1-online}\n**Interactive simulation (online only):** %s, <%s>\n:::\n\n", title, url)))
  knitr::asis_output(paste0(
    "\n\n```{=html}\n",
    sprintf('<div class="sim-embed"><iframe src="%s" title="%s" loading="lazy" style="height:%dpx"></iframe></div>\n',
            url, htmltools::htmlEscape(title), height),
    sprintf('<p class="sim-open"><a href="%s" target="_blank" rel="noopener">Open the simulation full screen ↗</a>%s</p>\n',
            url, if (is.null(note)) "" else paste0("<span>", htmltools::htmlEscape(note), "</span>")),
    "```\n\n"))
}
