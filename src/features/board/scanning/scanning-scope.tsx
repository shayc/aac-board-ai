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
  SCAN_OUTLINED_SELECTOR,
} from "./scan-targets";
import { useScanningPreferences } from "./scanning-preferences-store";
import { SwitchScanner } from "./switch-scanner";

interface ScanningScopeProps {
  children: ReactNode;
  isNavigating?: boolean;
}

export function ScanningScope({
  children,
  isNavigating = false,
}: ScanningScopeProps) {
  const scopeRef = useRef<HTMLDivElement>(null);
  const { isEnabled, method, intervalMs } = useScanningPreferences();

  return (
    <Box ref={scopeRef} sx={scopeSx}>
      {isEnabled && (
        <SwitchScanner
          key={method}
          isNavigating={isNavigating}
          scopeRef={scopeRef}
          method={method}
          intervalMs={intervalMs}
        />
      )}

      {children}
    </Box>
  );
}

function scopeSx(theme: Theme) {
  return {
    display: "contents",
    // Doubled so the highlight also wins on a control that has keyboard focus.
    [`&& ${SCAN_OUTLINED_SELECTOR}`]: {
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
    // Two outlined controls would leave it unclear which one a switch selects.
    [`&:has(${SCAN_HIGHLIGHTED_SELECTOR}) :is(.${buttonBaseClasses.focusVisible}, :focus-visible):not(${SCAN_OUTLINED_SELECTOR})`]:
      {
        outline: "none",
      },
  };
}
