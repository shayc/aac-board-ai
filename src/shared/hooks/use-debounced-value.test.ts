import { describe, expect, onTestFinished, test, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import { useDebouncedValue } from "./use-debounced-value";

const DELAY = 50;

describe("useDebouncedValue", () => {
  test("holds the previous value until the delay elapses, then updates", async () => {
    const { result, rerender } = await renderHook(
      ({ value }: { value: string } = { value: "a" }) =>
        useDebouncedValue(value, DELAY),
      { initialProps: { value: "a" } },
    );

    await rerender({ value: "b" });
    expect(result.current).toBe("a");

    await expect.poll(() => result.current).toBe("b");
  });

  test("restarts the delay when the value changes again", async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });

    const { result, rerender, act } = await renderHook(
      ({ value }: { value: string } = { value: "a" }) =>
        useDebouncedValue(value, DELAY),
      { initialProps: { value: "a" } },
    );

    await rerender({ value: "b" });
    await act(() => vi.advanceTimersByTime(DELAY / 2));

    await rerender({ value: "c" });
    await act(() => vi.advanceTimersByTime(DELAY / 2));
    expect(result.current).toBe("a");

    await act(() => vi.advanceTimersByTime(DELAY / 2));
    expect(result.current).toBe("c");
  });
});
