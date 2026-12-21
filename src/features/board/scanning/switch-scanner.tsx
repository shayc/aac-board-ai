import { isCovered } from "@shared/ui/dom-guards";
import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
} from "react";
import {
  advanceScan,
  type ScanPosition,
  selectScan,
  startScan,
} from "./scan-sequence";
import {
  clearScanHighlight,
  highlightScanTarget,
  listScanGroups,
} from "./scan-targets";
import type { ScanMethod } from "./scanning-preferences-store";
import { useSwitchKeys } from "./use-switch-keys";

type ScanAction = "advance" | "select";

const SWITCH_KEY_ACTIONS: Record<
  ScanMethod,
  ReadonlyMap<string, ScanAction>
> = {
  auto: new Map([
    [" ", "select"],
    ["Enter", "select"],
  ]),
  step: new Map([
    [" ", "advance"],
    ["Enter", "select"],
  ]),
};

const MAX_PASSES: Record<ScanMethod, number> = {
  auto: 2,
  step: Infinity,
};

interface SwitchScannerProps {
  scopeRef: RefObject<HTMLElement | null>;
  isNavigating: boolean;
  method: ScanMethod;
  intervalMs: number;
}

export function SwitchScanner({
  scopeRef,
  isNavigating,
  method,
  intervalMs,
}: SwitchScannerProps) {
  const [position, setPosition] = useState<ScanPosition<HTMLElement> | null>(
    null,
  );
  const isScanning = position !== null;

  function performAction(action: ScanAction) {
    const scope = scopeRef.current;
    if (!scope || isNavigating) {
      return;
    }

    if (isCovered(scope)) {
      setPosition(null);

      return;
    }

    const groups = listScanGroups(scope);
    if (action === "advance") {
      setPosition(advanceScan(groups, position, MAX_PASSES[method]));

      return;
    }

    const outcome = selectScan(groups, position);
    setPosition(outcome.position);
    if (outcome.kind === "activated") {
      outcome.target.click();
    }
  }

  useSwitchKeys(scopeRef, SWITCH_KEY_ACTIONS[method], performAction);

  const handleInterval = useEffectEvent(() => performAction("advance"));

  useEffect(() => {
    if (method !== "auto" || !position || isNavigating) {
      return;
    }

    const timeoutId = setTimeout(handleInterval, intervalMs);

    return () => clearTimeout(timeoutId);
  }, [method, position, intervalMs, isNavigating]);

  // Pause updates while a board loads, but keep the selection outlined until it arrives.
  useLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope || !isScanning) {
      return;
    }
    return () => clearScanHighlight(scope);
  }, [scopeRef, isScanning]);

  useLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope || !position || isNavigating) {
      return;
    }

    return highlightScanTarget(scope, position, () => {
      setPosition(startScan(listScanGroups(scope), position.container));
    });
  }, [scopeRef, position, isNavigating]);

  return null;
}
