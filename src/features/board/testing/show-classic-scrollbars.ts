import { onTestFinished } from "vitest";

export function showClassicScrollbars() {
  const style = document.createElement("style");
  // WebKit ignores the scrollbar pseudo-element when a custom color is set.
  style.textContent = `
    * { scrollbar-color: auto; }
    ::-webkit-scrollbar { display: block; }
  `;
  document.head.append(style);
  onTestFinished(() => style.remove());
}
