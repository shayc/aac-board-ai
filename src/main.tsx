import { AppRouter } from "@app/routing/app-router";
import { AppProviders } from "@shared/providers/app-providers";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found");
}

// ErrorBoundary and RouterProvider's onError already report caught render
// errors via reportError; suppress React's default duplicate console.error.
createRoot(rootElement, {
  onCaughtError: () => undefined,
}).render(
  <StrictMode>
    <AppProviders>
      <AppRouter />
    </AppProviders>
  </StrictMode>,
);
