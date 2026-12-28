import Box from "@mui/material/Box";
import { buttonBaseClasses } from "@mui/material/ButtonBase";
import { buttonGroupClasses } from "@mui/material/ButtonGroup";
import type { Theme } from "@mui/material/styles";
import { type ReactNode, useRef } from "react";
import {
  SCAN_GROUP_SELECTOR,
  SCAN_HIGHLIGHTED_EXIT_SELECTOR,
  SCAN_HIGHLIGHTED_SELECTOR,
  SCAN_OUTLINE_OFFSET_PX,
  SCAN_OUTLINE_WIDTH_PX,
} from "./scan-targets";
import { useScanningPreferences } from "./scanning-preferences-store";
import { SwitchScanner } from "./switch-scanner";

interface ScanningScopeProps {
  children: ReactNode;
  isNavigating: boolean;
}

export function ScanningScope({ children, isNavigating }: ScanningScopeProps) {
  const scopeRef = useRef<HTMLDivElement>(null);
  const { isEnabled, method, intervalMs } = useScanningPreferences();

  return (
    <Box ref={scopeRef} sx={scopeSx}>
      {children}

      {/* Reveal the scan target after the grid restores keyboard focus. */}
      {isEnabled && (
        <SwitchScanner
          key={method}
          isNavigating={isNavigating}
          scopeRef={scopeRef}
          method={method}
          intervalMs={intervalMs}
        />
      )}
    </Box>
  );
}

function scopeSx(theme: Theme) {
  return {
    display: "contents",
    // Doubled so the highlight also wins on a control that has keyboard focus.
    [`&& ${SCAN_HIGHLIGHTED_SELECTOR}`]: {
      outline: `${SCAN_OUTLINE_WIDTH_PX}px solid ${theme.vars.palette.primary.main}`,
      outlineOffset: SCAN_OUTLINE_OFFSET_PX,
      // On phones the outlines above and below the grid extend into its scroll area.
      zIndex: 1,
      [`&${SCAN_HIGHLIGHTED_EXIT_SELECTOR}`]: { outlineStyle: "dashed" },
      // MUI raises a keyboard-focused sibling to 1, covering the shared edge.
      [`&.${buttonGroupClasses.grouped}`]: { zIndex: 2 },
    },
    [`& ${SCAN_GROUP_SELECTOR}${SCAN_HIGHLIGHTED_SELECTOR}`]: {
      borderRadius: theme.vars.shape.borderRadiusFull,
      "&[role='row']": { borderRadius: theme.vars.shape.borderRadiusSm },
    },
    // Adjacent phone navigation buttons have only 6px between them.
    [theme.breakpoints.down("sm")]: {
      [`&& ${SCAN_HIGHLIGHTED_SELECTOR}:has(+ ${SCAN_HIGHLIGHTED_SELECTOR}), && ${SCAN_HIGHLIGHTED_SELECTOR} + ${SCAN_HIGHLIGHTED_SELECTOR}`]:
        {
          outlineOffset: -2,
        },
    },
    // Suppress keyboard focus outlines outside the current scan selection.
    [`&:has(${SCAN_HIGHLIGHTED_SELECTOR}) :is(.${buttonBaseClasses.focusVisible}, :focus-visible):not(${SCAN_HIGHLIGHTED_SELECTOR})`]:
      {
        outline: "none",
      },
  };
}
