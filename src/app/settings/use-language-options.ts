import { locales } from "@paraglide/runtime";
import { getNativeLanguageName } from "@shared/language/locale";
import { useVoicesByLanguage } from "@shared/speech/speech-store";

export function useLanguageOptions(language: string) {
  const voicesByLanguage = useVoicesByLanguage();
  const languages = new Set([
    ...locales,
    ...Object.keys(voicesByLanguage),
    language,
  ]);

  return [...languages]
    .map((code) => ({
      code,
      name: getNativeLanguageName(code),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
