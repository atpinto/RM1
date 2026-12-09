# Simulation behind the optimism explorer in Module 12 (writes optimism-sim.json).
# Run from this folder: Rscript optimism-sim.R   (takes a few minutes)
#
# "Truth": the logistic model chd69 ~ age + chol + sbp + bmi + smoke fitted to
# the WCGS data (n = 3141). New people are made by resampling WCGS covariate
# rows and drawing the outcome from the true model; k pure-noise covariates,
# N(0, 1) and unrelated to the outcome, are added. For each development sample
# size n and number of noise covariates k we fit the model with all 5 + k
# covariates and record: the apparent AUC (same data), the 10-fold
# cross-validated AUC, and the AUC and calibration slope in a large new sample.
suppressPackageStartupMessages(library(pROC))
wcgs <- read.csv("https://raw.githubusercontent.com/atpinto/Datasets/main/RM1/wcgs.csv")
w <- na.omit(wcgs[, c("age", "chol", "sbp", "bmi", "smoke", "chd69")]); w <- w[w$chol < 645, ]
truth <- glm(chd69 ~ age + chol + sbp + bmi + smoke, family = binomial, data = w)
K <- 40
make <- function(N) {
  d <- w[sample(nrow(w), N, replace = TRUE), c("age", "chol", "sbp", "bmi", "smoke")]
  d$y <- rbinom(N, 1, predict(truth, d, type = "response"))
  z <- matrix(rnorm(N * K), N, K, dimnames = list(NULL, paste0("z", 1:K)))
  cbind(d, z)
}
fauc <- function(y, p) as.numeric(auc(roc(y, p, quiet = TRUE, direction = "<")))
set.seed(2027)
test <- make(20000)
true_auc <- fauc(test$y, predict(truth, test))
ns <- c(250, 500, 1000, 2000, 3141); ks <- c(0, 2, 5, 10, 20, 40); R <- 60
res <- list()
for (n in ns) for (k in ks) {
  f <- reformulate(c("age", "chol", "sbp", "bmi", "smoke", if (k > 0) paste0("z", 1:k)), "y")
  out <- t(replicate(R, {
    d <- make(n)
    fit <- suppressWarnings(glm(f, family = binomial, data = d))
    app <- fauc(d$y, fitted(fit))
    fold <- integer(n); for (yy in 0:1) { i <- which(d$y == yy); fold[i] <- sample(rep(1:10, length.out = length(i))) }
    cvp <- numeric(n)
    for (j in 1:10) cvp[fold == j] <- suppressWarnings(predict(glm(f, family = binomial, data = d[fold != j, ]), d[fold == j, ]))
    lp <- predict(fit, test)
    slope <- coef(glm(test$y ~ lp, family = binomial))[2]
    c(app = app, cv = fauc(d$y, cvp), new = fauc(test$y, lp), slope = unname(slope))
  }))
  res[[length(res) + 1]] <- list(n = n, k = k, mean = as.list(round(colMeans(out), 4)),
                                 lo = as.list(round(apply(out, 2, quantile, 0.1), 4)),
                                 hi = as.list(round(apply(out, 2, quantile, 0.9), 4)))
  cat(n, k, round(colMeans(out), 3), "\n")
}
writeLines(jsonlite::toJSON(list(true_auc = round(true_auc, 4), reps = R, cells = res), auto_unbox = TRUE),
           "optimism-sim.json")
