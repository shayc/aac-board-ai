import Stack from "@mui/material/Stack";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import { type ReactNode, useState } from "react";
import { scanLastGroupProps } from "../scanning/scan-targets";
import { useQuickPhrases } from "./quick-phrases-store";
import { areSuggestionsSupported } from "./sources/suggestion-support";
import { PhraseButtons, SuggestionBar } from "./suggestion-bar";
import { useSuggestionPreferences } from "./suggestion-preferences-store";
import { useMessageSuggestions } from "./use-message-suggestions";

interface MessageSuggestionsProps {
  messageText: string;
  language: string;
  onRequestMessageFocus: () => void;
  onQuickPhraseSelect: (phrase: string, language: string) => void;
  onSuggestionSelect: (phrase: string, language: string) => void;
}

interface SentenceSuggestionsProps extends MessageSuggestionsProps {
  fallback: ReactNode;
}

interface PhraseRowProps {
  children?: ReactNode;
}

export function MessageSuggestions(props: MessageSuggestionsProps) {
  const { shouldSuggestSentences } = useSuggestionPreferences();
  const { phrases } = useQuickPhrases();
  const quickPhrases =
    phrases.length > 0 ? (
      <PhraseRow>
        <PhraseButtons
          kind="quick-phrase"
          phrases={phrases}
          onPhraseSelect={props.onQuickPhraseSelect}
        />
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
  onSuggestionSelect,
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
        onPhraseSelect={onSuggestionSelect}
      />
    </PhraseRow>
  );
}

function PhraseRow({ children }: PhraseRowProps) {
  return (
    <Stack {...scanLastGroupProps} direction="row" sx={{ height: 48 }}>
      {children}
    </Stack>
  );
}
