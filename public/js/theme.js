// Dijalankan sebelum halaman digambar supaya tidak berkedip putih di kamar gelap.
(function () {
  var KEY = "fams.theme", SIZE = { besar: "112.5%", jumbo: "125%" }, size = "normal";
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
  /** Warna tombol dan ukuran tulisan pilihan sendiri (halaman Atur tampilan). */
  function look() {
    var l = {}, root = document.documentElement;
    try { l = JSON.parse(localStorage.getItem("fams.look")) || {}; } catch (e) { /* rusak atau ditutup: pakai bawaan */ }
    root.dataset.color = /^[a-z]{3,8}$/.test(l.color) ? l.color : "malam";
    if ((l.size || "normal") !== size) root.style.fontSize = SIZE[size = l.size || "normal"] || "";
  }
  function apply() {
    var t = wanted();
    look();
    document.documentElement.dataset.theme = t;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t === "dark" ? "#15141d" : "#faf3e7";
  }
  window.famsTheme = apply;
  apply();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
  setInterval(apply, 60000);
})();
