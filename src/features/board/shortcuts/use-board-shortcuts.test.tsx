import Dialog from "@mui/material/Dialog";
import { stubAudio } from "@shared/testing/stub-audio";
import {
  stubProofreader,
  stubRewriter,
} from "@shared/testing/stub-built-in-ai";
import { preventSpeechEnd, stubSpeech } from "@shared/testing/stub-speech";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import {
  communicationBoardTree,
  renderCommunicationBoard,
  TWO_BUTTON_BOARD,
} from "../testing/render-communication-board";

describe("board keyboard shortcuts", () => {
  let speech: ReturnType<typeof stubSpeech>;

  beforeEach(() => {
    speech = stubSpeech();
    stubAudio();
  });

  test("Backspace from a focused tile removes the last tile from the message", async () => {
    const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
    await screen.getByRole("button", { name: "hello" }).click();
    await screen.getByRole("button", { name: "world" }).click();

    screen.getByRole("button", { name: "world" }).element().focus();
    await userEvent.keyboard("{Backspace}");

    speech.speak.mockClear();
    await screen.getByRole("button", { name: "Speak message" }).click();

    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["hello"]);
    });
  });

  test("⌘+Z restores a message that ⌘+Backspace cleared", async () => {
    const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
    await screen.getByRole("button", { name: "hello" }).click();
    await screen.getByRole("button", { name: "world" }).click();

    screen.getByRole("button", { name: "world" }).element().focus();
    await userEvent.keyboard("{Meta>}{Backspace}{/Meta}");
    await userEvent.keyboard("{Meta>}z{/Meta}");

    speech.speak.mockClear();
    await screen.getByRole("button", { name: "Speak message" }).click();

    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["hello world"]);
    });
  });

  describe.each([
    ["a suggested phrase", "hello world!"],
    ["the Enable AI suggestions button", "Enable AI suggestions"],
  ])("with %s focused", (_, buttonName) => {
    test.each([
      ["Backspace removes the last tile", "{Backspace}", ["hello"]],
      [
        "Ctrl+Backspace clears the message",
        "{Control>}{Backspace}{/Control}",
        [],
      ],
      ["⌘+Backspace clears the message", "{Meta>}{Backspace}{/Meta}", []],
    ] as const)("%s", async (_, keys, expectedWords) => {
      const board = await renderBoardWithSuggestions();
      await board.focusSuggestionButton(buttonName);

      await userEvent.keyboard(keys);

      expect(board.messageWords()).toEqual(expectedWords);
    });
  });

  describe.each(["Meta", "Control"])("%s+Enter", (modifier) => {
    const shortcut = `{${modifier}>}{Enter}{/${modifier}}`;

    test("speaks the original message without selecting the focused suggestion", async () => {
      const board = await renderBoardWithSuggestions();
      await board.focusSuggestionButton("hello world!");
      speech.speak.mockClear();

      await userEvent.keyboard(shortcut);

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hello world"]);
      });
      expect(board.messageWords()).toEqual(["hello", "world"]);
    });

    test("plays the message once when held on a tile", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "world" }).click();

      speech.speak.mockClear();
      screen.getByRole("button", { name: "world" }).element().focus();
      await userEvent.keyboard(`{${modifier}>}{Enter>4/}{/${modifier}}`);

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hello world"]);
      });
    });

    test("speaks the whole message with Backspace focused and leaves plain Enter available", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "world" }).click();
      const items = screen.getByRole("listitem");
      const backspace = screen.getByRole("button", { name: "Backspace" });

      speech.speak.mockClear();
      backspace.element().focus();
      await userEvent.keyboard(shortcut);

      await expect.element(items).toHaveLength(2);
      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hello world"]);
      });
      await expect.element(backspace).toHaveFocus();

      await userEvent.keyboard("{Enter}");
      await expect.element(items).toHaveLength(1);
      await expect.element(items).toHaveTextContent("hello");
    });

    test.each(["Backspace", "Stop speaking", "world"])(
      "during playback neither restarts speech nor activates the focused %s button",
      async (name) => {
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
        await screen.getByRole("button", { name: "hello" }).click();
        preventSpeechEnd(speech.speak);
        speech.speak.mockClear();

        await screen.getByRole("button", { name: "Speak message" }).click();
        const stop = screen.getByRole("button", { name: "Stop speaking" });
        await expect.element(stop).toBeVisible();

        const button = screen.getByRole("button", { name });
        button.element().focus();
        await userEvent.keyboard(shortcut);

        await expect.element(button).toHaveFocus();
        await expect
          .element(screen.getByRole("listitem"))
          .toHaveTextContent("hello");
        await expect.element(stop).toBeVisible();
        expect(speech.speak).toHaveBeenCalledOnce();
      },
    );
  });

  test("⌘+Enter counts the message as played, so the next tile starts a new one", async () => {
    const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
    const messageItems = screen
      .getByRole("list", { name: "Message" })
      .getByRole("listitem");
    await screen.getByRole("button", { name: "hello" }).click();

    screen.getByRole("button", { name: "hello" }).element().focus();
    await userEvent.keyboard("{Meta>}{Enter}{/Meta}");
    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["hello", "hello"]);
    });
    await screen.getByRole("button", { name: "world" }).click();

    await expect.element(messageItems).toHaveLength(1);
    await expect.element(messageItems).toHaveTextContent("world");
  });

  test("Escape stops playback in progress", async () => {
    const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
    await screen.getByRole("button", { name: "hello" }).click();

    preventSpeechEnd(speech.speak);

    await screen.getByRole("button", { name: "Speak message" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Stop speaking" }))
      .toBeVisible();

    screen.getByRole("button", { name: "world" }).element().focus();
    await userEvent.keyboard("{Escape}");

    await expect
      .element(screen.getByRole("button", { name: "Speak message" }))
      .toBeVisible();
  });

  test("Escape stops a tile that is speaking", async () => {
    const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
    preventSpeechEnd(speech.speak);

    screen.getByRole("button", { name: "hello" }).element().focus();
    await userEvent.keyboard("{Enter}");
    expect(speech.spokenTexts()).toEqual(["hello"]);
    speech.cancel.mockClear();

    await userEvent.keyboard("{Escape}");

    expect(speech.cancel).toHaveBeenCalledOnce();
  });

  test("Escape skips speech cancellation while idle", async () => {
    const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
    await screen.getByRole("button", { name: "hello" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Speak message" }))
      .toBeEnabled();
    speech.cancel.mockClear();

    screen.getByRole("button", { name: "world" }).element().focus();
    await userEvent.keyboard("{Escape}");

    expect(speech.cancel).not.toHaveBeenCalled();
  });

  test("⌘+Enter plays the message over a tile that is speaking", async () => {
    const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
    await screen.getByRole("button", { name: "hello" }).click();
    preventSpeechEnd(speech.speak);

    screen.getByRole("button", { name: "world" }).element().focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{Meta>}{Enter}{/Meta}");

    await vi.waitFor(() => {
      expect(speech.spokenTexts().at(-1)).toBe("hello world");
    });
  });

  test.each([
    ["Ctrl+Alt", { ctrlKey: true, altKey: true }],
    ["Meta+Shift", { metaKey: true, shiftKey: true }],
    ["Ctrl+Meta", { ctrlKey: true, metaKey: true }],
  ] as const)(
    "%s+Enter reaches the focused tile even when held",
    async (_, modifiers) => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const tile = screen.getByRole("button", { name: "hello" }).element();
      tile.focus();
      const onKeyDown = vi.fn();
      tile.addEventListener("keydown", onKeyDown);

      for (const repeat of [false, true]) {
        const event = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
          repeat,
          ...modifiers,
        });
        tile.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
      }

      expect(onKeyDown).toHaveBeenCalledTimes(2);
    },
  );

  describe.each([
    ["Enter", "{Enter>4/}"],
    ["Shift+Enter", "{Shift>}{Enter>4/}{/Shift}"],
  ])("holding %s", (_, keys) => {
    test("adds the focused tile to the message once", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      screen.getByRole("button", { name: "hello" }).element().focus();
      await userEvent.keyboard(keys);

      await expect.element(screen.getByRole("listitem")).toHaveLength(1);
      expect(speech.spokenTexts()).toEqual(["hello"]);
    });

    test("on play speaks the message without stopping it", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      preventSpeechEnd(speech.speak);
      speech.speak.mockClear();
      speech.cancel.mockClear();

      screen.getByRole("button", { name: "Speak message" }).element().focus();
      await userEvent.keyboard(keys);

      expect(speech.speak).toHaveBeenCalledOnce();
      expect(speech.cancel).not.toHaveBeenCalled();
      await expect
        .element(screen.getByRole("button", { name: "Stop speaking" }))
        .toBeVisible();
    });
  });

  test("Backspace with focus on body removes the last tile from the message", async () => {
    const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
    await screen.getByRole("button", { name: "hello" }).click();
    await screen.getByRole("button", { name: "world" }).click();

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    expect(document.activeElement).toBe(document.body);

    await userEvent.keyboard("{Backspace}");

    speech.speak.mockClear();
    await screen.getByRole("button", { name: "Speak message" }).click();

    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["hello"]);
    });
  });

  test("holding Enter on a control outside the board keeps repeating it", async () => {
    const handleClick = vi.fn();
    const screen = await render(
      <>
        {communicationBoardTree(TWO_BUTTON_BOARD)}
        <button onClick={handleClick}>Next page</button>
      </>,
    );

    screen.getByRole("button", { name: "Next page" }).element().focus();
    await userEvent.keyboard("{Enter>4/}");

    expect(handleClick.mock.calls.length).toBeGreaterThan(1);
  });

  test.each([
    { key: "Backspace", ctrlKey: false, method: "preventDefault" },
    { key: "z", ctrlKey: true, method: "preventDefault" },
    { key: "Enter", ctrlKey: true, method: "preventDefault" },
    { key: "Escape", ctrlKey: false, method: "stopPropagation" },
  ] as const)(
    "leaves $key (ctrlKey=$ctrlKey) to a focused control calling $method",
    async ({ key, ctrlKey, method }) => {
      const handleKeyDown = vi.fn((event: ReactKeyboardEvent) => {
        event[method]();
      });
      const screen = await render(
        <>
          {communicationBoardTree(TWO_BUTTON_BOARD)}
          <button onKeyDown={handleKeyDown}>Other control</button>
        </>,
      );
      preventSpeechEnd(speech.speak);
      await screen.getByRole("button", { name: "hello" }).click();
      await vi.waitFor(() => {
        expect(speech.speak).toHaveBeenCalledOnce();
      });
      speech.cancel.mockClear();

      screen.getByRole("button", { name: "Other control" }).element().focus();
      const keys = `{${key}}`;
      await userEvent.keyboard(ctrlKey ? `{Control>}${keys}{/Control}` : keys);

      expect(handleKeyDown).toHaveBeenCalledWith(
        expect.objectContaining({ key, ctrlKey }),
      );
      await expect
        .element(screen.getByRole("listitem"))
        .toHaveTextContent("hello");
      expect(speech.spokenTexts()).toEqual(["hello"]);
      expect(speech.cancel).not.toHaveBeenCalled();
    },
  );

  test("Backspace typed in a text field leaves the message alone", async () => {
    const screen = await render(
      <>
        {communicationBoardTree(TWO_BUTTON_BOARD)}
        <input aria-label="Note" />
      </>,
    );
    await screen.getByRole("button", { name: "hello" }).click();
    await screen.getByRole("button", { name: "world" }).click();

    const textField = screen.getByRole("textbox", { name: "Note" });
    textField.element().focus();
    await userEvent.keyboard("ab{Backspace}");

    await expect.element(textField).toHaveValue("a");
    speech.speak.mockClear();
    await screen.getByRole("button", { name: "Speak message" }).click();

    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["hello world"]);
    });
  });

  test("Backspace while a modal covers the board leaves the message alone", async () => {
    const renderWithDialog = (isOpen: boolean) => (
      <>
        {communicationBoardTree(TWO_BUTTON_BOARD)}
        <Dialog open={isOpen}>
          <button>Close</button>
        </Dialog>
      </>
    );

    const screen = await render(renderWithDialog(false));
    await screen.getByRole("button", { name: "hello" }).click();
    await screen.getByRole("button", { name: "world" }).click();

    await screen.rerender(renderWithDialog(true));

    screen.getByRole("button", { name: "Close" }).element().focus();
    // WebKit navigates back on an unhandled Backspace. Listening on window runs
    // after document, so the board shortcut still sees an unprevented event.
    const preventNavigation = (event: KeyboardEvent) => {
      event.preventDefault();
    };
    window.addEventListener("keydown", preventNavigation);
    try {
      await userEvent.keyboard("{Backspace}");
    } finally {
      window.removeEventListener("keydown", preventNavigation);
    }

    await screen.rerender(renderWithDialog(false));

    speech.speak.mockClear();
    await screen.getByRole("button", { name: "Speak message" }).click();

    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["hello world"]);
    });
  });
});

async function renderBoardWithSuggestions() {
  stubProofreader().availability.mockResolvedValue("downloadable");
  stubRewriter((input) => `${input}!`);
  const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
  await screen.getByRole("button", { name: "hello" }).click();
  await screen.getByRole("button", { name: "world" }).click();

  const messageItems = screen
    .getByRole("list", { name: "Message" })
    .getByRole("listitem");

  async function focusSuggestionButton(buttonName: string) {
    const button = screen.getByRole("button", { name: buttonName });
    await expect.element(button).toBeVisible();
    button.element().focus();
    await expect.element(button).toHaveFocus();
  }

  function messageWords() {
    return messageItems.elements().map((item) => item.textContent);
  }

  return { focusSuggestionButton, messageWords };
}
