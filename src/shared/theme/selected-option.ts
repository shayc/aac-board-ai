import type { Theme } from "@mui/material/styles";

export function selectedOptionStyle(theme: Theme) {
  const { primary, text } = theme.vars.palette;
  const accent = theme.colorSchemes.dark?.palette.primary.main ?? primary.main;

  return {
    fontWeight: 600,
    color: `color-mix(in srgb, ${primary.main} 85%, ${text.primary})`,
    backgroundColor: theme.alpha(accent, 0.34),
    ...theme.applyStyles("dark", {
      backgroundColor: theme.alpha(accent, 0.22),
    }),
  };
}
