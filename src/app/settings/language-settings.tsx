import { BoardTranslationNotice } from "@features/library";
import MenuItem from "@mui/material/MenuItem";
import { m } from "@paraglide/messages.js";
import { useCommunicationLanguage } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { drawerMenuItemSx } from "@shared/ui/drawer-layout";
import { SettingsSelect } from "@shared/ui/settings-select";
import { useLanguageOptions } from "./use-language-options";

export function LanguageSettings() {
  const t = useTranslate();
  const { language, setLanguage } = useCommunicationLanguage();
  const languageOptions = useLanguageOptions(language);

  return (
    <>
      <SettingsSelect
        label={t(m.languageLabel)}
        value={language}
        onChange={setLanguage}
      >
        {languageOptions.map(({ code, name }) => (
          <MenuItem key={code} value={code} sx={drawerMenuItemSx}>
            {name}
          </MenuItem>
        ))}
      </SettingsSelect>

      <BoardTranslationNotice />
    </>
  );
}
