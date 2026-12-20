import { describe, expect, test } from "vitest";
import { isApplePlatform } from "./use-board-shortcut-labels";

describe("isApplePlatform", () => {
  test.each(["MacIntel", "macOS", "iPhone", "iPad"])(
    "recognizes %s as an Apple platform",
    (platform) => {
      expect(isApplePlatform(platform)).toBe(true);
    },
  );

  test.each(["Win32", "Windows", "Linux x86_64", "Android", "Chrome OS"])(
    "classifies %s as a non-Apple platform",
    (platform) => {
      expect(isApplePlatform(platform)).toBe(false);
    },
  );
});
