/* RM1 Extra module (matrix algebra): Var(AY) explorer (.covw), no dependencies.
   Y is a bivariate random vector with mean 0 and covariance matrix
   Sigma = [s1^2, r s1 s2; r s1 s2, s2^2]. The reader sets s1, s2, r and the
   entries of a 2x2 matrix A. The left panel shows 400 draws of Y with the
   ellipse that holds 95% of a normal distribution with covariance Sigma; the
   right panel shows the same draws after the transformation AY, with the
   ellipse for A Sigma A'. The output compares A Sigma A' (the rule) with the
   sample covariance matrix of the transformed draws. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const COL = { y: "#0072B2", ay: "#D55E00", mut: "#6c757d", grid: "#eef0f2", axis: "#adb5bd", txt: "#343a40" };
  const C95 = Math.sqrt(5.991);   // sqrt of the 95% point of chi-squared(2)

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  // small seeded generator so the cloud doesn't jump when a slider moves
  function rng(seed) {
    let s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
  }
  function normals(n, seed) {
    const u = rng(seed), z = [];
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt(-2 * Math.log(u())), t = 2 * Math.PI * u();
      z.push([r * Math.cos(t), r * Math.sin(t)]);
    }
    return z;
  }
  const mul = (A, B) => [[A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
                         [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]];
  const tr = A => [[A[0][0], A[1][0]], [A[0][1], A[1][1]]];
  const app = (A, v) => [A[0][0] * v[0] + A[0][1] * v[1], A[1][0] * v[0] + A[1][1] * v[1]];

  // eigen-decomposition of a symmetric 2x2 matrix: returns M with M M' = S
  function sqrtSym(S) {
    const a = S[0][0], b = S[0][1], d = S[1][1];
    const m = (a + d) / 2, q = Math.sqrt(((a - d) / 2) ** 2 + b * b);
    const l1 = Math.max(m + q, 0), l2 = Math.max(m - q, 0);
    let v1;
    if (Math.abs(b) > 1e-12) v1 = [l1 - d, b]; else v1 = a >= d ? [1, 0] : [0, 1];
    const n1 = Math.hypot(v1[0], v1[1]); v1 = [v1[0] / n1, v1[1] / n1];
    const v2 = [-v1[1], v1[0]];
    return [[v1[0] * Math.sqrt(l1), v2[0] * Math.sqrt(l2)], [v1[1] * Math.sqrt(l1), v2[1] * Math.sqrt(l2)]];
  }
  function sampleCov(P) {
    const n = P.length; let mx = 0, my = 0;
    P.forEach(p => { mx += p[0]; my += p[1]; }); mx /= n; my /= n;
    let sxx = 0, sxy = 0, syy = 0;
    P.forEach(p => { const dx = p[0] - mx, dy = p[1] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; });
    return [[sxx / (n - 1), sxy / (n - 1)], [sxy / (n - 1), syy / (n - 1)]];
  }
  const f = v => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
  function matHTML(M) {
    return '<span class="covw-mat"><span>' + f(M[0][0]) + '</span><span>' + f(M[0][1]) +
           '</span><span>' + f(M[1][0]) + '</span><span>' + f(M[1][1]) + '</span></span>';
  }

  function panel(svg, x0, w, h, pts, S, col, title) {
    const g = el("g", { transform: "translate(" + x0 + ",0)" }, svg);
    const M = sqrtSym(S);
    const ell = [];
    for (let k = 0; k <= 120; k++) {
      const t = 2 * Math.PI * k / 120;
      ell.push(app(M, [C95 * Math.cos(t), C95 * Math.sin(t)]));
    }
    let lim = 1;
    ell.forEach(p => { lim = Math.max(lim, Math.abs(p[0]), Math.abs(p[1])); });
    lim = Math.ceil(lim * 1.15);
    const top = 26, pad = 30, size = Math.min(w - 2 * pad, h - top - pad);
    const cx = pad + size / 2, cy = top + size / 2, sc = size / (2 * lim);
    const X = v => cx + v * sc, Y = v => cy - v * sc;
    el("rect", { x: pad, y: top, width: size, height: size, fill: "#fff", stroke: COL.grid }, g);
    const step = lim <= 4 ? 1 : lim <= 10 ? 2 : 5;
    for (let v = -Math.floor(lim / step) * step; v <= lim; v += step) {
      el("line", { x1: X(v), x2: X(v), y1: top, y2: top + size, stroke: v === 0 ? COL.axis : COL.grid }, g);
      el("line", { y1: Y(v), y2: Y(v), x1: pad, x2: pad + size, stroke: v === 0 ? COL.axis : COL.grid }, g);
      const t1 = el("text", { x: X(v), y: top + size + 13, "font-size": 10, fill: COL.mut, "text-anchor": "middle" }, g); t1.textContent = v;
      const t2 = el("text", { x: pad - 5, y: Y(v) + 3, "font-size": 10, fill: COL.mut, "text-anchor": "end" }, g); t2.textContent = v;
    }
    const clip = "covw-clip-" + Math.random().toString(36).slice(2);
    const cp = el("clipPath", { id: clip }, g);
    el("rect", { x: pad, y: top, width: size, height: size }, cp);
    const dots = el("g", { "clip-path": "url(#" + clip + ")" }, g);
    pts.forEach(p => el("circle", { cx: X(p[0]), cy: Y(p[1]), r: 1.8, fill: col, "fill-opacity": 0.35 }, dots));
    el("path", { d: "M" + ell.map(p => X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1)).join("L") + "Z",
                 fill: "none", stroke: col, "stroke-width": 2 }, dots);
    const t = el("text", { x: pad, y: 16, "font-size": 13, "font-weight": 600, fill: COL.txt }, g);
    t.textContent = title;
  }

  function init(root) {
    const ctl = {};
    root.querySelectorAll("[data-c]").forEach(i => { ctl[i.dataset.c] = i; });
    const svg = root.querySelector("svg"), out = root.querySelector("[data-r=out]");
    let seed = 20261210, Z = normals(400, seed);
    function read() {
      const v = {};
      for (const k in ctl) v[k] = parseFloat(ctl[k].value);
      root.querySelectorAll("[data-v]").forEach(s => {
        const k = s.dataset.v; if (ctl[k]) s.textContent = (+ctl[k].value).toFixed(k === "r" ? 2 : 1);
      });
      return v;
    }
    function draw() {
      const v = read();
      const S = [[v.s1 * v.s1, v.r * v.s1 * v.s2], [v.r * v.s1 * v.s2, v.s2 * v.s2]];
      const A = [[v.a11, v.a12], [v.a21, v.a22]];
      const L = [[v.s1, 0], [v.r * v.s2, v.s2 * Math.sqrt(1 - v.r * v.r)]];   // Cholesky factor of S
      const Yp = Z.map(z => app(L, z)), AYp = Yp.map(y => app(A, y));
      const AS = mul(mul(A, S), tr(A));
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const W = 760, H = 380;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      panel(svg, 0, W / 2, H, Yp, S, COL.y, "Y: covariance matrix Σ");
      panel(svg, W / 2, W / 2, H, AYp, AS, COL.ay, "AY: covariance matrix AΣA′");
      const det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
      out.innerHTML =
        '<div class="covw-row"><span class="covw-lab">Σ</span>' + matHTML(S) +
        '<span class="covw-lab">A</span>' + matHTML(A) +
        '<span class="covw-lab">AΣA′ (rule)</span>' + matHTML(AS) +
        '<span class="covw-lab">sample covariance of the 400 AY</span>' + matHTML(sampleCov(AYp)) + '</div>' +
        '<p>var of the first element of AY = a₁′Σa₁ = ' + f(AS[0][0]) + ', where a₁′ = (' + f(A[0][0]) + ', ' + f(A[0][1]) + ') is the first row of A. ' +
        'corr = ' + (AS[0][0] > 1e-9 && AS[1][1] > 1e-9 ? f(AS[0][1] / Math.sqrt(AS[0][0] * AS[1][1])) : "undefined") + '. ' +
        (Math.abs(det) < 1e-9
          ? '<strong>det(A) = 0:</strong> A is singular, so AΣA′ is singular too and every AY falls on a line.'
          : 'det(AΣA′) = det(A)² det(Σ) = ' + f(det * det * (S[0][0] * S[1][1] - S[0][1] * S[0][1])) + '.') + '</p>';
    }
    for (const k in ctl) ctl[k].addEventListener("input", draw);
    root.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => {
      const p = b.dataset.preset.split(",").map(Number);
      ["a11", "a12", "a21", "a22"].forEach((k, i) => { ctl[k].value = p[i]; });
      draw();
    }));
    const rs = root.querySelector("[data-resample]");
    if (rs) rs.addEventListener("click", () => { seed += 7919; Z = normals(400, seed); draw(); });
    draw();
  }
  function boot() { document.querySelectorAll(".covw").forEach(init); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
