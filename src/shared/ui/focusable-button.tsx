import Button, { buttonClasses, type ButtonProps } from "@mui/material/Button";

/** Leaves the Tab order while disabled, but keeps focus if it disables itself. */
export function FocusableButton({
  className,
  disabled = false,
  tabIndex,
  onClick,
  ...props
}: ButtonProps) {
  const disabledClass = className
    ? `${className} ${buttonClasses.disabled}`
    : buttonClasses.disabled;

  return (
    <Button
      {...props}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : tabIndex}
      className={disabled ? disabledClass : className}
      onClick={disabled ? undefined : onClick}
    />
  );
}
