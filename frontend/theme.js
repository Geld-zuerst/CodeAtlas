const themeStorageKey = "codeatlas-theme";
const root = document.documentElement;
const savedTheme = localStorage.getItem(themeStorageKey);

function applyTheme(theme) {
  root.dataset.theme = theme;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = theme === "dark" ? "#141b16" : "#f7f8f6";
}

function updateToggleLabel(toggle) {
  const targetTheme = root.dataset.theme === "dark" ? "light" : "dark";
  toggle.setAttribute("aria-label", `Pull lamp cord to switch to ${targetTheme} mode`);
  toggle.title = `Pull the lamp cord to switch to ${targetTheme} mode`;
}

applyTheme(savedTheme === "dark" ? "dark" : "light");

document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.querySelector(".lamp-toggle");
  if (!toggle) return;
  updateToggleLabel(toggle);

  toggle.addEventListener("click", () => {
    const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    localStorage.setItem(themeStorageKey, nextTheme);
    updateToggleLabel(toggle);
  });
});
