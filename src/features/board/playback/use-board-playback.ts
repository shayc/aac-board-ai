import { m } from "@paraglide/messages.js";
import { useCommunicationLanguage } from "@shared/language/language-store";
import type {
  PlaybackRequest,
  PlaybackState,
} from "@shared/playback/playback-types";
import {
  useActiveCue,
  useIsPlaying,
  usePlayback,
} from "@shared/playback/use-playback";
import { useSnackbar } from "@shared/snackbar/use-snackbar";
import { useEffect } from "react";
import type { MessagePart, TilePart } from "../message/message";
import type { PlayMessage } from "../message/use-message";
import { planPlayback } from "./plan-playback";

const MESSAGE_OWNER = "board-message";
const TILE_OWNER = "board-tile";

export type BoardPlaybackStatus = "idle" | "tile" | "message";

export interface UseBoardPlaybackReturn {
  isMessagePlaying: boolean;
  /**
   * Read when a key is pressed: nothing renders differently while a tile
   * plays, so its playback is not subscribed to.
   */
  getStatus: () => BoardPlaybackStatus;
  /**
   * Only plays: `useMessage`'s `play` runs it and decides whether the message
   * counts as played.
   */
  playMessage: PlayMessage;
  playTile: (part: TilePart) => Promise<void>;
  stop: () => void;
}

export function useBoardPlayback(): UseBoardPlaybackReturn {
  const playback = usePlayback();
  const { language } = useCommunicationLanguage();
  const { showSnackbar } = useSnackbar();
  const isMessagePlaying = useIsPlaying(MESSAGE_OWNER);

  // Playback outlives the board, so a closing board stops its own; a message
  // it finished later would be saved as played over the next board's draft.
  useEffect(
    () => () => {
      if (getBoardPlaybackStatus(playback.getSnapshot()) !== "idle") {
        playback.stop();
      }
    },
    [playback],
  );

  async function playAndReportFailure(
    request: PlaybackRequest,
  ): Promise<boolean> {
    const outcome = await playback.play(request);
    if (outcome === "failed") {
      showSnackbar({
        message: (t) => t(m.playbackFailed),
        severity: "error",
      });
    }

    return outcome === "completed";
  }

  function playMessage(parts: readonly MessagePart[]) {
    return playAndReportFailure({
      owner: MESSAGE_OWNER,
      steps: planPlayback(parts, language),
    });
  }

  async function playTile(part: TilePart) {
    await playAndReportFailure({
      owner: TILE_OWNER,
      steps: planPlayback([part], language),
    });
  }

  return {
    isMessagePlaying,
    getStatus: () => getBoardPlaybackStatus(playback.getSnapshot()),
    playMessage,
    playTile,
    stop: playback.stop,
  };
}

export function usePlayingMessagePartId(): string | null {
  return useActiveCue(MESSAGE_OWNER);
}

function getBoardPlaybackStatus(state: PlaybackState): BoardPlaybackStatus {
  if (state.status !== "playing") {
    return "idle";
  }

  if (state.owner === MESSAGE_OWNER) {
    return "message";
  }

  return state.owner === TILE_OWNER ? "tile" : "idle";
}
