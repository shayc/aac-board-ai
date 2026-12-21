import Box from "@mui/material/Box";
import Button, { buttonClasses } from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { keyframes, type Theme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import type { FocusEvent, MouseEventHandler } from "react";
import { boardScrollbarSx } from "../board-scrollbar";
import { SCAN_OUTLINE_REACH_PX } from "../scanning/scan-targets";
import type { SuggestionStatus } from "./suggestion-status";
import { SuggestionStatusNotice } from "./suggestion-status-notice";

const fadeIn = keyframes`
  from { opacity: 0; }
`;

const pendingPulse = keyframes`
  0%, 60%, 100% { opacity: 0.5; }
  30% { opacity: 1; }
`;

const PENDING_DOTS_DELAY_MS = 700;
const NARROW_PHONE = "@media (width < 375px)";
const OUTLINE_CLEARANCE = `${SCAN_OUTLINE_REACH_PX}px`;

export interface SuggestionBarProps {
  status: SuggestionStatus;
  phrases: readonly string[];
  language: string;
  onEnable: MouseEventHandler<HTMLButtonElement>;
  onPhraseSelect: (phrase: string, language: string) => void;
}

export function SuggestionBar({
  status,
  phrases,
  language,
  onEnable,
  onPhraseSelect,
}: SuggestionBarProps) {
  const hasPhrases = phrases.length > 0;

  return (
    <Stack
      direction="row"
      sx={{
        flex: 1,
        alignItems: "center",
        minWidth: 0,
        gap: 2,
      }}
    >
      <SuggestionStatusNotice status={status} onEnable={onEnable} />

      {hasPhrases && (
        <PhraseButtons
          kind="suggestion"
          phrases={phrases.map((phrase) => ({ id: phrase, phrase, language }))}
          onPhraseSelect={onPhraseSelect}
        />
      )}

      {status.kind === "pending" && (
        <PendingDots key={hasPhrases ? "after-phrases" : "alone"} />
      )}
    </Stack>
  );
}

interface PhraseButtonsProps {
  kind: "quick-phrase" | "suggestion";
  phrases: readonly { id: string; phrase: string; language: string }[];
  onPhraseSelect: (phrase: string, language: string) => void;
}

export function PhraseButtons({
  kind,
  phrases,
  onPhraseSelect,
}: PhraseButtonsProps) {
  const t = useTranslate();
  const isQuickPhrase = kind === "quick-phrase";

  return (
    <Box
      // A live region would interrupt the tile's spoken feedback.
      role="group"
      aria-label={isQuickPhrase ? t(m.quickPhrases) : t(m.suggestionsLabel)}
      onFocus={handlePhraseFocus}
      sx={{
        display: "flex",
        alignSelf: "flex-start",
        gap: { xs: 1, sm: 2 },
        p: OUTLINE_CLEARANCE,
        m: `-${OUTLINE_CLEARANCE}`,
        overflowX: "auto",
        ...boardScrollbarSx(4),
        scrollPaddingInline: OUTLINE_CLEARANCE,
      }}
    >
      {phrases.map(({ id, phrase, language }) => (
        <Button
          key={id}
          lang={language}
          size="large"
          color="inherit"
          onClick={() => onPhraseSelect(phrase, language)}
          sx={[
            {
              flexShrink: 0,
              minWidth: 48,
              maxWidth: "100%",
              height: 48,
              p: 0,
            },
            isQuickPhrase ? quickPhraseSx : suggestionSx,
          ]}
        >
          <Typography
            component="span"
            variant="inherit"
            noWrap
            sx={
              isQuickPhrase ? { px: 2.5, [NARROW_PHONE]: { px: 1 } } : { px: 3 }
            }
          >
            {phrase}
          </Typography>
        </Button>
      ))}
    </Box>
  );
}

function handlePhraseFocus({ target }: FocusEvent) {
  if (target.matches(":focus-visible")) {
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

function quickPhraseSx(theme: Theme) {
  const { palette, shape } = theme.vars;
  const { black, white } = theme.palette.common;
  return {
    borderRadius: shape.borderRadiusSm,
    backgroundColor: palette.background.paper,
    boxShadow: `inset 0 0 0 1px ${theme.alpha(black, 0.22)}`,
    ...theme.applyStyles("dark", {
      boxShadow: `inset 0 0 0 1px ${theme.alpha(white, 0.24)}`,
    }),
    "@media (hover: hover)": {
      "&:hover": {
        backgroundColor: `color-mix(in srgb, ${palette.background.paper}, currentColor 8%)`,
      },
    },
  };
}

function suggestionSx(theme: Theme) {
  const { black, white } = theme.palette.common;
  const highlightedFill = {
    backgroundColor: theme.alpha(black, 0.14),
    ...theme.applyStyles("dark", { backgroundColor: theme.alpha(white, 0.18) }),
  };

  return {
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
