import { onTestFinished, vi } from "vitest";

type ExpectedError = { name: string; message?: string };

export function collectReportedErrors(
  ...expectedErrors: ExpectedError[]
): unknown[] {
  const reportedErrors: unknown[] = [];
  const expectedMessages: string[] = [];

  function handleError(event: ErrorEvent) {
    const error: unknown = event.error;
    if (event.target !== window) {
      return;
    }

    const expected = expectedErrors[reportedErrors.length];
    reportedErrors.push(error);
    if (
      expected &&
      (error instanceof Error || error instanceof DOMException) &&
      error.name === expected.name &&
      (expected.message === undefined || error.message === expected.message)
    ) {
      event.preventDefault();
      expectedMessages.push(event.message);
    }
  }

  // Vitest logs a new Error(event.message) before our listener runs. Wait
  // for dispatch to finish and skip only one matching log per expected report.
  const logError = console.error;
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    const [error] = args;
    if (args.length !== 1 || !(error instanceof Error)) {
      logError(...args);
      return;
    }
    queueMicrotask(() => {
      const index = expectedMessages.indexOf(error.message);
      if (index === -1) {
        logError(error);
      } else {
        expectedMessages.splice(index, 1);
      }
    });
  });

  window.addEventListener("error", handleError);
  onTestFinished(() => window.removeEventListener("error", handleError));
  return reportedErrors;
}
