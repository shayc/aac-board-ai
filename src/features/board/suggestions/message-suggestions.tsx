import Stack from "@mui/material/Stack";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import { type ReactNode, useState } from "react";
import { scanLastGroupProps } from "../scanning/scan-targets";
import { areSuggestionsSupported } from "./sources/suggestion-support";
import { QuickPhraseBar, SuggestionBar } from "./suggestion-bar";
import { useSuggestionPreferences } from "./suggestion-preferences-store";
import { useMessageSuggestions } from "./use-message-suggestions";

interface MessageSuggestionsProps {
  messageText: string;
  language: string;
  onRequestMessageFocus: () => void;
  onPhraseSelect: (phrase: string, language: string) => void;
}

interface SentenceSuggestionsProps extends MessageSuggestionsProps {
  fallback: ReactNode;
}

interface PhraseRowProps {
  children?: ReactNode;
}

export function MessageSuggestions(props: MessageSuggestionsProps) {
  const { areQuickPhrasesVisible, shouldSuggestSentences } =
    useSuggestionPreferences();
  const quickPhrases = areQuickPhrasesVisible ? (
    <PhraseRow>
      <QuickPhraseBar onPhraseSelect={props.onPhraseSelect} />
    </PhraseRow>
  ) : null;

  if (!shouldSuggestSentences || !areSuggestionsSupported()) {
    return quickPhrases;
  }

  return (
    <ErrorBoundary fallback={quickPhrases}>
      <SentenceSuggestions {...props} fallback={quickPhrases} />
    </ErrorBoundary>
  );
}

function SentenceSuggestions({
  fallback,
  messageText,
  language,
  onRequestMessageFocus,
  onPhraseSelect,
}: SentenceSuggestionsProps) {
  const suggestions = useMessageSuggestions({ messageText, language });
  const [isRowReserved, setIsRowReserved] = useState(suggestions.isAvailable);
  const hasText = messageText.trim() !== "";

  // A late availability check must not move the tiles mid-message.
  if (!hasText && isRowReserved !== suggestions.isAvailable) {
    setIsRowReserved(suggestions.isAvailable);
  }

  if (!hasText || !suggestions.isAvailable) {
    return fallback ?? (isRowReserved ? <PhraseRow /> : null);
  }

  return (
    <PhraseRow>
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
    </PhraseRow>
  );
}

function PhraseRow({ children }: PhraseRowProps) {
  return (
    <Stack {...scanLastGroupProps} direction="row" sx={{ minHeight: 48 }}>
      {children}
    </Stack>
  );
}
