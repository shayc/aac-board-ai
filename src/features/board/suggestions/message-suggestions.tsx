import Stack from "@mui/material/Stack";
import { m } from "@paraglide/messages.js";
import { resolveUILocale } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import type { ReactNode } from "react";
import { scanLastGroupProps } from "../scanning/scan-targets";
import { areSuggestionsSupported } from "./sources/suggestion-support";
import { SuggestionBar } from "./suggestion-bar";
import { useSuggestionPreferences } from "./suggestion-preferences-store";
import { useMessageSuggestions } from "./use-message-suggestions";

interface MessageSuggestionsProps {
  hasMessage: boolean;
  messageText: string;
  language: string;
  onRequestMessageFocus: () => void;
  onPhraseSelect: (phrase: string, language: string) => void;
}

interface AISuggestionsProps extends MessageSuggestionsProps {
  fallback: ReactNode;
}

export function MessageSuggestions(props: MessageSuggestionsProps) {
  const { shouldSuggestSentences } = useSuggestionPreferences();
  const t = useTranslate();

  if (!shouldSuggestSentences) {
    return null;
  }

  const defaults = (
    <SuggestionBar
      phrases={[
        t(m.suggestionHello),
        t(m.suggestionWait),
        t(m.suggestionThanks),
      ]}
      language={resolveUILocale(props.language)}
      onPhraseSelect={props.onPhraseSelect}
    />
  );

  // Reserve the row even without suggestions so tiles stay in place.
  return (
    <Stack {...scanLastGroupProps} direction="row" sx={{ height: 48 }}>
      {areSuggestionsSupported() ? (
        <ErrorBoundary fallback={defaults}>
          <AISuggestions {...props} fallback={defaults} />
        </ErrorBoundary>
      ) : (
        defaults
      )}
    </Stack>
  );
}

function AISuggestions({
  fallback,
  hasMessage,
  messageText,
  language,
  onRequestMessageFocus,
  onPhraseSelect,
}: AISuggestionsProps) {
  const suggestions = useMessageSuggestions({ messageText, language });

  if (!hasMessage || !suggestions.isAvailable) {
    return fallback;
  }

  if (!messageText.trim()) {
    return null;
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
