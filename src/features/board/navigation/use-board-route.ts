import { BOARD_ROUTE_PATTERN, boardPath } from "@features/library";
import { isRecord } from "@shared/utils/is-record";
import { useTransition } from "react";
import {
  type NavigateOptions,
  useLocation,
  useMatch,
  useNavigate,
  useNavigation,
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
  const navigation = useNavigation();
  const [isGoingBack, startTransition] = useTransition();

  const { boardSetId, boardId } = match?.params ?? {};
  // Browser history can move before the destination board has finished loading.
  const isNavigating = isGoingBack || navigation.state !== "idle";
  const canGoBack =
    !isNavigating &&
    Boolean(boardSetId) &&
    isRecord(state) &&
    state.fromBoardSetId === boardSetId;

  function goBack() {
    if (canGoBack) {
      // Block a second tap even before the browser reports the history change.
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
      options?.replace || isNavigating
        ? options
        : { state: { fromBoardSetId: boardSetId } },
    );
  }

  return { boardId, canGoBack, goBack, goToBoard };
}
