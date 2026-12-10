/* RM1 Module 9: logistic curve explorer (.lw), no dependencies.
   logit p(x) = b0 + b1 x. Left: the probability p(x), an S-shaped curve,
   with observed proportions (data-obs JSON: [{x, p, n}]). Right: the same
   model on the log-odds scale, a straight line. A checkbox widens the x
   range to show the whole S. Outputs: OR per unit and per 10 units, and
   p at two chosen x values. Defaults come from data-b0, data-b1. */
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
  const expit = z => 1 / (1 + Math.exp(-z));
  const fmt = (v, d) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(d);

  function widget(root) {
    const svgP = root.querySelector("svg[data-l=p]");
    const svgL = root.querySelector("svg[data-l=logit]");
    const ctl = {};
    root.querySelectorAll("input[data-l]").forEach(i => { ctl[i.dataset.l] = i; });
    const out = root.querySelector("[data-l=out]");
    const eq = root.querySelector("[data-l=eq]");
    const obs = JSON.parse(root.dataset.obs || "[]");
    const x0 = +root.dataset.xmin, x1 = +root.dataset.xmax;
    const xa = +root.dataset.xa, xb = +root.dataset.xb, xlab = root.dataset.xlab;
    const W = 330, H = 250, m = { l: 40, r: 10, t: 12, b: 34 };

    function axes(svg, xr, yr, yt, ylab, fmtY) {
      const sx = v => m.l + (v - xr[0]) / (xr[1] - xr[0]) * (W - m.l - m.r);
      const sy = v => H - m.b - (v - yr[0]) / (yr[1] - yr[0]) * (H - m.t - m.b);
      yt.forEach(v => {
        el("line", { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), stroke: COL.grid }, svg);
        txt(svg, m.l - 5, sy(v) + 4, fmtY(v), { "text-anchor": "end", "font-size": 10 });
      });
      const step = (xr[1] - xr[0]) > 60 ? 20 : 5;
      for (let v = Math.ceil(xr[0] / step) * step; v <= xr[1]; v += step)
        txt(svg, sx(v), H - m.b + 14, v, { "text-anchor": "middle", "font-size": 10 });
      txt(svg, (m.l + W - m.r) / 2, H - 3, xlab, { "text-anchor": "middle", fill: COL.txt, "font-size": 12 });
      txt(svg, 11, (m.t + H - m.b) / 2, ylab, { "text-anchor": "middle", fill: COL.txt, "font-size": 12, transform: `rotate(-90 11 ${(m.t + H - m.b) / 2})` });
      el("clipPath", { id: svg.dataset.l + "-clip" }, svg).appendChild(el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b }));
      return { sx, sy };
    }

    function draw() {
      const b0 = +ctl.b0.value, b1 = +ctl.b1.value, wide = ctl.wide.checked;
      root.querySelectorAll("[data-show]").forEach(s => { s.textContent = fmt(+ctl[s.dataset.show].value, s.dataset.show === "b1" ? 3 : 2); });
      const xr = wide ? [0, 120] : [x0, x1];
      // probability panel
      svgP.innerHTML = "";
      let a = axes(svgP, xr, [0, 1], [0, 0.25, 0.5, 0.75, 1], "Probability of the event", v => v.toFixed(2));
      if (!wide) obs.forEach(o => el("circle", { cx: a.sx(o.x), cy: a.sy(o.p), r: 2.5 + Math.sqrt(o.n) / 4, fill: COL.b, "fill-opacity": 0.6 }, svgP));
      let path = "";
      for (let j = 0; j <= 200; j++) {
        const x = xr[0] + (xr[1] - xr[0]) * j / 200;
        path += (j ? "L" : "M") + a.sx(x).toFixed(1) + "," + a.sy(expit(b0 + b1 * x)).toFixed(1);
      }
      el("path", { d: path, fill: "none", stroke: COL.a, "stroke-width": 2.6, "clip-path": `url(#p-clip)` }, svgP);
      // log-odds panel
      svgL.innerHTML = "";
      const zs = [b0 + b1 * xr[0], b0 + b1 * xr[1]];
      const zlo = Math.floor(Math.min(-4, ...zs)), zhi = Math.ceil(Math.max(1, ...zs));
      const ticks = [];
      const st = (zhi - zlo) > 10 ? 4 : (zhi - zlo) > 5 ? 2 : 1;
      for (let v = Math.ceil(zlo / st) * st; v <= zhi; v += st) ticks.push(v);
      a = axes(svgL, xr, [zlo, zhi], ticks, "Log-odds of the event", v => v);
      if (!wide) obs.forEach(o => {
        if (o.p > 0 && o.p < 1) el("circle", { cx: a.sx(o.x), cy: a.sy(Math.log(o.p / (1 - o.p))), r: 2.5 + Math.sqrt(o.n) / 4, fill: COL.b, "fill-opacity": 0.6 }, svgL);
      });
      el("line", { x1: a.sx(xr[0]), x2: a.sx(xr[1]), y1: a.sy(zs[0]), y2: a.sy(zs[1]), stroke: COL.a, "stroke-width": 2.6, "clip-path": `url(#logit-clip)` }, svgL);
      // outputs
      eq.innerHTML = `log(p / (1 − p)) = ${fmt(b0, 2)} ${b1 < 0 ? "−" : "+"} ${Math.abs(b1).toFixed(3)} × ${root.dataset.xname}`;
      const pa = expit(b0 + b1 * xa), pb = expit(b0 + b1 * xb);
      out.innerHTML =
        `<div><small>OR per 1 unit = e<sup>β₁</sup></small><b>${Math.exp(b1).toFixed(3)}</b></div>` +
        `<div><small>OR per 10 units = e<sup>10β₁</sup></small><b>${Math.exp(10 * b1).toFixed(2)}</b></div>` +
        `<div><small>p at ${root.dataset.xname} = ${xa}</small><b>${pa.toFixed(3)}</b><small>odds ${(pa / (1 - pa)).toFixed(3)}</small></div>` +
        `<div><small>p at ${root.dataset.xname} = ${xb}</small><b>${pb.toFixed(3)}</b><small>odds ${(pb / (1 - pb)).toFixed(3)}</small></div>` +
        `<div><small>risk difference / risk ratio (${xb} vs ${xa})</small><b>${(pb - pa).toFixed(3)} / ${(pb / pa).toFixed(2)}</b></div>`;
    }
    Object.values(ctl).forEach(i => i.addEventListener("input", draw));
    root.querySelectorAll("button[data-preset]").forEach(btn => btn.addEventListener("click", () => {
      const p = JSON.parse(btn.dataset.preset);
      for (const k in p) ctl[k].value = p[k];
      draw();
    }));
    draw();
  }
  document.querySelectorAll(".lw").forEach(widget);
})();
