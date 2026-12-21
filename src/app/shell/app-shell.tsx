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
import { ErrorBoundary } from "@shared/ui/error-boundary";
import { useState } from "react";
import { Outlet } from "react-router";
import { AppHeader } from "./app-header";
import type { AppMode } from "./app-mode";
import { LibraryDrawer } from "./library-drawer";

type Drawer = "library" | "settings";

export function AppShell() {
  const [mode, setMode] = useState<AppMode>("play");
  const [openDrawer, setOpenDrawer] = useState<Drawer | null>(null);
  const onboarding = useOnboarding();
  const fileDrop = useBoardFileDrop();
  const activeBoardSetId = useActiveBoardSetId();
  const revalidateBoardSet = useRevalidateBoardSet();

  useLaunchHandler();
  useTranslateBoardSets({
    activeBoardSetId,
    onBoardsTranslated: revalidateBoardSet,
  });

  function handleDrawerClose() {
    setOpenDrawer(null);
  }

  return (
    <Box
      {...fileDrop.rootProps}
      sx={{ display: "flex", flexDirection: "column", height: "100svh" }}
    >
      <AppHeader
        mode={mode}
        onModeChange={setMode}
        onOpenLibrary={() => setOpenDrawer("library")}
        onOpenSettings={() => setOpenDrawer("settings")}
      />

      <Box
        component="main"
        sx={(theme) => ({
          flexGrow: 1,
          overflow: "auto",
          // Leave room for the outline around a row when a button scrolls into view.
          scrollPaddingBlock: theme.spacing(2),
        })}
      >
        <Outlet />
      </Box>

      <LibraryDrawer
        open={openDrawer === "library"}
        onClose={handleDrawerClose}
      />

      <SettingsDrawer
        open={openDrawer === "settings"}
        onClose={handleDrawerClose}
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
