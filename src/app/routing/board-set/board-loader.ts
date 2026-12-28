import {
  type Board,
  BoardNotFoundError,
  loadStoredBoard,
} from "@features/library";
import type { LoaderFunctionArgs } from "react-router";
import { ROUTE_ERROR_CODES, routeErrorResponse } from "../errors/route-error";

export const BOARD_ROUTE_ID = "board";

export async function boardLoader({
  params,
  request,
}: LoaderFunctionArgs): Promise<Board> {
  const { boardSetId, boardId } = params;
  if (!boardSetId || !boardId) {
    throw routeErrorResponse(ROUTE_ERROR_CODES.boardNotFound);
  }

  try {
    return await loadStoredBoard({ boardSetId, boardId }, request.signal);
  } catch (error) {
    if (error instanceof BoardNotFoundError) {
      throw routeErrorResponse(ROUTE_ERROR_CODES.boardNotFound);
    }

    throw error;
  }
}
