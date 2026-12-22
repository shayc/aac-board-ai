import type { Theme } from "@mui/material/styles";
import { shortLandscape } from "@shared/theme/short-landscape";

export const CONTROL_SIZES = {
  pillHeight: 56,
  compactDiameter: 80,
  regularDiameter: 88,
} as const;

export const SUGGESTION_ROW_HEIGHT_PX = 48;

// Reduce the row margins before shrinking all controls to keep a full symbol in view.
export const TIGHT_LANDSCAPE_MARGINS =
  "@media (orientation: landscape) and (width < 488px)";
export const NARROW_LANDSCAPE =
  "@media (orientation: landscape) and (width < 440px)";
export const narrowControlSx = { width: 48, height: 48, minWidth: 48 };

// Leave room for the 6px scan outline and the bar's border on every side.
export const BACKSPACE_INSET_PX = 8;
export const MESSAGE_BAR_HEIGHT_PROPERTY = "--message-bar-height";
const MESSAGE_BAR_HEIGHT = `var(${MESSAGE_BAR_HEIGHT_PROPERTY}, ${CONTROL_SIZES.regularDiameter}px)`;
export const BACKSPACE_SIZE = `calc(${MESSAGE_BAR_HEIGHT} - ${2 * BACKSPACE_INSET_PX}px)`;

export const CONTROL_ICON_SIZE_PROPERTY = "--control-icon-size";

export function controlIconSx(theme: Theme) {
  return {
    fontSize: `var(${CONTROL_ICON_SIZE_PROPERTY}, 36px)`,
    [shortLandscape(theme)]: { fontSize: 32 },
  };
}
