import type { Theme } from "@mui/material/styles";
import { shortLandscape } from "@shared/theme/short-landscape";

export const CONTROL_SIZES = {
  pillHeight: 56,
  compactDiameter: 64,
  regularDiameter: 80,
} as const;

// Set by the message bar, so its largest control cannot outgrow it.
export const CONTROL_SIZE_PROPERTY = "--control-size";
export const MESSAGE_CONTROL_SIZE = `var(${CONTROL_SIZE_PROPERTY}, ${CONTROL_SIZES.regularDiameter}px)`;

export function controlIconSx(theme: Theme) {
  return {
    fontSize: 40,
    [shortLandscape(theme)]: { fontSize: 32 },
  };
}
