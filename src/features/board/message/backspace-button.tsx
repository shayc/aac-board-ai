import { buttonClasses } from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { BackspaceIcon } from "@shared/ui/icons";
import { ShortcutTooltip } from "@shared/ui/shortcut-tooltip";
import { mergeProps, useLongPress, usePress } from "react-aria";
import { BoardControlButton } from "../board-control-button";
import {
  BACKSPACE_INSET_PX,
  COMPACT_ROW_HEIGHT_PX,
  NARROW_LANDSCAPE,
  narrowControlSx,
} from "../board-control-sizes";
import { BOARD_SHORTCUT_ARIA_KEYS } from "../shortcuts/resolve-board-shortcut";
import type { BoardShortcutLabels } from "../shortcuts/use-board-shortcut-labels";

const LONG_PRESS_THRESHOLD_MS = 600;
const BACKSPACE_SIZE = COMPACT_ROW_HEIGHT_PX - 2 * BACKSPACE_INSET_PX;

interface BackspaceButtonProps {
  compact?: boolean;
  disabled?: boolean;
  shortcutLabels: Pick<BoardShortcutLabels, "clear" | "spokenClear">;
  onPress: () => void;
  onLongPress: () => void;
}

export function BackspaceButton({
  compact = false,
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
        label={compact ? undefined : t(m.boardDelete)}
        aria-keyshortcuts={BOARD_SHORTCUT_ARIA_KEYS.backspace}
        data-pressed={isPressed || undefined}
        sx={[
          compact && backspaceSx,
          (theme) => ({
            // Touch and Space can start a press without matching :active.
            "&[data-pressed]::before": {
              opacity: theme.vars.palette.action.activatedOpacity,
              transitionDuration: "0ms",
            },
          }),
        ]}
      >
        <BackspaceIcon sx={flipForRTL} />
      </BoardControlButton>
    </ShortcutTooltip>
  );
}

// The bar uses the light scheme in both themes. Keep the fill when disabled
// so the button retains its shape. The grey bar in dark mode needs a darker
// disabled icon for contrast.
function backspaceSx(theme: Theme) {
  const { action, primary, grey } = theme.vars.palette;
  const fill = theme.alpha(primary.main, action.activatedOpacity);

  return {
    width: BACKSPACE_SIZE,
    height: BACKSPACE_SIZE,
    [NARROW_LANDSCAPE]: narrowControlSx,

    color: grey[800],
    [`&, &.${buttonClasses.disabled}`]: {
      backgroundColor: fill,
    },
    [`&:hover:not(.${buttonClasses.disabled})`]: {
      backgroundColor: theme.alpha(
        primary.main,
        `${action.activatedOpacity} + ${action.hoverOpacity}`,
      ),
      // A tap leaves hover stuck on a touch screen, where MUI clears the fill.
      "@media (hover: none)": {
        backgroundColor: fill,
      },
    },
    [`&.${buttonClasses.disabled}`]: {
      ...theme.applyStyles("dark", { color: theme.vars.palette.text.disabled }),
      // aria-disabled keeps focus but doesn't get the native disabled color.
      "@media (forced-colors: active)": { color: "GrayText" },
    },
  } as const;
}
