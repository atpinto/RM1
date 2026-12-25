/* RM1 Module 8: overfitting explorer (.ofw), no dependencies.
   30 training points and 30 new points from the same smooth curve. A slider
   sets the degree of a polynomial fitted to the training data by least
   squares. Left: the data and the fitted curve. Right: R², adjusted R²,
   AIC and BIC for the training data, and the prediction error (RMSE) in
   the new data, against the degree. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const COL = { a: "#0072B2", b: "#D55E00", g: "#637238", p: "#6f42c1", mut: "#6c757d", grid: "#eef0f2", txt: "#343a40" };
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
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function normal(r) {
    const u = Math.max(r(), 1e-12), v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  const truth = x => 1.2 + 1.8 * Math.sin(1.1 * x) + 0.2 * x;     // x in [0, 4]
  const sc = x => x / 2 - 1;                               // to [-1, 1]
  function basis(x, d) {                                   // Legendre polynomials P0..Pd
    const t = sc(x), P = [1, t];
    for (let k = 1; k < d; k++) P.push(((2 * k + 1) * t * P[k] - k * P[k - 1]) / (k + 1));
    return P.slice(0, d + 1);
  }
  function lsfit(xs, ys, d) {                              // least squares via normal equations
    const p = d + 1, A = Array.from({ length: p }, () => new Array(p + 1).fill(0));
    xs.forEach((x, i) => {
      const b = basis(x, d);
      for (let r = 0; r < p; r++) {
        for (let c = 0; c < p; c++) A[r][c] += b[r] * b[c];
        A[r][p] += b[r] * ys[i];
      }
    });
    for (let c = 0; c < p; c++) {
      let piv = c;
      for (let r = c + 1; r < p; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      [A[c], A[piv]] = [A[piv], A[c]];
      for (let r = 0; r < p; r++) if (r !== c) {
        const f = A[r][c] / A[c][c];
        for (let k = c; k <= p; k++) A[r][k] -= f * A[c][k];
      }
    }
    const beta = A.map((row, i) => row[p] / row[i]);
    return x => basis(x, d).reduce((s, b, i) => s + b * beta[i], 0);
  }

  function widget(root) {
    const svgF = root.querySelector("svg[data-o=fit]");
    const svgM = root.querySelector("svg[data-o=metrics]");
    const slider = root.querySelector("input[data-o=deg]");
    const show = root.querySelector("[data-o=degshow]");
    const out = root.querySelector("[data-o=out]");
    const N = 40, DMAX = 10;
    let seed = 11, tr, te, stats;

    function simulate() {
      const r = rng(seed);
      // new data: fresh outcomes at the same x values, so the comparison
      // measures overfitting rather than extrapolation
      const x = Array.from({ length: N }, (_, i) => 4 * (i + 0.2 + 0.6 * r()) / N);
      tr = { x, y: x.map(v => truth(v) + 0.5 * normal(r)) };
      te = { x, y: x.map(v => truth(v) + 0.5 * normal(r)) };
      const ybar = tr.y.reduce((a, b) => a + b, 0) / N;
      const sst = tr.y.reduce((a, b) => a + (b - ybar) ** 2, 0);
      stats = [];
      for (let d = 1; d <= DMAX; d++) {
        const f = lsfit(tr.x, tr.y, d), p = d + 1;
        const rss = tr.x.reduce((s, x, i) => s + (tr.y[i] - f(x)) ** 2, 0);
        const r2 = 1 - rss / sst, adj = 1 - (rss / (N - p)) / (sst / (N - 1));
        const ll = -N / 2 * (Math.log(2 * Math.PI * rss / N) + 1);
        const k = p + 1;                                   // coefficients + sigma, as R's AIC()
        const rmse = Math.sqrt(te.x.reduce((s, x, i) => s + (te.y[i] - f(x)) ** 2, 0) / N);
        stats.push({ d, f, r2, adj, aic: -2 * ll + 2 * k, bic: -2 * ll + Math.log(N) * k, rmse,
                     rmseTr: Math.sqrt(rss / N) });
      }
    }

    const W = 330, H = 250, m = { l: 34, r: 10, t: 12, b: 32 };
    function drawFit(d) {
      svgF.innerHTML = "";
      const sx = v => m.l + v / 4 * (W - m.l - m.r), yr = [0, 5.5];
      const sy = v => H - m.b - (v - yr[0]) / (yr[1] - yr[0]) * (H - m.t - m.b);
      [1, 2, 3, 4, 5].forEach(v => {
        el("line", { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), stroke: COL.grid }, svgF);
        txt(svgF, m.l - 5, sy(v) + 4, v, { "text-anchor": "end" });
      });
      [0, 1, 2, 3, 4].forEach(v => txt(svgF, sx(v), H - m.b + 14, v, { "text-anchor": "middle" }));
      txt(svgF, (m.l + W - m.r) / 2, H - 3, "x", { "text-anchor": "middle", fill: COL.txt, "font-size": 12 });
      te.x.forEach((x, i) => el("circle", { cx: sx(x), cy: sy(te.y[i]), r: 3.2, fill: "none", stroke: COL.b, "stroke-width": 1.4 }, svgF));
      tr.x.forEach((x, i) => el("circle", { cx: sx(x), cy: sy(tr.y[i]), r: 3.4, fill: COL.a, "fill-opacity": 0.75 }, svgF));
      const f = stats[d - 1].f;
      let path = "";
      for (let j = 0; j <= 200; j++) {
        const x = 4 * j / 200, y = Math.max(yr[0] - 1, Math.min(yr[1] + 1, f(x)));
        path += (j ? "L" : "M") + sx(x).toFixed(1) + "," + sy(y).toFixed(1);
      }
      el("clipPath", { id: "ofw-clip" }, svgF).appendChild(el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b }));
      el("path", { d: path, fill: "none", stroke: COL.g, "stroke-width": 2.6, "clip-path": "url(#ofw-clip)" }, svgF);
    }

    function drawMetrics(d) {
      svgM.innerHTML = "";
      const sx = v => m.l + (v - 1) / (DMAX - 1) * (W - m.l - m.r - 40);
      const series = [
        { key: "rmseTr", col: COL.a, lab: "data used to fit" },
        { key: "rmse", col: COL.b, lab: "new data" }
      ];
      const lo = 0, hi = 1.0;
      const sy = v => H - m.b - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * (H - m.t - m.b);
      [0, 0.25, 0.5, 0.75, 1].forEach(v => {
        el("line", { x1: m.l, x2: W - m.r - 40, y1: sy(v), y2: sy(v), stroke: COL.grid }, svgM);
        txt(svgM, m.l - 5, sy(v) + 4, v.toFixed(2), { "text-anchor": "end", "font-size": 9 });
      });
      txt(svgM, 10, (m.t + H - m.b) / 2, "RMSE", { "text-anchor": "middle", fill: COL.txt, transform: `rotate(-90 10 ${(m.t + H - m.b) / 2})` });
      el("line", { x1: m.l, x2: W - m.r - 40, y1: H - m.b, y2: H - m.b, stroke: "#adb5bd" }, svgM);
      for (let k = 1; k <= DMAX; k++) if (k % 2 === 1 || k === DMAX) txt(svgM, sx(k), H - m.b + 14, k, { "text-anchor": "middle" });
      txt(svgM, (m.l + W - m.r - 40) / 2, H - 3, "polynomial degree", { "text-anchor": "middle", fill: COL.txt, "font-size": 12 });
      el("line", { x1: sx(d), x2: sx(d), y1: m.t, y2: H - m.b, stroke: COL.g, "stroke-dasharray": "4 3" }, svgM);
      series.forEach((s, j) => {
        const pts = stats.map(st => sx(st.d).toFixed(1) + "," + sy(st[s.key]).toFixed(1)).join(" ");
        el("polyline", { points: pts, fill: "none", stroke: s.col, "stroke-width": 2 }, svgM);
        stats.forEach(st => el("circle", { cx: sx(st.d), cy: sy(st[s.key]), r: st.d === d ? 4.5 : 2.4, fill: s.col }, svgM));
        txt(svgM, W - m.r - 36, sy(stats[DMAX - 1][s.key]) + 4, s.lab.split(" ")[0] === "new" ? "new" : "fitted", { fill: s.col, "font-size": 10 });
      });
      // best by each criterion
      const best = k => stats.reduce((a, b) => (b[k] < a[k] ? b : a)).d;
      const bestMax = k => stats.reduce((a, b) => (b[k] > a[k] ? b : a)).d;
      return { aic: best("aic"), bic: best("bic"), rmse: best("rmse"), adj: bestMax("adj") };
    }

    function update() {
      const d = +slider.value, s = stats[d - 1];
      show.textContent = d;
      drawFit(d);
      const b = drawMetrics(d);
      out.innerHTML =
        `<div><small>R² (data used to fit)</small><b>${s.r2.toFixed(3)}</b></div>` +
        `<div><small>adjusted R²</small><b>${s.adj.toFixed(3)}</b><small>best at degree ${b.adj}</small></div>` +
        `<div><small>AIC</small><b>${s.aic.toFixed(1)}</b><small>best at degree ${b.aic}</small></div>` +
        `<div><small>BIC</small><b>${s.bic.toFixed(1)}</b><small>best at degree ${b.bic}</small></div>` +
        `<div class="hl"><small>prediction error in new data (RMSE)</small><b>${s.rmse.toFixed(3)}</b><small>best at degree ${b.rmse}</small></div>`;
    }
    slider.addEventListener("input", update);
    root.querySelector("button[data-o=new]").addEventListener("click", () => { seed = Math.floor(Math.random() * 1e9); simulate(); update(); });
    simulate(); update();
  }
  document.querySelectorAll(".ofw").forEach(widget);
})();
