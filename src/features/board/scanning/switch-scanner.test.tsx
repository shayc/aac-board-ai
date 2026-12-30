import Dialog from "@mui/material/Dialog";
import { setCommunicationLanguage } from "@shared/language/language-store";
import { assertDefined } from "@shared/testing/assert-defined";
import { expectNoA11yViolations } from "@shared/testing/axe";
import {
  stubProofreader,
  stubRewriter,
} from "@shared/testing/stub-built-in-ai";
import { stubSpeech } from "@shared/testing/stub-speech";
import { setTestViewport } from "@shared/testing/viewport";
import { waitForFocusScroll } from "@shared/testing/wait-for-focus-scroll";
import type { OBFBoard } from "@shayc/open-board-format";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { setSuggestionsVisible } from "../suggestions/suggestion-preferences-store";
import {
  communicationBoardTree,
  EMPTY_MESSAGE_REVIEW,
  renderCommunicationBoard,
} from "../testing/render-communication-board";
import {
  SCAN_GROUP_SELECTOR,
  SCAN_HIGHLIGHTED_ITEM_SELECTOR,
} from "./scan-targets";
import {
  setScanIntervalMs,
  setScanMethod,
  setScanningEnabled,
} from "./scanning-preferences-store";

const DEFAULT_SUGGESTIONS = ["Hi", "One moment", "Thank you"];
const SCAN_INTERVAL_MS = 1000;
// Moving Play between the bottom controls and the message row changes the scan order.
const PHONE_WIDTH = 375;
const TABLET_WIDTH = 1024;
const VIEWPORT_HEIGHT = 800;

const TWO_ROW_BOARD: OBFBoard = {
  format: "open-board-0.1",
  id: "two-row-board",
  locale: "en",
  buttons: [
    { id: "yes", label: "yes" },
    { id: "no", label: "no" },
    { id: "more", label: "more" },
    { id: "stop", label: "stop" },
  ],
  grid: {
    rows: 2,
    columns: 2,
    order: [
      ["yes", "no"],
      ["more", "stop"],
    ],
  },
};

const OTHER_TWO_ROW_BOARD: OBFBoard = {
  format: "open-board-0.1",
  id: "other-two-row-board",
  locale: "en",
  buttons: [
    { id: "eat", label: "eat" },
    { id: "drink", label: "drink" },
    { id: "play", label: "play" },
    { id: "sleep", label: "sleep" },
  ],
  grid: {
    rows: 2,
    columns: 2,
    order: [
      ["eat", "drink"],
      ["play", "sleep"],
    ],
  },
};

const ONE_ROW_BOARD: OBFBoard = {
  format: "open-board-0.1",
  id: "one-row-board",
  locale: "en",
  buttons: [
    { id: "big", label: "big" },
    { id: "small", label: "small" },
  ],
  grid: { rows: 1, columns: 2, order: [["big", "small"]] },
};

const appendedElements: HTMLElement[] = [];

function appendToBody<TagName extends keyof HTMLElementTagNameMap>(
  tagName: TagName,
): HTMLElementTagNameMap[TagName] {
  const element = document.createElement(tagName);
  document.body.append(element);
  appendedElements.push(element);

  return element;
}

function highlightedNames(): string[] {
  return Array.from(
    document.querySelectorAll(SCAN_HIGHLIGHTED_ITEM_SELECTOR),
    (target) => target.getAttribute("aria-label") ?? target.textContent,
  );
}

function scanGroupOf(button: Element) {
  const group = button.closest(SCAN_GROUP_SELECTOR);
  assertDefined(group);
  return group;
}

async function expectOutlines(target: Element | Element[], style = "solid") {
  const targets = Array.isArray(target) ? target : [target];
  for (const element of targets) {
    await expect.poll(() => getComputedStyle(element).outlineStyle).toBe(style);
  }

  const candidates = document.querySelectorAll(
    `${SCAN_GROUP_SELECTOR}, button, [role='button']`,
  );
  const outlined = Array.from(candidates).filter(
    (element) => getComputedStyle(element).outlineStyle !== "none",
  );
  expect(outlined).toEqual(targets);
}

function stackingOrder(element: Element) {
  const { zIndex } = getComputedStyle(element);
  return zIndex === "auto" ? 0 : Number(zIndex);
}

async function pressSwitch(key: "Space" | "Enter" = "Space") {
  await userEvent.keyboard(`{${key}}`);
}

async function renderBoardWithDefaults(
  rewrite?: string,
  board: OBFBoard = TWO_ROW_BOARD,
) {
  stubRewriter(rewrite === undefined ? undefined : () => rewrite);
  const screen = await renderCommunicationBoard(board);
  await expect
    .element(screen.getByRole("group", { name: "Suggestions" }))
    .toBeVisible();

  return screen;
}

// Assert each move before advancing again so React can schedule the next interval.
async function advanceScanInterval() {
  await vi.advanceTimersByTimeAsync(SCAN_INTERVAL_MS);
}

describe("switch scanning", () => {
  let speech: ReturnType<typeof stubSpeech>;

  beforeEach(() => {
    speech = stubSpeech();
    setScanIntervalMs(SCAN_INTERVAL_MS);
  });

  afterEach(() => {
    for (const element of appendedElements.splice(0)) {
      element.remove();
    }
  });

  test("the switch key activates the focused tile when scanning is off", async () => {
    const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
    const no = screen.getByRole("button", { name: "no" });

    no.element().focus();
    await pressSwitch();

    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["no"]);
    });
    expect(highlightedNames()).toEqual([]);
  });

  describe("automatic scan", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      setScanningEnabled(true);
    });

    afterEach(() => {
      vi.clearAllTimers();
      vi.useRealTimers();
    });

    test("waits for a switch press, then highlights the first row", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await vi.advanceTimersByTimeAsync(3 * SCAN_INTERVAL_MS);
      expect(highlightedNames()).toEqual([]);

      await pressSwitch();

      await expect.poll(highlightedNames).toEqual(["yes", "no"]);
    });

    test("skips suggestions while composing when they are turned off", async () => {
      await setTestViewport(PHONE_WIDTH, VIEWPORT_HEIGHT);
      setSuggestionsVisible(false);
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
      await screen.getByRole("button", { name: "yes" }).click();
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["Speak message"]);
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["Delete"]);
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["Undo message edit"]);
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);
    });

    test("outlines the highlighted row, then the highlighted tile", async () => {
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
      const yes = screen.getByRole("button", { name: "yes" }).element();
      const row = screen.getByRole("row").first().element();

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await expectOutlines(row);

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes"]);

      await expectOutlines(yes);
    });

    test("pauses after two passes without a selection, until the next press", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual([]);

      await pressSwitch("Enter");
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);
    });

    test("scans the tiles of the selected row and speaks the selected tile", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch();
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["more"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["stop"]);

      await pressSwitch();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["stop"]);
      });
    });

    test("highlights the whole row as the exit step after its last tile", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch();
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["no"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await pressSwitch();
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);
    });

    test("moves on to the next row after two passes over a row's tiles", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch();
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["no"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["yes"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["no"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);
    });

    test("counts two full passes from the selected row, then starts fresh at the grid", async () => {
      await setTestViewport(TABLET_WIDTH, VIEWPORT_HEIGHT);
      await renderBoardWithDefaults("Good day");

      await pressSwitch();
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);
      await pressSwitch();
      await pressSwitch();
      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["more"]);
      });

      for (let pass = 0; pass < 2; pass++) {
        await expect.poll(highlightedNames).toEqual(["more", "stop"]);
        await advanceScanInterval();
        await expect
          .poll(highlightedNames)
          .toEqual(["Delete", "Speak message"]);
        await advanceScanInterval();
        await expect.poll(highlightedNames).toEqual(["Undo message edit"]);
        await advanceScanInterval();
        await expect.poll(highlightedNames).toEqual(["Good day"]);
        await advanceScanInterval();
        await expect.poll(highlightedNames).toEqual(["yes", "no"]);
        await advanceScanInterval();
      }
      await expect.poll(highlightedNames).toEqual([]);
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);
    });

    test("keeps Backspace available for repeated deletions, then starts over at the grid", async () => {
      await setTestViewport(PHONE_WIDTH, VIEWPORT_HEIGHT);
      const screen = await renderCommunicationBoard(ONE_ROW_BOARD);
      await screen.getByRole("button", { name: "big" }).click();
      await screen.getByRole("button", { name: "small" }).click();

      await pressSwitch();
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["Speak message"]);
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["Delete"]);
      await pressSwitch();
      await expectOutlines(
        screen.getByRole("button", { name: "Delete" }).element(),
      );
      const messagePart = screen
        .getByRole("list", { name: "Message" })
        .getByRole("listitem");
      await expect.element(messagePart).toHaveTextContent("big");

      await pressSwitch();

      await expect.element(messagePart).not.toBeInTheDocument();
      await expect.poll(highlightedNames).toEqual(["big", "small"]);
    });

    test("reaches phone playback after the grid and stays there after speaking", async () => {
      await setTestViewport(PHONE_WIDTH, VIEWPORT_HEIGHT);
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch();
      await pressSwitch();
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["Speak message"]);

      await pressSwitch();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["yes", "yes"]);
      });
      await expect.poll(highlightedNames).toEqual(["Speak message"]);
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["Delete"]);
    });

    test("scans backspace and play as one group on wider screens", async () => {
      await setTestViewport(TABLET_WIDTH, VIEWPORT_HEIGHT);
      const screen = await renderBoardWithDefaults("Good day", ONE_ROW_BOARD);
      const backspace = screen
        .getByRole("button", { name: "Delete" })
        .element();

      await pressSwitch();
      await pressSwitch();
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["big", "small"]);
      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["Delete", "Speak message"]);
      await expectOutlines([
        backspace,
        screen.getByRole("button", { name: "Speak message" }).element(),
      ]);

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["Delete"]);
      await expectOutlines(backspace);

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["Speak message"]);

      await pressSwitch();

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["big", "big"]);
      });
      await expectOutlines([
        backspace,
        screen.getByRole("button", { name: "Speak message" }).element(),
      ]);
    });

    test("counts a held switch as one press", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: " ", repeat: true, bubbles: true }),
      );

      await advanceScanInterval();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);
    });

    test("keeps the switch from activating the focused tile", async () => {
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
      const no = screen.getByRole("button", { name: "no" });

      no.element().focus();
      await pressSwitch();
      await pressSwitch("Enter");

      await expect.poll(highlightedNames).toEqual(["yes"]);
      expect(speech.spokenTexts()).toEqual([]);
    });

    test("scans when focus rests on a control outside the board", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);
      const onClick = vi.fn();
      const outsideButton = appendToBody("button");
      outsideButton.addEventListener("click", onClick);

      outsideButton.focus();
      await pressSwitch();

      await expect.poll(highlightedNames).toEqual(["yes", "no"]);
      expect(onClick).not.toHaveBeenCalled();
    });

    test("leaves keys typed into a text field alone", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);
      const textField = appendToBody("input");

      textField.focus();
      await userEvent.keyboard("a{Space}b");

      expect(textField.value).toBe("a b");
      expect(highlightedNames()).toEqual([]);
    });

    test("leaves switch keys to a dialog that covers the board", async () => {
      const onClose = vi.fn();
      const screen = await render(
        <>
          {communicationBoardTree(TWO_ROW_BOARD)}
          <Dialog open>
            <button onClick={onClose}>Close</button>
          </Dialog>
        </>,
      );

      screen.getByRole("button", { name: "Close" }).element().focus();
      await pressSwitch();

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(highlightedNames()).toEqual([]);
    });

    test("pauses when a dialog covers the board", async () => {
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await screen.rerender(
        <>
          {communicationBoardTree(TWO_ROW_BOARD)}
          <Dialog open>
            <button>Close</button>
          </Dialog>
        </>,
      );
      await advanceScanInterval();

      await expect.poll(highlightedNames).toEqual([]);
    });

    test("removes the highlight when scanning is turned off", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      setScanningEnabled(false);

      await expect.poll(highlightedNames).toEqual([]);
    });
  });

  describe("two-switch step scan", () => {
    beforeEach(() => {
      setScanningEnabled(true);
      setScanMethod("step");
    });

    test.each([
      { width: 1024, height: 768, isPortrait: false },
      { width: 390, height: 844, isPortrait: true },
      { width: 844, height: 390, isPortrait: false },
      { width: 440, height: 320, isPortrait: false },
      { width: 320, height: 256, isPortrait: false },
    ])(
      "keeps the Delete outline clear of clipping edges at $width × $height",
      async ({ width, height, isPortrait }) => {
        await setTestViewport(width, height);
        const screen = await renderCommunicationBoard(ONE_ROW_BOARD);
        await screen.getByRole("button", { name: "big" }).click();
        const backspace = screen
          .getByRole("button", { name: "Delete" })
          .element();

        // Portrait phones retain direct access to Speak and then Delete.
        await userEvent.keyboard(
          isPortrait ? "{Space}{Space}{Space}" : "{Space}{Space}{Enter}",
        );
        await expectOutlines(backspace);
        const style = getComputedStyle(backspace);
        const reach =
          parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
        const bounds = backspace.getBoundingClientRect();
        const edges = { top: 0, left: 0, right: width, bottom: height };
        const clearance = Math.min(
          bounds.top - edges.top,
          bounds.left - edges.left,
          edges.right - bounds.right,
          edges.bottom - bounds.bottom,
        );
        expect(clearance).toBeGreaterThan(reach);
      },
    );

    test("scans Undo after Delete and restores a removed word without speaking", async () => {
      await setTestViewport(PHONE_WIDTH, VIEWPORT_HEIGHT);
      const screen = await renderCommunicationBoard(ONE_ROW_BOARD);
      await screen.getByRole("button", { name: "big" }).click();
      await userEvent.keyboard("{Space}{Space}{Space}{Enter}");
      await expect
        .element(screen.getByRole("listitem"))
        .not.toBeInTheDocument();
      await expect.poll(highlightedNames).toEqual(["big", "small"]);

      await pressSwitch();
      await expectOutlines(
        screen.getByRole("button", { name: "Undo message edit" }).element(),
      );
      await pressSwitch("Enter");
      await expect
        .element(screen.getByRole("listitem"))
        .toHaveTextContent("big");
      expect(speech.spokenTexts()).toEqual(["big"]);
    });

    test("keeps the scanned action when the controls move and regroup", async () => {
      await setTestViewport(TABLET_WIDTH, VIEWPORT_HEIGHT);
      const screen = await renderCommunicationBoard(ONE_ROW_BOARD);
      await screen.getByRole("button", { name: "big" }).click();
      await userEvent.keyboard("{Space}{Space}{Enter}");
      await expect.poll(highlightedNames).toEqual(["Delete"]);

      const remove = screen.getByRole("button", { name: "Delete" });
      await setTestViewport(PHONE_WIDTH, VIEWPORT_HEIGHT);
      await expect
        .poll(() => remove.element().getBoundingClientRect().top)
        .toBeGreaterThan(VIEWPORT_HEIGHT / 2);
      await expect.poll(highlightedNames).toEqual(["Delete"]);
      await setTestViewport(VIEWPORT_HEIGHT, PHONE_WIDTH);
      await expect
        .poll(() => remove.element().getBoundingClientRect().top)
        .toBeLessThan(PHONE_WIDTH / 2);
      await expect.poll(highlightedNames).toEqual(["Delete"]);
      await pressSwitch("Enter");
      await expect
        .element(screen.getByRole("listitem"))
        .not.toBeInTheDocument();
    });

    test("keeps the exit step safe when a control group splits", async () => {
      await setTestViewport(TABLET_WIDTH, VIEWPORT_HEIGHT);
      const screen = await renderCommunicationBoard(ONE_ROW_BOARD);
      await screen.getByRole("button", { name: "big" }).click();
      await userEvent.keyboard("{Space}{Space}{Enter}{Space}{Space}");
      const speak = screen.getByRole("button", { name: "Speak message" });
      await expectOutlines(scanGroupOf(speak.element()), "dashed");

      await setTestViewport(PHONE_WIDTH, VIEWPORT_HEIGHT);
      await expect.poll(highlightedNames).toEqual(["Speak message"]);
      await expectOutlines(speak.element(), "dashed");
      await pressSwitch("Enter");
      await expectOutlines(speak.element());
      expect(speech.spokenTexts()).toEqual(["big"]);
    });

    test("matches the solid and dashed action group outlines to Speak", async () => {
      await setTestViewport(TABLET_WIDTH, VIEWPORT_HEIGHT);
      setSuggestionsVisible(false);
      const screen = await renderCommunicationBoard(ONE_ROW_BOARD);
      await screen.getByRole("button", { name: "big" }).click();
      const speak = screen
        .getByRole("button", { name: "Speak message" })
        .element();
      const group = scanGroupOf(speak);
      const radius = getComputedStyle(speak).borderRadius;

      await userEvent.keyboard("{Space}{Space}");
      await expectOutlines(group);
      expect(getComputedStyle(group).borderRadius).toBe(radius);

      await userEvent.keyboard("{Enter}{Space}{Space}");
      await expectOutlines(group, "dashed");
      expect(getComputedStyle(group).borderRadius).toBe(radius);
    });

    test("scans AI suggestions last and keeps the full scan outline visible", async () => {
      await setTestViewport(PHONE_WIDTH, VIEWPORT_HEIGHT);
      const rewrite = Promise.withResolvers<string>();
      stubRewriter(() => rewrite.promise);
      stubProofreader().availability.mockResolvedValue("downloadable");
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
      await screen.getByRole("button", { name: "yes" }).click();
      const enable = screen.getByRole("button", {
        name: "Enable AI suggestions",
      });
      await expect.element(enable).toBeVisible();

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["Speak message"]);
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["Delete"]);
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["Undo message edit"]);
      await pressSwitch();
      await expectOutlines(enable.element());

      rewrite.resolve("Yes, please.");
      const phrase = screen.getByRole("button", { name: "Yes, please." });
      await expect.element(phrase).toBeVisible();
      const row = scanGroupOf(enable.element());
      const radius = getComputedStyle(phrase.element()).borderRadius;
      await expectOutlines(row);
      expect(getComputedStyle(row).borderRadius).toBe(radius);
      await pressSwitch("Enter");
      await pressSwitch();
      await pressSwitch();
      await expectOutlines(row, "dashed");
      expect(getComputedStyle(row).borderRadius).toBe(radius);

      await enable.click();
      await expect.poll(highlightedNames).toEqual(["Yes, please."]);
      await expectOutlines(row, "dashed");
      await pressSwitch("Enter");
      await expectOutlines(phrase.element());
      const { outlineWidth, outlineOffset } = getComputedStyle(
        phrase.element(),
      );
      const outlineReach = parseFloat(outlineWidth) + parseFloat(outlineOffset);
      const buttonBounds = phrase.element().getBoundingClientRect();
      const scroller = screen
        .getByRole("group", { name: "Suggestions" })
        .element()
        .getBoundingClientRect();
      expect(buttonBounds.left - scroller.left).toBeGreaterThanOrEqual(
        outlineReach,
      );
      expect(scroller.right - buttonBounds.right).toBeGreaterThanOrEqual(
        outlineReach,
      );
      expect(buttonBounds.top - scroller.top).toBeGreaterThanOrEqual(
        outlineReach,
      );
      expect(scroller.bottom - buttonBounds.bottom).toBeGreaterThanOrEqual(
        outlineReach,
      );
    });

    test("axe checks pass for highlighted row in step scanning", async () => {
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await expectNoA11yViolations(screen.container, {
        reviewedIncomplete: [EMPTY_MESSAGE_REVIEW],
      });
    });

    test("wraps to the first row after default suggestions", async () => {
      await renderBoardWithDefaults();

      await pressSwitch();
      await pressSwitch();
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(DEFAULT_SUGGESTIONS);
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);
    });

    test("scans suggestions last before and after selecting a phrase without speaking", async () => {
      await setTestViewport(PHONE_WIDTH, VIEWPORT_HEIGHT);
      const screen = await renderBoardWithDefaults("Good day");
      const greeting = screen.getByRole("button", { name: "Hi" }).element();

      await pressSwitch();
      await pressSwitch();
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(DEFAULT_SUGGESTIONS);
      const row = scanGroupOf(greeting);
      await expectOutlines(row);
      expect(getComputedStyle(row).overflow).toBe("clip");
      expect(stackingOrder(row)).toBeGreaterThan(0);

      await pressSwitch("Enter");
      await expect.poll(highlightedNames).toEqual(["Hi"]);
      await expectOutlines(greeting);
      expect(getComputedStyle(row).overflow).toBe("visible");
      await pressSwitch("Enter");

      await expect
        .element(screen.getByRole("listitem"))
        .toHaveTextContent("Hi");
      expect(speech.spokenTexts()).toEqual([]);
      await expect
        .element(screen.getByRole("button", { name: "Good day" }))
        .toBeVisible();

      await expect.poll(highlightedNames).toEqual(["yes", "no"]);
      await pressSwitch();
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["Speak message"]);
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["Delete"]);
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["Undo message edit"]);
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["Good day"]);
    });

    test("returns to the same row to select another word with Enter", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);

      await pressSwitch("Enter");
      await expect.poll(highlightedNames).toEqual(["more"]);

      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["stop"]);

      await pressSwitch("Enter");

      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["stop"]);
      });
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);
      await pressSwitch("Enter");
      await expect.poll(highlightedNames).toEqual(["more"]);
      await pressSwitch("Enter");
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);
      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["stop", "more"]);
      });
    });

    test("scans a right-to-left board in reading order across empty rows and cells", async () => {
      setCommunicationLanguage("he");
      const screen = await renderCommunicationBoard({
        ...TWO_ROW_BOARD,
        grid: {
          rows: 3,
          columns: 3,
          order: [
            ["yes", null, "no"],
            [null, null, null],
            ["more", "stop", null],
          ],
        },
      });
      const rows = screen.getByRole("row");
      const yes = screen.getByRole("button", { name: "yes" }).element();
      const no = screen.getByRole("button", { name: "no" }).element();

      await pressSwitch();
      await expectOutlines(rows.first().element());
      await pressSwitch("Enter");
      await expectOutlines(yes);
      await pressSwitch();
      await expectOutlines(no);
      expect(no.getBoundingClientRect().left).toBeLessThan(
        yes.getBoundingClientRect().left,
      );

      await pressSwitch();
      await expectOutlines(rows.first().element(), "dashed");
      await pressSwitch("Enter");
      await pressSwitch();
      await expectOutlines(rows.last().element());
    });

    test("leaves a row through the exit step after its last tile", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch("Space");
      await pressSwitch("Enter");
      await expect.poll(highlightedNames).toEqual(["yes"]);

      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["no"]);

      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await pressSwitch("Enter");
      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);
      expect(speech.spokenTexts()).toEqual([]);
    });

    test("outlines the exit step with dashes until it is selected", async () => {
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
      const row = screen.getByRole("row").first().element();
      const rowOutlineStyle = () => getComputedStyle(row).outlineStyle;

      await pressSwitch("Space");
      await expect.poll(rowOutlineStyle).toBe("solid");

      await pressSwitch("Enter");
      await pressSwitch("Space");
      await pressSwitch("Space");
      await expect.poll(rowOutlineStyle).toBe("dashed");

      await pressSwitch("Enter");
      await expect.poll(rowOutlineStyle).toBe("solid");
    });

    test.each([
      { width: PHONE_WIDTH, height: VIEWPORT_HEIGHT, landscape: false },
      { width: 844, height: 390, landscape: true },
    ])(
      "keeps the navigation row and each focused outline visible at $width × $height",
      async ({ width, height, landscape }) => {
        await setTestViewport(width, height);
        const screen = await renderCommunicationBoard(
          ONE_ROW_BOARD,
          [
            {
              pathname: "/sets/set-1/boards/child",
              state: { fromBoardSetId: "set-1" },
            },
          ],
          "root",
        );
        const back = screen
          .getByRole("button", { name: "Go back to the previous board" })
          .element();
        const home = screen.getByRole("button", { name: "Go home" }).element();
        const row = scanGroupOf(home);

        await pressSwitch("Space");
        const gridRow = screen
          .getByRole("row")
          .element()
          .getBoundingClientRect();
        await pressSwitch("Space");
        const targets = landscape ? [row] : [back, home];
        await expectOutlines(targets);
        for (const target of targets) {
          expect(stackingOrder(target)).toBeGreaterThan(0);
        }
        const outlineReach = (target: Element) => {
          const style = getComputedStyle(target);
          return (
            parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)
          );
        };
        const controls = row.getBoundingClientRect();
        const [first, second] = landscape ? [home, back] : [back, home];
        const firstEnd =
          first.getBoundingClientRect()[landscape ? "bottom" : "right"];
        const secondStart =
          second.getBoundingClientRect()[landscape ? "top" : "left"];
        expect(firstEnd + outlineReach(first)).toBeLessThanOrEqual(
          secondStart - outlineReach(second),
        );
        const gridGap = landscape
          ? gridRow.left - controls.right
          : controls.top - gridRow.bottom;
        expect(gridGap).toBeGreaterThanOrEqual(outlineReach(row));
        expect(controls.bottom).toBeLessThan(height);
        second.focus();
        await pressSwitch("Enter");
        await expectOutlines(first);
        expect(stackingOrder(first)).toBeGreaterThan(stackingOrder(second));
        first.focus();
        await pressSwitch("Space");
        await expectOutlines(second);
        expect(stackingOrder(second)).toBeGreaterThan(stackingOrder(first));

        await pressSwitch("Space");
        await expectOutlines(targets, "dashed");
      },
    );

    test("keeps cycling through a row's tiles until the exit step is selected", async () => {
      await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch("Space");
      await pressSwitch("Enter");
      await expect.poll(highlightedNames).toEqual(["yes"]);

      for (let pass = 0; pass < 3; pass++) {
        await pressSwitch("Space");
        await expect.poll(highlightedNames).toEqual(["no"]);

        await pressSwitch("Space");
        await expect.poll(highlightedNames).toEqual(["yes", "no"]);

        await pressSwitch("Space");
        await expect.poll(highlightedNames).toEqual(["yes"]);
      }
    });

    test("outlines the only tile in a row, which one press activates", async () => {
      const screen = await renderCommunicationBoard({
        ...TWO_ROW_BOARD,
        grid: {
          ...TWO_ROW_BOARD.grid,
          order: [
            ["yes", null],
            ["more", "stop"],
          ],
        },
      });
      const yes = screen.getByRole("button", { name: "yes" }).element();

      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["yes"]);
      await expectOutlines(yes);

      await pressSwitch("Enter");
      await vi.waitFor(() => {
        expect(speech.spokenTexts()).toEqual(["yes"]);
      });
    });

    test("highlights only the available row actions and excludes inline suggestions", async () => {
      await setTestViewport(TABLET_WIDTH, VIEWPORT_HEIGHT);
      stubRewriter(() => "Good day");
      const screen = await renderCommunicationBoard(
        ONE_ROW_BOARD,
        ["/sets/set-1/boards/child"],
        "root",
      );
      const home = screen.getByRole("button", { name: "Go home" }).element();

      await pressSwitch("Space");
      await pressSwitch("Space");
      await expectOutlines(home);

      await screen.getByRole("button", { name: "big" }).click();
      await expect
        .poll(highlightedNames)
        .toEqual(["Go home", "Delete", "Speak message"]);
      await expectOutlines([
        home,
        screen.getByRole("button", { name: "Delete" }).element(),
        screen.getByRole("button", { name: "Speak message" }).element(),
      ]);

      await screen.getByRole("button", { name: "Delete" }).click();
      await expectOutlines(home);
    });

    test("returns to the controls when the highlighted Backspace becomes disabled", async () => {
      await setTestViewport(TABLET_WIDTH, VIEWPORT_HEIGHT);
      const screen = await renderCommunicationBoard(
        ONE_ROW_BOARD,
        ["/sets/set-1/boards/child"],
        "root",
      );
      await screen.getByRole("button", { name: "big" }).click();
      await userEvent.keyboard("{Space}{Space}{Enter}{Space}");
      await expect.poll(highlightedNames).toEqual(["Delete"]);

      await screen.getByRole("button", { name: "Delete" }).click();

      await expect.poll(highlightedNames).toEqual(["Go home"]);
    });

    test("returns to the row when its highlighted tile is replaced", async () => {
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
      await userEvent.keyboard("{Space}{Space}{Enter}");
      await expect.poll(highlightedNames).toEqual(["more"]);

      await screen.rerender(communicationBoardTree(OTHER_TWO_ROW_BOARD));

      await expect.poll(highlightedNames).toEqual(["play", "sleep"]);
      await pressSwitch("Enter");
      await expect.poll(highlightedNames).toEqual(["play"]);
    });

    test("keeps the first row highlighted when another board replaces its tiles", async () => {
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      await screen.rerender(communicationBoardTree(OTHER_TWO_ROW_BOARD));
      await expect.poll(highlightedNames).toEqual(["eat", "drink"]);

      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["play", "sleep"]);
    });

    test("keeps a highlighted row scrolled to the last tile when the same board reloads", async () => {
      await setTestViewport(PHONE_WIDTH, VIEWPORT_HEIGHT);
      const wideBoard: OBFBoard = {
        ...ONE_ROW_BOARD,
        grid: {
          rows: 1,
          columns: 5,
          order: [["big", null, null, null, "small"]],
        },
      };
      const screen = await renderCommunicationBoard(wideBoard);
      const lastTile = screen.getByRole("button", { name: "small" });

      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["big", "small"]);
      lastTile.element().scrollIntoView({ inline: "end", behavior: "instant" });
      await expect.element(lastTile).toBeInViewport({ ratio: 1 });

      await screen.rerender(communicationBoardTree(structuredClone(wideBoard)));

      await expect.element(lastTile).toBeInViewport({ ratio: 1 });
    });

    test("scrolls the highlighted tile into view when another board set reuses the board ID", async () => {
      await setTestViewport(PHONE_WIDTH, VIEWPORT_HEIGHT);
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
      const outsideButton = appendToBody("button");
      outsideButton.focus();

      await pressSwitch();
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);

      const wideBoard: OBFBoard = {
        ...OTHER_TWO_ROW_BOARD,
        id: TWO_ROW_BOARD.id,
        grid: {
          rows: 2,
          columns: 5,
          order: [
            ["eat", "drink", null, null, null],
            [null, null, null, null, "play"],
          ],
        },
      };
      await screen.rerender(communicationBoardTree(wideBoard));

      const play = screen.getByRole("button", { name: "play" });
      await expect.element(play).toHaveStyle({ outlineStyle: "solid" });
      await expect.element(play).toBeInViewport({ ratio: 1 });
      expect(outsideButton).toHaveFocus();
    });

    test("starts over at the first row when the matching row is empty on the new board", async () => {
      await setTestViewport(667, 320);
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
      await pressSwitch();
      await pressSwitch();
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);

      await screen.rerender(
        communicationBoardTree({
          ...OTHER_TWO_ROW_BOARD,
          grid: {
            rows: 3,
            columns: 2,
            order: [
              ["eat", "drink"],
              [null, null],
              ["play", "sleep"],
            ],
          },
        }),
      );

      await expect
        .element(screen.getByRole("button", { name: "eat" }))
        .toHaveFocus();
      await expect.poll(highlightedNames).toEqual(["eat", "drink"]);
      await waitForFocusScroll();
      await expect
        .element(screen.getByRole("row").first())
        .toBeInViewport({ ratio: 1 });
    });

    test("restarts at the first row when the highlighted row is gone from the next board", async () => {
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);

      await pressSwitch("Space");
      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);

      await screen.rerender(communicationBoardTree(ONE_ROW_BOARD));

      await expect.poll(highlightedNames).toEqual(["big", "small"]);
    });

    test("hides the keyboard focus ring of another tile while a tile is highlighted", async () => {
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
      const yes = screen.getByRole("button", { name: "yes" }).element();

      await userEvent.keyboard("{Tab}");
      await expect
        .element(screen.getByRole("button", { name: "yes" }))
        .toHaveFocus();
      expect(getComputedStyle(yes).outlineStyle).toBe("solid");

      await pressSwitch("Space");
      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["more", "stop"]);

      expect(getComputedStyle(yes).outlineStyle).toBe("none");
    });

    test("hides the keyboard focus ring of the message while a row is highlighted", async () => {
      setScanningEnabled(false);
      const screen = await renderCommunicationBoard(TWO_ROW_BOARD);
      const message = screen.getByRole("list", { name: "Message" });
      const messageList = message.element();

      await userEvent.keyboard("{Tab}{Enter}");
      await expect.element(message.getByText("yes")).toBeVisible();
      messageList.focus();

      expect(getComputedStyle(messageList).outlineStyle).toBe("solid");

      setScanningEnabled(true);
      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      expect(getComputedStyle(messageList).outlineStyle).toBe("none");
    });

    test("Space cycles through rows without pausing after two passes", async () => {
      await renderBoardWithDefaults();

      await pressSwitch("Space");
      await expect.poll(highlightedNames).toEqual(["yes", "no"]);

      for (let pass = 0; pass < 2; pass++) {
        await pressSwitch("Space");
        await expect.poll(highlightedNames).toEqual(["more", "stop"]);

        await pressSwitch("Space");
        await expect.poll(highlightedNames).toEqual(DEFAULT_SUGGESTIONS);

        await pressSwitch("Space");
        await expect.poll(highlightedNames).toEqual(["yes", "no"]);
      }
    });
  });
});
