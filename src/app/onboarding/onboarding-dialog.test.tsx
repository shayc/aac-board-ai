import { locales } from "@paraglide/runtime";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { stubRewriter } from "@shared/testing/stub-built-in-ai";
import { setTestViewport } from "@shared/testing/viewport";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { OnboardingDialog } from "./onboarding-dialog";

function renderDialog(onClose: () => void) {
  return renderWithProviders(<OnboardingDialog open onClose={onClose} />);
}

describe("OnboardingDialog", () => {
  test("axe checks pass for onboarding dialog", async () => {
    const screen = await renderDialog(vi.fn());
    await expect
      .element(screen.getByRole("dialog", { name: "Welcome to AAC Board AI" }))
      .toBeVisible();

    await expectNoA11yViolations(document.body);
  });

  test("introduces tap-to-speak, privacy and offline use", async () => {
    const screen = await renderDialog(vi.fn());

    await expect
      .element(screen.getByRole("dialog", { name: "Welcome to AAC Board AI" }))
      .toBeVisible();

    for (const text of [
      "Tap to speak",
      "Build a message with symbols and hear it spoken aloud.",
      "Free and private",
      "No account, ads or tracking. Works offline.",
    ]) {
      await expect.element(screen.getByText(text)).toBeVisible();
    }
  });

  test("shows the UI language count when suggestions are unavailable", async () => {
    const screen = await renderDialog(vi.fn());

    await expect
      .element(screen.getByText(`Choose from ${locales.length} languages.`))
      .toBeVisible();
    await expect
      .element(screen.getByText("Say more with fewer taps"))
      .not.toBeInTheDocument();
  });

  test("introduces suggestions when an engine is available", async () => {
    stubRewriter();
    const screen = await renderDialog(vi.fn());

    await expect
      .element(screen.getByText("Say more with fewer taps"))
      .toBeVisible();
    await expect
      .element(screen.getByText("In your language"))
      .not.toBeInTheDocument();
  });

  test("calls onClose when Continue is clicked", async () => {
    const onClose = vi.fn();
    const screen = await renderDialog(onClose);

    await screen.getByRole("button", { name: "Continue" }).click();

    expect(onClose).toHaveBeenCalledOnce();
  });

  test("lets keyboard users read overflowing highlights before continuing", async () => {
    await setTestViewport(320, 400);
    const screen = await renderDialog(vi.fn());
    const privacy = screen.getByText(
      "No account, ads or tracking. Works offline.",
    );
    const continueButton = screen.getByRole("button", { name: "Continue" });

    await expect.element(privacy).not.toBeInViewport();
    await userEvent.tab();
    await userEvent.keyboard("{End}");
    await expect.element(privacy).toBeInViewport({ ratio: 1 });
    await userEvent.tab();
    await expect.element(continueButton).toHaveFocus();
    await expect.element(continueButton).toBeInViewport({ ratio: 1 });
  });

  test("tabs directly to Continue once the highlights fit after resizing", async () => {
    await setTestViewport(320, 400);
    const screen = await renderDialog(vi.fn());
    const highlights = screen.getByRole("list");
    await expect.element(highlights).not.toBeInViewport({ ratio: 1 });

    await setTestViewport(844, 390);
    await expect.element(highlights).toBeInViewport({ ratio: 1 });
    await userEvent.tab();

    await expect
      .element(screen.getByRole("button", { name: "Continue" }))
      .toHaveFocus();
  });

  test.each([
    { screen: "a short desktop window", width: 1024, height: 600 },
    { screen: "a phone on its side", width: 667, height: 375 },
    { screen: "a small phone on its side", width: 568, height: 320 },
    { screen: "a small upright phone", width: 320, height: 568 },
    {
      screen: "a small phone with suggestions",
      width: 320,
      height: 568,
      suggestions: true,
    },
    {
      screen: "a small phone on its side with suggestions",
      width: 568,
      height: 320,
      suggestions: true,
    },
  ])(
    "keeps the highlights and Continue in view on $screen",
    async ({ width, height, suggestions }) => {
      await setTestViewport(width, height);
      if (suggestions) {
        stubRewriter();
      }
      const screen = await renderDialog(vi.fn());

      await expect
        .element(screen.getByRole("list"))
        .toBeInViewport({ ratio: 1 });
      const continueButton = screen.getByRole("button", { name: "Continue" });
      await expect.element(continueButton).toBeVisible();

      await expect.element(continueButton).toBeInViewport({ ratio: 1 });
    },
  );
});
