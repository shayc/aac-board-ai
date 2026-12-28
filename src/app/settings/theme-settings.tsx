import FormControl from "@mui/material/FormControl";
import { useColorScheme } from "@mui/material/styles";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup, {
  toggleButtonGroupClasses,
} from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import {
  CheckIcon,
  DarkModeIcon,
  DesktopWindowsIcon,
  LightModeIcon,
} from "@shared/ui/icons";
import {
  settingsSegmentSx,
  stackedSegmentSx,
} from "@shared/ui/settings-segment";
import { type MouseEvent, useId, useState } from "react";

const THEME_OPTIONS = [
  { value: "system", message: m.themeSystem, Icon: DesktopWindowsIcon },
  { value: "light", message: m.themeLight, Icon: LightModeIcon },
  { value: "dark", message: m.themeDark, Icon: DarkModeIcon },
] as const;

type ThemeMode = (typeof THEME_OPTIONS)[number]["value"];

export function ThemeSettings() {
  const t = useTranslate();
  const labelId = useId();
  const { mode, setMode } = useColorScheme();
  const [isStacked, setIsStacked] = useState(false);

  // MUI uses orientation for arrow keys as well as layout. Measure the label,
  // whose size is independent of the direction of the buttons below it.
  function measureLabel(label: HTMLHeadingElement | null) {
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

  if (!mode) {
    return null;
  }

  function handleChange(_event: MouseEvent, selected: ThemeMode | null) {
    // Pressing the active button reports null; a theme must stay selected.
    if (selected) {
      setMode(selected);
    }
  }

  return (
    <FormControl fullWidth>
      <Typography
        component="h3"
        variant="subtitle2"
        ref={measureLabel}
        id={labelId}
        sx={{ fontWeight: 600, color: "text.secondary" }}
      >
        {t(m.themeLabel)}
      </Typography>

      <ToggleButtonGroup
        aria-labelledby={labelId}
        orientation={isStacked ? "vertical" : "horizontal"}
        value={mode}
        exclusive
        fullWidth
        onChange={handleChange}
        sx={(theme) => ({
          mt: 1,
          gap: "2px",
          [`& .${toggleButtonGroupClasses.grouped}`]: {
            ...settingsSegmentSx(theme),
            ...(isStacked && stackedSegmentSx),
          },
        })}
      >
        {THEME_OPTIONS.map(({ value, message, Icon }) => (
          <ToggleButton
            key={value}
            value={value}
            sx={{
              minWidth: 0,
              lineHeight: 1.2,
              hyphens: "auto",
              ...(isStacked
                ? { justifyContent: "flex-start", textAlign: "start", gap: 1.5 }
                : { flex: 1, flexDirection: "column", gap: 0.5, px: 0.5 }),
            }}
          >
            {mode === value ? <CheckIcon /> : <Icon />}
            {t(message)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </FormControl>
  );
}
