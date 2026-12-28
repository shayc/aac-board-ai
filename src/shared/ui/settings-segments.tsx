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

  // Match MUI's arrow keys to the layout. Reserve room for the check on every
  // text option so changing the selection never moves the buttons.
  function measureOptions(group: HTMLDivElement | null) {
    if (!group) {
      return;
    }

    const labels = group.querySelectorAll<HTMLElement>("[data-segment-label]");
    const measure = () => {
      const fontSize = parseFloat(getComputedStyle(group).fontSize);
      const widest = Math.max(
        0,
        ...Array.from(labels, (label) => label.offsetWidth),
      );
      // Checkmark, gap and horizontal padding.
      const optionWidth = widest + 2.25 * fontSize;
      setIsStacked(
        group.clientWidth <
          Math.max(13 * fontSize, options.length * optionWidth),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(group);
    for (const label of labels) {
      observer.observe(label);
    }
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
        id={labelId}
        sx={
          isHeading ? { fontWeight: 600, color: "text.secondary" } : undefined
        }
      >
        {label}
      </Typography>

      <ToggleButtonGroup
        ref={measureOptions}
        aria-labelledby={labelId}
        orientation={isStacked ? "vertical" : "horizontal"}
        value={value}
        exclusive
        fullWidth
        onChange={handleChange}
        sx={(theme) => ({
          mt: 1,
          fontSize: isHeading
            ? theme.typography.subtitle2.fontSize
            : theme.typography.body1.fontSize,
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
                "& [data-segment-label]": {
                  fontWeight: 500,
                  flexShrink: isStacked ? 1 : 0,
                },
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
            {option.icon ? (
              option.label
            ) : (
              <span data-segment-label="">{option.label}</span>
            )}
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
