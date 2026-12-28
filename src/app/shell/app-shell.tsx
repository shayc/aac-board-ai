import { OnboardingDialog } from "@app/onboarding/onboarding-dialog";
import { useOnboarding } from "@app/onboarding/use-onboarding";
import type { boardLoader } from "@app/routing/board-set/board-loader";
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
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { useEndSide, useStartSide } from "@shared/theme/rtl";
import { shortLandscape } from "@shared/theme/short-landscape";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import { NewsstandIcon, SettingsIcon } from "@shared/ui/icons";
import { useState } from "react";
import { Outlet, useRouteLoaderData } from "react-router";
import { AppHeader } from "./app-header";
import { LibraryDrawer } from "./library-drawer";

type Drawer = "library" | "settings";

export function AppShell() {
  const [openDrawer, setOpenDrawer] = useState<Drawer | null>(null);
  const board = useRouteLoaderData<typeof boardLoader>("board");
  const isShortLandscape = useMediaQuery(shortLandscape);
  const t = useTranslate();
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

  const headerButtons = {
    libraryButton: (
      <Tooltip title={t(m.libraryOpen)} placement={endSide}>
        <IconButton
          aria-label={t(m.libraryOpen)}
          size="large"
          onClick={() => setOpenDrawer("library")}
          sx={{ justifySelf: "start" }}
        >
          <NewsstandIcon />
        </IconButton>
      </Tooltip>
    ),
    settingsButton: (
      <Tooltip title={t(m.settingsOpen)} placement={startSide}>
        <IconButton
          aria-label={t(m.settingsOpen)}
          size="large"
          onClick={() => setOpenDrawer("settings")}
          sx={{ justifySelf: "end" }}
        >
          <SettingsIcon />
        </IconButton>
      </Tooltip>
    ),
  };
  const landscape = board && isShortLandscape ? headerButtons : undefined;

  function handleDrawerClose() {
    setOpenDrawer(null);
  }

  return (
    <Box
      {...fileDrop.rootProps}
      sx={{ display: "flex", flexDirection: "column", height: "100svh" }}
    >
      {!landscape && <AppHeader {...headerButtons} />}

      <Box
        component="main"
        sx={(theme) => ({
          flexGrow: 1,
          overflow: "auto",
          // Leave room for the outline around a row when a button scrolls into view.
          scrollPaddingBlock: theme.spacing(2),
        })}
      >
        <Outlet context={landscape} />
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
