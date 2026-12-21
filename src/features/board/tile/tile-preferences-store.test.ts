import { describe, expect, test } from "vitest";
import { parseTilePreferences } from "./tile-preferences-store";

const DEFAULTS = {
  saturation: 1,
  brightness: 1,
  areBordersVisible: false,
  labelPlacement: "top",
};

describe("parseTilePreferences", () => {
  test("uses tile defaults when no preferences are stored", () => {
    expect(parseTilePreferences(undefined)).toEqual(DEFAULTS);
  });

  test.each([null, 0.4, "hidden", [true]])(
    "uses tile defaults for invalid preferences %j",
    (stored) => {
      expect(parseTilePreferences(stored)).toEqual(DEFAULTS);
    },
  );

  test.each(["bottom", "hidden"])(
    "preserves valid tile preferences with label placement %s",
    (labelPlacement) => {
      const stored = {
        saturation: 0.4,
        brightness: 0.8,
        areBordersVisible: true,
        labelPlacement,
      };

      expect(parseTilePreferences(stored)).toEqual(stored);
    },
  );

  test.each([
    { saturation: "high" },
    { saturation: NaN },
    { brightness: "dim" },
    { brightness: NaN },
    { areBordersVisible: "no" },
    { areBordersVisible: 0 },
    { labelPlacement: "center" },
  ])("resets invalid tile settings to their defaults for %o", (stored) => {
    expect(parseTilePreferences(stored)).toEqual(DEFAULTS);
  });

  test.each([
    { saturation: -0.5, expected: 0 },
    { saturation: 5, expected: 1 },
  ])(
    "clamps tile saturation from $saturation to $expected",
    ({ saturation, expected }) => {
      expect(parseTilePreferences({ saturation }).saturation).toBe(expected);
    },
  );

  test.each([
    { brightness: 0.1, expected: 0.5 },
    { brightness: 5, expected: 1 },
  ])(
    "clamps tile brightness from $brightness to $expected",
    ({ brightness, expected }) => {
      expect(parseTilePreferences({ brightness }).brightness).toBe(expected);
    },
  );
});
