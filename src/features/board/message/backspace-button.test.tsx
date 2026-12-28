import { assertDefined } from "@shared/testing/assert-defined";
import {
  contrastRatio,
  paint,
  type Rgb,
  WCAG_TEXT_CONTRAST,
} from "@shared/testing/contrast";
import {
  type ColorMode,
  renderInColorMode,
} from "@shared/testing/render-in-color-mode";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { setTestViewport } from "@shared/testing/viewport";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { BackspaceButton } from "./backspace-button";
import { MessageBar } from "./message-bar";

const SHORTCUT_LABELS = { clear: "⌘⌫", spokenClear: "Command+Delete" };
const TRANSPARENT = "rgba(0, 0, 0, 0)";

function createHandlers() {
  return {
    onPress: vi.fn(),
    onLongPress: vi.fn(),
  };
}

function longPress(element: Element) {
  pressDown(element);
  vi.advanceTimersByTime(700);
  element.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
}

// React Aria needs nonzero mouse pressure to start its long-press timer.
function pressDown(element: Element) {
  element.dispatchEvent(
    new PointerEvent("pointerdown", {
      bubbles: true,
      button: 0,
      pointerType: "mouse",
      pressure: 0.5,
    }),
  );
}

// Clearing the message disables backspace while the pointer is still down.
function ClearableBackspace() {
  const [isCleared, setIsCleared] = useState(false);

  return (
    <BackspaceButton
      shortcutLabels={SHORTCUT_LABELS}
      disabled={isCleared}
      onPress={() => {}}
      onLongPress={() => setIsCleared(true)}
    />
  );
}

function barWithBackspace(disabled: boolean) {
  return (
    <MessageBar
      parts={[]}
      isWordOpen={false}
      endAction={
        <BackspaceButton
          compact
          shortcutLabels={SHORTCUT_LABELS}
          {...createHandlers()}
          disabled={disabled}
        />
      }
    />
  );
}

// The icon is measured against the button's fill over the bar.
async function measureContrast(mode: ColorMode, disabled: boolean) {
  const screen = await renderInColorMode(barWithBackspace(disabled), mode);

  const button = screen.getByRole("button", { name: "Backspace" }).element();

  const bar = button.parentElement;
  assertDefined(bar);
  const barColor = getComputedStyle(bar).backgroundColor;
  const fillColor = getComputedStyle(button).backgroundColor;
  const iconColor = getComputedStyle(button).color;
  await screen.unmount();

  const ground = paint(barColor, fillColor);

  return contrastRatio(paint(barColor, fillColor, iconColor), ground);
}

function brightness([red, green, blue]: Rgb) {
  return red + green + blue;
}

describe("BackspaceButton", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  test("clicking Backspace calls only onPress", async () => {
    const handlers = createHandlers();

    const screen = await renderWithProviders(
      <BackspaceButton shortcutLabels={SHORTCUT_LABELS} {...handlers} />,
    );

    const button = screen.getByRole("button", { name: "Delete" });
    await button.click();

    expect(handlers.onPress).toHaveBeenCalledTimes(1);
    expect(handlers.onLongPress).not.toHaveBeenCalled();
  });

  test("holding Backspace calls only onLongPress", async () => {
    const handlers = createHandlers();

    const screen = await renderWithProviders(
      <BackspaceButton shortcutLabels={SHORTCUT_LABELS} {...handlers} />,
    );

    const button = screen.getByRole("button", { name: "Delete" });
    longPress(button.element());

    expect(handlers.onLongPress).toHaveBeenCalledTimes(1);
    expect(handlers.onPress).not.toHaveBeenCalled();
  });

  test("clears at 600 ms, disabling the control before release", async () => {
    const screen = await renderWithProviders(<ClearableBackspace />);
    const button = screen.getByRole("button", { name: "Delete" });
    pressDown(button.element());
    await vi.advanceTimersByTimeAsync(599);
    await expect.element(button).not.toHaveAttribute("aria-disabled");
    await vi.advanceTimersByTimeAsync(1);
    await expect.element(button).toHaveAttribute("aria-disabled", "true");
    button
      .element()
      .dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
  });

  test("canceling a hold keeps the message intact", async () => {
    const handlers = createHandlers();
    const screen = await renderWithProviders(
      <BackspaceButton shortcutLabels={SHORTCUT_LABELS} {...handlers} />,
    );
    const button = screen.getByRole("button", { name: "Delete" }).element();
    pressDown(button);
    button.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true }));
    vi.advanceTimersByTime(700);
    expect(handlers.onLongPress).not.toHaveBeenCalled();
    expect(handlers.onPress).not.toHaveBeenCalled();
  });

  test("stays focusable and ignores presses while disabled", async () => {
    const handlers = createHandlers();

    const screen = await renderWithProviders(
      <BackspaceButton
        shortcutLabels={SHORTCUT_LABELS}
        {...handlers}
        disabled
      />,
    );

    const button = screen.getByRole("button", { name: "Delete" });
    await expect.element(button).toHaveAttribute("aria-disabled", "true");

    button.element().focus();
    await expect.element(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    longPress(button.element());

    expect(handlers.onPress).not.toHaveBeenCalled();
    expect(handlers.onLongPress).not.toHaveBeenCalled();
  });

  test.each([
    { direction: "rtl", transform: "matrix(-1, 0, 0, 1, 0, 0)" },
    { direction: "ltr", transform: "none" },
  ] as const)(
    "points the backspace icon toward the reading start in $direction",
    async ({ direction, transform }) => {
      const screen = await renderWithProviders(
        <div dir={direction}>
          <BackspaceButton
            shortcutLabels={SHORTCUT_LABELS}
            {...createHandlers()}
          />
        </div>,
      );
      const icon = screen
        .getByRole("button", { name: "Delete" })
        .element()
        .querySelector("svg");
      assertDefined(icon);

      expect(getComputedStyle(icon).transform).toBe(transform);
    },
  );
});

describe("BackspaceButton shortcut hints", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("shows the clear shortcut when focused from the keyboard", async () => {
    const screen = await renderWithProviders(
      <BackspaceButton
        shortcutLabels={SHORTCUT_LABELS}
        {...createHandlers()}
      />,
    );

    await userEvent.tab();

    const tooltip = screen.getByRole("tooltip");
    await expect.element(tooltip).toBeInTheDocument();
    expect(tooltip.element().textContent).toBe(
      "Clear message (\u2066⌘⌫\u2069)",
    );
  });

  test("keeps the shortcut tooltip closed on hover", async () => {
    vi.useFakeTimers();
    const screen = await renderWithProviders(
      <BackspaceButton
        shortcutLabels={SHORTCUT_LABELS}
        {...createHandlers()}
      />,
    );
    const button = screen.getByRole("button", { name: "Delete" });

    await button.hover();
    await vi.advanceTimersByTimeAsync(1000);

    expect(screen.getByRole("tooltip").query()).toBeNull();

    await userEvent.tab();
    await vi.advanceTimersByTimeAsync(1000);

    await expect.element(screen.getByRole("tooltip")).toBeInTheDocument();
  });

  test("describes the clear shortcut and exposes Backspace as the button key", async () => {
    const screen = await renderWithProviders(
      <BackspaceButton
        shortcutLabels={SHORTCUT_LABELS}
        {...createHandlers()}
      />,
    );
    const button = screen.getByRole("button", { name: "Delete" });

    await expect
      .element(button)
      .toHaveAccessibleDescription(
        "Hold, or press Command+Delete, to clear the message.",
      );
    await expect
      .element(button)
      .toHaveAttribute("aria-keyshortcuts", "Backspace");
  });
});

describe("BackspaceButton colors", () => {
  test.each(["light", "dark"] as const)(
    "draws the icon in %s mode with text-level contrast",
    async (mode) => {
      const icon = await measureContrast(mode, false);

      expect(icon).toBeGreaterThan(WCAG_TEXT_CONTRAST);
    },
  );

  test("keeps the disabled icon in dark mode at least as visible as in light mode", async () => {
    const light = await measureContrast("light", true);
    const dark = await measureContrast("dark", true);

    expect(dark).toBeGreaterThanOrEqual(light);
  });
});

describe("BackspaceButton in the message bar", () => {
  test("shows the press overlay while Space is held and removes it on release", async () => {
    const screen = await renderWithProviders(barWithBackspace(false));
    const button = screen.getByRole("button", { name: "Backspace" }).element();
    const overlayOpacity = () =>
      Number(getComputedStyle(button, "::before").opacity);

    button.focus();
    await userEvent.keyboard("[Space>]");
    await expect.poll(overlayOpacity).toBeGreaterThan(0);

    await userEvent.keyboard("[/Space]");
    await expect.poll(overlayOpacity).toBe(0);
  });

  test("keeps its fill while disabled and darkens it under the pointer", async () => {
    const screen = await renderWithProviders(barWithBackspace(false));
    const button = screen.getByRole("button", { name: "Backspace" });
    const readFill = () => getComputedStyle(button.element()).backgroundColor;
    const bar = button.element().parentElement;
    assertDefined(bar);
    const barColor = getComputedStyle(bar).backgroundColor;
    const readShade = () => brightness(paint(barColor, readFill()));

    await screen.getByRole("list", { name: "Message" }).hover();
    await expect.poll(readFill).not.toBe(TRANSPARENT);
    const restFill = readFill();
    const restShade = readShade();

    await screen.rerender(barWithBackspace(true));

    await expect.poll(readFill).toBe(restFill);

    await screen.rerender(barWithBackspace(false));
    await button.hover();

    await expect.poll(readShade).toBeLessThan(restShade);
  });

  test("keeps its touch target evenly inset in the bar's end", async () => {
    await setTestViewport(844, 390);
    const screen = await renderWithProviders(barWithBackspace(false));
    const button = screen.getByRole("button", { name: "Backspace" }).element();
    const bar = button.parentElement;
    assertDefined(bar);

    const target = button.getBoundingClientRect();
    const barEdges = bar.getBoundingClientRect();
    const gap = target.top - barEdges.top;

    expect(target.width).toBe(64);
    expect(gap).toBe(8);
    expect(barEdges.bottom - target.bottom).toBeCloseTo(gap, 0);
    expect(barEdges.right - target.right).toBeCloseTo(gap, 0);
  });
});
