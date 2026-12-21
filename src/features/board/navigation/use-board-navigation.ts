import { BOARD_ROUTE_PATTERN, boardPath } from "@features/library";
import { isRecord } from "@shared/utils/is-record";
import { useTransition } from "react";
import {
  useLocation,
  useMatch,
  useNavigate,
  useNavigation,
} from "react-router";

export interface UseBoardNavigationReturn {
  boardId: string | undefined;
  isNavigating: boolean;
  canGoBack: boolean;
  canGoHome: boolean;
  goBack: () => void;
  goToBoard: (targetBoardId: string) => void;
  goHome: () => void;
}

export function useBoardNavigation(
  rootBoardId?: string,
): UseBoardNavigationReturn {
  const navigate = useNavigate();
  const match = useMatch(BOARD_ROUTE_PATTERN);
  const location = useLocation();
  const pending = useNavigation().location;
  const [isGoingBack, startTransition] = useTransition();

  const { boardSetId, boardId } = match?.params ?? {};
  const homePath =
    boardSetId && rootBoardId && boardId !== rootBoardId
      ? boardPath({ boardSetId, boardId: rootBoardId })
      : undefined;
  const canGoHome = Boolean(homePath);

  // Browser history can move before the destination board has finished loading.
  const isNavigating = isGoingBack || Boolean(pending);
  const canGoBack =
    !isNavigating && cameFromBoardSet(location.state, boardSetId);

  function goBack() {
    if (canGoBack) {
      // Block a second tap even before the browser reports the history change.
      startTransition(() => navigate(-1));
    }
  }

  function goToBoard(targetBoardId: string) {
    if (!boardSetId || !targetBoardId || targetBoardId === boardId) {
      return;
    }

    const path = boardPath({ boardSetId, boardId: targetBoardId });
    if (pending?.pathname === path) {
      return;
    }

    // Changing destinations mid-load must preserve the original return boundary.
    const canReturn = !pending || cameFromBoardSet(pending.state, boardSetId);
    void navigate(path, {
      state: canReturn ? { fromBoardSetId: boardSetId } : null,
    });
  }

  function goHome() {
    if (homePath) {
      void navigate(homePath, { replace: true });
    }
  }

  return {
    boardId,
    isNavigating,
    canGoBack,
    canGoHome,
    goBack,
    goToBoard,
    goHome,
  };
}

function cameFromBoardSet(state: unknown, boardSetId: string | undefined) {
  return (
    Boolean(boardSetId) &&
    isRecord(state) &&
    state.fromBoardSetId === boardSetId
  );
}
