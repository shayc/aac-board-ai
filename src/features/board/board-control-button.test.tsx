import {
  type ColorMode,
  renderInColorMode,
} from "@shared/testing/render-in-color-mode";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { describe, expect, test } from "vitest";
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
