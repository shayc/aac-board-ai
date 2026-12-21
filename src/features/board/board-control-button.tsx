import Button, { type ButtonProps } from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import { svgIconClasses } from "@mui/material/SvgIcon";
import { shortLandscape } from "@shared/theme/short-landscape";
import { focusableDisabledProps } from "@shared/ui/focusable-disabled";
import { mergeSx } from "@shared/ui/merge-sx";
import {
  CONTROL_SIZES,
  controlIconSx,
  NARROW_LANDSCAPE,
  narrowControlSx,
} from "./board-control-sizes";
import { MIN_CELL_WIDTH_PX } from "./grid/grid-layout";

const SHAPE_SX = {
  // A larger icon must not push a grid row off screen.
  pill: (theme: Theme) => ({
    width: MIN_CELL_WIDTH_PX,
    height: CONTROL_SIZES.pillHeight,
    py: 0,
    [`& .${svgIconClasses.root}`]: controlIconSx(theme),
  }),
  round: (theme: Theme) => ({
    flexShrink: 0,
    width: CONTROL_SIZES.regularDiameter,
    height: CONTROL_SIZES.regularDiameter,
    px: 0,
    [`& .${svgIconClasses.root}`]: controlIconSx(theme),
    [shortLandscape(theme)]: {
      width: CONTROL_SIZES.compactDiameter,
      height: CONTROL_SIZES.compactDiameter,
    },
    [NARROW_LANDSCAPE]: narrowControlSx,
  }),
};

export type BoardControlShape = keyof typeof SHAPE_SX;

interface BoardControlButtonProps extends Omit<
  ButtonProps,
  "size" | "variant"
> {
  shape?: BoardControlShape;
}

export function BoardControlButton({
  color = "inherit",
  disabled = false,
  shape = "pill",
  onClick,
  sx,
  ...props
}: BoardControlButtonProps) {
  return (
    <Button
      {...props}
      {...focusableDisabledProps(disabled, props.className)}
      size="large"
      color={color}
      variant="contained"
      onClick={disabled ? undefined : onClick}
      sx={mergeSx(SHAPE_SX[shape], sx)}
    />
  );
}
