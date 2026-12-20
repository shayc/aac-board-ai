import { setCommunicationLanguage } from "@shared/language/language-store";
import { reloadPersistedStores } from "@shared/stores/persisted-store";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { setTestViewport } from "@shared/testing/viewport";
import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { QuickPhraseSettings } from "./quick-phrase-settings";
import { setQuickPhrases } from "./quick-phrases-store";
import { QuickPhraseBar } from "./suggestion-bar";

test("shows Restore defaults only for custom phrases and keeps keyboard focus after reset", async () => {
  const screen = await renderWithProviders(<QuickPhraseSettings />);
  const restore = screen.getByRole("button", { name: "Restore defaults" });
  const last = screen.getByRole("textbox", { name: "Phrase 3" });
  await expect.element(restore).not.toBeInTheDocument();
  await last.fill("Thanks");
  await expect.element(restore).toBeVisible();
  await last.fill("Thank you");
  await expect.element(restore).not.toBeInTheDocument();

  await last.fill("Thanks again");
  await userEvent.tab();
  await expect
    .element(screen.getByRole("button", { name: "Delete phrase 3" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(screen.getByRole("button", { name: "Add phrase" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect.element(restore).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(restore).not.toBeInTheDocument();
  await expect.element(last).toHaveValue("Thank you");
  const undo = screen.getByRole("button", { name: "Undo reset" });
  await expect.element(undo).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(last).toHaveValue("Thanks again");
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
  await screen.getByRole("button", { name: "Restore defaults" }).click();
  await expect.element(first).toHaveValue("Hi");
  await expect
    .element(screen.getByRole("button", { name: "Hi" }))
    .toBeVisible();
  setCommunicationLanguage("es");
  await expect
    .element(screen.getByRole("button", { name: "Buenos días" }))
    .toBeVisible();
});

test("clearing an added phrase never saves a leftover character", async () => {
  const screen = await renderWithProviders(
    <>
      <QuickPhraseSettings />
      <QuickPhraseBar onPhraseSelect={vi.fn()} />
    </>,
  );
  const fourth = screen.getByRole("textbox", { name: "Phrase 4" });
  const buttons = screen
    .getByRole("group", { name: "Quick phrases" })
    .getByRole("button");
  await screen.getByRole("button", { name: "Add phrase" }).click();
  await userEvent.keyboard("Yes{Backspace}{Backspace}{Backspace}{Tab}");
  await expect.element(fourth).toHaveValue("");
  await expect.element(buttons).toHaveLength(3);

  await fourth.fill("Yes");
  await userEvent.tab();
  await fourth.click();
  await userEvent.keyboard("{End}{Backspace}{Backspace}{Backspace}{Tab}");
  reloadPersistedStores();
  await expect.element(fourth).toHaveValue("Yes");
  await expect.element(buttons.last()).toHaveTextContent("Yes");
});

test("a row restored and deleted again in another tab permanently invalidates the old undo", async () => {
  const screen = await renderWithProviders(<QuickPhraseSettings />);
  await screen.getByRole("button", { name: "Delete phrase 1" }).click();
  const undo = screen.getByRole("button", { name: "Undo deletion" });
  await expect.element(undo).toBeVisible();
  localStorage.setItem(
    "quick-phrases",
    JSON.stringify({ en: [{ id: "0", text: "Howdy" }] }),
  );
  reloadPersistedStores();
  await expect.element(undo).not.toBeInTheDocument();
  await expect.element(screen.getByRole("textbox")).toHaveValue("Howdy");

  localStorage.setItem("quick-phrases", JSON.stringify({ en: [] }));
  reloadPersistedStores();
  await expect
    .element(screen.getByText("No quick phrases added."))
    .toBeVisible();
  await expect.element(undo).not.toBeInTheDocument();
});

test("deleting near the top of a long list keeps Undo and the next phrase in view", async () => {
  await setTestViewport(320, 568);
  setQuickPhrases(
    "en",
    Array.from({ length: 12 }, (_, index) => ({
      id: `custom-${index}`,
      text: `Greeting ${index + 1}`,
    })),
  );
  const screen = await renderWithProviders(<QuickPhraseSettings />);
  const first = screen.getByRole("textbox", { name: "Phrase 1", exact: true });
  const remove = screen.getByRole("button", {
    name: "Delete phrase 1",
    exact: true,
  });
  remove.element().focus();
  await userEvent.keyboard("{Enter}");

  const undo = screen.getByRole("button", { name: "Undo deletion" });
  await expect.element(undo).toHaveFocus();
  await expect.element(undo).toBeInViewport({ ratio: 1 });
  await expect.element(first).toHaveValue("Greeting 2");
  await expect.element(first).toBeInViewport({ ratio: 1 });
  await userEvent.keyboard("{Enter}");
  await expect.element(first).toHaveValue("Greeting 1");
  await expect.element(first).toHaveFocus();
});

test("undoing a reset restores an empty list and cannot overwrite newer edits", async () => {
  const screen = await renderWithProviders(<QuickPhraseSettings />);
  const remove = screen.getByRole("button", { name: "Delete phrase 1" });
  const restore = screen.getByRole("button", { name: "Restore defaults" });
  const undo = screen.getByRole("button", { name: "Undo reset" });
  for (let i = 0; i < 3; i++) {
    await remove.click();
  }
  await restore.click();
  await undo.click();
  await expect
    .element(screen.getByRole("button", { name: "Add phrase" }))
    .toHaveFocus();
  await expect.element(screen.getByRole("textbox")).not.toBeInTheDocument();
  await restore.click();
  await screen.getByRole("textbox", { name: "Phrase 1" }).fill("Welcome");
  await expect.element(undo).not.toBeInTheDocument();
});

test("adds phrases beyond the defaults and keeps unfinished fields off the board", async () => {
  const onPhraseSelect = vi.fn();
  const screen = await renderWithProviders(
    <>
      <QuickPhraseSettings />
      <QuickPhraseBar onPhraseSelect={onPhraseSelect} />
    </>,
  );
  const add = screen.getByRole("button", { name: "Add phrase" });
  const buttons = screen
    .getByRole("group", { name: "Quick phrases" })
    .getByRole("button");
  await add.click();
  const fourth = screen.getByRole("textbox", { name: "Phrase 4" });
  await expect.element(fourth).toHaveFocus();
  await fourth.fill("   ");
  await expect.element(buttons).toHaveLength(3);
  await fourth.fill("Please help");
  await add.click();
  await screen.getByRole("textbox", { name: "Phrase 5" }).fill(" Yes ");
  reloadPersistedStores();
  await expect.element(buttons).toHaveLength(5);
  await buttons.last().click();
  expect(onPhraseSelect).toHaveBeenCalledWith("Yes", "en");
  await add.click();
  await screen.getByRole("button", { name: "Delete phrase 6" }).click();
  await expect.element(add).toHaveFocus();
  await expect.element(screen.getByRole("textbox")).toHaveLength(5);
});

test("preserves legacy edits and undoes a deletion in place without losing later edits", async () => {
  localStorage.setItem(
    "quick-phrases",
    JSON.stringify({ "en-1": "Wait", "es-0": "Buenas" }),
  );
  reloadPersistedStores();
  const screen = await renderWithProviders(<QuickPhraseSettings />);
  const second = screen.getByRole("textbox", { name: "Phrase 2" });
  await expect.element(second).toHaveValue("Wait");
  await screen.getByRole("button", { name: "Delete phrase 2" }).click();
  await expect.element(second).toHaveValue("Thank you");
  const undo = screen.getByRole("button", { name: "Undo deletion" });
  await expect.element(undo).toHaveFocus();
  await second.fill("Thanks");
  await undo.click();
  await expect.element(second).toHaveFocus();
  await expect.element(second).toHaveValue("Wait");
  await expect
    .element(screen.getByRole("textbox", { name: "Phrase 3" }))
    .toHaveValue("Thanks");
  await screen.getByRole("button", { name: "Delete phrase 1" }).click();
  setCommunicationLanguage("es");
  reloadPersistedStores();
  await expect
    .element(screen.getByRole("textbox", { name: "Frase 1" }))
    .toHaveValue("Buenas");
  setCommunicationLanguage("en");
  await expect.element(undo).not.toBeInTheDocument();
  await expect.element(screen.getByRole("textbox")).toHaveLength(2);
});

test("removing every phrase hides the board group until a phrase is added or restored", async () => {
  const screen = await renderWithProviders(
    <>
      <QuickPhraseSettings />
      <QuickPhraseBar onPhraseSelect={vi.fn()} />
    </>,
  );
  const remove = screen.getByRole("button", { name: "Delete phrase 1" });
  for (let i = 0; i < 3; i++) {
    await remove.click();
  }
  reloadPersistedStores();
  const group = screen.getByRole("group", { name: "Quick phrases" });
  await expect.element(group).not.toBeInTheDocument();
  await expect
    .element(screen.getByText("No quick phrases added."))
    .toBeVisible();
  await screen.getByRole("button", { name: "Undo deletion" }).click();
  await expect
    .element(group.getByRole("button", { name: "Thank you" }))
    .toBeVisible();
  await remove.click();
  await screen.getByRole("button", { name: "Add phrase" }).click();
  await screen.getByRole("textbox").fill("Hello");
  await expect
    .element(group.getByRole("button", { name: "Hello" }))
    .toBeVisible();
});

test("restores a blank phrase when leaving the field", async () => {
  const screen = await renderWithProviders(<QuickPhraseSettings />);
  const second = screen.getByRole("textbox", { name: "Phrase 2" });
  await second.fill("Just a second");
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
