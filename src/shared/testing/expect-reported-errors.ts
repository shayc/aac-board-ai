import { expect, onTestFinished, vi } from "vitest";

export function expectReportedErrors(...expected: object[]): unknown[] {
  const reported: unknown[] = [];
  const logError = console.error;
  let pending: Error | undefined;

  // Vitest logs a plain Error immediately before our window listener runs.
  // Only the most recent call can be that duplicate.
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    if (pending) {
      logError(pending);
    }
    pending = undefined;
    const [error] = args;
    if (
      args.length === 1 &&
      error instanceof Error &&
      error.constructor === Error
    ) {
      pending = error;
    } else {
      logError(...args);
    }
  });

  function handleError(event: ErrorEvent) {
    reported.push(event.error);
    if (reported.length <= expected.length) {
      event.preventDefault();
      if (pending?.message === event.message) {
        pending = undefined;
      }
    }
  }

  window.addEventListener("error", handleError);
  onTestFinished(() => {
    window.removeEventListener("error", handleError);
    if (pending) {
      logError(pending);
    }
    expect(reported).toMatchObject(expected);
  });
  return reported;
}
