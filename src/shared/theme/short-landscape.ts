import type { Theme } from "@mui/material/styles";

export const LANDSCAPE_CONTAINER = "landscape";

// At 502px tall the regular landscape layout fits three rows and the overflow hint.
export const COMPACT_LANDSCAPE = `@container ${LANDSCAPE_CONTAINER} (max-width: 1024px) and (height < 502px)`;

export function shortLandscape(theme: Theme): string {
  const maxHeight = theme.breakpoints.values.sm - 0.05;

  return `@media (orientation: landscape) and (max-height:${maxHeight}px)`;
}
