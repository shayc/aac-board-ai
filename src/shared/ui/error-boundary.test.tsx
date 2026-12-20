import { collectReportedErrors } from "@shared/testing/collect-reported-errors";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import type { ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import { ErrorBoundary } from "./error-boundary";

function BrokenPart(): ReactNode {
  throw new Error("Part failed to render");
}

describe("ErrorBoundary", () => {
  test("shows the child content without the error fallback", async () => {
    const screen = await renderWithProviders(
      <ErrorBoundary fallback={<p>Fallback</p>}>
        <p>Working part</p>
      </ErrorBoundary>,
    );

    await expect.element(screen.getByText("Working part")).toBeVisible();
    await expect.element(screen.getByText("Fallback")).not.toBeInTheDocument();
  });

  test("reports a render failure and keeps sibling content visible", async () => {
    const reportedErrors = collectReportedErrors();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const screen = await renderWithProviders(
      <>
        <p>Board</p>
        <ErrorBoundary fallback={null}>
          <BrokenPart />
        </ErrorBoundary>
      </>,
    );

    await expect.element(screen.getByText("Board")).toBeVisible();
    expect(reportedErrors).toMatchObject([
      { message: "Part failed to render" },
    ]);
    expect(warn).toHaveBeenCalledWith(
      "ErrorBoundary caught a render error",
      expect.stringContaining("BrokenPart"),
    );
  });
});
