import type { Theme } from "@mui/material/styles";
import { shortLandscape } from "@shared/theme/short-landscape";

export const CONTROL_SIZES = {
  pillHeight: 56,
  compactDiameter: 64,
  regularDiameter: 80,
} as const;

export const SUGGESTION_ROW_HEIGHT_PX = 48;

// Keep room for a symbol when all four controls share the message row.
export const NARROW_LANDSCAPE =
  "@media (orientation: landscape) and (width < 440px)";
export const narrowControlSx = { width: 48, height: 48, minWidth: 48 };

// Set by the message bar, so its largest control cannot outgrow it.
export const CONTROL_SIZE_PROPERTY = "--control-size";
export const MESSAGE_CONTROL_SIZE = `var(${CONTROL_SIZE_PROPERTY}, ${CONTROL_SIZES.regularDiameter}px)`;

export const CONTROL_ICON_SIZE_PROPERTY = "--control-icon-size";

export function controlIconSx(theme: Theme) {
  return {
    fontSize: `var(${CONTROL_ICON_SIZE_PROPERTY}, 36px)`,
    [shortLandscape(theme)]: { fontSize: 32 },
  };
}
