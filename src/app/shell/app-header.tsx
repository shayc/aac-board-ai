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
import useMediaQuery from "@mui/material/useMediaQuery";
import { m } from "@paraglide/messages.js";
import { useCommunicationLanguage } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { useEndSide, useStartSide } from "@shared/theme/rtl";
import { maxSafeAreaGutter, safeAreaGutter } from "@shared/theme/safe-area";
import {
  LANDSCAPE_HEADER_SIDE_WIDTH,
  landscapeHeaderSx,
  shortLandscape,
} from "@shared/theme/short-landscape";
import { NewsstandIcon, SettingsIcon } from "@shared/ui/icons";
import { useRouteLoaderData } from "react-router";

interface AppHeaderProps {
  onOpenLibrary: () => void;
  onOpenSettings: () => void;
}

export function AppHeader({ onOpenLibrary, onOpenSettings }: AppHeaderProps) {
  const t = useTranslate();
  const { direction } = useCommunicationLanguage();
  const startSide = useStartSide();
  const endSide = useEndSide();
  const isShortLandscape = useMediaQuery(shortLandscape);
  const boards =
    useRouteLoaderData<typeof boardSetLoader>(BOARD_SET_ROUTE_ID)?.boards;

  return (
    <AppBar
      position="static"
      sx={(theme) => ({
        [shortLandscape(theme)]: {
          gridArea: "1 / 1",
          alignSelf: "start",
          mt: maxSafeAreaGutter(8, "top"),
          // Leave the center available to the message and suggestions.
          pointerEvents: "none",
        },
      })}
    >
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
          [shortLandscape(theme)]: {
            ...landscapeHeaderSx,
            ...toolbarGutters(theme, 1),
            minHeight: 64,
          },
        })}
      >
        <Tooltip title={t(m.libraryOpen)} placement={endSide}>
          <IconButton
            aria-label={t(m.libraryOpen)}
            size="large"
            onClick={onOpenLibrary}
            sx={{
              justifySelf: isShortLandscape ? "center" : "start",
              pointerEvents: "auto",
            }}
          >
            <NewsstandIcon />
          </IconButton>
        </Tooltip>

        <Box
          dir={isShortLandscape ? direction : undefined}
          sx={{
            minWidth: 0,
            pointerEvents: "auto",
            ...(isShortLandscape && {
              width: LANDSCAPE_HEADER_SIDE_WIDTH,
              justifySelf: "self-start",
            }),
          }}
        >
          {boards && (
            <BoardSelector boards={boards} compact={isShortLandscape} />
          )}
        </Box>

        <Tooltip title={t(m.settingsOpen)} placement={startSide}>
          <IconButton
            aria-label={t(m.settingsOpen)}
            size="large"
            onClick={onOpenSettings}
            sx={{
              justifySelf: isShortLandscape ? "center" : "end",
              pointerEvents: "auto",
            }}
          >
            <SettingsIcon />
          </IconButton>
        </Tooltip>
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
