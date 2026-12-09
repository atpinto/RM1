# Deploy the RM1 learnr tutorials to shinyapps.io (account: bca-biostats).
#
# One-time setup on your computer:
#   install.packages(c("learnr", "rsconnect"))
#   In shinyapps.io: Account > Tokens > Show > copy the rsconnect::setAccountInfo(...)
#   line and run it in R once.
#
# Before deploying, test locally:
#   learnr::run_tutorial("tutorials/module01/module01.Rmd")   # or open it and press "Run Document"
#
# Then deploy (run from the RM1 repository folder). The app name is the last
# part of the URL embedded in the module page, e.g.
# https://bca-biostats.shinyapps.io/rm1-module01/
rsconnect::deployApp(
  appDir = "tutorials/module01",
  appPrimaryDoc = "module01.Rmd",
  appName = "rm1-module01",
  account = "bca-biostats",
  # learnr tutorials are interactive R Markdown documents. Say so explicitly:
  # otherwise rsconnect can guess "quarto-static", which shinyapps.io rejects.
  appMode = "rmd-shiny",
  forceUpdate = TRUE
)
