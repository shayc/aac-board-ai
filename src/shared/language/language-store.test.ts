import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  DEFAULT_LANGUAGE,
  getPreferredLanguage,
  getUILocale,
  parseStoredLanguage,
  resolveUILocale,
  setCommunicationLanguage,
} from "./language-store";

describe("parseStoredLanguage", () => {
  test("keeps a valid stored language and canonicalizes regional or legacy tags", () => {
    expect(parseStoredLanguage("he")).toBe("he");
    expect(parseStoredLanguage("en-US")).toBe("en");
    expect(parseStoredLanguage("iw-IL")).toBe("he");
  });

  test("falls back to the preferred browser language for a non-string value", () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-CA"]);

    expect(parseStoredLanguage({ not: "a string" })).toBe("fr");
    expect(parseStoredLanguage(undefined)).toBe("fr");
    expect(parseStoredLanguage(42)).toBe("fr");
  });

  test("falls back to the preferred browser language for an empty or invalid tag", () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-CA"]);

    expect(parseStoredLanguage("")).toBe("fr");
    expect(parseStoredLanguage("not_valid!")).toBe("fr");
    expect(parseStoredLanguage("123")).toBe("fr");
  });
});

describe("getPreferredLanguage", () => {
  test("uses the first browser language with an app translation", () => {
    expect(getPreferredLanguage(["ca-ES", "fr-CA", "he-IL"])).toBe("fr");
  });

  test("falls back to English when no browser language is translated", () => {
    expect(getPreferredLanguage(["ca-ES", "ms-MY"])).toBe(DEFAULT_LANGUAGE);
  });
});

describe("language store", () => {
  beforeEach(() => {
    setCommunicationLanguage(DEFAULT_LANGUAGE);
  });

  test("derives a translated UI locale from the communication language", () => {
    expect(resolveUILocale("he")).toBe("he");
    expect(resolveUILocale("ca")).toBe(DEFAULT_LANGUAGE);

    setCommunicationLanguage("bn");
    expect(getUILocale()).toBe("bn");
  });
});
