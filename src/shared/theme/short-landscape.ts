import type { Theme } from "@mui/material/styles";
import { safeAreaInset } from "./safe-area";

const LANDSCAPE_CONTAINER = "landscape";

// At 502px tall the regular landscape layout fits three rows and the overflow hint.
export const COMPACT_LANDSCAPE = `@container ${LANDSCAPE_CONTAINER} (max-width: 1024px) and (height < 502px)`;

export function shortLandscape(theme: Theme): string {
  const maxHeight = theme.breakpoints.values.sm - 0.05;

  return `@media (orientation: landscape) and (max-height:${maxHeight}px)`;
}

// Measure the space between physical cutouts, even when the board and UI differ in direction.
export function landscapeContainerSx(theme: Theme) {
  const isRTL = theme.direction === "rtl";

  return {
    [shortLandscape(theme)]: {
      container: `${LANDSCAPE_CONTAINER} / size`,
      marginInlineStart: safeAreaInset(isRTL ? "right" : "left"),
      marginInlineEnd: safeAreaInset(isRTL ? "left" : "right"),
    },
  };
}
