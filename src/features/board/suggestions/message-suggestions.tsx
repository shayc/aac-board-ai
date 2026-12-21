import Stack from "@mui/material/Stack";
import { m } from "@paraglide/messages.js";
import { resolveUILocale } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import type { MouseEvent, ReactNode } from "react";
import { SUGGESTION_ROW_HEIGHT_PX } from "../board-control-sizes";
import {
  SCAN_OUTLINED_SELECTOR,
  scanLastGroupProps,
} from "../scanning/scan-targets";
import { areAISuggestionsSupported } from "./sources/suggestion-support";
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
  const { areSuggestionsVisible } = useSuggestionPreferences();
  const t = useTranslate();

  if (!areSuggestionsVisible) {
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
    <Stack
      {...scanLastGroupProps}
      direction="row"
      sx={{
        height: SUGGESTION_ROW_HEIGHT_PX,
        // On phones the outline extends into the grid's scroll area.
        zIndex: 1,
        // The scroller extends past both ends to leave room for item outlines.
        [`&${SCAN_OUTLINED_SELECTOR}`]: { overflow: "clip" },
      }}
    >
      {areAISuggestionsSupported() ? (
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

  function handleEnable(event: MouseEvent<HTMLButtonElement>) {
    if (event.currentTarget.matches(":focus-visible")) {
      onRequestMessageFocus();
    }
    suggestions.enable();
  }

  return (
    <SuggestionBar
      phrases={suggestions.phrases}
      language={language}
      ai={{ status: suggestions.status, onEnable: handleEnable }}
      onPhraseSelect={onPhraseSelect}
    />
  );
}
