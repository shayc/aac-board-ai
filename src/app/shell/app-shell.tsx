import { OnboardingDialog } from "@app/onboarding/onboarding-dialog";
import { useOnboarding } from "@app/onboarding/use-onboarding";
import {
  BOARD_ROUTE_ID,
  type boardLoader,
} from "@app/routing/board-set/board-loader";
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
import { shortLandscape } from "@shared/theme/short-landscape";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import { useState } from "react";
import { Outlet, useRouteLoaderData } from "react-router";
import { AppHeader } from "./app-header";
import { LibraryDrawer } from "./library-drawer";

type Drawer = "library" | "settings";

export function AppShell() {
  const [openDrawer, setOpenDrawer] = useState<Drawer | null>(null);
  const board = useRouteLoaderData<typeof boardLoader>(BOARD_ROUTE_ID);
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
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        height: "100svh",
        // The landscape board and header share the top row and scroll together.
        [shortLandscape(theme)]: board && {
          display: "grid",
          gridTemplate: "100% / minmax(0, 1fr)",
          overflow: "auto",
        },
      })}
    >
      <AppHeader
        onOpenLibrary={() => setOpenDrawer("library")}
        onOpenSettings={() => setOpenDrawer("settings")}
      />

      <Box
        component="main"
        sx={(theme) => ({
          flexGrow: 1,
          gridArea: "1 / 1",
          [shortLandscape(theme)]: board && { overflow: "visible" },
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
