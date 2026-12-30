import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import { maxSafeAreaGutter } from "@shared/theme/safe-area";
import {
  LANDSCAPE_HEADER_SIDE_WIDTH,
  LANDSCAPE_RAIL_WIDTH,
  landscapeHeaderSx,
} from "@shared/theme/short-landscape";
import type { ReactNode } from "react";
import { BOARD_CONTROL_RADIUS } from "./board-control-sizes";
import { HEADER_GAP, PAGE_MARGIN, SCROLL_CLEARANCE } from "./board-spacing";
import {
  SCAN_OUTLINE_REACH_PX,
  scanControlsGroupProps,
  scanGroupProps,
} from "./scanning/scan-targets";

const PHONE_ACTION_GAP = 0.75;

export type BoardLayoutMode = "inline" | "bottom" | "rails";

interface BoardLayoutProps {
  layout: BoardLayoutMode;
  messageBar: ReactNode;
  suggestions: ReactNode;
  navigation: ReactNode;
  deleteButton: ReactNode;
  playButton: ReactNode;
  children: ReactNode;
}

export function BoardLayout({
  layout,
  messageBar,
  suggestions,
  navigation,
  deleteButton,
  playButton,
  children,
}: BoardLayoutProps) {
  const hasRails = layout === "rails";
  const areControlsInline = layout === "inline";

  // Keep Delete independently selectable after Speak on portrait phones.
  const deleteControl = (
    <Box
      {...(layout === "bottom" && scanGroupProps)}
      sx={(theme) => ({
        display: "flex",
        borderRadius: BOARD_CONTROL_RADIUS,
        flex: { xs: "1 1 auto", sm: "none" },
        minWidth: 48,
        marginInlineStart: "auto",
        ...(layout === "bottom" && {
          position: "relative",
          "&::before": {
            content: '""',
            position: "absolute",
            insetInlineStart: theme.spacing(-PHONE_ACTION_GAP / 2),
            alignSelf: "center",
            height: 28,
            borderInlineStart: "1px solid currentColor",
            opacity: 0.2,
            pointerEvents: "none",
          },
        }),
      })}
    >
      {deleteButton}
    </Box>
  );

  // Only move the controls. Suggestions keep their focus and AI sessions across layouts.
  return (
    <Stack sx={hasRails ? landscapeSx : { height: "100%" }}>
      <Box sx={hasRails ? landscapeHeaderSx : undefined}>
        <Stack
          direction={hasRails ? "row" : "column"}
          sx={
            hasRails
              ? landscapeMessageSx
              : { width: "100%", gap: 2, pt: HEADER_GAP, px: PAGE_MARGIN }
          }
        >
          {messageBar}
          <Stack
            {...(areControlsInline && scanControlsGroupProps)}
            direction="row"
            sx={hasRails ? headerSideSx : actionRowSx}
          >
            {areControlsInline && navigation}
            {suggestions}
            {areControlsInline && deleteControl}
            {areControlsInline && playButton}
          </Stack>
        </Stack>
      </Box>

      <Stack
        direction="row"
        sx={{
          // A 0% basis can leave an empty scrollbar in Chromium when the grid just fits.
          flex: "1 1 0",
          minHeight: hasRails ? 160 : 0,
          gap: 1,
        }}
      >
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            ...(hasRails
              ? { m: `-${SCAN_OUTLINE_REACH_PX}px` }
              : { py: SCROLL_CLEARANCE }),
          }}
        >
          {children}
        </Box>
        {hasRails && (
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
      {layout === "bottom" && (
        <Stack
          {...scanGroupProps}
          direction="row"
          sx={(theme) => ({
            ...actionRowSx,
            mx: PAGE_MARGIN,
            mb: maxSafeAreaGutter(theme.spacing(PAGE_MARGIN.xs), "bottom"),
          })}
        >
          {navigation}
          {deleteControl}
          {playButton}
        </Stack>
      )}
    </Stack>
  );
}

const actionRowSx = {
  alignItems: "center",
  borderRadius: BOARD_CONTROL_RADIUS,
  gap: { xs: PHONE_ACTION_GAP, sm: 2 },
  "&:empty": { display: "none" },
} as const;

const landscapeSx = {
  height: "100%",
  p: 1,
  pt: maxSafeAreaGutter(8, "top"),
  pb: maxSafeAreaGutter(8, "bottom"),
  gap: 1,
} as const;

const headerSideSx = {
  width: LANDSCAPE_HEADER_SIDE_WIDTH,
  flexShrink: 0,
} as const;

const landscapeMessageSx = {
  // Reserve the picker's column in the shared header row.
  "&::before": { content: '""', ...headerSideSx },
  "& > :last-child:empty": { display: "none" },
  gridColumn: 2,
  alignItems: "center",
  gap: 0.75,
  minWidth: 0,
} as const;

const railSx = {
  borderRadius: BOARD_CONTROL_RADIUS,
  width: LANDSCAPE_RAIL_WIDTH,
  justifyContent: "space-between",
  "& > button": {
    width: "100%",
    minWidth: 0,
    height: "min(44%, 104px)",
    flexDirection: "column",
    "& > span": { maxWidth: "100%" },
    gap: 0.25,
    flex: "none",
  },
} as const;
