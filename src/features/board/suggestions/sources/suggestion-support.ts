import {
  type AvailabilityOptionsMap,
  checkAvailability,
  isSupported,
  type Status,
} from "@shayc/react-built-in-ai";

export const SUGGESTION_ENGINES = ["Proofreader", "Rewriter"] as const;

const SUGGESTION_CONTEXT_LANGUAGE = "en";

type SuggestionEngine = (typeof SUGGESTION_ENGINES)[number];

type SuggestionLanguageSupport =
  | "custom-instructions"
  | "suggestions-only"
  | "language-unavailable"
  | "device-unavailable";

export type SuggestionSupport = SuggestionLanguageSupport | "checking";

export function areAISuggestionsSupported(): boolean {
  return SUGGESTION_ENGINES.some((engine) => isSupported(engine));
}

export function canSuggest(support: SuggestionSupport): boolean {
  return support !== "device-unavailable" && support !== "language-unavailable";
}

export function isAvailableEngineStatus(status: Status): boolean {
  return (
    status !== "unsupported" &&
    status !== "unavailable" &&
    status !== "checking"
  );
}

export function proofreaderLanguageOptions(
  language: string,
): AvailabilityOptionsMap["Proofreader"] {
  return { expectedInputLanguages: [language] };
}

export function rewriterLanguageOptions(
  language: string,
): AvailabilityOptionsMap["Rewriter"] {
  return {
    expectedInputLanguages: [language],
    expectedContextLanguages: [
      ...new Set([SUGGESTION_CONTEXT_LANGUAGE, language]),
    ],
    outputLanguage: language,
  };
}

export async function checkSuggestionLanguageSupport(
  language: string,
): Promise<SuggestionLanguageSupport> {
  const [isProofreaderAvailable, isRewriterAvailable] = await Promise.all([
    canRunEngine("Proofreader", proofreaderLanguageOptions(language)),
    canRunEngine("Rewriter", rewriterLanguageOptions(language)),
  ]);
  if (isRewriterAvailable) {
    return "custom-instructions";
  }
  if (isProofreaderAvailable) {
    return "suggestions-only";
  }

  // Probing without languages tells a missing language apart from a device
  // that cannot run the models at all.
  const isDeviceCapable = await canRunAnyEngine();

  return isDeviceCapable ? "language-unavailable" : "device-unavailable";
}

async function canRunEngine(
  engine: SuggestionEngine,
  options?: AvailabilityOptionsMap[SuggestionEngine],
): Promise<boolean> {
  if (!isSupported(engine)) {
    return false;
  }

  return (await checkAvailability(engine, options)) !== "unavailable";
}

async function canRunAnyEngine(): Promise<boolean> {
  const availabilities = await Promise.all(
    SUGGESTION_ENGINES.map((engine) => canRunEngine(engine)),
  );

  return availabilities.includes(true);
}
