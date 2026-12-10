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
