/* RM1 Module 3: drag-a-point influence explorer (.iw), no dependencies.
   Left panel: the data, the least squares line (red) and the line refitted
   without the selected point (dashed). Drag any point; the one you touched
   last is "selected" and turns orange.
   Right panel: standardised residual against leverage for every point, with
   Cook's distance contours. Readouts show h, r, Cook's D and both slopes. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const C = { pt: "#0072B2", sel: "#D55E00", line: "#c0392b", alt: "#495057", grid: "#eef0f2", mut: "#6c757d", warn: "#b02a37", ok: "#637238" };

  // Age (years) and systolic blood pressure (mmHg) for 29 people, as in the
  // original notes' interactive plot.
  const BASE = [[39,144],[45,138],[47,145],[65,162],[46,142],[67,170],[42,124],[67,158],[56,154],[64,162],
                [56,150],[59,140],[34,110],[42,128],[48,130],[45,135],[17,114],[20,116],[19,124],[36,136],
                [50,142],[39,120],[21,120],[44,160],[53,158],[63,144],[29,130],[25,125],[69,175]];
  // Presets move one point (index 10, initially at age 56) to a telling place.
  const PRESETS = {
    outlier:  [44, 195],   // middle of x, far from the line
    goodlev:  [95, 191],   // far out in x, on the line
    badlev:   [95, 115],   // far out in x, off the line
    reset:    null
  };
  const XR = [10, 100], YR = [90, 210];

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
  function diag(pts) {
    const f = fit(pts, -1), n = f.n;
    const e = pts.map(p => p[1] - f.b0 - f.b1 * p[0]);
    const s2 = e.reduce((a, v) => a + v * v, 0) / (n - 2);
    return pts.map((p, i) => {
      const h = 1 / n + (p[0] - f.mx) ** 2 / f.sxx;
      const r = e[i] / Math.sqrt(s2 * (1 - h));
      return { h, r, D: r * r / 2 * h / (1 - h) };
    });
  }
  function ticks(lo, hi, step) { const t = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) t.push(v); return t; }

  function Panel(svg, W, H, m) {
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    return function (xr, yr, xt, yt, xlab, ylab, title) {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const sx = v => m.l + (v - xr[0]) / (xr[1] - xr[0]) * (W - m.l - m.r);
      const sy = v => H - m.b - (v - yr[0]) / (yr[1] - yr[0]) * (H - m.t - m.b);
      const g = el("g", {}, svg);
      xt.forEach(t => { el("line", { x1: sx(t), x2: sx(t), y1: m.t, y2: H - m.b, stroke: C.grid }, g);
        el("text", { x: sx(t), y: H - m.b + 16, "text-anchor": "middle", "font-size": 12, fill: C.mut }, g).textContent = +t.toPrecision(3); });
      yt.forEach(t => { el("line", { x1: m.l, x2: W - m.r, y1: sy(t), y2: sy(t), stroke: C.grid }, g);
        el("text", { x: m.l - 5, y: sy(t) + 4, "text-anchor": "end", "font-size": 12, fill: C.mut }, g).textContent = +t.toPrecision(3); });
      el("text", { x: (m.l + W - m.r) / 2, y: H - 6, "text-anchor": "middle", "font-size": 13, fill: "#495057" }, g).textContent = xlab;
      el("text", { x: 13, y: (m.t + H - m.b) / 2, "text-anchor": "middle", "font-size": 13, fill: "#495057",
                   transform: `rotate(-90 13 ${(m.t + H - m.b) / 2})` }, g).textContent = ylab;
      el("text", { x: m.l, y: 16, "font-size": 14, "font-weight": 700, fill: "#333" }, g).textContent = title;
      const id = "iwc" + Math.random().toString(36).slice(2);
      el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b }, el("clipPath", { id }, svg));
      const body = el("g", { "clip-path": `url(#${id})` }, svg);
      return { sx, sy, body, svg, xr, yr };
    };
  }

  function widget(root) {
    if (root.dataset.ready) return; root.dataset.ready = "1";
    const svgs = root.querySelectorAll("svg");
    const drawA = Panel(svgs[0], 520, 360, { l: 52, r: 12, t: 28, b: 44 });
    const drawB = Panel(svgs[1], 360, 360, { l: 52, r: 12, t: 28, b: 44 });
    const out = k => root.querySelector(`[data-o="${k}"]`);
    let pts = BASE.map(p => p.slice()), sel = 10, drag = false, cA = null;

    function flag(node, bad) { node.classList.toggle("bad", bad); }
    function render() {
      const n = pts.length, d = diag(pts), full = fit(pts, -1), wo = fit(pts, sel);
      // ---- left: data ----
      cA = drawA(XR, YR, ticks(10, 100, 10), ticks(90, 210, 20), "Age (years)", "Systolic blood pressure (mmHg)", "Drag a point");
      const ln = (f, a) => el("line", Object.assign({ x1: cA.sx(XR[0]), y1: cA.sy(f.b0 + f.b1 * XR[0]), x2: cA.sx(XR[1]), y2: cA.sy(f.b0 + f.b1 * XR[1]) }, a), cA.body);
      ln(wo, { stroke: C.alt, "stroke-width": 2, "stroke-dasharray": "6 5" });
      ln(full, { stroke: C.line, "stroke-width": 2.5 });
      const s = pts[sel];
      el("line", { x1: cA.sx(s[0]), x2: cA.sx(s[0]), y1: cA.sy(s[1]), y2: cA.sy(full.b0 + full.b1 * s[0]), stroke: C.sel, "stroke-width": 1.5, "stroke-dasharray": "2 3" }, cA.body);
      pts.forEach((p, i) => {
        const c = el("circle", { cx: cA.sx(p[0]), cy: cA.sy(p[1]), r: i === sel ? 8 : 6, fill: i === sel ? C.sel : C.pt,
                                 "fill-opacity": i === sel ? 0.95 : 0.6, stroke: "#fff", "stroke-width": 1.2, class: "iw-pt" }, cA.body);
        c.dataset.i = i;
      });
      // ---- right: residual vs leverage ----
      const hmax = Math.max(0.5, ...d.map(v => v.h)) * 1.05, rmax = Math.max(3.2, ...d.map(v => Math.abs(v.r))) * 1.05;
      const cB = drawB([0, hmax], [-rmax, rmax], ticks(0, hmax, hmax > 0.6 ? 0.2 : 0.1), ticks(-Math.floor(rmax), Math.floor(rmax), rmax > 6 ? 2 : 1),
                       "Leverage, h", "Standardised residual, r", "Residual vs leverage");
      // Cook's contours: r = ±sqrt(2D(1-h)/h)
      [[4 / n, "4/n"], [0.5, "0.5"], [1, "1"]].forEach(([D, lab], k) => {
        [1, -1].forEach(sg => {
          const P = []; for (let h = 0.01; h <= hmax; h += hmax / 80) P.push([h, sg * Math.sqrt(2 * D * (1 - h) / h)]);
          el("path", { d: "M" + P.map(q => cB.sx(q[0]).toFixed(1) + "," + cB.sy(q[1]).toFixed(1)).join("L"), fill: "none",
                       stroke: k ? "#adb5bd" : C.warn, "stroke-width": 1.2, "stroke-dasharray": k ? "3 4" : "6 4" }, cB.body);
        });
        const hl = hmax * 0.97, rl = Math.sqrt(2 * D * (1 - hl) / hl);
        if (rl < rmax) el("text", { x: cB.sx(hl) - 2, y: cB.sy(rl) - 4, "text-anchor": "end", "font-size": 11, fill: k ? C.mut : C.warn }, cB.body).textContent = "D = " + lab;
      });
      el("line", { x1: cB.sx(0), x2: cB.sx(hmax), y1: cB.sy(0), y2: cB.sy(0), stroke: "#999", "stroke-dasharray": "4 4" }, cB.body);
      el("line", { x1: cB.sx(4 / n), x2: cB.sx(4 / n), y1: cB.sy(-rmax), y2: cB.sy(rmax), stroke: "#adb5bd" }, cB.body);
      d.forEach((v, i) => el("circle", { cx: cB.sx(v.h), cy: cB.sy(v.r), r: i === sel ? 7 : 4.5, fill: i === sel ? C.sel : C.pt,
                                          "fill-opacity": i === sel ? 0.95 : 0.55 }, cB.body));
      // ---- readouts ----
      const v = d[sel];
      out("x").textContent = s[0].toFixed(0); out("y").textContent = s[1].toFixed(0);
      out("h").textContent = v.h.toFixed(3);  flag(out("h").parentNode, v.h > 4 / n);
      out("r").textContent = v.r.toFixed(2);  flag(out("r").parentNode, Math.abs(v.r) > 2);
      out("D").textContent = v.D.toFixed(3);  flag(out("D").parentNode, v.D > 4 / n);
      out("b").textContent = full.b1.toFixed(2); out("bw").textContent = wo.b1.toFixed(2);
      out("cut").textContent = (4 / n).toFixed(3);
    }
    function toData(ev) {
      const pt = cA.svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const q = pt.matrixTransform(cA.svg.getScreenCTM().inverse());
      const x = XR[0] + (q.x - cA.sx(XR[0])) / (cA.sx(XR[1]) - cA.sx(XR[0])) * (XR[1] - XR[0]);
      const y = YR[0] + (q.y - cA.sy(YR[0])) / (cA.sy(YR[1]) - cA.sy(YR[0])) * (YR[1] - YR[0]);
      return [Math.min(XR[1] - 1, Math.max(XR[0] + 1, x)), Math.min(YR[1] - 2, Math.max(YR[0] + 2, y))];
    }
    svgs[0].addEventListener("pointerdown", ev => {
      const t = ev.target.closest(".iw-pt"); if (!t) return;
      sel = +t.dataset.i; drag = true; svgs[0].setPointerCapture(ev.pointerId); ev.preventDefault(); render();
    });
    svgs[0].addEventListener("pointermove", ev => { if (drag) { pts[sel] = toData(ev); render(); } });
    ["pointerup", "pointercancel"].forEach(k => svgs[0].addEventListener(k, () => { drag = false; }));
    root.querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", () => {
      const p = PRESETS[b.dataset.p];
      pts = BASE.map(q => q.slice()); sel = 10;
      if (p) pts[sel] = p.slice();
      render();
    }));
    render();
  }
  function init() { document.querySelectorAll(".iw").forEach(widget); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
