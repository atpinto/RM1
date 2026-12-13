# Deploy the RM1 learnr tutorials to shinyapps.io (account: bca-biostats).
#
# One-time setup on your computer:
#   install.packages(c("learnr", "rsconnect"))
#   In shinyapps.io: Account > Tokens > Show > copy the rsconnect::setAccountInfo(...)
#   line and run it in R once.
#
# Before deploying, test locally:
#   rmarkdown::run("tutorials/module05/module05.Rmd")   # or open it and press "Run Document"
#
# Then deploy (run from the RM1 repository folder). The app name is the last
# part of the URL embedded in the module page, e.g.
# https://bca-biostats.shinyapps.io/rm1-module01/
# Change `modules` to deploy only some of them, e.g. modules <- "05".
modules <- c("01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12")
for (m in modules) {
  # Shared layout (no left column, full width): refresh the module's copy of
  # tutorials/rm1-learnr.css, since each module folder is deployed on its own.
  file.copy(file.path("tutorials", "rm1-learnr.css"),
            file.path("tutorials", paste0("module", m)), overwrite = TRUE)
  rsconnect::deployApp(
    appDir = file.path("tutorials", paste0("module", m)),
    appPrimaryDoc = paste0("module", m, ".Rmd"),
    appName = paste0("rm1-module", m),
    account = "bca-biostats",
    # learnr tutorials are interactive R Markdown documents. Say so explicitly:
    # otherwise rsconnect can guess "quarto-static", which shinyapps.io rejects.
    appMode = "rmd-shiny",
    forceUpdate = TRUE
  )
}
