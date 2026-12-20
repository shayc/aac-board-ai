import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { AddIcon, RemoveCircleIcon } from "@shared/ui/icons";
import { SettingsSwitch } from "@shared/ui/settings-switch";
import { randomId } from "@shared/utils/random-id";
import { useLayoutEffect, useRef, useState } from "react";
import {
  type QuickPhrase,
  setQuickPhrases,
  useQuickPhrases,
} from "./quick-phrases-store";
import {
  setQuickPhrasesVisible,
  useSuggestionPreferences,
} from "./suggestion-preferences-store";

interface Draft extends QuickPhrase {
  originalText?: string;
}

type Undo =
  | { deleted: QuickPhrase; index: number }
  | { previous: QuickPhrase[] };

export function QuickPhraseSettings() {
  const t = useTranslate();
  const { areQuickPhrasesVisible } = useSuggestionPreferences();
  const phrases = useQuickPhrases();

  return (
    <Stack spacing={1.5}>
      <SettingsSwitch
        label={t(m.showQuickPhrases)}
        checked={areQuickPhrasesVisible}
        onChange={setQuickPhrasesVisible}
      />
      {areQuickPhrasesVisible && (
        <PhraseEditor key={phrases.language} {...phrases} />
      )}
    </Stack>
  );
}

function PhraseEditor({
  language,
  rows,
  phrases,
  defaultRows,
  hasCustomPhrases,
}: ReturnType<typeof useQuickPhrases>) {
  const t = useTranslate();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const section = useRef<HTMLDivElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const focusTarget = useRef<number | "undo" | null>(null);

  useLayoutEffect(() => {
    const target = focusTarget.current;
    focusTarget.current = null;
    if (target === "undo") {
      undoButton.current?.focus();
    } else if (target !== null) {
      const input = section.current?.querySelectorAll("input")[target];
      (input ?? addButton.current)?.focus();
    }
  });

  const pending =
    draft && draft.originalText === undefined && !draft.text.trim()
      ? draft
      : null;
  const fields = pending ? [...rows, pending] : rows;

  // Discard a conflicting undo permanently, even if another tab later
  // deletes the restored phrase again.
  const isUndoStale =
    undo &&
    ("deleted" in undo
      ? rows.some(({ id }) => id === undo.deleted.id)
      : rows !== defaultRows);
  if (isUndoStale) {
    setUndo(null);
  }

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

  function handleDelete(row: QuickPhrase, index: number) {
    setDraft(null);
    if (row === pending) {
      addButton.current?.focus();
      return;
    }
    focusTarget.current = "undo";
    setUndo({ deleted: row, index });
    setQuickPhrases(language, rows.toSpliced(index, 1));
  }

  function handleRestore() {
    focusTarget.current = "undo";
    setDraft(null);
    setUndo({ previous: rows });
    setQuickPhrases(language, defaultRows);
  }

  function handleUndo(action: Undo) {
    setDraft(null);
    setUndo(null);
    if ("deleted" in action) {
      focusTarget.current = action.index;
      setQuickPhrases(
        language,
        rows.toSpliced(action.index, 0, action.deleted),
      );
      return;
    }
    focusTarget.current = 0;
    setQuickPhrases(language, action.previous);
  }

  const controls = fields.map((row, index) => (
    <Stack
      key={row.id}
      direction="row"
      spacing={0.5}
      sx={{ alignItems: "center" }}
    >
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
      <IconButton
        aria-label={t(m.quickPhraseDelete, { number: index + 1 })}
        onClick={() => handleDelete(row, index)}
        sx={{
          p: 1.25,
          color: "text.secondary",
          "&:focus-visible": { color: "error.main" },
          "@media (hover: hover)": { "&:hover": { color: "error.main" } },
        }}
      >
        <RemoveCircleIcon />
      </IconButton>
    </Stack>
  ));

  const undoControl = undo && (
    <Button
      key="undo"
      ref={undoButton}
      onClick={() => handleUndo(undo)}
      sx={{ alignSelf: "flex-start" }}
    >
      {"deleted" in undo ? t(m.quickPhraseUndo) : t(m.quickPhrasesUndoRestore)}
    </Button>
  );

  // Put Undo where the phrase was so focusing it keeps nearby phrases in view.
  if (undo && "deleted" in undo && undoControl) {
    controls.splice(undo.index, 0, undoControl);
  }

  return (
    <Stack spacing={1.5} ref={section}>
      {fields.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          {t(m.quickPhrasesEmpty)}
        </Typography>
      )}
      {controls}
      <Stack
        direction="row"
        sx={{ flexWrap: "wrap", justifyContent: "space-between" }}
      >
        <Button ref={addButton} startIcon={<AddIcon />} onClick={handleAdd}>
          {t(m.quickPhraseAdd)}
        </Button>
        {hasCustomPhrases && (
          <Button color="inherit" onClick={handleRestore}>
            {t(m.quickPhrasesRestore)}
          </Button>
        )}
      </Stack>
      {undo && "previous" in undo && undoControl}
    </Stack>
  );
}
