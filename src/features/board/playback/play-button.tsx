import { buttonClasses } from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import { svgIconClasses } from "@mui/material/SvgIcon";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import {
  GraphicEQIcon,
  PlayArrowFilledIcon,
  StopFilledIcon,
} from "@shared/ui/icons";
import { ShortcutTooltip } from "@shared/ui/shortcut-tooltip";
import { BoardControlButton } from "../board-control-button";
import { BOARD_SHORTCUT_ARIA_KEYS } from "../shortcuts/resolve-board-shortcut";
import type { BoardShortcutLabels } from "../shortcuts/use-board-shortcut-labels";

interface PlayButtonProps {
  disabled?: boolean;
  isPlaying: boolean;
  compact?: boolean;
  shortcutLabels: Pick<BoardShortcutLabels, "play" | "stop">;
  onPlay: () => void;
  onStop: () => void;
}

export function PlayButton({
  disabled = false,
  isPlaying,
  compact = false,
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
  const PlayIcon = compact ? PlayArrowFilledIcon : GraphicEQIcon;
  const Icon = isPlaying ? StopFilledIcon : PlayIcon;
  const action = isPlaying ? t(m.boardStop) : t(m.boardSpeak);

  return (
    <ShortcutTooltip action={label} keys={shortcutKeys}>
      <BoardControlButton
        data-board-control="play"
        aria-label={label}
        aria-keyshortcuts={ariaKeyShortcuts}
        label={compact ? undefined : action}
        variant="contained"
        disabled={disabled}
        color="primary"
        onClick={handleClick}
        sx={(theme) => ({
          ...(!compact && {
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
            // Leave enough contrast for the press overlay on top of hover.
            ...theme.applyStyles("dark", {
              "@media (hover: hover)": {
                "&:hover:not([aria-disabled='true'])": {
                  backgroundColor: `color-mix(in srgb, ${theme.vars.palette.primary.main} 92%, black)`,
                },
              },
            }),
          }),
          [`&.${buttonClasses.disabled}`]: disabledSx(theme, compact),
        })}
      >
        <Icon />
      </BoardControlButton>
    </ShortcutTooltip>
  );
}

// The darker Play fill needs a brighter icon to match Backspace's contrast.
function disabledSx(theme: Theme, compact: boolean) {
  const { primary, action } = theme.vars.palette;

  return {
    color: theme.alpha(primary.main, compact ? 0.5 : 0.7),
    backgroundColor: theme.alpha(
      primary.main,
      compact ? action.activatedOpacity : 0.1,
    ),
    ...theme.applyStyles("dark", {
      color: theme.alpha(primary.main, compact ? 0.55 : 0.9),
    }),
  };
}
