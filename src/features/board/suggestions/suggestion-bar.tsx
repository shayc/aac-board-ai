import Box from "@mui/material/Box";
import Button, { buttonClasses } from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { keyframes, type Theme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import type { FocusEvent } from "react";
import { SUGGESTION_ROW_HEIGHT_PX } from "../board-control-sizes";
import { suggestionFocusProps } from "../board-focus-targets";
import { SCAN_OUTLINE_REACH_PX } from "../scanning/scan-targets";
import {
  SuggestionStatusNotice,
  type SuggestionStatusNoticeProps,
} from "./suggestion-status-notice";

const fadeIn = keyframes`
  from { opacity: 0; }
`;

const pendingPulse = keyframes`
  0%, 60%, 100% { opacity: 0.5; }
  30% { opacity: 1; }
`;

const PENDING_DOTS_DELAY_MS = 700;
const NARROW_PHONE = "@media (width < 375px)";
const NARROW_ROW = "@container (width < 480px)";
const OUTLINE_CLEARANCE = `${SCAN_OUTLINE_REACH_PX}px`;

interface SuggestionBarProps {
  phrases: readonly string[];
  language: string;
  ai?: SuggestionStatusNoticeProps;
  onPhraseSelect: (phrase: string, language: string) => void;
}

export function SuggestionBar({
  phrases,
  language,
  ai,
  onPhraseSelect,
}: SuggestionBarProps) {
  const t = useTranslate();
  const hasPhrases = phrases.length > 0;

  return (
    <Stack
      direction="row"
      sx={{
        flex: 1,
        alignItems: "center",
        minWidth: 0,
        minHeight: SUGGESTION_ROW_HEIGHT_PX,
        gap: 2,
      }}
    >
      {ai && <SuggestionStatusNotice {...ai} />}

      {hasPhrases && (
        <Box
          // A live region would interrupt the tile's spoken feedback.
          role="group"
          aria-label={t(m.suggestionsLabel)}
          onFocus={handlePhraseFocus}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 2,
            [NARROW_PHONE]: { gap: 1 },
            [NARROW_ROW]: { gap: 1 },
            p: OUTLINE_CLEARANCE,
            m: `-${OUTLINE_CLEARANCE}`,
            overflowX: "auto",
            scrollPaddingInline: OUTLINE_CLEARANCE,
          }}
        >
          {phrases.map((phrase) => (
            <Button
              key={phrase}
              data-board-control={`phrase-${phrase}`}
              {...suggestionFocusProps}
              lang={language}
              size="large"
              color="inherit"
              onClick={() => onPhraseSelect(phrase, language)}
              sx={phraseButtonSx}
            >
              <Typography
                component="span"
                variant="inherit"
                noWrap
                sx={{
                  px: 2.5,
                  [NARROW_PHONE]: { px: 1 },
                  [NARROW_ROW]: { px: 1 },
                }}
              >
                {phrase}
              </Typography>
            </Button>
          ))}
        </Box>
      )}

      {ai?.status.kind === "pending" && (
        <PendingDots key={hasPhrases ? "after-phrases" : "alone"} />
      )}
    </Stack>
  );
}

function handlePhraseFocus({ target }: FocusEvent) {
  if (target.matches(":focus-visible")) {
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

function phraseButtonSx(theme: Theme) {
  const { black, white } = theme.palette.common;
  const highlightedFill = {
    backgroundColor: theme.alpha(black, 0.1),
    ...theme.applyStyles("dark", { backgroundColor: theme.alpha(white, 0.12) }),
  };

  return {
    flexShrink: 0,
    minWidth: 48,
    maxWidth: "100%",
    height: SUGGESTION_ROW_HEIGHT_PX,
    p: 0,
    backgroundColor: theme.alpha(black, 0.06),
    ...theme.applyStyles("dark", { backgroundColor: theme.alpha(white, 0.08) }),
    "&:hover": {
      "@media (hover: hover)": highlightedFill,
    },
    [`&.${buttonClasses.focusVisible}`]: highlightedFill,
    animation: `${fadeIn} ${theme.transitions.duration.shortest}ms ${theme.transitions.easing.easeOut}`,
    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
  };
}

function PendingDots() {
  return (
    <Box
      data-testid="suggestions-pending"
      sx={(theme) => ({
        display: "flex",
        flexShrink: 0,
        alignItems: "center",
        gap: 0.75,
        paddingInline: 1.5,
        animation: `${fadeIn} ${theme.transitions.duration.enteringScreen}ms ${theme.transitions.easing.easeOut} ${PENDING_DOTS_DELAY_MS}ms backwards`,
      })}
    >
      <PendingDot delayMs={0} />
      <PendingDot delayMs={150} />
      <PendingDot delayMs={300} />
    </Box>
  );
}

interface PendingDotProps {
  delayMs: number;
}

function PendingDot({ delayMs }: PendingDotProps) {
  return (
    <Box
      sx={{
        width: 6,
        aspectRatio: "1",
        borderRadius: "50%",
        bgcolor: "text.secondary",
        animation: `${pendingPulse} 1.4s ease-in-out ${delayMs}ms infinite`,
        "@media (prefers-reduced-motion: reduce)": {
          animation: "none",
        },
      }}
    />
  );
}
