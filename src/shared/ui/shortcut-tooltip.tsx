import Tooltip from "@mui/material/Tooltip";
import { m } from "@paraglide/messages.js";
import { isolateLTR } from "@shared/language/bidi-isolate";
import { useTranslate } from "@shared/language/use-translate";
import type { ReactElement } from "react";

interface ShortcutTooltipProps {
  controlLabel?: string;
  action: string;
  keys: string;
  children: ReactElement;
}

/**
 * Shows a control's keyboard shortcut while the control has keyboard focus.
 * Head-pointer and eye-gaze users rest on targets to select them, so hover
 * would cover what they aim at, and touch has no keys to learn.
 */
export function ShortcutTooltip({
  controlLabel,
  action,
  keys,
  children,
}: ShortcutTooltipProps) {
  const t = useTranslate();
  const shortcut = t(m.shortcutTooltip, { action, shortcut: isolateLTR(keys) });

  return (
    <Tooltip
      title={controlLabel ? `${controlLabel}\n${shortcut}` : shortcut}
      slotProps={{ tooltip: { sx: { whiteSpace: "pre-line" } } }}
      placement="top"
      disableHoverListener
      disableTouchListener
    >
      {children}
    </Tooltip>
  );
}
