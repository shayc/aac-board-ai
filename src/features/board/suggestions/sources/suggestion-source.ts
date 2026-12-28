import type { UseLatestAsyncReturn } from "@shared/hooks/use-latest-async";
import type { BaseHookReturn, Status } from "@shayc/react-built-in-ai";

let nextArrival = 0;

interface Candidate {
  text: string;
  arrival: number;
}

export interface SuggestionSource {
  engineStatus: Status;
  candidate: Candidate | undefined;
  isRequestPending: boolean;
  hasRequestFailed: boolean;
  enable: () => void;
}

// Record completion before React can batch results from different engines.
export function recordArrival(text: string): Candidate {
  return { text, arrival: nextArrival++ };
}

export function toSuggestionSource(
  engine: Pick<BaseHookReturn, "status" | "prepare">,
  request: UseLatestAsyncReturn<Candidate>,
): SuggestionSource {
  function enable() {
    // Engine status exposes preparation failures to the UI.
    void engine.prepare().catch(() => undefined);
  }

  return {
    engineStatus: engine.status,
    candidate: request.value,
    isRequestPending: request.isPending,
    hasRequestFailed: isRequestFailure(request.error),
    enable,
  };
}

function isRequestFailure(error: Error | undefined): boolean {
  return error !== undefined && error.name !== "AbortError";
}
