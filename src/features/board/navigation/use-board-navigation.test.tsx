import type { ReactNode } from "react";
import {
  type Location,
  MemoryRouter,
  type NavigateFunction,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";
import { describe, expect, test } from "vitest";
import { renderHook, type RenderHookResult } from "vitest-browser-react";
import {
  useBoardNavigation,
  type UseBoardNavigationReturn,
} from "./use-board-navigation";

const DEFAULT_PATH = "/sets/set-1/boards/board-1";

interface NavTestHook {
  nav: UseBoardNavigationReturn;
  location: Location;
  navigate: NavigateFunction;
}

interface SetupOptions {
  pathname?: string;
  hasRootBoard?: boolean;
}

function setup({
  pathname = DEFAULT_PATH,
  hasRootBoard = true,
}: SetupOptions = {}): Promise<RenderHookResult<NavTestHook, unknown>> {
  return renderHook(
    (): NavTestHook => ({
      nav: useBoardNavigation(hasRootBoard ? "root-1" : undefined),
      location: useLocation(),
      navigate: useNavigate(),
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[pathname]}>
          <Routes>
            <Route
              path="/sets/:boardSetId/boards/:boardId"
              element={<>{children}</>}
            />
          </Routes>
        </MemoryRouter>
      ),
    },
  );
}

describe("useBoardNavigation", () => {
  describe("canGoHome", () => {
    test("allows home navigation from another board when the root is known", async () => {
      const { result } = await setup();

      expect(result.current.nav.canGoHome).toBe(true);
    });

    test("blocks home navigation on the root board", async () => {
      const { result } = await setup({ pathname: "/sets/set-1/boards/root-1" });

      expect(result.current.nav.canGoHome).toBe(false);
    });

    test("blocks home navigation when the root board is unknown", async () => {
      const { result } = await setup({ hasRootBoard: false });

      expect(result.current.nav.canGoHome).toBe(false);
    });
  });

  describe("goToBoard", () => {
    test.each(["", "board-1"])(
      "ignores the board ID %j",
      async (targetBoardId) => {
        const { result, act } = await setup();
        const { key } = result.current.location;

        await act(() => result.current.nav.goToBoard(targetBoardId));

        expect(result.current.location.key).toBe(key);
      },
    );
  });

  describe("goBack", () => {
    test("retraces board visits one at a time and stops at the entry board", async () => {
      const { result, act } = await setup();

      await act(() => result.current.nav.goToBoard("board-2"));
      await act(() => result.current.nav.goToBoard("board-3"));
      await act(() => result.current.nav.goBack());

      expect(result.current.location.pathname).toBe(
        "/sets/set-1/boards/board-2",
      );
      expect(result.current.nav.canGoBack).toBe(true);

      await act(() => result.current.nav.goBack());

      expect(result.current.location.pathname).toBe(DEFAULT_PATH);
      expect(result.current.nav.canGoBack).toBe(false);
      expect(result.current.nav.canGoHome).toBe(true);
    });

    test("cannot return to a different board set", async () => {
      const { result, act } = await setup();
      const otherSet = "/sets/set-2/boards/board-1";
      await act(() => result.current.navigate(otherSet));

      expect(result.current.nav.canGoBack).toBe(false);
      await act(() => result.current.nav.goBack());
      expect(result.current.location.pathname).toBe(otherSet);
    });
  });

  describe("goHome", () => {
    test("opens the root board and replaces the current history entry", async () => {
      const { result, act } = await setup({
        pathname: "/sets/set-1/boards/board-2",
      });

      await act(() => result.current.nav.goToBoard("board-3"));

      expect(result.current.location.pathname).toBe(
        "/sets/set-1/boards/board-3",
      );

      await act(() => result.current.nav.goHome());

      expect(result.current.location.pathname).toBe(
        "/sets/set-1/boards/root-1",
      );
      expect(result.current.nav.canGoBack).toBe(false);

      await act(() => result.current.navigate(-1));

      expect(result.current.location.pathname).toBe(
        "/sets/set-1/boards/board-2",
      );
    });

    test("does nothing when the root board is unknown", async () => {
      const { result, act } = await setup({ hasRootBoard: false });

      await act(() => result.current.nav.goHome());

      expect(result.current.location.pathname).toBe(DEFAULT_PATH);
    });
  });
});
