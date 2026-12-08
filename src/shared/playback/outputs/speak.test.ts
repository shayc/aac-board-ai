import type {
  SpeechParameters,
  SpeechText,
} from "@shared/speech/speech-synthesis";
import {
  endUtterance,
  failUtterance,
  lastUtterance,
  preventSpeechEnd,
  reachUtteranceBoundary,
  stubSpeech,
} from "@shared/testing/stub-speech";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { speak } from "./speak";

const hello: SpeechText = { text: "hello", language: "en" };

const parameters: SpeechParameters = {
  voice: null,
  rate: 1,
  pitch: 1,
  volume: 1,
};

// The native accessor rejects stub SpeechSynthesisVoice objects.
function stubUtteranceVoiceAccessor(): void {
  const voices = new WeakMap<
    SpeechSynthesisUtterance,
    SpeechSynthesisVoice | null
  >();

  vi.spyOn(
    SpeechSynthesisUtterance.prototype,
    "voice",
    "set",
  ).mockImplementation(function (this: SpeechSynthesisUtterance, value) {
    voices.set(this, value);
  });
  vi.spyOn(
    SpeechSynthesisUtterance.prototype,
    "voice",
    "get",
  ).mockImplementation(function (this: SpeechSynthesisUtterance) {
    return voices.get(this) ?? null;
  });
}

describe("speak", () => {
  describe("without the Web Speech API", () => {
    beforeEach(() => {
      vi.stubGlobal("speechSynthesis", undefined);
    });

    test("rejects because nothing can be spoken", async () => {
      await expect(speak(hello, parameters)).rejects.toThrow(
        "Speech synthesis is unavailable",
      );
    });
  });

  test("maps the text, its language and the given parameters onto the utterance", async () => {
    stubUtteranceVoiceAccessor();
    const speech = stubSpeech();
    const voice: SpeechSynthesisVoice = {
      voiceURI: "he-voice",
      name: "Carmit",
      lang: "he-IL",
      default: false,
      localService: true,
    };

    await speak(
      { text: "שלום", language: "he" },
      { voice, rate: 1.5, pitch: 0.5, volume: 0.25 },
    );

    const utterance = lastUtterance(speech.speak);
    expect(utterance.lang).toBe("he");
    expect(utterance.voice).toBe(voice);
    expect(utterance.rate).toBe(1.5);
    expect(utterance.pitch).toBe(0.5);
    expect(utterance.volume).toBe(0.25);
  });

  describe("lifecycle", () => {
    test("does not speak when the signal is already aborted", async () => {
      const speech = stubSpeech();

      await expect(
        speak(hello, parameters, { signal: AbortSignal.abort() }),
      ).resolves.toBeUndefined();

      expect(speech.speak).not.toHaveBeenCalled();
    });

    test("cancels active speech and resolves when aborted", async () => {
      const speech = stubSpeech();
      speech.speak.mockImplementationOnce(() => undefined);
      const controller = new AbortController();

      const playback = speak(hello, parameters, {
        signal: controller.signal,
      });
      const cancelsBeforeAbort = speech.cancel.mock.calls.length;
      controller.abort();

      expect(speech.cancel.mock.calls.length).toBeGreaterThan(
        cancelsBeforeAbort,
      );
      await expect(playback).resolves.toBeUndefined();
    });

    test("resolves when cancel dispatches a synchronous canceled error", async () => {
      const speech = stubSpeech();
      preventSpeechEnd(speech.speak);
      const controller = new AbortController();

      const playback = speak(hello, parameters, {
        signal: controller.signal,
      });
      const utterance = lastUtterance(speech.speak);
      speech.cancel.mockImplementationOnce(() => {
        utterance.dispatchEvent(
          new SpeechSynthesisErrorEvent("error", {
            utterance,
            error: "canceled",
          }),
        );
      });

      controller.abort();

      await expect(playback).resolves.toBeUndefined();
    });

    test("rejects when speech synthesis fails", async () => {
      const speech = stubSpeech();
      preventSpeechEnd(speech.speak);
      const playback = speak(hello, parameters);

      failUtterance(lastUtterance(speech.speak));

      await expect(playback).rejects.toThrow("Speech failed: synthesis-failed");
    });
  });

  test("reports word boundaries, including unnamed ones, and ignores sentence boundaries", async () => {
    const speech = stubSpeech();
    preventSpeechEnd(speech.speak);
    const onWordBoundary = vi.fn<(charIndex: number) => void>();
    const playback = speak(
      { text: "hello world", language: "en" },
      parameters,
      { onWordBoundary },
    );
    const utterance = lastUtterance(speech.speak);

    reachUtteranceBoundary(utterance, 0, "sentence");
    reachUtteranceBoundary(utterance, 6);
    reachUtteranceBoundary(utterance, 8, "");

    expect(onWordBoundary.mock.calls).toEqual([[6], [8]]);

    endUtterance(utterance);
    await playback;
  });
});
