import { useBoardRoute } from "./use-board-route";

export interface UseBoardNavigationReturn {
  canGoHome: boolean;
  goToBoard: (targetBoardId: string) => void;
  goHome: () => void;
}

export function useBoardNavigation(
  rootBoardId: string | undefined,
): UseBoardNavigationReturn {
  const { boardId, goToBoard } = useBoardRoute();

  const canGoHome = Boolean(rootBoardId) && boardId !== rootBoardId;

  function goHome() {
    if (rootBoardId) {
      goToBoard(rootBoardId, { replace: true });
    }
  }

  return { canGoHome, goToBoard, goHome };
}
