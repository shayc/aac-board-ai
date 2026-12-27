import { assertDefined } from "@shared/testing/assert-defined";
import { contrastRatio, paint } from "@shared/testing/contrast";
import {
  type ColorMode,
  renderInColorMode,
} from "@shared/testing/render-in-color-mode";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { BackspaceButton } from "../message/backspace-button";
import { MessageBar } from "../message/message-bar";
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

async function measureDisabledGlyphContrasts(
  mode: ColorMode,
  compact: boolean,
) {
  const screen = await renderInColorMode(
    <>
      {compact ? (
        <MessageBar
          parts={[]}
          isWordOpen={false}
          endAction={
            <BackspaceButton
              compact
              disabled
              shortcutLabels={BACKSPACE_SHORTCUT_LABELS}
              onPress={vi.fn()}
              onLongPress={vi.fn()}
            />
          }
        />
      ) : (
        <BackspaceButton
          disabled
          shortcutLabels={BACKSPACE_SHORTCUT_LABELS}
          onPress={vi.fn()}
          onLongPress={vi.fn()}
        />
      )}
      <PlayButton
        disabled
        isPlaying={false}
        compact={compact}
        shortcutLabels={SHORTCUT_LABELS}
        {...createHandlers()}
      />
    </>,
    mode,
  );

  const play = screen.getByRole("button", { name: "Speak message" }).element();
  const backspace = screen
    .getByRole("button", { name: compact ? "Backspace" : "Delete" })
    .element();

  const bar = backspace.parentElement;
  assertDefined(bar);
  const contrasts = {
    play: glyphContrast(play, document.body),
    backspace: glyphContrast(backspace, compact ? bar : document.body),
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

describe.each([true, false])(
  "PlayButton with an empty message (compact=%s)",
  (compact) => {
    test.each(["light", "dark"] as const)(
      "keeps disabled icon contrast in %s mode with Play at least as clear as Backspace",
      async (mode) => {
        const { play, backspace } = await measureDisabledGlyphContrasts(
          mode,
          compact,
        );

        expect(play).toBeGreaterThanOrEqual(MIN_DISABLED_CONTRAST.play);
        expect(backspace).toBeGreaterThanOrEqual(
          MIN_DISABLED_CONTRAST.backspace,
        );
        expect(play).toBeGreaterThanOrEqual(backspace);
      },
    );
  },
);
