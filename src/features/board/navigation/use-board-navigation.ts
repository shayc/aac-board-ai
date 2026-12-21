import {
  BOARD_ROUTE_PATTERN,
  boardPath,
  boardSetIdFromPath,
} from "@features/library";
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
  const state: unknown = useLocation().state;
  const pendingPathname = useNavigation().location?.pathname;
  const [isGoingBack, startTransition] = useTransition();

  const { boardSetId, boardId } = match?.params ?? {};
  const homePath =
    boardSetId && rootBoardId && boardId !== rootBoardId
      ? boardPath({ boardSetId, boardId: rootBoardId })
      : undefined;
  const canGoHome = Boolean(homePath);

  // Browser history can move before the destination board has finished loading.
  const canGoBack =
    !isGoingBack &&
    !pendingPathname &&
    Boolean(boardSetId) &&
    isRecord(state) &&
    state.fromBoardSetId === boardSetId;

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
    if (pendingPathname === path) {
      return;
    }

    // During browser Back, the visible board can belong to the set we just left.
    const fromBoardSetId = pendingPathname
      ? boardSetIdFromPath(pendingPathname)
      : boardSetId;
    void navigate(path, { state: { fromBoardSetId } });
  }

  function goHome() {
    if (homePath) {
      void navigate(homePath, { replace: true });
    }
  }

  return { boardId, canGoBack, canGoHome, goBack, goToBoard, goHome };
}
