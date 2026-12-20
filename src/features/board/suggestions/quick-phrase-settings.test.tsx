import { setCommunicationLanguage } from "@shared/language/language-store";
import { reloadPersistedStores } from "@shared/stores/persisted-store";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { expect, test, vi } from "vitest";
import { QuickPhraseSettings } from "./quick-phrase-settings";
import { QuickPhraseBar } from "./suggestion-bar";

test("saves edits by language and restores only the current language’s defaults", async () => {
  const onPhraseSelect = vi.fn();
  const screen = await renderWithProviders(
    <>
      <QuickPhraseSettings />
      <QuickPhraseBar onPhraseSelect={onPhraseSelect} />
    </>,
  );
  const first = screen.getByRole("textbox", { name: "Phrase 1" });
  const greeting = screen.getByRole("button", { name: "Good morning" });

  await first.fill(" Good morning ");
  reloadPersistedStores();
  await greeting.click();
  expect(onPhraseSelect).toHaveBeenCalledExactlyOnceWith("Good morning", "en");

  setCommunicationLanguage("es");
  await expect.element(greeting).not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("button", { name: "¡Hola!" }))
    .toHaveAttribute("lang", "es");

  await screen.getByRole("textbox", { name: "Frase 1" }).fill("Buenos días");
  setCommunicationLanguage("en");
  await expect.element(greeting).toBeVisible();
  await screen.getByRole("button", { name: "Restore defaults" }).click();
  await expect.element(first).toHaveValue("Hi!");
  await expect
    .element(screen.getByRole("button", { name: "Hi!" }))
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
