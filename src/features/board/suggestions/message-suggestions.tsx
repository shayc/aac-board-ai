import Stack from "@mui/material/Stack";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import type { ReactNode } from "react";
import { scanLastGroupProps } from "../scanning/scan-targets";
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

  if (!shouldSuggestSentences) {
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

  if (!suggestions.isAvailable) {
    return fallback;
  }

  if (!messageText.trim()) {
    // Reserve the row so the first tile press doesn't move the grid.
    return fallback ?? <PhraseRow />;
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
