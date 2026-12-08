/** Accepts `_` separators, strips extensions, and preserves invalid input. */
export function normalizeLocale(locale: string): string {
  return parseLocale(locale)?.baseName ?? locale;
}

export function parseLanguageCode(locale: string): string | undefined {
  return parseLocale(locale)?.language;
}

export function getLanguageCode(locale: string): string {
  const canonical = parseLocale(locale)?.language;
  if (canonical) {
    return canonical;
  }

  const [language = ""] = locale.split(/[_-]/, 1);

  return language.toLowerCase();
}

export function getRegionCode(locale: string): string | undefined {
  return parseLocale(locale)?.region;
}

export function getLikelyRegionCode(language: string): string | undefined {
  return parseLocale(language)?.maximize().region;
}

export function getLanguageDisplayName(
  locale: string,
  displayLocale: string,
): string {
  const normalized = normalizeLocale(locale);
  if (normalized === "") {
    return locale;
  }

  try {
    return (
      new Intl.DisplayNames([displayLocale], { type: "language" }).of(
        normalized,
      ) ?? normalized
    );
  } catch {
    return normalized;
  }
}

export function getNativeLanguageName(locale: string): string {
  const language = getLanguageCode(locale);

  return getLanguageDisplayName(language, language);
}

function parseLocale(locale: string): Intl.Locale | undefined {
  try {
    // WebKit leaves legacy language subtags (e.g. iw -> he) uncanonicalized on
    // Intl.Locale.language unless canonicalized first.
    const [canonical] = Intl.getCanonicalLocales(locale.replaceAll("_", "-"));

    return canonical ? new Intl.Locale(canonical) : undefined;
  } catch {
    return undefined;
  }
}
