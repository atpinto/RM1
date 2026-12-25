/* RM1 Module 11: calibration and discrimination explorer (.calw), no dependencies.
   data-p  JSON array of predicted probabilities from a fitted logistic model
   data-y  string of 0/1 outcomes in the same order
   Controls (data-c=...): g (number of groups), a (calibration-in-the-large
   shift on the log-odds scale), s (calibration slope), k (copies of the data).
   The predictions shown are p* = expit(a + m + s * (logit(p) - m)), m = mean logit. The widget draws the
   calibration plot (observed proportion vs mean predicted probability in groups
   of predicted risk), and reports the Hosmer-Lemeshow statistic and the AUC. */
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
  const expit = z => 1 / (1 + Math.exp(-z)), logit = p => Math.log(p / (1 - p));

  // upper tail of the chi-squared distribution: Q(df/2, x/2), regularised gamma
  function gammaln(x) {
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = x, t = x + 5.5, s = 1.000000000190015;
    t -= (x + 0.5) * Math.log(t);
    for (let j = 0; j < 6; j++) s += c[j] / ++y;
    return -t + Math.log(2.5066282746310005 * s / x);
  }
  function gammq(a, x) {
    if (x <= 0) return 1;
    if (x < a + 1) {            // series for P, then Q = 1 - P
      let ap = a, sum = 1 / a, del = sum;
      for (let n = 0; n < 500; n++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-12) break; }
      return 1 - sum * Math.exp(-x + a * Math.log(x) - gammaln(a));
    }
    let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;   // continued fraction for Q
    for (let i = 1; i < 500; i++) {
      const an = -i * (i - a); b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; const del = d * c; h *= del;
      if (Math.abs(del - 1) < 1e-12) break;
    }
    return Math.exp(-x + a * Math.log(x) - gammaln(a)) * h;
  }
  const pchisqUpper = (x, df) => gammq(df / 2, x / 2);

  function quantile7(sorted, q) {   // R's default quantile (type 7)
    const h = (sorted.length - 1) * q, lo = Math.floor(h);
    return sorted[lo] + (h - lo) * ((sorted[Math.min(lo + 1, sorted.length - 1)]) - sorted[lo]);
  }
  function auc(p, y) {              // Mann-Whitney, ties get average ranks
    const idx = p.map((v, i) => i).sort((i, j) => p[i] - p[j]);
    let r = new Array(p.length), i = 0;
    while (i < idx.length) {
      let j = i;
      while (j + 1 < idx.length && p[idx[j + 1]] === p[idx[i]]) j++;
      for (let k = i; k <= j; k++) r[idx[k]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    let n1 = 0, sr = 0;
    for (let k = 0; k < p.length; k++) if (y[k] === 1) { n1++; sr += r[k]; }
    const n0 = p.length - n1;
    return (sr - n1 * (n1 + 1) / 2) / (n1 * n0);
  }

  function widget(root) {
    const p0 = JSON.parse(root.dataset.p), y = root.dataset.y.split("").map(Number);
    const mlog = p0.reduce((u, v) => u + logit(v), 0) / p0.length;   // the slope stretches around the mean log-odds
    const ctl = {};
    root.querySelectorAll("input[data-c]").forEach(i => { ctl[i.dataset.c] = i; });
    const svg = root.querySelector("svg"), out = root.querySelector("[data-r=out]");
    const W = 560, H = 330, m = { l: 52, r: 16, t: 14, b: 40 };

    function draw() {
      const g = +ctl.g.value, a = +ctl.a.value, s = +ctl.s.value, k = +ctl.k.value;
      root.querySelector('[data-show="g"]').textContent = g;
      root.querySelector('[data-show="a"]').textContent = (a >= 0 ? "+" : "") + a.toFixed(2);
      root.querySelector('[data-show="s"]').textContent = s.toFixed(2);
      root.querySelector('[data-show="k"]').textContent = k === 1 ? "1 (the real data)" : k + " × " + p0.length.toLocaleString();
      const p = p0.map(v => expit(a + mlog + s * (logit(v) - mlog)));
      const sorted = p.slice().sort((u, v) => u - v);
      let cuts = [];
      for (let j = 0; j <= g; j++) cuts.push(quantile7(sorted, j / g));
      cuts = cuts.filter((v, j) => j === 0 || v > cuts[j - 1]);
      const G = cuts.length - 1, grp = [];
      for (let j = 0; j < G; j++) grp.push({ n: 0, o: 0, e: 0 });
      for (let i = 0; i < p.length; i++) {
        let j = 0;
        while (j < G - 1 && p[i] > cuts[j + 1]) j++;
        grp[j].n++; grp[j].o += y[i]; grp[j].e += p[i];
      }
      let X = 0;
      grp.forEach(q => { if (q.n > 0) X += (q.o - q.e) ** 2 / (q.e * (1 - q.e / q.n)); });
      X *= k;                       // k copies: every count, and the statistic, is k times as large
      const df = G - 2, pv = pchisqUpper(X, df), A = auc(p, y);
      const obsAll = y.reduce((u, v) => u + v, 0) / y.length, preAll = p.reduce((u, v) => u + v, 0) / p.length;

      svg.innerHTML = "";
      const top = Math.min(1, Math.max(0.3, Math.ceil(Math.max(...grp.map(q => Math.max(q.o / q.n, q.e / q.n))) * 10 + 0.5) / 10));
      const sx = v => m.l + v / top * (W - m.l - m.r), sy = v => H - m.b - v / top * (H - m.t - m.b);
      const step = top > 0.5 ? 0.1 : 0.05;
      for (let v = 0; v <= top + 1e-9; v += step) {
        el("line", { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), stroke: COL.grid }, svg);
        txt(svg, m.l - 6, sy(v) + 4, v.toFixed(2), { "text-anchor": "end", "font-size": 10 });
        txt(svg, sx(v), H - m.b + 15, v.toFixed(2), { "text-anchor": "middle", "font-size": 10 });
      }
      txt(svg, (m.l + W - m.r) / 2, H - 4, "Mean predicted probability in the group", { "text-anchor": "middle", fill: COL.txt, "font-size": 12 });
      txt(svg, 13, (m.t + H - m.b) / 2, "Observed proportion with the outcome", { "text-anchor": "middle", fill: COL.txt, "font-size": 12, transform: `rotate(-90 13 ${(m.t + H - m.b) / 2})` });
      el("line", { x1: sx(0), y1: sy(0), x2: sx(top), y2: sy(top), stroke: COL.mut, "stroke-dasharray": "5 4" }, svg);
      txt(svg, sx(top) - 4, sy(top) + 14, "perfect calibration", { "text-anchor": "end", "font-size": 10 });
      grp.forEach(q => {
        const ox = q.e / q.n, oy = q.o / q.n, se = Math.sqrt(oy * (1 - oy) / (q.n * k)) || 0;
        el("line", { x1: sx(ox), x2: sx(ox), y1: sy(Math.max(0, oy - 1.96 * se)), y2: sy(Math.min(top, oy + 1.96 * se)), stroke: COL.a, "stroke-opacity": 0.5, "stroke-width": 2 }, svg);
        el("circle", { cx: sx(ox), cy: sy(oy), r: 5, fill: COL.a }, svg);
      });
      out.innerHTML =
        `<div><small>overall: observed vs mean predicted</small><b>${obsAll.toFixed(3)} vs ${preAll.toFixed(3)}</b></div>` +
        `<div class="hl"><small>Hosmer–Lemeshow χ² (${df} df)</small><b>${X.toFixed(1)}</b><small>${pv < 0.0001 ? "p &lt; 0.0001" : "p = " + pv.toFixed(pv < 0.01 ? 4 : 3)}</small></div>` +
        `<div><small>AUC (discrimination)</small><b>${A.toFixed(3)}</b><small>${s > 0 ? "unchanged: the ranking is the same" : ""}</small></div>`;
    }
    Object.values(ctl).forEach(i => i.addEventListener("input", draw));
    const reset = root.querySelector("[data-reset]");
    if (reset) reset.addEventListener("click", () => { ctl.g.value = 10; ctl.a.value = 0; ctl.s.value = 1; ctl.k.value = 1; draw(); });
    draw();
  }
  document.querySelectorAll(".calw").forEach(widget);
})();
