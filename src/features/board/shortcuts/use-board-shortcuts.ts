import { isCovered, isFormFieldTarget } from "@shared/ui/dom-guards";
import { assertNever } from "@shared/utils/assert-never";
import { type RefObject, useEffect, useEffectEvent } from "react";
import type { UseMessageReturn } from "../message/use-message";
import type { UseBoardPlaybackReturn } from "../playback/use-board-playback";
import {
  hasUnsupportedModifiers,
  resolveBoardShortcut,
} from "./resolve-board-shortcut";

interface UseBoardShortcutsOptions {
  scopeRef: RefObject<HTMLElement | null>;
  message: Pick<UseMessageReturn, "play" | "backspace" | "clear" | "undo">;
  playback: Pick<UseBoardPlaybackReturn, "stop" | "getStatus">;
}

export function useBoardShortcuts({
  scopeRef,
  message,
  playback,
}: UseBoardShortcutsOptions): void {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const scope = scopeRef.current;
    if (
      !scope ||
      event.defaultPrevented ||
      isCovered(scope) ||
      isFormFieldTarget(event)
    ) {
      return;
    }

    if (
      event.repeat &&
      isBoardEnter(event) &&
      event.target instanceof Node &&
      scope.contains(event.target)
    ) {
      event.preventDefault();

      return;
    }

    const playbackStatus = playback.getStatus();
    const action = resolveBoardShortcut(event, playbackStatus);
    if (!action) {
      return;
    }

    event.preventDefault();

    switch (action) {
      case "backspace":
        message.backspace();
        break;
      case "clear":
        message.clear();
        break;
      case "undo":
        message.undo();
        break;
      case "play":
        // Still consume the shortcut during playback so Enter cannot activate a button.
        if (playbackStatus !== "message") {
          void message.play();
        }
        break;
      case "stop":
        playback.stop();
        break;
      default:
        assertNever(action);
    }
  });

  useEffect(() => {
    const scope = scopeRef.current;

    // A focused control can claim Enter on keydown and activate on keyup.
    // Give Speak first chance while leaving other shortcuts to bubble.
    function captureEnter(event: KeyboardEvent) {
      if (!isBoardEnter(event) || !(event.ctrlKey || event.metaKey)) {
        return;
      }

      const wasPrevented = event.defaultPrevented;
      handleKeyDown(event);
      if (event.defaultPrevented && !wasPrevented) {
        event.stopPropagation();
      }
    }

    scope?.addEventListener("keydown", captureEnter, true);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      scope?.removeEventListener("keydown", captureEnter, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [scopeRef]);
}

function isBoardEnter(event: KeyboardEvent): boolean {
  return event.key === "Enter" && !hasUnsupportedModifiers(event);
}
