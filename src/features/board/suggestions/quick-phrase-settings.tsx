import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { useRef } from "react";
import {
  restoreQuickPhrases,
  setQuickPhrase,
  useQuickPhrases,
} from "./quick-phrases-store";

export function QuickPhraseSettings() {
  const t = useTranslate();
  const phrases = useQuickPhrases();
  const firstInput = useRef<HTMLInputElement>(null);
  const hasCustomPhrases = phrases.some(
    ({ phrase, defaultPhrase }) => phrase !== defaultPhrase,
  );

  return (
    <Stack spacing={2}>
      {phrases.map(
        ({ id, customPhrase, defaultPhrase, phrase, language }, index) => (
          <TextField
            key={id}
            size="small"
            inputRef={index === 0 ? firstInput : undefined}
            placeholder={defaultPhrase}
            value={customPhrase ?? defaultPhrase}
            onChange={(event) => setQuickPhrase(id, event.target.value)}
            onBlur={() => {
              if (customPhrase !== undefined && phrase === defaultPhrase) {
                restoreQuickPhrases([id]);
              }
            }}
            slotProps={{
              htmlInput: {
                "aria-label": t(m.quickPhraseLabel, { number: index + 1 }),
                lang: language,
                dir: "auto",
              },
            }}
            fullWidth
          />
        ),
      )}
      {hasCustomPhrases && (
        <Button
          sx={{ alignSelf: "flex-start" }}
          onClick={(event) => {
            // Keep keyboard focus in the section when the button disappears.
            if (event.currentTarget.matches(":focus-visible")) {
              firstInput.current?.focus();
            }
            restoreQuickPhrases(phrases.map(({ id }) => id));
          }}
        >
          {t(m.quickPhrasesRestore)}
        </Button>
      )}
    </Stack>
  );
}
