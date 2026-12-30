import { obfToBoard } from "@features/library/testing";
import { setCommunicationLanguage } from "@shared/language/language-store";
import { AppProviders } from "@shared/providers/app-providers";
import { assertDefined } from "@shared/testing/assert-defined";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { expectConsoleWarning } from "@shared/testing/expect-console-warning";
import { stubAudio } from "@shared/testing/stub-audio";
import {
  makeProofreadResult,
  stubProofreader,
  stubRewriter,
} from "@shared/testing/stub-built-in-ai";
import {
  endUtterance,
  failUtterance,
  lastUtterance,
  preventSpeechEnd,
  reachUtteranceBoundary,
  stubSpeech,
} from "@shared/testing/stub-speech";
import { TEST_IMAGE_SRC } from "@shared/testing/test-image";
import { setTestViewport } from "@shared/testing/viewport";
import type { OBFBoard } from "@shayc/open-board-format";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { type Locator, userEvent } from "vitest/browser";
import { CommunicationBoard } from "./communication-board";
import type { Message } from "./message/message";
import { restoreMessageDraft } from "./message/message-draft";
import {
  setMessageHighlightingEnabled,
  setMessageImagesVisible,
  setMessagePlayTiles,
} from "./message/message-preferences-store";
import { setSuggestionsVisible } from "./suggestions/suggestion-preferences-store";
import { withBoardRouter } from "./testing/board-router";
import {
  communicationBoardTree,
  EMPTY_MESSAGE_REVIEW,
  renderCommunicationBoard,
  TWO_BUTTON_BOARD,
} from "./testing/render-communication-board";
import {
  setTileBrightness,
  setTileLabelPlacement,
} from "./tile/tile-preferences-store";

const SPELL_THEN_SPEAK_BOARD: OBFBoard = {
  format: "open-board-0.1",
  id: "spell-then-speak-board",
  locale: "en",
  buttons: [{ id: "btn-1", label: "S", actions: ["+s", ":speak"] }],
  grid: { rows: 1, columns: 1, order: [["btn-1"]] },
};

const KEYBOARD_BOARD: OBFBoard = {
  format: "open-board-0.1",
  id: "keyboard-board",
  locale: "en",
  buttons: [
    { id: "word", label: "the" },
    { id: "letter-c", label: "C", action: "+c" },
    { id: "letter-a", label: "A", action: "+a" },
    {
      id: "space",
      label: " ",
      image_id: "space-symbol",
      actions: [":space", ":shift"],
    },
    { id: "sp1", label: " shift", action: ":shift" },
  ],
  grid: {
    rows: 1,
    columns: 5,
    order: [["word", "letter-c", "letter-a", "space", "sp1"]],
  },
  images: [{ id: "space-symbol", data: TEST_IMAGE_SRC }],
};

const SPEAK_THEN_CLEAR_BOARD: OBFBoard = {
  format: "open-board-0.1",
  id: "speak-then-clear-board",
  locale: "en",
  buttons: [
    {
      id: "btn-1",
      label: "Say then clear",
      vocalization: "Ignore this vocalization",
      sound_id: "recording",
      actions: ["+hi", ":speak", ":clear"],
    },
  ],
  grid: { rows: 1, columns: 1, order: [["btn-1"]] },
  sounds: [{ id: "recording", url: "/recording.mp3" }],
};

const SYMBOL_BOARD: OBFBoard = {
  format: "open-board-0.1",
  id: "symbol-board",
  locale: "en",
  buttons: [
    { id: "btn-1", label: "hello", image_id: "img-1" },
    { id: "btn-2", label: "world", image_id: "img-2" },
  ],
  grid: { rows: 1, columns: 2, order: [["btn-1", "btn-2"]] },
  images: [
    { id: "img-1", data: TEST_IMAGE_SRC },
    { id: "img-2", data: TEST_IMAGE_SRC },
  ],
};

describe("CommunicationBoard", () => {
  let speech: ReturnType<typeof stubSpeech>;
  let audio: ReturnType<typeof stubAudio>;

  beforeEach(() => {
    speech = stubSpeech();
    audio = stubAudio();
  });

  describe("rendering", () => {
    test("axe checks pass for communication board", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await expectNoA11yViolations(screen.container, {
        reviewedIncomplete: [EMPTY_MESSAGE_REVIEW],
      });
    });

    test("exposes the message bar, controls and tiles to assistive technology", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await expect.element(screen.container).toMatchAriaInlineSnapshot(`
        - /children: deep-equal
        - list "Message"
        - button "Undo message edit" [disabled]: Undo
        - grid "Communication board":
          - row:
            - gridcell "hello":
              - button "hello"
            - gridcell "world":
              - button "world"
        - button "Go back to the previous board" [disabled]: Back
        - button "Go home" [disabled]: Home
        - button "Delete" [disabled]
        - button "Speak message" [disabled]: Speak
      `);
    });

    test("keeps the active cell and message focused across rotation", async () => {
      await setTestViewport(390, 844);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const tile = screen.getByRole("button", { name: "world" });
      await tile.click();
      tile.element().focus();
      await setTestViewport(844, 390);
      await expect.element(tile).toHaveFocus();
      const message = screen.getByRole("list");
      message.element().focus();
      await setTestViewport(390, 844);
      await expect.element(message).toHaveFocus();
      await expect.element(tile).toHaveAttribute("tabindex", "0");
    });

    test.each([
      "Undo message edit",
      "Go back to the previous board",
      "Go home",
      "Delete",
      "Speak message",
      "One moment",
    ])("keeps focus on %s as controls move between layouts", async (name) => {
      await setTestViewport(820, 1180);
      const screen = await renderBoardWithDefaults();
      const button = screen.getByRole("button", { name });
      button.element().focus();

      await setTestViewport(390, 844);
      await expect.element(button).toHaveFocus();
      await setTestViewport(844, 390);
      await expect.element(button).toHaveFocus();
      await setTestViewport(820, 1180);
      await expect.element(button).toHaveFocus();
    });

    test("keeps the focused suggestion and its AI sessions across layouts", async () => {
      await setTestViewport(600, 800);
      const proofreader = stubProofreader(() =>
        makeProofreadResult("Hello, it is good to see you."),
      );
      const rewriter = stubRewriter(() => "Hi there, how are you today?");
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      const phrases = screen
        .getByRole("group", { name: "Suggestions" })
        .getByRole("button");
      await expect.poll(() => phrases.all().length).toBe(2);
      const phrase = phrases.last();
      phrase.element().focus();

      await setTestViewport(599, 800);
      await expect.element(phrase).toHaveFocus();
      await setTestViewport(844, 390);
      await expect
        .element(screen.getByRole("button", { name: "Speak message" }))
        .toHaveStyle({ flexDirection: "column" });
      await expect.element(phrase).toHaveFocus();
      await expect.element(phrase).toBeInViewport();
      await setTestViewport(820, 1180);
      await expect.element(phrase).toHaveFocus();
      expect(proofreader.create).toHaveBeenCalledTimes(1);
      expect(rewriter.create).toHaveBeenCalledTimes(2);
      expect(proofreader.proofread).toHaveBeenCalledTimes(1);
      expect(rewriter.rewrite).toHaveBeenCalledTimes(2);
    });

    test("does not reclaim focus after the user leaves the controls", async () => {
      await setTestViewport(820, 1180);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const button = screen.getByRole("button", { name: "Delete" }).element();
      button.focus();
      button.blur();
      await setTestViewport(390, 844);
      await expect.poll(() => button.isConnected).toBe(false);
      await expect
        .element(screen.getByRole("button", { name: "Delete" }))
        .not.toHaveFocus();
    });

    test("names the tile grid with the board's name", async () => {
      const namedBoard: OBFBoard = { ...TWO_BUTTON_BOARD, name: "Core words" };

      const screen = await renderCommunicationBoard(namedBoard);

      await expect
        .element(screen.getByRole("grid", { name: "Core words" }))
        .toBeVisible();
    });

    test("gives the tile grid a default accessible name when the board name is blank", async () => {
      const screen = await renderCommunicationBoard({
        ...TWO_BUTTON_BOARD,
        name: " \t\n\u00a0 ",
      });

      await expect
        .element(screen.getByRole("grid", { name: "Communication board" }))
        .toBeVisible();
    });
  });

  describe("suggestions", () => {
    test("hides defaults and skips AI when suggestions are off", async () => {
      const rewriter = stubRewriter();
      const proofreader = stubProofreader();
      setSuggestionsVisible(false);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      const suggestions = screen.getByRole("group", { name: "Suggestions" });
      await expect.element(suggestions).not.toBeInTheDocument();
      await screen.getByRole("button", { name: "hello" }).click();
      await expect.element(suggestions).not.toBeInTheDocument();
      expect(rewriter.availability).not.toHaveBeenCalled();
      expect(proofreader.availability).not.toHaveBeenCalled();
      expect(rewriter.create).not.toHaveBeenCalled();
      expect(proofreader.create).not.toHaveBeenCalled();
    });

    test("returns the row's space to the grid when suggestions are turned off", async () => {
      await setTestViewport(375, 667);
      const screen = await renderBoardWithDefaults();
      const suggestions = screen.getByRole("group", { name: "Suggestions" });
      const grid = screen.getByRole("grid").element();
      const initialHeight = grid.getBoundingClientRect().height;

      setSuggestionsVisible(false);
      await expect.element(suggestions).not.toBeInTheDocument();
      expect(grid.getBoundingClientRect().height).toBeGreaterThanOrEqual(
        initialHeight + 48,
      );

      setSuggestionsVisible(true);
      await expect.element(suggestions).toBeVisible();
      expect(grid.getBoundingClientRect().height).toBe(initialHeight);
    });

    test("hiding inline suggestions keeps the RTL controls and grid anchored", async () => {
      await setTestViewport(820, 1180);
      setCommunicationLanguage("he");
      stubRewriter();
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const suggestions = screen.getByRole("group", { name: "הצעות" });
      await expect.element(suggestions).toBeVisible();
      const speak = screen.getByRole("button", { name: "הקראה" }).element();
      const home = screen
        .getByRole("button", { name: "חזרה לעמוד הבית" })
        .element();
      const grid = screen.getByRole("grid").element();
      const top = grid.getBoundingClientRect().top;
      expect(speak.getBoundingClientRect().left).toBe(24);
      expect(home.getBoundingClientRect().left).toBeGreaterThan(
        speak.getBoundingClientRect().right,
      );
      setSuggestionsVisible(false);
      await expect.element(suggestions).not.toBeInTheDocument();
      expect(grid.getBoundingClientRect().top).toBe(top);
      expect(speak.getBoundingClientRect().left).toBe(24);
    });

    test.each(["unsupported", "unavailable", "unavailable in this language"])(
      "leaves no suggestions or empty row when AI is %s",
      async (status) => {
        await setTestViewport(375, 667);
        if (status === "unavailable") {
          stubRewriter().availability.mockResolvedValue("unavailable");
        }
        if (status === "unavailable in this language") {
          stubRewriter().availability.mockImplementation((options) =>
            Promise.resolve(
              options?.expectedInputLanguages ? "unavailable" : "available",
            ),
          );
        }
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
        const grid = screen.getByRole("grid").element();
        const gridTop = () => grid.getBoundingClientRect().top;
        const suggestions = screen.getByRole("group", { name: "Suggestions" });
        const messageBottom = screen
          .getByRole("list", { name: "Message" })
          .element()
          .getBoundingClientRect().bottom;

        await expect.poll(() => gridTop() - messageBottom).toBeLessThan(48);
        await expect.element(suggestions).not.toBeInTheDocument();
        await screen.getByRole("button", { name: "hello" }).click();
        await expect.element(suggestions).not.toBeInTheDocument();
        expect(gridTop() - messageBottom).toBeLessThan(48);
      },
    );

    test("shows the pending dots while the model loads for a message", async () => {
      stubRewriter().create.mockReturnValue(new Promise(() => undefined));
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const dots = screen.getByTestId("suggestions-pending");
      await expect
        .element(screen.getByRole("button", { name: "Hi" }))
        .toBeVisible();
      await expect.element(dots).not.toBeInTheDocument();

      await screen.getByRole("button", { name: "hello" }).click();
      await expect.element(dots).toBeInTheDocument();
    });

    test("keeps tiles in place while checking for AI and composing", async () => {
      await setTestViewport(375, 667);
      const availability = Promise.withResolvers<Availability>();
      stubRewriter().availability.mockReturnValue(availability.promise);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const tile = screen.getByRole("button", { name: "hello" });
      const suggestions = screen.getByRole("group", { name: "Suggestions" });
      const tileTop = () => tile.element().getBoundingClientRect().top;
      const initialTop = tileTop();
      await expect.element(suggestions).not.toBeInTheDocument();

      availability.resolve("available");
      await expect.element(suggestions).toBeVisible();
      expect(tileTop()).toBe(initialTop);

      await tile.click();
      await expect.element(suggestions).not.toBeInTheDocument();
      expect(tileTop()).toBe(initialTop);
    });

    test.each([
      ["es", "Gracias", "es"],
      ["ur", "Thank you", "en"],
    ])(
      "uses the translated suggestion’s language for %s",
      async (language, phrase, expectedLanguage) => {
        setCommunicationLanguage(language);
        stubRewriter();
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
        const button = screen.getByRole("button", { name: phrase });
        await expect.element(button).toHaveAttribute("lang", expectedLanguage);
        await button.click();
        await expect
          .element(screen.getByRole("listitem").first())
          .toHaveAttribute("lang", expectedLanguage);
      },
    );

    test("shows every default suggestion label at 320 px", async () => {
      await setTestViewport(320, 900);
      const screen = await renderBoardWithDefaults();
      const suggestions = screen.getByRole("group", { name: "Suggestions" });
      // Wider system fonts can push the outer padding offscreen.
      const label = document.createRange();
      const viewport = suggestions.element().getBoundingClientRect();
      for (const button of suggestions.getByRole("button").all()) {
        label.selectNodeContents(button.element());
        const rect = label.getBoundingClientRect();
        expect(rect.left).toBeGreaterThanOrEqual(viewport.left);
        expect(rect.right).toBeLessThanOrEqual(viewport.right);
      }
    });

    test.each([360, 820])(
      "fits the default suggestions at %i px",
      async (width) => {
        await setTestViewport(width, 900);
        const screen = await renderBoardWithDefaults();
        const row = screen
          .getByRole("group", { name: "Suggestions" })
          .element();
        expect(row.scrollWidth).toBe(row.clientWidth);
      },
    );

    test.each([600, 718, 768])(
      "keeps suggestions in the action row at %i px",
      async (width) => {
        await setTestViewport(width, 900);
        const screen = await renderBoardWithDefaults();
        const row = screen
          .getByRole("group", { name: "Suggestions" })
          .element()
          .getBoundingClientRect();
        const speak = screen
          .getByRole("button", { name: "Speak message" })
          .element()
          .getBoundingClientRect();
        expect(row.top + row.height / 2).toBeCloseTo(
          speak.top + speak.height / 2,
          0,
        );
      },
    );

    test.each([
      { language: "en", first: "Hi there", last: "Hello there" },
      { language: "he", first: "שלום לך", last: "שלום לכולם" },
    ])(
      "keeps the first $language suggestion in place as results arrive",
      async ({ language, first, last }) => {
        await setTestViewport(1180, 820);
        setCommunicationLanguage(language);
        const correction = Promise.withResolvers<ProofreadResult>();
        stubProofreader(() => correction.promise);
        stubRewriter(() => first);
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
        await screen.getByRole("button", { name: "hello" }).click();

        const suggestion = screen.getByRole("button", { name: first });
        await expect.element(suggestion).toBeVisible();
        const button = suggestion.element();
        button.focus();
        const initial = button.getBoundingClientRect();

        correction.resolve(makeProofreadResult(last));
        const next = screen.getByRole("button", { name: last });
        await expect.element(next).toBeVisible();
        expect(button).toHaveFocus();
        expect(button.getBoundingClientRect().left).toBe(initial.left);
        const bounds = next.element().getBoundingClientRect();
        const [left, right] =
          language === "he" ? [bounds, initial] : [initial, bounds];
        expect(right.left - left.right).toBe(12);
        const transparent = { backgroundColor: "transparent" };
        await expect.element(suggestion).not.toHaveStyle(transparent);
        await expect.element(next).not.toHaveStyle(transparent);
      },
    );

    test.each([320, 600])(
      "keeps padded suggestions reachable without moving the controls at %i px",
      async (width) => {
        await setTestViewport(width, 900);
        const screen = await renderBoardWithDefaults();
        const phrases = screen.getByRole("group", { name: "Suggestions" });
        const row = phrases.element();
        const speak = screen
          .getByRole("button", { name: "Speak message" })
          .element();
        const before = speak.getBoundingClientRect();

        for (const button of phrases.getByRole("button").all()) {
          const bounds = button.element().getBoundingClientRect();
          expect(bounds.width).toBeGreaterThanOrEqual(48);
          expect(bounds.height).toBeGreaterThanOrEqual(48);
          expect(getComputedStyle(button.element()).paddingInline).toBe("12px");
        }

        screen.getByRole("button", { name: "One moment" }).element().focus();
        await userEvent.tab();
        const last = screen
          .getByRole("button", { name: "Thank you" })
          .element();
        expect(last).toHaveFocus();
        await expect
          .poll(() => last.getBoundingClientRect().right)
          .toBeLessThanOrEqual(row.getBoundingClientRect().right);
        expect(speak.getBoundingClientRect().left).toBe(before.left);
      },
    );

    test.each(["button", "shortcut"])(
      "a suggestion replaces the draft silently and the Undo %s restores the original tile",
      async (method) => {
        setMessagePlayTiles(false);
        stubRewriter(() => "Good day");
        const screen = await renderCommunicationBoard(SYMBOL_BOARD);
        const suggestions = screen.getByRole("group", { name: "Suggestions" });
        await screen.getByRole("button", { name: "hello" }).click();
        await suggestions.getByRole("button", { name: "Good day" }).click();

        await expect.element(getMessageItems(screen)).toHaveLength(2);
        await expect
          .element(screen.getByRole("list", { name: "Message" }))
          .not.toHaveFocus();
        expect(
          screen
            .getByRole("listitem")
            .all()
            .map((item) => item.element().textContent),
        ).toEqual(["Good", "day"]);
        expect(speech.spokenTexts()).toEqual([]);

        if (method === "button") {
          await screen
            .getByRole("button", { name: "Undo message edit" })
            .click();
        } else {
          await userEvent.keyboard("{Control>}z{/Control}");
        }
        await expect
          .element(getMessageItems(screen))
          .toHaveTextContent("hello");
        expect(speech.spokenTexts()).toEqual([]);
        expect(
          getMessageItems(screen).element().querySelector("img"),
        ).not.toBeNull();
        await expect
          .element(suggestions.getByRole("button", { name: "Good day" }))
          .toBeVisible();
      },
    );

    test("the first Backspace edits the last word of a default suggestion", async () => {
      const screen = await renderBoardWithDefaults(KEYBOARD_BOARD);
      await screen.getByRole("button", { name: "One moment" }).click();
      await screen.getByRole("button", { name: "Delete" }).click();
      const lastWord = getMessageItems(screen).last();
      expect(lastWord.element().textContent).toBe("momen");
      await screen.getByRole("button", { name: "C", exact: true }).click();
      expect(lastWord.element().textContent).toBe("momenc");
    });

    test("spelling extends the last word of a default suggestion until a space", async () => {
      const screen = await renderBoardWithDefaults(KEYBOARD_BOARD);
      await screen.getByRole("button", { name: "One moment" }).click();
      await screen.getByRole("button", { name: "A", exact: true }).click();
      await screen.getByRole("button", { name: "Space", exact: true }).click();
      await screen.getByRole("button", { name: "C", exact: true }).click();

      const words = getMessageItems(screen);
      await expect.element(words).toHaveLength(3);
      await expect.element(words.nth(1)).toHaveTextContent("momenta");
      await expect.element(words.nth(2)).toHaveTextContent("c");
    });

    test("moves keyboard focus to the message after selecting a default", async () => {
      const screen = await renderBoardWithDefaults();
      const greeting = screen.getByRole("button", { name: "Hi" });
      greeting.element().focus();
      await userEvent.keyboard("{Enter}");
      await expect
        .element(screen.getByRole("listitem"))
        .toHaveTextContent("Hi");
      await expect
        .element(screen.getByRole("list", { name: "Message" }))
        .toHaveFocus();
    });

    test("keeps tiles stable and restores focus as defaults and AI suggestions alternate", async () => {
      stubRewriter(() => "Good day");
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const suggestions = screen.getByRole("group", { name: "Suggestions" });
      const greeting = suggestions.getByRole("button", { name: "Hi" });
      const rewrite = suggestions.getByRole("button", { name: "Good day" });
      await expect.element(greeting).toBeVisible();
      const tile = screen.getByRole("button", { name: "world" }).element();
      const bounds = tile.getBoundingClientRect();

      greeting.element().focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(rewrite).toBeVisible();
      await expect.element(greeting).not.toBeInTheDocument();
      await expect
        .element(screen.getByRole("list", { name: "Message" }))
        .toHaveFocus();
      expect(tile.getBoundingClientRect().toJSON()).toEqual(bounds.toJSON());

      rewrite.element().focus();
      await userEvent.keyboard("{Control>}{Backspace}{/Control}");
      await expect.element(greeting).toHaveFocus();
      await expect.element(rewrite).not.toBeInTheDocument();
      expect(tile.getBoundingClientRect().toJSON()).toEqual(bounds.toJSON());
    });

    test("restores the grid tab stop if suggestions disappear during Ctrl+Backspace", async () => {
      stubRewriter(() => "Good day");
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const tile = screen.getByRole("button", { name: "world" });
      tile.element().focus();
      await userEvent.keyboard("{Enter}");

      const suggestion = screen.getByRole("button", { name: "Good day" });
      await expect.element(suggestion).toBeVisible();
      suggestion.element().focus();
      await userEvent.keyboard("{Control>}");
      setSuggestionsVisible(false);
      await expect.element(suggestion).not.toBeInTheDocument();
      await userEvent.keyboard("{Backspace}{/Control}");

      await expect.element(tile).toHaveFocus();
    });

    test.each(["Enter", "Space"])(
      "focuses the message after enabling suggestions with %s",
      async (key) => {
        const { enableButton, suggestion, message } =
          await renderBoardWithDownloadableModel();
        enableButton.element().focus();
        await userEvent.keyboard(`{${key}}`);
        await expect.element(suggestion).toBeVisible();
        await expect.element(message).toHaveFocus();
      },
    );

    test("enabling suggestions by click leaves the message unfocused", async () => {
      const { enableButton, suggestion, message } =
        await renderBoardWithDownloadableModel();
      await enableButton.click();
      await expect.element(suggestion).toBeVisible();
      await expect.element(message).not.toHaveFocus();
    });

    test("returns focus to the message after accepting a suggestion with the keyboard", async () => {
      stubRewriter(() => "Good day");
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      const suggestion = screen.getByRole("button", { name: "Good day" });
      await expect.element(suggestion).toBeVisible();
      suggestion.element().focus();
      await userEvent.keyboard("{Enter}");

      const message = screen.getByRole("list", { name: "Message" });
      await expect.element(message.getByText("day")).toBeVisible();
      await expect.element(message).toHaveFocus();
    });
  });

  describe("language", () => {
    test("marks tiles and message parts with the board's language", async () => {
      const screen = await renderCommunicationBoard({
        ...TWO_BUTTON_BOARD,
        locale: "es",
      });

      const tile = screen.getByRole("button", { name: "hello" });
      await tile.click();

      await expect.element(tile).toHaveAttribute("lang", "es");
      await expect
        .element(screen.getByRole("listitem"))
        .toHaveAttribute("lang", "es");
    });

    test("prefers the board language for tile speech", async () => {
      setCommunicationLanguage("he");
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();

      await vi.waitFor(() => {
        expect(lastUtterance(speech.speak).lang).toBe("en");
      });
    });

    test("uses the communication language for tiles on boards without a language", async () => {
      setCommunicationLanguage("he");
      const screen = await renderCommunicationBoard({
        ...TWO_BUTTON_BOARD,
        locale: undefined,
      });

      await screen.getByRole("button", { name: "hello" }).click();

      await vi.waitFor(() => {
        expect(lastUtterance(speech.speak).lang).toBe("he");
      });
    });

    test("suggests in the communication language, not the board's", async () => {
      setCommunicationLanguage("he");
      const { create } = stubRewriter((input) => `${input}!`);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();

      await expect
        .element(screen.getByRole("button", { name: "hello!" }))
        .toHaveAttribute("lang", "he");
      for (const [options] of create.mock.calls) {
        expect(options).toMatchObject({ outputLanguage: "he" });
      }
    });

    test("leaves tiles on the document's language when the board declares none", async () => {
      const screen = await renderCommunicationBoard({
        ...TWO_BUTTON_BOARD,
        locale: undefined,
      });

      await expect
        .element(screen.getByRole("button", { name: "hello" }))
        .not.toHaveAttribute("lang");
    });

    test("uses the communication language's direction even when the UI falls back", async () => {
      setCommunicationLanguage("ur");
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      const first = screen.getByRole("button", { name: "hello" }).element();
      const second = screen.getByRole("button", { name: "world" }).element();

      expect(document.documentElement).toHaveAttribute("dir", "ltr");
      expect(screen.getByRole("grid").element().matches(":dir(rtl)")).toBe(
        true,
      );
      expect(first.getBoundingClientRect().left).toBeGreaterThan(
        second.getBoundingClientRect().left,
      );
    });
  });

  describe("layout", () => {
    const LARGE_GRID_SIZE = 20;
    const LARGE_GRID_BOARD: OBFBoard = {
      format: "open-board-0.1",
      id: "large-grid-board",
      locale: "en",
      buttons: Array.from({ length: LARGE_GRID_SIZE ** 2 }, (_, index) => ({
        id: `btn-${index}`,
        label: `Button ${index}`,
      })),
      grid: {
        rows: LARGE_GRID_SIZE,
        columns: LARGE_GRID_SIZE,
        order: Array.from({ length: LARGE_GRID_SIZE }, (_, rowIndex) =>
          Array.from(
            { length: LARGE_GRID_SIZE },
            (_, columnIndex) =>
              `btn-${rowIndex * LARGE_GRID_SIZE + columnIndex}`,
          ),
        ),
      },
    };

    const LAYOUT_CASES = [
      {
        name: "a phone",
        width: 375,
        height: 756,
        pageMargin: 16,
        clearance: 4,
        overflowHint: 8,
        wholeRows: 4,
        isPlayBelowGrid: true,
        playEnd: 16,
        playHeight: 56,
        navigationIconSize: 28,
        backspaceIconSize: 28,
        playIconSize: 30,
        messageBarStart: 16,
        messageBarEnd: 16,
        messageBarHeight: 88,
      },
      {
        name: "a tablet",
        width: 1024,
        height: 704,
        pageMargin: 24,
        clearance: 8,
        overflowHint: 16,
        wholeRows: 4,
        isPlayBelowGrid: false,
        playEnd: 24,
        playHeight: 56,
        navigationIconSize: 28,
        backspaceIconSize: 28,
        playIconSize: 30,
        messageBarStart: 24,
        messageBarEnd: 24,
        messageBarHeight: 88,
      },
    ];

    test.each([
      [320, 256],
      [488, 354],
      [874, 354],
      [1016, 430],
      [1440, 531],
    ])(
      "keeps labelled actions beside a scrollable landscape board at %i × %i",
      async (width, height) => {
        await setTestViewport(width, height);
        stubRewriter();
        const screen = await renderCommunicationBoard(LARGE_GRID_BOARD, [
          "/sets/set-1/boards/large-grid-board",
        ]);
        await expect
          .element(screen.getByRole("group", { name: "Suggestions" }))
          .toBeVisible();
        const play = screen.getByRole("button", { name: "Speak message" });
        const home = screen.getByRole("button", { name: "Go home" });
        const back = screen.getByRole("button", {
          name: "Go back to the previous board",
        });
        const del = screen.getByRole("button", { name: "Delete" });
        const bar = screen.getByRole("list").element().parentElement;
        assertDefined(bar);
        const bounds = bar.getBoundingClientRect();
        expect(bounds.height).toBe(64);
        expect(bounds.left).toBeCloseTo(width - bounds.right, 0);
        const undo = screen.getByRole("button", { name: "Undo message edit" });
        await expect.element(undo).toBeInViewport({ ratio: 1 });
        expect(undo.element().getBoundingClientRect().width).toBe(48);
        expect(
          screen.getByRole("list").element().clientWidth,
        ).toBeGreaterThanOrEqual(49);
        const grid = screen.getByRole("grid").element().parentElement;
        assertDefined(grid);
        const viewport = grid.getBoundingClientRect();
        expect(grid.scrollHeight).toBeGreaterThan(grid.clientHeight);
        const minimumGridWidth =
          LARGE_GRID_SIZE * 48 + (LARGE_GRID_SIZE + 1) * 6;
        expect(grid.scrollWidth > grid.clientWidth).toBe(
          grid.clientWidth < minimumGridWidth,
        );
        expect(viewport.left).toBeGreaterThanOrEqual(
          home.element().getBoundingClientRect().right,
        );
        expect(viewport.right).toBeLessThanOrEqual(
          play.element().getBoundingClientRect().left,
        );
        const playIconSize = width < 375 ? 24 : 30;
        for (const control of [home, back, del, play]) {
          await expect.element(control).toBeInViewport({ ratio: 1 });
          expect(control.element().textContent).not.toBe("");
          expect(iconSize(control)).toBe(control === play ? playIconSize : 28);
          expect(
            control.element().getBoundingClientRect().height,
          ).toBeGreaterThanOrEqual(48);
        }
        expect(home.element().getBoundingClientRect().top).toBe(
          del.element().getBoundingClientRect().top,
        );
        expect(back.element().getBoundingClientRect().top).toBe(
          play.element().getBoundingClientRect().top,
        );
        const cell = screen.getByRole("gridcell").first().element();
        expect(cell.getBoundingClientRect().width).toBeGreaterThanOrEqual(48);
        expect(cell.firstElementChild?.getBoundingClientRect().width).toBe(
          cell.getBoundingClientRect().width,
        );
        setSuggestionsVisible(false);
        await expect
          .poll(() => bar.getBoundingClientRect().width)
          .toBeGreaterThan(bounds.width);
        expect(bar.getBoundingClientRect().left).toBe(bounds.left);
      },
    );
    test.each(LAYOUT_CASES)(
      "positions Play and spaces the message bar and grid on $name",
      async ({
        width,
        height,
        pageMargin,
        clearance,
        overflowHint,
        wholeRows,
        isPlayBelowGrid,
        playEnd,
        playHeight,
        messageBarStart,
        messageBarEnd,
        messageBarHeight,
      }) => {
        await setTestViewport(width, height);
        const screen = await renderBoardWithDefaults(LARGE_GRID_BOARD);
        await expect.element(screen.getByRole("grid")).toBeVisible();

        const atStart = measureBoardLayout(screen.container);
        expect(atStart.isPlayBelowGrid).toBe(isPlayBelowGrid);
        expect(atStart.playEnd).toBeCloseTo(playEnd, 0);
        expect(atStart.playHeight).toBeCloseTo(playHeight, 0);
        expect(atStart.headerGap).toBeCloseTo(pageMargin - 8, 0);
        expect(atStart.messageBarStart).toBeCloseTo(messageBarStart, 0);
        expect(atStart.messageBarEnd).toBeCloseTo(messageBarEnd, 0);
        expect(atStart.messageBarHeight).toBeCloseTo(messageBarHeight, 0);
        expect(atStart.firstTileStart).toBeCloseTo(pageMargin, 0);
        expect(atStart.messageToPhrases).toBeCloseTo(16, 0);
        expect(atStart.phraseBarHeight).toBeCloseTo(48, 0);
        expect(atStart.controlsToGrid).toBeCloseTo(clearance, 0);
        expect(atStart.edgeAboveToFirstRow).toBeCloseTo(pageMargin, 0);
        expect(atStart.wholeRows).toBe(wholeRows);
        expect(atStart.bottomHint).toBeCloseTo(overflowHint, 0);
        expect(atStart.sideHint).toBeCloseTo(overflowHint, 0);

        const atEnd = measureBoardLayout(screen.container, {
          isScrolledToEnd: true,
        });
        expect(atEnd.lastRowToEdgeBelow).toBeCloseTo(pageMargin, 0);
        expect(atEnd.topHint).toBeCloseTo(overflowHint, 0);
      },
    );

    test.each(LAYOUT_CASES)(
      "sizes and aligns the board controls on $name",
      async ({
        width,
        height,
        navigationIconSize,
        backspaceIconSize,
        playIconSize,
      }) => {
        await setTestViewport(width, height);
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
        await expect.element(screen.getByRole("grid")).toBeVisible();

        const back = screen.getByRole("button", {
          name: "Go back to the previous board",
        });
        const home = screen.getByRole("button", { name: "Go home" });
        const backspace = screen.getByRole("button", {
          name: "Delete",
        });
        const play = screen.getByRole("button", { name: "Speak message" });
        const backspaceSize = backspace.element().getBoundingClientRect();
        const playSize = play.element().getBoundingClientRect();

        expect(iconSize(back)).toBe(navigationIconSize);
        expect(iconSize(home)).toBe(navigationIconSize);
        expect(iconSize(backspace)).toBe(backspaceIconSize);
        expect(iconSize(play)).toBe(playIconSize);
        expect(back.element().getBoundingClientRect().height).toBe(
          playSize.height,
        );
        expect(home.element().getBoundingClientRect().height).toBe(
          playSize.height,
        );

        const bar = screen.getByRole("list").element().parentElement;
        assertDefined(bar);
        expect(getComputedStyle(bar).borderTopLeftRadius).toBe("20px");
        expect(backspaceSize.height).toBe(playSize.height);
        expect(backspaceSize.top).toBe(playSize.top);
        expect(backspaceSize.right).toBeLessThan(playSize.left);
        expect(play.element().textContent).toBe("Speak");
      },
    );

    function measureBoardLayout(
      container: Element,
      { isScrolledToEnd = false } = {},
    ) {
      const grid = container.querySelector("[role='grid']");
      const scroller = grid?.parentElement;
      const messageBar =
        container.querySelector("[role='list']")?.parentElement;
      const playButton = container.querySelector(
        "[aria-label='Speak message']",
      );
      const controlBar = container
        .querySelector("[aria-label='Go home']")
        ?.closest("[data-scan-group]");
      assertDefined(grid);
      assertDefined(scroller);
      assertDefined(messageBar);
      assertDefined(playButton);
      assertDefined(controlBar);

      if (isScrolledToEnd) {
        scroller.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
      }

      const viewport = scroller.getBoundingClientRect();
      const bar = messageBar.getBoundingClientRect();
      const play = playButton.getBoundingClientRect();
      const controls = controlBar.getBoundingClientRect();
      const rows = Array.from(grid.querySelectorAll("[role='row']"), (row) =>
        row.getBoundingClientRect(),
      );
      const columns = Array.from(
        grid.querySelectorAll("[role='row']:first-child > [role='gridcell']"),
        (cell) => cell.getBoundingClientRect(),
      );
      const wholeRows = rows.filter(
        (row) =>
          row.top >= viewport.top - 0.5 && row.bottom <= viewport.bottom + 0.5,
      );
      const firstColumn = columns.at(0);
      assertDefined(firstColumn);

      const rowAbove = rows.find(
        (row) => row.top < viewport.top - 0.5 && row.bottom > viewport.top,
      );
      const rowBelow = rows.find(
        (row) =>
          row.top < viewport.bottom && row.bottom > viewport.bottom + 0.5,
      );
      const columnPastEnd = columns.find(
        (column) =>
          column.left < viewport.right && column.right > viewport.right + 0.5,
      );
      const isPlayBelowGrid = play.top >= viewport.bottom - 0.5;
      const areControlsBelowGrid = controls.top >= viewport.bottom - 0.5;
      const phrases = container
        .querySelector("[aria-label='Suggestions']")
        ?.closest("[data-scan-group]");
      assertDefined(phrases);
      const phraseBar = phrases.getBoundingClientRect();
      const edgeBelowTop = areControlsBelowGrid
        ? controls.top
        : window.innerHeight;
      const firstRow = rows.at(0);
      const lastRow = rows.at(-1);
      assertDefined(firstRow);
      assertDefined(lastRow);

      return {
        isPlayBelowGrid,
        playEnd: window.innerWidth - play.right,
        playHeight: play.height,
        headerGap: bar.top - container.getBoundingClientRect().top,
        messageBarStart: bar.left,
        messageBarEnd: window.innerWidth - bar.right,
        messageBarHeight: bar.height,
        firstTileStart: firstColumn.left,
        phraseBarHeight: phraseBar.height,
        messageToPhrases:
          (controls.top >= bar.bottom
            ? Math.min(controls.top, phraseBar.top)
            : phraseBar.top) - bar.bottom,
        controlsToGrid: areControlsBelowGrid
          ? controls.top - viewport.bottom
          : viewport.top - Math.max(controls.bottom, phraseBar.bottom),
        edgeAboveToFirstRow:
          firstRow.top -
          (areControlsBelowGrid
            ? phraseBar.bottom
            : Math.max(controls.bottom, phraseBar.bottom)),
        lastRowToEdgeBelow: edgeBelowTop - lastRow.bottom,
        wholeRows: wholeRows.length,
        topHint: rowAbove ? rowAbove.bottom - viewport.top : 0,
        bottomHint: rowBelow ? viewport.bottom - rowBelow.top : 0,
        sideHint: columnPastEnd ? viewport.right - columnPastEnd.left : 0,
      };
    }

    function iconSize(button: Locator): number {
      const icon = button.element().querySelector("svg");
      assertDefined(icon);

      return icon.getBoundingClientRect().width;
    }
  });

  describe("phone controls", () => {
    test("keeps the latest symbol and Backspace in view in narrow landscape", async () => {
      await setTestViewport(320, 300);
      const screen = await renderCommunicationBoard(SYMBOL_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "world" }).click();

      await expect
        .element(getMessageItems(screen).last())
        .toBeInViewport({ ratio: 1 });
      await expect
        .element(screen.getByRole("button", { name: "Delete" }))
        .toBeInViewport({ ratio: 1 });
    });

    test("keeps the latest symbol visible when the landscape header narrows", async () => {
      await setTestViewport(399, 320);
      const screen = await renderCommunicationBoard(SYMBOL_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "world" }).click();

      await setTestViewport(400, 320);

      await expect
        .element(getMessageItems(screen).last())
        .toBeInViewport({ ratio: 1 });
    });

    test.each([
      { width: 440, language: "en", phrase: "One moment", lastWord: "moment" },
      { width: 488, language: "pl", phrase: "Chwileczkę" },
      { width: 488, language: "tr", phrase: "Teşekkürler" },
    ])(
      "keeps the last word of $phrase visible at $width px in landscape",
      async ({ width, language, phrase, lastWord = phrase }) => {
        await setTestViewport(width, 320);
        setCommunicationLanguage(language);
        stubRewriter();
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
        await screen.getByRole("button", { name: phrase }).click();

        const message = screen.getByRole("list");
        const bounds = message.element().getBoundingClientRect();
        const word = message
          .getByText(lastWord)
          .element()
          .getBoundingClientRect();
        expect(word.left).toBeGreaterThanOrEqual(bounds.left);
        expect(word.right).toBeLessThanOrEqual(bounds.right);
      },
    );

    test.each([{ width: 375 }, { width: 320 }])(
      "keeps four separate touch targets at $width px",
      async ({ width }) => {
        await setTestViewport(width, 755);
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

        const back = screen
          .getByRole("button", { name: "Go back to the previous board" })
          .element()
          .getBoundingClientRect();
        const home = screen
          .getByRole("button", { name: "Go home" })
          .element()
          .getBoundingClientRect();
        const play = screen
          .getByRole("button", { name: "Speak message" })
          .element()
          .getBoundingClientRect();

        const remove = screen
          .getByRole("button", { name: "Delete" })
          .element()
          .getBoundingClientRect();
        expect(back.left).toBeCloseTo(16, 0);
        expect(home.left).toBeGreaterThan(back.right);
        expect(remove.left).toBeGreaterThan(home.right);
        expect(play.left).toBeGreaterThan(remove.right);
        const label = screen
          .getByText("Speak")
          .element()
          .getBoundingClientRect();
        expect(label.left - play.left).toBeGreaterThanOrEqual(30);
        expect(label.right).toBeLessThan(play.right);
        expect(play.right).toBeCloseTo(width - 16, 0);
        for (const control of [back, home, remove]) {
          expect(control.width).toBeGreaterThanOrEqual(48);
          expect(control.width).toBeLessThan(play.width);
          expect(control.top).toBeCloseTo(play.top, 0);
        }
      },
    );
  });

  describe("tile activation", () => {
    test("speaks the tile's scripted text and skips its recording", async () => {
      const screen = await renderCommunicationBoard(SPEAK_THEN_CLEAR_BOARD);

      await screen.getByRole("button", { name: "Say then clear" }).click();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hi"]);
      });
      expect(audio.play).not.toHaveBeenCalled();
    });

    test("leaves the message untouched and silent when a tile's command is unsupported", async () => {
      const screen = await renderCommunicationBoard(KEYBOARD_BOARD);
      const messageItems = getMessageItems(screen);

      await screen.getByRole("button", { name: "the" }).click();
      await screen.getByRole("button", { name: "shift" }).click();

      await expect.element(messageItems).toHaveLength(1);
      await expect.element(messageItems).toHaveTextContent("the");
      expect(speech.spokenTexts()).toEqual(["the"]);
    });

    test("speaks the tile once across selection and playback with tile speech off", async () => {
      setMessagePlayTiles(false);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "Speak message" }).click();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hello"]);
      });
    });

    test("selecting a tile stops message playback even with tile speech off", async () => {
      setMessagePlayTiles(false);
      preventSpeechEnd(speech.speak);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const play = screen.getByRole("button", { name: "Speak message" });

      await screen.getByRole("button", { name: "hello" }).click();
      await play.click();
      await expect
        .element(screen.getByRole("button", { name: "Stop speaking" }))
        .toBeVisible();
      await screen.getByRole("button", { name: "world" }).click();

      await expect.element(play).toBeVisible();
      expect(speech.spokenTexts()).toEqual(["hello"]);
    });

    test("speaks the label when the vocalization is blank", async () => {
      const board: OBFBoard = {
        ...TWO_BUTTON_BOARD,
        buttons: [{ id: "btn-1", label: "hello", vocalization: " \t\n " }],
        grid: { rows: 1, columns: 1, order: [["btn-1"]] },
      };
      const screen = await renderCommunicationBoard(board);

      await screen.getByRole("button", { name: "hello", exact: true }).click();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hello"]);
      });
    });
  });

  describe("message draft", () => {
    test("keeps an edit made after a board closed mid-speech", async () => {
      preventSpeechEnd(speech.speak);
      const screen = await render(closableBoardTree({ isOpen: true }));
      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "world" }).click();
      await screen.getByRole("button", { name: "Speak message" }).click();
      const closedBoardUtterance = lastUtterance(speech.speak);
      speech.cancel.mockClear();

      await screen.rerender(closableBoardTree({ isOpen: false }));
      expect(speech.cancel).toHaveBeenCalledOnce();

      const restoredMessage = await restoreMessageDraft();
      await screen.rerender(
        closableBoardTree({ isOpen: true, initialMessage: restoredMessage }),
      );

      await screen.getByRole("button", { name: "Delete" }).click();
      endUtterance(closedBoardUtterance);
      await expect
        .element(screen.getByRole("button", { name: "Speak message" }))
        .toBeEnabled();

      expect((await restoreMessageDraft()).parts).toMatchObject([
        { label: "hello" },
      ]);
    });
  });

  describe("speak-then-clear tiles", () => {
    test("clears the message once a speak-then-clear tile finishes speaking", async () => {
      preventSpeechEnd(speech.speak);
      const screen = await renderCommunicationBoard(SPEAK_THEN_CLEAR_BOARD);
      const message = screen.getByText("hi", { exact: true });

      await screen.getByRole("button", { name: "Say then clear" }).click();
      await expect
        .element(screen.getByRole("button", { name: "Stop speaking" }))
        .toBeVisible();
      await expect.element(message).toBeVisible();

      endUtterance(lastUtterance(speech.speak));

      await expect.element(message).not.toBeInTheDocument();
      await expect
        .element(screen.getByRole("button", { name: "Speak message" }))
        .toBeDisabled();
    });

    test("keeps the message when a speak-then-clear tile fails to speak", async () => {
      expectConsoleWarning(
        "Playback failed",
        new Error("Speech failed: synthesis-failed"),
      );
      preventSpeechEnd(speech.speak);
      const screen = await renderCommunicationBoard(SPEAK_THEN_CLEAR_BOARD);

      await screen.getByRole("button", { name: "Say then clear" }).click();
      await expect
        .element(screen.getByRole("button", { name: "Stop speaking" }))
        .toBeVisible();

      failUtterance(lastUtterance(speech.speak));

      await expect
        .element(screen.getByRole("button", { name: "Speak message" }))
        .toBeEnabled();
      await expect
        .element(screen.getByText("hi", { exact: true }))
        .toBeVisible();
      await expect
        .element(screen.getByRole("alert"))
        .toHaveTextContent("Couldn't speak");
      expect(screen.getByRole("alert").elements()).toHaveLength(1);
    });

    test("keeps a message that was edited while a speak-then-clear tile spoke", async () => {
      preventSpeechEnd(speech.speak);
      const screen = await renderCommunicationBoard(SPEAK_THEN_CLEAR_BOARD);

      await screen.getByRole("button", { name: "Say then clear" }).click();
      await screen.getByRole("button", { name: "Delete" }).click();
      endUtterance(lastUtterance(speech.speak));
      await screen.getByRole("button", { name: "Speak message" }).click();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hi", "h"]);
      });
    });

    test("keeps the message when a speak-then-clear tile is stopped mid-speech", async () => {
      preventSpeechEnd(speech.speak);
      const screen = await renderCommunicationBoard(SPEAK_THEN_CLEAR_BOARD);

      await screen.getByRole("button", { name: "Say then clear" }).click();
      await screen.getByRole("button", { name: "Stop speaking" }).click();
      speech.speak.mockClear();
      await screen.getByRole("button", { name: "Speak message" }).click();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hi"]);
      });
    });
  });

  describe("message", () => {
    test("keeps Undo and a symbol visible with a long label at 200% text size", async () => {
      await setTestViewport(320, 640);
      setCommunicationLanguage("nl");
      const screen = await render(
        <>
          <style>{"html { font-size: 200%; }"}</style>
          {communicationBoardTree(SYMBOL_BOARD)}
        </>,
      );
      await screen.getByRole("button", { name: "hello" }).click();
      const undo = screen.getByRole("button", {
        name: "Bewerking van bericht ongedaan maken",
      });
      const label = undo.getByText("Ongedaan maken").element();
      expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
      expect(label.scrollHeight).toBeLessThanOrEqual(label.clientHeight);
      await expect.element(undo).toBeInViewport({ ratio: 1 });
      const item = screen.getByRole("listitem");
      const symbol = item.element().querySelector("img");
      assertDefined(symbol);
      await expect.element(symbol).toBeInViewport({ ratio: 1 });
      const word = item.getByText("hello").element().getBoundingClientRect();
      const bounds = screen.getByRole("list").element().getBoundingClientRect();
      expect(word.left).toBeGreaterThanOrEqual(bounds.left);
      expect(word.right).toBeLessThanOrEqual(bounds.right);
    });

    test.each([
      ["en", "Undo message edit"],
      ["he", "ביטול עריכת המסר"],
    ])(
      "keeps Undo at the end of a scrolling message in %s",
      async (language, name) => {
        await setTestViewport(320, 640);
        setCommunicationLanguage(language);
        const screen = await renderCommunicationBoard(SYMBOL_BOARD);
        const undo = screen.getByRole("button", { name }).element();
        const start = undo.getBoundingClientRect();
        expect(start.width).toBe(64);
        expect(start.height).toBe(64);

        const tile = screen.getByRole("button", { name: "hello" });
        for (let i = 0; i < 4; i++) {
          await tile.click();
        }
        const list = screen.getByRole("list").element();
        expect(Math.abs(list.scrollLeft)).toBeGreaterThan(0);
        expect(undo.getBoundingClientRect().left).toBe(start.left);
        const bounds = list.getBoundingClientRect();
        const gap =
          language === "he"
            ? bounds.left - start.right
            : start.left - bounds.right;
        expect(gap).toBeGreaterThanOrEqual(0);
      },
    );

    test("axe checks pass for board with a composed message", async () => {
      const screen = await renderCommunicationBoard(SYMBOL_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "world" }).click();

      await expectNoA11yViolations(screen.container);
    });

    test("exposes each composed word to assistive technology", async () => {
      const screen = await renderCommunicationBoard(SYMBOL_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "world" }).click();

      await expect.element(screen.getByRole("list")).toMatchAriaInlineSnapshot(`
        - /children: deep-equal
        - list "Message":
          - listitem: hello
          - listitem: world
      `);
    });

    test("enables message playback only after content is composed", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const play = screen.getByRole("button", { name: "Speak message" });

      await expect.element(play).toBeDisabled();

      await screen.getByRole("button", { name: "hello" }).click();

      await expect.element(play).toBeEnabled();
    });

    test("Undo restores a cleared message and keeps focus when history runs out", async () => {
      const screen = await renderCommunicationBoard(SYMBOL_BOARD);
      const undo = screen.getByRole("button", { name: "Undo message edit" });
      await expect.element(undo).toBeDisabled();
      await expect
        .element(undo)
        .toHaveAttribute("aria-keyshortcuts", "Meta+Z Control+Z");
      await screen.getByRole("button", { name: "hello" }).click();
      await userEvent.keyboard("{Control>}{Backspace}{/Control}");
      await expect.element(getMessageItems(screen)).toHaveLength(0);
      await expect.element(undo).toBeEnabled();

      undo.element().focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(getMessageItems(screen)).toHaveTextContent("hello");
      await userEvent.keyboard("{Space}");
      await expect.element(getMessageItems(screen)).toHaveLength(0);
      await expect.element(undo).toBeDisabled();
      await expect.element(undo).toHaveFocus();
      expect(speech.spokenTexts()).toEqual(["hello"]);
    });

    test("keeps keyboard focus on Backspace when it removes the last part", async () => {
      const screen = await renderCommunicationBoard(SYMBOL_BOARD);
      const backspace = screen.getByRole("button", { name: "Delete" });

      await screen.getByRole("button", { name: "hello" }).click();
      await expect.element(backspace).not.toHaveAttribute("aria-disabled");
      backspace.element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(backspace).toHaveAttribute("aria-disabled", "true");
      await expect.element(backspace).toHaveFocus();
    });

    test("speaks the composed message when play is pressed", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "world" }).click();
      speech.speak.mockClear();

      await screen.getByRole("button", { name: "Speak message" }).click();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hello world"]);
      });
    });

    test("highlights each message part at its speech boundary", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "world" }).click();
      preventSpeechEnd(speech.speak);
      await screen.getByRole("button", { name: "Speak message" }).click();

      const utterance = lastUtterance(speech.speak);
      reachUtteranceBoundary(utterance, 0);
      await expect
        .poll(() => highlightedMessageParts(screen))
        .toEqual(["hello"]);

      reachUtteranceBoundary(utterance, "hello world".indexOf("world"));
      await expect
        .poll(() => highlightedMessageParts(screen))
        .toEqual(["world"]);

      endUtterance(utterance);
      await expect.poll(() => highlightedMessageParts(screen)).toEqual([]);
    });

    test("leaves multiple message parts unhighlighted when speech sends no boundaries", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "world" }).click();
      preventSpeechEnd(speech.speak);
      await screen.getByRole("button", { name: "Speak message" }).click();

      await expect
        .element(screen.getByRole("button", { name: "Stop speaking" }))
        .toBeVisible();
      expect(highlightedMessageParts(screen)).toEqual([]);

      endUtterance(lastUtterance(speech.speak));
      await expect
        .element(screen.getByRole("button", { name: "Speak message" }))
        .toBeVisible();
      expect(highlightedMessageParts(screen)).toEqual([]);
    });

    test("highlights a single message part when speech sends no boundaries", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();
      preventSpeechEnd(speech.speak);
      await screen.getByRole("button", { name: "Speak message" }).click();

      await expect
        .poll(() => highlightedMessageParts(screen))
        .toEqual(["hello"]);

      endUtterance(lastUtterance(speech.speak));
      await expect.poll(() => highlightedMessageParts(screen)).toEqual([]);
    });

    test("highlights no message part while playing when highlighting is off", async () => {
      setMessageHighlightingEnabled(false);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();
      preventSpeechEnd(speech.speak);
      await screen.getByRole("button", { name: "Speak message" }).click();

      await expect
        .element(screen.getByRole("button", { name: "Stop speaking" }))
        .toBeVisible();
      expect(highlightedMessageParts(screen)).toEqual([]);
    });

    test("ends the spelled word with an image-only Space tile", async () => {
      const screen = await renderCommunicationBoard(KEYBOARD_BOARD);
      const messageItems = getMessageItems(screen);
      const space = screen.getByRole("button", { name: "Space", exact: true });

      await screen.getByRole("button", { name: "the" }).click();
      await screen.getByRole("button", { name: "C", exact: true }).click();
      await screen.getByRole("button", { name: "A", exact: true }).click();
      await space.click();
      await screen.getByRole("button", { name: "C", exact: true }).click();

      expect(space.element().textContent).toBe("");
      expect(space.element().querySelector("img")?.getAttribute("src")).toBe(
        TEST_IMAGE_SRC,
      );
      await expect.element(messageItems).toHaveLength(3);
      await expect.element(messageItems.nth(0)).toHaveTextContent("the");
      await expect.element(messageItems.nth(1)).toHaveTextContent("ca");
      await expect.element(messageItems.nth(2)).toHaveTextContent("c");
    });

    test("leaves the message empty when space is pressed first", async () => {
      const screen = await renderCommunicationBoard(KEYBOARD_BOARD);

      await screen.getByRole("button", { name: "Space", exact: true }).click();

      await expect.element(getMessageItems(screen)).toHaveLength(0);
      await expect
        .element(screen.getByRole("button", { name: "Speak message" }))
        .toBeDisabled();
      await expect
        .element(screen.getByRole("button", { name: "Delete" }))
        .toBeDisabled();
    });

    test("starts a new message with the next tile after the message has played", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const messageItems = getMessageItems(screen);

      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "Speak message" }).click();
      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hello", "hello"]);
      });
      await expect.element(messageItems).toHaveLength(1);

      await screen.getByRole("button", { name: "world" }).click();

      await expect.element(messageItems).toHaveLength(1);
      await expect.element(messageItems).toHaveTextContent("world");
    });

    test("speaks the growing word after each letter tile", async () => {
      const screen = await renderCommunicationBoard(SPELL_THEN_SPEAK_BOARD);
      const spellButton = screen.getByRole("button", { name: "S" });

      await spellButton.click();
      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["s"]);
      });
      await spellButton.click();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["s", "ss"]);
      });
      const messageItems = getMessageItems(screen);
      await expect.element(messageItems).toHaveLength(1);
      await expect
        .element(messageItems.getByText("ss", { exact: true }))
        .toBeVisible();
    });

    test("adds to a message whose playback was stopped", async () => {
      preventSpeechEnd(speech.speak);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "Speak message" }).click();
      await screen.getByRole("button", { name: "Stop speaking" }).click();
      await screen.getByRole("button", { name: "world" }).click();

      await expect.element(getMessageItems(screen)).toHaveLength(2);
    });

    test("keeps the message play action visible while a tile speaks", async () => {
      speech.speak.mockImplementationOnce(() => undefined);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await screen.getByRole("button", { name: "hello" }).click();

      await expect
        .element(screen.getByRole("button", { name: "Speak message" }))
        .toBeVisible();
    });

    test.each([
      { width: 390, height: 800 },
      { width: 1024, height: 800 },
      { width: 844, height: 390 },
    ])(
      "Backspace removes the last tile on a $width × $height screen",
      async ({ width, height }) => {
        await setTestViewport(width, height);
        const screen = await renderCommunicationBoard(
          SYMBOL_BOARD,
          [`/sets/set-1/boards/${SYMBOL_BOARD.id}`],
          SYMBOL_BOARD.id,
        );
        const backspace = screen.getByRole("button", {
          name: "Delete",
        });
        const play = screen.getByRole("button", { name: "Speak message" });

        await expect
          .element(backspace)
          .toHaveAttribute("aria-disabled", "true");
        await expect
          .element(screen.getByRole("button", { name: "Go home" }))
          .toBeVisible();

        await screen.getByRole("button", { name: "hello" }).click();
        await screen.getByRole("button", { name: "world" }).click();
        await backspace.click();
        speech.speak.mockClear();
        await play.click();

        await vi.waitFor(() => {
          expect(speech.spokenTexts()).toEqual(["hello"]);
        });

        await backspace.click();

        await expect
          .element(backspace)
          .toHaveAttribute("aria-disabled", "true");
        await expect.element(play).toBeDisabled();
      },
    );
  });

  describe("navigation", () => {
    test("navigates from a linked tile without running its actions or playing its content", async () => {
      const board: OBFBoard = {
        ...TWO_BUTTON_BOARD,
        buttons: [
          { id: "btn-1", label: "hello" },
          {
            id: "btn-2",
            label: "Folder",
            load_board: { id: "child-board" },
            actions: [":clear", ":speak", ":home"],
            sound_id: "recording",
          },
        ],
        sounds: [{ id: "recording", url: "/folder.mp3" }],
      };
      const screen = await renderCommunicationBoard(
        board,
        ["/sets/set-1/boards/test-board"],
        "test-board",
      );
      const home = screen.getByRole("button", { name: "Go home" });

      await expect.element(home).toHaveAttribute("aria-disabled", "true");
      await screen.getByRole("button", { name: "hello" }).click();
      speech.speak.mockClear();

      await screen.getByRole("button", { name: "Folder" }).click();

      await expect.element(home).not.toHaveAttribute("aria-disabled");
      await expect
        .element(screen.getByRole("button", { name: "Speak message" }))
        .toBeEnabled();
      expect(speech.speak).not.toHaveBeenCalled();
      expect(audio.play).not.toHaveBeenCalled();

      await screen
        .getByRole("button", { name: "Go back to the previous board" })
        .click();
      await expect.element(home).toHaveAttribute("aria-disabled", "true");
      await expect.element(getMessageItems(screen)).toHaveTextContent("hello");
    });

    test("keeps focus on the flat Home button when navigation becomes unavailable", async () => {
      const screen = await renderCommunicationBoard(
        TWO_BUTTON_BOARD,
        ["/sets/set-1/boards/child-board"],
        "test-board",
      );
      const home = screen.getByRole("button", { name: "Go home" });
      const group = home.element().parentElement;
      assertDefined(group);

      await expect.element(home).not.toHaveAttribute("aria-disabled");
      expect(getComputedStyle(group).boxShadow).toBe("none");
      home.element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(home).toHaveAttribute("aria-disabled", "true");
      await expect.element(home).toHaveFocus();
      expect(getComputedStyle(group).boxShadow).toBe("none");
    });

    test("keeps keyboard focus in the same cell when the next board reuses its button IDs", async () => {
      const nextBoard: OBFBoard = {
        ...TWO_BUTTON_BOARD,
        id: "next-board",
        buttons: [
          { id: "btn-1", label: "yes" },
          { id: "btn-2", label: "no" },
        ],
      };
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const focusedTile = screen
        .getByRole("button", { name: "world" })
        .element();
      focusedTile.focus();

      await screen.rerender(communicationBoardTree(nextBoard));

      expect(focusedTile.isConnected).toBe(false);
      await expect
        .element(screen.getByRole("button", { name: "no" }))
        .toHaveFocus();
    });
  });

  describe("label and image preferences", () => {
    test("names an unlabeled command in the UI language on a board in another language", async () => {
      setCommunicationLanguage("fr");
      const screen = await renderCommunicationBoard(KEYBOARD_BOARD);
      const space = screen.getByRole("button", { name: "Espace", exact: true });

      await expect.element(space).toBeVisible();
      expect(space.element().closest("[lang]")?.getAttribute("lang")).toBe(
        "fr",
      );
      await expect
        .element(screen.getByRole("button", { name: "the", exact: true }))
        .toHaveAttribute("lang", "en");
    });

    test("hides tile labels visually without removing accessible names", async () => {
      setTileLabelPlacement("hidden");

      const screen = await renderCommunicationBoard(SYMBOL_BOARD);
      const helloTile = screen.getByRole("button", { name: "hello" });
      const helloLabel = screen.getByText("hello").element();

      await expect.element(helloTile).toBeVisible();
      expect(helloLabel.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    });

    test("dims symbols on tiles and leaves the message's symbols alone", async () => {
      setTileBrightness(0.8);

      const screen = await renderCommunicationBoard(SYMBOL_BOARD);
      const helloTile = screen.getByRole("button", { name: "hello" });
      await expect.element(helloTile).toBeVisible();
      const tileSymbols = Array.from(screen.container.querySelectorAll("img"));

      await helloTile.click();

      await expect
        .poll(() => screen.container.querySelectorAll("img"))
        .toHaveLength(tileSymbols.length + 1);
      const messageSymbols = Array.from(
        screen.container.querySelectorAll("img"),
      ).filter((symbol) => !tileSymbols.includes(symbol));
      const filterOf = (symbol: Element) => getComputedStyle(symbol).filter;

      expect(tileSymbols.map(filterOf)).toEqual(
        tileSymbols.map(() => "brightness(0.8)"),
      );
      expect(messageSymbols.map(filterOf)).toEqual(["none"]);
    });

    test("shows message parts as labels only when message images are hidden", async () => {
      setMessageImagesVisible(false);

      const screen = await renderCommunicationBoard(SYMBOL_BOARD);
      const helloTile = screen.getByRole("button", { name: "hello" });
      await expect.element(helloTile).toBeVisible();
      const tileImageCount = screen.container.querySelectorAll("img").length;

      await helloTile.click();

      await expect.poll(() => screen.getByText("hello").all()).toHaveLength(2);
      expect(screen.container.querySelectorAll("img")).toHaveLength(
        tileImageCount,
      );
    });

    test("names a tile by its vocalization when its label is blank", async () => {
      stubRewriter();
      const board: OBFBoard = {
        format: "open-board-0.1",
        id: "vocalization-board",
        locale: "en",
        buttons: [
          {
            id: "help",
            label: " \t ",
            vocalization: "I need help",
            image_id: "help-image",
          },
        ],
        grid: { rows: 1, columns: 1, order: [["help"]] },
        images: [{ id: "help-image", data: TEST_IMAGE_SRC }],
      };
      const screen = await renderCommunicationBoard(board);
      const tile = screen.getByRole("button", {
        name: "I need help",
        exact: true,
      });

      await expect.element(tile).toBeVisible();
      expect(tile.element().textContent).toBe("");
      await expectNoA11yViolations(screen.container, {
        reviewedIncomplete: [EMPTY_MESSAGE_REVIEW],
      });

      await tile.click();
      await expect
        .element(screen.getByRole("group", { name: "Suggestions" }))
        .not.toBeInTheDocument();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["I need help"]);
      });
    });

    test.each(["top", "hidden"] as const)(
      "keeps a %s label as the accessible name when vocalization differs",
      async (placement) => {
        setTileLabelPlacement(placement);
        const board: OBFBoard = {
          ...SYMBOL_BOARD,
          buttons: SYMBOL_BOARD.buttons.map((button) => ({
            ...button,
            vocalization: "I need help",
          })),
        };
        const screen = await renderCommunicationBoard(board);
        const tile = screen.getByRole("button", { name: "hello", exact: true });

        await expect.element(tile).toHaveAccessibleName("hello");

        await tile.click();

        await vi.waitFor(() => {
          expect(speech.spokenTexts()).toEqual(["I need help"]);
        });
      },
    );
  });
});

async function renderBoardWithDefaults(board: OBFBoard = TWO_BUTTON_BOARD) {
  stubRewriter();
  const screen = await renderCommunicationBoard(board);
  await expect
    .element(screen.getByRole("group", { name: "Suggestions" }))
    .toBeVisible();

  return screen;
}

async function renderBoardWithDownloadableModel() {
  stubRewriter(() => "Good day").availability.mockResolvedValue("downloadable");
  const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
  await screen.getByRole("button", { name: "hello" }).click();
  const enableButton = screen.getByRole("button", {
    name: "Enable AI suggestions",
  });
  await expect.element(enableButton).toBeVisible();
  return {
    enableButton,
    suggestion: screen.getByRole("button", { name: "Good day" }),
    message: screen.getByRole("list", { name: "Message" }),
  };
}

function getMessageItems(
  screen: Awaited<ReturnType<typeof renderCommunicationBoard>>,
) {
  return screen.getByRole("list", { name: "Message" }).getByRole("listitem");
}

function highlightedMessageParts(
  screen: Awaited<ReturnType<typeof renderCommunicationBoard>>,
): (string | null)[] {
  return getMessageItems(screen)
    .elements()
    .filter((part) =>
      Array.from(part.querySelectorAll("*")).some(
        (element) => getComputedStyle(element).anchorName !== "none",
      ),
    )
    .map((part) => part.textContent);
}

interface ClosableBoardTreeProps {
  isOpen: boolean;
  initialMessage?: Message;
}

// Keeps the providers mounted while the board closes, as the error page does.
function closableBoardTree({ isOpen, initialMessage }: ClosableBoardTreeProps) {
  return withBoardRouter(
    <AppProviders>
      <div style={{ height: "100vh" }}>
        {isOpen && (
          <CommunicationBoard
            board={obfToBoard(TWO_BUTTON_BOARD)}
            boardLanguage={TWO_BUTTON_BOARD.locale}
            rootBoardId={undefined}
            initialMessage={initialMessage}
          />
        )}
      </div>
    </AppProviders>,
  );
}
