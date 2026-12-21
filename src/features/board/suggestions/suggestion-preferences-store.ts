import { patchState, useExternalStore } from "@shared/stores/external-store";
import { createPersistedStore } from "@shared/stores/persisted-store";
import { isRecord } from "@shared/utils/is-record";
import { parseBoolean } from "@shared/utils/parse-boolean";

interface SuggestionPreferences {
  areSuggestionsVisible: boolean;
  customInstructions: string;
}

export function parseSuggestionPreferences(
  raw: unknown,
): SuggestionPreferences {
  const stored: Record<string, unknown> = isRecord(raw) ? raw : {};

  return {
    areSuggestionsVisible: parseBoolean(stored.areSuggestionsVisible, true),
    customInstructions:
      typeof stored.customInstructions === "string"
        ? stored.customInstructions
        : "",
  };
}

const suggestionPreferencesStore = createPersistedStore<SuggestionPreferences>(
  "suggestion-preferences",
  parseSuggestionPreferences,
);

export function setSuggestionsVisible(areSuggestionsVisible: boolean): void {
  patchState(suggestionPreferencesStore, { areSuggestionsVisible });
}

export function setSuggestionCustomInstructions(
  customInstructions: string,
): void {
  patchState(suggestionPreferencesStore, { customInstructions });
}

export function useSuggestionPreferences(): SuggestionPreferences {
  return useExternalStore(suggestionPreferencesStore);
}
