import { expectConsoleWarning } from "@shared/testing/expect-console-warning";
import { stubTranslator } from "@shared/testing/stub-built-in-ai";
import { describe, expect, test, vi } from "vitest";
import { translateStrings } from "./translate-strings";

function stubTwoTranslators() {
  const { availability, create } = stubTranslator();
  const english = {
    translate: vi.fn().mockResolvedValue("dolor"),
    destroy: vi.fn(),
  };
  const french = {
    translate: vi.fn().mockResolvedValue("pan"),
    destroy: vi.fn(),
  };
  create.mockImplementation((options) =>
    Promise.resolve(options?.sourceLanguage === "en" ? english : french),
  );

  return { availability, english, french };
}

function translateToSpanish() {
  return translateStrings(
    new Map([
      ["en", new Set(["pain"])],
      ["fr", new Set(["pain"])],
    ]),
    {
      targetLanguage: "es",
      signal: new AbortController().signal,
      onTranslating: vi.fn(),
    },
  );
}

describe("translateStrings", () => {
  test("keeps translations of the same word separate and releases both translators", async () => {
    const { english, french } = stubTwoTranslators();

    const translations = await translateToSpanish();

    expect(translations?.get("en")?.get("pain")).toBe("dolor");
    expect(translations?.get("fr")?.get("pain")).toBe("pan");
    expect(english.destroy).toHaveBeenCalledOnce();
    expect(french.destroy).toHaveBeenCalledOnce();
  });

  test("releases both translators when a translation rejects", async () => {
    const { english, french } = stubTwoTranslators();
    expectConsoleWarning("Board translation failed", {
      sourceLanguages: ["en", "fr"],
      targetLanguage: "es",
      errorName: "UnknownError",
    });
    french.translate.mockRejectedValueOnce(
      new DOMException("Translation failed", "UnknownError"),
    );

    const translations = await translateToSpanish();

    expect(translations).toBeUndefined();
    expect(english.destroy).toHaveBeenCalledOnce();
    expect(french.destroy).toHaveBeenCalledOnce();
  });

  test("releases the first translator when the second language is unavailable", async () => {
    const { availability, english } = stubTwoTranslators();
    availability
      .mockResolvedValueOnce("available")
      .mockResolvedValueOnce("unavailable");

    const translations = await translateToSpanish();

    expect(translations).toBeUndefined();
    expect(english.translate).not.toHaveBeenCalled();
    expect(english.destroy).toHaveBeenCalledOnce();
  });
});
