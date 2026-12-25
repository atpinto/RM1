/* RM1 Modules 4 and 6 interactive widgets (no dependencies).
   - Confounding explorer (.cw, Module 4): a confounder Z affects both who is
     exposed (X) and the outcome Y. Sliders set the two arrows and the true
     effect of X; the crude difference in means and the estimate adjusted for
     Z (least squares on X and Z) update live.
   - Interaction explorer (.ix, Module 6): E(Y) = b0 + b1 x + b2 g + b3 x g.
     Sliders set b2 and b3; the two lines and the group difference at a
     chosen x update live. Defaults are the HERS LDL ~ statins * BMI model. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const COL = { a: "#0072B2", b: "#D55E00", mut: "#6c757d", grid: "#eef0f2", txt: "#343a40" };
  const CW = { crude: "#b02a37", adj: "#2b7a3d" };       // confounding explorer: crude (red), adjusted (green)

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
      const u = Math.max(r(), 1e-12), v = r(), m = Math.sqrt(-2 * Math.log(u));
      z.push(m * Math.cos(2 * Math.PI * v), m * Math.sin(2 * Math.PI * v));
    }
    return z.slice(0, n);
  }
  function solve3(A, b) {                   // Gaussian elimination, 3 x 3
    const M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < 3; c++) {
      let p = c;
      for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < 3; r++) if (r !== c) {
        const f = M[r][c] / M[c][c];
        for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k];
      }
    }
    return M.map((r, i) => r[3] / r[i]);
  }
  function fmt(v, d) { return (v < 0 ? "−" : "") + Math.abs(v).toFixed(d); }
  function axes(svg, W, H, m, xr, yr, xlab, ylab, xt, yt) {
    const sx = v => m.l + (v - xr[0]) / (xr[1] - xr[0]) * (W - m.l - m.r);
    const sy = v => H - m.b - (v - yr[0]) / (yr[1] - yr[0]) * (H - m.t - m.b);
    yt.forEach(v => {
      el("line", { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), stroke: COL.grid }, svg);
      txt(svg, m.l - 6, sy(v) + 4, v, { "text-anchor": "end", "font-size": 11 });
    });
    xt.forEach(v => txt(svg, sx(v), H - m.b + 15, v, { "text-anchor": "middle", "font-size": 11 }));
    txt(svg, (m.l + W - m.r) / 2, H - 4, xlab, { "text-anchor": "middle", fill: COL.txt });
    txt(svg, 12, (m.t + H - m.b) / 2, ylab, { "text-anchor": "middle", fill: COL.txt, transform: `rotate(-90 12 ${(m.t + H - m.b) / 2})` });
    return { sx, sy };
  }

  /* ---------- Confounding explorer ---------- */
  function confounding(root) {
    const svg = root.querySelector("svg");
    const out = root.querySelector("[data-c=out]");
    const ctl = {};
    root.querySelectorAll("input[type=range]").forEach(i => { ctl[i.dataset.c] = i; });
    const N = 160, r = rng(20241), z = normals(r, N), e = normals(r, N), u = Array.from({ length: N }, r);
    // plot of Y against Z on top (height H), estimate strip below it
    const W = 640, H = 330, m = { l: 48, r: 96, t: 14, b: 40 };
    const YR = [-5, 25], ER = [-8, 10];               // y-axis and estimate-strip ranges

    function draw() {
      const a = +ctl.zx.value, gz = +ctl.zy.value, bx = +ctl.bx.value;
      // who is exposed depends on Z through a logistic model; Y depends on X and Z
      const x = z.map((zi, i) => (u[i] < 1 / (1 + Math.exp(-a * zi)) ? 1 : 0));
      const y = z.map((zi, i) => 10 + bx * x[i] + gz * zi + e[i]);
      let n1 = 0, s1 = 0, s0 = 0;
      x.forEach((xi, i) => { if (xi) { n1++; s1 += y[i]; } else s0 += y[i]; });
      const m1 = s1 / Math.max(n1, 1), m0 = s0 / Math.max(N - n1, 1);
      const crude = m1 - m0;
      // least squares on (1, X, Z): solve the normal equations X'X b = X'Y
      const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], v = [0, 0, 0];
      for (let i = 0; i < N; i++) {
        const row = [1, x[i], z[i]];
        for (let j = 0; j < 3; j++) { v[j] += row[j] * y[i]; for (let k = 0; k < 3; k++) A[j][k] += row[j] * row[k]; }
      }
      const b = solve3(A, v);

      svg.innerHTML = "";
      const { sx, sy } = axes(svg, W, H, m, [-3, 3], YR, "Confounder Z (for example, BMI, standardised)", "Outcome Y",
                              [-3, -2, -1, 0, 1, 2, 3], [-5, 0, 5, 10, 15, 20, 25]);
      const clip = v => Math.max(YR[0], Math.min(YR[1], v));
      // crude group means as faint dashed lines across the plot
      [[m0, COL.a], [m1, COL.b]].forEach(([mm, c]) => el("line", { x1: sx(-3), x2: sx(3), y1: sy(clip(mm)), y2: sy(clip(mm)), stroke: c, "stroke-width": 1.2, "stroke-dasharray": "5 4", "stroke-opacity": 0.8 }, svg));
      for (let i = 0; i < N; i++) el("circle", { cx: sx(z[i]), cy: sy(clip(y[i])), r: 3.6, fill: x[i] ? COL.b : COL.a, "fill-opacity": 0.5 }, svg);
      [0, 1].forEach(g => {
        const y0 = b[0] + b[1] * g + b[2] * -3, y1 = b[0] + b[1] * g + b[2] * 3;
        el("line", { x1: sx(-3), y1: sy(clip(y0)), x2: sx(3), y2: sy(clip(y1)), stroke: g ? COL.b : COL.a, "stroke-width": 2.5 }, svg);
      });
      // brackets: adjusted gap between the two lines at Z = 0, crude gap between the means at the right
      function bracket(xp, ya, yb, col, label, value, anchor) {
        const p0 = sy(clip(ya)), p1 = sy(clip(yb)), d = anchor === "start" ? 1 : -1;
        el("path", { d: `M${xp + 6 * d},${p0} H${xp} V${p1} H${xp + 6 * d}`, fill: "none", stroke: col, "stroke-width": 2 }, svg);
        const ym = (p0 + p1) / 2;
        txt(svg, xp + 10 * d, ym - 2, label, { "text-anchor": anchor, "font-size": 11, fill: col, "font-weight": 600, stroke: "#fff", "stroke-width": 3, "paint-order": "stroke" });
        txt(svg, xp + 10 * d, ym + 12, fmt(value, 1), { "text-anchor": anchor, "font-size": 12, fill: col, "font-weight": 700, stroke: "#fff", "stroke-width": 3, "paint-order": "stroke" });
      }
      const xr = W - m.r;
      [[m0, COL.a], [m1, COL.b]].forEach(([mm, c]) => el("line", { x1: xr + 4, x2: xr + 26, y1: sy(clip(mm)), y2: sy(clip(mm)), stroke: c, "stroke-width": 5 }, svg));
      txt(svg, xr + 15, m.t + 10, "means", { "text-anchor": "middle", "font-size": 10 });
      bracket(xr + 32, m0, m1, CW.crude, "crude", crude, "start");
      bracket(sx(0) - 6, b[0], b[0] + b[1], CW.adj, "adjusted", b[1], "end");

      // estimate strip: where the true effect, the crude and the adjusted estimates fall
      const top = H + 14, ex = vv => m.l + (Math.max(ER[0], Math.min(ER[1], vv)) - ER[0]) / (ER[1] - ER[0]) * (W - m.l - m.r);
      txt(svg, m.l, top + 2, "Estimated effect of X on Y", { "font-size": 12, fill: COL.txt, "font-weight": 600 });
      const ly = top + 34;
      el("line", { x1: m.l, x2: W - m.r, y1: ly, y2: ly, stroke: "#ced4da", "stroke-width": 1.5 }, svg);
      for (let t = ER[0]; t <= ER[1]; t += 2) {
        el("line", { x1: ex(t), x2: ex(t), y1: ly - 4, y2: ly + 4, stroke: "#ced4da" }, svg);
        txt(svg, ex(t), ly + 17, t, { "text-anchor": "middle", "font-size": 10 });
      }
      // bias arrow from the true effect to the crude estimate
      if (Math.abs(ex(crude) - ex(bx)) > 12) {
        const dir = crude > bx ? 1 : -1;
        el("line", { x1: ex(bx), x2: ex(crude) - 7 * dir, y1: ly - 14, y2: ly - 14, stroke: CW.crude, "stroke-width": 2 }, svg);
        el("path", { d: `M${ex(crude)},${ly - 14} l${-8 * dir},-4 v8 z`, fill: CW.crude }, svg);
        txt(svg, (ex(bx) + ex(crude)) / 2, ly - 19, "bias from confounding", { "text-anchor": "middle", "font-size": 10, fill: CW.crude });
      }
      [[bx, COL.txt, "true"], [b[1], CW.adj, "adjusted"], [crude, CW.crude, "crude"]].forEach(([vv, c, lab], k) => {
        if (k === 0) el("circle", { cx: ex(vv), cy: ly, r: 9, fill: "none", stroke: c, "stroke-width": 2 }, svg);   // true effect: ring
        else el("circle", { cx: ex(vv), cy: ly, r: 6, fill: c, stroke: "#fff", "stroke-width": 1.5 }, svg);
        txt(svg, ex(vv), ly + 30 + 11 * (k === 1 ? 1 : 0), lab, { "text-anchor": "middle", "font-size": 10, fill: c, "font-weight": 600 });
      });

      out.innerHTML =
        `<div><small>True effect of X</small><b>${fmt(bx, 2)}</b></div>` +
        `<div class="${Math.abs(crude - bx) > 0.5 ? "bad" : ""}"><small>Crude difference in means</small><b>${fmt(crude, 2)}</b></div>` +
        `<div><small>Adjusted for Z (regression)</small><b>${fmt(b[1], 2)}</b></div>` +
        `<div><small>Exposed (orange)</small><b>${n1} of ${N}</b></div>`;
      root.querySelectorAll("[data-show]").forEach(s => { s.textContent = fmt(+ctl[s.dataset.show].value, 1); });
    }
    Object.values(ctl).forEach(i => i.addEventListener("input", draw));
    root.querySelectorAll("button[data-preset]").forEach(btn => btn.addEventListener("click", () => {
      const p = JSON.parse(btn.dataset.preset);
      for (const k in p) ctl[k].value = p[k];
      draw();
    }));
    draw();
  }

  /* ---------- Interaction explorer ---------- */
  function interaction(root) {
    const svg = root.querySelector("svg");
    const out = root.querySelector("[data-i=out]");
    const eq = root.querySelector("[data-i=eq]");
    const ctl = {};
    root.querySelectorAll("input[type=range]").forEach(i => { ctl[i.dataset.i] = i; });
    const d = root.dataset;
    const b0 = +d.b0, b1 = +d.b1, xc = +d.xc;                 // xc: centring value
    const xr = [+d.xmin, +d.xmax], yr = [+d.ymin, +d.ymax];
    const W = 640, H = 330, m = { l: 52, r: 120, t: 14, b: 40 };
    const ticks = (lo, hi, s) => { const t = []; for (let v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) t.push(+v.toFixed(6)); return t; };

    function draw() {
      const b2 = +ctl.b2.value, b3 = +ctl.b3.value, xs = +ctl.xs.value;
      svg.innerHTML = "";
      const { sx, sy } = axes(svg, W, H, m, xr, yr, d.xlab, d.ylab, ticks(xr[0], xr[1], 5), ticks(yr[0], yr[1], 10));
      const f = (x, g) => b0 + b1 * (x - xc) + b2 * g + b3 * (x - xc) * g;
      [[0, COL.a, d.g0], [1, COL.b, d.g1]].forEach(([g, c, lab]) => {
        el("line", { x1: sx(xr[0]), y1: sy(f(xr[0], g)), x2: sx(xr[1]), y2: sy(f(xr[1], g)), stroke: c, "stroke-width": 3 }, svg);
        txt(svg, W - m.r + 6, sy(f(xr[1], g)) + 4, lab, { fill: c, "font-weight": 700 });
      });
      // the group difference at the chosen x
      const y0 = f(xs, 0), y1 = f(xs, 1);
      el("line", { x1: sx(xs), x2: sx(xs), y1: sy(yr[0]), y2: sy(yr[1]), stroke: "#adb5bd", "stroke-dasharray": "4 4" }, svg);
      el("line", { x1: sx(xs), x2: sx(xs), y1: sy(y0), y2: sy(y1), stroke: COL.txt, "stroke-width": 2.5 }, svg);
      el("circle", { cx: sx(xs), cy: sy(y0), r: 5, fill: COL.a }, svg);
      el("circle", { cx: sx(xs), cy: sy(y1), r: 5, fill: COL.b }, svg);
      txt(svg, sx(xs) + 8, sy((y0 + y1) / 2) + 4, fmt(y1 - y0, 1), { fill: COL.txt, "font-weight": 700 });

      eq.innerHTML = `E(Y) = ${b0.toFixed(1)} + ${b1.toFixed(2)}·x<sub>c</sub> ${b2 < 0 ? "−" : "+"} ${Math.abs(b2).toFixed(2)}·g ${b3 < 0 ? "−" : "+"} ${Math.abs(b3).toFixed(2)}·x<sub>c</sub>·g`;
      out.innerHTML =
        `<div><small>Slope in ${d.g0}: β₁</small><b>${fmt(b1, 2)}</b></div>` +
        `<div><small>Slope in ${d.g1}: β₁ + β₃</small><b>${fmt(b1 + b3, 2)}</b></div>` +
        `<div><small>Difference at ${d.xname} = ${xs}: β₂ + β₃(${xs} − ${xc})</small><b>${fmt(y1 - y0, 2)}</b></div>` +
        `<div><small>Difference at ${d.xname} = ${xc} (centre): β₂</small><b>${fmt(b2, 2)}</b></div>`;
      root.querySelectorAll("[data-show]").forEach(s => { s.textContent = (s.dataset.show === "xs" ? (+ctl.xs.value).toString() : fmt(+ctl[s.dataset.show].value, 2)); });
    }
    Object.values(ctl).forEach(i => i.addEventListener("input", draw));
    root.querySelectorAll("button[data-preset]").forEach(btn => btn.addEventListener("click", () => {
      const p = JSON.parse(btn.dataset.preset);
      for (const k in p) ctl[k].value = p[k];
      draw();
    }));
    draw();
  }

  function init() {
    document.querySelectorAll(".cw").forEach(confounding);
    document.querySelectorAll(".ix").forEach(interaction);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
