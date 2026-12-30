import { parseLanguageCode } from "@shared/language/locale";
import {
  createExternalStore,
  patchState,
  useExternalStore,
} from "@shared/stores/external-store";
import { createPersistedStore } from "@shared/stores/persisted-store";
import { isRecord } from "@shared/utils/is-record";
import {
  type ClampedNumberOptions,
  parseClampedNumber,
} from "@shared/utils/parse-clamped-number";
import { resolveVoice, type VoicesByLanguage } from "./resolve-voice";
import { getSpeechSynthesis, type SpeechParameters } from "./speech-synthesis";

type VoiceIdsByLanguage = Partial<Record<string, string>>;

interface SpeechPreferences {
  voiceIds: VoiceIdsByLanguage;
  rate: number;
  pitch: number;
  volume: number;
}

export const SPEECH_RATE: ClampedNumberOptions = {
  min: 0.1,
  max: 2,
  defaultValue: 1,
};

export const SPEECH_PITCH: ClampedNumberOptions = {
  min: 0.1,
  max: 2,
  defaultValue: 1,
};

export const SPEECH_VOLUME: ClampedNumberOptions = {
  min: 0.1,
  max: 1,
  defaultValue: 1,
};

function parseVoiceIds(raw: unknown): VoiceIdsByLanguage {
  if (!isRecord(raw)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(raw).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

export function parseSpeechPreferences(raw: unknown): SpeechPreferences {
  const stored: Record<string, unknown> = isRecord(raw) ? raw : {};

  return {
    voiceIds: parseVoiceIds(stored.voiceIds),
    rate: parseClampedNumber(stored.rate, SPEECH_RATE),
    pitch: parseClampedNumber(stored.pitch, SPEECH_PITCH),
    volume: parseClampedNumber(stored.volume, SPEECH_VOLUME),
  };
}

function groupVoicesByLanguage(
  voices: readonly SpeechSynthesisVoice[],
): VoicesByLanguage {
  const groups = Object.groupBy(
    voices,
    (voice) => parseLanguageCode(voice.lang) ?? "",
  );
  delete groups[""];

  return groups;
}

const synthesis = getSpeechSynthesis();

const voicesByLanguageStore = createExternalStore<VoicesByLanguage>(
  groupVoicesByLanguage(synthesis?.getVoices() ?? []),
);

synthesis?.addEventListener("voiceschanged", () => {
  voicesByLanguageStore.setState(groupVoicesByLanguage(synthesis.getVoices()));
});

const speechPreferencesStore = createPersistedStore<SpeechPreferences>(
  "speech-preferences",
  parseSpeechPreferences,
);

export function setSpeechVoice(language: string, voiceId: string): void {
  const { voiceIds } = speechPreferencesStore.getSnapshot();

  patchState(speechPreferencesStore, {
    voiceIds: { ...voiceIds, [language]: voiceId },
  });
}

export function setSpeechRate(rate: number): void {
  patchState(speechPreferencesStore, { rate });
}

export function setSpeechPitch(pitch: number): void {
  patchState(speechPreferencesStore, { pitch });
}

export function setSpeechVolume(volume: number): void {
  patchState(speechPreferencesStore, { volume });
}

export function resetSpeechAdjustments(): void {
  patchState(speechPreferencesStore, {
    rate: SPEECH_RATE.defaultValue,
    pitch: SPEECH_PITCH.defaultValue,
    volume: SPEECH_VOLUME.defaultValue,
  });
}

export function useVoicesByLanguage(): VoicesByLanguage {
  return useExternalStore(voicesByLanguageStore);
}

export function useSpeechPreferences(): SpeechPreferences {
  return useExternalStore(speechPreferencesStore);
}

export function getSpeechParameters(language: string): SpeechParameters {
  const voicesByLanguage = voicesByLanguageStore.getSnapshot();
  const { voiceIds, rate, pitch, volume } =
    speechPreferencesStore.getSnapshot();

  return {
    voice: resolveVoice(voicesByLanguage, language, voiceIds[language]),
    rate,
    pitch,
    volume,
  };
}

interface UseVoiceSelectionReturn {
  voices: readonly SpeechSynthesisVoice[];
  selectedVoice: SpeechSynthesisVoice | null;
}

export function useVoiceSelection(language: string): UseVoiceSelectionReturn {
  const voicesByLanguage = useVoicesByLanguage();
  const { voiceIds } = useSpeechPreferences();

  return {
    voices: voicesByLanguage[language] ?? [],
    selectedVoice: resolveVoice(voicesByLanguage, language, voiceIds[language]),
  };
}
