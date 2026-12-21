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
  const pendingLocation = useNavigation().location;
  const [isTransitionPending, startTransition] = useTransition();

  const { boardSetId, boardId } = match?.params ?? {};
  const homePath =
    boardSetId && rootBoardId && boardId !== rootBoardId
      ? boardPath({ boardSetId, boardId: rootBoardId })
      : undefined;
  const canGoHome = Boolean(homePath);

  // Pause scanning on activation, before the router reports the pending location.
  const isNavigating = isTransitionPending || Boolean(pendingLocation);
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
    if (pendingLocation?.pathname === path) {
      return;
    }

    // Changing destinations mid-load must preserve the original return boundary.
    const canReturn =
      !pendingLocation || cameFromBoardSet(pendingLocation.state, boardSetId);
    startTransition(() =>
      navigate(path, {
        state: canReturn ? { fromBoardSetId: boardSetId } : null,
      }),
    );
  }

  function goHome() {
    if (homePath) {
      startTransition(() => navigate(homePath, { replace: true }));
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
