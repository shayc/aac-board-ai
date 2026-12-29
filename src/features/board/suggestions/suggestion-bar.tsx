import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { keyframes, type Theme } from "@mui/material/styles";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import type { FocusEvent } from "react";
import { SUGGESTION_ROW_HEIGHT_PX } from "../board-control-sizes";
import {
  scrollBoardTargetIntoView,
  suggestionFocusProps,
} from "../board-focus-targets";
import { SUGGESTION_SCROLL_GAP } from "../board-spacing";
import {
  SCAN_HIGHLIGHTED_SELECTOR,
  SCAN_OUTLINE_REACH_PX,
} from "../scanning/scan-targets";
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
  const isPending = ai?.status.kind === "pending";

  return (
    <Stack
      direction="row"
      sx={{
        flex: 1,
        alignItems: hasPhrases ? "flex-start" : "center",
        minWidth: 0,
        minHeight: SUGGESTION_ROW_HEIGHT_PX,
      }}
    >
      <Box
        // A live region would interrupt the tile's spoken feedback.
        role={hasPhrases ? "group" : undefined}
        aria-label={hasPhrases ? t(m.suggestionsLabel) : undefined}
        ref={observeSuggestionRow}
        onFocus={handleControlFocus}
        sx={{
          display: "flex",
          width: "100%",
          alignItems: "center",
          gap: 1,
          py: SUGGESTION_SCROLL_GAP,
          my: -SUGGESTION_SCROLL_GAP,
          // Inset both rings so the scrollport can align with the message edges.
          "& > button:focus-visible": { outlineOffset: -4 },
          [`&& > button${SCAN_HIGHLIGHTED_SELECTOR}`]: {
            outlineOffset: -SCAN_OUTLINE_REACH_PX,
          },
          overflowX: "auto",
        }}
      >
        {phrases.map((phrase) => (
          <Button
            key={phrase}
            {...suggestionFocusProps}
            lang={language}
            size="large"
            color="inherit"
            onClick={() => onPhraseSelect(phrase, language)}
            sx={phraseButtonSx}
          >
            {phrase}
          </Button>
        ))}
        {ai && <SuggestionStatusNotice {...ai} />}
        {isPending && (
          <PendingDots key={hasPhrases ? "after-phrases" : "alone"} />
        )}
      </Box>
    </Stack>
  );
}

// A narrower row can hide the current phrase without firing another focus event.
function observeSuggestionRow(row: HTMLDivElement | null) {
  if (!row) {
    return;
  }

  const observer = new ResizeObserver(() => {
    const target =
      row.querySelector(SCAN_HIGHLIGHTED_SELECTOR) ??
      row.querySelector(":focus");
    if (target) {
      scrollBoardTargetIntoView(target);
    }
  });
  observer.observe(row);
  return () => observer.disconnect();
}

function handleControlFocus({ target }: FocusEvent) {
  if (target.matches(":focus-visible")) {
    scrollBoardTargetIntoView(target);
  }
}

function phraseButtonSx(theme: Theme) {
  return {
    flexShrink: 0,
    minWidth: 48,
    whiteSpace: "nowrap",
    height: SUGGESTION_ROW_HEIGHT_PX,
    py: 0,
    px: 1.5,
    borderRadius: theme.vars.shape.borderRadiusSm,
    bgcolor: "action.hover",
    "@media (hover: hover)": {
      "&:hover": { bgcolor: "action.selected" },
    },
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
        animation: `${fadeIn} ${theme.transitions.duration.shortest}ms ${theme.transitions.easing.easeOut} ${PENDING_DOTS_DELAY_MS}ms backwards`,
        "@media (prefers-reduced-motion: reduce)": {
          // Keep the delay so quick responses never flash the dots.
          animationDuration: "0ms",
        },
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
        animation: `${pendingPulse} 1.4s ease-in-out ${PENDING_DOTS_DELAY_MS + delayMs}ms infinite backwards`,
        "@media (prefers-reduced-motion: reduce)": {
          animation: "none",
        },
      }}
    />
  );
}
