import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { setQuickPhrase, useQuickPhrases } from "./quick-phrases-store";

export function QuickPhraseSettings() {
  const t = useTranslate();
  const phrases = useQuickPhrases();

  return (
    <Stack spacing={2}>
      <Typography variant="body2">{t(m.quickPhrasesHelper)}</Typography>
      {phrases.map(({ id, customPhrase, defaultPhrase }, index) => (
        <TextField
          key={id}
          label={t(m.quickPhraseLabel, { number: index + 1 })}
          placeholder={defaultPhrase}
          value={customPhrase}
          onChange={(event) => setQuickPhrase(id, event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          fullWidth
        />
      ))}
    </Stack>
  );
}
