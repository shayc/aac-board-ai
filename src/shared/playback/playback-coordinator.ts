import type { SpeechParameters } from "@shared/speech/speech-synthesis";
import { createExternalStore } from "@shared/stores/external-store";
import { assertNever } from "@shared/utils/assert-never";
import { AudioPlaybackError, playAudio } from "./outputs/play-audio";
import { speak, SpeechPlaybackError } from "./outputs/speak";
import type {
  AudioStep,
  PlaybackCoordinator,
  PlaybackOutcome,
  PlaybackRequest,
  PlaybackState,
  PlaybackStep,
} from "./playback-types";

interface PlaybackSession {
  abortController: AbortController;
  request: PlaybackRequest;
}

export function createPlaybackCoordinator(
  getSpeechParameters: (language: string) => SpeechParameters,
): PlaybackCoordinator {
  const store = createExternalStore<PlaybackState>({ status: "idle" });
  let currentSession: PlaybackSession | null = null;

  function setActiveCue(session: PlaybackSession, activeCue: string | null) {
    if (currentSession !== session) {
      return;
    }

    store.setState({
      status: "playing",
      owner: session.request.owner,
      activeCue,
    });
  }

  function interrupt() {
    const session = currentSession;
    currentSession = null;
    session?.abortController.abort();
  }

  async function playStep(session: PlaybackSession, step: PlaybackStep) {
    const { signal } = session.abortController;

    switch (step.kind) {
      case "audio":
        setActiveCue(session, step.cue ?? null);
        await playAudioOrSpeakFallback(step, signal);
        break;

      case "speech": {
        const { cue, cueAt } = step;
        setActiveCue(session, cue ?? null);
        await speak(step, getSpeechParameters(step.language), {
          signal,
          onWordBoundary: cueAt
            ? (charIndex) => setActiveCue(session, cueAt(charIndex))
            : undefined,
        });
        break;
      }

      default:
        assertNever(step);
    }
  }

  // Interrupted audio resolves rather than rejects, so only audio that could
  // not play reaches the fallback.
  async function playAudioOrSpeakFallback(
    step: AudioStep,
    signal: AbortSignal,
  ) {
    try {
      await playAudio(step.src, { signal });
    } catch (error) {
      const { fallback } = step;
      if (!fallback) {
        throw error;
      }

      await speak(fallback, getSpeechParameters(fallback.language), { signal });
    }
  }

  async function play(request: PlaybackRequest): Promise<PlaybackOutcome> {
    interrupt();

    const session: PlaybackSession = {
      abortController: new AbortController(),
      request,
    };
    currentSession = session;
    setActiveCue(session, null);

    const { signal } = session.abortController;
    let firstError: unknown;

    try {
      for (const step of request.steps) {
        if (signal.aborted) {
          return "interrupted";
        }

        try {
          await playStep(session, step);
        } catch (error) {
          firstError ??= error;
        }
      }

      if (signal.aborted) {
        return "interrupted";
      }

      if (firstError !== undefined) {
        warnPlaybackFailure(firstError);

        return "failed";
      }

      return "completed";
    } finally {
      if (currentSession === session) {
        currentSession = null;
        store.setState({ status: "idle" });
      }
    }
  }

  function stop() {
    interrupt();
    store.setState({ status: "idle" });
  }

  return {
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,
    play,
    stop,
  };
}

function warnPlaybackFailure(error: unknown): void {
  if (error instanceof SpeechPlaybackError) {
    console.warn(`Speech playback failed: ${error.code}`);

    return;
  }

  if (error instanceof AudioPlaybackError) {
    console.warn(`Audio playback failed: ${error.code}`);

    return;
  }

  console.warn(
    `Playback failed: ${error instanceof Error ? error.name : "unknown"}`,
  );
}
