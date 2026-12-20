import { setCommunicationLanguage } from "@shared/language/language-store";
import { reloadPersistedStores } from "@shared/stores/persisted-store";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { expect, test, vi } from "vitest";
import { QuickPhraseSettings } from "./quick-phrase-settings";
import { QuickPhraseBar } from "./suggestion-bar";

test("keeps custom phrases by language and restores defaults when cleared", async () => {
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
    .element(screen.getByRole("button", { name: "Hola" }))
    .toHaveAttribute("lang", "es");

  setCommunicationLanguage("en");
  await expect.element(greeting).toBeVisible();
  await first.clear();
  await expect
    .element(screen.getByRole("button", { name: "Hello" }))
    .toBeVisible();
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
    .element(screen.getByRole("button", { name: "Please wait" }))
    .toHaveAttribute("lang", "en");
});
