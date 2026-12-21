import { expect, onTestFinished, vi } from "vitest";

export function expectConsoleWarning(...args: unknown[]): void {
  const warn = vi
    .spyOn(console, "warn")
    .mockImplementationOnce(() => undefined);
  onTestFinished(() => {
    expect(warn).toHaveBeenCalledExactlyOnceWith(...args);
  });
}
