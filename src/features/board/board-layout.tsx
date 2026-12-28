import type { BoardSummary } from "@features/library";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import { maxSafeAreaGutter } from "@shared/theme/safe-area";
import type { ReactNode } from "react";
import { HEADER_GAP, PAGE_MARGIN, SCROLL_CLEARANCE } from "./board-spacing";
import { BoardSelector } from "./navigation/board-selector";
import {
  SCAN_OUTLINE_REACH_PX,
  scanGroupProps,
  scanLastGroupProps,
} from "./scanning/scan-targets";

const RAIL_WIDTH = "clamp(64px, 9vw, 88px)";

export interface LandscapeControls {
  boards: readonly BoardSummary[];
  libraryButton: ReactNode;
  settingsButton: ReactNode;
}

interface BoardLayoutProps {
  landscape?: LandscapeControls;
  areControlsBelowGrid: boolean;
  messageBar: ReactNode;
  suggestions: ReactNode;
  navigation: ReactNode;
  deleteButton: ReactNode;
  playButton: ReactNode;
  children: ReactNode;
}

export function BoardLayout({
  landscape,
  areControlsBelowGrid,
  messageBar,
  suggestions,
  navigation,
  deleteButton,
  playButton,
  children,
}: BoardLayoutProps) {
  const actions = (
    <Stack
      {...(areControlsBelowGrid ? scanGroupProps : scanLastGroupProps)}
      direction="row"
      sx={(theme) => ({
        alignItems: "center",
        gap: { xs: 0.75, sm: 2 },
        ...(areControlsBelowGrid && {
          mx: PAGE_MARGIN,
          mb: maxSafeAreaGutter(theme.spacing(PAGE_MARGIN.xs), "bottom"),
        }),
      })}
    >
      {navigation}
      {!areControlsBelowGrid && suggestions}
      {/* Keep Delete independently selectable after Speak on portrait phones. */}
      <Box
        {...(areControlsBelowGrid && scanGroupProps)}
        sx={{
          display: "flex",
          flex: { xs: "1 1 auto", sm: "none" },
          minWidth: 48,
          marginInlineStart: "auto",
        }}
      >
        {deleteButton}
      </Box>
      {playButton}
    </Stack>
  );

  const belowMessage = areControlsBelowGrid ? suggestions : actions;

  // Keep the message and grid mounted so rotation preserves focus and the active cell.
  return (
    <Stack sx={landscape ? landscapeSx : { height: "100%" }}>
      <Stack direction="row" sx={landscape ? landscapeHeaderSx : undefined}>
        {landscape && <Box sx={utilitySx}>{landscape.libraryButton}</Box>}
        <Stack
          direction={landscape ? "row" : "column"}
          sx={
            landscape
              ? landscapeMessageSx
              : { width: "100%", gap: 2, pt: HEADER_GAP, px: PAGE_MARGIN }
          }
        >
          {landscape && (
            <Box sx={headerSideSx}>
              <BoardSelector boards={landscape.boards} compact />
            </Box>
          )}
          {messageBar}
          {landscape ? (
            <Box sx={headerSideSx}>{suggestions}</Box>
          ) : (
            belowMessage
          )}
        </Stack>
        {landscape && <Box sx={utilitySx}>{landscape.settingsButton}</Box>}
      </Stack>

      <Stack
        direction="row"
        sx={{ flex: 1, minHeight: landscape ? 160 : 0, gap: 1 }}
      >
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            ...(landscape
              ? { m: `-${SCAN_OUTLINE_REACH_PX}px` }
              : { py: SCROLL_CLEARANCE }),
          }}
        >
          {children}
        </Box>
        {landscape && (
          <>
            <Stack {...scanGroupProps} sx={{ ...railSx, order: -1 }}>
              {navigation}
            </Stack>
            <Stack {...scanGroupProps} sx={railSx}>
              {deleteButton}
              {playButton}
            </Stack>
          </>
        )}
      </Stack>
      {areControlsBelowGrid && actions}
    </Stack>
  );
}

const landscapeSx = {
  height: "100%",
  p: 1,
  pt: maxSafeAreaGutter(8, "top"),
  pb: maxSafeAreaGutter(8, "bottom"),
  gap: 1,
} as const;

const landscapeHeaderSx = {
  alignItems: "center",
  gap: 1,
  "@media (width < 400px)": { gap: 0 },
} as const;

const landscapeMessageSx = {
  alignItems: "center",
  gap: 1,
  flex: 1,
  minWidth: 0,
} as const;

const utilitySx = {
  display: "flex",
  justifyContent: "center",
  width: RAIL_WIDTH,
  "@media (width < 400px)": { width: 48 },
} as const;

const headerSideSx = {
  width: "clamp(56px, 25%, 204px)",
  flexShrink: 0,
  "&:empty": { display: "none" },
} as const;

const railSx = {
  width: RAIL_WIDTH,
  justifyContent: "space-between",
  "& button": {
    width: "100%",
    minWidth: 0,
    height: "min(44%, 104px)",
    flexDirection: "column",
    "& > span": { maxWidth: "100%" },
    gap: 0.25,
    flex: "none",
  },
} as const;
