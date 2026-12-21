import { setCommunicationLanguage } from "@shared/language/language-store";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { data } from "react-router";
import { RouterProvider } from "react-router/dom";
import { describe, expect, test, vi } from "vitest";
import { createErrorPageRouter } from "../testing/create-error-page-router";
import { ROUTE_ERROR_CODES, routeErrorResponse } from "./route-error";

function renderWithLoader(loader: () => unknown) {
  const router = createErrorPageRouter({ loader });

  return renderWithProviders(
    <>
      <button onClick={() => setCommunicationLanguage("he")}>
        switch-to-hebrew
      </button>
      <RouterProvider router={router} />
    </>,
  );
}

function throwDataResponse(errorData: unknown): never {
  throw data(errorData, { status: 404 });
}

describe("RouteErrorBoundary", () => {
  test("shows the generic title for a response without an error code", async () => {
    const screen = await renderWithLoader(() =>
      throwDataResponse("Error: internal router message"),
    );

    await expect
      .element(screen.getByText("Couldn't load this page"))
      .toBeVisible();
    await expect
      .element(screen.getByText("Error: internal router message"))
      .not.toBeInTheDocument();
  });

  test("shows a generic error with a link to the root route", async () => {
    const screen = await renderWithLoader(() => {
      throw new Error("boom");
    });

    await expect
      .element(
        screen.getByRole("heading", {
          level: 1,
          name: "Couldn't load this page",
        }),
      )
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Go home" }))
      .toHaveAttribute("href", "/");
  });

  test("retranslates a loader error that is already being displayed", async () => {
    const screen = await renderWithLoader(() => {
      throw routeErrorResponse(ROUTE_ERROR_CODES.boardNotFound);
    });

    await expect.element(screen.getByText("Board not found")).toBeVisible();
    expect(document.title).toBe("Board not found");

    await screen.getByRole("button", { name: "switch-to-hebrew" }).click();
    await expect.element(screen.getByText("הלוח לא נמצא")).toBeVisible();
    await vi.waitFor(() => expect(document.title).toBe("הלוח לא נמצא"));
  });

  test("distinguishes a missing board set from a missing board", async () => {
    const screen = await renderWithLoader(() => {
      throw routeErrorResponse(ROUTE_ERROR_CODES.boardSetNotFound);
    });

    await expect.element(screen.getByText("Board set not found")).toBeVisible();
    await expect
      .element(screen.getByText("Board not found"))
      .not.toBeInTheDocument();
  });

  test("explains when a board file could not be imported from a link", async () => {
    const screen = await renderWithLoader(() => {
      throw routeErrorResponse(ROUTE_ERROR_CODES.boardFileURLImportFailed);
    });

    await expect
      .element(
        screen.getByRole("heading", {
          name: "Couldn't import board file from link",
        }),
      )
      .toBeVisible();
  });
});
