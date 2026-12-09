/* RM1 Module 7: bootstrap explorer (.bw), no dependencies.
   A sample of 40 (x, y) pairs with skewed, unequal-variance errors. Each
   bootstrap resample draws 40 rows with replacement and refits the least
   squares line. Left: the data (dot size = times drawn in the latest
   resample), the original line and the latest bootstrap line. Right: the
   histogram of bootstrap slopes with the percentile 95% interval. The text
   compares the bootstrap SE with the model-based SE. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const COL = { a: "#0072B2", b: "#D55E00", mut: "#6c757d", grid: "#eef0f2", txt: "#343a40", bar: "#9ecae1" };

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, attrs) {
    const t = el("text", Object.assign({ x, y, "font-size": 12, fill: COL.mut }, attrs || {}), parent);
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
  function fit(x, y, idx) {
    let n = idx.length, sx = 0, sy = 0;
    idx.forEach(i => { sx += x[i]; sy += y[i]; });
    const mx = sx / n, my = sy / n;
    let sxy = 0, sxx = 0;
    idx.forEach(i => { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; });
    const b1 = sxy / sxx, b0 = my - b1 * mx;
    let rss = 0;
    idx.forEach(i => { rss += (y[i] - b0 - b1 * x[i]) ** 2; });
    return { b0, b1, se: Math.sqrt(rss / (n - 2) / sxx) };
  }
  function quant(sorted, p) {
    const h = (sorted.length - 1) * p, lo = Math.floor(h);
    return sorted[lo] + (h - lo) * ((sorted[Math.min(lo + 1, sorted.length - 1)]) - sorted[lo]);
  }
  function fmt(v, d) { return (v < 0 ? "−" : "") + Math.abs(v).toFixed(d); }

  function widget(root) {
    const svgL = root.querySelector("svg[data-b=data]");
    const svgR = root.querySelector("svg[data-b=hist]");
    const out = root.querySelector("[data-b=out]");
    const N = 40, r = rng(7);
    const x = [], y = [];
    for (let i = 0; i < N; i++) {
      const xi = 1 + 9 * r();
      // exponential errors (skewed), spread growing with x
      const e = (-Math.log(Math.max(r(), 1e-9)) - 1) * (0.4 + 0.35 * xi);
      x.push(xi); y.push(2 + 0.8 * xi + e);
    }
    const all = x.map((_, i) => i);
    const orig = fit(x, y, all);
    let slopes = [], last = null, draw = rng(2024);

    const W = 330, H = 260, m = { l: 36, r: 10, t: 12, b: 34 };
    const xr = [0, 11], yr = [-2, 18];
    const sx = v => m.l + (v - xr[0]) / (xr[1] - xr[0]) * (W - m.l - m.r);
    const sy = v => H - m.b - (v - yr[0]) / (yr[1] - yr[0]) * (H - m.t - m.b);

    function drawData() {
      svgL.innerHTML = "";
      [0, 5, 10, 15].forEach(v => {
        el("line", { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), stroke: COL.grid }, svgL);
        txt(svgL, m.l - 5, sy(v) + 4, v, { "text-anchor": "end", "font-size": 10 });
      });
      [0, 5, 10].forEach(v => txt(svgL, sx(v), H - m.b + 14, v, { "text-anchor": "middle", "font-size": 10 }));
      txt(svgL, (m.l + W - m.r) / 2, H - 4, "x", { "text-anchor": "middle", fill: COL.txt });
      const cnt = new Array(N).fill(last ? 0 : 1);
      if (last) last.idx.forEach(i => cnt[i]++);
      for (let i = 0; i < N; i++) {
        if (cnt[i] === 0) {
          el("circle", { cx: sx(x[i]), cy: sy(y[i]), r: 3.5, fill: "none", stroke: "#adb5bd" }, svgL);
        } else {
          el("circle", { cx: sx(x[i]), cy: sy(y[i]), r: 3 + 2.2 * (cnt[i] - 1), fill: COL.a, "fill-opacity": 0.55 }, svgL);
          if (cnt[i] > 1) txt(svgL, sx(x[i]) + 6 + 2 * cnt[i], sy(y[i]) - 4, "×" + cnt[i], { "font-size": 10, fill: COL.txt });
        }
      }
      const line = (f, col, dash) => el("line", { x1: sx(0.5), x2: sx(10.5), y1: sy(f.b0 + f.b1 * 0.5), y2: sy(f.b0 + f.b1 * 10.5), stroke: col, "stroke-width": 2.5, "stroke-dasharray": dash || "" }, svgL);
      line(orig, COL.txt, "5 4");
      if (last) line(last.f, COL.b);
    }

    function drawHist() {
      svgR.innerHTML = "";
      const lo = orig.b1 - 0.8, hi = orig.b1 + 0.8, nb = 48, bw = (hi - lo) / nb;
      const counts = new Array(nb).fill(0);
      slopes.forEach(s => { const k = Math.floor((s - lo) / bw); if (k >= 0 && k < nb) counts[k]++; });
      const cmax = Math.max(5, ...counts);
      const hx = v => m.l + (v - lo) / (hi - lo) * (W - m.l - m.r);
      const hy = c => H - m.b - c / cmax * (H - m.t - m.b);
      el("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: "#adb5bd" }, svgR);
      counts.forEach((c, k) => {
        if (c) el("rect", { x: hx(lo + k * bw) + 0.5, y: hy(c), width: Math.max(1, hx(lo + bw) - hx(lo) - 1), height: H - m.b - hy(c), fill: COL.bar }, svgR);
      });
      [0, 0.4, 0.8, 1.2].forEach(v => txt(svgR, hx(v), H - m.b + 14, v.toFixed(1), { "text-anchor": "middle", "font-size": 10 }));
      txt(svgR, (m.l + W - m.r) / 2, H - 4, "bootstrap slope", { "text-anchor": "middle", fill: COL.txt });
      el("line", { x1: hx(orig.b1), x2: hx(orig.b1), y1: m.t, y2: H - m.b, stroke: COL.txt, "stroke-dasharray": "5 4", "stroke-width": 1.5 }, svgR);
      if (last) el("line", { x1: hx(last.f.b1), x2: hx(last.f.b1), y1: m.t + 10, y2: H - m.b, stroke: COL.b, "stroke-width": 2 }, svgR);
      if (slopes.length >= 100) {
        const s = slopes.slice().sort((a, b) => a - b);
        [quant(s, 0.025), quant(s, 0.975)].forEach(v => {
          el("line", { x1: hx(v), x2: hx(v), y1: m.t, y2: H - m.b, stroke: COL.a, "stroke-width": 2 }, svgR);
        });
        txt(svgR, hx(quant(s, 0.975)) - 4, m.t + 10, "97.5th", { "font-size": 10, fill: COL.a, "text-anchor": "end" });
        txt(svgR, hx(quant(s, 0.025)) + 4, m.t + 10, "2.5th", { "font-size": 10, fill: COL.a });
      }
    }

    function report() {
      const B = slopes.length;
      let s = `Original sample: slope ${fmt(orig.b1, 3)}, model-based SE ${orig.se.toFixed(3)}, ` +
        `95% CI ${fmt(orig.b1 - 2.024 * orig.se, 3)} to ${fmt(orig.b1 + 2.024 * orig.se, 3)}.`;
      if (B) {
        const mean = slopes.reduce((a, b) => a + b, 0) / B;
        const sd = Math.sqrt(slopes.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, B - 1));
        s += `<br><strong>${B}</strong> bootstrap resample${B > 1 ? "s" : ""}. Latest slope ${fmt(last.f.b1, 3)}.`;
        if (B >= 2) s += ` Bootstrap SE (SD of the slopes) ${sd.toFixed(3)}.`;
        if (B >= 100) {
          const so = slopes.slice().sort((a, b) => a - b);
          s += ` Percentile 95% CI <strong>${fmt(quant(so, 0.025), 3)} to ${fmt(quant(so, 0.975), 3)}</strong>.`;
        } else s += " The percentile interval appears after 100 resamples.";
      }
      out.innerHTML = s;
    }

    function resample(k) {
      for (let j = 0; j < k; j++) {
        const idx = Array.from({ length: N }, () => Math.floor(draw() * N));
        last = { idx, f: fit(x, y, idx) };
        slopes.push(last.f.b1);
      }
      drawData(); drawHist(); report();
    }
    root.querySelectorAll("button[data-k]").forEach(b => b.addEventListener("click", () => resample(+b.dataset.k)));
    root.querySelector("button[data-b=reset]").addEventListener("click", () => {
      slopes = []; last = null; draw = rng(2024 + Math.floor(Math.random() * 1e6));
      drawData(); drawHist(); report();
    });
    drawData(); drawHist(); report();
  }
  document.querySelectorAll(".bw").forEach(widget);
})();
