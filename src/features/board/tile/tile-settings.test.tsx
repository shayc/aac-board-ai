import { setCommunicationLanguage } from "@shared/language/language-store";
import { assertDefined } from "@shared/testing/assert-defined";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { readStoredPreferences } from "@shared/testing/stored-preferences";
import { tabToNextControl } from "@shared/testing/tab-to-next-control";
import { describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { TileSettings } from "./tile-settings";

describe("TileSettings", () => {
  test("axe checks pass for tile settings", async () => {
    const screen = await renderWithProviders(<TileSettings />);
    await expect
      .element(screen.getByRole("slider", { name: "Color intensity" }))
      .toBeVisible();

    await expectNoA11yViolations(screen.container);
  });

  test("previews three square tiles without adding controls", async () => {
    const screen = await renderWithProviders(
      <div style={{ width: 320 }}>
        <TileSettings />
      </div>,
    );
    const preview = screen.getByText("Preview").element().closest("[inert]");
    assertDefined(preview);
    expect(preview.querySelector("button, [tabindex]")).toBeNull();
    const images = preview.querySelectorAll("img");
    expect(images).toHaveLength(3);
    for (const image of images) {
      await expect.poll(() => image.naturalWidth).toBeGreaterThan(0);
    }
    for (const label of ["music", "like", "what"]) {
      await expect.element(screen.getByText(label)).toBeVisible();
    }
    const folder = screen
      .getByTestId("ChevronRightIcon")
      .element().parentElement;
    assertDefined(folder);
    expect(folder).toHaveTextContent("what");
    const { width, height } = folder.getBoundingClientRect();
    expect(width).toBeCloseTo(height, 0);
  });

  test("updates the preview in place as tile settings change", async () => {
    const screen = await renderWithProviders(<TileSettings />);
    const chevron = screen.getByTestId("ChevronRightIcon").element();
    const folder = chevron.parentElement;
    assertDefined(folder);
    const label = screen.getByText("what").element();
    const image = folder.querySelector("img");
    assertDefined(image);
    const initial = folder.getBoundingClientRect();
    expect(label.getBoundingClientRect().top).toBeLessThan(
      chevron.getBoundingClientRect().top,
    );

    await screen.getByRole("button", { name: "Below" }).click();
    expect(label.getBoundingClientRect().top).toBeGreaterThan(
      chevron.getBoundingClientRect().top,
    );
    await screen.getByRole("switch", { name: "Show borders" }).click();
    expect(getComputedStyle(folder).borderTopWidth).toBe("4px");
    expect(folder.getBoundingClientRect().height).toBe(initial.height);

    const fill = getComputedStyle(folder).backgroundColor;
    screen.getByRole("slider", { name: "Color intensity" }).element().focus();
    await userEvent.keyboard("{Home}");
    expect(getComputedStyle(folder).backgroundColor).not.toBe(fill);

    screen.getByRole("slider", { name: "Brightness" }).element().focus();
    await userEvent.keyboard("{Home}");
    await expect.element(image).toHaveStyle({ filter: "brightness(0.5)" });
  });

  test("renders the tile controls", async () => {
    const screen = await renderWithProviders(<TileSettings />);

    const saturationSlider = screen.getByRole("slider", {
      name: "Color intensity",
    });
    const bordersSwitch = screen.getByRole("switch", {
      name: "Show borders",
    });

    await expect.element(saturationSlider).toBeVisible();
    expect(saturationSlider.element().getAttribute("aria-valuenow")).toBe("1");
    await expect
      .element(saturationSlider)
      .toHaveAttribute("aria-valuetext", "100%");

    const brightnessSlider = screen.getByRole("slider", { name: "Brightness" });

    await expect.element(brightnessSlider).toBeVisible();
    await expect
      .element(brightnessSlider)
      .toHaveAttribute("aria-valuetext", "100%");

    await expect.element(bordersSwitch).not.toBeChecked();
    await expect
      .element(screen.getByRole("button", { name: "Above" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(screen.getByRole("button", { name: "Below" }))
      .toHaveAttribute("aria-pressed", "false");
    await expect
      .element(screen.getByRole("button", { name: "Hidden" }))
      .toHaveAttribute("aria-pressed", "false");
  });

  test("formats color intensity in the UI locale when the language has no UI translation", async () => {
    setCommunicationLanguage("fa");

    const screen = await renderWithProviders(<TileSettings />);

    await expect
      .element(screen.getByRole("slider", { name: "Color intensity" }))
      .toHaveAttribute("aria-valuetext", "100%");
  });

  test.each([
    { keys: "{Home}", name: "Above" },
    { keys: "{ArrowRight}", name: "Below" },
    { keys: "{End}", name: "Hidden" },
  ])(
    "shows focus around the selected $name segment",
    async ({ keys, name }) => {
      const screen = await renderWithProviders(<TileSettings />);
      await tabToNextControl();
      await userEvent.keyboard(keys + " ");

      const option = screen.getByRole("button", { name });
      await expect.element(option).toHaveFocus();
      await expect.element(option).toHaveStyle({ outlineStyle: "solid" });
      await expect.element(option.getByTestId("CheckIcon")).toBeVisible();
    },
  );

  test.each([
    ["fr", "Masqués"],
    ["de", "Ausgeblendet"],
  ])("keeps the selected label intact in %s", async (locale, label) => {
    setCommunicationLanguage(locale);
    const screen = await renderWithProviders(
      <div style={{ width: 311 }}>
        <TileSettings />
      </div>,
    );
    const hidden = screen.getByRole("button", { name: label });
    const initialWidth = hidden.element().clientWidth;
    await hidden.click();
    await expect.element(hidden).toHaveAttribute("aria-pressed", "true");
    const button = hidden.element();
    expect(button.clientWidth).toBe(initialWidth);
    const range = document.createRange();
    assertDefined(button.lastChild);
    range.selectNodeContents(button.lastChild);
    expect(range.getBoundingClientRect().height).toBeLessThanOrEqual(
      parseFloat(getComputedStyle(button).lineHeight),
    );
    expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
  });

  test("keeps focus and changes arrow direction when Hebrew labels fit again", async () => {
    setCommunicationLanguage("he");
    const panel = (width: number) => (
      <div style={{ width }}>
        <TileSettings />
      </div>
    );
    const screen = await renderWithProviders(panel(230));
    const above = screen.getByRole("button", { name: "מעל" });
    const below = screen.getByRole("button", { name: "מתחת" });
    above.element().focus();
    await userEvent.keyboard("{ArrowDown} ");
    await expect.element(below).toHaveAttribute("aria-pressed", "true");

    await screen.rerender(panel(420));
    await expect
      .poll(() => below.element().getBoundingClientRect().top)
      .toBe(above.element().getBoundingClientRect().top);
    await expect.element(below).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft} ");
    await expect
      .element(screen.getByRole("button", { name: "בלי כיתוב" }))
      .toHaveAttribute("aria-pressed", "true");
  });

  test("moves left to Below in RTL and saves the new placement", async () => {
    setCommunicationLanguage("he");
    const screen = await renderWithProviders(<TileSettings />);
    await tabToNextControl();
    await userEvent.keyboard("{ArrowLeft}{Enter}");
    await expect
      .element(screen.getByRole("button", { name: "מתחת" }))
      .toHaveAttribute("aria-pressed", "true");
    expect(readStoredPreferences("tile-preferences")).toMatchObject({
      labelPlacement: "bottom",
    });
  });

  test("persists tile border visibility when toggled", async () => {
    const screen = await renderWithProviders(<TileSettings />);

    const bordersSwitch = screen.getByRole("switch", {
      name: "Show borders",
    });

    await expect.element(bordersSwitch).not.toBeChecked();
    await bordersSwitch.click();

    await expect.element(bordersSwitch).toBeChecked();
    expect(readStoredPreferences("tile-preferences")).toMatchObject({
      areBordersVisible: true,
    });
  });

  test("persists tile saturation when color intensity is lowered", async () => {
    const screen = await renderWithProviders(<TileSettings />);

    const saturationSlider = screen.getByRole("slider", {
      name: "Color intensity",
    });

    saturationSlider.element().focus();
    await userEvent.keyboard("{ArrowLeft}");

    const valueNow = Number(
      saturationSlider.element().getAttribute("aria-valuenow"),
    );
    expect(valueNow).toBe(0.9);
    await expect
      .element(saturationSlider)
      .toHaveAttribute("aria-valuetext", "90%");
    await expect.element(screen.getByText("90%")).toBeVisible();

    expect(readStoredPreferences("tile-preferences")).toMatchObject({
      saturation: valueNow,
    });
  });

  test("persists tile brightness when brightness is lowered", async () => {
    const screen = await renderWithProviders(<TileSettings />);

    const brightnessSlider = screen.getByRole("slider", { name: "Brightness" });

    brightnessSlider.element().focus();
    await userEvent.keyboard("{ArrowLeft}");

    await expect
      .element(brightnessSlider)
      .toHaveAttribute("aria-valuetext", "95%");
    await expect.element(screen.getByText("95%")).toBeVisible();

    expect(readStoredPreferences("tile-preferences")).toMatchObject({
      brightness: 0.95,
    });
  });

  test.each([
    { name: "Brightness", lowest: "50%" },
    { name: "Color intensity", lowest: "0%" },
  ])("lowers $name to $lowest in ten steps", async ({ name, lowest }) => {
    const screen = await renderWithProviders(<TileSettings />);

    const slider = screen.getByRole("slider", { name });

    slider.element().focus();
    await userEvent.keyboard("{ArrowLeft>9/}");
    await expect.element(slider).not.toHaveAttribute("aria-valuetext", lowest);

    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(slider).toHaveAttribute("aria-valuetext", lowest);
  });

  test("keeps repeated label position controls synchronized and persists the choice", async () => {
    const screen = await renderWithProviders(
      <>
        <TileSettings />
        <TileSettings />
      </>,
    );

    const groups = screen.getByRole("group", { name: "Tile labels" }).all();
    expect(groups).toHaveLength(2);
    expect(
      new Set(
        groups.map((group) => group.element().getAttribute("aria-labelledby")),
      ).size,
    ).toBe(2);

    const [firstGroup] = groups;
    assertDefined(firstGroup);

    const below = firstGroup.getByRole("button", { name: "Below" });

    await expect.element(below).toHaveAttribute("aria-pressed", "false");
    await below.click();

    for (const group of groups) {
      await expect
        .element(group.getByRole("button", { name: "Below" }))
        .toHaveAttribute("aria-pressed", "true");
    }

    expect(readStoredPreferences("tile-preferences")).toMatchObject({
      labelPlacement: "bottom",
    });
  });
});
