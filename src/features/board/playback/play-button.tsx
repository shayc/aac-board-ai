import { buttonClasses } from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import { svgIconClasses } from "@mui/material/SvgIcon";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { buttonFeedbackTransition } from "@shared/theme/button-feedback";
import { GraphicEQIcon, StopFilledIcon } from "@shared/ui/icons";
import { ShortcutTooltip } from "@shared/ui/shortcut-tooltip";
import { BoardControlButton } from "../board-control-button";
import { BOARD_SHORTCUT_ARIA_KEYS } from "../shortcuts/resolve-board-shortcut";
import type { BoardShortcutLabels } from "../shortcuts/use-board-shortcut-labels";

const CORNER_TRANSITION = "border-radius 150ms ease-out";

interface PlayButtonProps {
  disabled?: boolean;
  isPlaying: boolean;
  shortcutLabels: Pick<BoardShortcutLabels, "play" | "stop">;
  onPlay: () => void;
  onStop: () => void;
}

export function PlayButton({
  disabled = false,
  isPlaying,
  shortcutLabels,
  onPlay,
  onStop,
}: PlayButtonProps) {
  const t = useTranslate();
  const label = isPlaying ? t(m.messageStop) : t(m.messagePlay);
  const shortcut = isPlaying ? "stop" : "play";
  const shortcutKeys = shortcutLabels[shortcut];
  const ariaKeyShortcuts = BOARD_SHORTCUT_ARIA_KEYS[shortcut];
  const handleClick = isPlaying ? onStop : onPlay;
  const Icon = isPlaying ? StopFilledIcon : GraphicEQIcon;
  const action = isPlaying ? t(m.boardStop) : t(m.boardSpeak);

  return (
    <ShortcutTooltip action={label} keys={shortcutKeys}>
      <BoardControlButton
        data-board-control="play"
        aria-label={label}
        aria-keyshortcuts={ariaKeyShortcuts}
        label={action}
        variant="contained"
        disabled={disabled}
        color="primary"
        onClick={handleClick}
        sx={(theme) => ({
          width: 160,
          maxWidth: "none",
          fontSize: theme.typography.pxToRem(17),
          [`& .${svgIconClasses.root}`]: { fontSize: 30 },
          [theme.breakpoints.down(980)]: {
            width: 120,
            fontSize: theme.typography.pxToRem(16),
            flexDirection: "row",
            gap: 0.5,
          },
          [theme.breakpoints.down("sm")]: {
            flex: "1.65 1 84px",
            minWidth: 100,
            gap: 0.25,
          },
          [theme.breakpoints.down(375)]: {
            fontSize: theme.typography.pxToRem(14),
            [`& .${svgIconClasses.root}`]: { fontSize: 24 },
          },
          "@media (prefers-reduced-motion: no-preference)": {
            transition: `${buttonFeedbackTransition(theme, ["background-color", "color"])}, ${CORNER_TRANSITION}`,
            // Keep touch and press feedback instant while the corners change.
            "@media (hover: none)": { transition: CORNER_TRANSITION },
            "&:active": { transition: CORNER_TRANSITION },
          },
          ...(isPlaying && {
            borderRadius: theme.vars.shape.borderRadiusSm,
            ...playbackFill("#ba1a1a"),
          }),
          ...theme.applyStyles(
            "dark",
            playbackFill(
              isPlaying ? "#ffb4ab" : theme.vars.palette.primary.main,
            ),
          ),
          [`&.${buttonClasses.disabled}`]: disabledSx(theme),
        })}
      >
        <Icon />
      </BoardControlButton>
    </ShortcutTooltip>
  );
}

function playbackFill(backgroundColor: string) {
  return {
    backgroundColor,
    // Leave enough contrast for the press overlay on top of hover.
    "@media (hover: hover)": {
      "&:hover:not([aria-disabled='true'])": {
        backgroundColor: `color-mix(in srgb, ${backgroundColor} 92%, black)`,
      },
    },
  };
}

// The darker Play fill needs a brighter icon to match Backspace's contrast.
function disabledSx(theme: Theme) {
  const { primary } = theme.vars.palette;

  return {
    color: theme.alpha(primary.main, 0.7),
    backgroundColor: theme.alpha(primary.main, 0.1),
    ...theme.applyStyles("dark", {
      color: theme.alpha(primary.main, 0.9),
    }),
  };
}
