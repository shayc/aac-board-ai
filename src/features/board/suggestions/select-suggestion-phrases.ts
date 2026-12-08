const UNDERSCORED_WORD = /\b[A-Za-z]+_[A-Za-z]+\b/;
// Latin, CJK (ideographic, fullwidth, halfwidth), and Devanagari/Bengali danda.
const FINAL_FULL_STOP = /[.。．｡।]$/;
// The engines use these interchangeably with "'".
const TYPOGRAPHIC_APOSTROPHES = /[‘’ʼ]/g;

export function selectSuggestionPhrases(
  text: string,
  candidates: readonly (string | undefined)[],
): string[] {
  const seen = new Set<string>([normalize(text)]);
  const phrases: string[] = [];

  for (const candidate of candidates) {
    if (!candidate || hasArtifacts(candidate)) {
      continue;
    }

    const key = normalize(candidate);
    if (!key || seen.has(key)) {
      continue;
    }

    seen.add(key);
    phrases.push(candidate.trim());
  }

  return phrases;
}

function hasArtifacts(phrase: string): boolean {
  return UNDERSCORED_WORD.test(phrase) || phrase.includes('"');
}

function normalize(phrase: string): string {
  return phrase
    .trim()
    .replace(FINAL_FULL_STOP, "")
    .trimEnd()
    .replace(TYPOGRAPHIC_APOSTROPHES, "'")
    .toLowerCase();
}
