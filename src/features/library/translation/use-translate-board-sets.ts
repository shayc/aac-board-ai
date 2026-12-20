import { useCommunicationLanguage } from "@shared/language/language-store";
import { useEffect, useEffectEvent } from "react";
import { useBoardSets } from "../board-sets/board-sets-store";
import type { BoardSetRecord } from "../storage/board-set-storage";
import {
  queueBoardTranslationPass,
  stopBoardTranslation,
} from "./board-translation-coordinator";
import {
  translateBoardSets,
  type TranslationPassOptions,
} from "./translate-board-sets";

interface UseTranslateBoardSetsOptions {
  /** Prioritize the active set when a translation pass starts. */
  activeBoardSetId: string | undefined;
  onBoardsTranslated: (boardSetId: string) => void;
}

export function useTranslateBoardSets({
  activeBoardSetId,
  onBoardsTranslated,
}: UseTranslateBoardSetsOptions): void {
  const { language } = useCommunicationLanguage();
  const { boardSets, isLoading } = useBoardSets();

  const boardSetIdsKey = JSON.stringify(boardSets.map(({ id }) => id));

  // The callback can change mid-pass, so notify the latest one.
  const notifyBoardsTranslated = useEffectEvent((boardSetId: string) => {
    onBoardsTranslated(boardSetId);
  });

  const translate = useEffectEvent((options: TranslationPassOptions) =>
    translateBoardSets(activeFirst(boardSets, activeBoardSetId), language, {
      ...options,
      onBoardsTranslated: (boardSetId) => notifyBoardsTranslated(boardSetId),
    }),
  );

  useEffect(() => {
    if (isLoading) {
      return;
    }

    queueBoardTranslationPass(language, (options) => translate(options));
  }, [language, boardSetIdsKey, isLoading]);

  useEffect(() => stopBoardTranslation, []);
}

function activeFirst(
  boardSets: readonly BoardSetRecord[],
  activeBoardSetId: string | undefined,
): BoardSetRecord[] {
  const active = boardSets.filter(({ id }) => id === activeBoardSetId);
  const others = boardSets.filter(({ id }) => id !== activeBoardSetId);

  return [...active, ...others];
}
