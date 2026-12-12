import {
  makeBoardsDBUnreadable,
  resetBoardsDB,
  seedBoardSets,
} from "@features/library/testing";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { collectReportedErrors } from "@shared/testing/collect-reported-errors";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { createMemoryRouter, Outlet } from "react-router";
import { RouterProvider } from "react-router/dom";
import { beforeEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { LibraryDrawer } from "./library-drawer";

describe("LibraryDrawer", () => {
  beforeEach(async () => {
    await resetBoardsDB();
  });

  async function renderOpenDrawer(onClose = vi.fn()) {
    const router = createMemoryRouter(
      [{ path: "/", element: <LibraryDrawer open onClose={onClose} /> }],
      { initialEntries: ["/"] },
    );

    return renderWithProviders(<RouterProvider router={router} />);
  }

  test("has no accessibility violations", async () => {
    const screen = await renderOpenDrawer();
    await expect
      .element(screen.getByText("Library", { exact: true }))
      .toBeInTheDocument();

    await expectNoA11yViolations(document.body);
  });

  test("shows the library title", async () => {
    const screen = await renderOpenDrawer();

    await expect
      .element(screen.getByText("Library", { exact: true }))
      .toBeInTheDocument();
  });

  test("closes via the close button", async () => {
    const onClose = vi.fn();
    const screen = await renderOpenDrawer(onClose);

    await screen.getByRole("button", { name: "Close library" }).click();

    expect(onClose).toHaveBeenCalledOnce();
  });

  test("navigates and keeps the drawer open when a board link is activated", async () => {
    await seedBoardSets([
      { id: "animals", rootBoardId: "root", name: "Animals" },
    ]);

    const onClose = vi.fn();
    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: <LibraryDrawer open onClose={onClose} />,
        },
        {
          path: "/sets/:boardSetId/boards/:boardId",
          element: <p>board page</p>,
        },
      ],
      { initialEntries: ["/"] },
    );

    const screen = await renderWithProviders(
      <RouterProvider router={router} />,
    );

    const link = screen.getByRole("link", { name: "Animals", exact: true });
    await expect
      .element(link)
      .toHaveAttribute("href", "/sets/animals/boards/root");

    link.element().focus();
    await userEvent.keyboard("{Enter}");

    await expect.element(screen.getByText("board page")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/sets/animals/boards/root");
    expect(onClose).not.toHaveBeenCalled();
  });

  test("marks the board set of the current route as active", async () => {
    await seedBoardSets([
      { id: "animals", rootBoardId: "root", name: "Animals" },
      { id: "food", rootBoardId: "root", name: "Food" },
    ]);

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <>
              <LibraryDrawer open onClose={vi.fn()} />
              <Outlet />
            </>
          ),
          children: [
            {
              path: "sets/:boardSetId/boards/:boardId",
              element: <p>board page</p>,
            },
          ],
        },
      ],
      { initialEntries: ["/sets/food/boards/root"] },
    );

    const screen = await renderWithProviders(
      <RouterProvider router={router} />,
    );

    await expect
      .element(screen.getByRole("link", { name: "Food", exact: true }))
      .toHaveAttribute("aria-current", "true");
    await expect
      .element(screen.getByRole("link", { name: "Animals", exact: true }))
      .not.toHaveAttribute("aria-current");
  });

  test("retries loading board sets when reopened after a storage error", async () => {
    const reportedErrors = collectReportedErrors();
    const restoreDB = await makeBoardsDBUnreadable();
    const syncChannel = new BroadcastChannel("board-sets-sync");
    onTestFinished(() => syncChannel.close());
    syncChannel.postMessage(undefined);

    await vi.waitFor(() => {
      expect(reportedErrors).toMatchObject([{ name: "VersionError" }]);
    });

    function renderDrawer(open: boolean) {
      const router = createMemoryRouter(
        [
          {
            path: "/",
            element: <LibraryDrawer open={open} onClose={vi.fn()} />,
          },
        ],
        { initialEntries: ["/"] },
      );

      return <RouterProvider router={router} />;
    }

    const screen = await renderWithProviders(renderDrawer(true));

    await expect
      .element(screen.getByText("Couldn't load library"))
      .toBeInTheDocument();

    await screen.rerender(renderDrawer(false));
    await restoreDB();
    await screen.rerender(renderDrawer(true));

    await expect
      .element(screen.getByRole("button", { name: "Import board files" }))
      .toBeInTheDocument();
  });
});
