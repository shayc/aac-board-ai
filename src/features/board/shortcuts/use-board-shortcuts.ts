import { assertNever } from "@shared/utils/assert-never";
import type { DOMAttributes, KeyboardEvent } from "react";
import { useKeyboard } from "react-aria";
import type { UseMessageReturn } from "../message/use-message";
import type { UseBoardPlaybackReturn } from "../playback/use-board-playback";
import { resolveBoardShortcut } from "./resolve-board-shortcut";

interface UseBoardShortcutsOptions {
  message: Pick<UseMessageReturn, "play" | "backspace" | "clear" | "undo">;
  playback: Pick<UseBoardPlaybackReturn, "stop" | "getStatus">;
}

interface UseBoardShortcutsReturn {
  rootProps: DOMAttributes<HTMLElement>;
}

export function useBoardShortcuts({
  message,
  playback,
}: UseBoardShortcutsOptions): UseBoardShortcutsReturn {
  const { keyboardProps } = useKeyboard({
    onKeyDown: (event) => {
      if (isHeldEnter(event)) {
        event.preventDefault();

        return;
      }

      const action = resolveBoardShortcut(event, playback.getStatus());
      if (!action) {
        event.continuePropagation();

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
    },
  });

  return { rootProps: keyboardProps };
}

// A held Enter clicks the focused control on every key repeat, while Space
// clicks once.
function isHeldEnter(event: Pick<KeyboardEvent, "key" | "repeat">): boolean {
  return event.key === "Enter" && event.repeat;
}
