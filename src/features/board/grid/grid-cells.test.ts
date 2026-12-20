import { describe, expect, test } from "vitest";
import { swapGridCells } from "./grid-cells";

describe("swapGridCells", () => {
  test("swaps only the chosen occurrences and preserves the original order", () => {
    const order = [
      ["water", null, "water"],
      ["food", "help", null],
    ];
    const next = swapGridCells(
      order,
      { row: 0, column: 2 },
      { row: 1, column: 0 },
    );

    expect(next).toEqual([
      ["water", null, "food"],
      ["water", "help", null],
    ]);
    expect(order).toEqual([
      ["water", null, "water"],
      ["food", "help", null],
    ]);
  });

  test("keeps the order unchanged for an empty source, identical items or an invalid destination", () => {
    const order = [["water", null, "water"]];
    const water = { row: 0, column: 0 };

    expect(swapGridCells(order, { row: 0, column: 1 }, water)).toBe(order);
    expect(swapGridCells(order, water, { row: 0, column: 2 })).toBe(order);
    expect(swapGridCells(order, water, { row: 1, column: 0 })).toBe(order);
  });
});
