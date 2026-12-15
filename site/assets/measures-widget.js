/* RM1 Module 3.3: leverage / DFBETA / DFBETAS / Cook's distance explorer (.mw),
   no dependencies. Same look and feel as the 3.2 influence explorer (.iw).
   Left panel: the 10-point simulated dataset of section 3.3 (R: set.seed(1011)),
   draggable. The selected point (orange) is the one "left out": the dashed line
   is the fit without it, and the panel draws the geometry behind the measure
   chosen in the tabs (distance to x-bar for leverage, the change in fitted
   values for Cook's distance).
   Right panel: index plot of the chosen measure for every observation, with
   the usual cut-offs. Readouts give the selected observation's values and
   Cook's distance split into its residual and leverage parts. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const C = { pt: "#0072B2", sel: "#D55E00", line: "#c0392b", alt: "#495057", grid: "#eef0f2", mut: "#6c757d", warn: "#b02a37", ok: "#637238" };

  // x and y from the R code in section 3.3:
  // set.seed(1011); x <- rnorm(9); x[10] <- 5; y <- rnorm(10, 0.5 + 2 * x, 1)
  const BASE = [[0.8654889, 1.7276598], [-0.6004172, -1.0431581], [-0.7169292, -0.7889946], [0.6965558, 2.0679019],
                [1.2311610, 2.7504130], [0.2664415, -0.0216744], [0.0156518, 1.0897875], [-0.3941104, -1.0984895],
                [-0.3446259, 0.4158862], [5.0000000, 9.0111122]];
  const XR = [-2, 6.5], YR = [-3, 12];
  const P = 2;                       // number of coefficients
  const MEASURES = {
    h: {
      name: "Leverage h", short: "h",
      note: "Leverage depends only on x. Drag a point straight up or down and its h does not change; drag it sideways, away from x̄ (grey line), and h grows. The h values always add up to p = 2."
    },
    dfb: {
      name: "DFBETA (slope)", short: "DFBETA",
      note: "Slope with all the data minus slope without the orange point (dashed line). It is in the units of the slope, so there is no general cut-off."
    },
    dfbs: {
      name: "DFBETAS (slope)", short: "DFBETAS",
      note: "DFBETA divided by the slope's standard error (with σ estimated without the point): by how many standard errors the slope moves. Cut-offs: |DFBETAS| > 1 (small data) and 2/√n."
    },
    D: {
      name: "Cook's distance", short: "D",
      note: "Cook's distance adds up the squared changes in all 10 fitted values when the point is left out (orange segments between the two lines), divided by p times the residual variance. Cut-offs: 4/n and 1."
    }
  };

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function fit(pts, skip) {
    let n = 0, mx = 0, my = 0;
    pts.forEach((p, i) => { if (i !== skip) { n++; mx += p[0]; my += p[1]; } });
    mx /= n; my /= n;
    let sxx = 0, sxy = 0;
    pts.forEach((p, i) => { if (i !== skip) { sxx += (p[0] - mx) ** 2; sxy += (p[0] - mx) * (p[1] - my); } });
    const b1 = sxy / sxx, b0 = my - b1 * mx;
    return { n, mx, sxx, b0, b1 };
  }
  // All the measures, computed as R's hatvalues(), rstandard(), dfbeta(),
  // dfbetas() and cooks.distance() do.
  function measures(pts) {
    const f = fit(pts, -1), n = f.n;
    const e = pts.map(p => p[1] - f.b0 - f.b1 * p[0]);
    const s2 = e.reduce((a, v) => a + v * v, 0) / (n - P);
    return pts.map((p, i) => {
      const h = 1 / n + (p[0] - f.mx) ** 2 / f.sxx;
      const r = e[i] / Math.sqrt(s2 * (1 - h));
      const wo = fit(pts, i);
      const dfb = f.b1 - wo.b1;
      const s2i = ((n - P) * s2 - e[i] * e[i] / (1 - h)) / (n - P - 1);   // sigma^2 without obs i
      const dfbs = dfb / Math.sqrt(s2i / f.sxx);
      return { h, r, dfb, dfbs, D: r * r / P * h / (1 - h), wo };
    });
  }
  function ticks(lo, hi, step) { const t = []; for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) t.push(+v.toFixed(6)); return t; }
  function nice(span) { const raw = span / 5, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; }
  function fmt(v, d) { const t = Math.abs(v).toFixed(d); return (v < 0 && +t !== 0 ? "−" : "") + t; }

  function Panel(svg, W, H, m) {
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    return function (xr, yr, xt, yt, xlab, ylab, title) {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const sx = v => m.l + (v - xr[0]) / (xr[1] - xr[0]) * (W - m.l - m.r);
      const sy = v => H - m.b - (v - yr[0]) / (yr[1] - yr[0]) * (H - m.t - m.b);
      const g = el("g", {}, svg);
      xt.forEach(t => { el("line", { x1: sx(t), x2: sx(t), y1: m.t, y2: H - m.b, stroke: C.grid }, g);
        el("text", { x: sx(t), y: H - m.b + 16, "text-anchor": "middle", "font-size": 12, fill: C.mut }, g).textContent = String(+t.toPrecision(3)).replace("-", "−"); });
      yt.forEach(t => { el("line", { x1: m.l, x2: W - m.r, y1: sy(t), y2: sy(t), stroke: C.grid }, g);
        el("text", { x: m.l - 5, y: sy(t) + 4, "text-anchor": "end", "font-size": 12, fill: C.mut }, g).textContent = String(+t.toPrecision(3)).replace("-", "−"); });
      el("text", { x: (m.l + W - m.r) / 2, y: H - 6, "text-anchor": "middle", "font-size": 13, fill: "#495057" }, g).textContent = xlab;
      el("text", { x: 13, y: (m.t + H - m.b) / 2, "text-anchor": "middle", "font-size": 13, fill: "#495057",
                   transform: `rotate(-90 13 ${(m.t + H - m.b) / 2})` }, g).textContent = ylab;
      el("text", { x: m.l, y: 16, "font-size": 14, "font-weight": 700, fill: "#333" }, g).textContent = title;
      const id = "mwc" + Math.random().toString(36).slice(2);
      el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b }, el("clipPath", { id }, svg));
      const body = el("g", { "clip-path": `url(#${id})` }, svg);
      const top = el("g", {}, svg);
      return { sx, sy, body, top, svg, xr, yr, W, H, m };
    };
  }

  function widget(root) {
    if (root.dataset.ready) return; root.dataset.ready = "1";
    const svgs = root.querySelectorAll("svg");
    const drawA = Panel(svgs[0], 460, 360, { l: 44, r: 12, t: 28, b: 44 });
    const drawB = Panel(svgs[1], 420, 360, { l: 56, r: 12, t: 28, b: 44 });
    const out = k => root.querySelector(`[data-o="${k}"]`);
    let pts = BASE.map(p => p.slice()), sel = 9, tab = "h", drag = false, cA = null, timer = null;

    function flag(node, bad) { node.classList.toggle("bad", bad); }
    function render() {
      const n = pts.length, d = measures(pts), full = fit(pts, -1), v = d[sel], wo = v.wo, s = pts[sel];
      // ---------------- left: the data ----------------
      cA = drawA(XR, YR, ticks(-2, 6, 1), ticks(-2, 12, 2), "x", "y", "Drag a point · orange = left out");
      const yAt = (f, x) => f.b0 + f.b1 * x;
      if (tab === "h") {
        // leverage: distance from x-bar
        el("line", { x1: cA.sx(full.mx), x2: cA.sx(full.mx), y1: cA.sy(YR[0]), y2: cA.sy(YR[1]), stroke: "#adb5bd", "stroke-width": 1.5, "stroke-dasharray": "5 4" }, cA.body);
        el("text", { x: cA.sx(full.mx) + 4, y: cA.sy(YR[1]) + 14, "font-size": 12, fill: C.mut }, cA.body).textContent = "x̄";
        const yy = cA.sy(s[1]) - 14;
        el("line", { x1: cA.sx(full.mx), x2: cA.sx(s[0]), y1: yy, y2: yy, stroke: C.sel, "stroke-width": 1.5 }, cA.body);
        el("text", { x: (cA.sx(full.mx) + cA.sx(s[0])) / 2, y: yy - 5, "text-anchor": "middle", "font-size": 12, fill: C.sel }, cA.body).textContent = "x − x̄";
      }
      const ln = (f, a) => el("line", Object.assign({ x1: cA.sx(XR[0]), y1: cA.sy(yAt(f, XR[0])), x2: cA.sx(XR[1]), y2: cA.sy(yAt(f, XR[1])) }, a), cA.body);
      if (tab === "D") {
        // Cook's distance: change in every fitted value
        pts.forEach(p => el("line", { x1: cA.sx(p[0]), x2: cA.sx(p[0]), y1: cA.sy(yAt(full, p[0])), y2: cA.sy(yAt(wo, p[0])),
                                       stroke: C.sel, "stroke-width": 3, "stroke-opacity": 0.75 }, cA.body));
      }
      ln(wo, { stroke: C.alt, "stroke-width": 2, "stroke-dasharray": "6 5" });
      ln(full, { stroke: C.line, "stroke-width": 2.5 });
      if (tab !== "D" && tab !== "h")
        el("line", { x1: cA.sx(s[0]), x2: cA.sx(s[0]), y1: cA.sy(s[1]), y2: cA.sy(yAt(full, s[0])), stroke: C.sel, "stroke-width": 1.5, "stroke-dasharray": "2 3" }, cA.body);
      pts.forEach((p, i) => {
        const c = el("circle", { cx: cA.sx(p[0]), cy: cA.sy(p[1]), r: i === sel ? 8 : 6.5, fill: i === sel ? C.sel : C.pt,
                                 "fill-opacity": i === sel ? 0.95 : 0.7, stroke: "#fff", "stroke-width": 1.2, class: "mw-pt" }, cA.body);
        c.dataset.i = i;
        el("text", { x: cA.sx(p[0]) + 9, y: cA.sy(p[1]) - 6, "font-size": 11, fill: i === sel ? C.sel : C.mut, "pointer-events": "none" }, cA.body).textContent = i + 1;
      });
      if (tab === "dfb" || tab === "dfbs")
        el("text", { x: cA.sx(XR[0]) + 6, y: cA.sy(YR[1]) + 16, "font-size": 12, fill: "#333" }, cA.top).textContent =
          `slope ${fmt(full.b1, 2)} (all) → ${fmt(wo.b1, 2)} (without ${sel + 1})`;

      // ---------------- right: index plot ----------------
      const vals = d.map(q => q[tab]);
      const M = MEASURES[tab], signed = tab === "dfb" || tab === "dfbs";
      let cuts = [];
      if (tab === "h") cuts = [[2 * P / n, "2p/n = " + (2 * P / n).toFixed(1)]];
      if (tab === "dfbs") cuts = [[1, "1"], [2 / Math.sqrt(n), "2/√n"]];
      if (tab === "D") cuts = [[4 / n, "4/n"], [1, "1"]];
      const vmax = Math.max(...vals.map(Math.abs));
      const floor = { h: 1, dfb: 0.2, dfbs: 1.3, D: 1.15 }[tab];
      const top = Math.max(floor, vmax * 1.12);
      const yr = signed ? [-top, top] : [0, top];
      const step = nice(yr[1] - yr[0]);
      const cB = drawB([0.3, n + 0.7], yr, ticks(1, n, 1), ticks(yr[0], yr[1], step), "Observation", M.name, M.name + " for each observation");
      el("line", { x1: cB.sx(0.3), x2: cB.sx(n + 0.7), y1: cB.sy(0), y2: cB.sy(0), stroke: "#999" }, cB.body);
      cuts.forEach(([c, lab], k) => {
        (signed ? [c, -c] : [c]).forEach(cc => {
          el("line", { x1: cB.sx(0.3), x2: cB.sx(n + 0.7), y1: cB.sy(cc), y2: cB.sy(cc), stroke: k ? "#adb5bd" : C.warn,
                       "stroke-width": 1.2, "stroke-dasharray": k ? "3 4" : "6 4" }, cB.body);
        });
        if (c < yr[1]) el("text", { x: cB.sx(n + 0.7) - 3, y: cB.sy(c) - 4, "text-anchor": "end", "font-size": 11, fill: k ? C.mut : C.warn }, cB.body).textContent = lab;
      });
      const cut0 = cuts.length ? cuts[0][0] : Infinity;
      vals.forEach((val, i) => {
        const over = Math.abs(val) > cut0;
        const col = i === sel ? C.sel : over ? C.warn : C.pt;
        el("line", { x1: cB.sx(i + 1), x2: cB.sx(i + 1), y1: cB.sy(0), y2: cB.sy(val), stroke: col, "stroke-width": i === sel ? 4 : 3 }, cB.body);
        const c = el("circle", { cx: cB.sx(i + 1), cy: cB.sy(val), r: i === sel ? 7 : 5, fill: col, class: "mw-idx" }, cB.body);
        c.dataset.i = i;
      });
      if (tab === "h") {
        const avg = P / n;
        el("line", { x1: cB.sx(0.3), x2: cB.sx(n + 0.7), y1: cB.sy(avg), y2: cB.sy(avg), stroke: C.ok, "stroke-width": 1.2, "stroke-dasharray": "2 3" }, cB.body);
        el("text", { x: cB.sx(0.3) + 4, y: cB.sy(avg) - 4, "font-size": 11, fill: C.ok }, cB.body).textContent = "average p/n = " + avg.toFixed(1);
      }
      out("note").textContent = M.note;

      // ---------------- readouts ----------------
      out("i").textContent = sel + 1;
      out("h").textContent = v.h.toFixed(3);       flag(out("h").parentNode, v.h > 2 * P / n);
      out("r").textContent = fmt(v.r, 2);          flag(out("r").parentNode, Math.abs(v.r) > 2);
      out("dfb").textContent = fmt(v.dfb, 3);
      out("dfbs").textContent = fmt(v.dfbs, 2);    flag(out("dfbs").parentNode, Math.abs(v.dfbs) > 1);
      out("D").textContent = v.D.toFixed(3);       flag(out("D").parentNode, v.D > 4 / n);
      out("r2").textContent = (v.r * v.r / P).toFixed(3);
      out("hh").textContent = (v.h / (1 - v.h)).toFixed(3);
      out("D2").textContent = v.D.toFixed(3);
      out("sumh").textContent = d.reduce((a, q) => a + q.h, 0).toFixed(2);
      root.querySelectorAll("[data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === tab));
    }
    function toData(ev) {
      const pt = cA.svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const q = pt.matrixTransform(cA.svg.getScreenCTM().inverse());
      const x = XR[0] + (q.x - cA.sx(XR[0])) / (cA.sx(XR[1]) - cA.sx(XR[0])) * (XR[1] - XR[0]);
      const y = YR[0] + (q.y - cA.sy(YR[0])) / (cA.sy(YR[1]) - cA.sy(YR[0])) * (YR[1] - YR[0]);
      return [Math.min(XR[1] - 0.1, Math.max(XR[0] + 0.1, x)), Math.min(YR[1] - 0.2, Math.max(YR[0] + 0.2, y))];
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; root.querySelector("[data-p=cycle]").textContent = "Leave each one out in turn"; } }
    svgs[0].addEventListener("pointerdown", ev => {
      const t = ev.target.closest(".mw-pt"); if (!t) return;
      stop(); sel = +t.dataset.i; drag = true; svgs[0].setPointerCapture(ev.pointerId); ev.preventDefault(); render();
    });
    svgs[0].addEventListener("pointermove", ev => { if (drag) { pts[sel] = toData(ev); render(); } });
    ["pointerup", "pointercancel"].forEach(k => svgs[0].addEventListener(k, () => { drag = false; }));
    svgs[1].addEventListener("click", ev => {
      const t = ev.target.closest(".mw-idx"); if (!t) return;
      stop(); sel = +t.dataset.i; render();
    });
    root.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => { tab = b.dataset.m; render(); }));
    root.querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", () => {
      const p = b.dataset.p;
      if (p === "cycle") {
        if (timer) { stop(); return; }
        b.textContent = "Stop";
        sel = -1;
        const step = () => { sel = (sel + 1) % pts.length; render(); };
        step(); timer = setInterval(step, 1300);
        return;
      }
      stop();
      pts = BASE.map(q => q.slice()); sel = 9;
      if (p === "online") { const f = fit(pts, 9); pts[9] = [5, f.b0 + f.b1 * 5]; }          // obs 10 exactly on the line of the other 9
      if (p === "offline") { pts[9] = [5, 3]; }                                                // obs 10 far below the line
      if (p === "middle") { const f = fit(pts, 9); pts[9] = [f.mx, f.b0 + f.b1 * f.mx + 4]; } // obs 10 at x-bar, 4 units above the line
      render();
    }));
    render();
  }
  function init() { document.querySelectorAll(".mw").forEach(widget); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
