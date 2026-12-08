import { describe, expect, test, vi } from "vitest";
import { requestPersistentStorage } from "./request-persistent-storage";

describe("requestPersistentStorage", () => {
  test("swallows a rejected persist() promise without throwing", async () => {
    const persist = vi
      .spyOn(navigator.storage, "persist")
      .mockRejectedValue(new DOMException("Blocked", "SecurityError"));

    expect(() => requestPersistentStorage()).not.toThrow();
    await Promise.resolve();

    expect(persist).toHaveBeenCalledTimes(1);
  });
});
