import { useState } from "react";
import type { GridOrder } from "./grid/grid-cells";

interface UseBoardOrderReturn {
  order: GridOrder;
  handleOrderChange: (order: GridOrder) => void;
}

export function useBoardOrder(
  boardInstanceKey: string,
  originalOrder: GridOrder,
): UseBoardOrderReturn {
  const [orders, setOrders] = useState<ReadonlyMap<string, GridOrder>>(
    () => new Map(),
  );
  const layoutKey = JSON.stringify([boardInstanceKey, originalOrder]);

  function handleOrderChange(next: GridOrder) {
    setOrders((previous) => new Map(previous).set(layoutKey, next));
  }

  return { order: orders.get(layoutKey) ?? originalOrder, handleOrderChange };
}
