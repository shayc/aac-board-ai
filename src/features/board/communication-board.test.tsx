import { obfToBoard } from "@features/library/testing";
import { setCommunicationLanguage } from "@shared/language/language-store";
import { AppProviders } from "@shared/providers/app-providers";
import { assertDefined } from "@shared/testing/assert-defined";
import { expectNoA11yViolations } from "@shared/testing/axe";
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
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { type Locator, userEvent } from "vitest/browser";
import { CommunicationBoard } from "./communication-board";
import { EMPTY_MESSAGE, type Message } from "./message/message";
import { restoreMessageDraft } from "./message/message-draft";
import {
  setMessageHighlightingEnabled,
  setMessageImagesVisible,
  setMessagePlayTiles,
} from "./message/message-preferences-store";
import { setQuickPhrases } from "./suggestions/quick-phrases-store";
import { setSuggestSentences } from "./suggestions/suggestion-preferences-store";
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
        (_, columnIndex) => `btn-${rowIndex * LARGE_GRID_SIZE + columnIndex}`,
      ),
    ),
  },
};

function measureBoardLayout(
  container: Element,
  { isScrolledToEnd = false } = {},
) {
  const grid = container.querySelector("[role='grid']");
  const messageBar = container.querySelector("[role='list']")?.parentElement;
  const playButton = container.querySelector("[aria-label='Speak message']");
  const controlBar = container
    .querySelector("[aria-label='Go home']")
    ?.closest("[data-scan-group]");
  assertDefined(grid);
  assertDefined(messageBar);
  assertDefined(playButton);
  assertDefined(controlBar);

  if (isScrolledToEnd) {
    grid.scrollTo({ top: grid.scrollHeight, behavior: "instant" });
  }

  const bounds = grid.getBoundingClientRect();
  const viewport = new DOMRect(
    bounds.x,
    bounds.y,
    grid.clientWidth,
    grid.clientHeight,
  );
  const scrollbarHeight = bounds.height - viewport.height;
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
    (row) => row.top < viewport.bottom && row.bottom > viewport.bottom + 0.5,
  );
  const columnPastEnd = columns.find(
    (column) =>
      column.left < viewport.right && column.right > viewport.right + 0.5,
  );
  const isPlayBelowGrid = play.top >= viewport.bottom - 0.5;
  const areControlsBelowGrid = controls.top >= viewport.bottom - 0.5;
  const phrase = container.querySelector("[aria-label='Quick phrases'] button");
  assertDefined(phrase);
  const phraseBar = phrase.getBoundingClientRect();
  const edgeBelowTop = areControlsBelowGrid ? controls.top : window.innerHeight;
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
    messageToPhrases: phraseBar.top - bar.bottom,
    controlsToGrid: areControlsBelowGrid
      ? controls.top - bounds.bottom
      : viewport.top - phraseBar.bottom,
    edgeAboveToFirstRow: firstRow.top - phraseBar.bottom,
    lastRowToEdgeBelow: edgeBelowTop - scrollbarHeight - lastRow.bottom,
    wholeRows: wholeRows.length,
    topHint: rowAbove ? rowAbove.bottom - viewport.top : 0,
    bottomHint: rowBelow ? viewport.bottom - rowBelow.top : 0,
    sideHint: columnPastEnd ? viewport.right - columnPastEnd.left : 0,
  };
}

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

    test("axe checks pass with AI suggestions on the board", async () => {
      stubRewriter(() => "Good day");
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      await expect
        .element(screen.getByRole("group", { name: "Suggestions" }))
        .toBeVisible();

      await expectNoA11yViolations(screen.container);
    });

    test("exposes the message bar, controls and tiles to assistive technology", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

      await expect.element(screen.container).toMatchAriaInlineSnapshot(`
        - /children: deep-equal
        - list "Message"
        - button "Backspace" [disabled]
        - group "Quick phrases":
          - button "Hi"
          - button "One moment"
          - button "Thank you"
        - grid "Communication board":
          - row:
            - gridcell "hello":
              - button "hello"
            - gridcell "world":
              - button "world"
        - button "Go home" [disabled]
        - button "Speak message" [disabled]
      `);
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

  describe("quick phrases", () => {
    test("keeps quick phrases available without starting disabled sentence engines", async () => {
      const rewriter = stubRewriter();
      const proofreader = stubProofreader();
      setSuggestSentences(false);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      await screen.getByRole("button", { name: "Hi" }).click();
      await expect.element(screen.getByRole("listitem")).toHaveLength(2);
      await expect
        .element(getMessageItems(screen).last())
        .toHaveTextContent("Hi");
      expect(rewriter.create).not.toHaveBeenCalled();
      expect(proofreader.create).not.toHaveBeenCalled();
    });

    test("keeps tiles in place when AI becomes unavailable mid-message", async () => {
      const availability = Promise.withResolvers<Availability>();
      stubRewriter().availability.mockReturnValue(availability.promise);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const tile = screen.getByRole("button", { name: "hello" });
      const top = tile.element().getBoundingClientRect().top;

      await tile.click();
      availability.resolve("unavailable");
      await expect
        .element(screen.getByRole("button", { name: "Hi" }))
        .toBeVisible();
      expect(tile.element().getBoundingClientRect().top).toBe(top);
    });

    describe("with all quick phrases removed", () => {
      test("keeps tiles stationary and returns focus to the grid with AI suggestions", async () => {
        stubRewriter(() => "Good day");
        setQuickPhrases("en", []);
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
        const tile = screen.getByRole("button", { name: "world" });
        const before = tile.element().getBoundingClientRect();
        const suggestion = screen.getByRole("button", { name: "Good day" });
        await expect
          .element(screen.getByRole("group", { name: "Quick phrases" }))
          .not.toBeInTheDocument();
        tile.element().focus();
        await userEvent.keyboard("{Enter}");
        await expect.element(suggestion).toBeVisible();
        expect(tile.element().getBoundingClientRect().top).toBe(before.top);

        suggestion.element().focus();
        await userEvent.keyboard("{Control>}{Backspace}{/Control}");
        await expect.element(tile).toHaveFocus();
        expect(tile.element().getBoundingClientRect().top).toBe(before.top);
      });

      test("keeps tiles in place until the message clears when AI support resolves late", async () => {
        const availability = Promise.withResolvers<Availability>();
        stubRewriter().availability.mockReturnValue(availability.promise);
        setQuickPhrases("en", []);
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
        const tile = screen.getByRole("button", { name: "hello" });
        const top = tile.element().getBoundingClientRect().top;

        await tile.click();
        availability.resolve("unavailable");
        await screen.getByRole("button", { name: "world" }).click();
        expect(tile.element().getBoundingClientRect().top).toBe(top);

        await userEvent.keyboard("{Control>}{Backspace}{/Control}");
        expect(tile.element().getBoundingClientRect().top).toBeLessThan(top);
      });

      test.each(["disabled", "unsupported"])(
        "reclaims the row with %s AI suggestions",
        async (status) => {
          if (status === "disabled") {
            stubRewriter();
            setSuggestSentences(false);
          }
          const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
          const tile = screen.getByRole("button", { name: "world" });
          const before = tile.element().getBoundingClientRect();
          setQuickPhrases("en", []);
          await expect
            .element(screen.getByRole("group", { name: "Quick phrases" }))
            .not.toBeInTheDocument();
          await tile.click();
          await expect
            .element(screen.getByRole("listitem"))
            .toHaveTextContent("world");
          expect(tile.element().getBoundingClientRect().top).toBeLessThan(
            before.top,
          );
        },
      );
    });

    test("fits all three default phrases on a narrow phone with full-size targets", async () => {
      await setTestViewport(320, 568);
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const phrases = screen.getByRole("group", { name: "Quick phrases" });
      const row = phrases.element();
      expect(row.scrollWidth).toBe(row.clientWidth);
      for (const button of phrases.getByRole("button").all()) {
        const { width, height } = button.element().getBoundingClientRect();
        expect(width).toBeGreaterThanOrEqual(48);
        expect(height).toBeGreaterThanOrEqual(48);
      }
    });

    test("appends a phrase without speaking or moving tiles and undoes it as one edit", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const phrases = screen.getByRole("group", { name: "Quick phrases" });
      const tile = screen.getByRole("button", { name: "world" });
      const before = tile.element().getBoundingClientRect();

      await tile.click();
      speech.speak.mockClear();
      await phrases.getByRole("button", { name: "One moment" }).click();

      await expect.element(phrases).toBeVisible();
      expect(
        screen
          .getByRole("listitem")
          .all()
          .map((item) => item.element().textContent),
      ).toEqual(["world", "One", "moment"]);
      expect(speech.spokenTexts()).toEqual([]);
      expect(tile.element().getBoundingClientRect().top).toBe(before.top);

      await userEvent.keyboard("{Control>}z{/Control}");
      await expect.element(phrases.getByRole("button")).toHaveLength(3);
      await expect
        .element(screen.getByRole("listitem"))
        .toHaveTextContent("world");
    });

    test("the first Backspace edits the last word of a quick phrase", async () => {
      const screen = await renderCommunicationBoard(KEYBOARD_BOARD);
      await screen.getByRole("button", { name: "One moment" }).click();
      await screen.getByRole("button", { name: "Backspace" }).click();
      const lastWord = getMessageItems(screen).last();
      expect(lastWord.element().textContent).toBe("momen");
      await screen.getByRole("button", { name: "C", exact: true }).click();
      expect(lastWord.element().textContent).toBe("momenc");
    });

    test("spelling extends the last word of a quick phrase until a space", async () => {
      const screen = await renderCommunicationBoard(KEYBOARD_BOARD);
      await screen.getByRole("button", { name: "One moment" }).click();
      await screen.getByRole("button", { name: "A", exact: true }).click();
      await screen.getByRole("button", { name: "Space", exact: true }).click();
      await screen.getByRole("button", { name: "C", exact: true }).click();

      const words = getMessageItems(screen);
      await expect.element(words).toHaveLength(3);
      await expect.element(words.nth(1)).toHaveTextContent("momenta");
      await expect.element(words.nth(2)).toHaveTextContent("c");
    });

    test("keeps keyboard focus on a quick phrase while it remains available", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const greeting = screen.getByRole("button", { name: "Hi" });
      greeting.element().focus();
      await userEvent.keyboard("{Enter}");
      await expect
        .element(screen.getByRole("listitem"))
        .toHaveTextContent("Hi");
      await expect.element(greeting).toHaveFocus();
    });

    test("keeps saved phrases until a keyboard edit starts suggestions and restores focus on clear", async () => {
      const rewriter = stubRewriter(() => "Good day");
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const phrases = screen.getByRole("group", { name: "Quick phrases" });
      const suggestions = screen.getByRole("group", { name: "Suggestions" });

      const tile = screen.getByRole("button", { name: "world" }).element();
      const before = tile.getBoundingClientRect();
      phrases.getByRole("button", { name: "Hi" }).element().focus();
      await userEvent.keyboard("{Enter}");
      await expect
        .element(phrases.getByRole("button", { name: "Hi" }))
        .toHaveFocus();
      await userEvent.keyboard("{Space}");
      await expect.element(getMessageItems(screen)).toHaveLength(2);
      await userEvent.keyboard("{Control>}z{/Control}");
      await expect.element(getMessageItems(screen)).toHaveLength(1);
      await expect.element(phrases).toBeVisible();
      expect(rewriter.rewrite).not.toHaveBeenCalled();

      await userEvent.keyboard("{Backspace}");
      await expect.element(phrases).not.toBeInTheDocument();
      await expect
        .element(suggestions.getByRole("button", { name: "Good day" }))
        .toBeVisible();
      await expect
        .element(screen.getByRole("list", { name: "Message" }))
        .toHaveFocus();

      expect(tile.getBoundingClientRect().top).toBe(before.top);
      suggestions.getByRole("button", { name: "Good day" }).element().focus();
      await userEvent.keyboard("{Control>}{Backspace}{/Control}");

      await expect
        .element(phrases.getByRole("button", { name: "Hi" }))
        .toHaveFocus();
      await expect.element(suggestions).not.toBeInTheDocument();
    });

    test("returns focus to the message when undoing a space restores quick phrases", async () => {
      stubRewriter(() => "Good day");
      const screen = await renderCommunicationBoard(KEYBOARD_BOARD);
      await screen.getByRole("button", { name: "Hi", exact: true }).click();
      await screen.getByRole("button", { name: "Space", exact: true }).click();
      const suggestion = screen.getByRole("button", { name: "Good day" });
      await expect.element(suggestion).toBeVisible();
      suggestion.element().focus();

      await userEvent.keyboard("{Control>}z{/Control}");

      await expect
        .element(screen.getByRole("group", { name: "Quick phrases" }))
        .toBeVisible();
      await expect
        .element(screen.getByRole("list", { name: "Message" }))
        .toHaveFocus();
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

    test("keeps the grid in place as suggestions overflow and then fit on a narrow phone", async () => {
      await setTestViewport(320, 568);
      stubProofreader(() => makeProofreadResult("Hello, how are you today?"));
      stubRewriter(() => "Good day");
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const tile = screen.getByRole("button", { name: "world" });
      const top = tile.element().getBoundingClientRect().top;
      await screen.getByRole("button", { name: "hello" }).click();
      const suggestions = screen.getByRole("group", { name: "Suggestions" });
      const greeting = suggestions.getByRole("button", {
        name: "Hello, how are you today?",
      });
      await expect.element(suggestions.getByRole("button")).toHaveLength(2);
      const row = suggestions.element();
      expect(row.scrollWidth).toBeGreaterThan(row.clientWidth);
      expect(tile.element().getBoundingClientRect().top).toBe(top);
      expect(
        top - greeting.element().getBoundingClientRect().bottom,
      ).toBeCloseTo(16, 0);
      const viewport = screen.getByRole("grid").element();
      expect(row.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        viewport.getBoundingClientRect().top,
      );

      await greeting.click();
      await expect
        .element(suggestions.getByRole("button", { name: "Good day" }))
        .toBeVisible();
      await expect.element(greeting).not.toBeInTheDocument();
      expect(suggestions.element().scrollWidth).toBe(
        suggestions.element().clientWidth,
      );
      expect(tile.element().getBoundingClientRect().top).toBe(top);
    });

    test("regenerates suggestions after selection and undo and restores keyboard focus", async () => {
      stubRewriter((input) =>
        input === "Good day" ? "Good morning" : "Good day",
      );
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      const suggestions = screen.getByRole("group", { name: "Suggestions" });
      const first = suggestions.getByRole("button", { name: "Good day" });
      await expect.element(first).toBeVisible();
      first.element().focus();
      await userEvent.keyboard("{Enter}");
      const message = screen.getByRole("list", { name: "Message" });
      await expect.element(message).toHaveFocus();
      await expect.element(message.getByText("day")).toBeVisible();
      const next = suggestions.getByRole("button", { name: "Good morning" });
      await expect.element(next).toBeVisible();
      await expect.element(first).not.toBeInTheDocument();

      await next.click();
      await expect.element(getMessageItems(screen)).toHaveLength(2);
      await expect.element(message.getByText("morning")).toBeVisible();
      await expect.element(first).toBeVisible();
      await expect.element(next).not.toBeInTheDocument();
      await userEvent.keyboard("{Control>}z{/Control}");
      await expect.element(message.getByText("day")).toBeVisible();
      await expect.element(next).toBeVisible();
    });

    test("discards a late rewrite of the original message when a suggestion starts a new round", async () => {
      const pending = Promise.withResolvers<string>();
      stubRewriter((input) =>
        input === "hello" ? pending.promise : "Hi there",
      );
      stubProofreader(() => makeProofreadResult("Hello!"));
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      await screen.getByRole("button", { name: "hello" }).click();
      const suggestion = screen.getByRole("button", { name: "Hello!" });
      await expect
        .element(screen.getByTestId("suggestions-pending"))
        .toBeInTheDocument();
      await suggestion.click();
      pending.resolve("Good day");
      await expect
        .element(screen.getByRole("button", { name: "Hi there" }))
        .toBeVisible();
      await expect
        .element(screen.getByRole("button", { name: "Good day" }))
        .not.toBeInTheDocument();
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
    const LAYOUT_CASES = [
      {
        name: "a phone",
        width: 375,
        height: 756,
        pageMargin: 16,
        clearance: 10,
        overflowHint: 8,
        wholeRows: 4,
        isPlayBelowGrid: true,
        playEnd: 32,
        playHeight: 56,
        outlineIconSize: 36,
        playIconSize: 40,
        messageBarStart: 16,
        messageBarHeight: 80 + 2 * 8 + 2 * 1,
      },
      {
        name: "a phone on its side",
        width: 874,
        height: 354,
        pageMargin: 16,
        clearance: 10,
        overflowHint: 8,
        wholeRows: 1,
        isPlayBelowGrid: false,
        playEnd: 16,
        playHeight: 64,
        outlineIconSize: 32,
        playIconSize: 32,
        messageBarStart: 16 + 64 + 16,
        messageBarHeight: 64 + 2 * 8 + 2 * 1,
      },
      {
        name: "a wide, short desktop window",
        width: 1440,
        height: 531,
        pageMargin: 16,
        clearance: 10,
        overflowHint: 8,
        wholeRows: 3,
        isPlayBelowGrid: false,
        playEnd: 16,
        playHeight: 64,
        outlineIconSize: 32,
        playIconSize: 32,
        messageBarStart: 16 + 64 + 16,
        messageBarHeight: 64 + 2 * 8 + 2 * 1,
      },
      {
        name: "a tablet",
        width: 1024,
        height: 704,
        pageMargin: 24,
        clearance: 12,
        overflowHint: 16,
        wholeRows: 4,
        isPlayBelowGrid: false,
        playEnd: 24,
        playHeight: 80,
        outlineIconSize: 36,
        playIconSize: 40,
        messageBarStart: 24 + 80 + 16,
        messageBarHeight: 80 + 2 * 8 + 2 * 1,
      },
    ];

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
        messageBarHeight,
      }) => {
        await setTestViewport(width, height);
        const screen = await renderCommunicationBoard(LARGE_GRID_BOARD);
        await expect.element(screen.getByRole("grid")).toBeVisible();

        const atStart = measureBoardLayout(screen.container);
        expect(atStart.isPlayBelowGrid).toBe(isPlayBelowGrid);
        expect(atStart.playEnd).toBeCloseTo(playEnd, 0);
        expect(atStart.playHeight).toBeCloseTo(playHeight, 0);
        expect(atStart.headerGap).toBeCloseTo(pageMargin - 8, 0);
        expect(atStart.messageBarStart).toBeCloseTo(messageBarStart, 0);
        expect(atStart.messageBarEnd).toBeCloseTo(messageBarStart, 0);
        expect(atStart.messageBarHeight).toBeCloseTo(messageBarHeight, 0);
        expect(atStart.firstTileStart).toBeCloseTo(pageMargin, 0);
        expect(atStart.messageToPhrases).toBeCloseTo(pageMargin, 0);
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
      "sizes the control icons and keeps a full-size backspace on $name",
      async ({
        width,
        height,
        isPlayBelowGrid,
        outlineIconSize,
        playIconSize,
      }) => {
        await setTestViewport(width, height);
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
        await expect.element(screen.getByRole("grid")).toBeVisible();

        const home = screen.getByRole("button", { name: "Go home" });
        const backspace = screen.getByRole("button", { name: "Backspace" });
        const play = screen.getByRole("button", { name: "Speak message" });
        const backspaceSize = backspace.element().getBoundingClientRect();
        const playSize = play.element().getBoundingClientRect();

        expect(iconSize(home)).toBe(outlineIconSize);
        expect(iconSize(backspace)).toBe(outlineIconSize);
        expect(iconSize(play)).toBe(playIconSize);
        expect(home.element().getBoundingClientRect().height).toBe(
          playSize.height,
        );
        expect(backspaceSize.width).toBe(isPlayBelowGrid ? 80 : playSize.width);
        expect(backspaceSize.height).toBe(
          isPlayBelowGrid ? 80 : playSize.height,
        );
      },
    );
  });

  describe("phone controls", () => {
    test.each([{ width: 375 }, { width: 320 }])(
      "gives Home and Play equal widths and outer margins at $width px",
      async ({ width }) => {
        await setTestViewport(width, 755);
        const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);

        const home = screen
          .getByRole("button", { name: "Go home" })
          .element()
          .getBoundingClientRect();
        const play = screen
          .getByRole("button", { name: "Speak message" })
          .element()
          .getBoundingClientRect();

        expect(home.width).toBeCloseTo(88, 0);
        expect(play.width).toBeCloseTo(88, 0);
        expect(home.left).toBeCloseTo(32, 0);
        expect(play.right).toBeCloseTo(width - 32, 0);
        expect(play.left - home.right).toBeGreaterThanOrEqual(16 - 0.5);
      },
    );
  });

  describe("tile activation", () => {
    test("activates a focused tile with the Space key", async () => {
      const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
      const hello = screen.getByRole("button", { name: "hello" });

      hello.element().focus();
      await userEvent.keyboard("{Space}");

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["hello"]);
      });
    });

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
      await screen.getByRole("button", { name: "Speak message" }).click();
      const closedBoardUtterance = lastUtterance(speech.speak);
      await screen.rerender(closableBoardTree({ isOpen: false }));
      const restoredMessage = await restoreMessageDraft();
      await screen.rerender(
        closableBoardTree({ isOpen: true, initialMessage: restoredMessage }),
      );

      await screen.getByRole("button", { name: "Backspace" }).click();
      endUtterance(closedBoardUtterance);
      await expect
        .element(screen.getByRole("button", { name: "Speak message" }))
        .toBeInTheDocument();

      expect(await restoreMessageDraft()).toBe(EMPTY_MESSAGE);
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
      await screen.getByRole("button", { name: "Backspace" }).click();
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

    test("keeps keyboard focus on Backspace when it removes the last part", async () => {
      const screen = await renderCommunicationBoard(SYMBOL_BOARD);
      const backspace = screen.getByRole("button", { name: "Backspace" });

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
        .element(screen.getByRole("button", { name: "Backspace" }))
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
        const backspace = screen.getByRole("button", { name: "Backspace" });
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
    });

    test("keeps keyboard focus on Go home when it reaches the home board", async () => {
      const screen = await renderCommunicationBoard(
        TWO_BUTTON_BOARD,
        ["/sets/set-1/boards/child-board"],
        "test-board",
      );
      const home = screen.getByRole("button", { name: "Go home" });

      await expect.element(home).not.toHaveAttribute("aria-disabled");
      home.element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(home).toHaveAttribute("aria-disabled", "true");
      await expect.element(home).toHaveFocus();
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

function iconSize(button: Locator): number {
  const icon = button.element().querySelector("svg");
  assertDefined(icon);

  return icon.getBoundingClientRect().width;
}

async function renderBoardWithDownloadableModel() {
  stubRewriter(() => "Good day").availability.mockResolvedValue("downloadable");
  const screen = await renderCommunicationBoard(TWO_BUTTON_BOARD);
  await screen.getByRole("button", { name: "hello" }).click();
  const enableButton = screen.getByRole("button", {
    name: "Enable suggestions",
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
  return (
    <MemoryRouter>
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
      </AppProviders>
    </MemoryRouter>
  );
}
