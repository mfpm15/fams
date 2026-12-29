// Dijalankan sebelum halaman digambar supaya tidak berkedip putih di kamar gelap.
(function () {
  var KEY = "fams.theme";
  function wanted() {
    var mode = "auto";
    try { mode = localStorage.getItem(KEY) || "auto"; } catch (e) { /* penyimpanan ditutup */ }
    if (mode === "light" || mode === "dark") return mode;
    if (mode === "night") {
      var h = new Date().getHours();
      return h >= 18 || h < 6 ? "dark" : "light";
    }
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function apply() {
    var t = wanted();
    document.documentElement.dataset.theme = t;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t === "dark" ? "#15141d" : "#faf3e7";
  }
  window.famsTheme = apply;
  apply();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
  setInterval(apply, 60000);
})();
