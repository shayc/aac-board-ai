import { m } from "@paraglide/messages.js";
import { normalizeLocale } from "@shared/language/locale";
import type { Translate } from "@shared/language/use-translate";
import { getVoiceId } from "@shared/speech/resolve-voice";

const languageNames = new Intl.DisplayNames("en", {
  type: "language",
  languageDisplay: "standard",
  fallback: "none",
});
const regionNames = new Intl.DisplayNames("en", {
  type: "region",
  fallback: "none",
});

interface VoiceOption {
  id: string;
  label: string;
}

interface VoiceGroup {
  locale: string;
  options: VoiceOption[];
}

export function getVoiceGroups(
  voices: readonly SpeechSynthesisVoice[],
  uiLocale: string,
  t: Translate,
): VoiceGroup[] {
  const numberFormat = new Intl.NumberFormat(uiLocale);
  const voicesByLocale = [
    ...Map.groupBy(voices, (voice) => normalizeLocale(voice.lang)),
  ].sort(([a], [b]) => a.localeCompare(b));

  return voicesByLocale.map(([locale, localeVoices]) => {
    const namedVoices = getNamedVoices(locale, localeVoices);
    const variantsByName = Map.groupBy(namedVoices, ({ name }) => name);

    const options = namedVoices.map((namedVoice) => {
      const { voice, name } = namedVoice;
      const variants = variantsByName.get(name) ?? [];
      const label =
        variants.length > 1
          ? t(m.speechVoiceVariant, {
              name,
              number: numberFormat.format(variants.indexOf(namedVoice) + 1),
            })
          : name;

      return {
        id: getVoiceId(voice, voices),
        label: voice.localService
          ? label
          : t(m.speechVoiceOnline, { name: label }),
      };
    });

    return { locale, options };
  });
}

function getNamedVoices(
  locale: string,
  voices: readonly SpeechSynthesisVoice[],
) {
  const suffix = getVoiceLocaleSuffix(locale);
  const collator = new Intl.Collator(locale);
  const namedVoices = voices.map((voice) => {
    const { name } = voice;
    const shortName =
      suffix && name.endsWith(suffix)
        ? name.slice(0, -suffix.length).trimEnd()
        : name;
    return { voice, name: shortName || name };
  });

  return namedVoices.sort((a, b) => {
    if (a.voice.localService !== b.voice.localService) {
      return a.voice.localService ? -1 : 1;
    }
    return collator.compare(a.name, b.name);
  });
}

// System voice names can include the full English region even when WebKit
// abbreviates it in a combined locale name (e.g. "English (US)").
function getVoiceLocaleSuffix(locale: string) {
  const { language, region } = new Intl.Locale(locale);
  if (region && locale === `${language}-${region}`) {
    const languageName = languageNames.of(language);
    const regionName = regionNames.of(region);
    return languageName && regionName && ` (${languageName} (${regionName}))`;
  }
  const name = languageNames.of(locale);
  return name && ` (${name})`;
}
