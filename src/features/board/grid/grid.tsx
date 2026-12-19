import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import { Fragment, type ReactNode } from "react";
import { buildGrid, type GridOrder } from "./grid-cells";
import {
  gridCellSx,
  gridContentSx,
  gridRowSx,
  type GridSpacing,
  gridViewportSx,
} from "./grid-layout";
import { useGridFocus } from "./use-grid-focus";

/** The grid moves focus to the element that carries these, so every item must render one. */
export interface GridItemProps {
  tabIndex: number;
}

type GridRowDataAttributes = Record<`data-${string}`, string>;

interface GridProps<Item extends { id: string }> {
  "aria-label": string;
  items: readonly Item[];
  order: GridOrder;
  spacing?: GridSpacing;
  rowProps?: GridRowDataAttributes;
  /** For IDs that can name different items across renders, so each remounts. */
  getItemKey?: (item: Item) => string;
  renderItem: (item: Item, props: GridItemProps) => ReactNode;
}

export function Grid<Item extends { id: string }>({
  "aria-label": ariaLabel,
  items,
  order,
  spacing = "xs",
  rowProps,
  getItemKey = getItemId,
  renderItem,
}: GridProps<Item>) {
  const grid = buildGrid(items, order);
  const { rootRef, rootProps, tabStopPosition } = useGridFocus(
    grid,
    getItemKey,
  );
  const rowCount = grid.length;
  const columnCount = grid[0]?.length ?? 0;

  // The scroller needs a parent to query its available size for scroll padding.
  return (
    <Box sx={{ containerType: "size", height: "100%" }}>
      <Box sx={gridViewportSx(spacing)}>
        <Stack
          {...rootProps}
          ref={rootRef}
          role="grid"
          aria-label={ariaLabel}
          direction="column"
          sx={gridContentSx({ rowCount, columnCount, spacing })}
        >
          {grid.map((row, rowIndex) => (
            <GridRow
              key={rowIndex}
              items={row}
              rowIndex={rowIndex}
              tabStopColumn={
                rowIndex === tabStopPosition.row
                  ? tabStopPosition.column
                  : undefined
              }
              rowProps={rowProps}
              getItemKey={getItemKey}
              renderItem={renderItem}
            />
          ))}
        </Stack>
      </Box>
    </Box>
  );
}

function getItemId(item: { id: string }): string {
  return item.id;
}

interface GridRowProps<Item extends { id: string }> {
  items: readonly (Item | undefined)[];
  rowIndex: number;
  tabStopColumn: number | undefined;
  rowProps: GridRowDataAttributes | undefined;
  getItemKey: (item: Item) => string;
  renderItem: (item: Item, props: GridItemProps) => ReactNode;
}

function GridRow<Item extends { id: string }>({
  items,
  rowIndex,
  tabStopColumn,
  rowProps,
  getItemKey,
  renderItem,
}: GridRowProps<Item>) {
  return (
    <Stack {...rowProps} role="row" direction="row" sx={gridRowSx}>
      {items.map((item, columnIndex) => (
        <GridCell
          key={columnIndex}
          item={item}
          rowIndex={rowIndex}
          columnIndex={columnIndex}
          isTabStop={columnIndex === tabStopColumn}
          getItemKey={getItemKey}
          renderItem={renderItem}
        />
      ))}
    </Stack>
  );
}

interface GridCellProps<Item extends { id: string }> {
  item: Item | undefined;
  rowIndex: number;
  columnIndex: number;
  isTabStop: boolean;
  getItemKey: (item: Item) => string;
  renderItem: (item: Item, props: GridItemProps) => ReactNode;
}

function GridCell<Item extends { id: string }>({
  item,
  rowIndex,
  columnIndex,
  isTabStop,
  getItemKey,
  renderItem,
}: GridCellProps<Item>) {
  return (
    <Stack
      role="gridcell"
      aria-rowindex={rowIndex + 1}
      aria-colindex={columnIndex + 1}
      sx={gridCellSx}
    >
      {item && (
        <Fragment key={getItemKey(item)}>
          {renderItem(item, { tabIndex: isTabStop ? 0 : -1 })}
        </Fragment>
      )}
    </Stack>
  );
}
