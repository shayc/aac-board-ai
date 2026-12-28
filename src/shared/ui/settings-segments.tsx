import FormControl from "@mui/material/FormControl";
import type { Theme } from "@mui/material/styles";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup, {
  toggleButtonGroupClasses,
} from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { type MouseEvent, type ReactNode, useId, useState } from "react";
import { CheckIcon } from "./icons";

interface SettingsSegmentsProps<Value extends string> {
  label: string;
  isHeading?: boolean;
  value: Value;
  onChange: (value: Value) => void;
  options: readonly { value: Value; label: string; icon?: ReactNode }[];
}

export function SettingsSegments<Value extends string>({
  label,
  isHeading = false,
  value,
  onChange,
  options,
}: SettingsSegmentsProps<Value>) {
  const labelId = useId();
  const [isStacked, setIsStacked] = useState(false);

  // MUI uses orientation for arrow keys as well as layout. Measure the label,
  // whose size is independent of the direction of the buttons below it.
  function measureLabel(label: HTMLElement | null) {
    if (!label) {
      return;
    }

    const observer = new ResizeObserver(() => {
      const fontSize = parseFloat(getComputedStyle(label).fontSize);
      setIsStacked(label.clientWidth < 13 * fontSize);
    });
    observer.observe(label);
    return () => observer.disconnect();
  }

  function handleChange(_event: MouseEvent, selected: Value | null) {
    // Pressing the active button reports null. One option must stay selected.
    if (selected !== null) {
      onChange(selected);
    }
  }

  return (
    <FormControl fullWidth>
      <Typography
        component={isHeading ? "h3" : "div"}
        variant={isHeading ? "subtitle2" : "body1"}
        ref={measureLabel}
        id={labelId}
        sx={
          isHeading ? { fontWeight: 600, color: "text.secondary" } : undefined
        }
      >
        {label}
      </Typography>

      <ToggleButtonGroup
        aria-labelledby={labelId}
        orientation={isStacked ? "vertical" : "horizontal"}
        value={value}
        exclusive
        fullWidth
        onChange={handleChange}
        sx={(theme) => ({
          mt: 1,
          gap: "2px",
          [`& .${toggleButtonGroupClasses.grouped}`]: settingsSegmentSx(
            theme,
            isStacked,
          ),
        })}
      >
        {options.map((option) => (
          <ToggleButton
            key={option.value}
            value={option.value}
            sx={{
              minWidth: 0,
              minHeight: 52,
              lineHeight: 1.2,
              hyphens: "auto",
              overflowWrap: "anywhere",
              gap: 0.5,
              ...(!option.icon && {
                typography: "body1",
                color: "text.primary",
              }),
              ...(isStacked
                ? { justifyContent: "flex-start", textAlign: "start", gap: 1.5 }
                : {
                    flex: 1,
                    flexDirection: option.icon ? "column" : "row",
                    px: 0.5,
                  }),
            }}
          >
            {value === option.value ? (
              <CheckIcon fontSize={option.icon ? "medium" : "small"} />
            ) : (
              option.icon
            )}
            {option.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </FormControl>
  );
}

function settingsSegmentSx(theme: Theme, isStacked: boolean) {
  const { primary, text } = theme.vars.palette;
  const accent = theme.colorSchemes.dark?.palette.primary.main ?? primary.main;

  return {
    m: 0,
    border: "1px solid transparent",
    borderRadius: "4px",
    "&:first-of-type": {
      borderRadius: isStacked ? "16px 16px 4px 4px" : "16px 4px 4px 16px",
    },
    "&:last-of-type": {
      borderRadius: isStacked ? "4px 4px 16px 16px" : "4px 16px 16px 4px",
    },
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
