import { useColorScheme } from "@mui/material/styles";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import {
  DarkModeIcon,
  DesktopWindowsIcon,
  LightModeIcon,
} from "@shared/ui/icons";
import { SettingsSegments } from "@shared/ui/settings-segments";

export function ThemeSettings() {
  const t = useTranslate();
  const { mode, setMode } = useColorScheme();

  if (!mode) {
    return null;
  }

  return (
    <SettingsSegments
      label={t(m.themeLabel)}
      isHeading
      value={mode}
      onChange={setMode}
      options={[
        {
          value: "system",
          label: t(m.themeSystem),
          icon: <DesktopWindowsIcon />,
        },
        { value: "light", label: t(m.themeLight), icon: <LightModeIcon /> },
        { value: "dark", label: t(m.themeDark), icon: <DarkModeIcon /> },
      ]}
    />
  );
}
