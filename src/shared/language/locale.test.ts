import { describe, expect, test } from "vitest";
import {
  getLanguageCode,
  getLanguageDisplayName,
  getNativeLanguageName,
  normalizeLocale,
  parseLanguageCode,
} from "./locale";

describe("normalizeLocale", () => {
  test.each([
    ["EN", "en"],
    ["fr", "fr"],
    ["en-us", "en-US"],
    ["pt_br", "pt-BR"],
    ["EN-gb", "en-GB"],
    ["zh-TW", "zh-TW"],
    ["zh-hant", "zh-Hant"],
    ["zh-hant-cn", "zh-Hant-CN"],
  ])("normalizes %j to %j", (input, expected) => {
    expect(normalizeLocale(input)).toBe(expected);
  });

  test("strips Unicode -u- extensions", () => {
    expect(normalizeLocale("en-US-u-ca-hebrew")).toBe("en-US");
  });
});

describe("parseLanguageCode", () => {
  test.each([
    ["en-US", "en"],
    ["iw-IL", "he"],
    ["in-ID", "id"],
    ["", undefined],
    ["not_valid!", undefined],
  ])("parses %j as %j", (input, expected) => {
    expect(parseLanguageCode(input)).toBe(expected);
  });
});

describe("getLanguageCode", () => {
  test.each([
    ["en", "en"],
    ["en-US", "en"],
    ["pt_BR", "pt"],
    ["EN-GB", "en"],
    ["zh-Hant-CN", "zh"],
    ["iw-IL", "he"],
    ["in-ID", "id"],
    ["", ""],
  ])("extracts the primary language of %j as %j", (input, expected) => {
    expect(getLanguageCode(input)).toBe(expected);
  });
});

describe("getLanguageDisplayName", () => {
  test("names a regional locale in the requested display locale", () => {
    expect(getLanguageDisplayName("en_US", "en")).toBe("American English");
    expect(getLanguageDisplayName("fa-IR", "en")).toBe("Persian (Iran)");
  });

  test("falls back to the input when the locale cannot be formatted", () => {
    expect(getLanguageDisplayName("", "en")).toBe("");
    expect(getLanguageDisplayName("not_valid!", "en")).toBe("not_valid!");
  });
});

describe("getNativeLanguageName", () => {
  test("names a language in that language", () => {
    expect(getNativeLanguageName("fr")).toBe("français");
  });

  test("gives a regional locale its language's name", () => {
    expect(getNativeLanguageName("es-MX")).toBe(getNativeLanguageName("es"));
  });
});
