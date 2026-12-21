import { expectConsoleWarning } from "@shared/testing/expect-console-warning";
import { expectReportedErrors } from "@shared/testing/expect-reported-errors";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import type { ReactNode } from "react";
import { describe, expect, test } from "vitest";
import { ErrorBoundary } from "./error-boundary";

const partError = new Error("Part failed to render");

function BrokenPart(): ReactNode {
  throw partError;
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
    expectReportedErrors(partError);
    expectConsoleWarning(
      "ErrorBoundary caught a render error",
      expect.stringContaining("BrokenPart"),
    );
    const screen = await renderWithProviders(
      <>
        <p>Board</p>
        <ErrorBoundary fallback={null}>
          <BrokenPart />
        </ErrorBoundary>
      </>,
      partError,
    );

    await expect.element(screen.getByText("Board")).toBeVisible();
  });
});
