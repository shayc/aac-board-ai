import { buttonClasses } from "@mui/material/Button";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { FocusableButton } from "./focusable-button";

describe("FocusableButton", () => {
  test("keeps the caller's class when the button is enabled", async () => {
    const screen = await renderWithProviders(
      <FocusableButton className="custom-control">Go home</FocusableButton>,
    );

    const button = screen.getByRole("button", { name: "Go home" });

    await expect.element(button).toHaveClass("custom-control");
    await expect.element(button).not.toHaveClass(buttonClasses.disabled);
  });

  test("preserves the caller's class when the button is disabled", async () => {
    const screen = await renderWithProviders(
      <FocusableButton className="custom-control" disabled>
        Go home
      </FocusableButton>,
    );

    const button = screen.getByRole("button", { name: "Go home" });

    await expect
      .element(button)
      .toHaveClass("custom-control", buttonClasses.disabled);
  });

  test("skips disabled controls in both directions until they become available", async () => {
    function controls(disabled: boolean) {
      return (
        <>
          <FocusableButton>Back</FocusableButton>
          <FocusableButton disabled={disabled}>Go home</FocusableButton>
          <FocusableButton>Speak</FocusableButton>
        </>
      );
    }

    const screen = await renderWithProviders(controls(true));
    const back = screen.getByRole("button", { name: "Back" });
    back.element().focus();
    await userEvent.tab();
    await expect
      .element(screen.getByRole("button", { name: "Speak" }))
      .toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(back).toHaveFocus();

    await screen.rerender(controls(false));
    await userEvent.tab();
    await expect
      .element(screen.getByRole("button", { name: "Go home" }))
      .toHaveFocus();
  });

  test("keeps focus but stops activating when disabled", async () => {
    const onClick = vi.fn();
    const screen = await renderWithProviders(
      <FocusableButton onClick={onClick}>Go home</FocusableButton>,
    );
    const button = screen.getByRole("button", { name: "Go home" });

    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    await screen.rerender(
      <FocusableButton disabled onClick={onClick}>
        Go home
      </FocusableButton>,
    );
    await expect.element(button).toHaveAttribute("aria-disabled", "true");
    await expect.element(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("[Space>]");
    const opacity = getComputedStyle(button.element(), "::before").opacity;
    await userEvent.keyboard("[/Space]");

    expect(opacity).toBe("0");
    expect(onClick).not.toHaveBeenCalled();
  });
});
