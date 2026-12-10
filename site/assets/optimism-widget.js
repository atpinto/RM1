/* RM1 Module 12: optimism explorer (.opw), no dependencies.
   data-sim: JSON from modules/12-logistic-model-building/optimism-sim.R
     { true_auc, reps, cells: [{ n, k, mean: {app, cv, new, slope}, lo: {...}, hi: {...} }] }
   Sliders: data-c="n" (index into the sample sizes), data-c="k" (index into
   the numbers of noise covariates). The chart shows, for the chosen n, the
   apparent, cross-validated and new-data AUC against the number of noise
   covariates (lines = means, bands = 10th to 90th percentiles over the
   simulated studies). */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const COL = { app: "#D55E00", cv: "#637238", new: "#0072B2", mut: "#6c757d", grid: "#eef0f2", txt: "#343a40" };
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

  function widget(root) {
    const sim = JSON.parse(root.dataset.sim);
    const ns = [...new Set(sim.cells.map(c => c.n))].sort((a, b) => a - b);
    const ks = [...new Set(sim.cells.map(c => c.k))].sort((a, b) => a - b);
    const cell = (n, k) => sim.cells.find(c => c.n === n && c.k === k);
    const sn = root.querySelector("input[data-c=n]"), sk = root.querySelector("input[data-c=k]");
    sn.max = ns.length - 1; sk.max = ks.length - 1;
    const svg = root.querySelector("svg"), out = root.querySelector("[data-r=out]");
    const W = 640, H = 300, m = { l: 48, r: 110, t: 14, b: 40 };
    const sx = i => m.l + i / (ks.length - 1) * (W - m.l - m.r);
    const y0 = 0.5, y1 = 1.0, sy = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);

    function draw() {
      const n = ns[+sn.value], ki = +sk.value, k = ks[ki];
      root.querySelector('[data-show="n"]').textContent = n.toLocaleString();
      root.querySelector('[data-show="k"]').textContent = k;
      svg.innerHTML = "";
      for (let v = 0.5; v <= 1.0001; v += 0.1) {
        el("line", { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), stroke: COL.grid }, svg);
        txt(svg, m.l - 6, sy(v) + 4, v.toFixed(1), { "text-anchor": "end", "font-size": 10 });
      }
      ks.forEach((kk, i) => txt(svg, sx(i), H - m.b + 15, kk, { "text-anchor": "middle", "font-size": 10 }));
      txt(svg, (m.l + W - m.r) / 2, H - 4, "Number of noise covariates added to the 5 real ones", { "text-anchor": "middle", fill: COL.txt, "font-size": 12 });
      txt(svg, 12, (m.t + H - m.b) / 2, "AUC", { "text-anchor": "middle", fill: COL.txt, "font-size": 12, transform: `rotate(-90 12 ${(m.t + H - m.b) / 2})` });
      el("line", { x1: sx(ki), x2: sx(ki), y1: m.t, y2: H - m.b, stroke: "#adb5bd", "stroke-dasharray": "3 3" }, svg);
      el("line", { x1: m.l, x2: W - m.r, y1: sy(sim.true_auc), y2: sy(sim.true_auc), stroke: COL.txt, "stroke-dasharray": "6 4" }, svg);
      txt(svg, W - m.r + 6, sy(sim.true_auc) + 4, "true model", { fill: COL.txt, "font-size": 10.5 });
      const cs = ks.map(kk => cell(n, kk));
      [["app", "apparent"], ["cv", "cross-validated"], ["new", "new data"]].forEach(([key, lab]) => {
        const band = cs.map((c, i) => `${sx(i)},${sy(c.hi[key])}`).join(" ") + " " +
          cs.map((c, i) => `${sx(i)},${sy(c.lo[key])}`).reverse().join(" ");
        el("polygon", { points: band, fill: COL[key], "fill-opacity": 0.12 }, svg);
        el("polyline", { points: cs.map((c, i) => `${sx(i)},${sy(c.mean[key])}`).join(" "), fill: "none", stroke: COL[key], "stroke-width": 2.5 }, svg);
        cs.forEach((c, i) => el("circle", { cx: sx(i), cy: sy(c.mean[key]), r: i === ki ? 5.5 : 3, fill: COL[key] }, svg));
        const last = cs[cs.length - 1].mean[key];
        txt(svg, W - m.r + 6, sy(last) + 4 + (key === "cv" ? 6 : key === "new" ? -6 : 0), lab, { fill: COL[key], "font-size": 11, "font-weight": 600 });
      });
      const c = cell(n, k);
      out.innerHTML =
        `<div><small>apparent AUC (same data)</small><b style="color:${COL.app}">${c.mean.app.toFixed(3)}</b></div>` +
        `<div><small>10-fold cross-validated AUC</small><b style="color:${COL.cv}">${c.mean.cv.toFixed(3)}</b></div>` +
        `<div><small>AUC in new data</small><b style="color:${COL.new}">${c.mean.new.toFixed(3)}</b></div>` +
        `<div class="hl"><small>optimism: apparent − new</small><b>${(c.mean.app - c.mean.new).toFixed(3)}</b></div>` +
        `<div><small>calibration slope in new data</small><b>${c.mean.slope.toFixed(2)}</b><small>1 = no overfitting</small></div>`;
    }
    sn.addEventListener("input", draw); sk.addEventListener("input", draw);
    draw();
  }
  document.querySelectorAll(".opw").forEach(widget);
})();
