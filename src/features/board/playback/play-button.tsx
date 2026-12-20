import { buttonClasses } from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { PlayArrowFilledIcon, StopFilledIcon } from "@shared/ui/icons";
import { ShortcutTooltip } from "@shared/ui/shortcut-tooltip";
import {
  BoardControlButton,
  type BoardControlShape,
} from "../board-control-button";
import { CONTROL_ICON_SIZE_PROPERTY } from "../board-control-sizes";
import { BOARD_SHORTCUT_ARIA_KEYS } from "../shortcuts/resolve-board-shortcut";
import type { BoardShortcutLabels } from "../shortcuts/use-board-shortcut-labels";

interface PlayButtonProps {
  disabled?: boolean;
  isPlaying: boolean;
  shape: BoardControlShape;
  shortcutLabels: Pick<BoardShortcutLabels, "play" | "stop">;
  onPlay: () => void;
  onStop: () => void;
}

export function PlayButton({
  disabled = false,
  isPlaying,
  shape,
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
  const Icon = isPlaying ? StopFilledIcon : PlayArrowFilledIcon;

  return (
    <ShortcutTooltip action={label} keys={shortcutKeys}>
      <BoardControlButton
        aria-label={label}
        aria-keyshortcuts={ariaKeyShortcuts}
        shape={shape}
        disabled={disabled}
        color="primary"
        onClick={handleClick}
        sx={(theme) => ({
          // Play and Stop fill less of their viewBox than Home and Backspace.
          [CONTROL_ICON_SIZE_PROPERTY]: "40px",
          [`&.${buttonClasses.disabled}`]: disabledSx(theme),
        })}
      >
        <Icon />
      </BoardControlButton>
    </ShortcutTooltip>
  );
}

// The darker Play fill needs a brighter icon to match Backspace's contrast.
function disabledSx(theme: Theme) {
  const { primary, action } = theme.vars.palette;

  return {
    color: theme.alpha(primary.main, 0.5),
    backgroundColor: theme.alpha(primary.main, action.activatedOpacity),
    ...theme.applyStyles("dark", { color: theme.alpha(primary.main, 0.55) }),
  };
}
