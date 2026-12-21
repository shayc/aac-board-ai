import { dismissOnboarding } from "@app/onboarding/use-onboarding";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { stubVoices } from "@shared/testing/stub-speech";
import { setTestViewport } from "@shared/testing/viewport";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { AppShell } from "./app-shell";

function renderAppShell() {
  const router = createMemoryRouter([
    {
      element: <AppShell />,
      children: [{ path: "/", element: <p>page content</p> }],
    },
  ]);

  return renderWithProviders(<RouterProvider router={router} />);
}

function renderAppShellPastOnboarding() {
  dismissOnboarding();

  return renderAppShell();
}

async function renderAppShellInEditMode() {
  const screen = await renderAppShellPastOnboarding();
  await screen.getByRole("button", { name: "Unlock interface" }).tripleClick();

  return screen;
}

describe("AppShell", () => {
  test("shows the library and settings buttons only while the interface is unlocked", async () => {
    vi.useFakeTimers({ toFake: ["performance"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const screen = await renderAppShellPastOnboarding();
    const headerButtons = screen.getByRole("banner").getByRole("button");
    const unlock = screen.getByRole("button", { name: "Unlock interface" });
    await expect.element(unlock).toBeVisible();
    expect(headerButtons.elements()).toEqual([unlock.element()]);
    const lockBounds = unlock.element().getBoundingClientRect();

    await unlock.tripleClick();

    const lock = screen.getByRole("button", { name: "Lock interface" });
    await expect.element(lock).toBeVisible();
    expect(headerButtons.elements()).toEqual([
      screen.getByRole("button", { name: "Open library" }).element(),
      screen.getByRole("button", { name: "Open settings" }).element(),
      lock.element(),
    ]);
    expect(lock.element().getBoundingClientRect()).toEqual(lockBounds);

    // The lock ignores presses right after it opens.
    vi.advanceTimersByTime(500);
    await lock.click();

    await expect.element(unlock).toBeVisible();
    expect(headerButtons.elements()).toEqual([unlock.element()]);
  });

  test("keeps settings clickable while the lock's tooltip is open", async () => {
    const screen = await renderAppShellInEditMode();
    await expect
      .element(screen.getByRole("tooltip"))
      .toHaveTextContent("Lock interface");

    await screen.getByRole("button", { name: "Open settings" }).click();

    await expect
      .element(screen.getByRole("dialog", { name: "Settings" }))
      .toBeVisible();
  });

  test("shows board file drop instructions above the onboarding dialog", async () => {
    await setTestViewport(320, 568);
    const screen = await renderAppShell();
    const dialog = screen
      .getByRole("dialog", { name: "Welcome to AAC Board AI" })
      .element();
    const instruction = screen.getByText("Drop anywhere to import");
    const formats = screen.getByText(/\.obz.*and.*\.obf.*board files/);
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([""], "board.obz"));
    const drag = { bubbles: true, dataTransfer };

    dialog.dispatchEvent(new DragEvent("dragenter", drag));

    await expect.element(instruction).toBeVisible();
    await expect.element(formats).toBeVisible();
    await expect.element(instruction).toBeInViewport({ ratio: 1 });
    await expect.element(formats).toBeInViewport({ ratio: 1 });

    // The overlay lets drags pass through. Include the prompt in hit testing
    // just long enough to check which element is in front.
    const prompt = instruction.element();
    const { left, top, width, height } = prompt.getBoundingClientRect();
    prompt.style.pointerEvents = "auto";
    const front = document.elementFromPoint(left + width / 2, top + height / 2);
    prompt.style.removeProperty("pointer-events");
    expect(front).toBe(prompt);

    dialog.dispatchEvent(new DragEvent("dragleave", drag));

    await expect.element(instruction).not.toBeVisible();
    await expect.element(formats).not.toBeVisible();
    await expect.element(dialog).toBeVisible();
  });

  test("axe checks pass for app shell with onboarding open", async () => {
    await renderAppShell();

    await expectNoA11yViolations(document.body, {
      reviewedIncomplete: [
        {
          rule: "aria-hidden-focus",
          cause: "focusable-modal-open",
          selector: "body > [aria-hidden='true']",
          reason:
            "The onboarding dialog hides the app behind it and traps focus, so its controls cannot be reached.",
        },
      ],
    });
  });

  test("axe checks pass for app shell after onboarding", async () => {
    const screen = await renderAppShell();

    await screen.getByRole("button", { name: "Continue" }).click();
    await expect
      .element(screen.getByRole("dialog", { name: "Welcome to AAC Board AI" }))
      .not.toBeInTheDocument();

    await expectNoA11yViolations(document.body);
  });

  test("axe checks pass for app shell in edit mode", async () => {
    await renderAppShellInEditMode();

    await expectNoA11yViolations(document.body);
  });

  test.each([
    { screen: "a phone on its side", width: 844, height: 390 },
    { screen: "a tablet", width: 844, height: 1100 },
  ])(
    "gives the app bar its full height on $screen",
    async ({ width, height }) => {
      await setTestViewport(width, height);
      const screen = await renderAppShellPastOnboarding();

      const bounds = screen
        .getByRole("banner")
        .element()
        .getBoundingClientRect();
      expect(bounds.height).toBeCloseTo(64, 0);
    },
  );

  test("moves focus into the library on open and back on close on desktop", async () => {
    await setTestViewport(1200, 800);
    const screen = await renderAppShellInEditMode();

    await screen.getByRole("button", { name: "Open library" }).click();

    await expect
      .element(screen.getByRole("dialog", { name: "Library" }))
      .toHaveFocus();

    await screen.getByRole("button", { name: "Close library" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Open library" }))
      .toHaveFocus();
  });

  test("moves focus into the settings drawer on open and back on close", async () => {
    const screen = await renderAppShellInEditMode();

    await screen.getByRole("button", { name: "Open settings" }).click();

    await expect
      .element(screen.getByRole("dialog", { name: "Settings" }))
      .toHaveFocus();

    await screen.getByRole("button", { name: "Message" }).click();
    await screen.getByRole("button", { name: "Close settings" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Open settings" }))
      .toHaveFocus();
    await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
    await screen.getByRole("button", { name: "Open settings" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Message" }))
      .toBeVisible();
  });

  test("reopens Settings at the menu when Enter interrupts the exit animation", async () => {
    const screen = await renderAppShellInEditMode();
    await screen.getByRole("button", { name: "Open settings" }).click();
    await screen.getByRole("button", { name: "Message" }).click();
    screen.getByRole("button", { name: "Close settings" }).element().focus();

    // The first Enter restores focus to the opener. The second activates it.
    await userEvent.keyboard("{Enter}{Enter}");

    await expect
      .element(screen.getByRole("dialog", { name: "Settings" }))
      .toHaveFocus();
    await expect
      .element(screen.getByRole("button", { name: "Message" }))
      .toBeVisible();
  });

  test("returns focus from the library to its opener on Escape", async () => {
    const screen = await renderAppShellInEditMode();
    const openButton = screen.getByRole("button", { name: "Open library" });

    await openButton.click();
    await expect
      .element(screen.getByRole("dialog", { name: "Library" }))
      .toBeVisible();

    await userEvent.keyboard("{Escape}");

    await expect.element(openButton).toHaveFocus();
  });

  test("updates the mounted shell and open settings drawer across locale changes", async () => {
    const screen = await renderAppShellInEditMode();
    const openSettings = screen.getByRole("button", {
      name: "Open settings",
    });
    const openSettingsButton = openSettings.element();
    await openSettings.click();

    await screen.getByRole("button", { name: "Language & voice" }).click();
    await screen.getByRole("combobox", { name: "Language" }).click();
    await screen.getByRole("option", { name: "বাংলা" }).click();

    await expect
      .element(screen.getByRole("heading", { name: "ভাষা ও কণ্ঠস্বর" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: "ভাষা" }))
      .toBeVisible();
    expect(openSettingsButton).toHaveAttribute("aria-label", "সেটিংস খুলুন");
    expect(document.documentElement).toHaveAttribute("lang", "bn");
    expect(document.documentElement).toHaveAttribute("dir", "ltr");

    await screen.getByRole("combobox", { name: "ভাষা" }).click();
    await screen.getByRole("option", { name: "עברית" }).click();

    await expect
      .element(screen.getByRole("heading", { name: "שפה וקול" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: "שפה" }))
      .toBeVisible();
    expect(openSettingsButton).toHaveAttribute("aria-label", "פתיחת ההגדרות");
    expect(document.documentElement).toHaveAttribute("lang", "he");
    expect(document.documentElement).toHaveAttribute("dir", "rtl");

    await screen.getByRole("button", { name: "חזרה להגדרות" }).click();
    await expect
      .element(screen.getByRole("button", { name: "שפה וקול" }))
      .toHaveFocus();
  });

  test("uses the fallback document language for a voice-only language", async () => {
    stubVoices([{ voiceURI: "nb-1", name: "Nora", lang: "nb-NO" }]);
    const screen = await renderAppShellInEditMode();
    await screen.getByRole("button", { name: "Open settings" }).click();

    await screen.getByRole("button", { name: "Language & voice" }).click();
    await screen.getByRole("combobox", { name: "Language" }).click();
    await screen.getByRole("option", { name: /norsk/i }).click();

    await expect
      .element(screen.getByRole("combobox", { name: "Voice" }))
      .toHaveTextContent("Nora");
    await expect
      .element(screen.getByRole("heading", { name: "Language & voice" }))
      .toBeVisible();
    expect(document.documentElement).toHaveAttribute("lang", "en");
  });

  test("keeps the fallback text direction for a voice-only RTL language", async () => {
    stubVoices([{ voiceURI: "ur-1", name: "Asad", lang: "ur-PK" }]);
    const screen = await renderAppShellInEditMode();
    await screen.getByRole("button", { name: "Open settings" }).click();

    await screen.getByRole("button", { name: "Language & voice" }).click();
    await screen.getByRole("combobox", { name: "Language" }).click();
    await screen.getByRole("option", { name: "اردو" }).click();

    await expect
      .element(screen.getByRole("combobox", { name: "Voice" }))
      .toHaveTextContent("Asad");
    expect(document.documentElement).toHaveAttribute("lang", "en");
    expect(document.documentElement).toHaveAttribute("dir", "ltr");
  });
});
