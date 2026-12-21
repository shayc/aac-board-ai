import Stack from "@mui/material/Stack";
import { m } from "@paraglide/messages.js";
import { resolveUILocale } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import type { MouseEvent } from "react";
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

export function MessageSuggestions(props: MessageSuggestionsProps) {
  const { shouldSuggestSentences } = useSuggestionPreferences();
  const t = useTranslate();

  // Reserve the row even without suggestions so tiles stay in place.
  return (
    <Stack {...scanLastGroupProps} direction="row" sx={{ height: 48 }}>
      {!props.hasMessage && (
        <SuggestionBar
          phrases={[
            t(m.suggestionHello),
            t(m.suggestionWait),
            t(m.suggestionThanks),
          ]}
          language={resolveUILocale(props.language)}
          onPhraseSelect={props.onPhraseSelect}
        />
      )}
      {shouldSuggestSentences && areSuggestionsSupported() && (
        <ErrorBoundary fallback={null}>
          <SentenceSuggestions {...props} />
        </ErrorBoundary>
      )}
    </Stack>
  );
}

function SentenceSuggestions({
  messageText,
  language,
  onRequestMessageFocus,
  onPhraseSelect,
}: MessageSuggestionsProps) {
  // Keep the AI sessions alive across messages, even while showing defaults.
  const { status, phrases, enable } = useMessageSuggestions({
    messageText,
    language,
  });

  if (!messageText.trim()) {
    return null;
  }

  function handleEnable(event: MouseEvent<HTMLButtonElement>) {
    if (event.currentTarget.matches(":focus-visible")) {
      onRequestMessageFocus();
    }
    enable();
  }

  return (
    <SuggestionBar
      phrases={phrases}
      language={language}
      onPhraseSelect={onPhraseSelect}
      ai={{ status, onEnable: handleEnable }}
    />
  );
}
