// WebKit can scroll to a focused element after focus() returns. Wait through a paint.
export function waitForFocusScroll(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}
