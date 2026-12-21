import IconButton from "@mui/material/IconButton";
import ListSubheader from "@mui/material/ListSubheader";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import { m } from "@paraglide/messages.js";
import {
  useCommunicationLanguage,
  useUILocale,
} from "@shared/language/language-store";
import { getLocaleName, normalizeLocale } from "@shared/language/locale";
import { useTranslate } from "@shared/language/use-translate";
import { usePlayback } from "@shared/playback/use-playback";
import { getVoiceId } from "@shared/speech/resolve-voice";
import {
  setSpeechPitch,
  setSpeechRate,
  setSpeechVoice,
  setSpeechVolume,
  SPEECH_PITCH,
  SPEECH_RATE,
  SPEECH_VOLUME,
  useSpeechPreferences,
  useSpeechVoice,
  useVoicesByLanguage,
} from "@shared/speech/speech-store";
import { PlayArrowFilledIcon } from "@shared/ui/icons";
import { SettingsSelect } from "@shared/ui/settings-select";
import { SettingsSlider } from "@shared/ui/settings-slider";

type VoiceGroup = [locale: string, voices: SpeechSynthesisVoice[]];

export function SpeechSettings() {
  const t = useTranslate();
  const { rate, pitch, volume } = useSpeechPreferences();
  const uiLocale = useUILocale();

  const multiplierFormat = new Intl.NumberFormat(uiLocale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const percentFormat = new Intl.NumberFormat(uiLocale, { style: "percent" });

  return (
    <Stack spacing={2}>
      <VoiceSelect />

      <SettingsSlider
        label={t(m.speechRate)}
        value={rate}
        onChange={setSpeechRate}
        min={SPEECH_RATE.min}
        max={SPEECH_RATE.max}
        step={0.1}
        normalValue={SPEECH_RATE.defaultValue}
        formatValue={(value) => `${multiplierFormat.format(value)}×`}
      />

      <SettingsSlider
        label={t(m.speechPitch)}
        value={pitch}
        onChange={setSpeechPitch}
        min={SPEECH_PITCH.min}
        max={SPEECH_PITCH.max}
        step={0.1}
        normalValue={SPEECH_PITCH.defaultValue}
        formatValue={(value) => percentFormat.format(value)}
      />

      <SettingsSlider
        label={t(m.speechVolume)}
        value={volume}
        onChange={setSpeechVolume}
        min={SPEECH_VOLUME.min}
        max={SPEECH_VOLUME.max}
        step={0.1}
        formatValue={(value) => percentFormat.format(value)}
      />
    </Stack>
  );
}

function VoiceSelect() {
  const t = useTranslate();
  const playback = usePlayback();
  const voicesByLanguage = useVoicesByLanguage();
  const { language } = useCommunicationLanguage();
  const speechVoice = useSpeechVoice(language);
  const uiLocale = useUILocale();

  const voices = voicesByLanguage[language] ?? [];
  const selectedVoiceId = speechVoice ? getVoiceId(speechVoice, voices) : "";
  const voiceGroups = [
    ...Map.groupBy(voices, (voice) => normalizeLocale(voice.lang)),
  ].sort(([a], [b]) => a.localeCompare(b));

  const hasMultipleLocales = voiceGroups.length > 1;
  const numberFormat = new Intl.NumberFormat(uiLocale);

  function renderLocaleOptions([voiceLocale, localeVoices]: VoiceGroup) {
    const header = hasMultipleLocales && (
      <ListSubheader key={`header-${voiceLocale}`}>
        {getLocaleName(voiceLocale, uiLocale)}
      </ListSubheader>
    );
    // Some devices expose several voice variants under the same name and locale.
    const variants = Map.groupBy(localeVoices, (voice) => voice.name);
    const items = localeVoices.map((voice) => {
      const id = getVoiceId(voice, voices);
      const matches = variants.get(voice.name);
      const name =
        matches && matches.length > 1
          ? t(m.speechVoiceVariant, {
              name: voice.name,
              number: numberFormat.format(matches.indexOf(voice) + 1),
            })
          : voice.name;
      return (
        <MenuItem key={id} value={id}>
          {name}
        </MenuItem>
      );
    });

    return [header, ...items];
  }

  function handlePreviewVoice() {
    void playback.play({
      owner: "speech-preview",
      steps: [{ kind: "speech", text: t(m.speechPreviewSample), language }],
    });
  }

  return (
    <SettingsSelect
      label={t(m.speechVoice)}
      disabled={voices.length === 0}
      value={selectedVoiceId}
      onChange={(value) => setSpeechVoice(language, value)}
      action={
        <Tooltip title={t(m.speechPreviewVoice)} placement="top">
          <IconButton
            aria-label={t(m.speechPreviewVoice)}
            edge="end"
            size="large"
            onClick={handlePreviewVoice}
          >
            <PlayArrowFilledIcon />
          </IconButton>
        </Tooltip>
      }
    >
      {voices.length === 0 ? (
        <MenuItem value="">{t(m.speechDeviceDefault)}</MenuItem>
      ) : (
        voiceGroups.map(renderLocaleOptions)
      )}
    </SettingsSelect>
  );
}
