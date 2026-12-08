import { describe, expect, test } from "vitest";
import {
  BOARD_SHORTCUT_ARIA_KEYS,
  type BoardShortcutKeyEvent,
  resolveBoardShortcut,
} from "./resolve-board-shortcut";

function keyEvent(
  overrides: Partial<BoardShortcutKeyEvent>,
): BoardShortcutKeyEvent {
  return {
    key: "",
    code: "",
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...overrides,
  };
}

describe("resolveBoardShortcut", () => {
  test("Backspace resolves to the backspace action", () => {
    expect(resolveBoardShortcut(keyEvent({ key: "Backspace" }), "idle")).toBe(
      "backspace",
    );
  });

  test("⌘/Ctrl+Backspace clears the message", () => {
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "Backspace", metaKey: true }),
        "idle",
      ),
    ).toBe("clear");
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "Backspace", ctrlKey: true }),
        "idle",
      ),
    ).toBe("clear");
  });

  test("⌘/Ctrl+Z undoes, in either letter case", () => {
    expect(
      resolveBoardShortcut(keyEvent({ key: "z", metaKey: true }), "idle"),
    ).toBe("undo");
    expect(
      resolveBoardShortcut(keyEvent({ key: "Z", ctrlKey: true }), "idle"),
    ).toBe("undo");
  });

  test("⌘/Ctrl with the Z key undoes on a layout without Latin letters", () => {
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "ז", code: "KeyZ", ctrlKey: true }),
        "idle",
      ),
    ).toBe("undo");
  });

  test("⌘/Ctrl+Z goes by the letter on a Latin layout that moves Z", () => {
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "y", code: "KeyZ", ctrlKey: true }),
        "idle",
      ),
    ).toBeNull();
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "z", code: "KeyY", ctrlKey: true }),
        "idle",
      ),
    ).toBe("undo");
  });

  test("⌘/Ctrl+Shift+Z, the redo keys, are not claimed", () => {
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "Z", metaKey: true, shiftKey: true }),
        "idle",
      ),
    ).toBeNull();
  });

  test("a letter typed with AltGr on the Z key is not claimed", () => {
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "ż", code: "KeyZ", ctrlKey: true, altKey: true }),
        "idle",
      ),
    ).toBeNull();
  });

  test("Alt, Shift, and VoiceOver (Ctrl+Alt) combinations are not claimed", () => {
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "Backspace", ctrlKey: true, altKey: true }),
        "idle",
      ),
    ).toBeNull();
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "Enter", ctrlKey: true, altKey: true }),
        "idle",
      ),
    ).toBeNull();
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "Backspace", altKey: true }),
        "idle",
      ),
    ).toBeNull();
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "Backspace", shiftKey: true }),
        "idle",
      ),
    ).toBeNull();
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "Escape", shiftKey: true }),
        "message",
      ),
    ).toBeNull();
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "Enter", ctrlKey: true, metaKey: true }),
        "idle",
      ),
    ).toBeNull();
  });

  test("⌘/Ctrl+Enter plays unless the message is already playing", () => {
    expect(
      resolveBoardShortcut(keyEvent({ key: "Enter", metaKey: true }), "idle"),
    ).toBe("play");
    expect(
      resolveBoardShortcut(keyEvent({ key: "Enter", ctrlKey: true }), "idle"),
    ).toBe("play");
    expect(
      resolveBoardShortcut(keyEvent({ key: "Enter", metaKey: true }), "tile"),
    ).toBe("play");
    expect(
      resolveBoardShortcut(
        keyEvent({ key: "Enter", metaKey: true }),
        "message",
      ),
    ).toBeNull();
  });

  test("Escape stops a playing message or tile, and is left alone while idle", () => {
    expect(resolveBoardShortcut(keyEvent({ key: "Escape" }), "message")).toBe(
      "stop",
    );
    expect(resolveBoardShortcut(keyEvent({ key: "Escape" }), "tile")).toBe(
      "stop",
    );
    expect(
      resolveBoardShortcut(keyEvent({ key: "Escape" }), "idle"),
    ).toBeNull();
  });

  test("Enter without a modifier is left for the focused control", () => {
    expect(resolveBoardShortcut(keyEvent({ key: "Enter" }), "idle")).toBeNull();
  });

  test("printable keys are not claimed", () => {
    for (const typed of ["h", "5", "!", " "]) {
      expect(resolveBoardShortcut(keyEvent({ key: typed }), "idle")).toBeNull();
    }
  });

  test("⌘/Ctrl combos the board doesn't use pass through to the browser", () => {
    expect(
      resolveBoardShortcut(keyEvent({ key: "c", metaKey: true }), "idle"),
    ).toBeNull();
    expect(
      resolveBoardShortcut(keyEvent({ key: "r", ctrlKey: true }), "idle"),
    ).toBeNull();
  });

  test("navigation and other named keys are ignored", () => {
    for (const named of ["ArrowUp", "ArrowDown", "Home", "End", "Tab", "F1"]) {
      expect(resolveBoardShortcut(keyEvent({ key: named }), "idle")).toBeNull();
    }
  });

  test.each(Object.entries(BOARD_SHORTCUT_ARIA_KEYS))(
    "every combination aria-keyshortcuts names for %s runs that action",
    (expectedAction, ariaKeyShortcuts) => {
      const playbackStatus = expectedAction === "stop" ? "message" : "idle";

      const actions = ariaKeyShortcuts
        .split(" ")
        .map((combination) =>
          resolveBoardShortcut(parseCombination(combination), playbackStatus),
        );

      for (const action of actions) {
        expect(action).toBe(expectedAction);
      }
    },
  );
});

function parseCombination(combination: string): BoardShortcutKeyEvent {
  const keys = combination.split("+");

  return keyEvent({
    key: keys.at(-1),
    metaKey: keys.includes("Meta"),
    ctrlKey: keys.includes("Control"),
  });
}
