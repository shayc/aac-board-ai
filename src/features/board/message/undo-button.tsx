import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { shortLandscape } from "@shared/theme/short-landscape";
import { UndoIcon } from "@shared/ui/icons";
import { ShortcutTooltip } from "@shared/ui/shortcut-tooltip";
import { BoardControlButton } from "../board-control-button";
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
      <BoardControlButton
        data-board-control="undo"
        label={t(m.boardUndo)}
        aria-label={action}
        aria-keyshortcuts={BOARD_SHORTCUT_ARIA_KEYS.undo}
        tabIndex={disabled ? -1 : 0}
        disabled={disabled}
        onClick={onUndo}
        sx={(theme) => ({
          "&&": {
            flex: "none",
            flexDirection: "column",
            gap: 0.25,
            minWidth: 64,
            width: "min-content",
            maxWidth: "6rem",
            height: "clamp(64px, 3em, 84px)",
            // Give enlarged, two-line labels room before shrinking the text.
            "& > svg": { flexShrink: 1, minHeight: 0 },
            "& > span": {
              flexShrink: 0,
              maxWidth: "100%",
              whiteSpace: "normal",
              lineHeight: 1.1,
            },
            [shortLandscape(theme)]: {
              height: 48,
              minWidth: 48,
              "& > span": { display: "none" },
            },
          },
        })}
      >
        <UndoIcon sx={flipForRTL} />
      </BoardControlButton>
    </ShortcutTooltip>
  );
}
