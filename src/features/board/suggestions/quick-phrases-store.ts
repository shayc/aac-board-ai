import { m } from "@paraglide/messages.js";
import {
  resolveUILocale,
  useCommunicationLanguage,
} from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { patchState, useExternalStore } from "@shared/stores/external-store";
import { createPersistedStore } from "@shared/stores/persisted-store";
import { isRecord } from "@shared/utils/is-record";

const DEFAULT_PHRASES = [
  m.quickPhraseHello,
  m.quickPhraseWait,
  m.quickPhraseThanks,
];

function parseQuickPhrases(raw: unknown): Record<string, string> {
  if (!isRecord(raw)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(raw).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

const quickPhrasesStore = createPersistedStore(
  "quick-phrases",
  parseQuickPhrases,
);

export function setQuickPhrase(id: string, phrase: string) {
  patchState(quickPhrasesStore, { [id]: phrase });
}

export function restoreQuickPhrases(ids: string[]) {
  const next = { ...quickPhrasesStore.getSnapshot() };
  for (const id of ids) {
    delete next[id];
  }
  quickPhrasesStore.setState(next);
}

export function useQuickPhrases() {
  const t = useTranslate();
  const { language } = useCommunicationLanguage();
  const overrides = useExternalStore(quickPhrasesStore);

  return DEFAULT_PHRASES.map((message, index) => {
    const id = `${language}-${index}`;
    const defaultPhrase = t(message);
    const customPhrase = overrides[id];
    const override = customPhrase?.trim();

    return {
      id,
      defaultPhrase,
      customPhrase,
      phrase: override || defaultPhrase,
      language: override ? language : resolveUILocale(language),
    };
  });
}
