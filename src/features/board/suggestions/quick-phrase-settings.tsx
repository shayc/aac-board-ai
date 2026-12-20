import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import {
  restoreQuickPhrases,
  setQuickPhrase,
  useQuickPhrases,
} from "./quick-phrases-store";

export function QuickPhraseSettings() {
  const t = useTranslate();
  const phrases = useQuickPhrases();

  return (
    <Stack spacing={2}>
      {phrases.map(({ id, customPhrase, defaultPhrase, language }, index) => (
        <TextField
          key={id}
          label={t(m.quickPhraseLabel, { number: index + 1 })}
          placeholder={defaultPhrase}
          value={customPhrase ?? defaultPhrase}
          onChange={(event) => setQuickPhrase(id, event.target.value)}
          onBlur={(event) => {
            if (!event.target.value.trim()) {
              restoreQuickPhrases([id]);
            }
          }}
          slotProps={{ htmlInput: { lang: language, dir: "auto" } }}
          fullWidth
        />
      ))}
      <Button
        sx={{ alignSelf: "flex-start" }}
        disabled={
          !phrases.some(({ customPhrase }) => customPhrase !== undefined)
        }
        onClick={() => restoreQuickPhrases(phrases.map(({ id }) => id))}
      >
        {t(m.quickPhrasesRestore)}
      </Button>
    </Stack>
  );
}
