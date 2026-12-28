import { useLatestAsync } from "@shared/hooks/use-latest-async";
import {
  areAISuggestionsSupported,
  checkSuggestionLanguageSupport,
  type SuggestionLanguageSupport,
} from "./sources/suggestion-support";

interface UseSuggestionSupportOptions {
  language: string;
  isEnabled?: boolean;
}

interface UseSuggestionSupportReturn {
  /** Undefined until the check settles, if it fails, or while disabled. */
  support: SuggestionLanguageSupport | undefined;
  isChecking: boolean;
  /** Stays true while the check is pending or failed, so only a known gap hides the feature. */
  canSuggest: boolean;
}

export function useSuggestionSupport({
  language,
  isEnabled = true,
}: UseSuggestionSupportOptions): UseSuggestionSupportReturn {
  const isSupported = areAISuggestionsSupported();
  const languageCheck = useLatestAsync({
    deps: [language],
    run:
      isEnabled && isSupported
        ? () => checkSuggestionLanguageSupport(language)
        : undefined,
  });
  const support = isSupported ? languageCheck.value : "device-unavailable";

  return {
    support,
    isChecking: languageCheck.isPending,
    canSuggest:
      support !== "device-unavailable" && support !== "language-unavailable",
  };
}
