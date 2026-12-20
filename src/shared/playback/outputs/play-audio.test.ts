import { stubAudio } from "@shared/testing/stub-audio";
import { beforeEach, describe, expect, test } from "vitest";
import { playAudio } from "./play-audio";

function preventAudioEnd(audio: ReturnType<typeof stubAudio>) {
  audio.play.mockImplementation(function (this: HTMLAudioElement) {
    queueMicrotask(() => this.dispatchEvent(new Event("play")));

    return Promise.resolve();
  });
}

describe("playAudio", () => {
  let audio: ReturnType<typeof stubAudio>;

  beforeEach(() => {
    audio = stubAudio();
  });

  test("plays an audio URL and resolves when the clip ends", async () => {
    await expect(playAudio("bell.mp3")).resolves.toBeUndefined();
    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  test("resolves and stops playback when the signal aborts", async () => {
    preventAudioEnd(audio);
    const controller = new AbortController();
    const promise = playAudio("a.mp3", { signal: controller.signal });

    controller.abort();

    await expect(promise).resolves.toBeUndefined();
    expect(audio.pause).toHaveBeenCalled();
  });

  test("resolves without playing when the signal is already aborted", async () => {
    await expect(
      playAudio("a.mp3", { signal: AbortSignal.abort() }),
    ).resolves.toBeUndefined();
    expect(audio.play).not.toHaveBeenCalled();
  });

  test("rejects with a sanitized reason when the element reports a media error", async () => {
    audio.play.mockImplementation(function (this: HTMLAudioElement) {
      queueMicrotask(() => this.dispatchEvent(new Event("error")));

      return Promise.resolve();
    });

    const error = await playAudio("https://private.example/boom.mp3").catch(
      (reason: unknown) => reason,
    );

    expect(error).toMatchObject({
      message: "Audio failed to play: media error unknown",
    });
    expect((error as Error).cause).toBeUndefined();
  });

  test("rejects with only the error name when playback is blocked", async () => {
    audio.play.mockImplementation(() =>
      Promise.reject(
        new DOMException(
          "play() failed for https://private.example/secret.mp3",
          "NotAllowedError",
        ),
      ),
    );

    const error = await playAudio("https://private.example/secret.mp3").catch(
      (reason: unknown) => reason,
    );

    expect(error).toMatchObject({
      message: "Audio failed to play: NotAllowedError",
    });
    expect((error as Error).cause).toBeUndefined();
  });
});
