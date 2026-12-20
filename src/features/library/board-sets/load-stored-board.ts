import type { OBFBoard } from "@shayc/open-board-format";
import type { Board, BoardKey } from "../board-types";
import { collectMediaPaths } from "../obf/collect-media-paths";
import { obfToBoard } from "../obf/obf-to-board";
import { readAssetURLs } from "../storage/asset-urls";
import { getBoardRecord, listBoardIds } from "../storage/board-content-storage";

interface LoadedBoard {
  board: Board;
  boardInstanceKey: string;
}

export class BoardNotFoundError extends Error {
  constructor({ boardSetId, boardId }: BoardKey) {
    super(`Board not found: ${boardSetId}/${boardId}`);
    this.name = "BoardNotFoundError";
  }
}

export async function loadStoredBoard(
  key: BoardKey,
  signal?: AbortSignal,
): Promise<LoadedBoard> {
  const record = await getBoardRecord(key);
  if (!record) {
    throw new BoardNotFoundError(key);
  }
  signal?.throwIfAborted();

  const { boardSetId, importedAt, id, obf } = record;
  const [assetURLByPath, storedBoardIds] = await Promise.all([
    readAssetURLByPath(boardSetId, obf),
    listBoardIds(boardSetId),
  ]);
  signal?.throwIfAborted();

  return {
    board: withoutBrokenLinks(
      obfToBoard(obf, assetURLByPath),
      new Set(storedBoardIds),
    ),
    boardInstanceKey: JSON.stringify([boardSetId, importedAt, id]),
  };
}

async function readAssetURLByPath(
  boardSetId: string,
  obfBoard: OBFBoard,
): Promise<Map<string, string>> {
  const urlByKey = await readAssetURLs(
    Array.from(collectMediaPaths([obfBoard]), (path) => ({ boardSetId, path })),
    `Failed to read stored assets of board set ${boardSetId}`,
  );

  const assetURLByPath = new Map<string, string>();

  for (const [{ path }, url] of urlByKey) {
    if (url) {
      assetURLByPath.set(path, url);
    }
  }

  return assetURLByPath;
}

function withoutBrokenLinks(
  board: Board,
  storedBoardIds: ReadonlySet<string>,
): Board {
  return {
    ...board,
    buttons: board.buttons.map((button) =>
      button.linkedBoardId && !storedBoardIds.has(button.linkedBoardId)
        ? { ...button, linkedBoardId: undefined }
        : button,
    ),
  };
}
