import Button, { buttonClasses, type ButtonProps } from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import { svgIconClasses } from "@mui/material/SvgIcon";
import { mergeSx } from "@shared/ui/merge-sx";
import { BOARD_CONTROL_RADIUS } from "./board-control-sizes";

interface BoardControlButtonProps extends Omit<ButtonProps, "size"> {
  label: string;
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
  // Skip unavailable controls on Tab without dropping focus when one disables itself.
  const disabledClass = className
    ? `${className} ${buttonClasses.disabled}`
    : buttonClasses.disabled;
  // Keep the visible label in the accessible name in every translation.
  const name = props["aria-label"];
  const useShortName = !name?.toLowerCase().includes(label.toLowerCase());

  return (
    <Button
      {...props}
      aria-label={useShortName ? label : name}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : props.tabIndex}
      className={disabled ? disabledClass : className}
      size="large"
      color={color}
      variant={variant}
      disableElevation
      onClick={disabled ? undefined : onClick}
      sx={mergeSx(actionSx, sx)}
    >
      {children}
      <span>{label}</span>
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
    borderRadius: BOARD_CONTROL_RADIUS,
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
      fontSize: theme.typography.pxToRem(14),
      "& > span": { maxWidth: "100%" },
    },
    [theme.breakpoints.down("sm")]: { flex: "1 1 auto", width: "auto" },
  } as const;
}
