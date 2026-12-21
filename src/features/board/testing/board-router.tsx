import type { ReactNode } from "react";
import { createMemoryRouter, type InitialEntry } from "react-router";
import { RouterProvider } from "react-router/dom";
import { onTestFinished } from "vitest";

export function withBoardRouter(
  element: ReactNode,
  initialEntries: InitialEntry[] = ["/"],
) {
  const router = createMemoryRouter([{ path: "*", element }], {
    initialEntries,
  });
  onTestFinished(() => router.dispose());

  return <RouterProvider router={router} />;
}
