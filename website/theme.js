// Runs before the page is drawn, so the chosen theme never flashes.
let saved = null;
try { saved = localStorage.getItem("theme"); } catch { /* storage is off */ }
document.documentElement.dataset.theme = saved ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
