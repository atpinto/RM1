# Shared setup sourced at the top of every module page.

library(ggplot2)

# ---- Data -------------------------------------------------------------
# All modules read from the single shared Data/ folder at the repo root.
proj_dir <- Sys.getenv("QUARTO_PROJECT_DIR", unset = getwd())
data_dir <- normalizePath(file.path(proj_dir, "..", "Data"), mustWork = FALSE)
knitr::opts_knit$set(root.dir = data_dir)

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

# Without Stata, Stata chunks are shown as code only (no output) instead of
# failing the build. With freeze: auto, committed Stata output is reused.
knitr::opts_hooks$set(engine = function(options) {
  if (tolower(options$engine) == "stata" && !has_stata) options$eval <- FALSE
  options
})

# ---- Figures ------------------------------------------------------------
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

# ---- Quick-check questions ---------------------------------------------------
# Self-contained replacement for webexercises: no extra package needed.
# quiz_mcq(c("wrong", answer = "right", "wrong")) gives radio buttons that turn
# green/red when clicked. quiz_num(42, tol = 1) gives a number box.
# Styling and behaviour live in quiz.css / quiz.js at the site root.
.quiz_id <- local({ i <- 0; function() { i <<- i + 1; paste0("rm1q", i) } })

quiz_mcq <- function(opts) {
  id <- .quiz_id()
  is_ans <- names(opts) == "answer"
  if (is.null(names(opts))) stop("mark the correct option with answer = ...")
  items <- vapply(seq_along(opts), function(i) sprintf(
    '<label class="rm1-quiz-opt"><input type="radio" name="%s" value="%s"> <span>%s</span></label>',
    id, if (is_ans[i]) "1" else "0", opts[[i]]), "")
  paste0('\n\n<div class="rm1-quiz rm1-mcq">', paste(items, collapse = ""), '</div>\n\n')
}

quiz_num <- function(answer, tol = 0) {
  sprintf('<span class="rm1-quiz rm1-num"><input type="text" size="6" data-answer="%s" data-tol="%s" aria-label="your answer"><span class="rm1-num-mark"></span></span>',
          answer, tol)
}
