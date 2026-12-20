import Stack from "@mui/material/Stack";
import { type ReactNode, useRef } from "react";
import { useDrag, useDrop } from "react-aria";
import { type GridPosition, isSameGridPosition } from "./grid-cells";
import { gridCellProps, gridCellSx } from "./grid-layout";

const CELL_TYPE = "application/x-aac-board-cell";

interface DraggableCellProps {
  position: GridPosition;
  source: GridPosition | undefined;
  isEmpty: boolean;
  children: ReactNode;
  onStart: () => void;
  onEnd: () => void;
  onMove: (to: GridPosition) => void;
}

export function DraggableCell({
  position,
  source,
  isEmpty,
  children,
  onStart,
  onEnd,
  onMove,
}: DraggableCellProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Leave keyboard and assistive technology activation to the tile button.
  const { dragProps } = useDrag({
    hasDragButton: true,
    // Only this grid knows the source. No tile content leaves the app.
    getItems: () => [{ [CELL_TYPE]: "move" }],
    getAllowedDropOperations: () => ["move"],
    onDragStart: onStart,
    onDragEnd: onEnd,
  });
  const isSource = !!source && isSameGridPosition(source, position);
  const { dropProps, isDropTarget } = useDrop({
    ref,
    // Disabled targets let external file drops reach the app shell.
    isDisabled: !source || isSource,
    getDropOperation(types) {
      return types.has(CELL_TYPE) ? "move" : "cancel";
    },
    onDrop(event) {
      if (event.dropOperation === "move") {
        onMove(position);
      }
    },
  });

  // A drop can empty the source before the browser sends dragend. Keep
  // that listener attached so React Aria can finish the drag session.
  const sourceProps = isEmpty
    ? { draggable: false, onDragEnd: dragProps.onDragEnd }
    : dragProps;

  return (
    <Stack
      {...gridCellProps(position)}
      ref={ref}
      {...sourceProps}
      {...dropProps}
      sx={[
        gridCellSx,
        {
          opacity: isSource ? 0.5 : 1,
          outline: isDropTarget ? "3px solid" : undefined,
          outlineColor: "primary.main",
        },
      ]}
    >
      {children}
    </Stack>
  );
}
