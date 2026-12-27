# Live R examples: `#| run-me: true` (or `slow`) on an {r} chunk (sourced by _setup.R).
#
# On the web page the chunk becomes a box the reader can edit and run (webR). It has to
# work when it is the only one they run, so the page also carries the earlier code it
# needs: the lines, from the page's setup chunk, the earlier sections and the earlier
# chunks on the page, that make the objects it uses. They are found here, by going back
# from the chunk's code through everything run before it.

# Functions that draw random numbers. Code that uses them needs the set.seed() before it.
.rm_random <- c("rnorm", "runif", "rbinom", "rexp", "rpois", "rgamma", "rt", "rchisq",
                "sample", "boot", "validate", "calibrate")

# What an expression uses (objects and functions it doesn't make itself), what it makes
# from scratch (`whole`), and what it changes, such as x$age <- ... (`part`)
.rm_facts <- function(e) {
  uses <- made <- part <- character()
  use <- function(x) uses <<- union(uses, setdiff(x, made))
  visit <- function(x) {
    if (is.name(x)) { if (nzchar(as.character(x))) use(as.character(x)); return(invisible()) }
    if (!is.call(x)) return(invisible())
    f <- if (is.name(x[[1]])) as.character(x[[1]]) else ""
    if (f %in% c("<-", "=")) {
      visit(x[[3]])
      if (is.call(x[[2]])) {
        visit(x[[2]])
        base <- x[[2]]
        while (is.call(base)) base <- base[[2]]
        part <<- union(part, setdiff(as.character(base), made))
      } else made <<- union(made, as.character(x[[2]]))
    } else if (f == "for") {
      visit(x[[3]]); made <<- union(made, as.character(x[[2]])); visit(x[[4]])
    } else if (f %in% c("function", "within", "with", "transform")) {
      if (f != "function") visit(x[[2]])
      outside <- list(made, part)             # what is made inside stays inside
      made <<- union(made, names(if (f == "function") x[[2]]))
      visit(if (f == "function") x[[3]] else as.call(c(as.name("list"), as.list(x)[-(1:2)])))
      made <<- outside[[1]]; part <<- outside[[2]]
    } else if (f %in% c("$", "@", "::")) {
      if (f != "::") { use(f); visit(x[[2]]) }
    } else {
      if ("datadist" %in% names(x)) { use(as.character(x$datadist)); made <<- union(made, ".datadist") }
      for (i in seq_along(x)) if (!identical(x[[i]], quote(expr = ))) visit(x[[i]])
    }
    if (f == "set.seed") made <<- union(made, ".random")
    if (f %in% .rm_random) { use(".random"); part <<- union(part, setdiff(".random", made)) }
    if (f == "Predict") use(".datadist")      # rms finds the ranges of the covariates there
  }
  visit(e)
  list(whole = setdiff(made, part), part = part, uses = uses)
}
.rm_package <- function(e) {
  if (is.call(e) && identical(e[[1]], as.name("suppressPackageStartupMessages"))) e <- e[[2]]
  if (is.call(e) && identical(e[[1]], as.name("library"))) as.character(e[[2]]) else NULL
}

# The functions that library(p) makes available: those of p and of the packages it attaches
.rm_exports <- function(p) {
  also <- sub("\\(.*", "", gsub("\\s", "", strsplit(paste0(utils::packageDescription(p)$Depends, ""), ",")[[1]]))
  unlist(lapply(c(p, setdiff(also, c("R", ""))), getNamespaceExports))
}

# The lines of `before` (a list of expressions, in order) that `code` needs
.rm_needed <- function(code, before, seed = TRUE) {
  need <- character()
  add <- function(e) {
    f <- .rm_facts(e)
    need <<- union(setdiff(need, f$whole), f$uses)
  }
  for (e in rev(code)) add(e)
  if (!seed) need <- setdiff(need, ".random")
  keep <- list()
  for (e in rev(before)) {
    p <- .rm_package(e)
    if (!is.null(p)) {
      own <- vapply(code, function(x) identical(.rm_package(x), p), NA)
      if (!any(own) && any(need %in% .rm_exports(p))) 
        keep <- c(list(call("library", as.name(p))), keep)
      next
    }
    f <- .rm_facts(e)
    if (any(c(f$whole, f$part) %in% need)) { keep <- c(list(e), keep); add(e) }
  }
  keep
}

# The code of each {r} chunk that is run in a partial, in order
.rm_chunks <- function(file) {
  L <- readLines(file, warn = FALSE)
  open <- grep("^```\\{r[ ,}]", L)
  close <- grep("^```\\s*$", L)
  code <- lapply(open, function(i) L[i + seq_len(min(close[close > i]) - i - 1)])
  Filter(function(x) length(x) && !any(grepl("^#\\|\\s*eval:\\s*false", x)), code)
}

# Every expression run before the chunk `label` of this page, in order
.rm_before <- function(label) {
  chunks <- knitr::knit_code$get()
  chunks <- chunks[seq_len(match(label, names(chunks)) - 1)]
  out <- list(call("<-", quote(data_url), data_url))
  take <- function(lines) for (e in as.list(parse(text = lines, keep.source = FALSE))) {
    f <- if (is.call(e)) as.character(e[[1]])[1] else ""
    if (f == "source") next
    if (f == "run_earlier") for (file in eval(e[[2]])) for (x in .rm_chunks(file)) take(x)
    else out[[length(out) + 1]] <<- e
  }
  for (ch in chunks) {
    o <- attr(ch, "chunk_opts")
    engine <- if (is.null(o$engine)) "r" else tolower(o$engine)
    if (engine == "r" && !isFALSE(o$eval)) take(as.character(ch))
  }
  out
}

.rm_setup <- function(label, code, seed) {
  code <- as.list(parse(text = code, keep.source = FALSE))
  x <- vapply(.rm_needed(code, .rm_before(label), seed),
              function(e) paste(deparse(e, width.cutoff = 100), collapse = "\n"), "")
  # the full address of each data file, so that the page can fetch it
  x <- gsub('paste0\\(data_url, "([^"]+)"\\)', paste0('"', data_url, '\\1"'), x)
  if (!any(grepl("data_url", x[-1]))) x <- x[!grepl("^data_url <- ", x)]
  paste(x, collapse = "\n")
}

knitr::knit_hooks$set(`run-me` = function(before, options) {
  slow <- identical(options[["run-me"]], "slow")
  if (before || is_pdf() || !(isTRUE(options[["run-me"]]) || slow)) return(NULL)
  s <- .rm_setup(options$label, options$code, seed = !isFALSE(options$eval))
  paste0('\n\n```{=html}\n<script type="application/json" class="run-me', if (slow) " slow", '">',
         gsub("<", "\\u003c", jsonlite::toJSON(s, auto_unbox = TRUE), fixed = TRUE),
         "</script>\n```\n\n")
})
