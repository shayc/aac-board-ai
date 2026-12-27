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
import { useLayoutEffect, useRef } from "react";
import { TIGHT_LANDSCAPE_MARGINS } from "./board-control-sizes";
import {
  GRID_TAB_STOP_SELECTOR,
  MESSAGE_FOCUS_SELECTOR,
  SUGGESTION_FOCUS_SELECTOR,
} from "./board-focus-targets";
import { HEADER_GAP, PAGE_MARGIN, SCROLL_CLEARANCE } from "./board-spacing";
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
import { scanGroupProps, scanLastGroupProps } from "./scanning/scan-targets";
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
  const hasRoomForSuggestions = useMediaQuery((theme) =>
    theme.breakpoints.up(768),
  );
  const isShortLandscape = useMediaQuery(shortLandscape);

  const boardRef = useRef<HTMLDivElement>(null);
  const focusedControl = useRef<HTMLElement | null>(null);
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

  const areControlsBelowGrid = isNarrowScreen && !isShortLandscape;
  const areControlsAboveGrid = !isNarrowScreen && !isShortLandscape;
  const hasInlineSuggestions = hasRoomForSuggestions && !isShortLandscape;

  // Moving the action row replaces its buttons, including the focused one.
  useLayoutEffect(() => {
    const previous = focusedControl.current;
    if (
      !previous ||
      previous.isConnected ||
      document.activeElement !== document.body
    ) {
      return;
    }
    focusedControl.current = null;
    const control = previous.dataset.boardControl;
    if (control) {
      boardRef.current
        ?.querySelector<HTMLElement>(
          `[data-board-control="${CSS.escape(control)}"]`,
        )
        ?.focus();
    }
  }, [areControlsBelowGrid, areControlsAboveGrid, hasInlineSuggestions]);

  const pageMargin = isShortLandscape ? PAGE_MARGIN.xs : PAGE_MARGIN;
  const headerGap = isShortLandscape ? HEADER_GAP.xs : HEADER_GAP;
  const scrollClearance = isShortLandscape
    ? SCROLL_CLEARANCE.xs
    : SCROLL_CLEARANCE;

  const hasMessage = message.parts.length > 0;
  const canPlayOrStop = hasMessage || playback.isMessagePlaying;

  const navigationButtons = (
    <BoardNavigation
      compact={isShortLandscape}
      canGoBack={navigation.canGoBack}
      canGoHome={navigation.canGoHome}
      onBack={navigation.goBack}
      onHome={navigation.goHome}
    />
  );

  const backspaceButton = (
    <BackspaceButton
      compact={isShortLandscape}
      disabled={!hasMessage}
      shortcutLabels={shortcutLabels}
      onPress={message.backspace}
      onLongPress={message.clear}
    />
  );

  const playButton = (
    <PlayButton
      disabled={!canPlayOrStop}
      isPlaying={playback.isMessagePlaying}
      compact={isShortLandscape}
      shortcutLabels={shortcutLabels}
      onPlay={() => void message.play()}
      onStop={playback.stop}
    />
  );

  const suggestions = (
    <MessageSuggestions
      hasMessage={hasMessage}
      messageText={message.labelText}
      language={communicationLanguage}
      onRequestMessageFocus={focusMessage}
      onPhraseSelect={handlePhraseSelect}
      inline={hasInlineSuggestions}
    />
  );

  const actions = (
    <Stack
      {...(areControlsBelowGrid ? scanGroupProps : scanLastGroupProps)}
      direction="row"
      sx={(theme) => ({
        alignItems: "center",
        gap: { xs: 0.75, sm: 2 },
        ...(areControlsBelowGrid && {
          mx: pageMargin,
          mb: maxSafeAreaGutter(theme.spacing(PAGE_MARGIN.xs), "bottom"),
        }),
      })}
    >
      {navigationButtons}
      {hasInlineSuggestions && suggestions}
      {/* Keep Delete independently selectable after Speak on portrait phones. */}
      <Box
        {...(areControlsBelowGrid && scanGroupProps)}
        sx={{
          display: "flex",
          flex: { xs: "1 1 auto", sm: "none" },
          minWidth: 48,
          marginInlineStart: "auto",
        }}
      >
        {backspaceButton}
      </Box>
      {playButton}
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
      <ScanningScope isNavigating={navigation.isNavigating}>
        <Stack
          ref={boardRef}
          onFocusCapture={({ target }) => {
            focusedControl.current = target;
          }}
          onBlurCapture={() => {
            focusedControl.current = null;
          }}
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
            sx={{
              gap: 2,
              pt: headerGap,
              px: pageMargin,
            }}
            onKeyDownCapture={({ target }) => {
              keyboardEditSource.current =
                target instanceof HTMLButtonElement ? target : null;
            }}
          >
            <Stack
              {...(isShortLandscape && scanLastGroupProps)}
              direction="row"
              sx={{
                alignItems: "center",
                gap: { xs: 1, sm: 2 },
                [TIGHT_LANDSCAPE_MARGINS]: { mx: -1 },
              }}
            >
              {isShortLandscape && navigationButtons}
              <MessageBar
                parts={message.parts}
                isWordOpen={message.isWordOpen}
                endAction={isShortLandscape && backspaceButton}
              />
              {isShortLandscape && playButton}
            </Stack>
            {areControlsAboveGrid && actions}
            {!hasInlineSuggestions && suggestions}
          </Stack>

          <Box sx={{ flex: 1, minHeight: 0, py: scrollClearance }}>
            <Grid<BoardButton>
              aria-label={board.name || t(m.boardGridLabel)}
              items={board.buttons}
              order={board.grid.order}
              rowProps={scanGroupProps}
              getItemKey={(button) => `${board.id}/${button.id}`}
              renderItem={renderTile}
            />
          </Box>

          {areControlsBelowGrid && actions}
        </Stack>
      </ScanningScope>
    </DirectionalThemeProvider>
  );
}
