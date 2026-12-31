import Button from "@mui/material/Button";
import ListSubheader from "@mui/material/ListSubheader";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import visuallyHidden from "@mui/utils/visuallyHidden";
import { m } from "@paraglide/messages.js";
import {
  useCommunicationLanguage,
  useUILocale,
} from "@shared/language/language-store";
import { getLocaleName } from "@shared/language/locale";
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
import { FocusableButton } from "@shared/ui/focusable-button";
import {
  PlayArrowFilledIcon,
  ReplayIcon,
  StopFilledIcon,
} from "@shared/ui/icons";
import { SettingsSelect } from "@shared/ui/settings-select";
import { SettingsSlider } from "@shared/ui/settings-slider";
import { getVoiceGroups } from "./voice-options";

const PREVIEW_OWNER = "speech-preview";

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

      <FocusableButton
        aria-label={t(m.speechResetAdjustments)}
        disabled={isResetDisabled}
        onClick={resetSpeechAdjustments}
        startIcon={<ReplayIcon />}
        sx={{ alignSelf: "center", minHeight: 48 }}
      >
        {t(m.speechReset)}
      </FocusableButton>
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
  const voiceGroups = getVoiceGroups(voices, uiLocale, t);
  const hasMultipleLocales = voiceGroups.length > 1;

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
        voiceGroups.map(({ locale, options }) => [
          hasMultipleLocales && (
            <ListSubheader key={`header-${locale}`}>
              {getLocaleName(locale, uiLocale)}
            </ListSubheader>
          ),
          ...options.map(({ id, label }) => (
            <MenuItem key={id} value={id}>
              {label}
            </MenuItem>
          )),
        ])
      )}
    </SettingsSelect>
  );
}
