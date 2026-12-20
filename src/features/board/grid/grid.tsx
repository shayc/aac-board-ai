import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import { Fragment, type ReactNode, useState } from "react";
import { DraggableCell } from "./draggable-cell";
import {
  buildGrid,
  gridArrangementKey,
  type GridOrder,
  type GridPosition,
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

interface GridDrag {
  source: GridPosition | undefined;
  onDragStart: (position: GridPosition) => void;
  onDragEnd: () => void;
  onMove: (to: GridPosition) => void;
}

interface GridRowProps<Item> {
  items: readonly (Item | undefined)[];
  rowIndex: number;
  tabStopColumn: number | undefined;
  rowProps: GridRowDataAttributes | undefined;
  getItemKey: (item: Item) => string;
  renderItem: GridProps<Item>["renderItem"];
  drag: GridDrag | undefined;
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
  const arrangementKey = gridArrangementKey(grid, getItemKey);
  const { rootRef, rootProps, tabStopPosition, rememberMove } = useGridFocus(
    grid,
    getItemKey,
    arrangementKey,
  );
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

  const drag = onOrderChange
    ? {
        source: source?.position,
        onDragStart: (position: GridPosition) =>
          setSource({ position, arrangementKey }),
        onDragEnd: () => setSource(null),
        onMove: handleMove,
      }
    : undefined;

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
            drag={drag}
          />
        ))}
      </Stack>
    </Box>
  );
}

function getItemId(item: { id: string }): string {
  return item.id;
}

function GridRow<Item extends { id: string }>({
  items,
  rowIndex,
  tabStopColumn,
  rowProps,
  getItemKey,
  renderItem,
  drag,
}: GridRowProps<Item>) {
  function renderCell(item: Item | undefined, column: number) {
    const position = { row: rowIndex, column };
    const tabIndex = column === tabStopColumn ? 0 : -1;
    const content = item && (
      <Fragment key={getItemKey(item)}>
        {renderItem(item, { tabIndex })}
      </Fragment>
    );
    if (!drag) {
      return (
        <Stack key={column} {...gridCellProps(position)} sx={gridCellSx}>
          {content}
        </Stack>
      );
    }

    return (
      <DraggableCell
        key={column}
        position={position}
        isEmpty={!item}
        source={drag.source}
        onDragStart={() => drag.onDragStart(position)}
        onDragEnd={drag.onDragEnd}
        onMove={drag.onMove}
      >
        {content}
      </DraggableCell>
    );
  }

  return (
    <Stack {...rowProps} role="row" direction="row" sx={gridRowSx}>
      {items.map(renderCell)}
    </Stack>
  );
}
