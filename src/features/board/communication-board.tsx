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
import { useEffect, useLayoutEffect, useRef } from "react";
import { NARROW_LANDSCAPE } from "./board-control-sizes";
import {
  GRID_TAB_STOP_SELECTOR,
  MESSAGE_FOCUS_SELECTOR,
  SUGGESTION_FOCUS_SELECTOR,
} from "./board-focus-targets";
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
import { BoardNavigation } from "./navigation/board-navigation";
import { useBoardNavigation } from "./navigation/use-board-navigation";
import { PlayButton } from "./playback/play-button";
import { useBoardPlayback } from "./playback/use-board-playback";
import {
  SCAN_HIGHLIGHTED_SELECTOR,
  scanGroupProps,
  scanItemCountProps,
  scanLastGroupProps,
  scrollScanTargetIntoView,
} from "./scanning/scan-targets";
import { ScanningScope } from "./scanning/scanning-scope";
import { useBoardShortcutLabels } from "./shortcuts/use-board-shortcut-labels";
import { useBoardShortcuts } from "./shortcuts/use-board-shortcuts";
import { MessageSuggestions } from "./suggestions/message-suggestions";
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
  const keyboardEditSource = useRef<HTMLButtonElement | "suggestion" | null>(
    null,
  );
  const playback = useBoardPlayback(communicationLanguage);
  const message = useMessage(playback.playMessage, initialMessage);
  const { shouldPlayTiles } = useMessagePreferences();
  const navigation = useBoardNavigation(rootBoardId);
  useBoardShortcuts({ scopeRef: boardRef, message, playback });
  const shortcutLabels = useBoardShortcutLabels();

  function focusMessage() {
    boardRef.current
      ?.querySelector<HTMLElement>(MESSAGE_FOCUS_SELECTOR)
      ?.focus();
  }

  function hasScanHighlight() {
    return Boolean(boardRef.current?.querySelector(SCAN_HIGHLIGHTED_SELECTOR));
  }

  function handlePhraseSelect(phrase: string, language: string) {
    if (keyboardEditSource.current === document.activeElement) {
      keyboardEditSource.current = "suggestion";
    }
    message.replaceWithText(phrase, language);
  }

  useLayoutEffect(() => {
    const source = keyboardEditSource.current;
    keyboardEditSource.current = null;
    // A default can stay focused, and the message only becomes focusable after the edit.
    if (source === "suggestion") {
      focusMessage();
      return;
    }

    // A keyboard edit can remove the focused button from the suggestions row.
    if (
      !source ||
      source.isConnected ||
      document.activeElement !== document.body
    ) {
      return;
    }

    if (message.parts.length) {
      focusMessage();
      return;
    }

    const root = boardRef.current;
    const fallback =
      root?.querySelector<HTMLElement>(SUGGESTION_FOCUS_SELECTOR) ??
      root?.querySelector<HTMLElement>(GRID_TAB_STOP_SELECTOR);
    fallback?.focus();
  }, [message.parts]);

  // Reloading the same order creates a new array but should preserve manual scrolling.
  const gridOrderKey = JSON.stringify(board.grid.order);

  // A reused row can keep its scan highlight while its only tile moves offscreen.
  useEffect(() => {
    const row = boardRef.current?.querySelector<HTMLElement>(
      `[role='row']${SCAN_HIGHLIGHTED_SELECTOR}`,
    );
    if (row) {
      scrollScanTargetIntoView(row);
    }
  }, [board.id, gridOrderKey]);

  const areControlsBelowGrid = isNarrowScreen && !isShortLandscape;
  const controlShape = areControlsBelowGrid ? "pill" : "round";
  const pageMargin = isShortLandscape ? PAGE_MARGIN.xs : PAGE_MARGIN;
  const headerGap = isShortLandscape ? HEADER_GAP.xs : HEADER_GAP;
  const scrollClearance = isShortLandscape
    ? SCROLL_CLEARANCE.xs
    : SCROLL_CLEARANCE;

  const hasMessage = message.parts.length > 0;
  const canBackspace = hasMessage;
  const canPlayOrStop = hasMessage || playback.isMessagePlaying;
  const enabledControlCount = [
    navigation.canGoBack,
    navigation.canGoHome,
    canPlayOrStop,
  ].filter(Boolean).length;
  const messageRowItemCount =
    Number(canBackspace) + (areControlsBelowGrid ? 0 : enabledControlCount);

  const navigationButtons = (
    <BoardNavigation
      shape={controlShape}
      canGoBack={navigation.canGoBack}
      canGoHome={navigation.canGoHome}
      onBack={navigation.goBack}
      onHome={navigation.goHome}
    />
  );

  const backspaceButton = (
    <BackspaceButton
      disabled={!canBackspace}
      shortcutLabels={shortcutLabels}
      onPress={message.backspace}
      onLongPress={message.clear}
    />
  );

  const playButton = (
    <PlayButton
      disabled={!canPlayOrStop}
      isPlaying={playback.isMessagePlaying}
      shape={controlShape}
      shortcutLabels={shortcutLabels}
      onPlay={() => void message.play()}
      onStop={playback.stop}
    />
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
      <ScanningScope isNavigating={navigation.isNavigating}>
        <Stack
          ref={boardRef}
          onPointerDownCapture={() => {
            keyboardEditSource.current = null;
          }}
          // The document's dir follows the UI locale, not the board's language.
          dir={direction}
          direction="column"
          sx={{
            height: "100%",
            pl: { sm: safeAreaInset("left") },
            pr: { sm: safeAreaInset("right") },
          }}
        >
          <Stack
            sx={{ gap: pageMargin, pt: headerGap, px: pageMargin }}
            onKeyDownCapture={({ target }) => {
              keyboardEditSource.current =
                target instanceof HTMLButtonElement ? target : null;
            }}
          >
            <Stack
              {...scanLastGroupProps}
              {...scanItemCountProps(messageRowItemCount)}
              direction="row"
              sx={{
                alignItems: "center",
                gap: 2,
                [NARROW_LANDSCAPE]: { gap: 1, mx: -1 },
              }}
            >
              {!areControlsBelowGrid && navigationButtons}

              <MessageBar
                parts={message.parts}
                isWordOpen={message.isWordOpen}
                endAction={backspaceButton}
              />

              {!areControlsBelowGrid && playButton}
            </Stack>

            <MessageSuggestions
              hasMessage={hasMessage}
              messageText={message.labelText}
              language={communicationLanguage}
              onRequestMessageFocus={focusMessage}
              onPhraseSelect={handlePhraseSelect}
            />
          </Stack>

          <Box sx={{ flex: 1, minHeight: 0, py: scrollClearance }}>
            <Grid<BoardButton>
              aria-label={board.name || t(m.boardGridLabel)}
              items={board.buttons}
              order={board.grid.order}
              getRowProps={(row) => ({
                ...scanGroupProps,
                ...scanItemCountProps(row.filter(Boolean).length),
              })}
              getItemKey={(button) => `${board.id}/${button.id}`}
              // The scanner has already scrolled to the highlight.
              shouldKeepScroll={hasScanHighlight}
              renderItem={renderTile}
            />
          </Box>

          {areControlsBelowGrid && (
            <Stack
              {...scanGroupProps}
              {...scanItemCountProps(enabledControlCount)}
              direction="row"
              spacing={2}
              sx={(theme) => ({
                justifyContent: "space-between",
                // Align the scan outline with the grid while keeping the thumb inset.
                mx: PAGE_MARGIN.xs,
                px: BOTTOM_CONTROLS_INSET - PAGE_MARGIN.xs,
                mb: maxSafeAreaGutter(theme.spacing(PAGE_MARGIN.xs), "bottom"),
              })}
            >
              {navigationButtons}
              {playButton}
            </Stack>
          )}
        </Stack>
      </ScanningScope>
    </DirectionalThemeProvider>
  );
}
