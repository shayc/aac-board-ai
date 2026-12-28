import readme from "/README.md?raw";
import {
  DEFAULT_LANGUAGE,
  setCommunicationLanguage,
} from "@shared/language/language-store";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { readStoredPreferences } from "@shared/testing/stored-preferences";
import {
  stubProofreader,
  stubRewriter,
} from "@shared/testing/stub-built-in-ai";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { setSuggestionsVisible } from "./suggestion-preferences-store";
import { SuggestionSettings } from "./suggestion-settings";

function availableWithoutLanguages(options?: Record<string, unknown>) {
  return Promise.resolve<Availability>(
    options?.expectedInputLanguages === undefined ? "available" : "unavailable",
  );
}

describe("SuggestionSettings", () => {
  beforeEach(() => {
    setCommunicationLanguage(DEFAULT_LANGUAGE);
  });

  test("axe checks pass for suggestion settings in an unsupported browser", async () => {
    const screen = await renderWithProviders(<SuggestionSettings />);
    await expect
      .element(
        screen.getByRole("link", {
          name: "How to enable AI suggestions (opens in new tab)",
        }),
      )
      .toBeVisible();

    await expectNoA11yViolations(screen.container);
  });

  test("axe checks pass for custom instruction settings", async () => {
    stubProofreader();
    stubRewriter();

    const screen = await renderWithProviders(<SuggestionSettings />);
    await expect
      .element(screen.getByRole("textbox", { name: "Custom instructions" }))
      .toBeInTheDocument();

    await expectNoA11yViolations(screen.container);
  });

  test("axe checks pass for suggestion settings for an unsupported language", async () => {
    setCommunicationLanguage("he");
    stubProofreader().availability.mockImplementation(
      availableWithoutLanguages,
    );
    stubRewriter().availability.mockImplementation(availableWithoutLanguages);

    const screen = await renderWithProviders(<SuggestionSettings />);
    await expect
      .element(screen.getByText("הצעות של בינה מלאכותית לא זמינות בשפה הזו."))
      .toBeVisible();

    await expectNoA11yViolations(screen.container);
  });

  test("keeps the switch off and the support notice visible without AI", async () => {
    const screen = await renderWithProviders(<SuggestionSettings />);

    await expect
      .element(
        screen.getByText("AI suggestions are unavailable in this browser.", {
          exact: false,
        }),
      )
      .toBeVisible();

    const helpLink = screen.getByRole("link", {
      name: "How to enable AI suggestions (opens in new tab)",
    });

    const toggle = screen.getByRole("switch", { name: "Show suggestions" });
    await expect.element(toggle).toBeDisabled();
    await expect.element(toggle).not.toBeChecked();
    await expect
      .element(toggle)
      .toHaveAccessibleDescription(
        "AI suggestions are unavailable in this browser.",
      );
    await expect.element(helpLink).toBeVisible();
    await expect
      .element(helpLink)
      .toHaveAttribute(
        "href",
        "https://github.com/shayc/aac-board-ai#enable-ai-suggestions",
      );
    expect(readme).toMatch(/^## Enable AI suggestions$/m);

    await expect
      .element(screen.getByRole("textbox", { name: "Custom instructions" }))
      .not.toBeInTheDocument();

    setSuggestionsVisible(false);
    await expect.element(helpLink).toBeVisible();
  });

  test("keeps the switch disabled until the language check confirms support", async () => {
    const check = Promise.withResolvers<Availability>();
    stubRewriter().availability.mockReturnValue(check.promise);

    const screen = await renderWithProviders(<SuggestionSettings />);
    const toggle = screen.getByRole("switch", { name: "Show suggestions" });
    await expect.element(toggle).toBeDisabled();
    await expect.element(toggle).not.toBeChecked();

    check.resolve("available");
    await expect.element(toggle).toBeEnabled();
    await expect.element(toggle).toBeChecked();
  });

  test("turns suggestions off and on where AI is available", async () => {
    stubRewriter();
    const screen = await renderWithProviders(<SuggestionSettings />);
    const toggle = screen.getByRole("switch", { name: "Show suggestions" });
    const instructions = screen.getByRole("textbox", {
      name: "Custom instructions",
    });
    await expect.element(toggle).toBeChecked();
    await expect.element(instructions).toBeVisible();

    await toggle.click();
    await expect.element(toggle).not.toBeChecked();
    await expect.element(instructions).not.toBeInTheDocument();
    expect(readStoredPreferences("suggestion-preferences")).toMatchObject({
      areSuggestionsVisible: false,
    });

    await toggle.click();
    await expect.element(toggle).toBeChecked();
    await expect.element(instructions).toBeVisible();
  });

  test("marks only custom instructions unavailable with just the proofreader", async () => {
    stubProofreader();

    const screen = await renderWithProviders(<SuggestionSettings />);

    await expect
      .element(
        screen.getByText(
          "Custom instructions are unavailable in this browser.",
          { exact: false },
        ),
      )
      .toBeVisible();
    await expect
      .element(screen.getByText(/AI suggestions are unavailable/))
      .not.toBeInTheDocument();
    await expect
      .element(
        screen.getByRole("link", {
          name: "How to enable AI suggestions (opens in new tab)",
        }),
      )
      .toBeVisible();

    const toggle = screen.getByRole("switch", { name: "Show suggestions" });
    await toggle.click();
    await expect.element(toggle).not.toBeChecked();
    await expect.element(screen.getByRole("note")).toBeVisible();
  });

  test("hides custom instructions and flags an unsupported suggestion language", async () => {
    setCommunicationLanguage("he");
    stubProofreader().availability.mockImplementation(
      availableWithoutLanguages,
    );
    stubRewriter().availability.mockImplementation(availableWithoutLanguages);

    const screen = await renderWithProviders(<SuggestionSettings />);

    await expect
      .element(screen.getByText("הצעות של בינה מלאכותית לא זמינות בשפה הזו."))
      .toBeVisible();
    await expect.element(screen.getByRole("switch")).toBeDisabled();
    await expect.element(screen.getByRole("switch")).not.toBeChecked();
    await expect.element(screen.getByRole("textbox")).not.toBeInTheDocument();
    await expect.element(screen.getByRole("link")).not.toBeInTheDocument();
  });

  test("points to the setup help when the device cannot run any engine", async () => {
    stubProofreader().availability.mockResolvedValue("unavailable");
    stubRewriter().availability.mockResolvedValue("unavailable");

    const screen = await renderWithProviders(<SuggestionSettings />);

    await expect
      .element(
        screen.getByText("AI suggestions are unavailable in this browser.", {
          exact: false,
        }),
      )
      .toBeVisible();
    await expect
      .element(
        screen.getByRole("link", {
          name: "How to enable AI suggestions (opens in new tab)",
        }),
      )
      .toBeVisible();
  });

  test("keeps the custom instructions field visible if the language check fails", async () => {
    stubRewriter().availability.mockRejectedValue(new Error("Probe failed"));

    const screen = await renderWithProviders(<SuggestionSettings />);

    await expect
      .element(screen.getByRole("textbox", { name: "Custom instructions" }))
      .toBeVisible();
  });

  test("edits and persists custom instructions", async () => {
    stubRewriter();
    const screen = await renderWithProviders(<SuggestionSettings />);
    const instructions = screen.getByRole("textbox", {
      name: "Custom instructions",
    });

    await instructions.fill("Prefer short, everyday words");

    await expect
      .element(instructions)
      .toHaveValue("Prefer short, everyday words");
    await vi.waitFor(() =>
      expect(readStoredPreferences("suggestion-preferences")).toMatchObject({
        customInstructions: "Prefer short, everyday words",
      }),
    );
  });
});
