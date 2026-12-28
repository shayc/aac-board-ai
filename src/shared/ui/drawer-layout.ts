import type { Theme } from "@mui/material/styles";
import { shortScreen } from "@shared/theme/short-landscape";

// Below 15rem, the drawer has too little room for a title beside Back and
// Close, or for options side by side.
export const NARROW_DRAWER = "@container (width < 15rem)";

export const drawerMenuItemSx = {
  // MUI removes its 48px minimum at the sm breakpoint.
  minHeight: { sm: 48 },
  marginInline: 1,
} as const;

export const drawerListSx = {
  display: "grid",
  gap: "2px",
  hyphens: "auto",
} as const;

export function drawerSectionHeadingSx(theme: Theme) {
  return {
    color: "text.secondary",
    fontWeight: 600,
    mb: 1,
    [shortScreen(theme)]: { mb: 0.5 },
  };
}

export function drawerRowSx(theme: Theme) {
  return {
    minHeight: 56,
    [shortScreen(theme)]: { minHeight: 48 },
    bgcolor: "action.hover",
    borderRadius: "4px",
    "&:first-of-type": {
      borderTopLeftRadius: "16px",
      borderTopRightRadius: "16px",
    },
    "&:last-of-type": {
      borderBottomLeftRadius: "16px",
      borderBottomRightRadius: "16px",
    },
  };
}
