import { useBoardRoute } from "./use-board-route";

export interface UseBoardNavigationReturn {
  canGoBack: boolean;
  canGoHome: boolean;
  goBack: () => void;
  goToBoard: (targetBoardId: string) => void;
  goHome: () => void;
}

export function useBoardNavigation(
  rootBoardId: string | undefined,
): UseBoardNavigationReturn {
  const { boardId, canGoBack, goBack, goToBoard } = useBoardRoute();

  const canGoHome = Boolean(rootBoardId) && boardId !== rootBoardId;

  function goHome() {
    if (rootBoardId) {
      goToBoard(rootBoardId, { replace: true });
    }
  }

  return { canGoBack, canGoHome, goBack, goToBoard, goHome };
}
