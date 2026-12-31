# RM1 · Regression Modelling for Biostatistics 1

Course notes with R and Stata examples, for the Biostatistics Collaboration of Australia unit RM1. The current course is live at <https://atpinto.github.io/RM1/>.

## What is in this repository

The repository holds three versions of the notes. Each has its own source, so a change in one doesn't change the others.

| Folder | What it is | Live at |
|---|---|---|
| Main folder | **The current course.** Full-width pages with short videos, interactive boxes and R code that runs in the browser. The text is in `modules/`, one folder per module. | [/RM1/](https://atpinto.github.io/RM1/) |
| [`alternative_format_2027/`](alternative_format_2027/) | The same 12 modules in a more conventional layout, with a menu on the left and a text column. Kept as an alternative to the current course. | [/RM1/alternative_format_2027/](https://atpinto.github.io/RM1/alternative_format_2027/) |
| [`material_2026/`](material_2026/) | The original material used up to 2026: the 12-chapter Quarto book, its datasets (`Data/`), exercise solutions (`Exercises_solutions/`) and lecture slides (`untitled folder/`). Kept for reference. | [/RM1/material_2026/](https://atpinto.github.io/RM1/material_2026/) |

The other folders support these:

- `docs/` holds the published pages of all three versions. The build makes them, so don't edit them by hand.
- `rm1-editor/` is the lecturer editor described below.
- `Data/` holds copies of the datasets that the 2026 PDFs read from that address. The current course reads its data from the [Datasets](https://github.com/atpinto/Datasets) repository.
- `assets/`, `design/`, `editor/`, `images/`, `videos/` and the folders starting with `_` are parts of the current course. [BUILDING.md](BUILDING.md) explains them and how to render the site.

## How to quickly edit the text

You can edit **all 12 modules and the matrix algebra supplement** in your browser. To publish, sign in to GitHub with an account that has write access to this repository. No local installation is needed.

### 1. Open a page in editing mode

[Edit the course homepage](https://atpinto.github.io/RM1/index.html#edit) or expand a module below and choose a page. Each link opens with editing enabled.

<details>
<summary>Module 1: Simple linear regression</summary>

- [Overview](https://atpinto.github.io/RM1/modules/01-simple-linear-regression/index.html#edit)
- [1.1 Why regression?](https://atpinto.github.io/RM1/modules/01-simple-linear-regression/what-is-regression.html#edit)
- [1.2 The regression model](https://atpinto.github.io/RM1/modules/01-simple-linear-regression/regression-model.html#edit)
- [1.3 Fitting the regression line](https://atpinto.github.io/RM1/modules/01-simple-linear-regression/least-squares.html#edit)
- [1.4 Estimation and prediction](https://atpinto.github.io/RM1/modules/01-simple-linear-regression/reading-output.html#edit)
- [1.5 Binary covariates](https://atpinto.github.io/RM1/modules/01-simple-linear-regression/binary.html#edit)
- [1.6 Exercises and homework](https://atpinto.github.io/RM1/modules/01-simple-linear-regression/exercises.html#edit)

</details>

<details>
<summary>Module 2: Checking assumptions</summary>

- [Overview](https://atpinto.github.io/RM1/modules/02-checking-assumptions/index.html#edit)
- [2.1 The four assumptions](https://atpinto.github.io/RM1/modules/02-checking-assumptions/assumptions.html#edit)
- [2.2 Checking assumptions in practice](https://atpinto.github.io/RM1/modules/02-checking-assumptions/worked-example.html#edit)
- [2.3 Binary covariates and the t-test](https://atpinto.github.io/RM1/modules/02-checking-assumptions/binary.html#edit)
- [2.4 Transformations](https://atpinto.github.io/RM1/modules/02-checking-assumptions/transformations.html#edit)
- [2.5 Non-constant variance](https://atpinto.github.io/RM1/modules/02-checking-assumptions/other-remedies.html#edit)
- [2.6 Exercises and homework](https://atpinto.github.io/RM1/modules/02-checking-assumptions/exercises.html#edit)

</details>

<details>
<summary>Module 3: Outliers and influential observations</summary>

- [Overview](https://atpinto.github.io/RM1/modules/03-binary-covariates-outliers/index.html#edit)
- [3.1 Outliers, leverage and influence](https://atpinto.github.io/RM1/modules/03-binary-covariates-outliers/unusual.html#edit)
- [3.2 Measuring leverage and influence](https://atpinto.github.io/RM1/modules/03-binary-covariates-outliers/measures.html#edit)
- [3.3 Diagnostic plots](https://atpinto.github.io/RM1/modules/03-binary-covariates-outliers/plots.html#edit)
- [3.4 What to do about influential points](https://atpinto.github.io/RM1/modules/03-binary-covariates-outliers/what-to-do.html#edit)
- [3.5 Exercises and homework](https://atpinto.github.io/RM1/modules/03-binary-covariates-outliers/exercises.html#edit)

</details>

<details>
<summary>Module 4: Multiple linear regression</summary>

- [Overview](https://atpinto.github.io/RM1/modules/04-multiple-linear-regression/index.html#edit)
- [4.1 Confounding](https://atpinto.github.io/RM1/modules/04-multiple-linear-regression/confounding.html#edit)
- [4.2 The multiple linear regression model](https://atpinto.github.io/RM1/modules/04-multiple-linear-regression/mlr.html#edit)
- [4.3 Categorical covariates with more than two categories](https://atpinto.github.io/RM1/modules/04-multiple-linear-regression/categorical.html#edit)
- [4.4 Linear combinations of coefficients](https://atpinto.github.io/RM1/modules/04-multiple-linear-regression/lincom.html#edit)
- [4.5 Checking the assumptions](https://atpinto.github.io/RM1/modules/04-multiple-linear-regression/checking.html#edit)
- [4.6 Exercises and homework](https://atpinto.github.io/RM1/modules/04-multiple-linear-regression/exercises.html#edit)

</details>

<details>
<summary>Module 5: Multiple regression theory</summary>

- [Overview](https://atpinto.github.io/RM1/modules/05-multiple-regression-theory/index.html#edit)
- [5.1 Regression in matrix form](https://atpinto.github.io/RM1/modules/05-multiple-regression-theory/matrix-form.html#edit)
- [5.2 Least squares estimates](https://atpinto.github.io/RM1/modules/05-multiple-regression-theory/least-squares.html#edit)
- [5.3 Fitted values, residuals and the hat matrix](https://atpinto.github.io/RM1/modules/05-multiple-regression-theory/hat-matrix.html#edit)
- [5.4 Inference for the coefficients](https://atpinto.github.io/RM1/modules/05-multiple-regression-theory/inference.html#edit)
- [5.5 The analysis of variance](https://atpinto.github.io/RM1/modules/05-multiple-regression-theory/anova.html#edit)
- [5.6 Prediction: confidence and prediction intervals](https://atpinto.github.io/RM1/modules/05-multiple-regression-theory/prediction.html#edit)
- [5.7 Least squares and maximum likelihood](https://atpinto.github.io/RM1/modules/05-multiple-regression-theory/likelihood.html#edit)
- [5.8 Exercises and homework](https://atpinto.github.io/RM1/modules/05-multiple-regression-theory/exercises.html#edit)

</details>

<details>
<summary>Module 6: Interaction and collinearity</summary>

- [Overview](https://atpinto.github.io/RM1/modules/06-interaction-collinearity/index.html#edit)
- [6.1 Interaction (effect modification)](https://atpinto.github.io/RM1/modules/06-interaction-collinearity/interaction.html#edit)
- [6.2 Examples from HERS](https://atpinto.github.io/RM1/modules/06-interaction-collinearity/examples.html#edit)
- [6.3 Exploring interactions further](https://atpinto.github.io/RM1/modules/06-interaction-collinearity/more-interactions.html#edit)
- [6.4 Collinearity](https://atpinto.github.io/RM1/modules/06-interaction-collinearity/collinearity.html#edit)
- [6.5 Exercises and homework](https://atpinto.github.io/RM1/modules/06-interaction-collinearity/exercises.html#edit)

</details>

<details>
<summary>Module 7: Non-linear effects</summary>

- [Overview](https://atpinto.github.io/RM1/modules/07-non-linear-effects/index.html#edit)
- [7.1 When a straight line isn't enough](https://atpinto.github.io/RM1/modules/07-non-linear-effects/non-linear.html#edit)
- [7.2 Polynomial regression](https://atpinto.github.io/RM1/modules/07-non-linear-effects/polynomials.html#edit)
- [7.3 Restricted cubic splines](https://atpinto.github.io/RM1/modules/07-non-linear-effects/splines.html#edit)
- [7.4 Fractional polynomials](https://atpinto.github.io/RM1/modules/07-non-linear-effects/fractional-polynomials.html#edit)
- [7.5 The bootstrap](https://atpinto.github.io/RM1/modules/07-non-linear-effects/bootstrap.html#edit)
- [7.6 Exercises and homework](https://atpinto.github.io/RM1/modules/07-non-linear-effects/exercises.html#edit)

</details>

<details>
<summary>Module 8: Model building</summary>

- [Overview](https://atpinto.github.io/RM1/modules/08-model-building/index.html#edit)
- [8.1 Choosing a model, and comparing nested models](https://atpinto.github.io/RM1/modules/08-model-building/nested.html#edit)
- [8.2 R², adjusted R², AIC and BIC](https://atpinto.github.io/RM1/modules/08-model-building/aic-bic.html#edit)
- [8.3 Overfitting](https://atpinto.github.io/RM1/modules/08-model-building/overfitting.html#edit)
- [8.4 Models for prediction](https://atpinto.github.io/RM1/modules/08-model-building/prediction.html#edit)
- [8.5 Isolating the effect of an exposure](https://atpinto.github.io/RM1/modules/08-model-building/exposure.html#edit)
- [8.6 Understanding several predictors](https://atpinto.github.io/RM1/modules/08-model-building/several.html#edit)
- [8.7 Exercises and homework](https://atpinto.github.io/RM1/modules/08-model-building/exercises.html#edit)

</details>

<details>
<summary>Module 9: Logistic regression</summary>

- [Overview](https://atpinto.github.io/RM1/modules/09-logistic-regression/index.html#edit)
- [9.1 Why a new model for binary outcomes?](https://atpinto.github.io/RM1/modules/09-logistic-regression/why-logistic.html#edit)
- [9.2 Probability, odds and log-odds](https://atpinto.github.io/RM1/modules/09-logistic-regression/odds.html#edit)
- [9.3 Interpreting the coefficients](https://atpinto.github.io/RM1/modules/09-logistic-regression/interpretation.html#edit)
- [9.4 Multiple logistic regression](https://atpinto.github.io/RM1/modules/09-logistic-regression/multiple.html#edit)
- [9.5 The likelihood ratio test](https://atpinto.github.io/RM1/modules/09-logistic-regression/lrt.html#edit)
- [9.6 Confounding](https://atpinto.github.io/RM1/modules/09-logistic-regression/confounding.html#edit)
- [9.7 Exercises and homework](https://atpinto.github.io/RM1/modules/09-logistic-regression/exercises.html#edit)

</details>

<details>
<summary>Module 10: Logistic: interaction and diagnostics</summary>

- [Overview](https://atpinto.github.io/RM1/modules/10-logistic-interaction-diagnostics/index.html#edit)
- [10.1 Interaction](https://atpinto.github.io/RM1/modules/10-logistic-interaction-diagnostics/interaction.html#edit)
- [10.2 Predicted probabilities](https://atpinto.github.io/RM1/modules/10-logistic-interaction-diagnostics/prediction.html#edit)
- [10.3 Residuals and diagnostics](https://atpinto.github.io/RM1/modules/10-logistic-interaction-diagnostics/diagnostics.html#edit)
- [10.4 Exercises and homework](https://atpinto.github.io/RM1/modules/10-logistic-interaction-diagnostics/exercises.html#edit)

</details>

<details>
<summary>Module 11: Logistic: linearity, ROC, calibration</summary>

- [Overview](https://atpinto.github.io/RM1/modules/11-logistic-linearity-roc/index.html#edit)
- [11.1 More diagnostic tools](https://atpinto.github.io/RM1/modules/11-logistic-linearity-roc/diagnostics.html#edit)
- [11.2 Checking linearity](https://atpinto.github.io/RM1/modules/11-logistic-linearity-roc/linearity.html#edit)
- [11.3 Discrimination: the ROC curve](https://atpinto.github.io/RM1/modules/11-logistic-linearity-roc/roc.html#edit)
- [11.4 Calibration and goodness of fit](https://atpinto.github.io/RM1/modules/11-logistic-linearity-roc/calibration.html#edit)
- [11.5 Exercises and homework](https://atpinto.github.io/RM1/modules/11-logistic-linearity-roc/exercises.html#edit)

</details>

<details>
<summary>Module 12: Building and validating models</summary>

- [Overview](https://atpinto.github.io/RM1/modules/12-logistic-model-building/index.html#edit)
- [12.1 Explanation or prediction?](https://atpinto.github.io/RM1/modules/12-logistic-model-building/prediction-explanation.html#edit)
- [12.2 How to build a prediction model](https://atpinto.github.io/RM1/modules/12-logistic-model-building/seven-steps.html#edit)
- [12.3 Optimism and internal validation](https://atpinto.github.io/RM1/modules/12-logistic-model-building/optimism.html#edit)
- [12.4 Calibration](https://atpinto.github.io/RM1/modules/12-logistic-model-building/calibration.html#edit)
- [12.5 Building models to explain](https://atpinto.github.io/RM1/modules/12-logistic-model-building/explanation.html#edit)
- [12.6 Exercises and homework](https://atpinto.github.io/RM1/modules/12-logistic-model-building/exercises.html#edit)

</details>

<details>
<summary>Extra: Matrix algebra for statisticians</summary>

- [Overview](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/index.html#edit)
- [1. Vectors and matrices](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/basics.html#edit)
- [2. Inverse, determinant, rank and trace](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/inverse.html#edit)
- [3. Idempotent, projection and positive definite matrices](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/special.html#edit)
- [4. Expected values of random vectors and matrices](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/expectation.html#edit)
- [5. Variance-covariance matrices](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/variance.html#edit)
- [6. Quadratic forms](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/quadratic.html#edit)
- [7. The multivariate normal distribution](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/mvn.html#edit)
- [8. Differentiating with respect to a vector](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/calculus.html#edit)
- [9. Putting it together: regression theory in one table](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/summary-table.html#edit)
- [10. Exercises](https://atpinto.github.io/RM1/modules/extra-matrix-algebra/exercises.html#edit)

</details>

Already on the [course website](https://atpinto.github.io/RM1/)? Scroll to the bottom of any page and select **Lecturer editor**. The pages of `alternative_format_2027` have the same button, and their edits go through a separate workflow, [Publish RM1 alternative format edits](https://github.com/atpinto/RM1/actions/workflows/module-1.yml).

### 2. Edit and preview

1. Click an outlined passage, heading, figure caption or margin note. Use **Find text** to locate hidden material such as quiz feedback.
2. Change the wording. Keep inline code, calculated values such as `%.2f` and references inside `⟦ ⟧` intact.
3. Add a short summary, such as “Clarify the slope interpretation”. Select **Preview**, check the result, then **Save draft**.
4. Repeat for any other changes on the same page.

> **Keep this tab open.** Drafts stay in this tab until you close it or discard them. Publish one page at a time.

### 3. Publish through GitHub

1. Select **Publish changes**, review the edits and choose **1. Copy edits**.
2. Select **2. Open GitHub to publish**. This opens [Publish RM1 edits](https://github.com/atpinto/RM1/actions/workflows/site2-editor.yml).
3. Click **Run workflow** and keep the branch set to `main`. Paste the entire copied text into **Paste the edits copied by the RM1 editor**.
4. Leave **Test the build without publishing** unchecked. Click **Run workflow** at the bottom of the form.
5. Wait for a **green tick** beside your run, then refresh the course page. The workflow checks the live page and, for module pages, the updated module PDF.

### If something goes wrong

- **No Run workflow button?** Check that you’re signed in with the GitHub account that has write access.
- **Someone else edited the page?** Copy your wording somewhere safe, refresh the page and reapply it to the latest version.
- **Red cross?** Open the run to see which step failed. If only verification failed, check the [commit history](https://github.com/atpinto/RM1/commits/main/) before submitting again.

[Building the site](BUILDING.md) · [Editor maintenance](rm1-editor/README.md) · [Alternative format setup](alternative_format_2027/README.md) · [2026 Stata setup notes](material_2026/README_FIRST)
