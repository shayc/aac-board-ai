import { AppProviders } from "@shared/providers/app-providers";
import type { ReactNode } from "react";
import { render } from "vitest-browser-react";

export function renderWithProviders(
  children: ReactNode,
  expectedRenderError?: Error,
) {
  return render(children, {
    wrapper: AppProviders,
    createRootOptions: expectedRenderError && {
      onCaughtError(error) {
        // The boundary also reports the expected error through reportError.
        if (error !== expectedRenderError) {
          console.error(error);
        }
      },
    },
  });
}
