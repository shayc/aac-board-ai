import { describe, expect, test, vi } from "vitest";
import { requestPersistentStorage } from "./request-persistent-storage";

describe("requestPersistentStorage", () => {
  test("ignores a rejected persist() promise", async () => {
    const persist = vi
      .spyOn(navigator.storage, "persist")
      .mockRejectedValue(new DOMException("Blocked", "SecurityError"));

    expect(() => requestPersistentStorage()).not.toThrow();
    await Promise.resolve();

    expect(persist).toHaveBeenCalledTimes(1);
  });
});
