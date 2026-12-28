import type { Status } from "@shayc/react-built-in-ai";
import type { SuggestionSource } from "./sources/suggestion-source";
import { isAvailableEngineStatus } from "./sources/suggestion-support";

export type SuggestionStatus =
  | { kind: "idle" }
  /** A model download starts only from a user gesture, so the bar asks for a press. */
  | { kind: "not-enabled" }
  | { kind: "downloading"; percent: number | null }
  | { kind: "pending" }
  | { kind: "failed" };

interface SuggestionStatusInput {
  sources: readonly Pick<
    SuggestionSource,
    "engineStatus" | "isRequestPending" | "hasRequestFailed"
  >[];
  downloadProgress: number | null;
  hasText: boolean;
  phraseCount: number;
}

export function deriveSuggestionStatus({
  sources,
  downloadProgress,
  hasText,
  phraseCount,
}: SuggestionStatusInput): SuggestionStatus {
  const availableSources = sources.filter(({ engineStatus }) =>
    isAvailableEngineStatus(engineStatus),
  );
  // An engine stays in "checking" while its downloaded model loads.
  const isEngineLoading =
    hasText && sources.some(({ engineStatus }) => engineStatus === "checking");
  if (availableSources.length === 0) {
    return { kind: isEngineLoading ? "pending" : "idle" };
  }

  // Engines in error require an explicit prepare() retry.
  if (
    availableSources.some(({ engineStatus }) => needsEnabling(engineStatus))
  ) {
    return { kind: "not-enabled" };
  }

  if (downloadProgress !== null) {
    const percent = Math.round(downloadProgress * 100);

    return { kind: "downloading", percent: percent === 0 ? null : percent };
  }

  if (
    isEngineLoading ||
    availableSources.some(({ isRequestPending }) => isRequestPending)
  ) {
    return { kind: "pending" };
  }

  const hasWorkingSource = availableSources.some(
    ({ hasRequestFailed }) => !hasRequestFailed,
  );
  if (hasText && phraseCount === 0 && !hasWorkingSource) {
    return { kind: "failed" };
  }

  return { kind: "idle" };
}

function needsEnabling(engineStatus: Status): boolean {
  return engineStatus === "downloadable" || engineStatus === "error";
}
