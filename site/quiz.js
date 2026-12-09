<script>
document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll(".rm1-mcq input[type=radio]").forEach(function (r) {
    r.addEventListener("change", function () {
      var box = r.closest(".rm1-mcq");
      box.querySelectorAll(".rm1-quiz-opt").forEach(function (l) { l.classList.remove("correct", "wrong"); });
      r.closest(".rm1-quiz-opt").classList.add(r.value === "1" ? "correct" : "wrong");
    });
  });
  document.querySelectorAll(".rm1-num input").forEach(function (inp) {
    inp.addEventListener("input", function () {
      var v = parseFloat(inp.value), a = parseFloat(inp.dataset.answer), t = parseFloat(inp.dataset.tol);
      inp.classList.remove("correct", "wrong");
      if (inp.value.trim() === "" || isNaN(v)) return;
      inp.classList.add(Math.abs(v - a) <= t ? "correct" : "wrong");
    });
  });
});
</script>
