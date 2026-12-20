import Stack from "@mui/material/Stack";
import { type ReactNode, useState } from "react";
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
  const [isRowReserved, setIsRowReserved] = useState(suggestions.isAvailable);
  const hasText = messageText.trim() !== "";

  // A late availability result must not move tiles while someone is composing.
  if (!hasText && isRowReserved !== suggestions.isAvailable) {
    setIsRowReserved(suggestions.isAvailable);
  }

  if (!hasText || !suggestions.isAvailable) {
    if (!isRowReserved) {
      return fallback;
    }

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
