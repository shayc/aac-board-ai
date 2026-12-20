import {
  findStringTranslations,
  getSourceLanguage,
} from "../board-sets/board-in-language";
import { saveBoardSetTranslations } from "../board-sets/board-sets-store";
import type { Board, StringTranslations } from "../board-types";
import { obfToBoard } from "../obf/obf-to-board";
import { listBoardRecords } from "../storage/board-content-storage";
import type {
  BoardSetRecord,
  BoardSetTranslations,
} from "../storage/board-set-storage";
import { collectBoardStrings } from "./collect-board-strings";
import { translateStrings } from "./translate-strings";

export interface TranslationPassOptions {
  signal: AbortSignal;
  onTranslating: () => void;
}

interface TranslateBoardSetsOptions extends TranslationPassOptions {
  onBoardsTranslated: (boardSetId: string) => void;
}

/** Translator failures skip a set. Storage and other errors reject. */
export async function translateBoardSets(
  boardSets: readonly BoardSetRecord[],
  targetLanguage: string,
  { onBoardsTranslated, ...passOptions }: TranslateBoardSetsOptions,
): Promise<void> {
  for (const boardSet of boardSets) {
    if (passOptions.signal.aborted) {
      return;
    }

    if (isBoardSetInLanguage(boardSet, targetLanguage)) {
      continue;
    }

    const didTranslateBoards = await translateBoardSet(
      boardSet,
      targetLanguage,
      passOptions,
    );
    if (didTranslateBoards) {
      onBoardsTranslated(boardSet.id);
    }
  }
}

// The name and all board translations commit atomically, making it a completion marker.
// The set's locale describes only its root board.
function isBoardSetInLanguage(
  boardSet: BoardSetRecord,
  targetLanguage: string,
): boolean {
  return boardSet.translatedNames?.[targetLanguage] !== undefined;
}

/** Resolves to whether the set's boards gained translations. */
async function translateBoardSet(
  boardSet: BoardSetRecord,
  targetLanguage: string,
  { signal, onTranslating }: TranslationPassOptions,
): Promise<boolean> {
  const boards = await listBoards(boardSet.id);
  const existingSetName = findSetNameInLanguage(
    boardSet,
    boards,
    targetLanguage,
  );
  const boardsToTranslate = boards.filter(
    (board) => !isBoardInLanguage(board, targetLanguage),
  );

  const stringsBySourceLanguage =
    collectBoardStringsByLanguage(boardsToTranslate);
  if (existingSetName === undefined) {
    addStrings(stringsBySourceLanguage, getSourceLanguage(boardSet), [
      boardSet.name,
    ]);
  }

  const translations = await translateStrings(stringsBySourceLanguage, {
    targetLanguage,
    signal,
    onTranslating,
  });
  if (!translations || signal.aborted) {
    return false;
  }

  const setTranslations = buildBoardSetTranslations(
    boardSet,
    existingSetName,
    boardsToTranslate,
    translations,
  );
  await saveBoardSetTranslations(boardSet.id, targetLanguage, setTranslations);

  return boardsToTranslate.length > 0;
}

async function listBoards(boardSetId: string): Promise<Board[]> {
  const records = await listBoardRecords(boardSetId);

  return records.map(({ obf }) => obfToBoard(obf));
}

function findSetNameInLanguage(
  boardSet: BoardSetRecord,
  boards: readonly Board[],
  targetLanguage: string,
): string | undefined {
  if (getSourceLanguage(boardSet) === targetLanguage) {
    return boardSet.name;
  }

  const rootBoard = boards.find((board) => board.id === boardSet.rootBoardId);
  if (!rootBoard) {
    return undefined;
  }

  return findStringTranslations(
    rootBoard.translationsByLocale,
    targetLanguage,
  )?.get(boardSet.name);
}

function isBoardInLanguage(board: Board, targetLanguage: string): boolean {
  return (
    getSourceLanguage(board) === targetLanguage ||
    findStringTranslations(board.translationsByLocale, targetLanguage) !==
      undefined
  );
}

function collectBoardStringsByLanguage(
  boards: readonly Board[],
): Map<string, Set<string>> {
  const stringsBySourceLanguage = new Map<string, Set<string>>();

  for (const board of boards) {
    addStrings(
      stringsBySourceLanguage,
      getSourceLanguage(board),
      collectBoardStrings(board),
    );
  }

  return stringsBySourceLanguage;
}

function addStrings(
  stringsBySourceLanguage: Map<string, Set<string>>,
  sourceLanguage: string,
  strings: Iterable<string>,
) {
  const collected = stringsBySourceLanguage.get(sourceLanguage) ?? new Set();

  for (const text of strings) {
    collected.add(text);
  }

  stringsBySourceLanguage.set(sourceLanguage, collected);
}

function buildBoardSetTranslations(
  boardSet: Pick<BoardSetRecord, "name" | "locale">,
  existingSetName: string | undefined,
  boardsToTranslate: readonly Board[],
  translations: ReadonlyMap<string, StringTranslations>,
): BoardSetTranslations {
  const name =
    existingSetName ??
    translations.get(getSourceLanguage(boardSet))?.get(boardSet.name) ??
    boardSet.name;
  const translationsByBoardId = new Map<string, StringTranslations>();

  for (const board of boardsToTranslate) {
    const sourceLanguage = getSourceLanguage(board);
    translationsByBoardId.set(
      board.id,
      pickBoardTranslations(board, translations.get(sourceLanguage)),
    );
  }

  return { name, translationsByBoardId };
}

function pickBoardTranslations(
  board: Board,
  translations: StringTranslations | undefined,
): StringTranslations {
  return new Map(
    Array.from(collectBoardStrings(board), (text) => [
      text,
      translations?.get(text) ?? text,
    ]),
  );
}
