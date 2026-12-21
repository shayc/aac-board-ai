import type { ReactNode } from "react";
import { createMemoryRouter, type InitialEntry } from "react-router";
import { RouterProvider } from "react-router/dom";

export function withBoardRouter(
  element: ReactNode,
  initialEntries: InitialEntry[] = ["/"],
) {
  const router = createMemoryRouter([{ path: "*", element }], {
    initialEntries,
  });

  return <RouterProvider router={router} />;
}
