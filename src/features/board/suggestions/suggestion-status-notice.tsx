import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { StarShineFilledIcon } from "@shared/ui/icons";
import { assertNever } from "@shared/utils/assert-never";
import type { ReactNode } from "react";
import type { SuggestionStatus } from "./suggestion-status";

interface SuggestionStatusNoticeProps {
  status: SuggestionStatus;
  onEnable: () => void;
}

export function SuggestionStatusNotice({
  status,
  onEnable,
}: SuggestionStatusNoticeProps) {
  const t = useTranslate();

  switch (status.kind) {
    case "idle":
    case "pending":
      return null;
    case "not-enabled":
      return (
        <Button
          variant="outlined"
          size="large"
          onClick={onEnable}
          sx={(theme) => ({
            flexShrink: 0,
            maxWidth: "100%",
            height: 48,
            pl: 1.5,
            pr: "19px",
            py: 0,
            gap: "13px",
            borderColor: theme.alpha(theme.vars.palette.primary.main, 0.7),
          })}
        >
          <StarShineFilledIcon />
          <Typography component="span" variant="inherit" noWrap>
            {t(m.suggestionsEnable)}
          </Typography>
        </Button>
      );
    case "downloading": {
      const progress =
        status.percent !== null &&
        t(m.modelDownloadProgress, { progress: status.percent });

      return (
        <StatusText>
          {t(m.suggestionsDownloading)} {progress}
        </StatusText>
      );
    }
    case "failed":
      return <StatusText>{t(m.suggestionsFailed)}</StatusText>;
    default:
      return assertNever(status);
  }
}

interface StatusTextProps {
  children: ReactNode;
}

function StatusText({ children }: StatusTextProps) {
  return (
    <Typography variant="body2" sx={{ color: "text.secondary" }}>
      {children}
    </Typography>
  );
}
