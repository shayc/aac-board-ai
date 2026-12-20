import { renderWithProviders } from "@shared/testing/render-with-providers";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { getCellPosition } from "../testing/get-cell-position";
import { Grid } from "./grid";
import type { GridOrder } from "./grid-cells";

const ITEMS = [{ id: "Water" }, { id: "Food" }];
const ORDER = [
  ["Water", null],
  [null, "Food"],
] as const;
const SWAPPED_ORDER = [
  ["Food", null],
  [null, "Water"],
] as const;

function board(
  onOrderChange?: (order: GridOrder) => void,
  order: GridOrder = ORDER,
  boardId = "first",
) {
  return (
    <div style={{ width: 240, height: 340 }}>
      <Grid
        aria-label="Board"
        items={ITEMS}
        order={order}
        getItemKey={(item) => `${boardId}/${item.id}`}
        onOrderChange={onOrderChange}
        renderItem={(item, props) => <button {...props}>{item.id}</button>}
      />
    </div>
  );
}

describe("Grid dragging", () => {
  test("stays non-draggable without onOrderChange", async () => {
    const screen = await renderWithProviders(board());
    const water = screen.getByRole("button", { name: "Water" });
    expect(water.element().closest('[draggable="true"]')).toBeNull();
  });

  test("requests one swap and waits for the parent to update the order", async () => {
    const onChange = vi.fn();
    const screen = await renderWithProviders(board(onChange));
    const water = screen.getByRole("button", { name: "Water" });
    const food = screen.getByRole("button", { name: "Food" });
    await userEvent.dragAndDrop(water, food);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(SWAPPED_ORDER);
    expect(getCellPosition(water)).toEqual({ row: 0, column: 0 });
    expect(water.element()).toHaveAttribute("tabindex", "0");

    await screen.rerender(board(onChange, SWAPPED_ORDER));
    expect(getCellPosition(water)).toEqual({ row: 1, column: 1 });
    await expect.element(water).toHaveFocus();
  });

  test("a pending move cannot redirect focus on another board", async () => {
    const onChange = vi.fn();
    const screen = await renderWithProviders(board(onChange));
    const water = screen.getByRole("button", { name: "Water" });
    const food = screen.getByRole("button", { name: "Food" });
    water.element().focus();
    await userEvent.dragAndDrop(water, food);

    await screen.rerender(board(onChange, SWAPPED_ORDER, "other"));
    await expect.element(food).toHaveFocus();
  });

  test("ignores drops in another grid with identical items", async () => {
    const onChange = vi.fn();
    const screen = await renderWithProviders(
      <div style={{ display: "flex" }}>
        {board(onChange)}
        {board(onChange)}
      </div>,
    );
    const water = screen.getByRole("button", { name: "Water" });
    const food = screen.getByRole("button", { name: "Food" });
    await userEvent.dragAndDrop(water.first(), food.last());
    expect(onChange).not.toHaveBeenCalled();
  });

  test("dropping back on the source cancels and leaves the next drag usable", async () => {
    const onChange = vi.fn();
    const screen = await renderWithProviders(board(onChange));
    const water = screen.getByRole("button", { name: "Water" });
    await userEvent.dragAndDrop(water, screen.getByRole("gridcell").first());
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.dragAndDrop(
      water,
      screen.getByRole("button", { name: "Food" }),
    );
    expect(onChange).toHaveBeenCalledOnce();
  });

  test.each([
    { change: "board with the same tile IDs", boardId: "second", order: ORDER },
    {
      change: "layout",
      boardId: "first",
      order: [
        ["Water", "Food"],
        [null, null],
      ],
    },
  ])(
    "changing the $change mid-drag clears the old target",
    async ({ boardId, order }) => {
      const onChange = vi.fn();
      const screen = await renderWithProviders(board(onChange));
      const first = screen.getByRole("gridcell").first();
      const last = screen.getByRole("gridcell").last();
      const sourceOpacity = () =>
        Number(getComputedStyle(first.element()).opacity);
      const initialOpacity = sourceOpacity();
      const isTargetHighlighted = () =>
        getComputedStyle(last.element()).outlineStyle !== "none";

      async function startDrag() {
        const dataTransfer = new DataTransfer();
        // Browsers ignore effectAllowed writes on synthetic drags.
        Object.defineProperty(dataTransfer, "effectAllowed", {
          writable: true,
        });
        const drag = { bubbles: true, cancelable: true, dataTransfer };
        first.element().dispatchEvent(new DragEvent("dragstart", drag));
        await expect.poll(sourceOpacity).toBeLessThan(initialOpacity);
        return drag;
      }

      const drag = await startDrag();
      last.element().dispatchEvent(new DragEvent("dragenter", drag));
      await expect.poll(isTargetHighlighted).toBe(true);

      await screen.rerender(board(onChange, order, boardId));
      last.element().dispatchEvent(new DragEvent("drop", drag));
      await expect.poll(sourceOpacity).toBe(initialOpacity);
      expect(onChange).not.toHaveBeenCalled();

      const next = await startDrag();
      expect(isTargetHighlighted()).toBe(false);
      first.element().dispatchEvent(new DragEvent("dragend", next));
    },
  );

  test("lets file drops reach the parent", async () => {
    const onChange = vi.fn();
    const onDragEnter = vi.fn();
    const onDrop = vi.fn();
    const screen = await renderWithProviders(
      <div onDragEnter={onDragEnter} onDrop={onDrop}>
        {board(onChange)}
      </div>,
    );
    const water = screen.getByRole("button", { name: "Water" });
    const transfer = new DataTransfer();
    transfer.items.add(new File(["{}"], "board.obf"));
    const options = { bubbles: true, cancelable: true, dataTransfer: transfer };
    for (const type of ["dragenter", "dragover", "drop"]) {
      water.element().dispatchEvent(new DragEvent(type, options));
    }
    expect(onDragEnter).toHaveBeenCalledOnce();
    expect(onDrop).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });
});
