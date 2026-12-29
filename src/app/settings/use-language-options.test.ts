import { stubVoices } from "@shared/testing/stub-speech";
import { describe, expect, test } from "vitest";
import { renderHook } from "vitest-browser-react";
import { useLanguageOptions } from "./use-language-options";

describe("useLanguageOptions", () => {
  test("sorts by displayed language names instead of language codes", async () => {
    stubVoices([]);
    const { result } = await renderHook(() => useLanguageOptions("he"));

    const names = result.current
      .filter(({ code }) => code === "fi" || code === "fr")
      .map(({ name }) => name);
    expect(names).toEqual(["français", "suomi"]);
  });

  test("includes translated UI languages without installed voices", async () => {
    stubVoices([]);

    const { result } = await renderHook(() => useLanguageOptions("he"));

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

    const { result } = await renderHook(() => useLanguageOptions("en"));

    const codes = result.current.map((option) => option.code);
    expect(codes).toEqual(expect.arrayContaining(["ca", "ms"]));
  });

  test("omits voices with blank or invalid language tags and keeps the active language", async () => {
    stubVoices([
      { voiceURI: "blank", name: "Blank", lang: "" },
      { voiceURI: "invalid", name: "Invalid", lang: "???" },
      { voiceURI: "numeric", name: "Numeric", lang: "123" },
    ]);

    const { result } = await renderHook(() => useLanguageOptions("fa"));

    const codes = result.current.map((option) => option.code);
    expect(codes).not.toContain("");
    expect(codes).not.toContain("???");
    expect(codes).not.toContain("123");
    expect(codes).toContain("fa");
  });
});
