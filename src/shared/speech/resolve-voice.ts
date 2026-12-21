import {
  getLanguageCode,
  getLikelyRegionCode,
  getRegionCode,
  normalizeLocale,
} from "@shared/language/locale";

export type VoicesByLanguage = Partial<
  Record<string, readonly SpeechSynthesisVoice[]>
>;

export function resolveVoice(
  voicesByLanguage: VoicesByLanguage,
  language: string,
  savedVoiceId: string | undefined,
  preferredLocales: readonly string[] = navigator.languages,
): SpeechSynthesisVoice | null {
  const voices = voicesByLanguage[language] ?? [];
  if (savedVoiceId !== undefined) {
    const savedVoice =
      voices.find((voice) => voice.voiceURI === savedVoiceId) ??
      voices.find((voice) => getVariantId(voice, voices) === savedVoiceId);
    if (savedVoice) {
      return savedVoice;
    }
  }

  return findFallbackVoice(voices, language, preferredLocales);
}

// Keep existing preferences for unique URIs. Some engines return an empty
// string or the same URI for several voices in a language.
export function getVoiceId(
  voice: SpeechSynthesisVoice,
  voices: readonly SpeechSynthesisVoice[],
): string {
  if (
    voice.voiceURI &&
    !voices.some(
      (other) => other !== voice && other.voiceURI === voice.voiceURI,
    )
  ) {
    return voice.voiceURI;
  }
  return getVariantId(voice, voices);
}

function getVariantId(
  voice: SpeechSynthesisVoice,
  voices: readonly SpeechSynthesisVoice[],
): string {
  const locale = normalizeLocale(voice.lang);
  const variants = voices.filter(
    (other) =>
      other.voiceURI === voice.voiceURI &&
      other.name === voice.name &&
      other.localService === voice.localService &&
      normalizeLocale(other.lang) === locale,
  );
  return JSON.stringify([
    voice.voiceURI,
    locale,
    voice.name,
    voice.localService,
    variants.indexOf(voice),
  ]);
}

function findFallbackVoice(
  voices: readonly SpeechSynthesisVoice[],
  language: string,
  preferredLocales: readonly string[],
): SpeechSynthesisVoice | null {
  const regionCode = findPreferredRegionCode(language, preferredLocales);
  const regionVoices = voices.filter(
    (voice) => getRegionCode(voice.lang) === regionCode,
  );
  const candidates = regionVoices.length > 0 ? regionVoices : voices;

  return candidates.find((voice) => voice.default) ?? candidates[0] ?? null;
}

function findPreferredRegionCode(
  language: string,
  preferredLocales: readonly string[],
): string | undefined {
  for (const locale of preferredLocales) {
    if (getLanguageCode(locale) !== language) {
      continue;
    }

    const region = getRegionCode(locale);
    if (region) {
      return region;
    }
  }

  return getLikelyRegionCode(language);
}
