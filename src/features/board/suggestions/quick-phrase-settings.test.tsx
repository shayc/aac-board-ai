import { setCommunicationLanguage } from "@shared/language/language-store";
import { reloadPersistedStores } from "@shared/stores/persisted-store";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { QuickPhraseSettings } from "./quick-phrase-settings";
import { QuickPhraseBar } from "./suggestion-bar";

test("shows Restore default phrases only for custom phrases and keeps keyboard focus after reset", async () => {
  const screen = await renderWithProviders(<QuickPhraseSettings />);
  const restore = screen.getByRole("button", {
    name: "Restore default phrases",
  });
  const last = screen.getByRole("textbox", { name: "Phrase 3" });
  await expect.element(restore).not.toBeInTheDocument();
  await last.fill("Thanks");
  await expect.element(restore).toBeVisible();
  await last.fill("Thank you");
  await expect.element(restore).not.toBeInTheDocument();

  await last.fill("Thanks again");
  await userEvent.tab();
  await expect.element(restore).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(restore).not.toBeInTheDocument();
  await expect.element(last).toHaveValue("Thank you");
  await expect
    .element(screen.getByRole("textbox", { name: "Phrase 1" }))
    .toHaveFocus();
});

test("saves edits by language and restores only the current language’s defaults", async () => {
  const onPhraseSelect = vi.fn();
  const screen = await renderWithProviders(
    <>
      <QuickPhraseSettings />
      <QuickPhraseBar onPhraseSelect={onPhraseSelect} />
    </>,
  );
  const first = screen.getByRole("textbox", { name: "Phrase 1" });
  const greeting = screen.getByRole("button", { name: "Good morning!" });

  await first.fill(" Good morning! ");
  reloadPersistedStores();
  await greeting.click();
  expect(onPhraseSelect).toHaveBeenCalledExactlyOnceWith("Good morning!", "en");

  setCommunicationLanguage("es");
  await expect.element(greeting).not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("button", { name: "Hola" }))
    .toHaveAttribute("lang", "es");

  await screen.getByRole("textbox", { name: "Frase 1" }).fill("Buenos días");
  setCommunicationLanguage("en");
  await expect.element(greeting).toBeVisible();
  await screen.getByRole("button", { name: "Restore default phrases" }).click();
  await expect.element(first).toHaveValue("Hi");
  await expect
    .element(screen.getByRole("button", { name: "Hi" }))
    .toBeVisible();
  setCommunicationLanguage("es");
  await expect
    .element(screen.getByRole("button", { name: "Buenos días" }))
    .toBeVisible();
});

test("restores a blank phrase when leaving the field", async () => {
  const screen = await renderWithProviders(<QuickPhraseSettings />);
  const second = screen.getByRole("textbox", { name: "Phrase 2" });
  await second.fill("   ");
  await screen.getByRole("textbox", { name: "Phrase 3" }).click();
  await expect.element(second).toHaveValue("One moment");
});

test("uses the fallback language only for defaults without a translation", async () => {
  setCommunicationLanguage("ur");
  const screen = await renderWithProviders(
    <>
      <QuickPhraseSettings />
      <QuickPhraseBar onPhraseSelect={vi.fn()} />
    </>,
  );

  await screen.getByRole("textbox", { name: "Phrase 1" }).fill("سلام");
  await expect
    .element(screen.getByRole("button", { name: "سلام" }))
    .toHaveAttribute("lang", "ur");
  await expect
    .element(screen.getByRole("button", { name: "One moment" }))
    .toHaveAttribute("lang", "en");
});
