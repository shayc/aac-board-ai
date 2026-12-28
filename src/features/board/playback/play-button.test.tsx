import {
  contrastRatio,
  paint,
  WCAG_TEXT_CONTRAST,
} from "@shared/testing/contrast";
import {
  type ColorMode,
  renderInColorMode,
} from "@shared/testing/render-in-color-mode";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { setTestViewport } from "@shared/testing/viewport";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { BackspaceButton } from "../message/backspace-button";
import { PlayButton } from "./play-button";

// Based on the lowest measured contrast across both themes.
const MIN_DISABLED_CONTRAST = { play: 2, backspace: 1.8 } as const;

const SHORTCUT_LABELS = { play: "⌘↩", stop: "Esc" };
const BACKSPACE_SHORTCUT_LABELS = {
  clear: "⌘⌫",
  spokenClear: "Command+Delete",
};

function createHandlers() {
  return {
    onPlay: vi.fn(),
    onStop: vi.fn(),
  };
}

async function measureDisabledGlyphContrasts(mode: ColorMode) {
  const backspaceButton = (
    <BackspaceButton
      disabled
      shortcutLabels={BACKSPACE_SHORTCUT_LABELS}
      onPress={vi.fn()}
      onLongPress={vi.fn()}
    />
  );
  const screen = await renderInColorMode(
    <>
      {backspaceButton}
      <PlayButton
        disabled
        isPlaying={false}

        shortcutLabels={SHORTCUT_LABELS}
        {...createHandlers()}
      />
    </>,
    mode,
  );

  const play = screen.getByRole("button", { name: "Speak message" }).element();
  const backspace = screen.getByRole("button", { name: "Delete" }).element();

  const contrasts = {
    play: glyphContrast(play, document.body),
    backspace: glyphContrast(backspace, document.body),
  };
  await screen.unmount();

  return contrasts;
}

function glyphContrast(button: Element, surface: Element) {
  const surfaceColor = getComputedStyle(surface).backgroundColor;
  const { backgroundColor, color } = getComputedStyle(button);

  return contrastRatio(
    paint(surfaceColor, backgroundColor, color),
    paint(surfaceColor, backgroundColor),
  );
}

describe("PlayButton", () => {
  test.each(["light", "dark"] as const)(
    "makes Stop distinct from Speak and keeps its label readable in %s mode",
    async (mode) => {
      const props = { shortcutLabels: SHORTCUT_LABELS, ...createHandlers() };
      const screen = await renderInColorMode(
        <>
          <PlayButton {...props} isPlaying={false} />
          <PlayButton {...props} isPlaying />
        </>,
        mode,
      );
      const speak = screen
        .getByRole("button", { name: "Speak message" })
        .element();
      const stop = screen
        .getByRole("button", { name: "Stop speaking" })
        .element();

      expect(getComputedStyle(speak).borderTopLeftRadius).toBe("16px");
      expect(getComputedStyle(stop).borderTopLeftRadius).toBe("12px");
      expect(getComputedStyle(stop).backgroundColor).not.toBe(
        getComputedStyle(speak).backgroundColor,
      );
      expect(glyphContrast(stop, document.body)).toBeGreaterThanOrEqual(
        WCAG_TEXT_CONTRAST,
      );
    },
  );

  test("clicking Speak message calls onPlay while idle", async () => {
    const handlers = createHandlers();

    const screen = await renderWithProviders(
      <PlayButton
        shortcutLabels={SHORTCUT_LABELS}
        isPlaying={false}

        {...handlers}
      />,
    );

    await screen.getByRole("button", { name: "Speak message" }).click();

    expect(handlers.onPlay).toHaveBeenCalledTimes(1);
    expect(handlers.onStop).not.toHaveBeenCalled();
  });

  test("clicking Stop speaking calls onStop during playback", async () => {
    const handlers = createHandlers();

    const screen = await renderWithProviders(
      <PlayButton
        shortcutLabels={SHORTCUT_LABELS}
        isPlaying

        {...handlers}
      />,
    );

    await screen.getByRole("button", { name: "Stop speaking" }).click();

    expect(handlers.onStop).toHaveBeenCalledTimes(1);
    expect(handlers.onPlay).not.toHaveBeenCalled();
  });

  test("keeps focus and ignores activation once disabled", async () => {
    const handlers = createHandlers();
    const screen = await renderWithProviders(
      <PlayButton
        shortcutLabels={SHORTCUT_LABELS}
        isPlaying={false}

        {...handlers}
      />,
    );
    const play = screen.getByRole("button", { name: "Speak message" });
    play.element().focus();
    await expect.element(play).toHaveFocus();

    await screen.rerender(
      <PlayButton
        shortcutLabels={SHORTCUT_LABELS}
        disabled
        isPlaying={false}

        {...handlers}
      />,
    );

    await expect.element(play).toHaveAttribute("aria-disabled", "true");
    await expect.element(play).toHaveFocus();

    await userEvent.keyboard("{Enter}");

    expect(handlers.onPlay).not.toHaveBeenCalled();
  });

  test("shows the play shortcut when focused from the keyboard", async () => {
    const screen = await renderWithProviders(
      <PlayButton
        shortcutLabels={SHORTCUT_LABELS}
        isPlaying={false}

        {...createHandlers()}
      />,
    );
    const play = screen.getByRole("button", { name: "Speak message" });

    await userEvent.tab();

    const tooltip = screen.getByRole("tooltip");
    await expect.element(tooltip).toBeInTheDocument();
    expect(tooltip.element().textContent).toBe(
      "Speak message (\u2066⌘↩\u2069)",
    );
    await expect
      .element(play)
      .toHaveAttribute("aria-keyshortcuts", "Meta+Enter Control+Enter");
  });

  test("shows the stop shortcut while playing", async () => {
    const screen = await renderWithProviders(
      <PlayButton
        shortcutLabels={SHORTCUT_LABELS}
        isPlaying

        {...createHandlers()}
      />,
    );
    const stop = screen.getByRole("button", { name: "Stop speaking" });

    await userEvent.tab();

    const tooltip = screen.getByRole("tooltip");
    await expect.element(tooltip).toBeInTheDocument();
    expect(tooltip.element().textContent).toBe(
      "Stop speaking (\u2066Esc\u2069)",
    );
    await expect.element(stop).toHaveAttribute("aria-keyshortcuts", "Escape");
  });
});

describe.each([
  { width: 844, height: 390 },
  { width: 390, height: 844 },
])(
  "PlayButton with an empty message at $width × $height",
  ({ width, height }) => {
    test.each(["light", "dark"] as const)(
      "keeps disabled icon contrast in %s mode with Play at least as clear as Backspace",
      async (mode) => {
        await setTestViewport(width, height);
        const { play, backspace } = await measureDisabledGlyphContrasts(mode);

        expect(play).toBeGreaterThanOrEqual(MIN_DISABLED_CONTRAST.play);
        expect(backspace).toBeGreaterThanOrEqual(
          MIN_DISABLED_CONTRAST.backspace,
        );
        expect(play).toBeGreaterThanOrEqual(backspace);
      },
    );
  },
);
