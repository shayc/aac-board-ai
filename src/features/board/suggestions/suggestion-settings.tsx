import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useCommunicationLanguage } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { ExternalLink } from "@shared/ui/external-link";
import { SettingsSwitch } from "@shared/ui/settings-switch";
import { assertNever } from "@shared/utils/assert-never";
import { type ReactNode, useId } from "react";
import {
  canSuggest,
  type SuggestionSupport,
} from "./sources/suggestion-support";
import {
  setSuggestionCustomInstructions,
  setSuggestionsVisible,
  useSuggestionPreferences,
} from "./suggestion-preferences-store";
import { useSuggestionSupport } from "./use-suggestion-support";

export function SuggestionSettings() {
  const t = useTranslate();
  const { language } = useCommunicationLanguage();
  const { areSuggestionsVisible } = useSuggestionPreferences();
  const support = useSuggestionSupport({ language });
  const noticeId = useId();
  const isUnavailable = !canSuggest(support);
  const isDisabled = support === "checking" || isUnavailable;

  return (
    <>
      <SettingsSwitch
        label={t(m.showSuggestions)}
        // The saved preference applies again where AI is available.
        checked={!isDisabled && areSuggestionsVisible}
        disabled={isDisabled}
        aria-describedby={isUnavailable ? noticeId : undefined}
        onChange={setSuggestionsVisible}
      />
      <SupportDetails
        noticeId={noticeId}
        support={support}
        areSuggestionsVisible={areSuggestionsVisible}
      />
    </>
  );
}

interface SupportDetailsProps {
  noticeId: string;
  support: SuggestionSupport;
  areSuggestionsVisible: boolean;
}

function SupportDetails({
  noticeId,
  support,
  areSuggestionsVisible,
}: SupportDetailsProps) {
  const t = useTranslate();

  switch (support) {
    case "checking":
      return null;
    case "suggestions-only":
      return (
        <UnavailableNotice messageId={noticeId} hasEnableHelp>
          {t(m.suggestionsCustomInstructionsUnsupported)}
        </UnavailableNotice>
      );
    case "language-unavailable":
      return (
        <UnavailableNotice messageId={noticeId}>
          {t(m.suggestionsLanguageUnavailable)}
        </UnavailableNotice>
      );
    case "device-unavailable":
      return (
        <UnavailableNotice messageId={noticeId} hasEnableHelp>
          {t(m.suggestionsUnsupported)}
        </UnavailableNotice>
      );
    case "custom-instructions":
      return areSuggestionsVisible ? <CustomInstructionsField /> : null;
    default:
      return assertNever(support);
  }
}

interface UnavailableNoticeProps {
  messageId: string;
  hasEnableHelp?: boolean;
  children: ReactNode;
}

function UnavailableNotice({
  messageId,
  hasEnableHelp = false,
  children,
}: UnavailableNoticeProps) {
  const t = useTranslate();

  return (
    <Alert role="note" severity="info" variant="outlined">
      <span id={messageId}>{children}</span>

      {hasEnableHelp && (
        <>
          {" "}
          <ExternalLink
            href="https://github.com/shayc/aac-board-ai#enable-ai-suggestions"
            sx={{ whiteSpace: "normal" }}
          >
            {t(m.suggestionsEnableHelp)}
          </ExternalLink>
        </>
      )}
    </Alert>
  );
}

function CustomInstructionsField() {
  const t = useTranslate();
  const { customInstructions } = useSuggestionPreferences();
  const inputId = useId();

  return (
    <Stack spacing={1}>
      <Typography component="label" htmlFor={inputId}>
        {t(m.suggestionsCustomInstructions)}
      </Typography>

      <TextField
        id={inputId}
        placeholder={t(m.suggestionsCustomInstructionsPlaceholder)}
        value={customInstructions}
        onChange={(event) =>
          setSuggestionCustomInstructions(event.target.value)
        }
        variant="outlined"
        fullWidth
        multiline
        rows={4}
      />
    </Stack>
  );
}
