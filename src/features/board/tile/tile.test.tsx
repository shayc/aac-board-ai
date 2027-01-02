import type { BoardAction, BoardButton } from "@features/library";
import {
  createTheme,
  ThemeProvider as MUIThemeProvider,
} from "@mui/material/styles";
import { assertDefined } from "@shared/testing/assert-defined";
import {
  contrastRatio,
  paint,
  relativeLuminance,
  type Rgb,
  WCAG_NON_TEXT_CONTRAST,
  WCAG_TEXT_CONTRAST,
} from "@shared/testing/contrast";
import { TEST_IMAGE_SRC } from "@shared/testing/test-image";
import { ThemeProvider } from "@shared/theme/theme-provider";
import { Fragment, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import { render, type RenderResult } from "vitest-browser-react";
import type { Locator } from "vitest/browser";
import { Tile } from "./tile";
import {
  setTileBordersVisible,
  setTileBrightness,
  setTileLabelPlacement,
  setTileSaturation,
  TILE_BRIGHTNESS,
} from "./tile-preferences-store";

const cssVariableTheme = createTheme({
  cssVariables: { colorSchemeSelector: "class" },
  colorSchemes: { light: true, dark: true },
  transitions: { duration: { short: 0 } },
});

function renderInTheme(ui: ReactNode) {
  return render(
    <MUIThemeProvider theme={cssVariableTheme}>{ui}</MUIThemeProvider>,
  );
}

function makeButton(overrides: Partial<BoardButton>): BoardButton {
  return { id: "button", label: "Word", actions: [], ...overrides };
}

function tileElement(overrides: Partial<BoardButton>) {
  return (
    <Tile
      button={makeButton(overrides)}
      language="en"
      tabIndex={0}
      onActivate={vi.fn()}
    />
  );
}

function channelDistance(
  [red, green, blue]: Rgb,
  [otherRed, otherGreen, otherBlue]: Rgb,
): number {
  return Math.max(
    Math.abs(red - otherRed),
    Math.abs(green - otherGreen),
    Math.abs(blue - otherBlue),
  );
}

function styleOf(tile: Locator): CSSStyleDeclaration {
  return getComputedStyle(tile.element());
}

function backgroundLuminance(tile: Locator): number {
  return relativeLuminance(paint(styleOf(tile).backgroundColor));
}

function Unhoverable({ children }: { children: ReactNode }) {
  return <div style={{ pointerEvents: "none" }}>{children}</div>;
}

async function paintTileAtBrightness(
  brightness: number,
  overrides: Partial<BoardButton>,
): Promise<Rgb> {
  setTileBrightness(brightness);
  // A pointer left by another test can tint the measured colors.
  const screen = await renderInTheme(
    <Unhoverable>{tileElement(overrides)}</Unhoverable>,
  );
  const styles = styleOf(screen.getByRole("button", { name: "Word" }));
  const painted = paint(styles.backgroundColor, styles.borderTopColor);
  await screen.unmount();

  return painted;
}

function renderTilesInScheme(
  colorScheme: "light" | "dark",
  ...backgroundColors: string[]
) {
  return renderInTheme(
    <Unhoverable>
      <div style={{ colorScheme }}>
        {backgroundColors.map((backgroundColor) => (
          <Fragment key={backgroundColor}>
            {tileElement({ label: backgroundColor, backgroundColor })}
          </Fragment>
        ))}
      </div>
    </Unhoverable>,
  );
}

function scale([red, green, blue]: Rgb, factor: number): Rgb {
  return [red * factor, green * factor, blue * factor];
}

async function measureLuminanceOnHover(backgroundColor?: string) {
  const screen = await renderInTheme(
    <>
      <Unhoverable>
        {tileElement({ label: "Resting", backgroundColor })}
      </Unhoverable>
      {tileElement({ label: "Hovered", backgroundColor })}
    </>,
  );
  const restingTile = screen.getByRole("button", { name: "Resting" });
  const hoveredTile = screen.getByRole("button", { name: "Hovered" });

  await hoveredTile.hover();

  return {
    resting: backgroundLuminance(restingTile),
    hovered: backgroundLuminance(hoveredTile),
  };
}

describe("Tile", () => {
  test("is named by its symbol label and keeps the symbol image decorative", async () => {
    const screen = await renderInTheme(
      tileElement({ label: "Cat", imageSrc: TEST_IMAGE_SRC }),
    );

    const tile = screen.getByRole("button", { name: "Cat" });
    await expect.element(tile).toBeVisible();
    expect(tile.element().querySelector("img")?.getAttribute("alt")).toBe("");
  });

  test.each<{ action: BoardAction; name: string }>([
    { action: { kind: "space" }, name: "Space" },
    { action: { kind: "backspace" }, name: "Backspace" },
    { action: { kind: "clear" }, name: "Clear message" },
    { action: { kind: "home" }, name: "Go home" },
    { action: { kind: "play" }, name: "Speak message" },
  ])("names an unlabeled $action.kind tile $name", async ({ action, name }) => {
    const screen = await renderInTheme(
      tileElement({ label: "", actions: [action] }),
    );

    await expect.element(screen.getByRole("button")).toHaveAccessibleName(name);
  });

  test.each<{ label: string; vocalization: string; name: string }>([
    { label: "Speak now", vocalization: "Read aloud", name: "Speak now" },
    { label: "", vocalization: "Read aloud", name: "Read aloud" },
  ])(
    "keeps the authored name $name on a command tile",
    async ({ label, vocalization, name }) => {
      const screen = await renderInTheme(
        tileElement({ label, vocalization, actions: [{ kind: "play" }] }),
      );

      await expect
        .element(screen.getByRole("button"))
        .toHaveAccessibleName(name);
    },
  );

  test.each<{ description: string; overrides: Partial<BoardButton> }>([
    {
      description: "only spelling",
      overrides: { actions: [{ kind: "spell", text: "A" }] },
    },
    {
      description: "only an unsupported action",
      overrides: { actions: [{ kind: "unsupported", raw: ":shift" }] },
    },
    {
      description: "two commands",
      overrides: { actions: [{ kind: "play" }, { kind: "clear" }] },
    },
    {
      description: "spelling and a command",
      overrides: { actions: [{ kind: "spell", text: "A" }, { kind: "play" }] },
    },
    {
      description: "a board link and a command",
      overrides: { linkedBoardId: "animals", actions: [{ kind: "home" }] },
    },
  ])(
    "keeps a tile with $description unnamed when it has no authored name",
    async ({ overrides }) => {
      const screen = await renderInTheme(
        tileElement({ label: "", ...overrides }),
      );

      await expect.element(screen.getByRole("button")).toHaveAccessibleName("");
    },
  );

  test("describes folder tiles as opening a board and gives word tiles no description", async () => {
    const screen = await renderInTheme(
      <>
        {tileElement({ label: "Animals", linkedBoardId: "animals" })}
        {tileElement({ label: "Cat" })}
      </>,
    );

    await expect
      .element(screen.getByRole("button", { name: "Animals" }))
      .toHaveAccessibleDescription("Opens board");
    await expect
      .element(screen.getByRole("button", { name: "Cat" }))
      .not.toHaveAccessibleDescription();
  });

  test.each([
    { placement: "top", direction: "ltr" },
    { placement: "top", direction: "rtl" },
    { placement: "bottom", direction: "ltr" },
    { placement: "bottom", direction: "rtl" },
    { placement: "hidden", direction: "ltr" },
    { placement: "hidden", direction: "rtl" },
  ] as const)(
    "points the folder chevron toward the trailing edge in $direction with $placement labels",
    async ({ placement, direction }) => {
      setTileLabelPlacement(placement);
      const screen = await renderInTheme(
        <div dir={direction} style={{ width: 88, height: 96 }}>
          {tileElement({
            label: "Activities",
            linkedBoardId: "activities",
            imageSrc: TEST_IMAGE_SRC,
          })}
        </div>,
      );
      const folder = screen.getByRole("button", { name: "Activities" });
      const icon = folder.element().querySelector("svg");
      assertDefined(icon);
      const tile = folder.element().getBoundingClientRect();
      const path = icon.querySelector("path");
      assertDefined(path);
      const chevron = path.getBoundingClientRect();

      expect(chevron.left).toBeGreaterThan(tile.left);
      expect(chevron.right).toBeLessThan(tile.right);
      expect(chevron.top).toBeGreaterThan(tile.top);
      expect(chevron.bottom).toBeLessThan(tile.bottom);
      expect(chevron.left < tile.left + tile.width / 2).toBe(
        direction === "rtl",
      );
      expect(chevron.top > tile.top + tile.height / 2).toBe(
        placement === "top",
      );
      expect(getComputedStyle(icon).transform).toBe(
        direction === "rtl" ? "matrix(-1, 0, 0, 1, 0, 0)" : "none",
      );
    },
  );

  test.each([
    "#000000",
    "#ffffff",
    "#808080",
    "#ff0000",
    "#ffeb3b",
    "#3f51b5",
    "rgba(0, 0, 0, 0.1)",
  ])("keeps the label readable on a %s background", async (backgroundColor) => {
    const screen = await renderInTheme(
      <Unhoverable>{tileElement({ backgroundColor })}</Unhoverable>,
    );
    const { color, backgroundColor: background } = styleOf(
      screen.getByRole("button", { name: "Word" }),
    );

    expect(contrastRatio(paint(color), paint(background))).toBeGreaterThan(
      WCAG_TEXT_CONTRAST,
    );
  });

  test.each([
    {
      description: "mid-tone",
      backgroundColor: "#3f51b5",
      areBordersVisible: true,
    },
    {
      description: "mid-tone",
      backgroundColor: "#3f51b5",
      areBordersVisible: false,
    },
    {
      description: "dark",
      backgroundColor: "#1e2127",
      areBordersVisible: true,
    },
    {
      description: "dark",
      backgroundColor: "#1e2127",
      areBordersVisible: false,
    },
  ])(
    "contrasts the folder chevron on $description tiles (borders=$areBordersVisible)",
    async ({ backgroundColor, areBordersVisible }) => {
      setTileBordersVisible(areBordersVisible);
      const screen = await renderInTheme(
        <Unhoverable>
          {tileElement({
            label: "Folder",
            backgroundColor,
            linkedBoardId: "folder",
          })}
          {tileElement({ label: "Word", backgroundColor })}
        </Unhoverable>,
      );
      const folder = screen.getByRole("button", { name: "Folder" });
      const icon = folder.element().querySelector("svg");
      assertDefined(icon);
      const background = styleOf(folder).backgroundColor;

      expect(icon.getAttribute("aria-hidden")).toBe("true");
      expect(
        contrastRatio(
          paint(background, getComputedStyle(icon).color),
          paint(background),
        ),
      ).toBeGreaterThan(WCAG_NON_TEXT_CONTRAST);
      expect(
        screen
          .getByRole("button", { name: "Word" })
          .element()
          .querySelector("svg"),
      ).toBeNull();
    },
  );

  test("separates near-white tiles from the light board without outlining pastels", async () => {
    const screen = await renderInTheme(
      <div style={{ colorScheme: "light", pointerEvents: "none" }}>
        {tileElement({ label: "White", backgroundColor: "#fff" })}
        {tileElement({ label: "Uncolored" })}
        {tileElement({ label: "Mint", backgroundColor: "#cef3e5" })}
      </div>,
    );

    function edgeContrast(name: string) {
      const tile = styleOf(screen.getByRole("button", { name }));
      return contrastRatio(
        paint(tile.backgroundColor),
        paint(tile.backgroundColor, tile.borderTopColor),
      );
    }

    expect(edgeContrast("White")).toBeGreaterThan(1);
    expect(edgeContrast("Uncolored")).toBeGreaterThan(1);
    expect(edgeContrast("Mint")).toBe(1);
  });

  test.each(["#ffffff", "#fff176", "#ffccaa", "#0000ff", "#000000"])(
    "keeps the board's own %s in the light theme",
    async (backgroundColor) => {
      const screen = await renderTilesInScheme("light", backgroundColor);
      const tile = screen.getByRole("button", { name: backgroundColor });

      expect(
        channelDistance(
          paint(styleOf(tile).backgroundColor),
          paint(backgroundColor),
        ),
      ).toBeLessThanOrEqual(1);
    },
  );

  test("keeps grays gray, dark and in order in the dark theme", async () => {
    const grays = ["#000000", "#808080", "#cccccc", "#ffffff"];
    const screen = await renderTilesInScheme("dark", ...grays);
    const painted = grays.map((gray) =>
      paint(
        styleOf(screen.getByRole("button", { name: gray })).backgroundColor,
      ),
    );
    const luminances = painted.map(relativeLuminance);

    for (const channels of painted) {
      expect(Math.max(...channels) - Math.min(...channels)).toBeLessThan(3);
    }
    expect(luminances).toEqual(luminances.toSorted((a, b) => a - b));
    expect(luminances.at(-1)).toBeLessThan(0.15);
  });

  test.each(["#ffffff", "#ffccaa", "#ccffaa", "#aaccff", "#ccaaff", "#ffffaa"])(
    "keeps black symbols and the label visible on a %s tile in the dark theme",
    async (backgroundColor) => {
      const screen = await renderTilesInScheme("dark", backgroundColor);
      const { color, backgroundColor: background } = styleOf(
        screen.getByRole("button", { name: backgroundColor }),
      );

      expect(
        contrastRatio(paint("#000000"), paint(background)),
      ).toBeGreaterThanOrEqual(WCAG_NON_TEXT_CONTRAST);
      expect(
        contrastRatio(paint(color), paint(background)),
      ).toBeGreaterThanOrEqual(WCAG_TEXT_CONTRAST);
    },
  );

  test.each([
    { pair: "peach and tan", first: "#ffccaa", second: "#ccaa88" },
    { pair: "yellow and brown", first: "#ffec9c", second: "#e8dacb" },
    { pair: "yellow and orange", first: "#ffcc00", second: "#ff8800" },
    { pair: "magenta and purple", first: "#ff32ff", second: "#7a1f78" },
    { pair: "white and gray", first: "#ffffff", second: "#cccccc" },
  ])("tells $pair tiles apart in the dark theme", async ({ first, second }) => {
    const screen = await renderTilesInScheme("dark", first, second);
    const colorOf = (name: string) =>
      paint(styleOf(screen.getByRole("button", { name })).backgroundColor);

    expect(channelDistance(colorOf(first), colorOf(second))).toBeGreaterThan(
      10,
    );
  });

  test.each(["#ffec9c", "#ffeb3b", "#ffff00", "#ffcc00"])(
    "gives a yellow %s tile a white label in the dark theme",
    async (backgroundColor) => {
      const screen = await renderTilesInScheme("dark", backgroundColor);
      const { color, backgroundColor: background } = styleOf(
        screen.getByRole("button", { name: backgroundColor }),
      );

      expect(paint(color)).toEqual([255, 255, 255]);
      expect(
        contrastRatio(paint(color), paint(background)),
      ).toBeGreaterThanOrEqual(WCAG_TEXT_CONTRAST);
    },
  );

  test("lightens a dark tile's background on hover", async () => {
    const { resting, hovered } = await measureLuminanceOnHover("#000000");

    expect(hovered).toBeGreaterThan(resting);
  });

  test.each([
    { description: "light", backgroundColor: "#ffffff" },
    { description: "uncolored", backgroundColor: undefined },
  ])(
    "darkens a $description tile's background on hover",
    async ({ backgroundColor }) => {
      const { resting, hovered } =
        await measureLuminanceOnHover(backgroundColor);

      expect(hovered).toBeLessThan(resting);
    },
  );

  test.each([
    {
      description: "in its own color",
      backgroundColor: "#ff0000",
      borderColor: "#00ff00",
    },
    {
      description: "see-through over the tile's color",
      backgroundColor: "rgba(0, 0, 0, 0.1)",
      borderColor: "rgba(255, 0, 0, 0.2)",
    },
  ])(
    "draws the border $description",
    async ({ backgroundColor, borderColor }) => {
      setTileBordersVisible(true);
      const screen = await renderInTheme(
        <Unhoverable>
          {tileElement({ label: "Bordered", backgroundColor, borderColor })}
        </Unhoverable>,
      );
      const styles = styleOf(screen.getByRole("button", { name: "Bordered" }));

      expect(
        channelDistance(
          paint(styles.backgroundColor, styles.borderTopColor),
          paint("#ffffff", backgroundColor, borderColor),
        ),
      ).toBeLessThanOrEqual(1);
    },
  );

  test("matches an unspecified border to the tile background on hover", async () => {
    setTileBordersVisible(true);
    const screen = await renderInTheme(
      tileElement({ label: "Bordered", backgroundColor: "#bbedc4" }),
    );
    const tile = screen.getByRole("button", { name: "Bordered" });

    await tile.hover();
    const styles = styleOf(tile);

    expect(
      channelDistance(
        paint(styles.backgroundColor, styles.borderTopColor),
        paint(styles.backgroundColor),
      ),
    ).toBeLessThanOrEqual(1);
  });

  test("hides the border without shifting the tile's content", async () => {
    const bordered = { backgroundColor: "#ff0000", borderColor: "#00ff00" };
    const contentOffset = (screen: RenderResult, name: string) => {
      const tile = screen.getByRole("button", { name }).element();
      const content = screen.getByText(name, { exact: true }).element();
      const tileBounds = tile.getBoundingClientRect();
      const contentBounds = content.getBoundingClientRect();

      return {
        top: contentBounds.top - tileBounds.top,
        left: contentBounds.left - tileBounds.left,
      };
    };

    setTileBordersVisible(true);
    const withBorders = await renderInTheme(
      tileElement({ label: "Bordered", ...bordered }),
    );
    const borderedOffset = contentOffset(withBorders, "Bordered");
    await withBorders.unmount();

    setTileBordersVisible(false);
    const withoutBorders = await renderInTheme(
      tileElement({ label: "Bordered", ...bordered }),
    );
    const borderless = styleOf(
      withoutBorders.getByRole("button", { name: "Bordered" }),
    );

    expect(
      channelDistance(
        paint(borderless.backgroundColor, borderless.borderTopColor),
        paint(borderless.backgroundColor),
      ),
    ).toBe(0);
    expect(contentOffset(withoutBorders, "Bordered")).toEqual(borderedOffset);
  });

  test("renders the background as gray at zero tile saturation", async () => {
    setTileSaturation(0);
    const screen = await renderInTheme(
      tileElement({ label: "Muted", backgroundColor: "#ff0000" }),
    );
    const channels = paint(
      styleOf(screen.getByRole("button", { name: "Muted" })).backgroundColor,
    );

    expect(Math.max(...channels) - Math.min(...channels)).toBeLessThanOrEqual(
      1,
    );
  });

  test.each([
    { description: "its own background color", backgroundColor: "#ffcc00" },
    { description: "the theme's background", backgroundColor: undefined },
    {
      description: "a translucent border",
      backgroundColor: "#ffffff",
      borderColor: "rgb(0 128 255 / 0.5)",
    },
  ])(
    "scales each color channel by the tile brightness with $description",
    async (colors) => {
      setTileBordersVisible(true);

      const bright = await paintTileAtBrightness(1, colors);
      const dimmed = await paintTileAtBrightness(TILE_BRIGHTNESS.min, colors);

      expect(
        channelDistance(dimmed, scale(bright, TILE_BRIGHTNESS.min)),
      ).toBeLessThanOrEqual(1);
    },
  );

  test.each(["#ffffff", "#ffeb3b", "#3f51b5"])(
    "keeps the label readable on a %s background at the lowest brightness",
    async (backgroundColor) => {
      setTileBrightness(TILE_BRIGHTNESS.min);

      const screen = await renderInTheme(
        <Unhoverable>{tileElement({ backgroundColor })}</Unhoverable>,
      );
      const { color, backgroundColor: background } = styleOf(
        screen.getByRole("button", { name: "Word" }),
      );

      expect(
        contrastRatio(paint(color), paint(background)),
      ).toBeGreaterThanOrEqual(WCAG_TEXT_CONTRAST);
    },
  );

  test("hands its button to the activation handler when clicked", async () => {
    const onActivate = vi.fn();
    const button = makeButton({ label: "Click me" });
    const screen = await renderInTheme(
      <Tile
        button={button}
        language="en"
        tabIndex={0}
        onActivate={onActivate}
      />,
    );

    await screen.getByRole("button", { name: "Click me" }).click();

    expect(onActivate).toHaveBeenCalledExactlyOnceWith(button);
  });

  test.each([
    { width: 96, height: 180, label: "w" },
    { width: 240, height: 104, label: "8" },
  ])(
    "scales a spelling key to the shorter side of a $width × $height tile",
    async ({ width, height, label }) => {
      const screen = await renderInTheme(
        <div style={{ width, height }}>
          {tileElement({ label, actions: [{ kind: "spell", text: label }] })}
        </div>,
      );

      await expect
        .element(screen.getByText(label))
        .toHaveStyle({ fontSize: "40px" });
    },
  );

  test("keeps words and long phrases at the same size on one line", async () => {
    const screen = await renderInTheme(
      <>
        <div style={{ width: 116, height: 124 }}>
          {tileElement({ label: "I" })}
        </div>
        <div style={{ width: 116, height: 124 }}>
          {tileElement({ label: "police officer" })}
        </div>
      </>,
    );

    const word = screen.getByText("I", { exact: true }).element();
    const phrase = screen.getByText("police officer").element();
    expect(getComputedStyle(word).fontSize).toBe("19px");
    expect(getComputedStyle(phrase).fontSize).toBe(
      getComputedStyle(word).fontSize,
    );
    expect(phrase.clientHeight).toBe(word.clientHeight);
    expect(phrase.scrollWidth).toBeGreaterThan(phrase.clientWidth);
    expect(getComputedStyle(phrase).textOverflow).toBe("ellipsis");
  });

  test.each([
    { size: "a small tile", width: 96, height: 96, fontSize: "14px" },
    { size: "a narrow, tall tile", width: 141, height: 224, fontSize: "15px" },
    { size: "a wide, short tile", width: 460, height: 124, fontSize: "17px" },
    { size: "a wide, tall tile", width: 460, height: 224, fontSize: "24px" },
    { size: "a large tile", width: 460, height: 400, fontSize: "34px" },
  ])(
    "sizes the symbol label to fit $size",
    async ({ width, height, fontSize }) => {
      const screen = await render(
        <ThemeProvider>
          <div style={{ width, height }}>
            {tileElement({ label: "Sized", imageSrc: TEST_IMAGE_SRC })}
          </div>
        </ThemeProvider>,
      );

      await expect.element(screen.getByText("Sized")).toHaveStyle({ fontSize });
    },
  );
});
