import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { BackspaceIcon } from "@shared/ui/icons";
import { ShortcutTooltip } from "@shared/ui/shortcut-tooltip";
import { mergeProps, useLongPress, usePress } from "react-aria";
import { BoardControlButton } from "../board-control-button";
import { BOARD_SHORTCUT_ARIA_KEYS } from "../shortcuts/resolve-board-shortcut";
import type { BoardShortcutLabels } from "../shortcuts/use-board-shortcut-labels";

const LONG_PRESS_THRESHOLD_MS = 600;

interface BackspaceButtonProps {
  disabled?: boolean;
  shortcutLabels: Pick<BoardShortcutLabels, "clear" | "spokenClear">;
  onPress: () => void;
  onLongPress: () => void;
}

export function BackspaceButton({
  disabled = false,
  shortcutLabels,
  onPress,
  onLongPress,
}: BackspaceButtonProps) {
  const t = useTranslate();
  const { pressProps, isPressed } = usePress({ isDisabled: disabled, onPress });

  const { longPressProps } = useLongPress({
    accessibilityDescription: t(m.messageBackspaceLongPressHint, {
      shortcut: shortcutLabels.spokenClear,
    }),
    isDisabled: disabled,
    threshold: LONG_PRESS_THRESHOLD_MS,
    onLongPress,
  });

  return (
    <ShortcutTooltip action={t(m.messageClear)} keys={shortcutLabels.clear}>
      <BoardControlButton
        {...mergeProps(pressProps, longPressProps)}
        disabled={disabled}
        variant="text"
        data-board-control="delete"
        aria-label={t(m.messageBackspace)}
        label={t(m.boardDelete)}
        aria-keyshortcuts={BOARD_SHORTCUT_ARIA_KEYS.backspace}
        data-pressed={isPressed || undefined}
        sx={(theme) => ({
          // Touch and Space can start a press without matching :active.
          "&[data-pressed]::before": {
            opacity: theme.vars.palette.action.activatedOpacity,
            transitionDuration: "0ms",
          },
        })}
      >
        <BackspaceIcon sx={flipForRTL} />
      </BoardControlButton>
    </ShortcutTooltip>
  );
}
