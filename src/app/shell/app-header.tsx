import {
  BOARD_SET_ROUTE_ID,
  type boardSetLoader,
} from "@app/routing/board-set/board-set-loader";
import { BoardSelector } from "@features/board";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import Toolbar from "@mui/material/Toolbar";
import { safeAreaGutter } from "@shared/theme/safe-area";
import { shortLandscape } from "@shared/theme/short-landscape";
import type { ReactNode } from "react";
import { useRouteLoaderData } from "react-router";

export interface AppHeaderProps {
  libraryButton: ReactNode;
  settingsButton: ReactNode;
}

export function AppHeader({ libraryButton, settingsButton }: AppHeaderProps) {
  const boards =
    useRouteLoaderData<typeof boardSetLoader>(BOARD_SET_ROUTE_ID)?.boards;

  return (
    <AppBar position="static">
      <Toolbar
        disableGutters
        sx={(theme) => ({
          display: "grid",
          gridTemplateColumns: "1fr minmax(0, auto) 1fr",
          alignItems: "center",
          gap: theme.spacing(2),
          [theme.breakpoints.down(375)]: { gap: 1 },
          ...toolbarGutters(theme, 3),
          [theme.breakpoints.down("sm")]: toolbarGutters(theme, 2),
          [shortLandscape(theme)]: toolbarGutters(theme, 2),
        })}
      >
        {libraryButton}

        <Box sx={{ minWidth: 0 }}>
          {boards && <BoardSelector boards={boards} />}
        </Box>

        {settingsButton}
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
