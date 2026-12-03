import { assertNever } from "@shared/utils/assert-never";
import { type RefObject, useEffect, useEffectEvent } from "react";
import { isCovered, isFormFieldTarget } from "../key-guards";
import type { UseMessageReturn } from "../message/use-message";
import type { UseBoardPlaybackReturn } from "../playback/use-board-playback";
import { resolveBoardShortcut } from "./resolve-board-shortcut";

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
      isHeldEnter(event) &&
      event.target instanceof Node &&
      scope.contains(event.target)
    ) {
      event.preventDefault();

      return;
    }

    const action = resolveBoardShortcut(event, playback.getStatus());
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
        void message.play();
        break;
      case "stop":
        playback.stop();
        break;
      default:
        assertNever(action);
    }
  });

  useEffect(() => {
    // On the document: focus leaves the board after reload, suggestions, or closing a drawer.
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);
}

// A held Enter clicks the focused control on every key repeat, while Space
// clicks once.
function isHeldEnter(event: Pick<KeyboardEvent, "key" | "repeat">): boolean {
  return event.key === "Enter" && event.repeat;
}
