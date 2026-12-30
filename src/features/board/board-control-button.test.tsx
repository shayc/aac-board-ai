import { buttonClasses } from "@mui/material/Button";
import {
  type ColorMode,
  renderInColorMode,
} from "@shared/testing/render-in-color-mode";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { BoardControlButton } from "./board-control-button";

const TRANSPARENT = "rgba(0, 0, 0, 0)";

async function measureFill(
  primary: boolean,
  mode: ColorMode,
  disabled: boolean,
) {
  const screen = await renderInColorMode(
    <BoardControlButton
      label="Home"
      variant={primary ? "contained" : "text"}
      color={primary ? "primary" : "inherit"}
      disabled={disabled}
    />,
    mode,
  );

  const button = screen.getByRole("button", { name: "Home" }).element();
  const fill = getComputedStyle(button).backgroundColor;
  await screen.unmount();

  return fill;
}

describe("BoardControlButton", () => {
  test("keeps the caller's class when the button is enabled", async () => {
    const screen = await renderWithProviders(
      <BoardControlButton className="custom-control" label="Go home" />,
    );

    const button = screen.getByRole("button", { name: "Go home" });

    await expect.element(button).toHaveClass("custom-control");
    await expect.element(button).not.toHaveClass(buttonClasses.disabled);
  });

  test("applies a caller's sx array without losing its own height", async () => {
    const screen = await renderWithProviders(
      <BoardControlButton
        label="Go home"
        sx={[{ mt: 1 }, (theme) => ({ mb: theme.spacing(2) })]}
      />,
    );

    const button = screen.getByRole("button", { name: "Go home" });

    await expect.element(button).toHaveStyle({
      height: "56px",
      marginTop: "8px",
      marginBottom: "16px",
    });
  });

  test("preserves the caller's class when the button is disabled", async () => {
    const screen = await renderWithProviders(
      <BoardControlButton
        className="custom-control"
        disabled
        label="Go home"
      />,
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
          <BoardControlButton label="Back" />
          <BoardControlButton label="Go home" disabled={disabled} />
          <BoardControlButton label="Speak" />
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
      <BoardControlButton onClick={onClick} label="Go home" />,
    );
    const button = screen.getByRole("button", { name: "Go home" });

    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    await screen.rerender(
      <BoardControlButton disabled onClick={onClick} label="Go home" />,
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

describe("BoardControlButton actions", () => {
  test.each([
    { mode: "light", disabled: false },
    { mode: "light", disabled: true },
    { mode: "dark", disabled: false },
    { mode: "dark", disabled: true },
  ] as const)(
    "distinguishes primary and secondary actions in $mode mode (disabled=$disabled)",
    async ({ mode, disabled }) => {
      const primary = await measureFill(true, mode, disabled);
      const secondary = await measureFill(false, mode, disabled);

      expect(primary).not.toBe(TRANSPARENT);
      expect(secondary).toBe(TRANSPARENT);
    },
  );
});
