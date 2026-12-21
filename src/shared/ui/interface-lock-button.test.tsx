import { assertDefined } from "@shared/testing/assert-defined";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { InterfaceLockButton } from "./interface-lock-button";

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
    await Promise.all(
      button
        .getAnimations({ subtree: true })
        .filter(
          (animation) =>
            animation instanceof CSSTransition &&
            animation.transitionProperty === "opacity",
        )
        .map((animation) => animation.finished),
    );
    expectFilledSegments(button, 0);
    button.click();
    await expect
      .element(button)
      .toHaveAccessibleDescription("2 more presses to unlock");
  });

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

function expectFilledSegments(button: Element, count: number) {
  const segments = Array.from(button.querySelectorAll("circle")).filter(
    (segment) => getComputedStyle(segment).opacity !== "0",
  );
  expect(segments).toHaveLength(count);
  segments.forEach((segment) => {
    const { stroke, color, strokeWidth } = getComputedStyle(segment);
    expect(stroke).toBe(color);
    expect(strokeWidth).toBe("3px");
  });
}
