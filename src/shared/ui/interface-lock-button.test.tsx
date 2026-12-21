import { assertDefined } from "@shared/testing/assert-defined";
import {
  contrastRatio,
  paint,
  WCAG_NON_TEXT_CONTRAST,
  WCAG_TEXT_CONTRAST,
} from "@shared/testing/contrast";
import { renderInColorMode } from "@shared/testing/render-in-color-mode";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { InterfaceLockButton } from "./interface-lock-button";

describe("InterfaceLockButton", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("fills one segment per press and unlocks on the third", async () => {
    const screen = await renderWithProviders(<ControlledLock />);
    const button = screen.getByRole("button");
    const status = screen.getByRole("status");
    await expect.element(button).toHaveAccessibleName("Unlock interface");
    await expect
      .element(button)
      .toHaveAccessibleDescription("Press 3 times to unlock");
    expectFilledSegments(button.element(), 0);

    await button.click();
    await expect.element(status).toHaveTextContent("2 more to unlock");
    expectFilledSegments(button.element(), 1);

    await button.click();
    await expect.element(status).toHaveTextContent("1 more to unlock");
    expectFilledSegments(button.element(), 2);

    await button.click();
    await expect.element(button).toHaveAccessibleName("Lock interface");
    await expect.element(status).toHaveTextContent("Unlocked. Press to lock.");
    await expect.element(button).toHaveStyle({
      backgroundColor: "#a34a08",
      color: "#fff",
    });
    expectFilledSegments(button.element(), 0);
  });

  test("clears partial progress five seconds after the most recent press", async () => {
    const button = await renderTimedLock();
    button.click();
    await expect
      .element(button)
      .toHaveAccessibleDescription("2 more to unlock");
    await vi.advanceTimersByTimeAsync(4000);
    button.click();
    await expect
      .element(button)
      .toHaveAccessibleDescription("1 more to unlock");
    await vi.advanceTimersByTimeAsync(4999);
    await expect
      .element(button)
      .toHaveAccessibleDescription("1 more to unlock");

    await vi.advanceTimersByTimeAsync(1);
    await expect
      .element(button)
      .toHaveAccessibleDescription("Press 3 times to unlock");
    await finishAnimations(button);
    expectFilledSegments(button, 0);
    expect(isTrackVisible(button)).toBe(false);
    button.click();
    await expect
      .element(button)
      .toHaveAccessibleDescription("2 more to unlock");
  });

  test("shows the last arc before the button looks open", async () => {
    const button = await renderTimedLock();
    await unlock(button);
    await vi.advanceTimersByTimeAsync(199);
    expectFilledSegments(button, 3);

    await vi.advanceTimersByTimeAsync(1);
    await expect.poll(() => button.querySelector("circle")).toBeNull();
  });

  test.each([0, -60_000, 60_000])(
    "ignores extra presses for 500 ms after unlocking with a %i ms clock change",
    async (clockChange) => {
      const onChange = vi.fn();
      const button = await renderTimedLock(onChange);
      await unlock(button);

      vi.setSystemTime(Date.now() + clockChange);
      button.click();
      await vi.advanceTimersByTimeAsync(499);
      button.click();
      expect(onChange.mock.calls).toEqual([[false]]);

      await vi.advanceTimersByTimeAsync(1);
      button.click();
      expect(onChange.mock.calls).toEqual([[false], [true]]);
      await expect
        .element(button)
        .toHaveAccessibleDescription("Press 3 times to unlock");
      expectFilledSegments(button, 0);
    },
  );

  test("shows the presses left once an attempt starts", async () => {
    const screen = await renderWithProviders(<ControlledLock />);
    const button = screen.getByRole("button");
    expect(isTrackVisible(button.element())).toBe(false);

    await button.click();
    await expect.poll(() => isTrackVisible(button.element())).toBe(true);
    expectFilledSegments(button.element(), 1);
  });

  test("keeps the ring around the lock at 200% text size", async () => {
    const screen = await renderWithProviders(
      <>
        <style>{"html { font-size: 200%; }"}</style>
        <ControlledLock />
      </>,
    );
    const button = screen.getByRole("button");
    await button.click();

    const element = button.element();
    const [icon, ring] = element.querySelectorAll(":scope > svg");
    assertDefined(icon);
    assertDefined(ring);
    const iconSize = icon.getBoundingClientRect().width;
    const ringSize = ring.getBoundingClientRect().width;
    expect(iconSize).toBe(48);
    expect(ringSize).toBe(iconSize * 2);
    expect(ringSize).toBe(element.getBoundingClientRect().width);
  });

  test.each(["light", "dark"] as const)(
    "keeps progress and the unlocked state legible in %s mode",
    async (mode) => {
      const screen = await renderInColorMode(<ControlledLock />, mode);
      const button = screen.getByRole("button", { name: "Unlock interface" });
      const element = button.element();
      const pageColor = getComputedStyle(document.body).backgroundColor;

      await button.click();
      await expect.poll(() => isTrackVisible(element)).toBe(true);
      await finishAnimations(element);
      const lockedColor = getComputedStyle(element).backgroundColor;
      const lockedGround = paint(pageColor, lockedColor);
      for (const arc of ["[data-track]", "[data-filled]"]) {
        const circle = element.querySelector(arc);
        assertDefined(circle);
        const arcColor = getComputedStyle(circle).stroke;
        expect(
          contrastRatio(paint(pageColor, lockedColor, arcColor), lockedGround),
          arc,
        ).toBeGreaterThan(WCAG_NON_TEXT_CONTRAST);
      }

      await button.click();
      await button.click();
      await expect.poll(() => element.querySelector("circle")).toBeNull();
      await finishAnimations(element);
      const { backgroundColor, color } = getComputedStyle(element);
      const unlockedGround = paint(pageColor, backgroundColor);
      expect(
        contrastRatio(paint(pageColor, backgroundColor, color), unlockedGround),
      ).toBeGreaterThan(WCAG_TEXT_CONTRAST);
      expect(contrastRatio(unlockedGround, paint(pageColor))).toBeGreaterThan(
        WCAG_NON_TEXT_CONTRAST,
      );
    },
  );

  test("ignores expired presses even if the timer has not run yet", async () => {
    // Advance elapsed time without running the pending reset callback.
    vi.useFakeTimers({ toFake: ["performance"] });
    const screen = await renderWithProviders(<ControlledLock />);
    const button = screen.getByRole("button");
    await button.click();
    await button.click();
    vi.advanceTimersByTime(5000);
    await button.click();
    await expect
      .element(button)
      .toHaveAccessibleDescription("2 more to unlock");
  });

  test("discards partial progress when the parent unlocks the interface", async () => {
    const onChange = vi.fn();
    const screen = await renderWithProviders(
      <InterfaceLockButton isLocked onChange={onChange} />,
    );
    const button = screen.getByRole("button");
    await button.click();
    await button.click();
    await screen.rerender(
      <InterfaceLockButton isLocked={false} onChange={onChange} />,
    );
    await screen.rerender(<InterfaceLockButton isLocked onChange={onChange} />);
    await button.click();

    expect(onChange).not.toHaveBeenCalled();
    await expect
      .element(button)
      .toHaveAccessibleDescription("2 more to unlock");
  });

  test("counts held Enter once and accepts separate keyboard presses", async () => {
    const screen = await renderWithProviders(<ControlledLock />);
    const button = screen.getByRole("button");
    const tooltip = screen.getByRole("tooltip");
    await button.unhover();
    await userEvent.tab();
    await expect.element(tooltip).toHaveTextContent("Press 3 times to unlock");
    await userEvent.keyboard("{Enter>4/}");
    await expect.element(tooltip).toHaveTextContent("2 more to unlock");
    await expect
      .element(button)
      .toHaveAccessibleDescription("2 more to unlock");
    await userEvent.keyboard(" ");
    await expect.element(tooltip).toHaveTextContent("1 more to unlock");
    await expect
      .element(button)
      .toHaveAccessibleDescription("1 more to unlock");
    await userEvent.keyboard("{Enter}");
    await expect.element(tooltip).toHaveTextContent("Lock interface");
    await expect
      .element(button)
      .toHaveAccessibleDescription("Unlocked. Press to lock.");
    await expect.element(button).toHaveAccessibleName("Lock interface");
    await userEvent.keyboard("{Escape}");
    await expect.element(tooltip).not.toBeInTheDocument();
    await expect.element(button).toHaveFocus();
  });
});

function ControlledLock({
  onChange,
}: {
  onChange?: (isLocked: boolean) => void;
}) {
  const [isLocked, setIsLocked] = useState(true);

  function handleChange(nextIsLocked: boolean) {
    setIsLocked(nextIsLocked);
    onChange?.(nextIsLocked);
  }

  return <InterfaceLockButton isLocked={isLocked} onChange={handleChange} />;
}

async function renderTimedLock(onChange?: (isLocked: boolean) => void) {
  vi.useFakeTimers();
  const screen = await renderWithProviders(
    <ControlledLock onChange={onChange} />,
  );
  // Vitest advances fake time during Playwright clicks, even after dispatch.
  const button = screen.container.querySelector("button");
  assertDefined(button);
  return button;
}

async function unlock(button: HTMLButtonElement) {
  const descriptions = [
    "2 more to unlock",
    "1 more to unlock",
    "Unlocked. Press to lock.",
  ];

  for (const description of descriptions) {
    button.click();
    await expect.element(button).toHaveAccessibleDescription(description);
  }
}

async function finishAnimations(button: Element) {
  await Promise.all(
    button
      .getAnimations({ subtree: true })
      .map((animation) => animation.finished),
  );
}

function isTrackVisible(button: Element) {
  const track = button.querySelector("[data-track]");

  return track !== null && getComputedStyle(track).opacity === "1";
}

function expectFilledSegments(button: Element, count: number) {
  const segments = Array.from(
    button.querySelectorAll("circle:not([data-track])"),
  ).filter((segment) => getComputedStyle(segment).opacity !== "0");
  expect(segments).toHaveLength(count);
  segments.forEach((segment) => {
    const { stroke, color, strokeWidth } = getComputedStyle(segment);
    expect(stroke).toBe(color);
    expect(strokeWidth).toBe("3px");
  });
}
