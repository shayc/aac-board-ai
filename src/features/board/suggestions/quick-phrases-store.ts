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

// A default keeps its translation slot even when an earlier phrase is deleted.
const defaultRows = DEFAULT_PHRASES.map((_, index) => ({
  id: String(index),
  text: "",
}));

export interface QuickPhrase {
  id: string;
  text: string;
}

function isQuickPhrase(value: unknown): value is QuickPhrase {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.text === "string" &&
    (value.text.trim() !== "" || defaultRows.some(({ id }) => id === value.id))
  );
}

function parseQuickPhrases(raw: unknown): Record<string, QuickPhrase[]> {
  const lists: Record<string, QuickPhrase[]> = {};
  if (!isRecord(raw)) {
    return lists;
  }

  for (const [key, value] of Object.entries(raw)) {
    if (Array.isArray(value) && /^[a-z]{2,8}$/.test(key)) {
      if (
        value.every(isQuickPhrase) &&
        new Set(value.map(({ id }) => id)).size === value.length
      ) {
        lists[key] = value;
      }
      continue;
    }

    // Older settings only saved overrides, keyed by language and default slot.
    const [, language, id] = /^([a-z]{2,8})-([0-2])$/.exec(key) ?? [];
    if (language && id && typeof value === "string") {
      const rows = (lists[language] ??= defaultRows.slice());
      rows[Number(id)] = { id, text: value.trim() };
    }
  }
  return lists;
}

const quickPhrasesStore = createPersistedStore(
  "quick-phrases",
  parseQuickPhrases,
);

export function setQuickPhrases(language: string, rows: QuickPhrase[]) {
  patchState(quickPhrasesStore, { [language]: rows });
}

export function useQuickPhrases() {
  const t = useTranslate();
  const { language } = useCommunicationLanguage();
  const lists = useExternalStore(quickPhrasesStore);
  const rows = lists[language] ?? defaultRows;
  const defaults = DEFAULT_PHRASES.map((message) => t(message));

  function resolvePhrase({ id, text }: QuickPhrase) {
    const defaultPhrase = defaults[Number(id)];
    const phrase = text.trim() || defaultPhrase || "";
    return {
      id,
      defaultPhrase,
      phrase,
      language: phrase === defaultPhrase ? resolveUILocale(language) : language,
    };
  }

  const phrases = rows.map(resolvePhrase);
  const hasCustomPhrases =
    phrases.length !== defaults.length ||
    phrases.some(({ phrase }, index) => phrase !== defaults[index]);

  return { language, rows, phrases, defaultRows, hasCustomPhrases };
}
