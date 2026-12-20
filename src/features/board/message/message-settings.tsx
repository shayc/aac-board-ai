import Stack from "@mui/material/Stack";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { SettingsSwitch } from "@shared/ui/settings-switch";
import {
  setMessageClearAfterPlayback,
  setMessageHighlightingEnabled,
  setMessageImagesVisible,
  setMessagePlayTiles,
  useMessagePreferences,
} from "./message-preferences-store";

export function MessageSettings() {
  const t = useTranslate();
  const {
    areImagesVisible,
    isHighlightingEnabled,
    shouldClearAfterPlayback,
    shouldPlayTiles,
  } = useMessagePreferences();

  return (
    <Stack spacing={2}>
      <SettingsSwitch
        label={t(m.messagePlayTiles)}
        checked={shouldPlayTiles}
        onChange={setMessagePlayTiles}
      />

      <SettingsSwitch
        label={t(m.messageImages)}
        checked={areImagesVisible}
        onChange={setMessageImagesVisible}
      />

      <SettingsSwitch
        label={t(m.messageHighlight)}
        checked={isHighlightingEnabled}
        onChange={setMessageHighlightingEnabled}
      />

      <SettingsSwitch
        label={t(m.messageClearAfterPlaying)}
        checked={shouldClearAfterPlayback}
        onChange={setMessageClearAfterPlayback}
      />
    </Stack>
  );
}
