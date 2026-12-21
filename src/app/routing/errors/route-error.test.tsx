import { collectReportedErrors } from "@shared/testing/collect-reported-errors";
import { expectConsoleWarning } from "@shared/testing/expect-console-warning";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import type { ReactNode } from "react";
import type { RouteObject } from "react-router";
import { RouterProvider } from "react-router/dom";
import { describe, expect, test, vi } from "vitest";
import { createErrorPageRouter } from "../testing/create-error-page-router";
import {
  reportRouteError,
  ROUTE_ERROR_CODES,
  routeErrorResponse,
} from "./route-error";

function renderWithRoute(
  route: Pick<RouteObject, "loader" | "Component">,
  expectedRenderError?: Error,
) {
  const router = createErrorPageRouter(route);

  return renderWithProviders(
    <RouterProvider router={router} onError={reportRouteError} />,
    expectedRenderError,
  );
}

describe("reportRouteError", () => {
  test("reports unexpected loader errors", async () => {
    const loaderError = new Error("boom");
    const reportedErrors = collectReportedErrors(loaderError);
    const warn = vi.spyOn(console, "warn");

    const screen = await renderWithRoute({
      loader: () => {
        throw loaderError;
      },
    });

    await expect
      .element(screen.getByText("Couldn't load this page"))
      .toBeVisible();
    expect(reportedErrors).toEqual([loaderError]);
    expect(warn).not.toHaveBeenCalled();
  });

  test("reports route render errors and logs the component stack", async () => {
    const renderError = new Error("boom");
    const reportedErrors = collectReportedErrors(renderError);
    expectConsoleWarning(
      'Route "/" caught a render error',
      expect.stringContaining("BrokenRoute"),
    );

    function BrokenRoute(): ReactNode {
      throw renderError;
    }

    const screen = await renderWithRoute(
      { Component: BrokenRoute },
      renderError,
    );

    await expect
      .element(screen.getByText("Couldn't load this page"))
      .toBeVisible();
    expect(reportedErrors).toEqual([renderError]);
  });

  test("does not report an error the page explains", async () => {
    const reportedErrors = collectReportedErrors();

    const screen = await renderWithRoute({
      loader: () => {
        throw routeErrorResponse(ROUTE_ERROR_CODES.boardNotFound);
      },
    });

    await expect.element(screen.getByText("Board not found")).toBeVisible();
    expect(reportedErrors).toEqual([]);
  });
});
