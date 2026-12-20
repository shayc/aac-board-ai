import Stack from "@mui/material/Stack";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import type { ReactNode } from "react";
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

export function MessageSuggestions(props: MessageSuggestionsProps) {
  const { shouldSuggestSentences } = useSuggestionPreferences();
  const quickPhrases = <QuickPhraseBar onPhraseSelect={props.onPhraseSelect} />;

  return (
    <Stack {...scanLastGroupProps} direction="row" sx={{ minHeight: 48 }}>
      {shouldSuggestSentences && areSuggestionsSupported() ? (
        <ErrorBoundary fallback={quickPhrases}>
          <SentenceSuggestions {...props} fallback={quickPhrases} />
        </ErrorBoundary>
      ) : (
        quickPhrases
      )}
    </Stack>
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
