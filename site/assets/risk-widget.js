/* RM1 Module 10: predicted probability explorer (.rw), no dependencies.
   A fitted logistic regression is passed in data attributes:
     data-beta  JSON {"(Intercept)": b0, "age": b1, ...}
     data-vcov  JSON array, the variance-covariance matrix in the same order
     data-xvar  the covariate drawn on the x-axis (e.g. "age"), with
                data-xmin / data-xmax
   Each <input data-var="name"> (range or checkbox) gives one covariate value.
   The widget shows the linear predictor, its 95% CI, the probability and its
   95% CI (by back-transforming the CI of the linear predictor), and the
   probability curve against the x-axis covariate with its band. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const COL = { a: "#0072B2", b: "#D55E00", g: "#637238", mut: "#6c757d", grid: "#eef0f2", txt: "#343a40" };
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, attrs) {
    const t = el("text", Object.assign({ x, y, "font-size": 11, fill: COL.mut }, attrs || {}), parent);
    t.textContent = s;
    return t;
  }
  const expit = z => 1 / (1 + Math.exp(-z));

  function widget(root) {
    const beta = JSON.parse(root.dataset.beta), V = JSON.parse(root.dataset.vcov);
    const names = Object.keys(beta), b = names.map(n => beta[n]);
    const xvar = root.dataset.xvar, xmin = +root.dataset.xmin, xmax = +root.dataset.xmax;
    const inputs = {};
    root.querySelectorAll("input[data-var]").forEach(i => { inputs[i.dataset.var] = i; });
    const svg = root.querySelector("svg"), out = root.querySelector("[data-r=out]");
    const W = 640, H = 280, m = { l: 48, r: 14, t: 14, b: 38 };

    function value(name, prof) {
      if (name === "(Intercept)") return 1;
      if (name in prof) return prof[name];
      return 0;
    }
    function predict(prof) {
      const x = names.map(n => value(n, prof));
      const eta = x.reduce((s, v, i) => s + v * b[i], 0);
      let v = 0;
      for (let i = 0; i < x.length; i++) for (let j = 0; j < x.length; j++) v += x[i] * V[i][j] * x[j];
      const se = Math.sqrt(v);
      return { eta, se, p: expit(eta), lo: expit(eta - 1.96 * se), hi: expit(eta + 1.96 * se) };
    }
    function profile() {
      const prof = {};
      for (const k in inputs) {
        const i = inputs[k];
        prof[k] = i.type === "checkbox" ? (i.checked ? 1 : 0) : +i.value;
        const s = root.querySelector(`[data-show="${k}"]`);
        if (s) s.textContent = i.type === "checkbox" ? (i.checked ? "yes" : "no") : i.value;
      }
      // derived terms, e.g. data-derive='{"bmichol":["bmi_10","chol_50"]}' (products)
      // and centring/scaling, e.g. data-scale='{"age_10":["age",46.28,10]}'
      const sc = JSON.parse(root.dataset.scale || "{}");
      for (const k in sc) prof[k] = (prof[sc[k][0]] - sc[k][1]) / sc[k][2];
      const dv = JSON.parse(root.dataset.derive || "{}");
      for (const k in dv) prof[k] = dv[k].reduce((s, n) => s * prof[n], 1);
      return prof;
    }
    function draw() {
      const prof = profile(), cur = predict(prof);
      svg.innerHTML = "";
      const pts = [];
      for (let j = 0; j <= 80; j++) {
        const xv = xmin + (xmax - xmin) * j / 80, pr = Object.assign({}, prof);
        pr[xvar] = xv;
        const sc = JSON.parse(root.dataset.scale || "{}");
        for (const k in sc) pr[k] = (pr[sc[k][0]] - sc[k][1]) / sc[k][2];
        const dv = JSON.parse(root.dataset.derive || "{}");
        for (const k in dv) pr[k] = dv[k].reduce((s, n) => s * pr[n], 1);
        pts.push(Object.assign({ x: xv }, predict(pr)));
      }
      const ymax = Math.min(1, Math.max(0.1, Math.ceil(Math.max(...pts.map(q => q.hi)) * 10) / 10));
      const sx = v => m.l + (v - xmin) / (xmax - xmin) * (W - m.l - m.r);
      const sy = v => H - m.b - v / ymax * (H - m.t - m.b);
      const nt = 5;
      for (let k = 0; k <= nt; k++) {
        const v = ymax * k / nt;
        el("line", { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), stroke: COL.grid }, svg);
        txt(svg, m.l - 6, sy(v) + 4, v.toFixed(2), { "text-anchor": "end", "font-size": 10 });
      }
      const step = (xmax - xmin) > 40 ? 10 : 5;
      for (let v = Math.ceil(xmin / step) * step; v <= xmax; v += step) txt(svg, sx(v), H - m.b + 15, v, { "text-anchor": "middle", "font-size": 10 });
      txt(svg, (m.l + W - m.r) / 2, H - 4, root.dataset.xlab, { "text-anchor": "middle", fill: COL.txt, "font-size": 12 });
      txt(svg, 12, (m.t + H - m.b) / 2, "Predicted probability", { "text-anchor": "middle", fill: COL.txt, "font-size": 12, transform: `rotate(-90 12 ${(m.t + H - m.b) / 2})` });
      const band = pts.map(q => `${sx(q.x).toFixed(1)},${sy(q.hi).toFixed(1)}`).join(" ") + " " +
        pts.slice().reverse().map(q => `${sx(q.x).toFixed(1)},${sy(q.lo).toFixed(1)}`).join(" ");
      el("polygon", { points: band, fill: COL.a, "fill-opacity": 0.15 }, svg);
      el("polyline", { points: pts.map(q => `${sx(q.x).toFixed(1)},${sy(q.p).toFixed(1)}`).join(" "), fill: "none", stroke: COL.a, "stroke-width": 2.5 }, svg);
      const xc = prof[xvar];
      el("line", { x1: sx(xc), x2: sx(xc), y1: sy(cur.lo), y2: sy(cur.hi), stroke: COL.b, "stroke-width": 3 }, svg);
      el("circle", { cx: sx(xc), cy: sy(cur.p), r: 5.5, fill: COL.b }, svg);
      out.innerHTML =
        `<div><small>linear predictor (log-odds) x'β̂</small><b>${cur.eta.toFixed(3)}</b><small>SE ${cur.se.toFixed(3)}</small></div>` +
        `<div><small>95% CI for the log-odds</small><b>${(cur.eta - 1.96 * cur.se).toFixed(3)} to ${(cur.eta + 1.96 * cur.se).toFixed(3)}</b></div>` +
        `<div class="hl"><small>predicted probability</small><b>${cur.p.toFixed(3)}</b><small>95% CI ${cur.lo.toFixed(3)} to ${cur.hi.toFixed(3)}</small></div>`;
    }
    Object.values(inputs).forEach(i => i.addEventListener("input", draw));
    draw();
  }
  document.querySelectorAll(".rw").forEach(widget);
})();
