import type { Board, BoardButton } from "@features/library";
import Stack from "@mui/material/Stack";
import useMediaQuery from "@mui/material/useMediaQuery";
import { m } from "@paraglide/messages.js";
import { useCommunicationLanguage } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { DirectionalThemeProvider } from "@shared/theme/directional-theme-provider";
import { safeAreaInset } from "@shared/theme/safe-area";
import { shortLandscape } from "@shared/theme/short-landscape";
import { useLayoutEffect, useRef } from "react";
import {
  GRID_TAB_STOP_SELECTOR,
  MESSAGE_FOCUS_SELECTOR,
  SUGGESTION_FOCUS_SELECTOR,
} from "./board-focus-targets";
import { BoardLayout, type BoardLayoutMode } from "./board-layout";
import { Grid, type GridItemProps } from "./grid/grid";
import { BackspaceButton } from "./message/backspace-button";
import type { Message } from "./message/message";
import { MessageBar } from "./message/message-bar";
import { useMessagePreferences } from "./message/message-preferences-store";
import { UndoButton } from "./message/undo-button";
import { useMessage } from "./message/use-message";
import { BoardNavigation } from "./navigation/board-navigation";
import { useBoardNavigation } from "./navigation/use-board-navigation";
import { PlayButton } from "./playback/play-button";
import { useBoardPlayback } from "./playback/use-board-playback";
import { scanGroupProps } from "./scanning/scan-targets";
import { ScanningScope } from "./scanning/scanning-scope";
import { useBoardShortcutLabels } from "./shortcuts/use-board-shortcut-labels";
import { useBoardShortcuts } from "./shortcuts/use-board-shortcuts";
import { MessageSuggestions } from "./suggestions/message-suggestions";
import { canSuggest } from "./suggestions/sources/suggestion-support";
import { useSuggestionPreferences } from "./suggestions/suggestion-preferences-store";
import { useSuggestionSupport } from "./suggestions/use-suggestion-support";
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
  const layout = useBoardLayoutMode();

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
  const { areSuggestionsVisible } = useSuggestionPreferences();
  const suggestionSupport = useSuggestionSupport({
    language: communicationLanguage,
    isEnabled: areSuggestionsVisible,
  });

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
  }, [layout]);

  const hasRails = layout === "rails";
  const hasMessage = message.parts.length > 0;
  const canPlayOrStop = hasMessage || playback.isMessagePlaying;

  const navigationButtons = (
    <BoardNavigation
      homeFirst={hasRails}
      canGoBack={navigation.canGoBack}
      canGoHome={navigation.canGoHome}
      onBack={navigation.goBack}
      onHome={navigation.goHome}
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
      disabled={!canPlayOrStop}
      isPlaying={playback.isMessagePlaying}
      shortcutLabels={shortcutLabels}
      onPlay={() => void message.play()}
      onStop={playback.stop}
    />
  );

  const suggestions = areSuggestionsVisible &&
    canSuggest(suggestionSupport) && (
      <MessageSuggestions
        isCheckingSupport={suggestionSupport === "checking"}
        hasMessage={hasMessage}
        messageText={message.labelText}
        language={communicationLanguage}
        onRequestMessageFocus={focusMessage}
        onPhraseSelect={handlePhraseSelect}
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

  const grid = (
    <Grid<BoardButton>
      compact={hasRails}
      aria-label={board.name || t(m.boardGridLabel)}
      items={board.buttons}
      order={board.grid.order}
      rowProps={scanGroupProps}
      getItemKey={(button) => `${board.id}/${button.id}`}
      renderItem={renderTile}
    />
  );
  const messageBar = (
    <MessageBar
      parts={message.parts}
      isWordOpen={message.isWordOpen}
      undoButton={
        <UndoButton
          disabled={!message.canUndo}
          shortcut={shortcutLabels.undo}
          onUndo={message.undo}
        />
      }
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
          onKeyDownCapture={({ target }) => {
            keyboardEditSource.current =
              target instanceof HTMLButtonElement ? target : null;
          }}
          onPointerDownCapture={() => {
            keyboardEditSource.current = null;
          }}
          // The document's dir follows the UI locale, not the board's language.
          dir={direction}
          direction="column"
          sx={{
            height: "100%",
            pl: hasRails
              ? safeAreaInset("left")
              : { sm: safeAreaInset("left") },
            pr: hasRails
              ? safeAreaInset("right")
              : { sm: safeAreaInset("right") },
          }}
        >
          <BoardLayout
            layout={layout}
            messageBar={messageBar}
            suggestions={suggestions}
            navigation={navigationButtons}
            deleteButton={backspaceButton}
            playButton={playButton}
          >
            {grid}
          </BoardLayout>
        </Stack>
      </ScanningScope>
    </DirectionalThemeProvider>
  );
}

function useBoardLayoutMode(): BoardLayoutMode {
  const isShortLandscape = useMediaQuery(shortLandscape);
  const isNarrow = useMediaQuery((theme) => theme.breakpoints.down("sm"));

  if (isShortLandscape) {
    return "rails";
  }
  return isNarrow ? "bottom" : "inline";
}
