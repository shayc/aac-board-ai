import type { BoardPlaybackStatus } from "../playback/use-board-playback";

type BoardShortcutAction = "backspace" | "clear" | "undo" | "play" | "stop";

/**
 * `aria-keyshortcuts` values for the controls whose action a shortcut runs.
 * Clearing has none: the attribute names keys that activate an element, and
 * the backspace button clears only on a long press.
 */
export const BOARD_SHORTCUT_ARIA_KEYS = {
  backspace: "Backspace",
  undo: "Meta+Z Control+Z",
  play: "Meta+Enter Control+Enter",
  stop: "Escape",
} as const;

interface BoardShortcutKeyEvent {
  key: string;
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export function resolveBoardShortcut(
  event: BoardShortcutKeyEvent,
  playbackStatus: BoardPlaybackStatus,
): BoardShortcutAction | null {
  if (isPlayShortcut(event)) {
    return "play";
  }

  if (hasUnsupportedModifiers(event)) {
    return null;
  }

  if (event.metaKey || event.ctrlKey) {
    if (event.key === "Backspace") {
      return "clear";
    }

    if (isUndoKey(event)) {
      return "undo";
    }

    return null;
  }

  if (event.key === "Escape") {
    return playbackStatus === "idle" ? null : "stop";
  }

  if (event.key === "Backspace") {
    return "backspace";
  }

  return null;
}

export function isPlayShortcut(event: BoardShortcutKeyEvent): boolean {
  return (
    event.key === "Enter" &&
    (event.ctrlKey || event.metaKey) &&
    !hasUnsupportedModifiers(event)
  );
}

function hasUnsupportedModifiers(event: BoardShortcutKeyEvent): boolean {
  // Windows reports AltGr as Ctrl+Alt and macOS VoiceOver uses Ctrl+Option.
  return event.altKey || event.shiftKey || (event.ctrlKey && event.metaKey);
}

function isUndoKey(event: BoardShortcutKeyEvent): boolean {
  // A layout without Latin letters, such as Hebrew, produces its own letter
  // for the key, so the key's position stands in. A Latin layout that moves
  // Z, such as German, goes by its letter.
  const isLatinLetter = /^[a-z]$/i.test(event.key);

  return isLatinLetter
    ? event.key.toLowerCase() === "z"
    : event.code === "KeyZ";
}
