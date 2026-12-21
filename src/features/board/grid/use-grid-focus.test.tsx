import { assertDefined } from "@shared/testing/assert-defined";
import { nextFrame } from "@shared/testing/next-frame";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { describe, expect, test, vi } from "vitest";
import { type Locator, userEvent } from "vitest/browser";
import { getCellPosition } from "../testing/get-cell-position";
import { rowMajorOrder } from "../testing/row-major-order";
import { Grid, type GridItemProps } from "./grid";

interface TestItem {
  id: string;
  label: string;
}

function makeItems(...ids: number[]): TestItem[] {
  return ids.map((id) => ({ id: String(id), label: `Item ${id}` }));
}

function renderButton(item: TestItem, props: GridItemProps) {
  return <button {...props}>{item.label}</button>;
}

async function press(
  item: Locator,
  key: string,
  modifiers: {
    ctrlKey?: boolean;
    metaKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
  } = {},
) {
  item.element().focus();
  let sequence = `{${key}}`;
  if (modifiers.shiftKey) {
    sequence = `{Shift>}${sequence}{/Shift}`;
  }

  if (modifiers.altKey) {
    sequence = `{Alt>}${sequence}{/Alt}`;
  }

  if (modifiers.metaKey) {
    sequence = `{Meta>}${sequence}{/Meta}`;
  }

  if (modifiers.ctrlKey) {
    sequence = `{Control>}${sequence}{/Control}`;
  }

  await userEvent.keyboard(sequence);
}

/** Scrolls away from the first tile, then replaces the items so it regains focus. */
async function returnLostFocusAfterScrolling(shouldKeepScroll?: () => boolean) {
  function renderGrid(items: TestItem[]) {
    return (
      <div style={{ width: 375, height: 200 }}>
        <Grid
          aria-label="Board"
          items={items}
          order={rowMajorOrder(items, 1)}
          shouldKeepScroll={shouldKeepScroll}
          renderItem={renderButton}
        />
      </div>
    );
  }

  const screen = await renderWithProviders(
    renderGrid(makeItems(1, 2, 3, 4, 5, 6)),
  );
  const scroller = screen.getByRole("grid").element().parentElement;
  assertDefined(scroller);
  scroller.scrollTop = scroller.scrollHeight;
  const { scrollTop } = scroller;

  await screen.rerender(renderGrid(makeItems(7, 8, 9, 10, 11, 12)));
  await expect
    .element(screen.getByRole("button", { name: "Item 7" }))
    .toHaveFocus();
  // WebKit scrolls to a focused element after focus() returns.
  await nextFrame();
  await nextFrame();

  return { screen, scroller, scrollTop };
}

describe("useGridFocus", () => {
  describe("tab stops", () => {
    test("puts only the first grid item in the initial tab order", async () => {
      const items = makeItems(1, 2, 3);

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          order={rowMajorOrder(items, 3)}
          items={items}
          renderItem={renderButton}
        />,
      );

      const item1Button = screen.getByRole("button", { name: "Item 1" });
      const item2Button = screen.getByRole("button", { name: "Item 2" });
      const item3Button = screen.getByRole("button", { name: "Item 3" });

      await expect.element(item1Button).toHaveAttribute("tabindex", "0");
      await expect.element(item2Button).toHaveAttribute("tabindex", "-1");
      await expect.element(item3Button).toHaveAttribute("tabindex", "-1");
    });

    test("makes the first non-empty cell tabbable when the first cell is empty", async () => {
      const items = makeItems(1, 2);

      const order = [
        [null, "2"],
        ["1", null],
      ];

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={order}
          renderItem={renderButton}
        />,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });

      expect(getCellPosition(item2)).toEqual({ row: 0, column: 1 });
      expect(getCellPosition(item1)).toEqual({ row: 1, column: 0 });

      await expect.element(item2).toHaveAttribute("tabindex", "0");
      await expect.element(item1).toHaveAttribute("tabindex", "-1");
    });

    test("keeps a tab stop and leaves outside focus alone when the tab stop's cell empties", async () => {
      const oldItems = makeItems(1, 2, 3, 4);
      const newItems = makeItems(5);

      const screen = await renderWithProviders(
        <div>
          <button>Outside</button>
          <Grid
            aria-label="Board"
            items={oldItems}
            order={rowMajorOrder(oldItems, 2)}
            renderItem={renderButton}
          />
        </div>,
      );

      screen.getByRole("button", { name: "Item 4" }).element().focus();
      screen.getByRole("button", { name: "Outside" }).element().focus();

      await screen.rerender(
        <div>
          <button>Outside</button>
          <Grid
            aria-label="Board"
            items={newItems}
            order={rowMajorOrder(newItems, 2)}
            renderItem={renderButton}
          />
        </div>,
      );

      const item5 = screen.getByRole("button", { name: "Item 5" });

      await expect.element(item5).toHaveAttribute("tabindex", "0");
      await expect
        .element(screen.getByRole("button", { name: "Outside" }))
        .toHaveFocus();
    });

    test("leaves focus outside the grid when it re-renders with the same items", async () => {
      const items = makeItems(1, 2, 3, 4);

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={rowMajorOrder(items, 2)}
          renderItem={renderButton}
        />,
      );

      const item1 = screen.getByRole("button", { name: "Item 1" });
      item1.element().focus();
      item1.element().blur();

      await screen.rerender(
        <Grid
          aria-label="Renamed board"
          items={items}
          order={rowMajorOrder(items, 2)}
          renderItem={renderButton}
        />,
      );

      await expect
        .element(screen.getByRole("grid", { name: "Renamed board" }))
        .toBeInTheDocument();
      expect(document.activeElement).toBe(document.body);
    });

    test("leaves focus outside the grid when it re-renders with equal items in a new array", async () => {
      const items = makeItems(1, 2, 3, 4);
      const equalItems = makeItems(1, 2, 3, 4);

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={rowMajorOrder(items, 2)}
          renderItem={renderButton}
        />,
      );

      const item1 = screen.getByRole("button", { name: "Item 1" });
      item1.element().focus();
      item1.element().blur();

      await screen.rerender(
        <Grid
          aria-label="Board"
          items={equalItems}
          order={rowMajorOrder(equalItems, 2)}
          renderItem={renderButton}
        />,
      );

      expect(document.activeElement).toBe(document.body);
    });

    test("returns lost focus to the remembered cell when the grid changes", async () => {
      const oldItems = makeItems(1, 2, 3, 4);
      const newItems = makeItems(5, 6, 7, 8);

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={oldItems}
          order={rowMajorOrder(oldItems, 2)}
          renderItem={renderButton}
        />,
      );

      const focusedButton = screen
        .getByRole("button", { name: "Item 2" })
        .element();
      focusedButton.focus();

      await screen.rerender(
        <Grid
          aria-label="Board"
          items={newItems}
          order={rowMajorOrder(newItems, 2)}
          renderItem={renderButton}
        />,
      );

      expect(focusedButton.isConnected).toBe(false);
      await expect
        .element(screen.getByRole("button", { name: "Item 6" }))
        .toHaveFocus();
    });

    test("returns lost focus when items with the same IDs remount under new keys", async () => {
      const items = makeItems(1, 2, 3, 4);

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={rowMajorOrder(items, 2)}
          getItemKey={(item) => `first/${item.id}`}
          renderItem={renderButton}
        />,
      );

      const focusedButton = screen
        .getByRole("button", { name: "Item 2" })
        .element();
      focusedButton.focus();

      await screen.rerender(
        <Grid
          aria-label="Board"
          items={items}
          order={rowMajorOrder(items, 2)}
          getItemKey={(item) => `second/${item.id}`}
          renderItem={renderButton}
        />,
      );

      expect(focusedButton.isConnected).toBe(false);
      await expect
        .element(screen.getByRole("button", { name: "Item 2" }))
        .toHaveFocus();
    });

    test("keeps the scroll position when lost focus returns to a tile in another column", async () => {
      const oldItems = makeItems(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12);
      const newItems = makeItems(
        13,
        14,
        15,
        16,
        17,
        18,
        19,
        20,
        21,
        22,
        23,
        24,
      );

      const screen = await renderWithProviders(
        <div style={{ width: 375, height: 400 }}>
          <Grid
            aria-label="Board"
            items={oldItems}
            order={rowMajorOrder(oldItems, 6)}
            renderItem={renderButton}
          />
        </div>,
      );
      const scroller = screen.getByRole("grid").element().parentElement;

      await userEvent.click(screen.getByRole("button", { name: "Item 2" }));
      await screen.rerender(
        <div style={{ width: 375, height: 400 }}>
          <Grid
            aria-label="Board"
            items={newItems}
            order={rowMajorOrder(newItems, 6)}
            renderItem={renderButton}
          />
        </div>,
      );

      await expect
        .element(screen.getByRole("button", { name: "Item 14" }))
        .toHaveFocus();
      expect(scroller?.scrollWidth).toBeGreaterThan(scroller?.clientWidth ?? 0);
      expect(scroller?.scrollLeft).toBe(0);
    });

    test("scrolls to the tile that lost focus returns to", async () => {
      const { screen } = await returnLostFocusAfterScrolling();

      await expect
        .element(screen.getByRole("button", { name: "Item 7" }))
        .toBeInViewport({ ratio: 1 });
    });

    test("keeps the scroll position when lost focus returns and the caller asks for it", async () => {
      const { scroller, scrollTop } = await returnLostFocusAfterScrolling(
        () => true,
      );

      expect(scrollTop).toBeGreaterThan(0);
      expect(scroller.scrollTop).toBe(scrollTop);
    });
  });

  describe("arrow navigation", () => {
    test.each([
      { key: "ArrowUp", target: "Item 2" },
      { key: "ArrowDown", target: "Item 8" },
      { key: "ArrowLeft", target: "Item 4" },
      { key: "ArrowRight", target: "Item 6" },
    ])("moves focus to the adjacent cell on $key", async ({ key, target }) => {
      const items = makeItems(1, 2, 3, 4, 5, 6, 7, 8, 9);

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={rowMajorOrder(items, 3)}
          renderItem={renderButton}
        />,
      );
      const center = screen.getByRole("button", {
        name: "Item 5",
        exact: true,
      });

      await press(center, key);

      await expect
        .element(screen.getByRole("button", { name: target, exact: true }))
        .toHaveFocus();
    });

    test("falls back to the nearest diagonal cell when the arrow's line is empty", async () => {
      const items = makeItems(1, 2);

      const order = [
        ["1", null],
        [null, "2"],
      ];

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={order}
          renderItem={renderButton}
        />,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });

      await press(item1, "ArrowRight");

      await expect.element(item2).toHaveFocus();
    });

    test("prefers a farther in-line cell over a nearer diagonal one", async () => {
      const items = makeItems(1, 2, 3);

      const order = [
        ["1", null, "2"],
        [null, "3", null],
      ];

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={order}
          renderItem={renderButton}
        />,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });

      await press(item1, "ArrowRight");

      await expect.element(item2).toHaveFocus();
    });

    test("stays in place when no focusable cell exists in the arrow's direction", async () => {
      const items = makeItems(1);

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          order={rowMajorOrder(items, 2)}
          items={items}
          renderItem={renderButton}
        />,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });

      await press(item1, "ArrowDown");

      await expect.element(item1).toHaveFocus();
    });

    test("leaves an arrow with no cell in its direction to outer handlers", async () => {
      const items = makeItems(1, 2);
      const handleOuterKeyDown = vi.fn();

      const screen = await renderWithProviders(
        <div role="presentation" onKeyDown={handleOuterKeyDown}>
          <Grid
            aria-label="Board"
            order={rowMajorOrder(items, 2)}
            items={items}
            renderItem={renderButton}
          />
        </div>,
      );

      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });

      await press(item2, "ArrowRight");

      await expect.element(item2).toHaveFocus();
      expect(handleOuterKeyDown).toHaveBeenCalledOnce();
    });

    test.each(["ctrlKey", "metaKey", "shiftKey", "altKey"] as const)(
      "leaves an arrow pressed with %s to outer handlers",
      async (modifier) => {
        const items = makeItems(1, 2, 3, 4, 5, 6, 7, 8, 9);
        const handleOuterKeyDown = vi.fn();

        const screen = await renderWithProviders(
          <div role="presentation" onKeyDown={handleOuterKeyDown}>
            <Grid
              aria-label="Board"
              items={items}
              order={rowMajorOrder(items, 3)}
              renderItem={renderButton}
            />
          </div>,
        );
        const center = screen.getByRole("button", {
          name: "Item 5",
          exact: true,
        });

        await press(center, "ArrowRight", { [modifier]: true });

        await expect.element(center).toHaveFocus();
        expect(handleOuterKeyDown).toHaveBeenCalledWith(
          expect.objectContaining({ key: "ArrowRight" }),
        );
      },
    );
  });

  describe("Home and End", () => {
    test("Home skips empty cells and lands on the first focusable cell in the row", async () => {
      const items = makeItems(1, 2, 3);

      const order = [
        ["1", null, null],
        [null, "2", "3"],
      ];

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={order}
          renderItem={renderButton}
        />,
      );

      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });
      const item3 = screen.getByRole("button", { name: "Item 3", exact: true });

      await press(item3, "Home");

      await expect.element(item2).toHaveFocus();
    });

    test("End skips empty cells and lands on the last focusable cell in the row", async () => {
      const items = makeItems(1, 2, 3);

      const order = [
        ["1", "2", null],
        [null, null, "3"],
      ];

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={order}
          renderItem={renderButton}
        />,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });

      await press(item1, "End");

      await expect.element(item2).toHaveFocus();
    });

    test("Ctrl+Home skips empty cells at the start of the grid", async () => {
      const items = makeItems(2, 3, 4);

      const order = [
        [null, "2"],
        ["3", "4"],
      ];

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={order}
          renderItem={renderButton}
        />,
      );

      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });
      const item4 = screen.getByRole("button", { name: "Item 4", exact: true });

      await press(item4, "Home", { ctrlKey: true });

      await expect.element(item2).toHaveFocus();
    });

    test("Ctrl+End skips empty cells at the end of the grid", async () => {
      const items = makeItems(1, 2, 3);

      const order = [
        ["1", "2"],
        ["3", null],
      ];

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          items={items}
          order={order}
          renderItem={renderButton}
        />,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item3 = screen.getByRole("button", { name: "Item 3", exact: true });

      await press(item1, "End", { ctrlKey: true });

      await expect.element(item3).toHaveFocus();
    });

    test("Meta+Home and Meta+End focus the first and last grid cells", async () => {
      const items = makeItems(1, 2, 3, 4);

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          order={rowMajorOrder(items, 2)}
          items={items}
          renderItem={renderButton}
        />,
      );

      const item1 = screen.getByRole("button", {
        name: "Item 1",
        exact: true,
      });
      const item4 = screen.getByRole("button", {
        name: "Item 4",
        exact: true,
      });

      await press(item1, "End", { metaKey: true });
      await expect.element(item4).toHaveFocus();

      await press(item4, "Home", { metaKey: true });
      await expect.element(item1).toHaveFocus();
    });

    test("Shift+Home does not move focus", async () => {
      const items = makeItems(1, 2, 3);

      const screen = await renderWithProviders(
        <Grid
          aria-label="Board"
          order={rowMajorOrder(items, 3)}
          items={items}
          renderItem={renderButton}
        />,
      );

      const item3 = screen.getByRole("button", { name: "Item 3", exact: true });

      await press(item3, "Home", { shiftKey: true });

      await expect.element(item3).toHaveFocus();
    });

    test("Home on the first cell leaves the key to outer handlers", async () => {
      const items = makeItems(1, 2, 3);
      const handleOuterKeyDown = vi.fn();

      const screen = await renderWithProviders(
        <div role="presentation" onKeyDown={handleOuterKeyDown}>
          <Grid
            aria-label="Board"
            order={rowMajorOrder(items, 3)}
            items={items}
            renderItem={renderButton}
          />
        </div>,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });

      await press(item1, "Home");

      await expect.element(item1).toHaveFocus();
      expect(handleOuterKeyDown).toHaveBeenCalledOnce();
    });
  });

  describe("right-to-left navigation", () => {
    test("ArrowRight moves to the previous column", async () => {
      const items = makeItems(1, 2);

      const screen = await renderWithProviders(
        <div dir="rtl">
          <Grid
            aria-label="Board"
            order={rowMajorOrder(items, 2)}
            items={items}
            renderItem={renderButton}
          />
        </div>,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });

      await press(item2, "ArrowRight");

      await expect.element(item1).toHaveFocus();
    });

    test("ArrowLeft moves to the next column", async () => {
      const items = makeItems(1, 2);

      const screen = await renderWithProviders(
        <div dir="rtl">
          <Grid
            aria-label="Board"
            order={rowMajorOrder(items, 2)}
            items={items}
            renderItem={renderButton}
          />
        </div>,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });

      await press(item1, "ArrowLeft");

      await expect.element(item2).toHaveFocus();
    });

    test("ArrowUp and ArrowDown are unaffected by direction", async () => {
      const items = makeItems(1, 2);

      const order = [
        ["1", null],
        ["2", null],
      ];

      const screen = await renderWithProviders(
        <div dir="rtl">
          <Grid
            aria-label="Board"
            items={items}
            order={order}
            renderItem={renderButton}
          />
        </div>,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item2 = screen.getByRole("button", { name: "Item 2", exact: true });

      await press(item1, "ArrowDown");
      await expect.element(item2).toHaveFocus();

      await press(item2, "ArrowUp");
      await expect.element(item1).toHaveFocus();
    });

    test("Home moves to the first cell of the row in document order", async () => {
      const items = makeItems(1, 2, 3, 4, 5, 6);

      const screen = await renderWithProviders(
        <div dir="rtl">
          <Grid
            aria-label="Board"
            order={rowMajorOrder(items, 3)}
            items={items}
            renderItem={renderButton}
          />
        </div>,
      );

      const item4 = screen.getByRole("button", { name: "Item 4", exact: true });
      const item6 = screen.getByRole("button", { name: "Item 6", exact: true });

      await press(item6, "Home");

      await expect.element(item4).toHaveFocus();
    });

    test("End moves to the last cell of the row in document order", async () => {
      const items = makeItems(1, 2, 3, 4, 5, 6);

      const screen = await renderWithProviders(
        <div dir="rtl">
          <Grid
            aria-label="Board"
            order={rowMajorOrder(items, 3)}
            items={items}
            renderItem={renderButton}
          />
        </div>,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item3 = screen.getByRole("button", { name: "Item 3", exact: true });

      await press(item1, "End");

      await expect.element(item3).toHaveFocus();
    });

    test("Ctrl+Home moves to the first cell in document order", async () => {
      const items = makeItems(1, 2, 3, 4);

      const screen = await renderWithProviders(
        <div dir="rtl">
          <Grid
            aria-label="Board"
            order={rowMajorOrder(items, 2)}
            items={items}
            renderItem={renderButton}
          />
        </div>,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item4 = screen.getByRole("button", { name: "Item 4", exact: true });

      await press(item4, "Home", { ctrlKey: true });

      await expect.element(item1).toHaveFocus();
    });

    test("Ctrl+End moves to the last cell in document order", async () => {
      const items = makeItems(1, 2, 3, 4);

      const screen = await renderWithProviders(
        <div dir="rtl">
          <Grid
            aria-label="Board"
            order={rowMajorOrder(items, 2)}
            items={items}
            renderItem={renderButton}
          />
        </div>,
      );

      const item1 = screen.getByRole("button", { name: "Item 1", exact: true });
      const item4 = screen.getByRole("button", { name: "Item 4", exact: true });

      await press(item1, "End", { ctrlKey: true });

      await expect.element(item4).toHaveFocus();
    });
  });
});
