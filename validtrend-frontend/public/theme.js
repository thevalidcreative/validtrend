// Runs before the page is drawn, so the wrong theme never flashes.
(function () {
  var saved = null;
  try {
    saved = localStorage.getItem("theme");
  } catch {
    // Storage can be blocked. The system setting is used instead.
  }
  var dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
})();
