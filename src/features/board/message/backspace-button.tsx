import IconButton, { iconButtonClasses } from "@mui/material/IconButton";
import type { Theme } from "@mui/material/styles";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { focusableDisabledProps } from "@shared/ui/focusable-disabled";
import { BackspaceIcon } from "@shared/ui/icons";
import { ShortcutTooltip } from "@shared/ui/shortcut-tooltip";
import { mergeProps, useLongPress, usePress } from "react-aria";
import {
  BACKSPACE_SIZE,
  controlIconSx,
  NARROW_LANDSCAPE,
  narrowControlSx,
} from "../board-control-sizes";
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
      <IconButton
        {...mergeProps(pressProps, longPressProps)}
        {...focusableDisabledProps(disabled)}
        aria-label={t(m.messageBackspace)}
        aria-keyshortcuts={BOARD_SHORTCUT_ARIA_KEYS.backspace}
        data-pressed={isPressed || undefined}
        sx={backspaceSx}
      >
        <BackspaceIcon fontSize="inherit" sx={flipForRTL} />
      </IconButton>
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
    flexShrink: 0,
    width: BACKSPACE_SIZE,
    height: BACKSPACE_SIZE,
    [NARROW_LANDSCAPE]: narrowControlSx,
    ...controlIconSx(theme),
    color: grey[800],
    [`&, &.${iconButtonClasses.disabled}`]: {
      backgroundColor: fill,
    },
    // Touch and Space can start a press without matching :active.
    "&[data-pressed]::before": {
      opacity: action.activatedOpacity,
      transitionDuration: "0ms",
    },
    [`&:hover:not(.${iconButtonClasses.disabled})`]: {
      backgroundColor: theme.alpha(
        primary.main,
        `${action.activatedOpacity} + ${action.hoverOpacity}`,
      ),
      // A tap leaves hover stuck on a touch screen, where MUI clears the fill.
      "@media (hover: none)": {
        backgroundColor: fill,
      },
    },
    [`&.${iconButtonClasses.disabled}`]: {
      ...theme.applyStyles("dark", { color: theme.vars.palette.text.disabled }),
      // aria-disabled keeps focus but doesn't get the native disabled color.
      "@media (forced-colors: active)": { color: "GrayText" },
    },
  } as const;
}
