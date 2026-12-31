import Button, { buttonClasses } from "@mui/material/Button";
import ListSubheader from "@mui/material/ListSubheader";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import visuallyHidden from "@mui/utils/visuallyHidden";
import { m } from "@paraglide/messages.js";
import {
  useCommunicationLanguage,
  useUILocale,
} from "@shared/language/language-store";
import { getLocaleName, normalizeLocale } from "@shared/language/locale";
import { useTranslate } from "@shared/language/use-translate";
import { useIsPlaying, usePlayback } from "@shared/playback/use-playback";
import { useSnackbar } from "@shared/snackbar/use-snackbar";
import { getVoiceId } from "@shared/speech/resolve-voice";
import {
  resetSpeechAdjustments,
  setSpeechPitch,
  setSpeechRate,
  setSpeechVoice,
  setSpeechVolume,
  SPEECH_PITCH,
  SPEECH_RATE,
  SPEECH_VOLUME,
  useSpeechPreferences,
  useVoiceSelection,
} from "@shared/speech/speech-store";
import {
  PlayArrowFilledIcon,
  ReplayIcon,
  StopFilledIcon,
} from "@shared/ui/icons";
import { SettingsSelect } from "@shared/ui/settings-select";
import { SettingsSlider } from "@shared/ui/settings-slider";

const PREVIEW_OWNER = "speech-preview";

const languageNames = new Intl.DisplayNames("en", {
  type: "language",
  languageDisplay: "standard",
  fallback: "none",
});
const regionNames = new Intl.DisplayNames("en", {
  type: "region",
  fallback: "none",
});

type VoiceGroup = [locale: string, voices: SpeechSynthesisVoice[]];

export function SpeechSettings() {
  const t = useTranslate();
  const { rate, pitch, volume } = useSpeechPreferences();
  const uiLocale = useUILocale();

  const isResetDisabled =
    rate === SPEECH_RATE.defaultValue &&
    pitch === SPEECH_PITCH.defaultValue &&
    volume === SPEECH_VOLUME.defaultValue;
  const multiplierFormat = new Intl.NumberFormat(uiLocale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const percentFormat = new Intl.NumberFormat(uiLocale, { style: "percent" });

  return (
    <>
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

      {/* Keep focus after reset and skip the unavailable action on subsequent Tabs. */}
      <Button
        aria-label={t(m.speechResetAdjustments)}
        aria-disabled={isResetDisabled || undefined}
        tabIndex={isResetDisabled ? -1 : undefined}
        className={isResetDisabled ? buttonClasses.disabled : undefined}
        onClick={isResetDisabled ? undefined : resetSpeechAdjustments}
        startIcon={<ReplayIcon />}
        sx={{ alignSelf: "center", minHeight: 48 }}
      >
        {t(m.speechReset)}
      </Button>
      <span aria-live="polite" aria-atomic="true" style={visuallyHidden}>
        {isResetDisabled && t(m.speechAdjustmentsAtDefaults)}
      </span>
    </>
  );
}

function VoiceSelect() {
  const t = useTranslate();
  const playback = usePlayback();
  const isPreviewing = useIsPlaying(PREVIEW_OWNER);
  const { showSnackbar } = useSnackbar();
  const { language } = useCommunicationLanguage();
  const { voices, selectedVoice } = useVoiceSelection(language);
  const uiLocale = useUILocale();

  const previewLabel = isPreviewing
    ? t(m.speechStopPreview)
    : t(m.speechPreviewVoice);
  const PreviewIcon = isPreviewing ? StopFilledIcon : PlayArrowFilledIcon;
  const selectedVoiceId = selectedVoice
    ? getVoiceId(selectedVoice, voices)
    : "";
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
    const options = getVoiceOptions(voiceLocale, localeVoices);
    const variants = Map.groupBy(options, (option) => option.name);
    const items = options.map((option) => {
      const { voice, name } = option;
      const id = getVoiceId(voice, voices);
      const matches = variants.get(name);
      const label =
        matches && matches.length > 1
          ? t(m.speechVoiceVariant, {
              name,
              number: numberFormat.format(matches.indexOf(option) + 1),
            })
          : name;
      return (
        <MenuItem key={id} value={id}>
          {voice.localService ? label : t(m.speechVoiceOnline, { name: label })}
        </MenuItem>
      );
    });

    return [header, ...items];
  }

  async function handlePreviewVoice() {
    const outcome = await playback.play({
      owner: PREVIEW_OWNER,
      steps: [{ kind: "speech", text: t(m.speechPreviewSample), language }],
    });
    if (outcome === "failed") {
      showSnackbar({
        message: (t) => t(m.playbackFailed),
        severity: "error",
      });
    }
  }

  return (
    <SettingsSelect
      label={t(m.speechVoice)}
      disabled={voices.length === 0}
      value={selectedVoiceId}
      onChange={(value) => setSpeechVoice(language, value)}
      action={
        <Tooltip title={previewLabel} placement="top">
          <Button
            aria-label={previewLabel}
            variant="contained"
            disableElevation
            onClick={isPreviewing ? playback.stop : handlePreviewVoice}
            sx={{ minWidth: 48, flexShrink: 0, p: 1.5 }}
          >
            <PreviewIcon />
          </Button>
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

function getVoiceOptions(
  locale: string,
  voices: readonly SpeechSynthesisVoice[],
) {
  const suffix = getVoiceLocaleSuffix(locale);
  const collator = new Intl.Collator(locale);
  const options = voices.map((voice) => {
    const { name } = voice;
    const shortName =
      suffix && name.endsWith(suffix)
        ? name.slice(0, -suffix.length).trimEnd()
        : name;
    return { voice, name: shortName || name };
  });

  return options.sort((a, b) => {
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
