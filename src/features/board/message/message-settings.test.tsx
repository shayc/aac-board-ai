import { assertDefined } from "@shared/testing/assert-defined";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { readStoredPreferences } from "@shared/testing/stored-preferences";
import { describe, expect, test, vi } from "vitest";
import { MessageSettings } from "./message-settings";

describe("MessageSettings", () => {
  test("keeps 16px between switch rows with 48px tap targets", async () => {
    const screen = await renderWithProviders(<MessageSettings />);
    const rows = screen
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

  test.each([
    {
      name: "Speak symbols when added",
      preference: "shouldPlayTiles",
      effect: "playing symbols when added",
    },
    {
      name: "Show images",
      preference: "areImagesVisible",
      effect: "images in the message bar",
    },
    {
      name: "Highlight while speaking",
      preference: "isHighlightingEnabled",
      effect: "highlighting while playing",
    },
    {
      name: "Clear after speaking",
      preference: "shouldClearAfterPlayback",
      effect: "clearing after playing",
    },
  ])(
    "turns off $effect and persists the choice",
    async ({ name, preference }) => {
      const screen = await renderWithProviders(<MessageSettings />);
      const toggle = screen.getByRole("switch", { name });

      await expect.element(toggle).toBeChecked();
      await toggle.click();

      await expect.element(toggle).not.toBeChecked();
      await vi.waitFor(() =>
        expect(readStoredPreferences("message-preferences")).toMatchObject({
          [preference]: false,
        }),
      );
    },
  );
});
