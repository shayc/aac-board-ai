import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { useStartSide } from "@shared/theme/rtl";
import { AddIcon, RemoveCircleIcon } from "@shared/ui/icons";
import { randomId } from "@shared/utils/random-id";
import { type MouseEvent, useLayoutEffect, useRef, useState } from "react";
import {
  type QuickPhrase,
  setQuickPhrases,
  useQuickPhrases,
} from "./quick-phrases-store";

interface Draft extends QuickPhrase {
  originalText?: string;
}

export function QuickPhraseSettings() {
  const phrases = useQuickPhrases();
  return <PhraseEditor key={phrases.language} {...phrases} />;
}

function PhraseEditor({
  language,
  rows,
  phrases,
}: ReturnType<typeof useQuickPhrases>) {
  const t = useTranslate();
  const startSide = useStartSide();
  const [draft, setDraft] = useState<Draft | null>(null);
  const section = useRef<HTMLDivElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const focusTarget = useRef<number | null>(null);

  useLayoutEffect(() => {
    const target = focusTarget.current;
    focusTarget.current = null;
    if (target !== null) {
      const input = section.current?.querySelectorAll("input")[target];
      (input ?? addButton.current)?.focus();
    }
  });

  const pending =
    draft && draft.originalText === undefined && !draft.text.trim()
      ? draft
      : null;
  const fields = pending ? [...rows, pending] : rows;

  function handleAdd() {
    focusTarget.current = rows.length;
    setDraft({ id: randomId(), text: "" });
  }

  function handleChange(row: QuickPhrase, index: number, text: string) {
    const { id } = row;
    const originalText = draft?.id === id ? draft.originalText : row.text;
    setDraft({ id, text, originalText });

    // A new blank field belongs only to the editor. Clearing a saved field
    // restores the default or the phrase from before this edit.
    const trimmed = text.trim();
    const saved = trimmed ? text : originalText;
    if (saved === undefined) {
      if (row !== pending) {
        setQuickPhrases(language, rows.toSpliced(index, 1));
      }
      return;
    }
    const fallback = phrases[index]?.defaultPhrase;
    const useDefault = fallback && (!trimmed || trimmed === fallback);
    const next = { id, text: useDefault ? "" : saved };
    setQuickPhrases(language, rows.toSpliced(index, 1, next));
  }

  function handleDelete(event: MouseEvent<HTMLButtonElement>, index: number) {
    if (
      index === fields.length - 1 ||
      event.currentTarget.matches(":focus-visible")
    ) {
      focusTarget.current = index;
    }
    setDraft(null);
    if (index < rows.length) {
      setQuickPhrases(language, rows.toSpliced(index, 1));
    }
  }

  const controls = fields.map((row, index) => {
    const deleteLabel = t(m.quickPhraseDelete, { number: index + 1 });
    return (
      <Stack key={row.id} direction="row" sx={{ alignItems: "center", gap: 1 }}>
        <TextField
          size="small"
          value={
            draft?.id === row.id ? draft.text : (phrases[index]?.phrase ?? "")
          }
          onChange={(event) => handleChange(row, index, event.target.value)}
          onBlur={() => {
            if (row !== pending) {
              setDraft(null);
            }
          }}
          slotProps={{
            htmlInput: {
              "aria-label": t(m.quickPhraseLabel, { number: index + 1 }),
              lang: phrases[index]?.language ?? language,
              dir: "auto",
            },
          }}
          fullWidth
        />
        <Tooltip title={deleteLabel} placement={startSide}>
          <IconButton
            aria-label={deleteLabel}
            onClick={(event) => handleDelete(event, index)}
            sx={{
              color: "text.secondary",
              "&:focus-visible": { color: "error.main" },
              "@media (hover: hover)": { "&:hover": { color: "error.main" } },
            }}
          >
            <RemoveCircleIcon />
          </IconButton>
        </Tooltip>
      </Stack>
    );
  });

  return (
    <Stack spacing={1.5} ref={section}>
      {fields.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          {t(m.quickPhrasesEmpty)}
        </Typography>
      )}
      {controls}
      <Button
        ref={addButton}
        startIcon={<AddIcon />}
        onClick={handleAdd}
        sx={{ alignSelf: "flex-start" }}
      >
        {t(m.quickPhraseAdd)}
      </Button>
    </Stack>
  );
}
