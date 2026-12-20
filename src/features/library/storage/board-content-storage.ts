import type { BoardKey } from "../board-types";
import { type BoardRecord, boardSetRange, getBoardsDB } from "./boards-db";
import { normalizeAssetPath } from "./normalize-asset-path";

interface ImportedBoardRecord extends BoardRecord {
  readonly importedAt: number;
}

export async function getBoardRecord({
  boardSetId,
  boardId,
}: BoardKey): Promise<ImportedBoardRecord | undefined> {
  const db = await getBoardsDB();
  // A replacement import in another tab can reuse both IDs. Read the
  // timestamp and board in one transaction so they belong to the same import.
  const tx = db.transaction(["boards", "boardSets"], "readonly");
  const [board, boardSet] = await Promise.all([
    tx.objectStore("boards").get([boardSetId, boardId]),
    tx.objectStore("boardSets").get(boardSetId),
    tx.done,
  ]);
  if (!board || !boardSet) {
    return undefined;
  }

  return { ...board, importedAt: boardSet.importedAt };
}

export async function listBoardIds(boardSetId: string): Promise<string[]> {
  const db = await getBoardsDB();
  const keys = await db.getAllKeys("boards", boardSetRange(boardSetId));

  return keys.map(([, boardId]) => boardId);
}

export async function listBoardRecords(
  boardSetId: string,
): Promise<BoardRecord[]> {
  const db = await getBoardsDB();

  return db.getAll("boards", boardSetRange(boardSetId));
}

export async function getAssetBlob(
  boardSetId: string,
  path: string,
): Promise<Blob | undefined> {
  const db = await getBoardsDB();
  const normalizedPath = normalizeAssetPath(path);
  const asset = await db.get("assets", [boardSetId, normalizedPath]);

  if (!asset) {
    return undefined;
  }

  return new Blob([asset.bytes], { type: asset.type });
}
