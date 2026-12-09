/* RM1 Module 2 interactive widgets (no dependencies).
   - Assumption explorer (#aw): sliders bend, fan and skew simulated data and
     the three diagnostic panels update live.
   - Log transform (#lw): the same points move smoothly from Y to log(Y);
     the fitted line, residual plot and residual histogram follow them.
   Both draw into inline SVG with the helpers below. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const C = { pt: "#0072B2", line: "#c0392b", smooth: "#D55E00", ref: "#637238", grid: "#eef0f2", mut: "#6c757d" };

  /* ---------- maths helpers ---------- */
  function rng(seed) {                      // mulberry32
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function normals(r, n) {                  // Box-Muller
    const z = [];
    while (z.length < n) {
      const u = Math.max(r(), 1e-12), v = r();
      const m = Math.sqrt(-2 * Math.log(u));
      z.push(m * Math.cos(2 * Math.PI * v), m * Math.sin(2 * Math.PI * v));
    }
    return z.slice(0, n);
  }
  function ols(x, y) {
    const n = x.length;
    let mx = 0, my = 0;
    for (let i = 0; i < n; i++) { mx += x[i]; my += y[i]; }
    mx /= n; my /= n;
    let sxy = 0, sxx = 0;
    for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; }
    const b1 = sxy / sxx, b0 = my - b1 * mx;
    const fit = x.map(v => b0 + b1 * v), res = y.map((v, i) => v - fit[i]);
    return { b0, b1, fit, res };
  }
  function qnorm(p) {                       // Acklam's approximation
    const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924],
          b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857],
          c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878],
          d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
    const pl = 0.02425;
    let q, r;
    if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    if (p > 1 - pl) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    q = p - 0.5; r = q * q;
    return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
  }
  function sd(v) { const m = v.reduce((s, a) => s + a, 0) / v.length; return Math.sqrt(v.reduce((s, a) => s + (a - m) ** 2, 0) / (v.length - 1)); }
  function smooth(fx, res) {                // running mean of residuals over fitted values
    const idx = fx.map((v, i) => i).sort((a, b) => fx[a] - fx[b]);
    const n = idx.length, w = Math.max(5, Math.round(n * 0.2)), out = [];
    const step = Math.max(1, Math.floor(n / 40));
    for (let k = 0; k < n; k += step) {
      const lo = Math.max(0, k - (w >> 1)), hi = Math.min(n, lo + w);
      let s = 0; for (let j = lo; j < hi; j++) s += res[idx[j]];
      out.push([fx[idx[k]], s / (hi - lo)]);
    }
    return out;
  }
  function nice(lo, hi, n) {                // tick positions
    const span = hi - lo || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
    const t = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) t.push(+v.toFixed(10));
    return t;
  }
  function pad(lo, hi, f) { const p = (hi - lo || 1) * f; return [lo - p, hi + p]; }

  /* ---------- SVG panel ---------- */
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function Panel(svg, title, xlab, ylab) {
    const W = 330, H = 300, m = { l: 52, r: 10, t: 28, b: 44 };
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const p = { svg, W, H, m, xlab, ylab, title };
    p.draw = function (xr, yr, fn) {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const sx = v => m.l + (v - xr[0]) / (xr[1] - xr[0]) * (W - m.l - m.r);
      const sy = v => H - m.b - (v - yr[0]) / (yr[1] - yr[0]) * (H - m.t - m.b);
      const g = el("g", {}, svg);
      for (const t of nice(xr[0], xr[1], 5)) {
        el("line", { x1: sx(t), x2: sx(t), y1: m.t, y2: H - m.b, stroke: C.grid }, g);
        el("text", { x: sx(t), y: H - m.b + 16, "text-anchor": "middle", "font-size": 12, fill: C.mut }, g).textContent = +t.toPrecision(4);
      }
      for (const t of nice(yr[0], yr[1], 5)) {
        el("line", { x1: m.l, x2: W - m.r, y1: sy(t), y2: sy(t), stroke: C.grid }, g);
        el("text", { x: m.l - 5, y: sy(t) + 4, "text-anchor": "end", "font-size": 12, fill: C.mut }, g).textContent = +t.toPrecision(4);
      }
      el("text", { x: (m.l + W - m.r) / 2, y: H - 6, "text-anchor": "middle", "font-size": 13, fill: "#495057" }, g).textContent = xlab;
      el("text", { x: 13, y: (m.t + H - m.b) / 2, "text-anchor": "middle", "font-size": 13, fill: "#495057",
                   transform: `rotate(-90 13 ${(m.t + H - m.b) / 2})` }, g).textContent = p.ylab;
      el("text", { x: m.l, y: 16, "font-size": 14, "font-weight": 700, fill: "#333" }, g).textContent = title;
      const clip = "c" + Math.random().toString(36).slice(2);
      const cp = el("clipPath", { id: clip }, svg);
      el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b }, cp);
      const body = el("g", { "clip-path": `url(#${clip})` }, svg);
      fn({ sx, sy, body, line: (x1, y1, x2, y2, a) => el("line", Object.assign({ x1: sx(x1), y1: sy(y1), x2: sx(x2), y2: sy(y2) }, a), body) });
    };
    return p;
  }
  function dots(c, xs, ys, r) {
    for (let i = 0; i < xs.length; i++)
      el("circle", { cx: c.sx(xs[i]), cy: c.sy(ys[i]), r: r, fill: C.pt, "fill-opacity": 0.55 }, c.body);
  }
  function path(c, pts, a) {
    if (pts.length < 2) return;
    el("path", Object.assign({ d: "M" + pts.map(p => c.sx(p[0]).toFixed(1) + "," + c.sy(p[1]).toFixed(1)).join("L"), fill: "none" }, a), c.body);
  }
  function rvf(panel, fit, res) {
    const xr = pad(Math.min(...fit), Math.max(...fit), 0.05);
    const m = Math.max(...res.map(Math.abs)) * 1.1;
    panel.draw(xr, [-m, m], c => {
      c.line(xr[0], 0, xr[1], 0, { stroke: "#999", "stroke-dasharray": "4 4" });
      dots(c, fit, res, 3);
      path(c, smooth(fit, res), { stroke: C.smooth, "stroke-width": 2.5 });
    });
  }
  function qq(panel, res) {
    const n = res.length, s = sd(res);
    const z = res.map(v => v / s).sort((a, b) => a - b);
    const th = z.map((_, i) => qnorm((i + 0.5) / n));
    const lim = Math.max(3, Math.abs(z[0]), Math.abs(z[n - 1])) * 1.05;
    panel.draw([-3.2, 3.2], [-lim, lim], c => {
      c.line(-lim, -lim, lim, lim, { stroke: C.ref, "stroke-width": 2 });
      dots(c, th, z, 3);
    });
  }
  function hist(panel, res) {
    const s = sd(res), z = res.map(v => v / s);
    const lo = -4, hi = 4, k = 16, w = (hi - lo) / k, counts = new Array(k).fill(0);
    z.forEach(v => { const b = Math.min(k - 1, Math.max(0, Math.floor((v - lo) / w))); counts[b]++; });
    const dens = counts.map(c => c / (z.length * w));
    const top = Math.max(0.5, ...dens) * 1.1;
    panel.draw([lo, hi], [0, top], c => {
      dens.forEach((d, i) => el("rect", { x: c.sx(lo + i * w) + 0.5, y: c.sy(d), width: c.sx(lo + w) - c.sx(lo) - 1,
                                         height: c.sy(0) - c.sy(d), fill: C.pt, "fill-opacity": 0.45 }, c.body));
      const curve = []; for (let v = lo; v <= hi; v += 0.1) curve.push([v, Math.exp(-v * v / 2) / Math.sqrt(2 * Math.PI)]);
      path(c, curve, { stroke: C.ref, "stroke-width": 2 });
    });
  }

  /* ---------- widget 1: assumption explorer ---------- */
  function explorer(root) {
    if (root.dataset.ready) return; root.dataset.ready = "1";
    const N = 400;
    const svgs = root.querySelectorAll("svg");
    const pA = Panel(svgs[0], "Data and fitted line", "x", "y");
    const pB = Panel(svgs[1], "Residuals vs fitted", "Fitted value", "Residual");
    const pC = Panel(svgs[2], "Normal quantile plot", "Theoretical quantile", "Standardised residual");
    const ctl = k => root.querySelector(`[data-a="${k}"]`);
    let seed = 2026, base;
    function newBase() {
      const r = rng(seed);
      base = { u: Array.from({ length: N }, () => r()), z: normals(r, N) };
    }
    function update() {
      const curv = +ctl("curv").value / 100, fan = +ctl("fan").value / 100, skew = +ctl("skew").value / 100,
            n = +ctl("n").value;
      root.querySelector('[data-v="n"]').textContent = n;
      const x = [], y = [];
      // standardised log-normal (sigma 0.9) for skewed errors
      const lnM = Math.exp(0.405), lnS = Math.sqrt((Math.exp(0.81) - 1) * Math.exp(0.81));
      for (let i = 0; i < n; i++) {
        const xi = base.u[i] * 10, z = base.z[i];
        const e0 = (1 - skew) * z + skew * (Math.exp(0.9 * z) - lnM) / lnS;
        const e = e0 / Math.sqrt((1 - skew) ** 2 + skew ** 2) * 2 * (1 + fan * 3.5 * xi / 10);
        x.push(xi);
        y.push(20 + 1.5 * xi + curv * 0.9 * (xi - 5) ** 2 + e);
      }
      const f = ols(x, y);
      const xr = [0, 10], yr = pad(Math.min(...y), Math.max(...y), 0.06);
      pA.draw(xr, yr, c => { dots(c, x, y, 3); c.line(0, f.b0, 10, f.b0 + 10 * f.b1, { stroke: C.line, "stroke-width": 2.5 }); });
      rvf(pB, f.fit, f.res);
      qq(pC, f.res);
    }
    ["curv", "fan", "skew", "n"].forEach(k => ctl(k).addEventListener("input", update));
    ctl("new").addEventListener("click", () => { seed++; newBase(); update(); });
    ctl("reset").addEventListener("click", () => {
      ctl("curv").value = 0; ctl("fan").value = 0; ctl("skew").value = 0; ctl("n").value = 100;
      seed = 2026; newBase(); update();
    });
    newBase(); update();
  }

  /* ---------- widget 2: log transform ---------- */
  function logw(root) {
    if (root.dataset.ready) return; root.dataset.ready = "1";
    const D = window.LOG_DATA; if (!D) return;
    const x = D.map(d => d[0]), y = D.map(d => d[1]), ly = y.map(Math.log);
    const svgs = root.querySelectorAll("svg");
    const pA = Panel(svgs[0], "Data and fitted line", "x", "Y");
    const pB = Panel(svgs[1], "Residuals vs fitted", "Fitted value", "Residual");
    const pC = Panel(svgs[2], "Histogram of residuals", "Standardised residual", "Density");
    const btn = root.querySelector("[data-l=toggle]"), eq = root.querySelector("[data-l=eq]");
    let t = 0, target = 0, anim = null;
    const ease = s => s < 0.5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2;
    function draw() {
      const e = ease(t);
      const yy = y.map((v, i) => (1 - e) * v + e * ly[i]);
      const f = ols(x, yy);
      const yr0 = pad(0, Math.max(...y), 0.04), yr1 = pad(Math.min(...ly), Math.max(...ly), 0.06);
      const yr = [(1 - e) * yr0[0] + e * yr1[0], (1 - e) * yr0[1] + e * yr1[1]];
      pA.ylab = e < 0.5 ? "Y" : "log(Y)";
      pA.draw(pad(0, 1, 0.03), yr, c => { dots(c, x, yy, 3); c.line(-0.1, f.b0 - 0.1 * f.b1, 1.1, f.b0 + 1.1 * f.b1, { stroke: C.line, "stroke-width": 2.5 }); });
      rvf(pB, f.fit, f.res);
      hist(pC, f.res);
      eq.innerHTML = t === 1 ? `log(Y) = ${f.b0.toFixed(2)} + ${f.b1.toFixed(2)}x &nbsp;→&nbsp; e<sup>b₁</sup> = ${Math.exp(f.b1).toFixed(2)}`
                     : t === 0 ? `Y = ${f.b0.toFixed(1)} + ${f.b1.toFixed(1)}x` : "transforming ...";
    }
    function go(to) {
      target = to; cancelAnimationFrame(anim);
      const start = performance.now(), from = t, dur = 1400;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      function frame(now) {
        const s = reduce ? 1 : Math.min(1, (now - start) / dur);
        t = from + (target - from) * s;
        if (s === 1) t = target;
        draw();
        if (s < 1) anim = requestAnimationFrame(frame);
      }
      anim = requestAnimationFrame(frame);
      btn.textContent = to ? "Back to Y" : "Take the log of Y";
    }
    btn.addEventListener("click", () => go(target ? 0 : 1));
    draw();
  }

  function init() {
    document.querySelectorAll(".aw").forEach(explorer);
    document.querySelectorAll(".lw").forEach(logw);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
