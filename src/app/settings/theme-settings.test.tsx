import Button from "@mui/material/Button";
import { setCommunicationLanguage } from "@shared/language/language-store";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { ThemeSettings } from "./theme-settings";

describe("ThemeSettings", () => {
  test("axe checks pass for selected theme controls", async () => {
    const screen = await renderWithProviders(<ThemeSettings />);
    const darkButton = screen.getByRole("button", { name: "Dark" });

    await darkButton.click();
    await expect.element(darkButton).toHaveAttribute("aria-pressed", "true");

    await expectNoA11yViolations(screen.container);
  });

  test("moves left from System to Light in RTL and selects with Space", async () => {
    setCommunicationLanguage("he");
    const screen = await renderWithProviders(<ThemeSettings />);
    const system = screen.getByRole("button", { name: "לפי המערכת" });
    const light = screen.getByRole("button", { name: "בהיר" });

    system.element().focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(light).toHaveFocus();
    await expect.element(system).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard(" ");
    await expect.element(light).toHaveAttribute("aria-pressed", "true");
  });

  test("keeps repeated theme controls synchronized", async () => {
    const screen = await renderWithProviders(
      <>
        <ThemeSettings />
        <ThemeSettings />
      </>,
    );

    const themeGroups = screen.getByRole("group", { name: "Theme" });
    const groups = themeGroups.all();
    const firstDarkButton = themeGroups
      .first()
      .getByRole("button", { name: "Dark" });
    expect(groups).toHaveLength(2);
    expect(
      new Set(
        groups.map((group) => group.element().getAttribute("aria-labelledby")),
      ).size,
    ).toBe(2);

    for (const group of groups) {
      await expect
        .element(group.getByRole("button", { name: "System" }))
        .toHaveAttribute("aria-pressed", "true");
      await expect
        .element(group.getByRole("button", { name: "Light" }))
        .toHaveAttribute("aria-pressed", "false");
    }

    await firstDarkButton.click();

    for (const group of groups) {
      await expect
        .element(group.getByRole("button", { name: "Dark" }))
        .toHaveAttribute("aria-pressed", "true");
    }

    await expect
      .element(firstDarkButton.getByTestId("CheckIcon"))
      .toBeInTheDocument();
    await expect
      .element(
        themeGroups
          .first()
          .getByRole("button", { name: "System" })
          .getByTestId("CheckIcon"),
      )
      .not.toBeInTheDocument();

    await firstDarkButton.click();

    await expect
      .element(firstDarkButton)
      .toHaveAttribute("aria-pressed", "true");
  });

  test("selects Dark without animating another button", async () => {
    const screen = await renderWithProviders(
      <>
        <ThemeSettings />
        <Button variant="contained">Untouched</Button>
      </>,
    );
    const darkButton = screen.getByRole("button", { name: "Dark" });
    const untouchedButton = screen
      .getByRole("button", { name: "Untouched" })
      .element();

    await darkButton.click();

    await expect.element(darkButton).toHaveAttribute("aria-pressed", "true");
    expect(untouchedButton.getAnimations()).toHaveLength(0);
  });
});
