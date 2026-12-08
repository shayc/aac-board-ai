// Run before first paint to prevent a theme flash.
// The external file allows CSP to forbid inline scripts.
{
  let mode = "system";
  try {
    mode = localStorage.getItem("mui-mode") ?? "system";
  } catch {
    // Restricted storage falls back to the system color scheme.
  }

  const isDark =
    mode === "dark"
      ? true
      : mode === "light"
        ? false
        : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.add(isDark ? "dark" : "light");
}
