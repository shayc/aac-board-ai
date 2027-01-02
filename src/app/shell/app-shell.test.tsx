import { dismissOnboarding } from "@app/onboarding/use-onboarding";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { stubVoices } from "@shared/testing/stub-speech";
import { setTestViewport } from "@shared/testing/viewport";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, test } from "vitest";
import type { RenderResult } from "vitest-browser-react";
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

async function openSettings(screen: RenderResult) {
  await screen.getByRole("button", { name: "Profile & settings" }).click();
  await screen.getByRole("menuitem", { name: "Settings" }).click();
}

describe("AppShell", () => {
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
    const screen = await renderAppShellPastOnboarding();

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
    const screen = await renderAppShellPastOnboarding();

    await openSettings(screen);

    await expect
      .element(screen.getByRole("dialog", { name: "Settings" }))
      .toHaveFocus();

    await screen.getByRole("button", { name: "Message bar" }).click();
    await screen.getByRole("button", { name: "Close settings" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Profile & settings" }))
      .toHaveFocus();
    await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
    await openSettings(screen);
    await expect
      .element(screen.getByRole("button", { name: "Message bar" }))
      .toBeVisible();
  });

  test("reopens Settings at the menu when Enter interrupts the exit animation", async () => {
    const screen = await renderAppShellPastOnboarding();
    await openSettings(screen);
    await screen.getByRole("button", { name: "Message bar" }).click();
    screen.getByRole("button", { name: "Close settings" }).element().focus();

    // The first Enter restores focus to the profile button. The second opens its
    // menu, and the third picks Settings.
    await userEvent.keyboard("{Enter}{Enter}{Enter}");

    await expect
      .element(screen.getByRole("dialog", { name: "Settings" }))
      .toHaveFocus();
    await expect
      .element(screen.getByRole("button", { name: "Message bar" }))
      .toBeVisible();
  });

  test("returns focus from the library to its opener on Escape", async () => {
    const screen = await renderAppShellPastOnboarding();
    const openButton = screen.getByRole("button", { name: "Open library" });

    await openButton.click();
    await expect
      .element(screen.getByRole("dialog", { name: "Library" }))
      .toBeVisible();

    await userEvent.keyboard("{Escape}");

    await expect.element(openButton).toHaveFocus();
  });

  test("updates the mounted shell and open settings drawer across locale changes", async () => {
    const screen = await renderAppShellPastOnboarding();
    const profileButton = screen
      .getByRole("button", { name: "Profile & settings" })
      .element();
    await openSettings(screen);

    await screen.getByRole("button", { name: "Language & voice" }).click();
    await screen.getByRole("combobox", { name: "Language" }).click();
    await screen.getByRole("option", { name: "বাংলা" }).click();

    await expect
      .element(screen.getByRole("heading", { name: "ভাষা ও কণ্ঠস্বর" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: "ভাষা" }))
      .toBeVisible();
    expect(profileButton).toHaveAttribute("aria-label", "প্রোফাইল ও সেটিংস");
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
    expect(profileButton).toHaveAttribute("aria-label", "פרופיל והגדרות");
    expect(document.documentElement).toHaveAttribute("lang", "he");
    expect(document.documentElement).toHaveAttribute("dir", "rtl");

    await screen.getByRole("button", { name: "חזרה להגדרות" }).click();
    await expect
      .element(
        screen
          .getByRole("list", { name: "תקשורת" })
          .getByRole("button", { name: "שפה וקול" }),
      )
      .toHaveFocus();
    const appearance = screen.getByRole("list", { name: "מראה ונגישות" });
    await appearance.getByRole("button", { name: "לוח", exact: true }).click();
    await expect
      .element(screen.getByRole("dialog", { name: "לוח" }))
      .toBeVisible();
    await screen.getByRole("button", { name: "סגירת ההגדרות" }).click();
    await expect
      .element(screen.getByRole("button", { name: "פרופיל והגדרות" }))
      .toHaveFocus();
  });

  test("uses the fallback document language for a voice-only language", async () => {
    stubVoices([{ voiceURI: "nb-1", name: "Nora", lang: "nb-NO" }]);
    const screen = await renderAppShellPastOnboarding();
    await openSettings(screen);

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
    const screen = await renderAppShellPastOnboarding();
    await openSettings(screen);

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
