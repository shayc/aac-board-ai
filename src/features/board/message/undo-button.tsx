import { buttonClasses } from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import { svgIconClasses } from "@mui/material/SvgIcon";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { shortLandscape } from "@shared/theme/short-landscape";
import { FocusableButton } from "@shared/ui/focusable-button";
import { UndoIcon } from "@shared/ui/icons";
import { ShortcutTooltip } from "@shared/ui/shortcut-tooltip";
import { BOARD_CONTROL_RADIUS } from "../board-control-sizes";
import { BOARD_SHORTCUT_ARIA_KEYS } from "../shortcuts/resolve-board-shortcut";

interface UndoButtonProps {
  disabled: boolean;
  shortcut: string;
  onUndo: () => void;
}

export function UndoButton({ disabled, shortcut, onUndo }: UndoButtonProps) {
  const t = useTranslate();
  const action = t(m.messageUndo);

  return (
    <ShortcutTooltip action={action} keys={shortcut}>
      <FocusableButton
        data-board-control="undo"
        aria-label={action}
        aria-keyshortcuts={BOARD_SHORTCUT_ARIA_KEYS.undo}
        color="inherit"
        size="large"
        disabled={disabled}
        onClick={onUndo}
        sx={undoButtonSx}
      >
        <UndoIcon sx={flipForRTL} />
        <span>{t(m.boardUndo)}</span>
      </FocusableButton>
    </ShortcutTooltip>
  );
}

function undoButtonSx(theme: Theme) {
  return {
    flexDirection: "column",
    flexShrink: 0,
    gap: 0.25,
    width: "min-content",
    minWidth: 64,
    maxWidth: "6rem",
    height: "clamp(64px, 3em, 84px)",
    p: 0,
    borderRadius: BOARD_CONTROL_RADIUS,
    fontSize: theme.typography.pxToRem(15),
    fontWeight: 600,
    lineHeight: 1.1,
    // Give enlarged, two-line labels room before shrinking the text.
    [`& .${svgIconClasses.root}`]: {
      flexShrink: 1,
      minHeight: 0,
      fontSize: 28,
    },
    "& > span": {
      flexShrink: 0,
      maxWidth: "100%",
      overflow: "hidden",
      textOverflow: "ellipsis",
    },
    [`&.${buttonClasses.disabled}`]: {
      color: theme.vars.palette.text.disabled,
      "@media (forced-colors: active)": { color: "GrayText" },
    },
    [theme.breakpoints.down(980)]: { fontSize: theme.typography.pxToRem(14) },
    [shortLandscape(theme)]: {
      height: 48,
      minWidth: 48,
      "& > span": { display: "none" },
    },
  } as const;
}
