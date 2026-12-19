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
  const handleKeyDown = useEffectEvent((event: KeyboardEvent): boolean => {
    const scope = scopeRef.current;
    if (
      !scope ||
      event.defaultPrevented ||
      isCovered(scope) ||
      isFormFieldTarget(event)
    ) {
      return false;
    }

    if (
      event.repeat &&
      (isActivationEnter(event) || isPlayShortcut(event)) &&
      event.target instanceof Node &&
      scope.contains(event.target)
    ) {
      event.preventDefault();

      return true;
    }

    const playbackStatus = playback.getStatus();
    const action = resolveBoardShortcut(event, playbackStatus);
    if (!action) {
      return false;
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

    return true;
  });

  useEffect(() => {
    const scope = scopeRef.current;

    // A focused control can claim Enter on keydown and activate on keyup.
    // Give Speak first chance while leaving other shortcuts to bubble.
    function capturePlayShortcut(event: KeyboardEvent) {
      if (isPlayShortcut(event) && handleKeyDown(event)) {
        event.stopPropagation();
      }
    }

    scope?.addEventListener("keydown", capturePlayShortcut, true);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      scope?.removeEventListener("keydown", capturePlayShortcut, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [scopeRef]);
}

function isActivationEnter(event: KeyboardEvent): boolean {
  // Shift+Enter also activates a native button on every repeated keydown.
  return (
    event.key === "Enter" && !event.altKey && !event.ctrlKey && !event.metaKey
  );
}

function isPlayShortcut(event: KeyboardEvent): boolean {
  return (
    event.key === "Enter" &&
    (event.ctrlKey || event.metaKey) &&
    !hasUnsupportedModifiers(event)
  );
}
