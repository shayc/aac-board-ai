import {
  BOARD_SET_ROUTE_ID,
  type boardSetLoader,
} from "@app/routing/board-set/board-set-loader";
import { BoardSelector } from "@features/board";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import type { Theme } from "@mui/material/styles";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForLTR, useEndSide, useStartSide } from "@shared/theme/rtl";
import { safeAreaGutter } from "@shared/theme/safe-area";
import { shortLandscape } from "@shared/theme/short-landscape";
import { SettingsIcon, ViewSidebarIcon } from "@shared/ui/icons";
import { InterfaceLockButton } from "@shared/ui/interface-lock-button";
import { useRouteLoaderData } from "react-router";
import type { AppMode } from "./app-mode";

interface AppHeaderProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  onOpenLibrary: () => void;
  onOpenSettings: () => void;
}

export function AppHeader({
  mode,
  onModeChange,
  onOpenLibrary,
  onOpenSettings,
}: AppHeaderProps) {
  const t = useTranslate();
  const startSide = useStartSide();
  const endSide = useEndSide();
  const boards =
    useRouteLoaderData<typeof boardSetLoader>(BOARD_SET_ROUTE_ID)?.boards;
  const isEditing = mode === "edit";

  return (
    <AppBar position="static">
      <Toolbar
        disableGutters
        sx={(theme) => ({
          display: "grid",
          gridTemplateColumns: "1fr minmax(0, auto) 1fr",
          alignItems: "center",
          gap: theme.spacing(2),
          ...toolbarGutters(theme, 3),
          [theme.breakpoints.down("sm")]: toolbarGutters(theme, 2),
          [shortLandscape(theme)]: toolbarGutters(theme, 2),
        })}
      >
        {isEditing && (
          <Tooltip title={t(m.libraryOpen)} placement={endSide}>
            <IconButton
              aria-label={t(m.libraryOpen)}
              size="large"
              onClick={onOpenLibrary}
              sx={{ justifySelf: "start" }}
            >
              <ViewSidebarIcon sx={flipForLTR} />
            </IconButton>
          </Tooltip>
        )}

        {/* The explicit column keeps the board name centered without the library button. */}
        <Box sx={{ gridColumn: 2, minWidth: 0 }}>
          {boards && <BoardSelector boards={boards} />}
        </Box>

        <Box sx={{ display: "flex", justifySelf: "end" }}>
          {isEditing && (
            <Tooltip title={t(m.settingsOpen)} placement={startSide}>
              <IconButton
                aria-label={t(m.settingsOpen)}
                size="large"
                onClick={onOpenSettings}
              >
                <SettingsIcon />
              </IconButton>
            </Tooltip>
          )}
          <InterfaceLockButton
            isLocked={!isEditing}
            onChange={(isLocked) => onModeChange(isLocked ? "play" : "edit")}
          />
        </Box>
      </Toolbar>
    </AppBar>
  );
}

function toolbarGutters(theme: Theme, units: number) {
  return {
    pl: safeAreaGutter(theme.spacing(units), "left"),
    pr: safeAreaGutter(theme.spacing(units), "right"),
  };
}
