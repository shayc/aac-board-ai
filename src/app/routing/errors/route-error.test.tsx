import { expectConsoleWarning } from "@shared/testing/expect-console-warning";
import { expectReportedErrors } from "@shared/testing/expect-reported-errors";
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
    expectReportedErrors(loaderError);
    const warn = vi.spyOn(console, "warn");

    const screen = await renderWithRoute({
      loader: () => {
        throw loaderError;
      },
    });

    await expect
      .element(screen.getByText("Couldn't load this page"))
      .toBeVisible();
    expect(warn).not.toHaveBeenCalled();
  });

  test("reports route render errors and logs the component stack", async () => {
    const renderError = new Error("boom");
    expectReportedErrors(renderError);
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
  });

  test("does not report an error the page explains", async () => {
    expectReportedErrors();

    const screen = await renderWithRoute({
      loader: () => {
        throw routeErrorResponse(ROUTE_ERROR_CODES.boardNotFound);
      },
    });

    await expect.element(screen.getByText("Board not found")).toBeVisible();
  });
});
