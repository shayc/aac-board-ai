import { BOARD_ROUTE_PATTERN, boardPath } from "@features/library";
import { type NavigateOptions, useMatch, useNavigate } from "react-router";

interface UseBoardRouteReturn {
  boardId: string | undefined;
  goToBoard: (targetBoardId: string, options?: NavigateOptions) => void;
}

export function useBoardRoute(): UseBoardRouteReturn {
  const navigate = useNavigate();
  const match = useMatch(BOARD_ROUTE_PATTERN);
  const { boardSetId, boardId } = match?.params ?? {};

  function goToBoard(targetBoardId: string, options?: NavigateOptions) {
    if (!boardSetId || !targetBoardId || targetBoardId === boardId) {
      return;
    }

    void navigate(boardPath({ boardSetId, boardId: targetBoardId }), options);
  }

  return { boardId, goToBoard };
}
