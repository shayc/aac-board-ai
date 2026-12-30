import type { Theme } from "@mui/material/styles";

export const LANDSCAPE_RAIL_WIDTH = "clamp(64px, 9vw, 88px)";

// Reserve up to 224px between the picker and suggestions for a word, Undo and gaps.
export const LANDSCAPE_HEADER_SIDE_WIDTH =
  "clamp(48px, min(25%, 50% - 112px), 204px)";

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
