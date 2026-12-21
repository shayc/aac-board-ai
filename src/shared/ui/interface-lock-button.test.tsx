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
import { cdp, server, userEvent } from "vitest/browser";
import { InterfaceLockButton } from "./interface-lock-button";

// Vitest leaves the session untyped unless Playwright's Node types are loaded.
interface ChromiumSession {
  send: (method: string, params: object) => Promise<unknown>;
}

describe("InterfaceLockButton", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("fills one segment per press, unlocks on the third and locks on the next", async () => {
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

    await button.click();
    await expect.element(button).toHaveAccessibleName("Unlock interface");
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

  test("holds the last arc and ignores a fourth press until it finishes", async () => {
    vi.useFakeTimers();
    const screen = await renderWithProviders(<ControlledLock />);
    const button = screen.container.querySelector("button");
    assertDefined(button);
    await unlock(button);
    expectFilledSegments(button, 3);

    button.click();
    await vi.advanceTimersByTimeAsync(199);
    await expect.element(button).toHaveAccessibleName("Lock interface");
    expectFilledSegments(button, 3);

    await vi.advanceTimersByTimeAsync(1);
    await expect.poll(() => button.querySelector("circle")).toBeNull();
    await expect.element(button).toHaveAccessibleName("Lock interface");

    button.click();
    await expect.element(button).toHaveAccessibleName("Unlock interface");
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

  // Only Chromium can emulate the preference from inside a test.
  test.runIf(server.browser === "chromium")(
    "skips the animations when reduced motion is preferred",
    async () => {
      await emulateReducedMotion("reduce");
      try {
        vi.useFakeTimers();
        const screen = await renderWithProviders(<ControlledLock />);
        const button = screen.container.querySelector("button");
        assertDefined(button);
        button.click();
        await expect
          .element(button)
          .toHaveAccessibleDescription("2 more presses to unlock");
        expectFilledSegments(button, 1);
        expect(button.getAnimations({ subtree: true })).toHaveLength(0);

        button.click();
        await expect
          .element(button)
          .toHaveAccessibleDescription("1 more press to unlock");
        button.click();
        await expect.element(button).toHaveAccessibleName("Lock interface");
        expect(button.querySelector("circle")).toBeNull();
        expect(button.getAnimations({ subtree: true })).toHaveLength(0);
      } finally {
        await emulateReducedMotion("");
      }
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
    await expect.element(tooltip).toHaveTextContent("2 more to unlock");
    await expect
      .element(button)
      .toHaveAccessibleDescription("2 more presses to unlock");
    await userEvent.keyboard(" ");
    await expect.element(tooltip).toHaveTextContent("1 more to unlock");
    await expect
      .element(button)
      .toHaveAccessibleDescription("1 more press to unlock");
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

function ControlledLock() {
  const [isLocked, setIsLocked] = useState(true);
  return <InterfaceLockButton isLocked={isLocked} onChange={setIsLocked} />;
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

function emulateReducedMotion(value: "reduce" | "") {
  return (cdp() as ChromiumSession).send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value }],
  });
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
