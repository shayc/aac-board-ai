import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import { Fragment, type ReactNode, useState } from "react";
import { DraggableCell } from "./draggable-cell";
import {
  buildGrid,
  type GridOrder,
  type GridPosition,
  isSameGridPosition,
  swapGridCells,
} from "./grid-cells";
import {
  gridCellProps,
  gridCellSx,
  gridContentSx,
  gridRowSx,
  gridViewportSx,
} from "./grid-layout";
import { useGridFocus } from "./use-grid-focus";

/** The grid moves focus to the element that carries these, so every item must render one. */
export interface GridItemProps {
  tabIndex: number;
}

type GridRowDataAttributes = Record<`data-${string}`, string>;

interface GridProps<Item> {
  "aria-label": string;
  items: readonly Item[];
  order: GridOrder;
  rowProps?: GridRowDataAttributes;
  /** For IDs that can name different items across renders, so each remounts. */
  getItemKey?: (item: Item) => string;
  renderItem: (item: Item, props: GridItemProps) => ReactNode;
  /** Enables pointer dragging. The parent applies the requested order. */
  onOrderChange?: (order: GridOrder) => void;
}

interface DragSource {
  position: GridPosition;
  arrangementKey: string;
}

export function Grid<Item extends { id: string }>({
  "aria-label": ariaLabel,
  items,
  order,
  rowProps,
  getItemKey = getItemId,
  renderItem,
  onOrderChange,
}: GridProps<Item>) {
  const [source, setSource] = useState<DragSource | null>(null);
  const [dragResetKey, setDragResetKey] = useState(0);
  const grid = buildGrid(items, order);
  const { rootRef, rootProps, tabStopPosition, arrangementKey, rememberMove } =
    useGridFocus(grid, getItemKey);
  const rowCount = grid.length;
  const columnCount = grid[0]?.length ?? 0;

  // An interrupted drag may never send dragleave. Reset React Aria's
  // drop targets only in that case, keeping the cells stable on normal moves.
  if (source && (!onOrderChange || source.arrangementKey !== arrangementKey)) {
    setSource(null);
    setDragResetKey(dragResetKey + 1);
  }

  function handleMove(to: GridPosition) {
    if (!source || !onOrderChange) {
      return;
    }

    setSource(null);
    const next = swapGridCells(order, source.position, to);
    if (next === order) {
      return;
    }

    rememberMove(source.position, to);
    onOrderChange(next);
  }

  function renderRow(row: (Item | undefined)[], rowIndex: number) {
    return (
      <Stack
        key={rowIndex}
        {...rowProps}
        role="row"
        direction="row"
        sx={gridRowSx}
      >
        {row.map((item, column) => renderCell(item, { row: rowIndex, column }))}
      </Stack>
    );
  }

  function renderCell(item: Item | undefined, position: GridPosition) {
    const tabIndex = isSameGridPosition(position, tabStopPosition) ? 0 : -1;
    const content = item && (
      <Fragment key={getItemKey(item)}>
        {renderItem(item, { tabIndex })}
      </Fragment>
    );
    if (!onOrderChange) {
      return (
        <Stack
          key={position.column}
          {...gridCellProps(position)}
          sx={gridCellSx}
        >
          {content}
        </Stack>
      );
    }

    return (
      <DraggableCell
        key={position.column}
        position={position}
        isEmpty={!item}
        source={source?.position}
        onDragStart={() => setSource({ position, arrangementKey })}
        onDragEnd={() => setSource(null)}
        onMove={handleMove}
      >
        {content}
      </DraggableCell>
    );
  }

  return (
    <Box sx={gridViewportSx}>
      <Stack
        key={dragResetKey}
        {...rootProps}
        ref={rootRef}
        role="grid"
        aria-label={ariaLabel}
        direction="column"
        sx={(theme) => gridContentSx(theme, { rowCount, columnCount })}
      >
        {grid.map(renderRow)}
      </Stack>
    </Box>
  );
}

function getItemId(item: { id: string }): string {
  return item.id;
}
