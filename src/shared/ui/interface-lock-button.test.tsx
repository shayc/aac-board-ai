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
    await expect.element(status).toHaveTextContent("2 more presses to unlock");
    expectFilledSegments(button.element(), 1);

    await button.click();
    await expect.element(status).toHaveTextContent("1 more press to unlock");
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
    vi.useFakeTimers();
    const screen = await renderWithProviders(<ControlledLock />);
    // Vitest advances fake time during Playwright clicks, even after dispatch.
    const button = screen.container.querySelector("button");
    assertDefined(button);
    button.click();
    await expect
      .element(button)
      .toHaveAccessibleDescription("2 more presses to unlock");
    await vi.advanceTimersByTimeAsync(4000);
    button.click();
    await expect
      .element(button)
      .toHaveAccessibleDescription("1 more press to unlock");
    await vi.advanceTimersByTimeAsync(4999);
    await expect
      .element(button)
      .toHaveAccessibleDescription("1 more press to unlock");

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
      .toHaveAccessibleDescription("2 more presses to unlock");
  });

  test("shows the last arc before the button looks open", async () => {
    vi.useFakeTimers();
    const screen = await renderWithProviders(<ControlledLock />);
    const button = screen.container.querySelector("button");
    assertDefined(button);
    await unlock(button);
    await vi.advanceTimersByTimeAsync(199);
    expectFilledSegments(button, 3);

    await vi.advanceTimersByTimeAsync(1);
    await expect.poll(() => button.querySelector("circle")).toBeNull();
  });

  test("ignores extra presses for half a second after unlocking, then locks", async () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const screen = await renderWithProviders(
      <ControlledLock onChange={onChange} />,
    );
    const button = screen.container.querySelector("button");
    assertDefined(button);
    await unlock(button);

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
  });

  test("shows the presses left once an attempt starts", async () => {
    const screen = await renderWithProviders(<ControlledLock />);
    const button = screen.getByRole("button");
    expect(isTrackVisible(button.element())).toBe(false);

    await button.click();
    await expect.poll(() => isTrackVisible(button.element())).toBe(true);
    expectFilledSegments(button.element(), 1);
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
    vi.useFakeTimers();
    const screen = await renderWithProviders(<ControlledLock />);
    const button = screen.getByRole("button");
    await button.click();
    await button.click();
    vi.setSystemTime(Date.now() + 5000);
    await button.click();
    await expect
      .element(button)
      .toHaveAccessibleDescription("2 more presses to unlock");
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
      .toHaveAccessibleDescription("2 more presses to unlock");
  });

  test("counts held Enter once and accepts separate keyboard presses", async () => {
    const screen = await renderWithProviders(<ControlledLock />);
    const button = screen.getByRole("button");
    const tooltip = screen.getByRole("tooltip");
    await button.unhover();
    await userEvent.tab();
    await expect.element(tooltip).toHaveTextContent("Press 3 times to unlock");
    await userEvent.keyboard("{Enter>4/}");
    await expect.element(tooltip).toHaveTextContent("2 more presses to unlock");
    await expect
      .element(button)
      .toHaveAccessibleDescription("2 more presses to unlock");
    await userEvent.keyboard(" ");
    await expect.element(tooltip).toHaveTextContent("1 more press to unlock");
    await expect
      .element(button)
      .toHaveAccessibleDescription("1 more press to unlock");
    await userEvent.keyboard("{Enter}");
    await expect.element(tooltip).toHaveTextContent("Unlocked. Press to lock.");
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

async function unlock(button: HTMLButtonElement) {
  const descriptions = [
    "2 more presses to unlock",
    "1 more press to unlock",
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
