import { OnboardingDialog } from "@app/onboarding/onboarding-dialog";
import { useOnboarding } from "@app/onboarding/use-onboarding";
import { useRevalidateBoardSet } from "@app/routing/board-set/use-revalidate-board-set";
import { SettingsDrawer } from "@app/settings/settings-drawer";
import {
  BoardFileDropOverlay,
  useActiveBoardSetId,
  useBoardFileDrop,
  useLaunchHandler,
  useTranslateBoardSets,
} from "@features/library";
import Box from "@mui/material/Box";
import { useEndSide, useStartSide } from "@shared/theme/rtl";
import { safeAreaInset } from "@shared/theme/safe-area";
import {
  BOARD_PAGE_CONTAINER,
  shortLandscape,
} from "@shared/theme/short-landscape";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import { useState } from "react";
import { Outlet } from "react-router";
import { AppHeader } from "./app-header";
import { LibraryDrawer } from "./library-drawer";

export function AppShell() {
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const startSide = useStartSide();
  const endSide = useEndSide();
  const onboarding = useOnboarding();
  const fileDrop = useBoardFileDrop();
  const activeBoardSetId = useActiveBoardSetId();
  const revalidateBoardSet = useRevalidateBoardSet();

  useLaunchHandler();
  useTranslateBoardSets({
    activeBoardSetId,
    onBoardsTranslated: revalidateBoardSet,
  });

  return (
    <Box
      {...fileDrop.rootProps}
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        height: "100svh",
        [shortLandscape(theme)]: {
          // Center the header and board in the usable space between cutouts.
          marginInlineStart: safeAreaInset(startSide),
          marginInlineEnd: safeAreaInset(endSide),
          "&:has(main [data-communication-board])": {
            container: `${BOARD_PAGE_CONTAINER} / size`,
          },
        },
      })}
    >
      <AppHeader
        onOpenLibrary={() => setIsLibraryOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <Box component="main" sx={{ flexGrow: 1, overflow: "auto" }}>
        <Outlet />
      </Box>

      <LibraryDrawer
        open={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
      />

      <SettingsDrawer
        open={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      <ErrorBoundary fallback={null}>
        <OnboardingDialog
          open={onboarding.shouldShow}
          onClose={onboarding.dismiss}
        />
      </ErrorBoundary>

      <BoardFileDropOverlay open={fileDrop.isDraggingFiles} />
    </Box>
  );
}
