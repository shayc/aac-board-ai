import { setCommunicationLanguage } from "@shared/language/language-store";
import { assertDefined } from "@shared/testing/assert-defined";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { setTestViewport } from "@shared/testing/viewport";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ProfileMenu } from "./profile-menu";

async function renderProfileMenu() {
  const onOpenSettings = vi.fn();
  const screen = await renderWithProviders(
    <div style={{ display: "flex", justifyContent: "flex-end", padding: 16 }}>
      <ProfileMenu onOpenSettings={onOpenSettings} />
    </div>,
  );

  return { screen, onOpenSettings };
}

describe("ProfileMenu", () => {
  test("opens Settings from the menu by keyboard", async () => {
    const { screen, onOpenSettings } = await renderProfileMenu();
    const button = screen.getByRole("button", { name: "Profile & settings" });
    button.element().focus();

    await userEvent.keyboard("{Enter}");
    const settings = screen.getByRole("menuitem", { name: "Settings" });
    await expect.element(settings).toHaveFocus();
    expect(onOpenSettings).not.toHaveBeenCalled();

    await userEvent.keyboard("{Enter}");

    expect(onOpenSettings).toHaveBeenCalledOnce();
    await expect.element(screen.getByRole("menu")).not.toBeInTheDocument();
  });

  test("returns focus to the button on Escape without opening Settings", async () => {
    const { screen, onOpenSettings } = await renderProfileMenu();
    const button = screen.getByRole("button", { name: "Profile & settings" });
    const buttonElement = button.element();
    await button.click();
    await expect.element(screen.getByRole("menu")).toBeVisible();
    expect(buttonElement).toHaveAttribute("aria-expanded", "true");

    await userEvent.keyboard("{Escape}");

    await expect.element(button).toHaveFocus();
    await expect.element(button).not.toHaveAttribute("aria-expanded");
    expect(onOpenSettings).not.toHaveBeenCalled();
  });

  test.each([
    { direction: "ltr", language: "en", edge: "right" },
    { direction: "rtl", language: "he", edge: "left" },
  ] as const)(
    "aligns the menu with the button's $edge edge in $direction",
    async ({ language, edge }) => {
      await setTestViewport(1024, 768);
      setCommunicationLanguage(language);
      const { screen } = await renderProfileMenu();
      const button = screen.getByRole("button");
      const buttonEdge = button.element().getBoundingClientRect()[edge];

      await button.click();

      await expect
        .poll(
          () =>
            screen.getByRole("menu").element().getBoundingClientRect()[edge],
        )
        .toBeCloseTo(buttonEdge, 0);
    },
  );

  test("keeps a full-size target on wide screens", async () => {
    await setTestViewport(1024, 768);
    const { screen } = await renderProfileMenu();
    await screen.getByRole("button").click();
    const settings = screen.getByRole("menuitem", { name: "Settings" });

    await expect
      .poll(() => settings.element().getBoundingClientRect().height)
      .toBeGreaterThanOrEqual(48);
  });

  test("axe checks pass with the menu open", async () => {
    const { screen } = await renderProfileMenu();
    const button = screen.getByRole("button").element();
    await screen.getByRole("button").click();
    await expect.element(screen.getByRole("menu")).toBeVisible();

    // Check from the menu's root so that axe waits for the opening animation.
    const menuRoot = document.getElementById(
      button.getAttribute("aria-controls") ?? "",
    );
    assertDefined(menuRoot);
    await expectNoA11yViolations(menuRoot);
  });
});
