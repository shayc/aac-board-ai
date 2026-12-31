import { backdropClasses } from "@mui/material/Backdrop";
import { drawerClasses } from "@mui/material/Drawer";
import { reloadPersistedStores } from "@shared/stores/persisted-store";
import { assertDefined } from "@shared/testing/assert-defined";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import {
  stubProofreader,
  stubRewriter,
  stubTranslator,
} from "@shared/testing/stub-built-in-ai";
import { stubVoices } from "@shared/testing/stub-speech";
import { tabToNextControl } from "@shared/testing/tab-to-next-control";
import { setTestViewport } from "@shared/testing/viewport";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import type { RenderResult } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { SettingsDrawer } from "./settings-drawer";

describe("SettingsDrawer", () => {
  test("groups the five sections by task with Theme and About inline", async () => {
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );
    await expect
      .element(screen.getByRole("heading", { name: "Settings" }))
      .toBeVisible();
    const communication = screen.getByRole("list", { name: "Communication" });
    const appearance = screen.getByRole("list", {
      name: "Appearance & access",
    });
    expect(screen.getByRole("listitem").elements()).toHaveLength(5);
    const communicationButtons = communication.getByRole("button").elements();
    const appearanceButtons = appearance.getByRole("button").elements();
    expect(communicationButtons.map((button) => button.textContent)).toEqual([
      "Language & voice",
      "Message bar",
      "Suggestions",
    ]);
    expect(appearanceButtons.map((button) => button.textContent)).toEqual([
      "Board",
      "Switch access",
    ]);
    const close = screen.getByRole("button", { name: "Close settings" });
    for (const button of [
      close.element(),
      ...communicationButtons,
      ...appearanceButtons,
    ]) {
      expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
    }
    await expect
      .element(screen.getByRole("group", { name: "Theme" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("heading", { name: "About" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: /Source code/i }))
      .toBeVisible();
    await expect
      .element(screen.getByText(/^Version \d+\.\d+\.\d+$/))
      .toBeVisible();
    await expect.element(screen.getByRole("slider")).not.toBeInTheDocument();
    await expectNoA11yViolations(document.body);
  });

  test("compacts settings rows and theme spacing only below the short-screen breakpoint", async () => {
    await setTestViewport(830, 600);
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );
    const row = screen.getByRole("button", { name: "Board" });
    const heading = screen.getByRole("heading", { name: "Theme" });
    const group = screen.getByRole("group", { name: "Theme" });
    const themeGap = () =>
      group.element().getBoundingClientRect().top -
      heading.element().getBoundingClientRect().bottom;
    expect(row.element().getBoundingClientRect().height).toBe(56);
    expect(themeGap()).toBe(8);

    await setTestViewport(830, 599);
    expect(row.element().getBoundingClientRect().height).toBe(48);
    expect(themeGap()).toBe(4);
  });

  test("keeps all five destinations in view on a landscape phone", async () => {
    await setTestViewport(844, 390);
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );

    const access = screen.getByRole("button", { name: "Switch access" });
    await expect.element(access).toBeInViewport({ ratio: 1 });
    expect(
      access.element().getBoundingClientRect().height,
    ).toBeGreaterThanOrEqual(48);
  });

  test("opens each section as a named dialog and returns to its button", async () => {
    stubProofreader();
    stubRewriter();
    stubTranslator();
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );
    const sections = [
      [
        "Language & voice",
        screen.getByRole("button", { name: "Preview voice" }),
      ],
      [
        "Switch access",
        screen.getByRole("switch", { name: "Enable switch scanning" }),
      ],
      ["Board", screen.getByRole("slider", { name: "Color intensity" })],
      [
        "Message bar",
        screen.getByRole("switch", { name: "Highlight while speaking" }),
      ],
      [
        "Suggestions",
        screen.getByRole("textbox", { name: "Custom instructions" }),
      ],
    ] as const;
    for (const [name, control] of sections) {
      const button = screen.getByRole("button", { name });
      await button.click();
      await expect.element(screen.getByRole("dialog", { name })).toBeVisible();
      await expect.element(screen.getByRole("heading", { name })).toBeVisible();
      await expect.element(control).toBeVisible();
      await expect
        .element(screen.getByRole("group", { name: "Theme" }))
        .not.toBeInTheDocument();
      await expectNoA11yViolations(document.body);
      await screen.getByRole("button", { name: "Back to settings" }).click();
      await expect.element(button).toHaveFocus();
    }
  });

  test.each([
    { width: 568, height: 320, enlarged: false },
    { width: 320, height: 568, enlarged: true },
  ])(
    "keeps the tile preview visible while adjusting color intensity at $width × $height",
    async ({ width, height, enlarged }) => {
      await setTestViewport(width, height);
      if (enlarged) {
        enlargeText();
      }
      const screen = await adjustColorIntensity();
      await expect
        .element(screen.getByText("music"))
        .toBeInViewport({ ratio: 1 });
    },
  );

  test("lets the preview scroll away on a landscape phone with enlarged text", async () => {
    await setTestViewport(568, 320);
    enlargeText();
    const screen = await adjustColorIntensity();
    await expect.element(screen.getByText("music")).not.toBeInViewport();
  });

  test("keeps 16px between Message switches with 48px tap targets", async () => {
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );
    await screen.getByRole("button", { name: "Message bar" }).click();

    const rows = screen
      .getByRole("group", { name: "Message bar" })
      .getByRole("switch")
      .elements()
      .map((toggle) => {
        const label = toggle.closest("label");
        assertDefined(label);
        return label.getBoundingClientRect();
      });
    const gaps = rows.slice(1).map((row, index) => {
      const previous = rows[index];
      assertDefined(previous);
      return row.top - previous.bottom;
    });

    for (const row of rows) {
      expect(row.height).toBeGreaterThanOrEqual(48);
    }
    expect(gaps).toEqual([16, 16, 16]);
  });

  test("fits the heading and long voice names on a landscape phone with enlarged text", async () => {
    await setTestViewport(568, 320);
    enlargeText();
    const name = "Samantha (English, United States)";
    stubVoices([{ voiceURI: "us", name, lang: "en-US" }]);
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );
    await screen.getByRole("button", { name: "Language & voice" }).click();

    const heading = screen.getByRole("heading", { name: "Language & voice" });
    const controls = screen.getByRole("group", { name: "Language & voice" });
    const panel = controls.element().parentElement;
    assertDefined(panel);
    expect(panel.scrollWidth).toBe(panel.clientWidth);
    const bounds = heading.element().getBoundingClientRect();
    expect(bounds.top).toBeGreaterThanOrEqual(0);
    expect(bounds.bottom).toBeLessThanOrEqual(
      controls.element().getBoundingClientRect().top,
    );

    const voice = screen.getByRole("combobox", { name: "Voice" });
    await expect.element(voice).toHaveTextContent(name);
    expect(voice.element().scrollWidth).toBeLessThanOrEqual(
      voice.element().clientWidth,
    );
    await voice.click();
    const option = screen.getByRole("option", { name }).element();
    expect(option.scrollWidth).toBeLessThanOrEqual(option.clientWidth);
    await userEvent.keyboard("{Escape}");

    const preview = screen.getByRole("button", { name: "Preview voice" });
    preview.element().focus();
    await expect.element(preview).toBeInViewport();
  });

  test("stacks enlarged theme and label choices and follows their direction with arrow keys", async () => {
    await setTestViewport(390, 844);
    enlargeText();
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );
    const system = screen.getByRole("button", { name: "System" });
    const light = screen.getByRole("button", { name: "Light" });
    await vi.waitFor(() => {
      expect(light.element().getBoundingClientRect().top).toBeGreaterThan(
        system.element().getBoundingClientRect().top,
      );
    });
    system.element().focus();
    await userEvent.keyboard("{ArrowDown} ");
    await expect.element(light).toHaveAttribute("aria-pressed", "true");

    await screen.getByRole("button", { name: "Board" }).click();
    const top = screen.getByRole("button", { name: "Above" });
    const bottom = screen.getByRole("button", { name: "Below" });
    expect(bottom.element().getBoundingClientRect().top).toBeGreaterThan(
      top.element().getBoundingClientRect().bottom,
    );
    top.element().focus();
    await userEvent.keyboard("{ArrowDown} ");
    await expect.element(bottom).toHaveAttribute("aria-pressed", "true");
  });

  test("reaches switch scanning by keyboard and backs out one level at a time", async () => {
    const onClose = vi.fn();
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={onClose} />,
    );
    await expect.element(screen.getByRole("dialog")).toHaveFocus();
    await tabToNextControl();
    await expect
      .element(screen.getByRole("button", { name: "Close settings" }))
      .toHaveFocus();
    for (const name of [
      "Language & voice",
      "Message bar",
      "Suggestions",
      "Board",
    ]) {
      await tabToNextControl();
      await expect.element(screen.getByRole("button", { name })).toHaveFocus();
    }
    await tabToNextControl();
    const access = screen.getByRole("button", { name: "Switch access" });
    await expect.element(access).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const back = screen.getByRole("button", { name: "Back to settings" });
    await expect.element(back).toHaveFocus();
    await expect.element(back).toHaveAccessibleDescription("Switch access");
    expect(back.element().getBoundingClientRect().width).toBeGreaterThanOrEqual(
      48,
    );
    await tabToNextControl();
    await tabToNextControl();
    const scanning = screen.getByRole("switch", {
      name: "Enable switch scanning",
    });
    await expect.element(scanning).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect.element(scanning).toBeChecked();
    await userEvent.keyboard("{Escape}");
    await expect.element(access).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });

  test("keeps language and voice options at least 48px tall on desktop", async () => {
    await setTestViewport(1024, 768);
    stubVoices([{ voiceURI: "us", name: "Samantha", lang: "en-US" }]);
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );
    await screen.getByRole("button", { name: "Language & voice" }).click();

    for (const name of ["Language", "Voice"]) {
      await screen.getByRole("combobox", { name }).click();
      const option = screen.getByRole("option").first().element();
      expect(option.clientHeight).toBeGreaterThanOrEqual(48);
      await userEvent.keyboard("{Escape}");
      await expect.element(screen.getByRole("listbox")).not.toBeInTheDocument();
    }
  });

  test("Escape closes the language menu before leaving the section", async () => {
    const onClose = vi.fn();
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={onClose} />,
    );
    const section = screen.getByRole("button", { name: "Language & voice" });
    await section.click();
    const language = screen.getByRole("combobox", { name: "Language" });
    await language.click();
    await expect.element(screen.getByRole("listbox")).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await expect.element(screen.getByRole("listbox")).not.toBeInTheDocument();
    await expect.element(language).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(section).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });

  test("remembers the suggestions setting without losing instructions", async () => {
    stubRewriter();
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );
    const group = screen.getByRole("group", { name: "Suggestions" });
    const suggestions = group.getByRole("switch", {
      name: "Show suggestions",
    });
    const instructions = group.getByRole("textbox", {
      name: "Custom instructions",
    });

    const back = screen.getByRole("button", { name: "Back to settings" });
    await screen.getByRole("button", { name: "Suggestions" }).click();
    await expect.element(suggestions).toBeChecked();
    await instructions.fill("Use short words");
    await suggestions.click();
    reloadPersistedStores();
    await expect.element(suggestions).not.toBeChecked();
    await expect.element(instructions).not.toBeInTheDocument();
    await back.click();
    await screen.getByRole("button", { name: "Suggestions" }).click();

    await suggestions.click();
    await expect.element(instructions).toHaveValue("Use short words");
  });

  test("keeps the backdrop transparent and calls onClose on outside clicks", async () => {
    await setTestViewport(1024, 768);
    const onClose = vi.fn();
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={onClose} />,
    );
    await screen.getByRole("button", { name: "Board" }).click();
    await expect
      .element(screen.getByRole("slider", { name: "Brightness" }))
      .toBeInTheDocument();

    const backdrop = document.querySelector(
      `.${drawerClasses.root} > .${backdropClasses.root}`,
    );
    assertDefined(backdrop);

    expect(getComputedStyle(backdrop).backgroundColor).toBe("rgba(0, 0, 0, 0)");

    await userEvent.click(backdrop);

    expect(onClose).toHaveBeenCalledOnce();
  });

  test("names each section group after its heading", async () => {
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );

    await screen.getByRole("button", { name: "Board" }).click();
    await expect
      .element(
        screen
          .getByRole("group", { name: "Board" })
          .getByRole("slider", { name: "Color intensity" }),
      )
      .toBeInTheDocument();
    await expect
      .element(
        screen
          .getByRole("group", { name: "Board" })
          .getByRole("switch", { name: "Show borders" }),
      )
      .toBeInTheDocument();
    await screen.getByRole("button", { name: "Back to settings" }).click();
    await screen.getByRole("button", { name: "Message bar" }).click();
    await expect
      .element(
        screen
          .getByRole("group", { name: "Message bar" })
          .getByRole("switch", { name: "Highlight while speaking" }),
      )
      .toBeInTheDocument();
  });

  test("formats setting values for the selected language", async () => {
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );

    await screen.getByRole("button", { name: "Language & voice" }).click();
    await screen.getByRole("combobox", { name: "Language" }).click();
    await screen.getByRole("option", { name: "Deutsch" }).click();

    await expect
      .element(screen.getByRole("slider", { name: "Sprechgeschwindigkeit" }))
      .toHaveAttribute("aria-valuetext", "1,0×");
    await expect
      .element(screen.getByRole("slider", { name: "Lautstärke" }))
      .toHaveAttribute("aria-valuetext", expect.stringMatching(/^100\s%$/));
  });

  test("keeps each language's voice when switching languages", async () => {
    stubVoices([
      { voiceURI: "us-1", name: "Samantha", lang: "en-US" },
      { voiceURI: "us-2", name: "Alex", lang: "en-US" },
      { voiceURI: "he-1", name: "Carmit", lang: "he-IL" },
      { voiceURI: "he-2", name: "Ayelet", lang: "he-IL" },
    ]);
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );

    await screen.getByRole("button", { name: "Language & voice" }).click();
    await selectOption(screen, "Voice", "Alex");
    await selectOption(screen, "Language", "עברית");
    await selectOption(screen, "קול", "Ayelet");
    await selectOption(screen, "שפה", "English");

    await expect
      .element(screen.getByRole("combobox", { name: "Voice" }))
      .toHaveTextContent("Alex");

    await selectOption(screen, "Language", "עברית");

    await expect
      .element(screen.getByRole("combobox", { name: "קול" }))
      .toHaveTextContent("Ayelet");
  });

  test("calls onClose when the close button is clicked", async () => {
    const onClose = vi.fn();
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={onClose} />,
    );

    await screen.getByRole("button", { name: "Close settings" }).click();

    expect(onClose).toHaveBeenCalledOnce();
  });

  test("keeps the close button in view after scrolling to the end", async () => {
    const screen = await renderWithProviders(
      <SettingsDrawer open onClose={vi.fn()} />,
    );

    screen
      .getByRole("link", { name: /Source code/i })
      .element()
      .scrollIntoView();

    await expect
      .element(screen.getByRole("button", { name: "Close settings" }))
      .toBeInViewport();
  });
});

function enlargeText() {
  const { style } = document.documentElement;
  const originalSize = style.fontSize;
  onTestFinished(() => {
    style.fontSize = originalSize;
  });
  style.fontSize = "200%";
}

async function adjustColorIntensity() {
  const screen = await renderWithProviders(
    <SettingsDrawer open onClose={vi.fn()} />,
  );
  await screen.getByRole("button", { name: "Board" }).click();
  const slider = screen.getByRole("slider", { name: "Color intensity" });
  slider.element().focus();
  await userEvent.keyboard("{Home}");

  await expect.element(slider).toHaveAttribute("aria-valuetext", "0%");
  await expect
    .element(screen.getByText("Color intensity"))
    .toBeInViewport({ ratio: 1 });
  return screen;
}

async function selectOption(
  screen: RenderResult,
  comboboxName: string,
  optionName: string,
): Promise<void> {
  await screen.getByRole("combobox", { name: comboboxName }).click();
  await screen.getByRole("option", { name: optionName }).click();
}
