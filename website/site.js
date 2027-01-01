// Theme button and copy buttons. The page works without this file.
const root = document.documentElement;
const themeButton = document.querySelector("[data-theme-button]");
const label = () => themeButton.setAttribute("aria-label", root.dataset.theme === "dark" ? "Use light theme" : "Use dark theme");
label();
themeButton.hidden = false;
themeButton.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch { /* storage is off */ }
  label();
});

for (const button of document.querySelectorAll("[data-copy]")) {
  button.hidden = false;
  button.addEventListener("click", async () => {
    const code = button.parentElement.querySelector("code");
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied";
    } catch {
      getSelection().selectAllChildren(code);
      button.textContent = "Selected";
    }
    setTimeout(() => { button.textContent = "Copy"; }, 2000);
  });
}
