import { BOARD_ROUTE_PATTERN, boardPath } from "@features/library";
import { isRecord } from "@shared/utils/is-record";
import { useTransition } from "react";
import {
  type NavigateOptions,
  useLocation,
  useMatch,
  useNavigate,
} from "react-router";

interface UseBoardRouteReturn {
  boardId: string | undefined;
  canGoBack: boolean;
  goBack: () => void;
  goToBoard: (
    targetBoardId: string,
    options?: Pick<NavigateOptions, "replace">,
  ) => void;
}

export function useBoardRoute(): UseBoardRouteReturn {
  const navigate = useNavigate();
  const match = useMatch(BOARD_ROUTE_PATTERN);
  const state: unknown = useLocation().state;
  const [isGoingBack, startTransition] = useTransition();

  const { boardSetId, boardId } = match?.params ?? {};
  const canGoBack =
    !isGoingBack &&
    Boolean(boardSetId) &&
    isRecord(state) &&
    state.fromBoardSetId === boardSetId;

  function goBack() {
    if (canGoBack) {
      // A second tap while the previous board loads could leave the board set.
      startTransition(() => navigate(-1));
    }
  }

  function goToBoard(
    targetBoardId: string,
    options?: Pick<NavigateOptions, "replace">,
  ) {
    if (!boardSetId || !targetBoardId || targetBoardId === boardId) {
      return;
    }

    // Only a push within this set guarantees that Back leads to another board.
    void navigate(
      boardPath({ boardSetId, boardId: targetBoardId }),
      options?.replace ? options : { state: { fromBoardSetId: boardSetId } },
    );
  }

  return { boardId, canGoBack, goBack, goToBoard };
}
