import { setCommunicationLanguage } from "@shared/language/language-store";
import {
  getSpeechParameters,
  setSpeechVoice,
} from "@shared/speech/speech-store";
import { reloadPersistedStores } from "@shared/stores/persisted-store";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { expectConsoleWarning } from "@shared/testing/expect-console-warning";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { readStoredPreferences } from "@shared/testing/stored-preferences";
import {
  endUtterance,
  failSpeech,
  lastUtterance,
  preventSpeechEnd,
  stubSpeech,
  stubVoices,
} from "@shared/testing/stub-speech";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { SpeechSettings } from "./speech-settings";

describe("SpeechSettings", () => {
  test("axe checks pass for speech settings", async () => {
    stubVoices([{ voiceURI: "us-1", name: "Samantha", lang: "en-US" }]);

    const screen = await renderWithProviders(<SpeechSettings />);
    await expect
      .element(screen.getByRole("button", { name: "Preview voice" }))
      .toBeInTheDocument();

    await expectNoA11yViolations(screen.container);
  });

  test("renders the speech sliders and preview action", async () => {
    stubVoices([{ voiceURI: "us-1", name: "Samantha", lang: "en-US" }]);

    const screen = await renderWithProviders(<SpeechSettings />);

    const expectedValues = [
      { name: "Speech rate", text: "1.0×" },
      { name: "Pitch", text: "100%" },
      { name: "Volume", text: "100%" },
    ];
    for (const { name, text } of expectedValues) {
      await expect
        .element(screen.getByRole("slider", { name }))
        .toHaveAttribute("aria-valuetext", text);
    }
    await expect.element(screen.getByText("1.0×")).toBeVisible();
    const percentValues = screen.getByText("100%").all();
    expect(percentValues).toHaveLength(2);
    for (const value of percentValues) {
      await expect.element(value).toBeVisible();
    }
    const preview = screen.getByRole("button", { name: "Preview voice" });
    await expect.element(preview).toBeVisible();
    const { width, height } = preview.element().getBoundingClientRect();
    expect(width).toBeGreaterThanOrEqual(48);
    expect(height).toBe(width);
  });

  test("keeps preview available without offering an empty voice menu", async () => {
    stubVoices([]);
    const speech = stubSpeech();
    const screen = await renderWithProviders(<SpeechSettings />);
    const voice = screen.getByRole("combobox", { name: "Voice" });
    await expect.element(voice).toHaveAttribute("aria-disabled", "true");
    await expect.element(voice).toHaveTextContent("Device default");
    await screen.getByRole("button", { name: "Preview voice" }).click();
    expect(speech.spokenTexts()).toEqual(["Hi, this is my voice!"]);
  });

  test("the same button stops the voice preview and resets when speech ends", async () => {
    const speech = stubSpeech();
    preventSpeechEnd(speech.speak);
    const screen = await renderWithProviders(<SpeechSettings />);
    const preview = screen.getByRole("button", { name: "Preview voice" });
    const stop = screen.getByRole("button", { name: "Stop voice preview" });

    preview.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(stop).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(speech.cancel).toHaveBeenCalledTimes(1);
    expect(speech.speak).toHaveBeenCalledTimes(1);
    await expect.element(preview).toHaveFocus();

    await preview.click();
    await expect.element(stop).toBeVisible();
    endUtterance(lastUtterance(speech.speak));
    await expect.element(preview).toBeVisible();
    await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
  });

  test("reports a failed voice preview and lets the user try again", async () => {
    expectConsoleWarning(
      "Playback failed",
      new Error("Speech failed: synthesis-failed"),
    );
    const speech = stubSpeech();
    failSpeech(speech.speak);
    const screen = await renderWithProviders(<SpeechSettings />);
    const preview = screen.getByRole("button", { name: "Preview voice" });

    await preview.click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Couldn't speak");
    await expect.element(preview).toBeEnabled();
  });

  test("lists local then online voices alphabetically within each locale", async () => {
    stubVoices([
      { voiceURI: "us", name: "Alex", lang: "en-US" },
      { voiceURI: "zoe", name: "Zoe", lang: "en-GB", localService: false },
      { voiceURI: "reed", name: "Reed", lang: "en-GB" },
      { voiceURI: "amy", name: "Amy", lang: "en-GB", localService: false },
      { voiceURI: "daniel", name: "Daniel", lang: "en-GB" },
    ]);
    const screen = await renderWithProviders(<SpeechSettings />);
    const voice = screen.getByRole("combobox", { name: "Voice" });

    await voice.click();
    const list = screen.getByRole("listbox").element();
    expect(Array.from(list.children, (item) => item.textContent)).toEqual([
      "British English",
      "Daniel",
      "Reed",
      "Amy (Online)",
      "Zoe (Online)",
      "American English",
      "Alex",
    ]);

    await screen.getByRole("option", { name: "Amy (Online)" }).click();
    await expect.element(voice).toHaveTextContent("Amy (Online)");
    expect(getSpeechParameters("en").voice?.voiceURI).toBe("amy");
  });

  test("removes only the exact locale suffix and keeps shortened names distinct", async () => {
    stubVoices([
      { voiceURI: "eddy", name: "Eddy", lang: "en-US" },
      {
        voiceURI: "eddy-us",
        name: "Eddy (English (United States))",
        lang: "en_US",
      },
      {
        voiceURI: "eddy-uk",
        name: "Eddy (English (United Kingdom))",
        lang: "en-US",
      },
      { voiceURI: "enhanced", name: "Eddy (Enhanced)", lang: "en-US" },
    ]);
    const screen = await renderWithProviders(<SpeechSettings />);

    await screen.getByRole("combobox", { name: "Voice" }).click();
    await expect
      .element(screen.getByRole("option", { name: "Eddy (Enhanced)" }))
      .toBeVisible();
    await expect
      .element(
        screen.getByRole("option", { name: "Eddy (English (United Kingdom))" }),
      )
      .toBeVisible();
    await screen.getByRole("option", { name: "Eddy (2)" }).click();
    expect(getSpeechParameters("en").voice?.voiceURI).toBe("eddy-us");
  });

  test("distinguishes same-name voices within a locale and saves the chosen variant", async () => {
    stubVoices([
      { voiceURI: "us-1", name: "Samantha", lang: "en-US" },
      { voiceURI: "us-2", name: "Samantha", lang: "en_US" },
      { voiceURI: "gb-1", name: "Samantha", lang: "en-GB" },
    ]);
    const screen = await renderWithProviders(<SpeechSettings />);
    const voice = screen.getByRole("combobox", { name: "Voice" });
    await voice.click();
    await expect
      .element(screen.getByRole("option", { name: "Samantha", exact: true }))
      .toBeVisible();
    await screen.getByRole("option", { name: "Samantha (2)" }).click();
    await expect.element(voice).toHaveTextContent("Samantha (2)");
    expect(readStoredPreferences("speech-preferences")).toMatchObject({
      voiceIds: { en: "us-2" },
    });
  });

  test.each(["", "shared"])(
    "keeps a single selection for voices sharing URI %j",
    async (voiceURI) => {
      const first = { voiceURI, name: "Samantha", lang: "en-US" };
      const second = { voiceURI, name: "Alex", lang: "en-US" };
      stubVoices([first, second]);
      const screen = await renderWithProviders(<SpeechSettings />);
      const voice = screen.getByRole("combobox", { name: "Voice" });
      await voice.click();
      await expect
        .element(screen.getByRole("option", { name: "Alex" }))
        .toHaveAttribute("aria-selected", "false");
      await screen.getByRole("option", { name: "Alex" }).click();
      await expect.element(voice).toHaveTextContent("Alex");
      expect(getSpeechParameters("en").voice?.name).toBe("Alex");

      reloadPersistedStores();
      expect(getSpeechParameters("en").voice?.name).toBe("Alex");

      stubVoices([second, first]);
      await voice.click();
      await expect
        .element(screen.getByRole("option", { name: "Alex" }))
        .toHaveAttribute("aria-selected", "true");
      await expect
        .element(screen.getByRole("option", { name: "Samantha" }))
        .toHaveAttribute("aria-selected", "false");
      expect(getSpeechParameters("en").voice?.name).toBe("Alex");
    },
  );

  test("distinguishes voices with identical names, locales and empty URIs", async () => {
    const variant = { voiceURI: "", name: "Alex", lang: "en-US" };
    stubVoices([variant, variant]);
    const screen = await renderWithProviders(<SpeechSettings />);
    const voice = screen.getByRole("combobox", { name: "Voice" });
    await voice.click();
    await screen.getByRole("option", { name: "Alex (2)" }).click();
    await expect.element(voice).toHaveTextContent("Alex (2)");
    expect(getSpeechParameters("en").voice).toBe(
      speechSynthesis.getVoices()[1],
    );
  });

  test("groups voices under locale subheaders when multiple locales exist", async () => {
    stubVoices([
      { voiceURI: "us-1", name: "Samantha", lang: "en-US" },
      { voiceURI: "us-2", name: "Alex", lang: "en-US" },
      { voiceURI: "gb-1", name: "Daniel", lang: "en-GB" },
    ]);

    const screen = await renderWithProviders(<SpeechSettings />);

    await screen.getByRole("combobox", { name: "Voice" }).click();

    await expect
      .element(screen.getByText("American English"))
      .toBeInTheDocument();
    await expect
      .element(screen.getByText("British English"))
      .toBeInTheDocument();
    await expect
      .element(screen.getByRole("option", { name: "Daniel" }))
      .toBeInTheDocument();
  });

  test("merges underscore and hyphen voice locales under one subheader", async () => {
    stubVoices([
      { voiceURI: "us-1", name: "Samantha", lang: "en_US" },
      { voiceURI: "us-2", name: "Alex", lang: "en-US" },
      { voiceURI: "gb-1", name: "Daniel", lang: "en_GB" },
    ]);

    const screen = await renderWithProviders(<SpeechSettings />);

    await screen.getByRole("combobox", { name: "Voice" }).click();

    expect(screen.getByText("American English").all()).toHaveLength(1);
    await expect
      .element(screen.getByText("British English"))
      .toBeInTheDocument();
  });

  test("omits locale subheaders when all voices share one locale", async () => {
    stubVoices([
      { voiceURI: "us-1", name: "Samantha", lang: "en-US" },
      { voiceURI: "us-2", name: "Alex", lang: "en-US" },
    ]);

    const screen = await renderWithProviders(<SpeechSettings />);

    await screen.getByRole("combobox", { name: "Voice" }).click();

    await expect
      .element(screen.getByRole("option", { name: "Samantha" }))
      .toBeInTheDocument();
    await expect
      .element(screen.getByText("American English"))
      .not.toBeInTheDocument();
  });

  test("selects and persists a voice", async () => {
    stubVoices([
      { voiceURI: "us-1", name: "Samantha", lang: "en-US" },
      { voiceURI: "us-2", name: "Alex", lang: "en-US" },
    ]);
    const screen = await renderWithProviders(<SpeechSettings />);
    const voiceSelect = screen.getByRole("combobox", { name: "Voice" });

    await voiceSelect.click();
    await screen.getByRole("option", { name: "Alex" }).click();

    await expect.element(voiceSelect).toHaveTextContent("Alex");
    await vi.waitFor(() => {
      expect(readStoredPreferences("speech-preferences")).toMatchObject({
        voiceIds: { en: "us-2" },
      });
    });
  });

  test("shows the voice that will speak when no voice is saved for the language", async () => {
    stubVoices([
      { voiceURI: "us-1", name: "Samantha", lang: "en-US" },
      { voiceURI: "he-1", name: "Carmit", lang: "he-IL" },
    ]);
    setSpeechVoice("en", "us-1");
    setCommunicationLanguage("he");

    const screen = await renderWithProviders(<SpeechSettings />);

    await expect
      .element(screen.getByRole("combobox", { name: "קול" }))
      .toHaveTextContent("Carmit");
  });

  test("names voice locales in the UI language for a voice-only language", async () => {
    stubVoices([
      { voiceURI: "fa-1", name: "Dilara", lang: "fa-IR" },
      { voiceURI: "fa-2", name: "Farid", lang: "fa-AF" },
    ]);
    setCommunicationLanguage("fa");

    const screen = await renderWithProviders(<SpeechSettings />);

    await screen.getByRole("combobox", { name: "Voice" }).click();

    await expect
      .element(screen.getByText("Persian (Iran)"))
      .toBeInTheDocument();
  });

  test("formats speech sliders in the UI locale for a voice-only language", async () => {
    stubVoices([{ voiceURI: "fa-1", name: "Dilara", lang: "fa-IR" }]);
    setCommunicationLanguage("fa");

    const screen = await renderWithProviders(<SpeechSettings />);

    await expect
      .element(screen.getByRole("slider", { name: "Speech rate" }))
      .toHaveAttribute("aria-valuetext", "1.0×");
    await expect
      .element(screen.getByRole("slider", { name: "Pitch" }))
      .toHaveAttribute("aria-valuetext", "100%");
  });

  test("adjusts and persists rate, pitch, and volume", async () => {
    const screen = await renderWithProviders(<SpeechSettings />);
    const adjustments = [
      { name: "Speech rate", key: "{ArrowRight}", expected: 1.1 },
      { name: "Pitch", key: "{ArrowLeft}", expected: 0.9 },
      { name: "Volume", key: "{ArrowLeft}", expected: 0.9 },
    ];

    for (const { name, key, expected } of adjustments) {
      const slider = screen.getByRole("slider", { name });
      slider.element().focus();
      await userEvent.keyboard(key);
      expect(Number(slider.element().getAttribute("aria-valuenow"))).toBe(
        expected,
      );
    }

    await vi.waitFor(() => {
      expect(readStoredPreferences("speech-preferences")).toMatchObject({
        rate: 1.1,
        pitch: 0.9,
        volume: 0.9,
      });
    });
  });

  test("resets adjustments without changing saved voices, speaking or losing focus", async () => {
    const speech = stubSpeech();
    stubVoices([
      { voiceURI: "us-1", name: "Samantha", lang: "en-US" },
      { voiceURI: "us-2", name: "Alex", lang: "en-US" },
    ]);
    setSpeechVoice("en", "us-2");
    setSpeechVoice("he", "he-1");
    const screen = await renderWithProviders(<SpeechSettings />);
    const reset = screen.getByRole("button", {
      name: "Reset speech rate, pitch and volume",
    });
    await expect.element(reset).toHaveAttribute("aria-disabled", "true");
    await expect.element(reset).toHaveAttribute("tabindex", "-1");

    const sliders = ["Speech rate", "Pitch", "Volume"].map((name) =>
      screen.getByRole("slider", { name }),
    );
    for (const slider of sliders) {
      slider.element().focus();
      await userEvent.keyboard("{Home}");
      await expect.element(reset).not.toHaveAttribute("aria-disabled");
    }
    await userEvent.tab();
    await expect.element(reset).toHaveFocus();
    await userEvent.keyboard("{Enter}");

    await expect.element(reset).toHaveFocus();
    await expect.element(reset).toHaveAttribute("aria-disabled", "true");
    await expect
      .element(
        screen.getByText(
          "Speech rate, pitch and volume are at their defaults.",
        ),
      )
      .toHaveAttribute("aria-live", "polite");
    for (const slider of sliders) {
      await expect.element(slider).toHaveAttribute("aria-valuenow", "1");
    }
    await expect
      .element(screen.getByRole("combobox", { name: "Voice" }))
      .toHaveTextContent("Alex");
    expect(speech.speak).not.toHaveBeenCalled();
    await vi.waitFor(() => {
      expect(readStoredPreferences("speech-preferences")).toMatchObject({
        voiceIds: { en: "us-2", he: "he-1" },
        rate: 1,
        pitch: 1,
        volume: 1,
      });
    });
  });

  test("keeps volume above silence at the lowest setting", async () => {
    const screen = await renderWithProviders(<SpeechSettings />);
    const volumeSlider = screen.getByRole("slider", { name: "Volume" });

    volumeSlider.element().focus();
    await userEvent.keyboard("{Home}");

    await expect.element(volumeSlider).toHaveAttribute("aria-valuenow", "0.1");
    await expect.element(volumeSlider).toHaveAttribute("aria-valuetext", "10%");
  });
});
