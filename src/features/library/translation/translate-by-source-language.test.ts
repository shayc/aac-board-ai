import { stubTranslator } from "@shared/testing/stub-built-in-ai";
import { describe, expect, test, vi } from "vitest";
import { translateBySourceLanguage } from "./translate-by-source-language";

describe("translateBySourceLanguage", () => {
  test("releases the first translator when the second language is unavailable", async () => {
    const { availability, create, translate } = stubTranslator();
    const destroy = vi.fn();
    availability
      .mockResolvedValueOnce("available")
      .mockResolvedValueOnce("unavailable");
    create.mockResolvedValueOnce({ translate, destroy });

    const translations = await translateBySourceLanguage(
      new Map([
        ["en", new Set(["Home"])],
        ["fr", new Set(["Maison"])],
      ]),
      {
        targetLanguage: "es",
        signal: new AbortController().signal,
        onTranslating: vi.fn(),
      },
    );

    expect(translations).toBeUndefined();
    expect(translate).not.toHaveBeenCalled();
    expect(destroy).toHaveBeenCalledOnce();
  });
});
