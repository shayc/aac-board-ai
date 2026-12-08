import { describe, expect, test, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import {
  isApplePlatform,
  useBoardShortcutLabels,
} from "./use-board-shortcut-labels";

describe("isApplePlatform", () => {
  test.each(["MacIntel", "macOS", "iPhone", "iPad"])(
    "%s uses Apple's key symbols",
    (platform) => {
      expect(isApplePlatform(platform)).toBe(true);
    },
  );

  test.each(["Win32", "Windows", "Linux x86_64", "Android", "Chrome OS"])(
    "%s uses key names",
    (platform) => {
      expect(isApplePlatform(platform)).toBe(false);
    },
  );
});

describe("useBoardShortcutLabels", () => {
  test("falls back to navigator.platform when userAgentData.platform is empty", async () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    if ("userAgentData" in navigator) {
      vi.spyOn(
        navigator as Navigator & { userAgentData: { platform: string } },
        "userAgentData",
        "get",
      ).mockReturnValue({ platform: "" });
    }

    const { result } = await renderHook(() => useBoardShortcutLabels());

    expect(result.current.play).toBe("⌘↩");
    expect(result.current.clear).toBe("⌘⌫");
  });
});
