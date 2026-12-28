import { type Message, restoreMessageDraft } from "@features/board";
import {
  type BoardSummary,
  getBoardSetRecord,
  listBoardSummaries,
} from "@features/library";
import type { LoaderFunctionArgs } from "react-router";
import { ROUTE_ERROR_CODES, routeErrorResponse } from "../errors/route-error";

export const BOARD_SET_ROUTE_ID = "board-set";

interface BoardSetRouteData {
  /** Undefined for a set that isn't stored; the board loader reports it. */
  rootBoardId: string | undefined;
  boards: BoardSummary[];
  restoredMessage: Message;
}

export async function boardSetLoader({
  params,
}: LoaderFunctionArgs): Promise<BoardSetRouteData> {
  const { boardSetId } = params;
  if (!boardSetId) {
    throw routeErrorResponse(ROUTE_ERROR_CODES.boardSetNotFound);
  }

  // The message stays mounted between boards in the same set.
  const [boardSet, boards, restoredMessage] = await Promise.all([
    getBoardSetRecord(boardSetId),
    listBoardSummaries(boardSetId),
    restoreMessageDraft(),
  ]);

  return { rootBoardId: boardSet?.rootBoardId, boards, restoredMessage };
}
