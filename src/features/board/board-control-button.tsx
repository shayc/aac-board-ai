import Button, { buttonClasses, type ButtonProps } from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import { svgIconClasses } from "@mui/material/SvgIcon";
import { mergeSx } from "@shared/ui/merge-sx";
import {
  COMPACT_ROW_HEIGHT_PX,
  NARROW_LANDSCAPE,
  NARROW_TABLET,
  narrowControlSx,
} from "./board-control-sizes";

const compactSx = {
  p: 0,
  flexShrink: 0,
  width: COMPACT_ROW_HEIGHT_PX,
  height: COMPACT_ROW_HEIGHT_PX,
  [`& .${svgIconClasses.root}`]: { fontSize: 32 },
  [NARROW_LANDSCAPE]: narrowControlSx,
} as const;

interface BoardControlButtonProps extends Omit<ButtonProps, "size"> {
  label?: string;
}

export function BoardControlButton({
  className,
  color = "inherit",
  variant = "text",
  disabled = false,
  label,
  children,
  onClick,
  sx,
  ...props
}: BoardControlButtonProps) {
  // A control that disables itself must retain keyboard focus.
  const disabledClass = className
    ? `${className} ${buttonClasses.disabled}`
    : buttonClasses.disabled;
  // A short translation can use different wording from the icon-only name.
  const name = props["aria-label"];
  const useShortName =
    label && !name?.toLowerCase().includes(label.toLowerCase());

  return (
    <Button
      {...props}
      aria-label={useShortName ? label : name}
      aria-disabled={disabled || undefined}
      className={disabled ? disabledClass : className}
      size="large"
      color={color}
      variant={variant}
      disableElevation={Boolean(label)}
      onClick={disabled ? undefined : onClick}
      sx={mergeSx(label ? actionSx : compactSx, sx)}
    >
      {children}
      {label && <span>{label}</span>}
    </Button>
  );
}

function actionSx(theme: Theme) {
  return {
    height: 56,
    minWidth: 96,
    maxWidth: 128,
    flexShrink: 0,
    p: 0,
    gap: 0.75,
    borderRadius: "16px",
    fontSize: theme.typography.pxToRem(15),
    fontWeight: 600,
    lineHeight: 1.3,
    "& > span": {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    },
    [`& .${svgIconClasses.root}`]: { fontSize: 28 },
    [`&.${buttonClasses.disabled}`]: {
      color: theme.vars.palette.text.disabled,
      "@media (forced-colors: active)": { color: "GrayText" },
    },
    [theme.breakpoints.down(980)]: {
      flexDirection: "column",
      gap: 0.25,
      width: 68,
      minWidth: 48,
      maxWidth: "none",
      fontSize: theme.typography.pxToRem(13),
      "& > span": { maxWidth: "100%" },
    },
    [NARROW_TABLET]: { width: "auto", maxWidth: 68 },
    [theme.breakpoints.down("sm")]: { flex: 1 },
  } as const;
}
