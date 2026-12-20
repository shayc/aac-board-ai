import { describe, expect, test } from "vitest";
import { parseScanningPreferences } from "./scanning-preferences-store";

const DEFAULTS = {
  isEnabled: false,
  method: "auto",
  intervalMs: 1200,
};

describe("parseScanningPreferences", () => {
  test("uses scanning defaults when no preferences are stored", () => {
    expect(parseScanningPreferences(undefined)).toEqual(DEFAULTS);
  });

  test.each([null, 800, "step", [true]])(
    "uses scanning defaults for invalid preferences %j",
    (stored) => {
      expect(parseScanningPreferences(stored)).toEqual(DEFAULTS);
    },
  );

  test("preserves valid scanning preferences", () => {
    const stored = { isEnabled: true, method: "step", intervalMs: 800 };

    expect(parseScanningPreferences(stored)).toEqual(stored);
  });

  test.each([
    { isEnabled: "yes" },
    { isEnabled: 1 },
    { method: "dwell" },
    { method: 2 },
    { intervalMs: "fast" },
    { intervalMs: NaN },
  ])("resets invalid scanning settings to their defaults for %o", (stored) => {
    expect(parseScanningPreferences(stored)).toEqual(DEFAULTS);
  });

  test.each([
    { intervalMs: 50, expected: 500 },
    { intervalMs: 60_000, expected: 5000 },
  ])(
    "clamps the scan interval from $intervalMs to $expected ms",
    ({ intervalMs, expected }) => {
      expect(parseScanningPreferences({ intervalMs }).intervalMs).toBe(
        expected,
      );
    },
  );
});
