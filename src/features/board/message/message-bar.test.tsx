import { setCommunicationLanguage } from "@shared/language/language-store";
import { assertDefined } from "@shared/testing/assert-defined";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { preventSpeechEnd, stubSpeech } from "@shared/testing/stub-speech";
import { TEST_IMAGE_SRC } from "@shared/testing/test-image";
import { setTestViewport } from "@shared/testing/viewport";
import { waitForFocusScroll } from "@shared/testing/wait-for-focus-scroll";
import { type ComponentProps, type ReactNode, useState } from "react";
import { describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { useBoardPlayback } from "../playback/use-board-playback";
import type { MessagePart } from "./message";
import { MessageBar } from "./message-bar";
import { setMessageImagesVisible } from "./message-preferences-store";

const SCROLL_PARTS: MessagePart[] = Array.from({ length: 10 }, (_, index) => ({
  kind: "tile",
  id: String(index),
  label: `Part ${index + 1}`,
  language: "en",
  imageSrc: TEST_IMAGE_SRC,
}));
const HIGHLIGHTED_SCROLL_PART_INDEX = 3;

type MessageBarProps = ComponentProps<typeof MessageBar>;

function createProps(
  overrides: Partial<MessageBarProps> = {},
): MessageBarProps {
  return {
    parts: [],
    isWordOpen: false,
    ...overrides,
  };
}

function ScrollableMessageBar(props: MessageBarProps) {
  return (
    <div style={{ width: 320 }}>
      <MessageBar {...props} />
    </div>
  );
}

async function renderPlaybackBar(
  initialParts: MessagePart[],
  highlightedIndex: number,
) {
  const speech = stubSpeech();
  preventSpeechEnd(speech.speak);

  function PlaybackExample() {
    const [parts, setParts] = useState(initialParts);
    const playback = useBoardPlayback("en");
    const highlightedPart = parts[highlightedIndex];
    assertDefined(highlightedPart);

    function appendPart() {
      setParts([
        ...parts,
        { kind: "text", id: "newest", label: "newest", language: "en" },
      ]);
    }

    return (
      <>
        <ScrollableMessageBar parts={parts} isWordOpen={false} />
        <button onClick={() => void playback.playMessage([highlightedPart])}>
          Play part
        </button>
        <button onClick={appendPart}>Append</button>
        <button
          onClick={() => {
            appendPart();
            void playback.playMessage([highlightedPart]);
          }}
        >
          Append and play
        </button>
        <button onClick={playback.stop}>Stop</button>
      </>
    );
  }

  return renderWithProviders(<PlaybackExample />);
}

function SpaceTakingScrollbars({ children }: { children: ReactNode }) {
  return (
    <>
      <style>{"::-webkit-scrollbar { height: 15px; }"}</style>
      {children}
    </>
  );
}

function getScrollContainer(container: Element): HTMLElement {
  const scroller = Array.from(
    container.querySelectorAll<HTMLElement>("div"),
  ).find((element) => getComputedStyle(element).overflowX === "auto");
  assertDefined(scroller);

  return scroller;
}

function fillBounds(scroller: HTMLElement): { left: number; right: number } {
  const fill = getComputedStyle(scroller, "::after");
  const scrollerBounds = scroller.getBoundingClientRect();

  return {
    left: scrollerBounds.left + Number.parseFloat(fill.left),
    right: scrollerBounds.right - Number.parseFloat(fill.right),
  };
}

describe("MessageBar", () => {
  test("renders a label for each tile and text part", async () => {
    const parts: MessagePart[] = [
      {
        kind: "tile",
        id: "a",
        label: "I",
        language: "en",
        imageSrc: TEST_IMAGE_SRC,
      },
      { kind: "tile", id: "b", label: "want", language: "en" },
      { kind: "text", id: "c", label: "water", language: "en" },
    ];

    const screen = await renderWithProviders(
      <MessageBar {...createProps({ parts })} />,
    );

    await expect.element(screen.getByText("I")).toBeVisible();
    await expect.element(screen.getByText("want")).toBeVisible();
    await expect.element(screen.getByText("water")).toBeVisible();
  });

  test("marks each part with its own language", async () => {
    const parts: MessagePart[] = [
      { kind: "tile", id: "a", label: "I", language: "en" },
      { kind: "text", id: "b", label: "agua", language: "es" },
      { kind: "text", id: "c", label: "water", language: undefined },
    ];

    const screen = await renderWithProviders(
      <MessageBar {...createProps({ parts })} />,
    );

    const items = screen.getByRole("listitem");
    await expect.element(items.nth(0)).toHaveAttribute("lang", "en");
    await expect.element(items.nth(1)).toHaveAttribute("lang", "es");
    await expect.element(items.nth(2)).not.toHaveAttribute("lang");
  });

  test.each([
    { width: 390, height: 844, textSize: 24 },
    { width: 599, height: 320, textSize: 20 },
    { width: 600, height: 320, textSize: 24 },
  ])(
    "sizes text and its caret together at $width × $height",
    async ({ width, height, textSize }) => {
      await setTestViewport(width, height);
      const parts: MessagePart[] = [
        { kind: "text", id: "a", label: "water", language: "en" },
      ];
      const screen = await renderWithProviders(
        <MessageBar {...createProps({ parts })} />,
      );
      const text = screen.getByText("water").element();
      const item = screen.getByRole("listitem").element();

      expect(getComputedStyle(text).fontSize).toBe(`${textSize}px`);
      expect(getComputedStyle(item, "::after").fontSize).toBe(`${textSize}px`);
    },
  );

  test("keeps its height when the first part is added", async () => {
    const props = createProps();
    const screen = await renderWithProviders(<MessageBar {...props} />);
    const bar = screen
      .getByRole("list", { name: "Message" })
      .element().parentElement;
    assertDefined(bar);
    const emptyHeight = bar.getBoundingClientRect().height;

    await screen.rerender(
      <MessageBar
        {...props}
        parts={[
          {
            kind: "tile",
            id: "a",
            label: "want",
            language: "en",
            imageSrc: TEST_IMAGE_SRC,
          },
        ]}
      />,
    );
    await expect.element(screen.getByText("want")).toBeVisible();

    expect(bar.getBoundingClientRect().height).toBe(emptyHeight);
  });

  describe.each([
    {
      screen: "a phone",
      width: 375,
      height: 667,
      symbolSize: 54,
      labelSize: 16,
    },
    {
      screen: "a small landscape phone",
      width: 488,
      height: 320,
      symbolSize: 33,
      labelSize: 14,
    },
    {
      screen: "a phone on its side",
      width: 844,
      height: 390,
      symbolSize: 33,
      labelSize: 14,
    },
    {
      screen: "a tablet",
      width: 1024,
      height: 768,
      symbolSize: 54,
      labelSize: 16,
    },
  ])("on $screen", ({ width, height, symbolSize, labelSize }) => {
    async function renderSymbol(textSize: string) {
      await setTestViewport(width, height);
      const screen = await renderWithProviders(
        <>
          <style>{`html { font-size: ${textSize}; }`}</style>
          <MessageBar {...createProps({ parts: SCROLL_PARTS.slice(0, 1) })} />
        </>,
      );
      const label = screen.getByText("Part 1");
      await expect.element(label).toBeVisible();
      const symbol = screen.container.querySelector("img");
      assertDefined(symbol);
      const scroller = getScrollContainer(screen.container);

      return {
        label: label.element(),
        image: symbol.getBoundingClientRect(),
        bounds: scroller.getBoundingClientRect(),
      };
    }

    test("sizes a symbol to leave its label in view", async () => {
      const { label, image, bounds } = await renderSymbol("100%");

      expect(image.height).toBe(symbolSize);
      expect(getComputedStyle(label).fontSize).toBe(`${labelSize}px`);
      expect(label.getBoundingClientRect().bottom).toBeLessThan(bounds.bottom);
    });

    test("keeps the symbol and label in view at 200% text size", async () => {
      const { label, image, bounds } = await renderSymbol("200%");
      const text = label.getBoundingClientRect();

      expect(getComputedStyle(label).fontSize).toBe(`${labelSize * 2}px`);
      expect(image.height).toBeGreaterThan(0);
      expect(image.top).toBeGreaterThanOrEqual(bounds.top);
      expect(image.bottom).toBeLessThanOrEqual(text.top);
      expect(text.bottom).toBeLessThan(bounds.bottom);
      expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
      expect(label.scrollHeight).toBeLessThanOrEqual(label.clientHeight);
    });
  });

  test("keeps its height when the message outgrows the bar", async () => {
    const props = createProps();
    const screen = await renderWithProviders(
      <SpaceTakingScrollbars>
        <ScrollableMessageBar {...props} />
      </SpaceTakingScrollbars>,
    );
    const scroller = getScrollContainer(screen.container);
    const bar = scroller.parentElement;
    assertDefined(bar);
    const emptyHeight = bar.getBoundingClientRect().height;

    await screen.rerender(
      <SpaceTakingScrollbars>
        <ScrollableMessageBar {...props} parts={SCROLL_PARTS} />
      </SpaceTakingScrollbars>,
    );
    await expect.element(screen.getByText("Part 10")).toBeVisible();

    expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
    expect(scroller.scrollHeight).toBe(scroller.clientHeight);
    expect(bar.getBoundingClientRect().height).toBe(emptyHeight);
  });

  test("moves the caret past the space when the last text word closes", async () => {
    const parts: MessagePart[] = [
      { kind: "text", id: "a", label: "I", language: "en" },
      { kind: "text", id: "b", label: "want", language: "en" },
    ];
    const props = createProps({ parts });
    const screen = await renderWithProviders(
      <MessageBar {...props} isWordOpen />,
    );
    const items = screen.getByRole("listitem");
    const openCaret = getComputedStyle(items.last().element(), "::after");

    expect(openCaret.content).toBe('""');
    const wordEndGap = Number.parseFloat(openCaret.marginInlineStart);

    await screen.rerender(<MessageBar {...props} />);

    const closedCaret = getComputedStyle(items.last().element(), "::after");
    expect(closedCaret.content).toBe('""');
    expect(Number.parseFloat(closedCaret.marginInlineStart)).toBeGreaterThan(
      wordEndGap,
    );
    expect(getComputedStyle(items.first().element(), "::after").content).toBe(
      "none",
    );
  });

  test("shows no spelling caret when the last part is a tile", async () => {
    const parts: MessagePart[] = [
      { kind: "text", id: "a", label: "I", language: "en" },
      { kind: "tile", id: "b", label: "want", language: "en" },
    ];
    const screen = await renderWithProviders(
      <MessageBar {...createProps({ parts })} />,
    );

    const carets = screen
      .getByRole("listitem")
      .elements()
      .map((item) => getComputedStyle(item, "::after").content);
    expect(carets).toEqual(["none", "none"]);
  });

  test("exposes the message as a named list of its parts", async () => {
    const parts: MessagePart[] = [
      { kind: "tile", id: "a", label: "I", language: "en" },
      { kind: "tile", id: "b", label: "want", language: "en" },
    ];

    const screen = await renderWithProviders(
      <MessageBar {...createProps({ parts })} />,
    );
    const message = screen.getByRole("list", { name: "Message" });

    await expect.element(message).toBeVisible();
    await expect.element(message.getByRole("listitem")).toHaveLength(2);
    await expect
      .element(message.getByRole("listitem").first())
      .toHaveTextContent("I");
  });

  test("lets the keyboard reach a message longer than the bar", async () => {
    const screen = await renderWithProviders(
      <ScrollableMessageBar {...createProps({ parts: SCROLL_PARTS })} />,
    );
    const message = screen.getByRole("list", { name: "Message" });
    expect(message.element().scrollLeft).toBeGreaterThan(0);

    await userEvent.tab();

    await expect.element(message).toHaveFocus();
    await expectNoA11yViolations(screen.container);
  });

  test("keeps an empty message out of the tab order", async () => {
    const screen = await renderWithProviders(<MessageBar {...createProps()} />);

    await expect
      .element(screen.getByRole("list", { name: "Message" }))
      .not.toHaveAttribute("tabindex");
  });

  test("re-enables text selection so the composed message can be copied", async () => {
    const parts: MessagePart[] = [
      { kind: "tile", id: "a", label: "I", language: "en" },
    ];

    const screen = await renderWithProviders(
      <MessageBar {...createProps({ parts })} />,
    );

    await userEvent.tripleClick(screen.getByText("I"));

    expect(getSelection()?.toString()).toContain("I");
  });

  test("shows one image for two tiles, one unlabeled, with message images off", async () => {
    const parts: MessagePart[] = [
      {
        kind: "tile",
        id: "a",
        label: "I",
        language: "en",
        imageSrc: TEST_IMAGE_SRC,
      },
      {
        kind: "tile",
        id: "b",
        label: "",
        language: "en",
        imageSrc: TEST_IMAGE_SRC,
      },
    ];

    setMessageImagesVisible(false);
    const screen = await renderWithProviders(
      <MessageBar {...createProps({ parts })} />,
    );

    await expect.element(screen.getByText("I")).toBeVisible();
    expect(screen.container.querySelectorAll("img")).toHaveLength(1);
  });

  test.for(["en", "he"])(
    "fills behind the highlighted part's label in %s",
    async (language) => {
      setCommunicationLanguage(language);
      const parts: MessagePart[] = [
        { kind: "text", id: "a", label: "I", language: "en" },
        {
          kind: "tile",
          id: "b",
          label: "want",
          language: "en",
          imageSrc: TEST_IMAGE_SRC,
        },
      ];

      const screen = await renderPlaybackBar(parts, 1);
      await screen.getByRole("button", { name: "Play part" }).click();

      const scroller = getScrollContainer(screen.container);
      const highlightedPart = scroller.children[1];
      assertDefined(highlightedPart);
      const fill = fillBounds(scroller);
      const partBounds = highlightedPart.getBoundingClientRect();
      expect(fill.left).toBeGreaterThanOrEqual(partBounds.left - 1);
      expect(fill.right).toBeLessThanOrEqual(partBounds.right + 1);
      expect(fill.right - fill.left).toBeGreaterThan(0);
    },
  );

  describe("scroll-into-view", () => {
    test.each(["en", "he"])(
      "fades only edges with hidden words in %s",
      async (language) => {
        setCommunicationLanguage(language);
        const screen = await renderWithProviders(
          <ScrollableMessageBar parts={SCROLL_PARTS} isWordOpen={false} />,
        );
        const scroller = getScrollContainer(screen.container);
        const supported = CSS.supports("container-type: scroll-state");

        function fades() {
          const style = getComputedStyle(scroller, "::before");
          return {
            start: Boolean(style.getPropertyValue("--fade-start")),
            end: Boolean(style.getPropertyValue("--fade-end")),
          };
        }

        // Scroll-state queries can still reflect the previous position during a scroll event.
        await waitForFocusScroll();
        await expect.poll(fades).toEqual({ start: supported, end: false });

        scroller.scrollLeft /= 2;
        await waitForFocusScroll();
        await expect.poll(fades).toEqual({ start: supported, end: supported });

        scroller.scrollLeft = 0;
        await waitForFocusScroll();
        expect(scroller.scrollLeft).toBe(0);
        await expect.poll(fades).toEqual({ start: false, end: supported });

        await screen.rerender(
          <ScrollableMessageBar
            parts={SCROLL_PARTS.slice(0, 2)}
            isWordOpen={false}
          />,
        );
        await waitForFocusScroll();
        await expect.poll(fades).toEqual({ start: false, end: false });
      },
    );

    test.each(["en", "he"])(
      "preserves review and follows the end after edits in %s",
      async (language) => {
        setCommunicationLanguage(language);
        await setTestViewport(420, 600);
        const screen = await renderWithProviders(
          <MessageBar parts={SCROLL_PARTS} isWordOpen={false} />,
        );
        const scroller = getScrollContainer(screen.container);
        await waitForFocusScroll();
        const initialOffset = Math.abs(scroller.scrollLeft);
        expect(initialOffset).toBeGreaterThan(0);
        await setTestViewport(380, 600);
        await expect
          .poll(() => Math.abs(scroller.scrollLeft))
          .toBeGreaterThan(initialOffset);
        scroller.scrollLeft = 0;
        await waitForFocusScroll();

        await setTestViewport(320, 600);
        await waitForFocusScroll();
        expect(scroller.scrollLeft).toBe(0);

        await screen.rerender(
          <MessageBar parts={SCROLL_PARTS.slice(0, -1)} isWordOpen={false} />,
        );
        const lastPart = scroller.lastElementChild;
        assertDefined(lastPart);
        const edge = language === "he" ? "left" : "right";
        expect(lastPart.getBoundingClientRect()[edge]).toBeCloseTo(
          scroller.getBoundingClientRect()[edge],
          0,
        );
      },
    );

    test("scrolls the newest part to the trailing edge when a part is added", async () => {
      const props = createProps();
      const screen = await renderWithProviders(
        <ScrollableMessageBar {...props} />,
      );
      const scroller = getScrollContainer(screen.container);

      expect(scroller.scrollLeft).toBe(0);

      await screen.rerender(
        <ScrollableMessageBar {...props} parts={SCROLL_PARTS} />,
      );

      const lastPart = scroller.lastElementChild;
      assertDefined(lastPart);
      expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
      expect(scroller.scrollLeft).toBeGreaterThan(0);
      expect(lastPart.getBoundingClientRect().right).toBeCloseTo(
        scroller.getBoundingClientRect().right,
        0,
      );
    });

    test("scrolls the highlighted part into view when it changes during playback", async () => {
      const screen = await renderPlaybackBar(
        SCROLL_PARTS,
        HIGHLIGHTED_SCROLL_PART_INDEX,
      );
      const scroller = getScrollContainer(screen.container);

      const highlightedPart = scroller.children[HIGHLIGHTED_SCROLL_PART_INDEX];
      assertDefined(highlightedPart);

      const initialScrollLeft = scroller.scrollLeft;
      expect(highlightedPart.getBoundingClientRect().right).toBeLessThan(
        scroller.getBoundingClientRect().left,
      );

      await screen
        .getByRole("button", { name: "Play part", exact: true })
        .click();

      expect(scroller.scrollLeft).toBeLessThan(initialScrollLeft);
      expect(highlightedPart.getBoundingClientRect().left).toBeCloseTo(
        scroller.getBoundingClientRect().left,
        0,
      );
      expect(highlightedPart.getBoundingClientRect().right).toBeLessThanOrEqual(
        scroller.getBoundingClientRect().right,
      );
    });

    test("keeps the newest part in view when an edit happens during playback", async () => {
      const screen = await renderPlaybackBar(
        SCROLL_PARTS,
        HIGHLIGHTED_SCROLL_PART_INDEX,
      );
      await screen.getByRole("button", { name: "Play part" }).click();
      const scroller = getScrollContainer(screen.container);

      await screen.getByRole("button", { name: "Append", exact: true }).click();

      const lastPart = scroller.lastElementChild;
      assertDefined(lastPart);
      expect(lastPart.getBoundingClientRect().right).toBeCloseTo(
        scroller.getBoundingClientRect().right,
        0,
      );
    });

    test("scrolls to the highlighted part when an edit starts playback", async () => {
      const screen = await renderPlaybackBar(
        SCROLL_PARTS,
        HIGHLIGHTED_SCROLL_PART_INDEX,
      );
      const scroller = getScrollContainer(screen.container);

      await screen
        .getByRole("button", { name: "Append and play", exact: true })
        .click();

      const highlightedPart = scroller.children[HIGHLIGHTED_SCROLL_PART_INDEX];
      assertDefined(highlightedPart);
      expect(highlightedPart.getBoundingClientRect().left).toBeCloseTo(
        scroller.getBoundingClientRect().left,
        0,
      );
    });

    test("preserves the scroll position when playback becomes idle", async () => {
      const screen = await renderPlaybackBar(
        SCROLL_PARTS,
        HIGHLIGHTED_SCROLL_PART_INDEX,
      );
      await screen.getByRole("button", { name: "Play part" }).click();
      const scroller = getScrollContainer(screen.container);
      expect(scroller.scrollLeft).toBeGreaterThan(0);

      scroller.scrollLeft = 0;
      await screen.getByRole("button", { name: "Stop", exact: true }).click();

      expect(scroller.scrollLeft).toBe(0);
    });
  });
});
