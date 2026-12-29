import { assertDefined } from "@shared/testing/assert-defined";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { setTestViewport } from "@shared/testing/viewport";
import { describe, expect, test } from "vitest";
import { getCellPosition } from "../testing/get-cell-position";
import { rowMajorOrder } from "../testing/row-major-order";
import { Grid } from "./grid";

const PADDING_PX = { columns: 16, rows: 12 };
const OVERFLOW_HINT_PX = 8;
const GAP_PX = 8;
const MIN_CELL_SIZES_PX = { columns: 88, rows: 96 };

const SM_PADDING_PX = { columns: 24, rows: 16 };
const SM_OVERFLOW_HINT_PX = 16;

const AXES = {
  columns: {
    start: "left",
    end: "right",
    size: "width",
    scrollSize: "scrollWidth",
    clientSize: "clientWidth",
  },
  rows: {
    start: "top",
    end: "bottom",
    size: "height",
    scrollSize: "scrollHeight",
    clientSize: "clientHeight",
  },
} as const;

type Axis = keyof typeof AXES;

async function renderAndMeasureTracks(
  axis: Axis,
  containerSize: number,
  tracks: number,
  {
    itemSize,
    scrollToTrack,
  }: { itemSize?: number; scrollToTrack?: number } = {},
) {
  const grid = await renderTracks(axis, containerSize, tracks, { itemSize });

  if (scrollToTrack !== undefined) {
    scrollTrackToStart(grid, axis, scrollToTrack);
  }

  return measureLayout(grid, axis);
}

async function renderTracks(
  axis: Axis,
  containerSize: number,
  tracks: number,
  { itemSize }: { itemSize?: number } = {},
) {
  const isColumns = axis === "columns";
  const items = Array.from({ length: tracks }, (_, index) => ({
    id: String(index + 1),
    label: `Item ${index + 1}`,
  }));

  const screen = await renderWithProviders(
    <div
      style={
        isColumns
          ? { width: containerSize, height: 400 }
          : { width: 400, height: containerSize }
      }
    >
      <Grid
        aria-label="Board"
        items={items}
        order={rowMajorOrder(items, isColumns ? tracks : 1)}
        renderItem={(item, props) => (
          <button
            {...props}
            style={{ flexShrink: 0, [AXES[axis].size]: itemSize }}
          >
            {item.label}
          </button>
        )}
      />
    </div>,
  );

  return screen.getByRole("grid").element();
}

function measureLayout(grid: Element, axis: Axis) {
  const scroller = grid.parentElement;
  assertDefined(scroller);

  const { start, end, size, scrollSize, clientSize } = AXES[axis];
  const { left, top } = scroller.getBoundingClientRect();
  const viewport = new DOMRect(
    left,
    top,
    scroller.clientWidth,
    scroller.clientHeight,
  );
  const cells = Array.from(grid.querySelectorAll("[role='gridcell']"), (cell) =>
    cell.getBoundingClientRect(),
  );
  const visibleCells = cells.filter(
    (cell) =>
      cell[start] >= viewport[start] - 0.5 && cell[end] <= viewport[end] + 0.5,
  );
  const firstVisibleCell = visibleCells.at(0);
  const lastVisibleCell = visibleCells.at(-1);
  const leadingCell = cells.find(
    (cell) =>
      cell[start] < viewport[start] - 0.5 && cell[end] > viewport[start],
  );
  const trailingCell = cells.find(
    (cell) => cell[start] < viewport[end] && cell[end] > viewport[end] + 0.5,
  );

  return {
    cellSize: cells[0]?.[size],
    visibleCellCount: visibleCells.length,
    leadingSpace: firstVisibleCell && firstVisibleCell[start] - viewport[start],
    trailingSpace: lastVisibleCell && viewport[end] - lastVisibleCell[end],
    leadingHint: leadingCell ? leadingCell[end] - viewport[start] : 0,
    trailingHint: trailingCell ? viewport[end] - trailingCell[start] : 0,
    overflows: scroller[scrollSize] > scroller[clientSize] + 1,
  };
}

function scrollTrackToStart(grid: Element, axis: Axis, index: number) {
  const selector = axis === "columns" ? "[role='gridcell']" : "[role='row']";
  const track = grid.querySelectorAll(selector).item(index);
  assertDefined(track);

  track.scrollIntoView({
    block: "start",
    inline: "start",
    behavior: "instant",
  });
}

describe("Grid", () => {
  describe("placement", () => {
    test("leaves out items the order does not name", async () => {
      const items = Array.from({ length: 10 }, (_, i) => ({
        id: String(i + 1),
        label: `Item ${i + 1}`,
      }));

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={[
            ["1", "2"],
            ["3", "4"],
          ]}
          renderItem={(item, props) => <button {...props}>{item.label}</button>}
        />,
      );

      const buttons = screen.getByRole("button").all();
      expect(buttons).toHaveLength(4);

      expect(
        screen.getByRole("button", { name: "Item 5", exact: true }).query(),
      ).toBeNull();
    });

    test("renders no items when there are none", async () => {
      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={[]}
          order={[
            [null, null],
            [null, null],
          ]}
          renderItem={(item: { id: string; label: string }, props) => (
            <button {...props}>{item.label}</button>
          )}
        />,
      );

      const buttons = screen.getByRole("button").query();
      expect(buttons).toBeNull();
    });

    test("places items by the order matrix", async () => {
      const items = [
        { id: "1", label: "Item 1" },
        { id: "2", label: "Item 2" },
        { id: "3", label: "Item 3" },
        { id: "4", label: "Item 4" },
      ];

      const order = [
        ["4", "3"],
        ["2", "1"],
      ];

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={order}
          renderItem={(item, props) => <button {...props}>{item.label}</button>}
        />,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });
      const item3 = screen.getByRole("button", { name: "Item 3", exact: true });
      const item4 = screen.getByRole("button", { name: "Item 4", exact: true });

      expect(getCellPosition(item4)).toEqual({ row: 0, column: 0 });
      expect(getCellPosition(item3)).toEqual({ row: 0, column: 1 });
      expect(getCellPosition(item2)).toEqual({ row: 1, column: 0 });
      expect(getCellPosition(item1)).toEqual({ row: 1, column: 1 });
    });

    test("shades empty cells without adding buttons or moving items", async () => {
      const items = [
        { id: "1", label: "Item 1" },
        { id: "2", label: "Item 2" },
      ];

      const order = [
        ["1", null],
        [null, "2"],
      ];

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={order}
          renderItem={(item, props) => <button {...props}>{item.label}</button>}
        />,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });

      expect(getCellPosition(item1)).toEqual({ row: 0, column: 0 });
      expect(getCellPosition(item2)).toEqual({ row: 1, column: 1 });

      const cells = screen.getByRole("gridcell");
      const transparent = { backgroundColor: "transparent" };
      await expect.element(cells.nth(0)).toHaveStyle(transparent);
      await expect.element(cells.nth(1)).not.toHaveStyle(transparent);

      const allButtons = screen.getByRole("button").all();
      expect(allButtons).toHaveLength(2);
    });

    test("ignores unknown IDs in the order matrix", async () => {
      const items = [
        { id: "1", label: "Item 1" },
        { id: "2", label: "Item 2" },
      ];

      const order = [
        ["1", "999"],
        ["2", null],
      ];

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={order}
          renderItem={(item, props) => <button {...props}>{item.label}</button>}
        />,
      );

      const buttons = screen.getByRole("button").all();
      expect(buttons).toHaveLength(2);
    });
  });

  describe("responsive sizing", () => {
    test("keeps both overflow hints when scrollbars reduce the number of whole tiles that fit", async () => {
      const items = Array.from({ length: 36 }, (_, i) => ({ id: String(i) }));
      // Exactly three whole tiles plus a hint fit on each axis before scrollbars.
      const screen = await renderWithProviders(
        <div style={{ width: 312, height: 332 }}>
          <style>{"::-webkit-scrollbar { display: block; }"}</style>
          <Grid
            aria-label="Board"
            items={items}
            order={rowMajorOrder(items, 6)}
            renderItem={(item, props) => <button {...props}>{item.id}</button>}
          />
        </div>,
      );
      const grid = screen.getByRole("grid").element();

      expect(measureLayout(grid, "columns").trailingHint).toBeCloseTo(
        OVERFLOW_HINT_PX,
        0,
      );
      expect(measureLayout(grid, "rows").trailingHint).toBeCloseTo(
        OVERFLOW_HINT_PX,
        0,
      );
    });

    const FIT_CASES = [
      { axis: "columns", containerSize: 1000, tracks: 20, visible: 10 },
      { axis: "columns", containerSize: 1000, tracks: 4, visible: 4 },
      { axis: "columns", containerSize: 375, tracks: 20, visible: 3 },
      { axis: "rows", containerSize: 1000, tracks: 20, visible: 9 },
      { axis: "rows", containerSize: 1000, tracks: 4, visible: 4 },
      { axis: "rows", containerSize: 375, tracks: 20, visible: 3 },
    ] as const;

    test.each(FIT_CASES)(
      "fits $visible whole $axis into $containerSize px for a $tracks-track board",
      async ({ axis, containerSize, tracks, visible }) => {
        const grid = await renderTracks(axis, containerSize, tracks);
        const layout = measureLayout(grid, axis);
        const otherAxis = axis === "columns" ? "rows" : "columns";

        expect(layout.visibleCellCount).toBe(visible);
        expect(layout.cellSize).toBeGreaterThanOrEqual(MIN_CELL_SIZES_PX[axis]);
        expect(layout.leadingSpace).toBeCloseTo(PADDING_PX[axis], 0);
        expect(layout.overflows).toBe(tracks > visible);
        expect(measureLayout(grid, otherAxis).overflows).toBe(false);

        const expectedTrailingSpace = layout.overflows
          ? GAP_PX + OVERFLOW_HINT_PX
          : PADDING_PX[axis];
        expect(layout.trailingSpace).toBeCloseTo(expectedTrailingSpace, 0);
      },
    );

    test.each(["columns", "rows"] as const)(
      "shows equal overflow hints at both edges for %s at scroll start",
      async (axis) => {
        const layout = await renderAndMeasureTracks(axis, 375, 20, {
          scrollToTrack: 5,
        });

        expect(layout.visibleCellCount).toBe(3);
        expect(layout.leadingHint).toBeGreaterThan(0);
        expect(Math.abs(layout.leadingHint - layout.trailingHint)).toBeLessThan(
          1,
        );
      },
    );

    test.each(["columns", "rows"] as const)(
      "shows only the leading overflow hint for %s at scroll end",
      async (axis) => {
        const layout = await renderAndMeasureTracks(axis, 375, 20, {
          scrollToTrack: 19,
        });

        expect(layout.visibleCellCount).toBe(3);
        expect(layout.leadingHint).toBeCloseTo(OVERFLOW_HINT_PX, 0);
        expect(layout.trailingSpace).toBeCloseTo(PADDING_PX[axis], 0);
      },
    );

    test.each(["columns", "rows"] as const)(
      "scrolls the hinted track of the %s into view when its item takes focus",
      async (axis) => {
        const grid = await renderTracks(axis, 375, 20);
        const item = grid.querySelectorAll("button").item(3);
        assertDefined(item);

        item.focus();

        // WebKit scrolls a focused item into view after focus() returns.
        await expect
          .poll(() => measureLayout(grid, axis).leadingHint)
          .toBeGreaterThan(0);
        await expect
          .poll(() => measureLayout(grid, axis).visibleCellCount)
          .toBe(3);
        await expect
          .poll(() => {
            const layout = measureLayout(grid, axis);

            return Math.abs(layout.leadingHint - layout.trailingHint);
          })
          .toBeLessThan(1);
      },
    );

    test.each(["columns", "rows"] as const)(
      "widens the padding and the hint of the %s on a screen at or above sm",
      async (axis) => {
        await setTestViewport(800, 600);

        const layout = await renderAndMeasureTracks(axis, 375, 20);

        expect(layout.visibleCellCount).toBe(3);
        expect(layout.leadingSpace).toBeCloseTo(SM_PADDING_PX[axis], 0);
        expect(layout.trailingSpace).toBeCloseTo(
          GAP_PX + SM_OVERFLOW_HINT_PX,
          0,
        );
        expect(layout.trailingHint).toBeCloseTo(SM_OVERFLOW_HINT_PX, 0);
      },
    );

    test.each(["columns", "rows"] as const)(
      "keeps %s at the fitted size when an item is larger than its cell",
      async (axis) => {
        const layout = await renderAndMeasureTracks(axis, 375, 20, {
          itemSize: 150,
        });

        expect(layout.visibleCellCount).toBe(3);
        expect(layout.trailingHint).toBeCloseTo(OVERFLOW_HINT_PX, 0);
      },
    );

    test.each(["columns", "rows"] as const)(
      "keeps %s at the minimum cell size in a container smaller than one cell",
      async (axis) => {
        const layout = await renderAndMeasureTracks(axis, 80, 1);

        expect(layout.cellSize).toBeGreaterThanOrEqual(MIN_CELL_SIZES_PX[axis]);
        expect(layout.overflows).toBe(true);
      },
    );
  });
});
