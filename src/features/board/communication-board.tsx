import type { Board, BoardButton } from "@features/library";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import useMediaQuery from "@mui/material/useMediaQuery";
import { m } from "@paraglide/messages.js";
import { useCommunicationLanguage } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { DirectionalThemeProvider } from "@shared/theme/directional-theme-provider";
import { maxSafeAreaGutter, safeAreaInset } from "@shared/theme/safe-area";
import { shortLandscape } from "@shared/theme/short-landscape";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import { useLayoutEffect, useRef } from "react";
import {
  BOTTOM_CONTROLS_INSET,
  HEADER_GAP,
  PAGE_MARGIN,
  SCROLL_CLEARANCE,
} from "./board-spacing";
import { Grid, type GridItemProps } from "./grid/grid";
import { BackspaceButton } from "./message/backspace-button";
import type { Message } from "./message/message";
import { MessageBar } from "./message/message-bar";
import { useMessagePreferences } from "./message/message-preferences-store";
import { useMessage } from "./message/use-message";
import { HomeButton } from "./navigation/home-button";
import { useBoardNavigation } from "./navigation/use-board-navigation";
import { PlayButton } from "./playback/play-button";
import { useBoardPlayback } from "./playback/use-board-playback";
import {
  scanGroupProps,
  scanLastGroupProps,
  scanRowProps,
} from "./scanning/scan-targets";
import { ScanningScope } from "./scanning/scanning-scope";
import { useBoardShortcutLabels } from "./shortcuts/use-board-shortcut-labels";
import { useBoardShortcuts } from "./shortcuts/use-board-shortcuts";
import { MessageSuggestions } from "./suggestions/message-suggestions";
import { QuickPhraseBar } from "./suggestions/suggestion-bar";
import { Tile } from "./tile/tile";
import { createTileActivator } from "./tile/tile-activation";

interface CommunicationBoardProps {
  board: Board;
  boardLanguage: string | undefined;
  rootBoardId: string | undefined;
  initialMessage?: Message;
}

export function CommunicationBoard({
  board,
  boardLanguage,
  rootBoardId,
  initialMessage,
}: CommunicationBoardProps) {
  const t = useTranslate();
  const { language: communicationLanguage, direction } =
    useCommunicationLanguage();
  const isNarrowScreen = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const isShortLandscape = useMediaQuery(shortLandscape);

  const boardRef = useRef<HTMLDivElement>(null);
  const focusedPhrase = useRef<Element | null>(null);
  const playback = useBoardPlayback();
  const message = useMessage(playback.playMessage, initialMessage);
  const { shouldPlayTiles } = useMessagePreferences();
  const navigation = useBoardNavigation(rootBoardId);
  useBoardShortcuts({ scopeRef: boardRef, message, playback });
  const shortcutLabels = useBoardShortcutLabels();

  useLayoutEffect(() => {
    const button = focusedPhrase.current;
    focusedPhrase.current = null;
    // AI suggestions can replace the button that just added the phrase.
    if (
      button &&
      !button.isConnected &&
      document.activeElement === document.body
    ) {
      boardRef.current?.querySelector<HTMLElement>('[role="list"]')?.focus();
    }
  }, [message.parts]);

  const areControlsBelowGrid = isNarrowScreen && !isShortLandscape;
  const controlShape = areControlsBelowGrid ? "pill" : "round";
  const pageMargin = isShortLandscape ? PAGE_MARGIN.xs : PAGE_MARGIN;
  const headerGap = isShortLandscape ? HEADER_GAP.xs : HEADER_GAP;
  const scrollClearance = isShortLandscape
    ? SCROLL_CLEARANCE.xs
    : SCROLL_CLEARANCE;

  const hasMessage = message.parts.length > 0;

  const homeButton = (
    <HomeButton
      disabled={!navigation.canGoHome}
      shape={controlShape}
      onClick={navigation.goHome}
    />
  );

  const backspaceButton = (
    <BackspaceButton
      disabled={!hasMessage}
      shortcutLabels={shortcutLabels}
      onPress={message.backspace}
      onLongPress={message.clear}
    />
  );

  const playButton = (
    <PlayButton
      disabled={!playback.isMessagePlaying && !hasMessage}
      isPlaying={playback.isMessagePlaying}
      shape={controlShape}
      shortcutLabels={shortcutLabels}
      onPlay={() => void message.play()}
      onStop={playback.stop}
    />
  );

  function handleQuickPhraseSelect(text: string, language: string) {
    focusedPhrase.current =
      boardRef.current?.querySelector("button:focus-visible") ?? null;
    message.apply([{ kind: "phrase", text, language }]);
  }

  const quickPhrases = (
    <Stack {...scanLastGroupProps} direction="row">
      <QuickPhraseBar onPhraseSelect={handleQuickPhraseSelect} />
    </Stack>
  );

  // Pass individual members so message edits do not re-render every tile.
  const activateTile = createTileActivator({
    message: {
      apply: message.apply,
      play: message.play,
      echo: message.echo,
    },
    playback: { playTile: playback.playTile, stop: playback.stop },
    navigation: { goToBoard: navigation.goToBoard, goHome: navigation.goHome },
    boardLanguage,
    shouldPlayTiles,
  });

  const renderTile = (button: BoardButton, gridItemProps: GridItemProps) => (
    <Tile
      button={button}
      language={boardLanguage}
      onActivate={activateTile}
      {...gridItemProps}
    />
  );

  return (
    <DirectionalThemeProvider direction={direction}>
      <ScanningScope>
        <Stack
          ref={boardRef}
          // The document's dir follows the UI locale, not the board's language.
          dir={direction}
          direction="column"
          sx={{
            height: "100%",
            pl: { sm: safeAreaInset("left") },
            pr: { sm: safeAreaInset("right") },
          }}
        >
          <Stack spacing={pageMargin} sx={{ pt: headerGap, px: pageMargin }}>
            <Stack
              {...scanGroupProps}
              direction="row"
              spacing={2}
              sx={{ alignItems: "center" }}
            >
              {!areControlsBelowGrid && homeButton}

              <MessageBar
                parts={message.parts}
                isWordOpen={message.isWordOpen}
                endAction={backspaceButton}
              />

              {!areControlsBelowGrid && playButton}
            </Stack>

            <ErrorBoundary fallback={quickPhrases}>
              <MessageSuggestions
                fallback={quickPhrases}
                messageText={message.labelText}
                language={communicationLanguage}
                onPhraseSelect={(phrase) =>
                  message.replaceWithText(phrase, communicationLanguage)
                }
              />
            </ErrorBoundary>
          </Stack>

          <Box sx={{ flex: 1, minHeight: 0, py: scrollClearance }}>
            <Grid<BoardButton>
              aria-label={board.name || t(m.boardGridLabel)}
              items={board.buttons}
              order={board.grid.order}
              rowProps={scanRowProps}
              getItemKey={(button) => `${board.id}/${button.id}`}
              renderItem={renderTile}
            />
          </Box>

          {areControlsBelowGrid && (
            <Stack
              {...scanGroupProps}
              direction="row"
              spacing={2}
              sx={(theme) => ({
                justifyContent: "space-between",
                px: BOTTOM_CONTROLS_INSET,
                pb: maxSafeAreaGutter(theme.spacing(PAGE_MARGIN.xs), "bottom"),
              })}
            >
              {homeButton}
              {playButton}
            </Stack>
          )}
        </Stack>
      </ScanningScope>
    </DirectionalThemeProvider>
  );
}
