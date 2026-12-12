import { collectReportedErrors } from "@shared/testing/collect-reported-errors";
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

function renderWithRoute(route: Pick<RouteObject, "loader" | "Component">) {
  const router = createErrorPageRouter(route);

  return renderWithProviders(
    <RouterProvider router={router} onError={reportRouteError} />,
  );
}

describe("reportRouteError", () => {
  test("reports an error a loader did not anticipate", async () => {
    const reportedErrors = collectReportedErrors();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const loaderError = new Error("boom");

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

  test("reports an error a route throws while rendering and logs its component stack", async () => {
    const reportedErrors = collectReportedErrors();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const renderError = new Error("boom");

    function BrokenRoute(): ReactNode {
      throw renderError;
    }

    const screen = await renderWithRoute({
      Component: BrokenRoute,
    });

    await expect
      .element(screen.getByText("Couldn't load this page"))
      .toBeVisible();
    expect(reportedErrors).toEqual([renderError]);
    expect(warn).toHaveBeenCalledWith(
      'Route "/" caught a render error',
      expect.stringContaining("BrokenRoute"),
    );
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
