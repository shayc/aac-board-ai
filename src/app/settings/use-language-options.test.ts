import { setCommunicationLanguage } from "@shared/language/language-store";
import { stubVoices } from "@shared/testing/stub-speech";
import { describe, expect, test } from "vitest";
import { renderHook } from "vitest-browser-react";
import { useLanguageOptions } from "./use-language-options";

describe("useLanguageOptions", () => {
  test("includes translated UI languages without installed voices", async () => {
    stubVoices([]);

    const { result } = await renderHook(() => useLanguageOptions());

    expect(result.current).toEqual(
      expect.arrayContaining([
        { code: "en", name: "English" },
        { code: "fr", name: "français" },
      ]),
    );
  });

  test("includes languages that only have a voice", async () => {
    stubVoices([
      { voiceURI: "catalan", name: "Catalan", lang: "ca-ES" },
      { voiceURI: "malay", name: "Malay", lang: "ms-MY" },
    ]);

    const { result } = await renderHook(() => useLanguageOptions());

    const codes = result.current.map((option) => option.code);
    expect(codes).toEqual(expect.arrayContaining(["ca", "ms"]));
  });

  test("omits voices with blank or invalid language tags and keeps the active language", async () => {
    setCommunicationLanguage("fa");
    stubVoices([
      { voiceURI: "blank", name: "Blank", lang: "" },
      { voiceURI: "invalid", name: "Invalid", lang: "???" },
      { voiceURI: "numeric", name: "Numeric", lang: "123" },
    ]);

    const { result } = await renderHook(() => useLanguageOptions());

    const codes = result.current.map((option) => option.code);
    expect(codes).not.toContain("");
    expect(codes).not.toContain("???");
    expect(codes).not.toContain("123");
    expect(codes).toContain("fa");
  });
});
