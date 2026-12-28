import { useLatestAsync } from "@shared/hooks/use-latest-async";
import {
  areAISuggestionsSupported,
  checkSuggestionLanguageSupport,
  type SuggestionSupport,
} from "./sources/suggestion-support";

interface UseSuggestionSupportOptions {
  language: string;
  isEnabled?: boolean;
}

export function useSuggestionSupport({
  language,
  isEnabled = true,
}: UseSuggestionSupportOptions): SuggestionSupport {
  const isSupported = areAISuggestionsSupported();
  const languageCheck = useLatestAsync({
    deps: [language],
    run:
      isEnabled && isSupported
        ? () => checkSuggestionLanguageSupport(language)
        : undefined,
  });

  if (!isSupported) {
    return "device-unavailable";
  }
  if (languageCheck.isPending) {
    return "checking";
  }

  // A failed check proves nothing, and the engines offer their own retry.
  return languageCheck.value ?? "custom-instructions";
}
