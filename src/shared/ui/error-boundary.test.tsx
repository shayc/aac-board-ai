import { collectReportedErrors } from "@shared/testing/collect-reported-errors";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import type { ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import { ErrorBoundary } from "./error-boundary";

function BrokenPart(): ReactNode {
  throw new Error("Part failed to render");
}

describe("ErrorBoundary", () => {
  test("renders its children when they render", async () => {
    const screen = await renderWithProviders(
      <ErrorBoundary fallback={<p>Fallback</p>}>
        <p>Working part</p>
      </ErrorBoundary>,
    );

    await expect.element(screen.getByText("Working part")).toBeVisible();
    await expect.element(screen.getByText("Fallback")).not.toBeInTheDocument();
  });

  test("replaces only the failed part, leaving the rest of the screen, and reports the error", async () => {
    const reportedErrors = collectReportedErrors();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const screen = await renderWithProviders(
      <>
        <p>Board</p>
        <ErrorBoundary name="suggestions" fallback={null}>
          <BrokenPart />
        </ErrorBoundary>
      </>,
    );

    await expect.element(screen.getByText("Board")).toBeVisible();
    expect(reportedErrors).toMatchObject([
      { message: "Part failed to render" },
    ]);
    expect(warn).toHaveBeenCalledWith(
      'UI boundary "suggestions" caught a render error',
      expect.stringContaining("BrokenPart"),
    );
  });
});
