import { buttonClasses } from "@mui/material/Button";
import {
  type ColorMode,
  renderInColorMode,
} from "@shared/testing/render-in-color-mode";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { describe, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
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
    const screen = await render(
      <BoardControlButton className="custom-control">
        Go home
      </BoardControlButton>,
    );

    const button = screen.getByRole("button", { name: "Go home" });

    await expect.element(button).toHaveClass("custom-control");
    await expect.element(button).not.toHaveClass(buttonClasses.disabled);
  });

  test("applies a caller's sx array without losing its own width", async () => {
    const screen = await render(
      <BoardControlButton
        sx={[{ mt: 1 }, (theme) => ({ mb: theme.spacing(2) })]}
      >
        Go home
      </BoardControlButton>,
    );

    const button = screen.getByRole("button", { name: "Go home" });

    await expect.element(button).toHaveStyle({
      width: "80px",
      marginTop: "8px",
      marginBottom: "16px",
    });
  });

  test("preserves the caller's class when the button is disabled", async () => {
    const screen = await render(
      <BoardControlButton className="custom-control" disabled>
        Go home
      </BoardControlButton>,
    );

    const button = screen.getByRole("button", { name: "Go home" });

    await expect
      .element(button)
      .toHaveClass("custom-control", buttonClasses.disabled);
  });

  test("stays focusable but inert while disabled", async () => {
    const onClick = vi.fn();
    const screen = await renderWithProviders(
      <BoardControlButton disabled onClick={onClick}>
        Go home
      </BoardControlButton>,
    );
    const button = screen.getByRole("button", { name: "Go home" });

    await expect.element(button).toHaveAttribute("aria-disabled", "true");

    await userEvent.tab();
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
