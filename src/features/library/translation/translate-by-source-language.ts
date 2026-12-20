import {
  createTranslator,
  UnavailableError,
  UnsupportedError,
} from "@shayc/react-built-in-ai";
import type { StringTranslations } from "../board-types";

type StringsBySourceLanguage = ReadonlyMap<string, ReadonlySet<string>>;

interface TranslationOptions {
  targetLanguage: string;
  signal: AbortSignal;
  onTranslating: () => void;
}

interface TranslationBatch {
  sourceLanguage: string;
  strings: ReadonlySet<string>;
  translator: Translator;
}

export async function translateBySourceLanguage(
  stringsBySourceLanguage: StringsBySourceLanguage,
  options: TranslationOptions,
): Promise<Map<string, StringTranslations> | undefined> {
  if (stringsBySourceLanguage.size === 0) {
    return new Map();
  }

  try {
    return await translateWithModels(stringsBySourceLanguage, options);
  } catch (error) {
    if (!options.signal.aborted && !isExpectedTranslationFailure(error)) {
      // The error message could include board text.
      console.warn("Board translation failed", {
        sourceLanguages: [...stringsBySourceLanguage.keys()],
        targetLanguage: options.targetLanguage,
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }

    return undefined;
  }
}

async function translateWithModels(
  stringsBySourceLanguage: StringsBySourceLanguage,
  { targetLanguage, signal, onTranslating }: TranslationOptions,
): Promise<Map<string, StringTranslations>> {
  const batches: TranslationBatch[] = [];

  try {
    for (const [sourceLanguage, strings] of stringsBySourceLanguage) {
      const translator = await createTranslator({
        sourceLanguage,
        targetLanguage,
        signal,
        // Waiting for the model would leave a gap in the status notice.
        onDownloadProgress: onTranslating,
      });
      batches.push({ sourceLanguage, strings, translator });
    }

    onTranslating();

    const entries = await Promise.all(
      batches.map((batch) => translateBatch(batch, signal)),
    );

    return new Map(entries);
  } finally {
    for (const { translator } of batches) {
      translator.destroy();
    }
  }
}

async function translateBatch(
  { sourceLanguage, strings, translator }: TranslationBatch,
  signal: AbortSignal,
) {
  const entries = await Promise.all(
    Array.from(strings, async (text) => {
      const translated = await translator.translate(text, { signal });

      return [text, translated] as const;
    }),
  );

  return [sourceLanguage, new Map(entries)] as const;
}

function isExpectedTranslationFailure(error: unknown): boolean {
  return (
    error instanceof UnsupportedError ||
    error instanceof UnavailableError ||
    (error instanceof Error && error.name === "AbortError")
  );
}
