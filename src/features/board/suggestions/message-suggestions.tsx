import Stack from "@mui/material/Stack";
import { m } from "@paraglide/messages.js";
import { resolveUILocale } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import type { MouseEvent } from "react";
import { SUGGESTION_ROW_HEIGHT_PX } from "../board-control-sizes";
import {
  SCAN_HIGHLIGHTED_SELECTOR,
  scanLastGroupProps,
} from "../scanning/scan-targets";
import { SuggestionBar } from "./suggestion-bar";
import { useMessageSuggestions } from "./use-message-suggestions";

interface MessageSuggestionsProps extends SuggestionsProps {
  inline?: boolean;
  isCheckingSupport: boolean;
}

interface SuggestionsProps {
  hasMessage: boolean;
  messageText: string;
  language: string;
  onRequestMessageFocus: () => void;
  onPhraseSelect: (phrase: string, language: string) => void;
}

export function MessageSuggestions({
  inline = false,
  isCheckingSupport,
  ...suggestionsProps
}: MessageSuggestionsProps) {
  // Reserve the row even without suggestions so tiles stay in place.
  return (
    <Stack
      {...scanLastGroupProps}
      direction="row"
      sx={(theme) => ({
        height: SUGGESTION_ROW_HEIGHT_PX,
        ...(inline && { flex: 1, minWidth: 0 }),
        // The scroller extends past both ends to leave room for item outlines.
        [`&${SCAN_HIGHLIGHTED_SELECTOR}`]: {
          overflow: "clip",
          borderRadius: theme.vars.shape.borderRadiusFull,
        },
      })}
    >
      {!isCheckingSupport && (
        <ErrorBoundary fallback={null}>
          <Suggestions {...suggestionsProps} />
        </ErrorBoundary>
      )}
    </Stack>
  );
}

function Suggestions({
  hasMessage,
  messageText,
  language,
  onRequestMessageFocus,
  onPhraseSelect,
}: SuggestionsProps) {
  const t = useTranslate();
  const suggestions = useMessageSuggestions({ messageText, language });

  if (!hasMessage) {
    return (
      <SuggestionBar
        phrases={[
          t(m.suggestionHello),
          t(m.suggestionWait),
          t(m.suggestionThanks),
        ]}
        language={resolveUILocale(language)}
        onPhraseSelect={onPhraseSelect}
      />
    );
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
