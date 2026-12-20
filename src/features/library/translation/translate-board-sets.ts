import {
  findStringTranslations,
  getSourceLanguage,
} from "../board-sets/board-in-language";
import { saveBoardSetTranslations } from "../board-sets/board-sets-store";
import type { Board, StringTranslations } from "../board-types";
import { obfToBoard } from "../obf/obf-to-board";
import { listBoardRecords } from "../storage/board-content-storage";
import type { BoardSetRecord } from "../storage/board-set-storage";
import { collectBoardStrings } from "./collect-board-strings";
import { translateBySourceLanguage } from "./translate-by-source-language";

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
  language: string,
  { signal, onTranslating, onBoardsTranslated }: TranslateBoardSetsOptions,
): Promise<void> {
  for (const boardSet of boardSets) {
    if (signal.aborted) {
      return;
    }

    if (isBoardSetInLanguage(boardSet, language)) {
      continue;
    }

    const hasTranslatedBoards = await translateBoardSet(boardSet, language, {
      signal,
      onTranslating,
    });
    if (hasTranslatedBoards) {
      onBoardsTranslated(boardSet.id);
    }
  }
}

// The name and all board translations commit atomically, making it a completion marker.
// The set's locale describes only its root board.
function isBoardSetInLanguage(
  boardSet: BoardSetRecord,
  language: string,
): boolean {
  return boardSet.translatedNames?.[language] !== undefined;
}

/** Resolves to whether the set's boards gained translations. */
async function translateBoardSet(
  boardSet: BoardSetRecord,
  language: string,
  { signal, onTranslating }: TranslationPassOptions,
): Promise<boolean> {
  const boards = await listBoards(boardSet.id);
  const nameInLanguage = findNameInLanguage(boardSet, boards, language);
  const boardsMissingLanguage = boards.filter(
    (board) => !isBoardInLanguage(board, language),
  );

  const stringsBySourceLanguage = collectStringsBySourceLanguage(
    boardsMissingLanguage,
  );
  if (nameInLanguage === undefined) {
    addStrings(stringsBySourceLanguage, getSourceLanguage(boardSet), [
      boardSet.name,
    ]);
  }

  const translationsBySourceLanguage = await translateBySourceLanguage(
    stringsBySourceLanguage,
    { targetLanguage: language, signal, onTranslating },
  );
  if (!translationsBySourceLanguage || signal.aborted) {
    return false;
  }

  const findTranslation = (source: { locale?: string }, text: string) =>
    translationsBySourceLanguage.get(getSourceLanguage(source))?.get(text) ??
    text;

  await saveBoardSetTranslations(boardSet.id, language, {
    name: nameInLanguage ?? findTranslation(boardSet, boardSet.name),
    translationsByBoardId: new Map(
      boardsMissingLanguage.map((board) => [
        board.id,
        pickBoardTranslations(board, findTranslation),
      ]),
    ),
  });

  return boardsMissingLanguage.length > 0;
}

async function listBoards(boardSetId: string): Promise<Board[]> {
  const records = await listBoardRecords(boardSetId);

  return records.map(({ obf }) => obfToBoard(obf));
}

function findNameInLanguage(
  boardSet: BoardSetRecord,
  boards: readonly Board[],
  language: string,
): string | undefined {
  if (getSourceLanguage(boardSet) === language) {
    return boardSet.name;
  }

  const rootBoard = boards.find((board) => board.id === boardSet.rootBoardId);
  if (!rootBoard) {
    return undefined;
  }

  return findStringTranslations(rootBoard.translationsByLocale, language)?.get(
    boardSet.name,
  );
}

function isBoardInLanguage(board: Board, language: string): boolean {
  return (
    getSourceLanguage(board) === language ||
    findStringTranslations(board.translationsByLocale, language) !== undefined
  );
}

function collectStringsBySourceLanguage(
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

function pickBoardTranslations(
  board: Board,
  findTranslation: (board: Board, text: string) => string,
): StringTranslations {
  return new Map(
    Array.from(collectBoardStrings(board), (text) => [
      text,
      findTranslation(board, text),
    ]),
  );
}
