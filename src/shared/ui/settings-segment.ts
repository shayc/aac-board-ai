import type { Theme } from "@mui/material/styles";

export const stackedSegmentSx = {
  "&:first-child": { borderRadius: "16px 16px 4px 4px" },
  "&:last-child": { borderRadius: "4px 4px 16px 16px" },
};

export function settingsSegmentSx(theme: Theme) {
  const { primary, text } = theme.vars.palette;
  const accent = theme.colorSchemes.dark?.palette.primary.main ?? primary.main;

  return {
    m: 0,
    borderColor: "transparent",
    borderRadius: "4px",
    "&:first-child": { borderRadius: "16px 4px 4px 16px" },
    "&:last-child": { borderRadius: "4px 16px 16px 4px" },
    bgcolor: "action.hover",
    "@media (hover: hover)": {
      "&:hover": { bgcolor: "action.selected" },
    },
    '&[aria-pressed="true"]': {
      fontWeight: 600,
      color: `color-mix(in srgb, ${primary.main} 85%, ${text.primary})`,
      bgcolor: theme.alpha(accent, 0.34),
      ...theme.applyStyles("dark", { bgcolor: theme.alpha(accent, 0.22) }),
      "@media (hover: hover)": {
        "&:hover": {
          bgcolor: theme.alpha(accent, 0.43),
          ...theme.applyStyles("dark", { bgcolor: theme.alpha(accent, 0.29) }),
        },
      },
    },
    "@media (forced-colors: active)": { borderColor: "ButtonText" },
  };
}
