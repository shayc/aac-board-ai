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

  if (!messageText.trim() || !suggestions.isAvailable) {
    return fallback;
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
