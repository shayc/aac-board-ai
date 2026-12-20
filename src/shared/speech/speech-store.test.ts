import { setCommunicationLanguage } from "@shared/language/language-store";
import { stubVoices } from "@shared/testing/stub-speech";
import { beforeEach, describe, expect, test } from "vitest";
import {
  getSpeechParameters,
  parseSpeechPreferences,
  setSpeechPitch,
  setSpeechRate,
  setSpeechVoice,
  setSpeechVolume,
} from "./speech-store";

describe("parseSpeechPreferences", () => {
  test("uses defaults when the preferences are absent", () => {
    expect(parseSpeechPreferences(undefined)).toEqual({
      voiceURIs: {},
      rate: 1,
      pitch: 1,
      volume: 1,
    });
  });

  test("preserves valid speech preferences", () => {
    expect(
      parseSpeechPreferences({
        voiceURIs: { en: "voice-1", he: "he-voice" },
        rate: 1.2,
        pitch: 0.8,
        volume: 0.6,
      }),
    ).toEqual({
      voiceURIs: { en: "voice-1", he: "he-voice" },
      rate: 1.2,
      pitch: 0.8,
      volume: 0.6,
    });
  });

  test("ignores invalid stored values", () => {
    expect(
      parseSpeechPreferences({
        voiceURIs: "voice-1",
        rate: "fast",
        pitch: NaN,
        volume: null,
      }),
    ).toEqual({
      voiceURIs: {},
      rate: 1,
      pitch: 1,
      volume: 1,
    });
  });

  test("drops non-string entries from saved voice URIs", () => {
    expect(
      parseSpeechPreferences({
        voiceURIs: { en: "voice-1", he: 7, fr: null },
      }).voiceURIs,
    ).toEqual({ en: "voice-1" });
  });

  test.each([
    ["rate", -1, 0.1],
    ["rate", 3, 2],
    ["pitch", -1, 0.1],
    ["pitch", 3, 2],
    ["volume", 0, 0.1],
    ["volume", 2, 1],
  ] as const)("clamps %s from %s to %s", (key, value, expected) => {
    expect(parseSpeechPreferences({ [key]: value })[key]).toBe(expected);
  });
});

describe("getSpeechParameters", () => {
  beforeEach(() => {
    stubVoices([
      { voiceURI: "voice-1", name: "Voice One", lang: "en-US" },
      { voiceURI: "voice-2", name: "Voice Two", lang: "en-US" },
      { voiceURI: "he-voice", name: "Carmit", lang: "he-IL" },
      { voiceURI: "he-voice-2", name: "Ayelet", lang: "he-IL" },
    ]);
  });

  test("combines the saved voice, rate, pitch, and volume", () => {
    setSpeechVoice("en", "voice-2");
    setSpeechRate(1.5);
    setSpeechPitch(0.5);
    setSpeechVolume(0.25);

    expect(getSpeechParameters("en")).toMatchObject({
      voice: { voiceURI: "voice-2" },
      rate: 1.5,
      pitch: 0.5,
      volume: 0.25,
    });
  });

  test("keeps a saved voice for each language", () => {
    setSpeechVoice("en", "voice-2");
    setSpeechVoice("he", "he-voice-2");

    expect(getSpeechParameters("en").voice?.voiceURI).toBe("voice-2");
    expect(getSpeechParameters("he").voice?.voiceURI).toBe("he-voice-2");
  });

  test("falls back to a voice of the language when none is saved for it", () => {
    setSpeechVoice("en", "voice-2");

    expect(getSpeechParameters("he").voice?.voiceURI).toBe("he-voice");
  });

  test("follows the given language, not the communication language", () => {
    setCommunicationLanguage("he");
    setSpeechVoice("he", "he-voice");
    setSpeechVoice("en", "voice-2");

    expect(getSpeechParameters("en").voice?.voiceURI).toBe("voice-2");
  });

  test("leaves the voice to the browser when the language has no voices", () => {
    setSpeechVoice("en", "voice-2");

    expect(getSpeechParameters("fr").voice).toBeNull();
  });

  test("groups legacy iw-IL voices under Hebrew and skips blank or invalid voice tags", () => {
    stubVoices([
      { voiceURI: "android-he", name: "Hebrew", lang: "iw-IL" },
      { voiceURI: "blank", name: "Blank", lang: "" },
      { voiceURI: "invalid", name: "Invalid", lang: "not_valid!" },
    ]);

    expect(getSpeechParameters("he").voice?.voiceURI).toBe("android-he");
    expect(getSpeechParameters("").voice).toBeNull();
    expect(getSpeechParameters("not").voice).toBeNull();
  });

  test("falls back to the browser voice for inherited Object.prototype property names", () => {
    expect(getSpeechParameters("constructor").voice).toBeNull();
  });
});
