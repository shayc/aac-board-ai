import type { SpeechParameters } from "@shared/speech/speech-synthesis";
import { failAudio, stubAudio } from "@shared/testing/stub-audio";
import {
  failSpeech,
  lastUtterance,
  preventSpeechEnd,
  reachUtteranceBoundary,
  stubSpeech,
} from "@shared/testing/stub-speech";
import { Profiler, type ProfilerOnRenderCallback, type ReactNode } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, renderHook } from "vitest-browser-react";
import { PlaybackProvider } from "./playback-provider";
import { useActiveCue, useIsPlaying, usePlayback } from "./use-playback";

const speechParameters: SpeechParameters = {
  voice: null,
  rate: 1,
  pitch: 1,
  volume: 1,
};

function TestPlaybackProvider({ children }: { children: ReactNode }) {
  return (
    <PlaybackProvider getSpeechParameters={() => speechParameters}>
      {children}
    </PlaybackProvider>
  );
}

function PlaybackControls() {
  const playback = usePlayback();

  const play = () => {
    void playback.play({
      owner: "message",
      steps: [
        {
          kind: "speech",
          text: "hello world",
          language: "en",
          cueAt: (charIndex) => (charIndex < 6 ? "1" : "2"),
        },
      ],
    });
  };

  return (
    <>
      <button onClick={play}>Play</button>
      <button onClick={playback.stop}>Stop</button>
    </>
  );
}

function PlayingStatus() {
  return <p>{useIsPlaying() ? "Playing" : "Idle"}</p>;
}

function ActiveCue() {
  return <p>Active cue: {useActiveCue() ?? "none"}</p>;
}

describe("PlaybackProvider", () => {
  let speech: ReturnType<typeof stubSpeech>;
  let audio: ReturnType<typeof stubAudio>;

  beforeEach(() => {
    speech = stubSpeech();
    audio = stubAudio();
  });

  test("interrupts speech from another owner when new audio is requested", async () => {
    speech.speak.mockImplementationOnce(() => undefined);
    const { result } = await renderHook(() => usePlayback(), {
      wrapper: TestPlaybackProvider,
    });

    const speechResult = result.current.play({
      owner: "message",
      steps: [{ kind: "speech", text: "hello", language: "en" }],
    });
    const audioResult = result.current.play({
      owner: "tile",
      steps: [{ kind: "audio", src: "bell.mp3" }],
    });

    await expect(speechResult).resolves.toBe("interrupted");
    await expect(audioResult).resolves.toBe("completed");
    expect(speech.cancel).toHaveBeenCalled();
    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  test("interrupts and pauses audio when new speech is requested", async () => {
    audio.play.mockImplementationOnce(() => Promise.resolve());
    const { result } = await renderHook(() => usePlayback(), {
      wrapper: TestPlaybackProvider,
    });

    const audioResult = result.current.play({
      owner: "tile",
      steps: [{ kind: "audio", src: "bell.mp3" }],
    });
    const speechResult = result.current.play({
      owner: "message",
      steps: [{ kind: "speech", text: "hello", language: "en" }],
    });

    await expect(audioResult).resolves.toBe("interrupted");
    await expect(speechResult).resolves.toBe("completed");
    expect(audio.pause).toHaveBeenCalled();
    expect(speech.speak).toHaveBeenCalledTimes(1);
  });

  test("keeps a playback that interrupts another active until it is stopped", async () => {
    preventSpeechEnd(speech.speak);
    const { result, rerender } = await renderHook(
      () => ({ playback: usePlayback(), isTilePlaying: useIsPlaying("tile") }),
      { wrapper: TestPlaybackProvider },
    );
    const { playback } = result.current;

    const interrupted = playback.play({
      owner: "message",
      steps: [{ kind: "speech", text: "hello", language: "en" }],
    });
    const interrupting = playback.play({
      owner: "tile",
      steps: [{ kind: "speech", text: "world", language: "en" }],
    });

    await expect(interrupted).resolves.toBe("interrupted");
    await rerender();
    expect(result.current.isTilePlaying).toBe(true);

    playback.stop();

    await expect(interrupting).resolves.toBe("interrupted");
    await rerender();
    expect(result.current.isTilePlaying).toBe(false);
  });

  test("reports a failed step after playing the remaining steps and warns without leaking content", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    failAudio(audio.play);
    const { result } = await renderHook(() => usePlayback(), {
      wrapper: TestPlaybackProvider,
    });

    const outcome = result.current.play({
      owner: "message",
      steps: [
        { kind: "audio", src: "https://private.example/secret-recording.mp3" },
        { kind: "speech", text: "hello", language: "en" },
      ],
    });

    await expect(outcome).resolves.toBe("failed");
    expect(speech.spokenTexts()).toEqual(["hello"]);
    expect(warn).toHaveBeenCalledWith("Audio playback failed: NotAllowedError");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret-recording");
  });

  test("speaks the fallback text in place of audio that fails", async () => {
    failAudio(audio.play);
    const { result } = await renderHook(() => usePlayback(), {
      wrapper: TestPlaybackProvider,
    });

    const outcome = result.current.play({
      owner: "message",
      steps: [
        { kind: "speech", text: "hello", language: "en" },
        {
          kind: "audio",
          src: "recording.mp3",
          fallback: { text: "dog", language: "en" },
        },
        { kind: "speech", text: "world", language: "en" },
      ],
    });

    await expect(outcome).resolves.toBe("completed");
    expect(speech.spokenTexts()).toEqual(["hello", "dog", "world"]);
  });

  test("keeps the audio step's cue active while its fallback text is spoken", async () => {
    failAudio(audio.play);
    preventSpeechEnd(speech.speak);
    const { result, rerender } = await renderHook(
      () => ({ playback: usePlayback(), activeCue: useActiveCue() }),
      { wrapper: TestPlaybackProvider },
    );
    const { playback } = result.current;

    const outcome = playback.play({
      owner: "message",
      steps: [
        {
          kind: "audio",
          src: "recording.mp3",
          cue: "1",
          fallback: { text: "dog", language: "en" },
        },
      ],
    });
    await expect.poll(() => speech.spokenTexts()).toEqual(["dog"]);
    await rerender();

    expect(result.current.activeCue).toBe("1");

    playback.stop();
    await outcome;
  });

  test("reports a failed step when the fallback text cannot be spoken either and warns without spoken text", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    failAudio(audio.play);
    failSpeech(speech.speak);
    const { result } = await renderHook(() => usePlayback(), {
      wrapper: TestPlaybackProvider,
    });

    const outcome = result.current.play({
      owner: "message",
      steps: [
        {
          kind: "audio",
          src: "recording.mp3",
          fallback: { text: "private words", language: "en" },
        },
      ],
    });

    await expect(outcome).resolves.toBe("failed");
    expect(warn).toHaveBeenCalledWith(
      "Speech playback failed: synthesis-failed",
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private words");
  });

  test("does not speak the fallback text of interrupted audio", async () => {
    // Browsers reject a pending play() once the element is paused.
    const pendingPlay = Promise.withResolvers<void>();
    audio.play.mockImplementationOnce(() => pendingPlay.promise);
    audio.pause.mockImplementationOnce(() =>
      pendingPlay.reject(new DOMException("Paused", "AbortError")),
    );
    const { result } = await renderHook(() => usePlayback(), {
      wrapper: TestPlaybackProvider,
    });

    const outcome = result.current.play({
      owner: "tile",
      steps: [
        {
          kind: "audio",
          src: "recording.mp3",
          fallback: { text: "dog", language: "en" },
        },
      ],
    });
    result.current.stop();

    await expect(outcome).resolves.toBe("interrupted");
    expect(speech.speak).not.toHaveBeenCalled();
  });

  test("speaks each request with the parameters current at that moment", async () => {
    let currentParameters = speechParameters;
    const { result } = await renderHook(() => usePlayback(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <PlaybackProvider getSpeechParameters={() => currentParameters}>
          {children}
        </PlaybackProvider>
      ),
    });
    const request = {
      owner: "message",
      steps: [{ kind: "speech", text: "hello", language: "en" }],
    } as const;

    await result.current.play(request);
    currentParameters = { ...speechParameters, rate: 1.5 };
    await result.current.play(request);

    const rates = speech.speak.mock.calls.map(([spoken]) => spoken.rate);
    expect(rates).toEqual([1, 1.5]);
  });

  test("speaks each step in its own language and asks for that language's parameters", async () => {
    failAudio(audio.play);
    const ratesByLanguage: Record<string, number> = { en: 1, he: 1.5, es: 2 };
    const { result } = await renderHook(() => usePlayback(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <PlaybackProvider
          getSpeechParameters={(language) => ({
            ...speechParameters,
            rate: ratesByLanguage[language] ?? 0.1,
          })}
        >
          {children}
        </PlaybackProvider>
      ),
    });

    await result.current.play({
      owner: "message",
      steps: [
        { kind: "speech", text: "hello", language: "en" },
        { kind: "speech", text: "שלום", language: "he" },
        {
          kind: "audio",
          src: "recording.mp3",
          fallback: { text: "perro", language: "es" },
        },
      ],
    });

    const utterances = speech.speak.mock.calls.map(([spoken]) => spoken);
    expect(utterances).toMatchObject([
      { lang: "en", rate: 1 },
      { lang: "he", rate: 1.5 },
      { lang: "es", rate: 2 },
    ]);
  });

  test("rerenders each subscriber only for the playback state it reads", async () => {
    preventSpeechEnd(speech.speak);
    const commits = { controls: 0, playing: 0, tracking: 0 };
    const countCommit: ProfilerOnRenderCallback = (id) => {
      commits[id as keyof typeof commits] += 1;
    };
    const screen = await render(
      <TestPlaybackProvider>
        <Profiler id="controls" onRender={countCommit}>
          <PlaybackControls />
        </Profiler>
        <Profiler id="playing" onRender={countCommit}>
          <PlayingStatus />
        </Profiler>
        <Profiler id="tracking" onRender={countCommit}>
          <ActiveCue />
        </Profiler>
      </TestPlaybackProvider>,
    );

    await screen.getByRole("button", { name: "Play" }).click();
    await expect.element(screen.getByText("Playing")).toBeInTheDocument();
    await expect
      .element(screen.getByText("Active cue: none"))
      .toBeInTheDocument();

    const utterance = lastUtterance(speech.speak);
    reachUtteranceBoundary(utterance, 0);
    await expect.element(screen.getByText("Active cue: 1")).toBeInTheDocument();
    const commitsWhilePlaying = { ...commits };

    reachUtteranceBoundary(utterance, 6);
    await expect.element(screen.getByText("Active cue: 2")).toBeInTheDocument();

    expect(commitsWhilePlaying.controls).toBe(1);
    expect(commits).toEqual({
      ...commitsWhilePlaying,
      tracking: commitsWhilePlaying.tracking + 1,
    });

    await screen.getByRole("button", { name: "Stop" }).click();
    await expect.element(screen.getByText("Idle")).toBeInTheDocument();
  });
});
