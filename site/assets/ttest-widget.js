/* RM1 Module 2.3: regression on a 0/1 covariate vs the two-sample t-test (.ttw).
   Simulates SBP in two groups (no diabetes = 0, diabetes = 1), then shows
   R-style output from lm(SBP ~ diabetes) next to t.test(var.equal = TRUE),
   with the matching numbers in the same colour. */
(function () {
  "use strict";

  // ---- random numbers ----------------------------------------------------
  function rng(seed) {                       // mulberry32
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function normals(r, n) {                   // Box-Muller
    const z = [];
    while (z.length < n) {
      const u = 1 - r(), v = r();
      const m = Math.sqrt(-2 * Math.log(u));
      z.push(m * Math.cos(2 * Math.PI * v), m * Math.sin(2 * Math.PI * v));
    }
    return z.slice(0, n);
  }

  // ---- t distribution ----------------------------------------------------
  function lgamma(x) {                       // Lanczos
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091,
      -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = x, t = x + 5.5;
    t -= (x + 0.5) * Math.log(t);
    let s = 1.000000000190015;
    for (let j = 0; j < 6; j++) s += c[j] / ++y;
    return -t + Math.log(2.5066282746310005 * s / x);
  }
  function betacf(a, b, x) {
    const FPMIN = 1e-300;
    let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= 300; m++) {
      const m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 3e-16) break;
    }
    return h;
  }
  function ibeta(a, b, x) {                  // regularised incomplete beta
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function p2(t, df) { return ibeta(df / 2, 0.5, df / (df + t * t)); }   // two-sided p
  function qt975(df) {                       // 97.5% quantile by bisection
    let lo = 0, hi = 20;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (p2(mid, df) > 0.05) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // ---- R-style number formatting ------------------------------------------
  function sig(v, d) {                       // like R's format(v, digits = d)
    if (v === 0) return "0";
    const a = Math.abs(v), e = Math.floor(Math.log10(a));
    const dec = Math.max(0, d - 1 - e);
    return v.toFixed(Math.min(dec, 10));
  }
  function pfmt(p) {
    if (p < 2.2e-16) return "< 2.2e-16";
    if (p < 1e-4) {
      const s = p.toExponential(1).replace("e-", "e-");
      return s.replace(/e-(\d)$/, "e-0$1");
    }
    return sig(p, 3);
  }
  function pad(s, n) { s = String(s); return s.length >= n ? s : " ".repeat(n - s.length) + s; }
  function padr(s, n) { s = String(s); return s.length >= n ? s : s + " ".repeat(n - s.length); }
  // A coloured number: text plus the class of its colour
  function c(cls, txt) { return '<span class="ttw-' + cls + '">' + txt + "</span>"; }
  function cp(cls, txt, n) { return " ".repeat(Math.max(0, n - txt.length)) + c(cls, txt); }

  // ---- statistics ----------------------------------------------------------
  function mean(a) { return a.reduce((s, v) => s + v, 0) / a.length; }
  function ss(a, m) { return a.reduce((s, v) => s + (v - m) * (v - m), 0); }

  function analyse(y0, y1) {
    const n0 = y0.length, n1 = y1.length, m0 = mean(y0), m1 = mean(y1);
    const ss0 = ss(y0, m0), ss1 = ss(y1, m1);
    const df = n0 + n1 - 2, s2 = (ss0 + ss1) / df, sigma = Math.sqrt(s2);
    const se0 = Math.sqrt(s2 / n0), se1 = Math.sqrt(s2 * (1 / n0 + 1 / n1));
    const b1 = m1 - m0, t0 = m0 / se0, t1 = b1 / se1, q = qt975(df);
    return { n0, n1, m0, m1, df, sigma, se0, se1, b1, t0, t1,
      p0: p2(t0, df), p1: p2(t1, df), lo: b1 - q * se1, hi: b1 + q * se1
    };
  }

  // ---- output text -----------------------------------------------------------
  function lmText(r) {
    const e0 = sig(r.m0, 5), e1 = sig(r.b1, 4), s0 = sig(r.se0, 4), s1 = sig(r.se1, 4);
    const t0 = sig(r.t0, 3), t1 = sig(r.t1, 3), p0 = pfmt(r.p0), p1 = pfmt(r.p1);
    const w = [12, 9, 11, 8, 10];
    return [
      "> summary(lm(SBP ~ diabetes))",
      "Coefficients:",
      padr("", w[0]) + pad("Estimate", w[1]) + pad("Std. Error", w[2]) + pad("t value", w[3]) + pad("Pr(>|t|)", w[4]),
      padr("(Intercept)", w[0]) + cp("m0", e0, w[1]) + pad(s0, w[2]) + pad(t0, w[3]) + pad(p0, w[4]),
      padr("diabetesyes", w[0]) + cp("d", e1, w[1]) + cp("se", s1, w[2]) + cp("t", t1, w[3]) + cp("p", p1, w[4]),
      "",
      "Residual standard error: " + sig(r.sigma, 4) + " on " + c("df", String(r.df)) + " degrees of freedom",
      "",
      "> confint(lm.dm)[\"diabetesyes\", ]",
      "   2.5 %   97.5 % ",
      cp("ci", sig(r.lo, 4), 8) + " " + cp("ci", sig(r.hi, 4), 8)
    ].join("\n");
  }
  function ttText(r) {
    const d = r.m0 - r.m1, q = r.lo, h = r.hi;
    return [
      "> t.test(SBP ~ diabetes, var.equal = TRUE)",
      "",
      "        Two Sample t-test",
      "",
      "t = " + c("t", sig(-r.t1, 3)) + ", df = " + c("df", String(r.df)) + ", p-value = " + c("p", pfmt(r.p1)),
      "95 percent confidence interval:",
      " " + c("ci", sig(-h, 4)) + "  " + c("ci", sig(-q, 4)),
      "sample estimates:",
      "mean in group no mean in group yes ",
      cp("m0", sig(r.m0, 5), 16) + " " + pad(sig(r.m1, 5), 17),
      "",
      "# not printed by t.test(): difference (no - yes) = " + c("d", sig(d, 4)) + ", SE = " + c("se", sig(r.se1, 4))
    ].join("\n");
  }
  // ---- strip plot ------------------------------------------------------------
  const NS = "http://www.w3.org/2000/svg";
  function el(tag, at, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in at) e.setAttribute(k, at[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function plot(svg, y0, y1, r, jit) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const W = 300, H = 260, L = 44, R = 12, T = 12, B = 34;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    const all = y0.concat(y1);
    const lo = Math.min(80, Math.floor(Math.min.apply(null, all) / 20) * 20);
    const hi = Math.max(200, Math.ceil(Math.max.apply(null, all) / 20) * 20);
    const X = g => L + (g === 0 ? 0.27 : 0.73) * (W - L - R);
    const Y = v => T + (hi - Math.max(lo, Math.min(hi, v))) / (hi - lo) * (H - T - B);
    for (let v = lo; v <= hi; v += 20) {
      el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: "#eef0f2" }, svg);
      el("text", { x: L - 6, y: Y(v) + 4, "text-anchor": "end", "font-size": 11, fill: "#6c757d" }, svg).textContent = v;
    }
    const lab = el("text", { x: 12, y: (T + H - B) / 2, "font-size": 11, fill: "#495057", "text-anchor": "middle",
      transform: "rotate(-90 12 " + (T + H - B) / 2 + ")" }, svg);
    lab.textContent = "SBP (mmHg)";
    [["no diabetes (0)", 0], ["diabetes (1)", 1]].forEach(([s, g]) => {
      el("text", { x: X(g), y: H - 12, "text-anchor": "middle", "font-size": 11, fill: "#495057" }, svg).textContent = s;
    });
    [[y0, 0, "#0072B2"], [y1, 1, "#D55E00"]].forEach(([ys, g, col]) => {
      ys.forEach((v, i) => el("circle", { cx: X(g) + jit[g][i], cy: Y(v), r: 2.6, fill: col, "fill-opacity": 0.45 }, svg));
    });
    // regression line through the two group means
    el("line", { x1: X(0), y1: Y(r.m0), x2: X(1), y2: Y(r.m1), stroke: "#c0392b", "stroke-width": 2.2 }, svg);
    [[0, r.m0], [1, r.m1]].forEach(([g, m]) => {
      el("line", { x1: X(g) - 30, x2: X(g) + 30, y1: Y(m), y2: Y(m), stroke: "#212529", "stroke-width": 2.5 }, svg);
    });
  }

  // ---- widget ----------------------------------------------------------------
  function init(root) {
    const q = s => root.querySelector(s);
    const ctl = {};
    root.querySelectorAll("input[data-t]").forEach(i => { ctl[i.dataset.t] = i; });
    let seed = 20231;
    function draw() {
      const n0 = +ctl.n0.value, n1 = +ctl.n1.value, diff = +ctl.diff.value, sd1 = +ctl.sd1.value, sd0 = 19;
      root.querySelectorAll("[data-v]").forEach(s => { s.textContent = ctl[s.dataset.v].value; });
      const r0 = rng(seed), r1 = rng(seed + 7919), rj = rng(seed + 104729);
      const y0 = normals(r0, n0).map(z => 135 + sd0 * z);
      const y1 = normals(r1, n1).map(z => 135 + diff + sd1 * z);
      const jit = [y0.map(() => (rj() - 0.5) * 40), y1.map(() => (rj() - 0.5) * 40)];
      const r = analyse(y0, y1);
      plot(q("svg"), y0, y1, r, jit);
      q("[data-o=lm]").innerHTML = lmText(r);
      q("[data-o=tt]").innerHTML = ttText(r);
    }
    Object.values(ctl).forEach(i => i.addEventListener("input", draw));
    q("[data-b=new]").addEventListener("click", () => { seed = (seed * 16807 + 11) % 2147483647; draw(); });
    draw();
  }

  function start() { document.querySelectorAll(".ttw").forEach(init); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
