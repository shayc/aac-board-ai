import type { Theme } from "@mui/material/styles";
import { shortScreen } from "@shared/theme/short-landscape";

// Below 15rem, the drawer has too little room for a title beside Back and
// Close, or for options side by side.
export const NARROW_DRAWER = "@container (width < 15rem)";

export const drawerListSx = {
  display: "grid",
  gap: "2px",
  hyphens: "auto",
} as const;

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

export function selectedOptionSx(theme: Theme) {
  const { primary, text } = theme.vars.palette;
  const accent = theme.colorSchemes.dark?.palette.primary.main ?? primary.main;

  return {
    fontWeight: 600,
    color: `color-mix(in srgb, ${primary.main} 85%, ${text.primary})`,
    bgcolor: theme.alpha(accent, 0.34),
    ...theme.applyStyles("dark", { bgcolor: theme.alpha(accent, 0.22) }),
  };
}
