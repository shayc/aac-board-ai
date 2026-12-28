import type { Theme } from "@mui/material/styles";

export const LANDSCAPE_RAIL_WIDTH = "clamp(64px, 9vw, 88px)";

export const LANDSCAPE_HEADER_SIDE_WIDTH = "clamp(56px, 25%, 204px)";

export const landscapeHeaderSx = {
  display: "grid",
  gridTemplateColumns: `${LANDSCAPE_RAIL_WIDTH} minmax(0, 1fr) ${LANDSCAPE_RAIL_WIDTH}`,
  alignItems: "center",
  gap: 1,
  "@media (width < 400px)": {
    gridTemplateColumns: "48px minmax(0, 1fr) 48px",
    gap: 0,
  },
} as const;

export function shortScreen(theme: Theme): string {
  return `@media (height < ${theme.breakpoints.values.sm}px)`;
}

export function shortLandscape(theme: Theme): string {
  return `${shortScreen(theme)} and (orientation: landscape)`;
}
