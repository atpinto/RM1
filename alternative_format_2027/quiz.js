<script>
// Reader mode was switched off in _quarto.yml, but browsers that turned it on
// remember it (localStorage), and quarto.js would keep the menu collapsed.
try { localStorage.removeItem("quarto-reader-mode"); } catch (e) {}
</script>
<script>
document.addEventListener("DOMContentLoaded", function () {
  // Multiple choice: colour the pick and show the explanation for that option
  document.querySelectorAll(".rm1-mcq input[type=radio]").forEach(function (r) {
    r.addEventListener("change", function () {
      var box = r.closest(".rm1-mcq");
      box.querySelectorAll(".rm1-quiz-opt").forEach(function (l) { l.classList.remove("correct", "wrong"); });
      r.closest(".rm1-quiz-opt").classList.add(r.value === "1" ? "correct" : "wrong");
      box.querySelectorAll(".rm1-why").forEach(function (w) {
        w.classList.toggle("show", w.dataset.k === r.dataset.k);
      });
    });
  });
  // Number box: colour as the student types; explain once they commit an answer
  document.querySelectorAll(".rm1-num input").forEach(function (inp) {
    var wrap = inp.closest(".rm1-num"), why = wrap.querySelector(".rm1-why");
    function check() {
      var v = parseFloat(inp.value), a = parseFloat(inp.dataset.answer), t = parseFloat(inp.dataset.tol);
      inp.classList.remove("correct", "wrong");
      if (inp.value.trim() === "" || isNaN(v)) return null;
      var ok = Math.abs(v - a) <= t;
      inp.classList.add(ok ? "correct" : "wrong");
      return ok;
    }
    inp.addEventListener("input", function () {
      var ok = check();
      if (why && why.classList.contains("show")) {
        if (ok === null) why.classList.remove("show");
        else why.classList.toggle("ok", ok);
      }
    });
    function commit() {
      var ok = check();
      if (!why || ok === null) return;
      why.classList.add("show");
      why.classList.toggle("ok", ok);
    }
    inp.addEventListener("change", commit);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); commit(); } });
  });
});
</script>
<script>
// Phones: Quarto's top bar (which slides down from the top) is hidden in rm1.scss.
// A small menu button on the left opens the same side menu instead.
document.addEventListener("DOMContentLoaded", function () {
  var toggle = document.querySelector(".quarto-btn-toggle");
  if (!toggle) return;
  var b = document.createElement("button");
  b.id = "rm1-menu-btn"; b.type = "button"; b.setAttribute("aria-label", "Open the menu");
  b.innerHTML = '<i class="bi bi-list"></i>';
  b.addEventListener("click", function () { toggle.click(); });
  document.body.appendChild(b);
});
</script>
<script>
// Quick checks open in a pop-up. Each ::::: {.activity .quick-check} box is
// replaced in the text by a one-line launcher; its questions move into a
// Bootstrap modal. Questions are renumbered from 1 inside each pop-up, and the
// launcher shows how many have been answered correctly.
document.addEventListener("DOMContentLoaded", function () {
  // Only on pages that opt in with `body-classes: qc-popups` in their YAML header
  if (!document.body.classList.contains("qc-popups")) return;
  if (!window.bootstrap || !bootstrap.Modal) return;   // no Bootstrap: leave the boxes inline
  var boxes = document.querySelectorAll(".activity.quick-check");
  boxes.forEach(function (box, k) {
    var sec = box.closest("section.level2");
    var h2 = sec ? sec.querySelector("h2") : null;
    var secTitle = h2 ? h2.textContent.replace(/\s+/g, " ").trim() : "";
    var heading = box.querySelector("h3");
    if (heading) {
      // drop the "Quick check" entry from the page's table of contents too
      var hid = heading.id || (heading.closest("section") && heading.closest("section") !== sec ? heading.closest("section").id : "");
      if (hid) document.querySelectorAll('#TOC a[href="#' + hid + '"]').forEach(function (a) {
        var li = a.closest("li"); if (li) li.remove();
      });
      heading.remove();
    }
    var qs = box.querySelectorAll(".rm1-quiz");
    if (!qs.length) return;
    // renumber "**N.**" question labels from 1 inside this pop-up
    var i = 0;
    box.querySelectorAll("p > strong:first-child").forEach(function (s) {
      if (/^\s*(\d+|Q)\.\s*$/.test(s.textContent)) s.textContent = (++i) + ".";
    });
    var id = "rm1-qc-" + (k + 1);
    var modal = document.createElement("div");
    modal.className = "modal fade rm1-qc-modal"; modal.id = id; modal.tabIndex = -1;
    modal.setAttribute("aria-labelledby", id + "-t"); modal.setAttribute("aria-hidden", "true");
    modal.innerHTML =
      '<div class="modal-dialog modal-lg modal-dialog-scrollable"><div class="modal-content">' +
      '<div class="modal-header"><div><span class="rm1-qc-tag">Check yourself</span>' +
      '<h2 class="modal-title" id="' + id + '-t"></h2></div>' +
      '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
      '<div class="modal-body"></div>' +
      '<div class="modal-footer"><span class="rm1-qc-score"></span>' +
      '<button type="button" class="rm1-qc-close" data-bs-dismiss="modal">Back to the notes</button></div>' +
      '</div></div>';
    // pages split into sub-pages (module 1) have no h2 sections: use the page title
    if (!secTitle) {
      var h1 = document.querySelector("h1.title");
      secTitle = h1 ? h1.textContent.replace(/\s+/g, " ").trim() : "";
    }
    modal.querySelector(".modal-title").textContent = secTitle || "Quick check";
    var body = modal.querySelector(".modal-body");
    while (box.firstChild) body.appendChild(box.firstChild);
    document.body.appendChild(modal);

    var n = qs.length;
    var launch = document.createElement("button");
    launch.type = "button"; launch.className = "rm1-qc-launch";
    launch.setAttribute("data-bs-toggle", "modal"); launch.setAttribute("data-bs-target", "#" + id);
    launch.innerHTML = '<span class="rm1-qc-tag">Check yourself</span>' +
      '<span class="rm1-qc-txt">' + n + (n === 1 ? " question" : " questions") + " on this section</span>" +
      '<span class="rm1-qc-done"></span><span class="rm1-qc-go">Start ▸</span>';
    box.replaceWith(launch);

    function score() {
      var ok = 0, tried = 0;
      qs.forEach(function (q) {
        if (q.querySelector(".rm1-quiz-opt.correct, input.correct")) { ok++; tried++; }
        else if (q.querySelector(".rm1-quiz-opt.wrong, input.wrong")) tried++;
      });
      var t = ok + " of " + n + " correct";
      modal.querySelector(".rm1-qc-score").textContent = tried ? t : "";
      launch.querySelector(".rm1-qc-done").textContent = tried ? t : "";
      launch.classList.toggle("all-done", ok === n);
      launch.querySelector(".rm1-qc-go").textContent = tried ? "Review ▸" : "Start ▸";
    }
    body.addEventListener("change", score);
    body.addEventListener("input", score);
    body.addEventListener("focusout", score);
    modal.addEventListener("shown.bs.modal", function () {
      if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([body]).catch(function () {});
    });
  });
});
</script>
<script>
// R / Stata code tabs inside one "Show the code" fold.
// Quarto folds each code chunk separately, so a folded example shows the R and
// Stata tabs with a "Show the code" toggle inside each tab. Here:
//  - every R/Stata tabset with folded code is put inside one "Show the code"
//    fold and the per-chunk folds are removed. The fold always starts closed
//    (Armando, Dec 2026), also where the code was visible (code-fold: false);
//  - results (printed output, figures) move below the fold so they stay
//    visible, and follow the language tab that is selected. Output printed
//    inside the code block (collapse: true) stays with the code.
document.addEventListener("DOMContentLoaded", function () {
  var OUT = ".cell-output, .cell-output-display, .cell-output-stdout, .cell-output-stderr";
  function unwrap(d) {
    var s = d.querySelector(":scope > summary"); if (s) s.remove();
    while (d.firstChild) d.parentNode.insertBefore(d.firstChild, d);
    d.remove();
  }
  var areas = [];
  document.querySelectorAll(".panel-tabset").forEach(function (ts) {
    if (ts.closest(".rm1-code-group") || ts.closest(".modal")) return;
    var code = ts.querySelectorAll("div.sourceCode");
    if (!code.length) return;
    ts.querySelectorAll("details.code-fold").forEach(unwrap);

    var group = document.createElement("details");
    group.className = "code-fold rm1-code-group";
    group.innerHTML = "<summary>Show the code</summary>";
    var sum = group.firstChild;
    var langs = Array.prototype.map.call(ts.querySelectorAll(".nav-link"), function (a) { return a.textContent.trim(); })
      .filter(function (t) { return t; }).join("/");
    function label() { sum.textContent = (group.open ? "Hide" : "Show") + " the Code" + (langs ? " in " + langs : ""); }
    group.addEventListener("toggle", label); label();
    ts.parentNode.insertBefore(group, ts);
    group.appendChild(ts);

    // results go below the fold, one block per language
    var area = document.createElement("div"); area.className = "rm1-code-out";
    var any = false;
    ts.querySelectorAll(".tab-pane").forEach(function (pane) {
      var link = ts.querySelector('[data-bs-target="#' + pane.id + '"]');
      var lang = link ? link.textContent.trim() : "";
      var outs = pane.querySelectorAll(OUT);
      if (!outs.length) return;
      var box = document.createElement("div"); box.dataset.lang = lang;
      outs.forEach(function (o) { if (!o.parentElement.closest(OUT)) box.appendChild(o); });
      area.appendChild(box); any = true;
    });
    if (any) { group.insertAdjacentElement("afterend", area); areas.push({ ts: ts, area: area }); }
  });
  function sync() {
    areas.forEach(function (a) {
      var act = a.ts.querySelector(".nav-link.active");
      var lang = act ? act.textContent.trim() : "";
      var boxes = a.area.querySelectorAll(":scope > div");
      var has = Array.prototype.some.call(boxes, function (b) { return b.dataset.lang === lang; });
      // show the selected language's results; if it has none (e.g. Stata output
      // not rendered), show the first language's results instead
      boxes.forEach(function (b, i) { b.hidden = has ? b.dataset.lang !== lang : i !== 0; });
    });
  }
  // single folded chunks outside tabs: "Show the Code in R" (or Stata)
  document.querySelectorAll("details.code-fold:not(.rm1-code-group)").forEach(function (d) {
    var sm = d.querySelector(":scope > summary"), pre = d.querySelector("pre.sourceCode");
    if (!sm || !pre) return;
    var lang = pre.classList.contains("stata") ? "Stata" : pre.classList.contains("r") ? "R" : "";
    if (!lang) return;
    function lab() { sm.textContent = (d.open ? "Hide" : "Show") + " the Code in " + lang; }
    d.addEventListener("toggle", lab); lab();
  });
  document.addEventListener("shown.bs.tab", sync);
  sync();
  setTimeout(sync, 300);   // after Quarto restores the remembered R/Stata choice
});
// "Download the notes (PDF)": pages with a PDF version list it under Other
// Formats beside the table of contents (hidden on small screens); repeat it as
// a button under the page title so it is always visible.
document.addEventListener("DOMContentLoaded", function () {
  // (module 1 sub-pages link to the module's PDF through other-links)
  var a = document.querySelector('.quarto-alternate-formats a[href$=".pdf"]') ||
          document.querySelector('.quarto-other-links a[href$=".pdf"]');
  var title = document.querySelector("#title-block-header .quarto-title");
  if (!a) return;
  a.innerHTML = '<i class="bi bi-file-earmark-pdf"></i>Download the notes (PDF)';
  if (!title) return;
  var btn = document.createElement("a");
  btn.className = "rm1-pdf-btn"; btn.href = a.getAttribute("href");
  // saved as e.g. RM1-01-simple-linear-regression.pdf rather than index.pdf
  var dir = new URL(a.href).pathname.split("/").filter(Boolean).slice(-2, -1)[0] || "notes";
  btn.setAttribute("download", "RM1-" + dir + ".pdf");
  btn.innerHTML = '<i class="bi bi-file-earmark-pdf" aria-hidden="true"></i> Download the notes (PDF)';
  title.insertAdjacentElement("afterend", btn);
});
</script>
<script>
// Readings: a ::: {.reading-popup data-title="..."} div holds the original
// description of a reading (from the old book chapters). It is moved into a
// Bootstrap pop-up, and a "More about this reading" button is added to the
// last reading box (.reading) before it.
document.addEventListener("DOMContentLoaded", function () {
  var boxes = Array.prototype.slice.call(document.querySelectorAll(".reading"));
  document.querySelectorAll(".reading-popup").forEach(function (pop, n) {
    var box = null;
    boxes.forEach(function (b) {
      if (b.compareDocumentPosition(pop) & Node.DOCUMENT_POSITION_FOLLOWING) box = b;
    });
    if (!box) return;
    var id = "reading-popup-" + (n + 1);
    var modal = document.createElement("div");
    modal.className = "modal fade ds-modal";
    modal.id = id;
    modal.tabIndex = -1;
    modal.setAttribute("aria-labelledby", id + "-title");
    modal.setAttribute("aria-hidden", "true");
    modal.innerHTML = '<div class="modal-dialog modal-dialog-scrollable"><div class="modal-content">' +
      '<div class="modal-header"><h2 class="modal-title" id="' + id + '-title"></h2>' +
      '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
      '<div class="modal-body"></div></div></div>';
    modal.querySelector(".modal-title").textContent = pop.dataset.title || "About this reading";
    modal.querySelector(".modal-body").appendChild(pop);
    document.body.appendChild(modal);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "popup-link";
    btn.setAttribute("data-bs-toggle", "modal");
    btn.setAttribute("data-bs-target", "#" + id);
    btn.textContent = "More about this reading";
    var p = document.createElement("p");
    p.appendChild(btn);
    box.appendChild(p);
  });
});
</script>
<script>
// Clickable plot galleries (module 3.4 diagnostic plots): each
// ::: {.diag-item data-popup="ID"} thumbnail opens the ::: {#ID .diag-popup}
// div in a Bootstrap pop-up. The popup's [..]{.diag-pop-title} line becomes the
// pop-up title. In the PDF the .diag-popup divs are printed in place.
document.addEventListener("DOMContentLoaded", function () {
  function unwrapLightbox(root) {
    root.querySelectorAll("a.lightbox").forEach(function (a) {
      while (a.firstChild) a.parentNode.insertBefore(a.firstChild, a);
      a.remove();
    });
  }
  document.querySelectorAll(".diag-popup[id]").forEach(function (pop) {
    var id = pop.id + "-modal";
    var t = pop.querySelector(".diag-pop-title");
    var title = t ? t.textContent.trim() : "";
    if (t) { var tp = t.closest("p"); (tp && pop.contains(tp) ? tp : t).remove(); }
    unwrapLightbox(pop);
    var modal = document.createElement("div");
    modal.className = "modal fade ds-modal diag-modal";
    modal.id = id; modal.tabIndex = -1;
    modal.setAttribute("aria-labelledby", id + "-title");
    modal.setAttribute("aria-hidden", "true");
    modal.innerHTML = '<div class="modal-dialog modal-xl modal-dialog-scrollable"><div class="modal-content">' +
      '<div class="modal-header"><h2 class="modal-title" id="' + id + '-title"></h2>' +
      '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
      '<div class="modal-body"></div>' +
      '<div class="modal-footer"><button type="button" class="rm1-qc-close" data-bs-dismiss="modal">Back to the notes</button></div>' +
      '</div></div>';
    modal.querySelector(".modal-title").textContent = title;
    modal.querySelector(".modal-body").appendChild(pop);
    document.body.appendChild(modal);
  });
  document.querySelectorAll(".diag-item[data-popup]").forEach(function (it) {
    var m = document.getElementById(it.dataset.popup + "-modal");
    if (!m) return;
    unwrapLightbox(it);
    it.setAttribute("role", "button");
    it.tabIndex = 0;
    it.setAttribute("data-bs-toggle", "modal");
    it.setAttribute("data-bs-target", "#" + m.id);
    it.setAttribute("aria-label", "Open a larger, annotated version: " + it.textContent.trim());
    var badge = document.createElement("span");
    badge.className = "diag-badge";
    badge.innerHTML = '<i class="bi bi-zoom-in" aria-hidden="true"></i> Click for detail';
    var img = it.querySelector("img");
    var holder = img ? (img.closest(".cell-output-display, figure, p") || img.parentNode) : it;
    holder.classList.add("diag-thumb");
    holder.appendChild(badge);
    it.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); bootstrap.Modal.getOrCreateInstance(m).show(); }
    });
  });
});
</script>
