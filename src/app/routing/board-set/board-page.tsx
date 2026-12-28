import type { AppHeaderProps } from "@app/shell/app-header";
import { CommunicationBoard } from "@features/board";
import { useBoardInLanguage } from "@features/library";
import { useScreenWakeLock } from "@shared/hooks/use-screen-wake-lock";
import {
  useLoaderData,
  useOutletContext,
  useRouteLoaderData,
} from "react-router";
import type { boardLoader } from "./board-loader";
import { BOARD_SET_ROUTE_ID, type boardSetLoader } from "./board-set-loader";

export function BoardPage() {
  const { board: storedBoard, restoredMessage } =
    useLoaderData<typeof boardLoader>();
  const { board, boardLanguage } = useBoardInLanguage(storedBoard);
  const boardSet =
    useRouteLoaderData<typeof boardSetLoader>(BOARD_SET_ROUTE_ID);
  const actions = useOutletContext<AppHeaderProps | undefined>();

  useScreenWakeLock();

  return (
    <>
      <title>{board.name}</title>
      <CommunicationBoard
        board={board}
        boardLanguage={boardLanguage}
        rootBoardId={boardSet?.rootBoardId}
        landscape={
          actions && boardSet
            ? { ...actions, boards: boardSet.boards }
            : undefined
        }
        initialMessage={restoredMessage}
      />
    </>
  );
}
