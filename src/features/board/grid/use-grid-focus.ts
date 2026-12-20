import {
  type DOMAttributes,
  type FocusEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { useKeyboard } from "react-aria";
import {
  findFirstOccupiedPosition,
  gridArrangementKey,
  type GridCells,
  type GridPosition,
  isSameGridPosition,
} from "./grid-cells";
import { findGridKeyTarget, type GridKeyEvent } from "./grid-key-navigation";

const GRID_CELL_SELECTOR = "[role='gridcell']";
const GRID_FOCUSABLE_SELECTOR = "[tabindex]";

interface UseGridFocusReturn {
  rootRef: RefObject<HTMLDivElement | null>;
  rootProps: DOMAttributes<HTMLElement>;
  tabStopPosition: GridPosition;
  arrangementKey: string;
  rememberMove: (from: GridPosition, to: GridPosition) => void;
}

export function useGridFocus<Item extends object>(
  grid: GridCells<Item>,
  getItemKey: (item: Item) => string,
): UseGridFocusReturn {
  const rootRef = useRef<HTMLDivElement>(null);
  const pendingMove = useRef<{ itemKey: string; to: GridPosition } | null>(
    null,
  );
  const [rememberedPosition, setRememberedPosition] = useState<GridPosition>(
    () => findFirstOccupiedPosition(grid),
  );

  const { keyboardProps } = useKeyboard({
    onKeyDown: (event) => {
      const next = findKeyTargetElement(rootRef.current, grid, event);
      if (!next) {
        event.continuePropagation();

        return;
      }

      event.preventDefault();
      next.focus();
    },
  });

  const rememberedCell =
    grid[rememberedPosition.row]?.[rememberedPosition.column];
  const tabStopPosition = rememberedCell
    ? rememberedPosition
    : findFirstOccupiedPosition(grid);

  function itemKeyAt({ row, column }: GridPosition) {
    const item = grid[row]?.[column];
    return item && getItemKey(item);
  }

  // Keep the current tab stop until the parent applies the move.
  function rememberMove(from: GridPosition, to: GridPosition) {
    const itemKey = itemKeyAt(from);
    pendingMove.current = itemKey === undefined ? null : { itemKey, to };
  }

  const restoreLostFocus = useEffectEvent(() => {
    const move = pendingMove.current;
    pendingMove.current = null;
    if (document.activeElement !== document.body) {
      return;
    }

    const position =
      move && itemKeyAt(move.to) === move.itemKey ? move.to : tabStopPosition;
    const root = rootRef.current;
    const tabStop = root && findGridFocusableAt(root, position);
    tabStop?.focus();
  });

  // Depending on the grid array would restore focus on renders that reuse the cells.
  const arrangementKey = gridArrangementKey(grid, getItemKey);
  const previousArrangementKeyRef = useRef(arrangementKey);
  useEffect(() => {
    if (previousArrangementKeyRef.current === arrangementKey) {
      return;
    }

    previousArrangementKeyRef.current = arrangementKey;
    restoreLostFocus();
  }, [arrangementKey]);

  function handleFocus(event: FocusEvent<HTMLElement>) {
    const position = findGridPosition(event.target);
    if (position) {
      pendingMove.current = null;
      setRememberedPosition((remembered) =>
        isSameGridPosition(remembered, position) ? remembered : position,
      );
    }
  }

  return {
    rootRef,
    rootProps: { ...keyboardProps, onFocus: handleFocus },
    tabStopPosition,
    arrangementKey,
    rememberMove,
  };
}

interface TargetedGridKeyEvent extends GridKeyEvent {
  target: EventTarget | null;
}

function findKeyTargetElement(
  root: HTMLElement | null,
  grid: GridCells,
  event: TargetedGridKeyEvent,
): HTMLElement | null {
  const from = findGridPosition(event.target);
  if (!root || !from) {
    return null;
  }

  const direction = root.matches(":dir(rtl)") ? "rtl" : "ltr";
  const target = findGridKeyTarget(grid, from, event, direction);

  return target && findGridFocusableAt(root, target);
}

function findGridPosition(target: EventTarget | null): GridPosition | null {
  if (!(target instanceof Element)) {
    return null;
  }

  const cell = target.closest(GRID_CELL_SELECTOR);
  if (!cell) {
    return null;
  }

  const row = Number.parseInt(cell.getAttribute("aria-rowindex") ?? "", 10) - 1;
  const column =
    Number.parseInt(cell.getAttribute("aria-colindex") ?? "", 10) - 1;
  if (Number.isNaN(row) || Number.isNaN(column)) {
    return null;
  }

  return { row, column };
}

function findGridFocusableAt(
  root: HTMLElement,
  position: GridPosition,
): HTMLElement | null {
  return root.querySelector<HTMLElement>(
    `${GRID_CELL_SELECTOR}[aria-rowindex='${position.row + 1}'][aria-colindex='${position.column + 1}'] ${GRID_FOCUSABLE_SELECTOR}`,
  );
}
