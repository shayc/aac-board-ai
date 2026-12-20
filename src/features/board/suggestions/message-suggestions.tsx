import Stack from "@mui/material/Stack";
import type { ReactNode } from "react";
import { SuggestionBar } from "./suggestion-bar";
import { useMessageSuggestions } from "./use-message-suggestions";

interface MessageSuggestionsProps {
  fallback: ReactNode;
  messageText: string;
  language: string;
  onRequestMessageFocus: () => void;
  onPhraseSelect: (phrase: string, language: string) => void;
}

export function MessageSuggestions({
  fallback,
  messageText,
  language,
  onRequestMessageFocus,
  onPhraseSelect,
}: MessageSuggestionsProps) {
  const suggestions = useMessageSuggestions({ messageText, language });

  if (!suggestions.isAvailable) {
    return fallback;
  }

  if (!messageText.trim()) {
    // Reserve the suggestion height so the first tile press cannot shift the grid.
    return (
      <Stack direction="row" sx={{ minHeight: 48, minWidth: 0 }}>
        {fallback}
      </Stack>
    );
  }

  return (
    <SuggestionBar
      status={suggestions.status}
      phrases={suggestions.phrases}
      language={language}
      onEnable={(event) => {
        if (event.currentTarget.matches(":focus-visible")) {
          onRequestMessageFocus();
        }
        suggestions.enable();
      }}
      onPhraseSelect={onPhraseSelect}
    />
  );
}
