import Button from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { StarShineFilledIcon } from "@shared/ui/icons";
import { assertNever } from "@shared/utils/assert-never";
import type { MouseEventHandler, ReactNode } from "react";
import { SUGGESTION_ROW_HEIGHT_PX } from "../board-control-sizes";
import type { SuggestionStatus } from "./suggestion-status";

export interface SuggestionStatusNoticeProps {
  status: SuggestionStatus;
  onEnable: MouseEventHandler<HTMLButtonElement>;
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
          data-board-control="enable"
          onClick={onEnable}
          sx={enableButtonSx}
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

function enableButtonSx(theme: Theme) {
  const iconInset = theme.spacing(1.5);
  const labelInset = theme.spacing(2.5);

  return {
    flexShrink: 0,
    maxWidth: "100%",
    height: SUGGESTION_ROW_HEIGHT_PX,
    py: 0,
    // Account for the 1px border so the icon stays centered and the label
    // has the same outer inset as a phrase button.
    paddingInlineStart: iconInset,
    paddingInlineEnd: `calc(${labelInset} - 1px)`,
    gap: `calc(${iconInset} + 1px)`,
    borderColor: theme.alpha(theme.vars.palette.primary.main, 0.7),
  };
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
