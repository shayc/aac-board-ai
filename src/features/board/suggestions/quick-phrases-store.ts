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

  for (const [language, rows] of Object.entries(raw)) {
    if (
      /^[a-z]{2,8}$/.test(language) &&
      Array.isArray(rows) &&
      rows.every(isQuickPhrase) &&
      new Set(rows.map(({ id }) => id)).size === rows.length
    ) {
      lists[language] = rows;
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

  return { language, rows, phrases: rows.map(resolvePhrase) };
}
